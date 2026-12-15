# 交大課程助理
交大學生自製的模擬排課系統，提供了模擬排課、課表圖片匯出、GPA計算機、空堂通識搜尋等功能
![image](https://github.com/gamerslouis/nctucourse/blob/master/frontend/public/og.png)
## TODO
- [X] 課程爬蟲
- [X] 基本模擬排課
- [X] 課表匯出
- [ ] 課表分享
- [X] 空堂查詢
- [X] 修課紀錄匯入 / GPA 計算機
- [ ] 自動化部署腳本優化

## Setup development environment

### 快速開始（不需要 OAuth、crawler）
利用 `e2e/` 的測試環境，一個指令就能跑起完整的開發環境：假的課程資料伺服器、全新的 SQLite 後端（已自動 migrate、建立登入帳號 `e2e_user`、匯入 1151 學期課程）、匿名後端、以及 Vite 前端。

需要 Node.js >= 22.12、[pnpm](https://pnpm.io/) 11 和 [uv](https://docs.astral.sh/uv/)：
```
git clone https://github.com/gamerslouis/nctucourse
cd nctucourse/frontend && pnpm install
cd ../backend && uv sync
cd ../e2e && pnpm install
pnpm stack
```
等到 Vite 印出網址後，開啟 http://127.0.0.1:3000 即可使用。

- 預設 port：前端 3000、API 8000、匿名 API 8001、課程資料 5000。被佔用時用環境變數更換，例如 `E2E_FRONTEND_PORT=3200 E2E_API_PORT=8200 E2E_ANON_API_PORT=8201 E2E_COURSE_PORT=5200 pnpm stack`，然後開啟 http://127.0.0.1:3200。
- 所有請求都會自動以 `e2e_user` 登入（不經過 OAuth）。要看未登入的畫面，可另外開一個指向匿名 API 的前端（Vite 8 需加 `--bypass-lock`），例如 `cd frontend && VITE_HOST=http://127.0.0.1:8001 pnpm exec vite --port 3001 --bypass-lock`，再開啟 http://127.0.0.1:3001（課程資料伺服器只允許主前端的網址跨來源存取，所以這個匿名前端僅適合看登入／公告等不需要課程資料的畫面）。
- 資料庫是放在 `$TMPDIR` 的拋棄式 SQLite，每次重啟都會重建，之前的資料會消失。
- 只有 1151 學期的範例課程資料（`e2e/fixtures/course-data`）。
- 按 Ctrl-C 即可全部停止。

更多細節（環境變數、跑 e2e 測試、MySQL 模式）請見 [e2e/README.md](e2e/README.md)。

### 完整設定 / production-like（OAuth + crawler）
想使用真正的 NYCU OAuth 登入與 crawler 抓取課程資料時，請依下列步驟（只想快速看看的話請用上面的快速開始）。

Require Node.js >= 22.12 (CI uses 24), [pnpm](https://pnpm.io/) 11 (`corepack enable` picks it up from `frontend/package.json`) and [uv](https://docs.astral.sh/uv/) (Python 3.13 is installed automatically by uv, see `backend/.python-version`)

1. clone project
    ```
    git clone https://github.com/gamerslouis/nctucourse
    git clone https://github.com/gamerslouis/nctucourse -b <branch name>
    ```

2. install frontend dependencies
    ```
    cd nctucourse/frontend
    pnpm install
    ```

3. install backend dependencies
    ```
    cd nctucourse/backend
    uv sync
    uv run python manage.py migrate
    ```
   Run backend tests (no `.env` or network needed, SQLite in memory by default):
    ```
    uv run pytest                       # add --cov for coverage
    TEST_DB_ENGINE=mysql DATABASE_USER=root DATABASE_PASSWORD=... uv run pytest   # against MySQL (DATABASE_HOST/PORT/NAME also read)
    ```

4. setup nycu oauth
    - Go to https://id.nycu.edu.tw/apply/app/
    - Create new application
    - Name what you like e.g. nctucourse_test
    - Select client type `Public`, authorization grant type `Authorization code`
    - Type redirect uris `http://127.0.0.1:8000/api/accounts/login/nycu`
    - Next until finish create
    - Create a file nctucourse/backend/.env
    ```
    NYCU_OAUTH_CLIENT_ID=<client id from the website>
    NYCU_OAUTH_CLIENT_SECRET=<client secret from the website>
    ```

5. start both frontend and backend
   
   The frontend is a Vite dev server on http://127.0.0.1:3000 (the OAuth redirects of the dev backend expect this host and port).
   By default it talks to the backend at http://127.0.0.1:8000; set `VITE_HOST` (e.g. in `frontend/.env.local`) to use another one.
   ```
   cd nctucourse/frontend
   pnpm dev
   ```
   ```
   cd nctucourse/backend
   uv run python manage.py runserver
   ```

6. Start crawler to collect course data

   本機開發：
   ```
   cd nctucourse/backend
   uv sync
   cd ../crawler
   uv run --project ../backend python main.py -s 1102 --storage storage -o result.json
   ```
   省略 `-s` 時會自動偵測目前學期。結果寫在 `--storage` 底下（`<學期>/<時間戳>/all.json`），`-o` 是給資料庫更新用的摘要檔。
   要把結果登記進資料庫（建立／更新學期對應，並刪除已不存在課程的收藏）：
   ```
   cd ../backend
   uv run python manage.py updatesem ../crawler/result.json     # 一次刪除超過 20 門課時需加 -f
   ```
   或是一個指令完成爬取加更新：`uv run python manage.py crawl --storage ../crawler/storage -s 1102`。

### Production：用 backend image 執行 crawler
backend image 內含 crawler，不需要 clone 原始碼或在主機安裝 Python。`python manage.py crawl` 會執行 crawler，成功後套用與 `updatesem` 完全相同的更新邏輯；crawler 失敗（沒有產生結果）時會以非 0 結束。
```
docker run --rm --network <network> \
  -v <env file>:/home/app/.env:ro \
  -v <storage dir>:/storage \
  ghcr.io/gamerslouis/nctucourse_backend:<version> \
  python manage.py crawl --storage /storage
```
- `--storage`（必填）：爬取結果的存放目錄，通常就是提供給前端的課程資料目錄。
- `-s/--semester`：指定學期，預設自動偵測目前學期。
- `-f/--force`：同 `updatesem`，允許一次刪除超過 20 門課的收藏。
- container 以 uid 1000 執行，所以主機上的 storage 目錄必須可被 uid 1000 寫入（`chown 1000 <storage dir>`），或加上 `-u 0` 以 root 執行。
- 資料庫連線等設定與網站本身相同（`.env` / 環境變數），container 需連得到資料庫（`--network`）。

## Security audit
CI (the backend/frontend/e2e workflows) fails on known CVEs in locked dependencies. Run the same scans locally:
```
# run from the repository root
# backend (also covers the crawler, which uses the backend env)
(cd backend && uv export --frozen --format requirements-txt --all-groups -o /tmp/requirements.txt \
  && uvx pip-audit@2.10.1 -r /tmp/requirements.txt --require-hashes --disable-pip)

# frontend and e2e
(cd frontend && pnpm audit)
(cd e2e && pnpm audit)
```

## 發布
推送 `v*` 格式的 tag 即會觸發 `.github/workflows/release.yml`：先跑後端 `pytest` 與前端 `lint` / `test`，通過後才會發布（不含 e2e、audit、`check --deploy`；tag 請使用 `vX.Y.Z` 或 `vX.Y.Z-rc1` 格式，prerelease 會標為 GitHub prerelease）。
```
git tag v1.2.3
git push origin v1.2.3
```
產出：
- GitHub Release `v1.2.3`（自動產生 release notes），附件 `build.tar.gz`（前端建置結果，解開後為 `build/` 目錄）。
- 後端 Docker image（linux/amd64，build context 為 repo 根目錄、使用 `backend/Dockerfile`，內含 `crawler/` 的 Python 原始碼，見上方「用 backend image 執行 crawler」）發布到 GitHub Container Registry：`ghcr.io/gamerslouis/nctucourse_backend:1.2.3`、`:1.2`、`:latest`，以及 `:sha-<短 commit>`。`latest` 只會在非 prerelease 的版本 tag（如 `v1.2.3`，不含 `v1.2.3-rc1`）時更新。

本機建置 image（須在 repo 根目錄執行）：`docker build -f backend/Dockerfile -t nctucourse_backend .`

取得 image：
```
docker pull ghcr.io/gamerslouis/nctucourse_backend:1.2.3
```
第一次發布時 package 預設為 private，需要時請到 GitHub 的 package 設定頁將 visibility 改為 public。若維持 private，拉取前要先用具有 `read:packages` 權限的 Personal Access Token 登入：`docker login ghcr.io -u <GitHub 帳號>`。
