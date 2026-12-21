"""Statistical analytics engine and static JSON exporter."""

import json
import math
import sqlite3
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path


def wilson_lower_bound(wins: int, total: int, z: float = 1.96) -> float:
    """Compute the 95% Wilson score confidence interval lower bound."""
    if total <= 0:
        return 0.0
    p = wins / total
    z2 = z * z
    denom = 1.0 + z2 / total
    center = p + z2 / (2.0 * total)
    margin = z * math.sqrt((p * (1.0 - p) + z2 / (4.0 * total)) / total)
    return round(max(0.0, (center - margin) / denom), 4)


def confidence_tier(matches: int) -> str:
    """Classify sample size into transparency tiers."""
    if matches >= 100:
        return "high"
    if matches >= 30:
        return "medium"
    return "low"


def bayesian_shrinkage(delta_wr: float, pair_matches: int, prior_strength: float = 30.0) -> float:
    """Shrink small-sample delta win-rate toward 0."""
    if pair_matches <= 0:
        return 0.0
    weight = pair_matches / (pair_matches + prior_strength)
    return round(delta_wr * weight, 4)


def export_map_stats(
    conn: sqlite3.Connection,
    output_dir: str | Path,
    brawler_names: dict[int, str] | None = None,
    active_days: int = 4,
) -> list[Path]:
    """Aggregate per-map statistics and export static JSON files.

    Only maps with matches in the last `active_days` are exported so retired
    maps from previous seasons drop off automatically.
    """
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)
    brawler_names = brawler_names or {}

    recent_cutoff = (
        datetime.now(timezone.utc) - timedelta(days=active_days)
    ).strftime("%Y%m%dT%H%M%SZ")

    events = conn.execute(
        """
        SELECT event_id, map_name, mode, COUNT(*) AS total_matches,
               MAX(battle_time) AS latest_time
        FROM matches
        GROUP BY event_id, map_name, mode
        HAVING latest_time >= ?
        ORDER BY total_matches DESC
        """,
        (recent_cutoff,),
    ).fetchall()

    generated_files: list[Path] = []
    index_entries: list[dict] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for ev in events:
        event_id = ev["event_id"]
        total_matches = ev["total_matches"]

        rows = conn.execute(
            """
            SELECT mp.match_hash, mp.team_index, mp.brawler_id, mp.is_winner
            FROM match_participants mp
            JOIN matches m ON m.match_hash = mp.match_hash
            WHERE m.event_id = ?
            """,
            (event_id,),
        ).fetchall()

        # Group participants by match
        matches_by_hash: dict[str, list[sqlite3.Row]] = defaultdict(list)
        brawler_totals: dict[int, list[int]] = defaultdict(lambda: [0, 0])  # [wins, matches]

        for r in rows:
            matches_by_hash[r["match_hash"]].append(r)
            bid = r["brawler_id"]
            brawler_totals[bid][1] += 1
            brawler_totals[bid][0] += r["is_winner"]

        # Pairwise counters (A vs enemy B) and synergies (A with ally C)
        vs_stats: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])
        syn_stats: dict[tuple[int, int], list[int]] = defaultdict(lambda: [0, 0])

        for participants in matches_by_hash.values():
            team0 = [p for p in participants if p["team_index"] == 0]
            team1 = [p for p in participants if p["team_index"] == 1]

            for my_team, enemy_team in ((team0, team1), (team1, team0)):
                for p in my_team:
                    bid = p["brawler_id"]
                    win = p["is_winner"]
                    for enemy in enemy_team:
                        vs_stats[(bid, enemy["brawler_id"])][1] += 1
                        vs_stats[(bid, enemy["brawler_id"])][0] += win
                    for ally in my_team:
                        if ally["brawler_id"] != bid:
                            syn_stats[(bid, ally["brawler_id"])][1] += 1
                            syn_stats[(bid, ally["brawler_id"])][0] += win

        brawlers_payload = []
        for bid, (wins, matches) in brawler_totals.items():
            base_wr = wins / matches if matches > 0 else 0.0
            counters = {}
            for (a, b), (pair_wins, pair_matches) in vs_stats.items():
                if a == bid and pair_matches >= 5:
                    delta = (pair_wins / pair_matches) - base_wr
                    counters[str(b)] = bayesian_shrinkage(delta, pair_matches)

            synergies = {}
            for (a, c), (pair_wins, pair_matches) in syn_stats.items():
                if a == bid and pair_matches >= 5:
                    delta = (pair_wins / pair_matches) - base_wr
                    synergies[str(c)] = bayesian_shrinkage(delta, pair_matches)

            brawlers_payload.append(
                {
                    "id": bid,
                    "name": brawler_names.get(bid, f"BRAWLER_{bid}"),
                    "matches": matches,
                    "wins": wins,
                    "win_rate": round(base_wr, 4),
                    "wilson_lb": wilson_lower_bound(wins, matches),
                    "pick_rate": round(matches / (total_matches * 6), 4) if total_matches else 0.0,
                    "confidence": confidence_tier(matches),
                    "counters": counters,
                    "synergies": synergies,
                }
            )

        # Pad any known brawlers that had 0 matches on this map so all brawlers are listed
        for bid, name in brawler_names.items():
            if bid not in brawler_totals:
                brawlers_payload.append(
                    {
                        "id": bid,
                        "name": name,
                        "matches": 0,
                        "wins": 0,
                        "win_rate": 0.0,
                        "wilson_lb": 0.0,
                        "pick_rate": 0.0,
                        "confidence": "low",
                        "counters": {},
                        "synergies": {},
                    }
                )

        brawlers_payload.sort(key=lambda x: x["wilson_lb"], reverse=True)

        map_payload = {
            "meta": {
                "event_id": event_id,
                "map_name": ev["map_name"],
                "mode": ev["mode"],
                "updated_at": now_iso,
                "total_matches": total_matches,
            },
            "brawlers": brawlers_payload,
        }

        file_path = out_path / f"{event_id}.json"
        file_path.write_text(json.dumps(map_payload, ensure_ascii=False, indent=2), encoding="utf-8")
        generated_files.append(file_path)

        index_entries.append(
            {
                "event_id": event_id,
                "map_name": ev["map_name"],
                "mode": ev["mode"],
                "total_matches": total_matches,
            }
        )

    date_row = conn.execute(
        "SELECT COUNT(*) AS cnt, MIN(battle_time) AS oldest, MAX(battle_time) AS newest FROM matches"
    ).fetchone()
    db_total_matches = date_row["cnt"] if date_row else 0
    oldest_match_at = date_row["oldest"] if date_row else None
    newest_match_at = date_row["newest"] if date_row else None

    index_path = out_path / "index.json"
    index_path.write_text(
        json.dumps(
            {
                "updated_at": now_iso,
                "total_matches": db_total_matches,
                "oldest_match_at": oldest_match_at,
                "newest_match_at": newest_match_at,
                "maps": index_entries,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    generated_files.append(index_path)
    return generated_files
