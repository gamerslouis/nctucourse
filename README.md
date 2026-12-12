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
   ```
   cd nctucourse/backend
   uv sync
   cd ../crawler
   uv run --project ../backend python main.py -s 1102 -t course
   ```

## Security audit
CI (weekly via `.github/workflows/audit.yml`, and in the backend/frontend/e2e workflows) fails on known CVEs in locked dependencies. Run the same scans locally:
```
# run from the repository root
# backend (also covers the crawler, which uses the backend env)
(cd backend && uv export --frozen --format requirements-txt --all-groups -o /tmp/requirements.txt \
  && uvx pip-audit@2.10.1 -r /tmp/requirements.txt --require-hashes --disable-pip)

# frontend and e2e
(cd frontend && pnpm audit)
(cd e2e && pnpm audit)
```
