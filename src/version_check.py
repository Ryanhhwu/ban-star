"""Version & new brawler/map detection with automatic BrawlAPI enrichment."""

import csv
import io
import json
import logging
import re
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


ASSETS_REPO_API = "https://api.github.com/repos/tailsjs/brawl-stars-assets/contents"
ASSETS_RAW_BASE = "https://raw.githubusercontent.com/tailsjs/brawl-stars-assets/master"


def _parse_version_tuple(name: str) -> tuple[int, ...] | None:
    if not re.fullmatch(r"\d+(?:\.\d+)+", name):
        return None
    return tuple(int(p) for p in name.split("."))


def _fetch_csv_tid_map(url: str) -> dict[str, str]:
    resp = httpx.get(url, timeout=20.0)
    if resp.status_code != 200:
        return {}
    out: dict[str, str] = {}
    reader = csv.reader(io.StringIO(resp.text))
    for row in reader:
        if len(row) >= 2 and row[0] and row[0] not in ("TID", "string"):
            out[row[0]] = row[1]
    return out


def sync_zh_tw_translations(output_path: str | Path) -> bool:
    """Fetch official Traditional Chinese (cnt.csv) translations from tailsjs/brawl-stars-assets."""
    try:
        resp = httpx.get(ASSETS_REPO_API, timeout=15.0)
        if resp.status_code != 200:
            logger.warning("Failed to list brawl-stars-assets versions: HTTP %s", resp.status_code)
            return False
        versions: list[tuple[tuple[int, ...], str]] = []
        for item in resp.json():
            name = item.get("name", "")
            parsed = _parse_version_tuple(name)
            if parsed is not None:
                versions.append((parsed, name))
        if not versions:
            return False
        versions.sort(key=lambda x: x[0])
        latest_ver = versions[-1][1]

        out_file = Path(output_path)
        if out_file.exists():
            try:
                existing = json.loads(out_file.read_text(encoding="utf-8"))
                if existing.get("version") == latest_ver and existing.get("maps"):
                    logger.info("zh-TW translations already up to date (v%s); skipping download", latest_ver)
                    return True
            except Exception:
                pass

        en_map = _fetch_csv_tid_map(f"{ASSETS_RAW_BASE}/{latest_ver}/localization/texts.csv")
        cnt_map = _fetch_csv_tid_map(f"{ASSETS_RAW_BASE}/{latest_ver}/localization/cnt.csv")
        if not en_map or not cnt_map:
            logger.warning("Empty localization CSVs for version %s", latest_ver)
            return False

        brawlers_zh: dict[str, str] = {}
        maps_zh: dict[str, str] = {}
        for tid, en_val in en_map.items():
            zh_val = cnt_map.get(tid)
            if not zh_val:
                continue
            if tid.startswith("TID_CHARACTER_") and tid.count("_") == 2:
                brawlers_zh[en_val.upper()] = zh_val
            elif (
                not tid.startswith("TID_CHARACTER_")
                and not tid.endswith("_DESC")
                and 2 <= len(en_val) <= 35
                and len(zh_val) <= 20
                and "\n" not in en_val
            ):
                maps_zh[en_val] = zh_val

        out_file = Path(output_path)
        out_file.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "version": latest_ver,
            "brawlers": brawlers_zh,
            "maps": maps_zh,
        }
        out_file.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        logger.info(
            "Synced zh-TW translations (v%s): %d brawlers, %d maps",
            latest_ver,
            len(brawlers_zh),
            len(maps_zh),
        )
        return True
    except Exception as exc:
        logger.warning("Failed to sync zh-TW translations: %s", exc)
        return False
