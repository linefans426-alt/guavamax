# GUAVAMAX 專案筆記（給 Claude 看的）

- 一律用**繁體中文**回覆與撰寫內容。
- 網站：https://blog.guavamax.com，GitHub Pages + GitHub Actions 部署（push 到 main 就會建置）。

## 架構
- `build.py`：自製靜態網站產生器（markdown + pygments），輸出到 `dist/`（不進 git）。設定在 `site.json`。
- 本機建置：`python3 build.py`；預覽：`python3 -m http.server 8765 --directory dist`。
- `content/posts/*.md`：文章。front matter 有 `draft: true` → 只出現在 `/drafts/`（noindex、無廣告）。
- 文章分類：`site.json` 的 `categories`（dev 程式相關／apple 蘋果相關／life 生活分享）；front matter 寫 `category: dev` 或 `category: [dev, apple]`。
  每篇的 `tags` 都可點擊：`/tags/<tag>/` 全站篩選、`/category/<cat>/<tag>/` 分類內篩選（tag 轉小寫、空白換成 `-`）。
  標籤頁與分類內篩選頁都是 noindex（不放廣告、不進 sitemap），避免被 AdSense／Google 視為低價值重複頁；沒有文章的分類不顯示也不產生頁面。
- 排程發布：`date` 以台北時間解讀，未來日期先隱藏；Actions 每小時（`1 * * * *`）重建，時間到自動上線。
- `content/pages/`：關於、聯絡、隱私權頁。
- `content/games/*.md`：遊戲頁（title、title_en、slug、description、script、cover、order、controls、`portrait: true` 為直式）。
  每款遊戲都要有「## 玩法說明」和「## 開發筆記」。
  遊戲 front matter 加 `draft: true` → 不進遊戲廳，只產生 `/drafts/arcade/<slug>/` 預覽頁（noindex、無廣告），並列在 `/drafts/`。
- 遊戲封面像素圖寫在 `build.py` 的 `COVERS`。
- `static/games/px.js`：小型 canvas 遊戲引擎 `PX`（sprite、run、beep、best、PICO-8 色盤 `PX.C`、60Hz 固定步長）。
  遊戲：guava-catch、bug-hunt、brick-breaker、seed-rush、toss-duel、fluffy-dash、guava-cannon、guava-snake（貪食蛇）、guava-sweeper（踩地雷）、guava-sudoku（數獨，`window.GuavaSudokuGen` 可在 node 驗證出題唯一解）、guava-match（三消，`window.GuavaMatchSim` 可用 node 跑機器人測每關勝率）。
  guava-island（芭樂島怪獸冒險，原創怪獸收集 RPG，160×256：上 160×144 螢幕＋下方掌機按鍵；劇情用 async/await 寫，`window.GuavaIsland` 可在 console 檢查地圖與狀態，存檔 key `guava-island-save-v1`）。
  guava-cannon 的物理有 `window.GuavaCannonSim`，改關卡後可用 node 暴力搜尋射擊角度／力道驗證每關破得了。
- `src/`：style.css、main.js（深淺色、私訊表單、giscus 延遲載入）。

## 規則
- **留言後端（PHP）與任何 server 設定、部署說明，絕對不要放進這個 repo**（`server/` 已在 .gitignore）。
- 私訊表單後端尚未部署：`site.json` 的 `contact_endpoint` 先留空（表單不顯示），網址暫放在 `contact_endpoint_pending`。後端上線後把網址搬回 `contact_endpoint`，並把 about／contact 頁的「在下面留言」文字補回來。
- 不放任何 secret；`site.json` 只放公開值（Turnstile 只放 site key）。
- 遊戲不使用他人角色或品牌（如寶可夢），美術自己畫像素圖。
- commit 前先 `python3 build.py` 確認建置成功；推送流程：
  `git fetch origin main && git add -A && git commit && git rebase origin/main && git push origin HEAD:main`
