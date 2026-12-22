"""SQLite database layer and match deduplication for Brawl Stars Ranked data."""

import hashlib
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Iterable


def get_connection(db_path: str | Path) -> sqlite3.Connection:
    """Open a SQLite connection with WAL mode and foreign keys enabled."""
    path = Path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    """Create tables and indexes if they do not exist."""
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS matches (
            match_hash TEXT PRIMARY KEY,
            battle_time TEXT NOT NULL,
            event_id INTEGER NOT NULL,
            map_name TEXT NOT NULL,
            mode TEXT NOT NULL,
            ranked_type TEXT NOT NULL,
            duration INTEGER,
            winner_team INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS match_participants (
            match_hash TEXT NOT NULL,
            player_tag TEXT NOT NULL,
            team_index INTEGER NOT NULL,
            brawler_id INTEGER NOT NULL,
            brawler_power INTEGER,
            brawler_trophies INTEGER,
            is_winner INTEGER NOT NULL,
            PRIMARY KEY (match_hash, player_tag),
            FOREIGN KEY (match_hash) REFERENCES matches(match_hash) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS crawl_state (
            player_tag TEXT PRIMARY KEY,
            last_crawled_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_matches_event
            ON matches(event_id, battle_time);
        CREATE INDEX IF NOT EXISTS idx_participants_brawler
            ON match_participants(brawler_id, match_hash);
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS player_trophy_history (
            tag TEXT NOT NULL,
            date TEXT NOT NULL,
            trophies INTEGER NOT NULL,
            PRIMARY KEY (tag, date)
        );
        """
    )
    conn.commit()


def compute_match_hash(
    battle_time: str, player_tags: Iterable[str], event_id: int
) -> str:
    """Compute a deterministic SHA-256 hash for a 6-player ranked match."""
    sorted_tags = ",".join(sorted(tag.strip().upper() for tag in player_tags))
    payload = f"{battle_time}|{event_id}|{sorted_tags}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def insert_ranked_match(
    conn: sqlite3.Connection,
    *,
    match_hash: str,
    battle_time: str,
    event_id: int,
    map_name: str,
    mode: str,
    ranked_type: str,
    duration: int | None,
    winner_team: int,
    participants: list[dict],
) -> bool:
    """Insert a ranked match and its 6 participants.

    Returns True if the match was newly inserted, False if it was a duplicate.
    """
    cur = conn.execute(
        """
        INSERT OR IGNORE INTO matches (
            match_hash, battle_time, event_id, map_name, mode,
            ranked_type, duration, winner_team
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            match_hash,
            battle_time,
            event_id,
            map_name,
            mode,
            ranked_type,
            duration,
            winner_team,
        ),
    )
    if cur.rowcount == 0:
        return False

    conn.executemany(
        """
        INSERT OR IGNORE INTO match_participants (
            match_hash, player_tag, team_index, brawler_id,
            brawler_power, brawler_trophies, is_winner
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                match_hash,
                p["player_tag"],
                p["team_index"],
                p["brawler_id"],
                p.get("brawler_power"),
                p.get("brawler_trophies"),
                1 if p["team_index"] == winner_team else 0,
            )
            for p in participants
        ],
    )
    conn.commit()
    return True


def prune_old_matches(conn: sqlite3.Connection, retention_days: int = 21) -> int:
    """Delete matches older than `retention_days` (cascades to participants)."""
    if retention_days <= 0:
        return 0
    cutoff = (datetime.now(timezone.utc) - timedelta(days=retention_days)).strftime(
        "%Y%m%dT%H%M%SZ"
    )
    cur = conn.execute("DELETE FROM matches WHERE battle_time < ?", (cutoff,))
    deleted = cur.rowcount
    conn.commit()
    if deleted > 0:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
    return deleted
