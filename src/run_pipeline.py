"""Main CLI entry point for the Brawl Stars Ranked data pipeline."""

import argparse
import asyncio
import logging
import os
import shutil
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

from dotenv import load_dotenv

from src.analytics import export_map_stats
from src.collector import BrawlStarsClient, run_snowball_collection
from src.db import get_connection, init_db, prune_old_matches
from src.version_check import (
    fetch_brawlapi_enrichment,
    sync_brawler_metadata,
    sync_zh_tw_translations,
)

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("pipeline")


TRACKED_PLAYER_TAGS = [
    "#20J2UVGG2",
    "#92U82R2GG",
    "#GLL09YL9G",
    "#2P98JJL89",
    "#2QV29GPVYU",
]


async def record_tracked_players(client: BrawlStarsClient, conn) -> None:
    """Record daily trophy snapshots for tracked player tags."""
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for raw_tag in TRACKED_PLAYER_TAGS:
        tag = raw_tag if raw_tag.startswith("#") else f"#{raw_tag}"
        data = await client.get_json(f"/players/{quote(tag, safe='')}")
        if data and "trophies" in data:
            conn.execute(
                """
                INSERT INTO player_trophy_history (tag, date, trophies)
                VALUES (?, ?, ?)
                ON CONFLICT(tag, date) DO UPDATE SET trophies = excluded.trophies
                """,
                (tag.upper(), today_str, int(data["trophies"])),
            )
    conn.commit()
    logger.info("Recorded trophy snapshots for %d tracked player(s)", len(TRACKED_PLAYER_TAGS))


def sync_to_web_public(output_dir: Path, metadata_dir: Path) -> None:
    """Mirror generated JSONs into web/public/data if the Next.js app exists."""
    web_data_dir = Path("web/public/data")
    if not web_data_dir.parent.exists():
        return

    web_maps_dir = web_data_dir / "maps"
    web_maps_dir.mkdir(parents=True, exist_ok=True)
    for json_file in output_dir.glob("*.json"):
        shutil.copy2(json_file, web_maps_dir / json_file.name)

    tags_file = metadata_dir / "brawlers_tags.json"
    if tags_file.exists():
        shutil.copy2(tags_file, web_data_dir / "brawlers_tags.json")
    zh_file = metadata_dir / "zh_tw_overrides.json"
    if zh_file.exists():
        shutil.copy2(zh_file, web_data_dir / "zh_tw_overrides.json")
    logger.info("Synced JSON outputs to %s", web_data_dir)


async def main(
    max_players: int,
    seed_limit: int,
    max_depth: int,
    rps: float,
    retention_days: int,
) -> None:
    load_dotenv()
    token = os.getenv("BRAWL_STARS_API_TOKEN", "").strip()
    if not token or token == "your_api_token_here":
        raise RuntimeError(
            "Please set BRAWL_STARS_API_TOKEN in .env before running the live pipeline."
        )

    db_path = os.getenv("DB_PATH", "data/brawl_ranked.db")
    output_dir = Path(os.getenv("OUTPUT_DIR", "public_data/maps"))
    metadata_dir = Path(os.getenv("METADATA_DIR", "metadata"))

    conn = get_connection(db_path)
    init_db(conn)

    client = BrawlStarsClient(token=token, rps=rps)
    try:
        api_brawlers = await client.get_brawlers()
        enriched = fetch_brawlapi_enrichment()
        new_brawlers = sync_brawler_metadata(
            api_brawlers, metadata_dir / "brawlers_tags.json", enriched_map=enriched
        )
        sync_zh_tw_translations(metadata_dir / "zh_tw_overrides.json")
        await record_tracked_players(client, conn)
        if new_brawlers:
            logger.info(
                "Detected %d new brawler(s): %s",
                len(new_brawlers),
                [b["name"] for b in new_brawlers],
            )

        brawler_names = {b["id"]: b["name"] for b in api_brawlers}
        logger.info(
            "Starting expanded collection: max_players=%d, seed_limit=%d, max_depth=%d, rps=%.1f",
            max_players,
            seed_limit,
            max_depth,
            rps,
        )
        stats = await run_snowball_collection(
            client,
            conn,
            seed_limit=seed_limit,
            max_depth=max_depth,
            max_players=max_players,
        )
        logger.info("Collection complete: %s", stats)

        pruned = prune_old_matches(conn, retention_days=retention_days)
        if pruned > 0:
            logger.info("Pruned %d match(es) older than %d days", pruned, retention_days)

        files = export_map_stats(conn, output_dir, brawler_names=brawler_names)
        logger.info("Exported %d JSON file(s) to %s", len(files), output_dir)
        sync_to_web_public(output_dir, metadata_dir)
    finally:
        await client.close()
        conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Brawl Stars Ranked Data Pipeline")
    parser.add_argument("--max-players", type=int, default=2500)
    parser.add_argument("--seed-limit", type=int, default=200)
    parser.add_argument("--max-depth", type=int, default=2)
    parser.add_argument("--rps", type=float, default=15.0)
    parser.add_argument("--retention-days", type=int, default=21)
    args = parser.parse_args()
    asyncio.run(
        main(
            max_players=args.max_players,
            seed_limit=args.seed_limit,
            max_depth=args.max_depth,
            rps=args.rps,
            retention_days=args.retention_days,
        )
    )
