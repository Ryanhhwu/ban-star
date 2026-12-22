"""Lightweight CORS-enabled API proxy for live player lookup (/api/player/{tag})."""

import json
import os
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote, unquote

import httpx
from dotenv import load_dotenv

load_dotenv()
API_TOKEN = os.getenv("BRAWL_STARS_API_TOKEN", "").strip()
BASE_URL = "https://api.brawlstars.com/v1"


class PlayerProxyHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json(204, {})

    def do_GET(self) -> None:
        if not self.path.startswith("/api/player/"):
            self._send_json(404, {"error": "Not found"})
            return

        if not API_TOKEN or API_TOKEN == "your_api_token_here":
            self._send_json(500, {"error": "BRAWL_STARS_API_TOKEN is not configured"})
            return

        raw_tag = unquote(self.path.replace("/api/player/", "", 1)).strip().upper()
        if not raw_tag.startswith("#"):
            raw_tag = "#" + raw_tag
        encoded_tag = quote(raw_tag, safe="")

        try:
            headers = {"Authorization": f"Bearer {API_TOKEN}"}
            resp = httpx.get(
                f"{BASE_URL}/players/{encoded_tag}",
                headers=headers,
                timeout=10.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                recent_stats = None
                try:
                    bl_resp = httpx.get(
                        f"{BASE_URL}/players/{encoded_tag}/battlelog",
                        headers=headers,
                        timeout=10.0,
                    )
                    if bl_resp.status_code == 200:
                        items = bl_resp.json().get("items", [])[:25]
                        total_battles = len(items)
                        wins = 0
                        decided = 0
                        mvps = 0
                        brawler_counts: dict[int, dict] = {}
                        player_tag_upper = (data.get("tag") or raw_tag).upper()

                        for item in items:
                            battle = item.get("battle", {})
                            res = battle.get("result")
                            if res in ("victory", "defeat"):
                                decided += 1
                                if res == "victory":
                                    wins += 1
                            elif battle.get("rank") is not None:
                                decided += 1
                                if battle.get("rank", 99) <= 4:
                                    wins += 1

                            star = battle.get("starPlayer") or {}
                            if (star.get("tag") or "").upper() == player_tag_upper:
                                mvps += 1

                            teams = battle.get("teams") or []
                            players_list = battle.get("players") or []
                            all_p = [p for t in teams for p in t] + players_list
                            for p in all_p:
                                if (p.get("tag") or "").upper() == player_tag_upper:
                                    b_info = p.get("brawler") or {}
                                    bid = b_info.get("id")
                                    bname = b_info.get("name", "")
                                    if bid:
                                        entry = brawler_counts.setdefault(
                                            bid,
                                            {"id": bid, "name": bname, "count": 0, "wins": 0},
                                        )
                                        entry["count"] += 1
                                        if res == "victory" or (
                                            battle.get("rank") is not None
                                            and battle.get("rank", 99) <= 4
                                        ):
                                            entry["wins"] += 1
                                    break

                        top_brawlers = sorted(
                            brawler_counts.values(),
                            key=lambda x: (x["count"], x["wins"]),
                            reverse=True,
                        )[:5]
                        recent_stats = {
                            "totalBattles": total_battles,
                            "winRate": round((wins / decided) * 100, 1) if decided > 0 else 0.0,
                            "mvpRate": round((mvps / total_battles) * 100, 1)
                            if total_battles > 0
                            else 0.0,
                            "topBrawlers": top_brawlers,
                        }
                except Exception:
                    recent_stats = None

                trophy_history = []
                try:
                    db_path = os.getenv("DB_PATH", "data/brawl_ranked.db")
                    if os.path.exists(db_path):
                        hconn = sqlite3.connect(db_path)
                        rows = hconn.execute(
                            "SELECT date, trophies FROM player_trophy_history WHERE tag = ? ORDER BY date ASC",
                            ((data.get("tag") or raw_tag).upper(),),
                        ).fetchall()
                        trophy_history = [{"date": r[0], "trophies": r[1]} for r in rows]
                        hconn.close()
                except Exception:
                    trophy_history = []

                self._send_json(
                    200,
                    {
                        "tag": data.get("tag"),
                        "name": data.get("name"),
                        "iconId": (data.get("icon") or {}).get("id"),
                        "expLevel": data.get("expLevel"),
                        "expPoints": data.get("expPoints"),
                        "trophies": data.get("trophies"),
                        "highestTrophies": data.get("highestTrophies"),
                        "club": data.get("club", {}),
                        "brawlers": data.get("brawlers", []),
                        "recentStats": recent_stats,
                        "trophyHistory": trophy_history,
                    },
                )
            elif resp.status_code == 404:
                self._send_json(404, {"error": f"找不到玩家 {raw_tag}"})
            else:
                self._send_json(
                    resp.status_code,
                    {"error": f"官方 API 回傳錯誤 ({resp.status_code})"},
                )
        except Exception as exc:
            self._send_json(502, {"error": str(exc)})


def main() -> None:
    port = int(os.getenv("PLAYER_PROXY_PORT", "8000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), PlayerProxyHandler)
    print(f"Player lookup proxy listening on http://localhost:{port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
