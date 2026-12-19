"""Lightweight CORS-enabled API proxy for live player lookup (/api/player/{tag})."""

import json
import os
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
            resp = httpx.get(
                f"{BASE_URL}/players/{encoded_tag}",
                headers={"Authorization": f"Bearer {API_TOKEN}"},
                timeout=10.0,
            )
            if resp.status_code == 200:
                data = resp.json()
                self._send_json(
                    200,
                    {
                        "tag": data.get("tag"),
                        "name": data.get("name"),
                        "trophies": data.get("trophies"),
                        "highestTrophies": data.get("highestTrophies"),
                        "club": data.get("club", {}),
                        "brawlers": data.get("brawlers", []),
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
