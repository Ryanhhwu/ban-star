#!/usr/bin/env bash
set -euo pipefail

# Daily automated pipeline:
# 1. Checks official /v1/brawlers & BrawlAPI for new brawlers/roles/wall-break tags
# 2. Collects latest high-rank soloRanked / teamRanked matches (deduplicated)
# 3. Exports JSONs and syncs to public_data/maps/
# 4. Commits & pushes to GitHub, triggering Cloudflare Pages auto-deploy

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting daily Ban Star update..."
./venv/bin/python -m src.run_pipeline

if [[ -n "$(git status --porcelain public_data/maps metadata/brawlers_tags.json)" ]]; then
  git add public_data/maps metadata/brawlers_tags.json
  git commit -m "chore: daily ranked data & version sync ($(date -u +"%Y-%m-%d"))"
  git push origin main
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Pushed updated data to GitHub."
else
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] No data changes detected."
fi
