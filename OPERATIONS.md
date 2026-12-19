# 上線部署與每日全自動維運手冊（OPERATIONS.md）

本系統設計為 **全自動、零費用（\$0/月）** 上線架構：
**Oracle Cloud 免費主機（每日自動採集 ＋ 版本偵測）** ➔ **GitHub** ➔ **Cloudflare Pages（自動發佈靜態網頁）**

---

## 一、 推送專案至 GitHub
1. 在 GitHub 建立一個 Repository（例如 `ban-star`）。
2. 在本機專案根目錄執行：
   ```powershell
   cd C:\Users\ryanh_qhu0vpc\.gemini\antigravity\scratch\brawl-stars-bp
   git init
   git add .
   git commit -m "feat: initial Ban Star release"
   git branch -M main
   git remote add origin https://github.com/你的帳號/ban-star.git
   git push -u origin main
   ```

---

## 二、 部署公開網頁（Cloudflare Pages，免費）
1. 登入 Cloudflare Dashboard ➔ **Workers & Pages** ➔ **Create** ➔ **Pages** ➔ **Connect to Git**，選擇你的 `ban-star` Repo。
2. 建置設定：
   - **Root directory**：`web`
   - **Build command**：`npm run build`
   - **Build output directory**：`out`
   - **Environment variables**（若要公開使用 `My Brawler` 查詢）：
     - `NEXT_PUBLIC_PLAYER_API_URL` = 你的 Oracle Cloud 公開 HTTPS 網址（見第四節）
3. 點擊 **Save and Deploy**，約 1 分鐘後即可獲得公開網址（如 `https://ban-star.pages.dev`）。
4. 之後只要資料有更新並 push 至 GitHub，Cloudflare Pages 會**自動重新建置並上線**。

---

## 三、 設定 Oracle Cloud 每日自動更新與版本維護（\$0）
1. 在 Oracle Cloud Free Tier 建立一台 Ubuntu VM，記下主機的 **固定公網 IP**。
2. 前往 [Brawl Stars Developer Portal](https://developer.brawlstars.com/) 新增一組綁定該固定 IP 的 API Token。
3. 連線至 Oracle 主機，安裝 Python 環境並拉取專案：
   ```bash
   git clone https://github.com/你的帳號/ban-star.git
   cd ban-star
   python3 -m venv venv
   ./venv/bin/pip install -r requirements.txt
   cp .env.example .env
   nano .env   # 填入 BRAWL_STARS_API_TOKEN
   chmod +x scripts/daily_update.sh
   ```
4. 設定每天凌晨 04:00（UTC+8）自動執行（`crontab -e`）：
   ```cron
   0 20 * * * /home/ubuntu/ban-star/scripts/daily_update.sh >> /home/ubuntu/ban-star/daily.log 2>&1
   ```
   **每日腳本會自動完成：**
   - 偵測官方 `/v1/brawlers` 與 BrawlAPI 新角色，自動補齊職業與破牆標籤。
   - 採集最新高段位 `soloRanked` / `teamRanked` 對局並去重。
   - 重新輸出 `web/public/data/maps/*.json` 並自動 `git push` 觸發 Cloudflare Pages 更新。

---

## 四、 公開開放「My Brawler」玩家查詢（選配，免費 HTTPS）
由於官方 API 須透過固定 IP 代理查詢，若要讓所有外部玩家在線上使用 `My Brawler` 分頁：
1. 在 Oracle 主機背景常駐啟動 `src.api_server`（可使用 `systemd` 或 `nohup ./venv/bin/python -m src.api_server &`）。
2. 在同一台主機安裝免費的 **Cloudflare Tunnel（`cloudflared`）**，將 `localhost:8000` 轉發成免費的 HTTPS 網址，並將該網址填入 Cloudflare Pages 的 `NEXT_PUBLIC_PLAYER_API_URL` 環境變數即可。
