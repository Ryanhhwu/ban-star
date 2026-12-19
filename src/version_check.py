"""Version & new brawler/map detection with automatic BrawlAPI enrichment."""

import json
import logging
from pathlib import Path

import httpx

logger = logging.getLogger(__name__)

BRAWLAPI_BRAWLERS_URL = "https://api.brawlapi.com/v1/brawlers"

CLASS_TO_ROLE = {
    "Damage Dealer": "damage_dealer",
    "Marksman": "marksman",
    "Assassin": "assassin",
    "Tank": "tank",
    "Support": "support",
    "Controller": "controller",
    "Artillery": "artillery",
}

WALL_BREAK_KEYWORDS = ("destroy", "walls", "obstacles", "break")


def fetch_brawlapi_enrichment() -> dict[str, dict]:
    """Fetch public brawler class & description metadata from BrawlAPI (no token)."""
    try:
        resp = httpx.get(BRAWLAPI_BRAWLERS_URL, timeout=10.0)
        if resp.status_code != 200:
            return {}
        items = resp.json().get("list", [])
        enriched: dict[str, dict] = {}
        for item in items:
            bid = str(item.get("id", ""))
            if not bid:
                continue
            cls_name = item.get("class", {}).get("name", "")
            role = CLASS_TO_ROLE.get(cls_name, "damage_dealer")

            desc_parts = [item.get("description", "")]
            for g in item.get("gadgets", []):
                desc_parts.append(g.get("description", ""))
            for sp in item.get("starPowers", []):
                desc_parts.append(sp.get("description", ""))
            full_desc = " ".join(desc_parts).lower()
            wall_break = any(kw in full_desc for kw in WALL_BREAK_KEYWORDS)

            enriched[bid] = {
                "role": role,
                "wall_break": wall_break,
            }
        return enriched
    except Exception as exc:
        logger.warning("Failed to fetch BrawlAPI enrichment: %s", exc)
        return {}


def sync_brawler_metadata(
    api_brawlers: list[dict],
    metadata_path: str | Path,
    enriched_map: dict[str, dict] | None = None,
) -> list[dict]:
    """Compare API brawlers against local metadata and auto-fill new entries.

    Returns a list of newly discovered brawler dicts.
    """
    path = Path(metadata_path)
    path.parent.mkdir(parents=True, exist_ok=True)

    existing: dict[str, dict] = {}
    if path.exists():
        existing = json.loads(path.read_text(encoding="utf-8"))

    enriched_map = enriched_map or {}
    new_brawlers: list[dict] = []

    for b in api_brawlers:
        bid = str(b["id"])
        if bid not in existing:
            extra = enriched_map.get(bid, {})
            draft = {
                "id": b["id"],
                "name": b.get("name", f"BRAWLER_{bid}"),
                "image_url": f"https://cdn.brawlify.com/brawlers/borderless/{bid}.png",
                "tactical_tags": {
                    "wall_break": extra.get("wall_break", False),
                    "range": "medium",
                    "role": extra.get("role", "damage_dealer"),
                },
                "needs_review": bid not in enriched_map,
            }
            existing[bid] = draft
            new_brawlers.append(draft)

    if new_brawlers or not path.exists():
        path.write_text(
            json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8"
        )

    return new_brawlers
