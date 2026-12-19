"""Async Brawl Stars API collector with rate limiting and snowball sampling."""

import asyncio
import logging
import time
from collections import deque
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

import httpx

from src.db import compute_match_hash, insert_ranked_match

logger = logging.getLogger(__name__)

BASE_URL = "https://api.brawlstars.com/v1"
RANKED_TYPES = {"soloRanked", "teamRanked"}
DEFAULT_REGIONS = ["global", "TW", "JP", "US", "DE"]


class RateLimiter:
    """Simple async token-bucket rate limiter."""

    def __init__(self, rps: float = 10.0) -> None:
        self._interval = 1.0 / rps
        self._lock = asyncio.Lock()
        self._last_call = 0.0

    async def acquire(self) -> None:
        async with self._lock:
            now = time.monotonic()
            wait = self._last_call + self._interval - now
            if wait > 0:
                await asyncio.sleep(wait)
            self._last_call = time.monotonic()


class BrawlStarsClient:
    """Async HTTP client for the official Brawl Stars API."""

    def __init__(self, token: str, rps: float = 10.0) -> None:
        self._limiter = RateLimiter(rps=rps)
        self._client = httpx.AsyncClient(
            base_url=BASE_URL,
            headers={"Authorization": f"Bearer {token}"},
            timeout=15.0,
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def get_json(self, path: str, max_retries: int = 3) -> dict | None:
        for attempt in range(max_retries):
            await self._limiter.acquire()
            try:
                resp = await self._client.get(path)
                if resp.status_code == 200:
                    return resp.json()
                if resp.status_code == 429:
                    backoff = 2.0 ** (attempt + 1)
                    logger.warning("Rate limited (429) on %s; sleeping %.1fs", path, backoff)
                    await asyncio.sleep(backoff)
                    continue
                if resp.status_code in (403, 404):
                    logger.warning("HTTP %s on %s", resp.status_code, path)
                    return None
                logger.error("Unexpected HTTP %s on %s", resp.status_code, path)
            except httpx.RequestError as exc:
                logger.warning("Request error on %s: %s", path, exc)
                await asyncio.sleep(1.0)
        return None

    async def get_top_players(self, country_code: str = "global", limit: int = 200) -> list[str]:
        data = await self.get_json(f"/rankings/{country_code}/players?limit={limit}")
        if not data:
            return []
        return [item["tag"] for item in data.get("items", []) if "tag" in item]

    async def get_battlelog(self, player_tag: str) -> list[dict]:
        encoded_tag = quote(player_tag, safe="")
        data = await self.get_json(f"/players/{encoded_tag}/battlelog")
        if not data:
            return []
        return data.get("items", [])

    async def get_brawlers(self) -> list[dict]:
        data = await self.get_json("/brawlers")
        return data.get("items", []) if data else []

    async def get_events_rotation(self) -> list[dict]:
        data = await self.get_json("/events/rotation")
        return data if isinstance(data, list) else []


def parse_ranked_battle(item: dict, subject_tag: str) -> dict | None:
    """Parse a battlelog entry if it is a valid 3v3 ranked match."""
    battle = item.get("battle", {})
    ranked_type = battle.get("type")
    if ranked_type not in RANKED_TYPES:
        return None

    teams = battle.get("teams")
    if not isinstance(teams, list) or len(teams) != 2:
        return None
    if len(teams[0]) != 3 or len(teams[1]) != 3:
        return None

    result = battle.get("result")
    if result not in ("victory", "defeat"):
        return None

    event = item.get("event", {})
    event_id = event.get("id")
    if not event_id:
        return None

    subject_upper = subject_tag.strip().upper()
    subject_team = None
    participants = []

    for team_idx, team in enumerate(teams):
        for player in team:
            tag = player.get("tag", "").strip().upper()
            brawler = player.get("brawler", {})
            if not tag or "id" not in brawler:
                return None
            if tag == subject_upper:
                subject_team = team_idx
            participants.append(
                {
                    "player_tag": tag,
                    "team_index": team_idx,
                    "brawler_id": brawler["id"],
                    "brawler_power": brawler.get("power"),
                    "brawler_trophies": brawler.get("trophies"),
                }
            )

    if subject_team is None:
        return None

    winner_team = subject_team if result == "victory" else (1 - subject_team)
    battle_time = item.get("battleTime", "")
    match_hash = compute_match_hash(
        battle_time, [p["player_tag"] for p in participants], event_id
    )

    return {
        "match_hash": match_hash,
        "battle_time": battle_time,
        "event_id": event_id,
        "map_name": event.get("map") or "Unknown",
        "mode": battle.get("mode") or event.get("mode") or "unknown",
        "ranked_type": ranked_type,
        "duration": battle.get("duration"),
        "winner_team": winner_team,
        "participants": participants,
    }


async def run_snowball_collection(
    client: BrawlStarsClient,
    conn,
    *,
    regions: list[str] | None = None,
    seed_limit: int = 50,
    max_depth: int = 1,
    max_players: int = 300,
    cooldown_hours: int = 6,
) -> dict[str, int]:
    """Run stratified snowball sampling from regional leaderboards."""
    regions = regions or DEFAULT_REGIONS
    queue: deque[tuple[str, int]] = deque()
    seen_in_run: set[str] = set()

    for region in regions:
        tags = await client.get_top_players(region, limit=seed_limit)
        for tag in tags:
            norm = tag.strip().upper()
            if norm not in seen_in_run:
                seen_in_run.add(norm)
                queue.append((norm, 0))

    cutoff = (datetime.now(timezone.utc) - timedelta(hours=cooldown_hours)).isoformat()
    stats = {"players_crawled": 0, "matches_inserted": 0, "duplicates_skipped": 0}

    while queue and stats["players_crawled"] < max_players:
        player_tag, depth = queue.popleft()

        row = conn.execute(
            "SELECT last_crawled_at FROM crawl_state WHERE player_tag = ?",
            (player_tag,),
        ).fetchone()
        if row and row["last_crawled_at"] > cutoff:
            continue

        battlelog = await client.get_battlelog(player_tag)
        stats["players_crawled"] += 1
        conn.execute(
            "INSERT OR REPLACE INTO crawl_state (player_tag, last_crawled_at) VALUES (?, ?)",
            (player_tag, datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()

        for item in battlelog:
            parsed = parse_ranked_battle(item, player_tag)
            if not parsed:
                continue
            inserted = insert_ranked_match(conn, **parsed)
            if inserted:
                stats["matches_inserted"] += 1
            else:
                stats["duplicates_skipped"] += 1

            if depth < max_depth:
                for p in parsed["participants"]:
                    ptag = p["player_tag"]
                    if ptag not in seen_in_run:
                        seen_in_run.add(ptag)
                        queue.append((ptag, depth + 1))

    return stats
