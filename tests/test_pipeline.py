"""Unit and integration tests for the Brawl Stars Ranked MVP pipeline."""

import json
from pathlib import Path

from src.analytics import bayesian_shrinkage, confidence_tier, export_map_stats, wilson_lower_bound
from src.collector import parse_ranked_battle
from src.db import get_connection, init_db, insert_ranked_match
from src.version_check import sync_brawler_metadata


def _sample_battle_item(ranked_type: str = "soloRanked", result: str = "victory") -> dict:
    return {
        "battleTime": "20261219T010000.000Z",
        "event": {"id": 15000292, "mode": "hotZone", "map": "Open Business"},
        "battle": {
            "mode": "hotZone",
            "type": ranked_type,
            "result": result,
            "duration": 95,
            "teams": [
                [
                    {"tag": "#P1", "brawler": {"id": 16000000, "power": 11, "trophies": 900}},
                    {"tag": "#P2", "brawler": {"id": 16000001, "power": 11, "trophies": 900}},
                    {"tag": "#P3", "brawler": {"id": 16000002, "power": 11, "trophies": 900}},
                ],
                [
                    {"tag": "#P4", "brawler": {"id": 16000003, "power": 11, "trophies": 900}},
                    {"tag": "#P5", "brawler": {"id": 16000004, "power": 11, "trophies": 900}},
                    {"tag": "#P6", "brawler": {"id": 16000005, "power": 11, "trophies": 900}},
                ],
            ],
        },
    }


def test_parse_and_deduplicate(tmp_path: Path) -> None:
    conn = get_connection(tmp_path / "test.db")
    init_db(conn)

    # Non-ranked match should be ignored
    assert parse_ranked_battle(_sample_battle_item(ranked_type="ranked"), "#P1") is None

    # Ranked match parsed from #P1's perspective and #P4's perspective must produce identical hash
    m1 = parse_ranked_battle(_sample_battle_item("soloRanked", "victory"), "#P1")
    m2 = parse_ranked_battle(_sample_battle_item("soloRanked", "defeat"), "#P4")
    assert m1 is not None and m2 is not None
    assert m1["match_hash"] == m2["match_hash"]
    assert m1["winner_team"] == m2["winner_team"] == 0

    assert insert_ranked_match(conn, **m1) is True
    assert insert_ranked_match(conn, **m2) is False  # Deduplicated!
    conn.close()


def test_analytics_math_and_export(tmp_path: Path) -> None:
    assert wilson_lower_bound(0, 0) == 0.0
    assert wilson_lower_bound(50, 100) < 0.50
    assert confidence_tier(10) == "low"
    assert confidence_tier(50) == "medium"
    assert confidence_tier(150) == "high"
    assert abs(bayesian_shrinkage(0.20, 30, prior_strength=30.0) - 0.10) < 1e-4

    conn = get_connection(tmp_path / "test_export.db")
    init_db(conn)
    m = parse_ranked_battle(_sample_battle_item("teamRanked", "victory"), "#P1")
    assert m is not None
    insert_ranked_match(conn, **m)

    out_dir = tmp_path / "out"
    files = export_map_stats(conn, out_dir, brawler_names={16000000: "SHELLY"})
    assert (out_dir / "15000292.json").exists()
    assert (out_dir / "index.json").exists()

    data = json.loads((out_dir / "15000292.json").read_text(encoding="utf-8"))
    assert data["meta"]["total_matches"] == 1
    assert len(data["brawlers"]) == 6
    conn.close()


def test_version_detection(tmp_path: Path) -> None:
    meta_file = tmp_path / "brawlers_tags.json"
    api_brawlers = [{"id": 16000000, "name": "SHELLY"}, {"id": 16000099, "name": "NEW_BRAWLER"}]

    added_first = sync_brawler_metadata(api_brawlers, meta_file)
    assert len(added_first) == 2
    assert added_first[0]["needs_review"] is True

    added_second = sync_brawler_metadata(api_brawlers, meta_file)
    assert len(added_second) == 0
