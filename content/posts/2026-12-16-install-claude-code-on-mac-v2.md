---
title: Mac 一步步安裝 Claude Code：把 AI 夥伴接進你的終端機
description: 從打開終端機到第一次讓 Claude Code 改程式，照著做就能在 Mac 上裝好。附上三種安裝方式的差別、我自己卡過的地方，以及裝完第一週最值得養成的習慣。
date: 2026-10-05 00:20
category: [dev, apple]
tags: [AI 應用, Claude Code, Mac, 新手教學]
slug: install-claude-code-on-mac-v2
draft: true
---

!!! warning "改寫版草稿（第 1 期）"
    這是〈Mac 一步步安裝 Claude Code〉的改寫版，正式版還是原本那篇。✍️ 是要你補自己經驗的地方，📷 是要補的截圖。你說可以發佈後，我會用這版取代原文。

Claude Code 是 Anthropic 做的 AI 寫程式工具，跑在終端機裡。你用中文跟它說要改什麼，它會自己讀專案、改檔案、跑指令，每一步做之前會先問你。

!!! note "✍️ 待你補充"
    請補（2–3 句）：你第一次裝 Claude Code 是為了做什麼？例如當時在做哪個專案、之前用什麼工具、為什麼想換。

這篇是我自己在 Mac 上從零裝起來的步驟，最後更新依據是 2026 年 12 月的官方安裝文件。如果你還不確定要選 Claude Code 還是 Gemini CLI，可以先看〈[Gemini CLI 已轉為 Antigravity CLI：和 Claude Code 怎麼選？](/posts/gemini-cli-vs-claude-code/)〉。

## 先確認這三件事

| 項目 | 需求 |
| --- | --- |
| 系統 | macOS 13.0 以上 |
| 記憶體 | 4 GB 以上 |
| 帳號 | Claude 的 Pro、Max、Ultra、Team、Enterprise 方案，或 Anthropic Console（API）帳號 |

!!! warning "免費方案用不了"
    Claude 的免費方案不包含 Claude Code。如果你只是想先試試看，用 Console 帳號儲值少量 API 額度也可以，用多少扣多少。

!!! note "✍️ 待你補充"
    請補（1 句）：你自己用的是哪個方案？一個月大概用多少，覺得值不值得？

## 第 1 步：打開終端機

按 <kbd>⌘</kbd> + <kbd>空白鍵</kbd> 打開 Spotlight，輸入「終端機」或「Terminal」按 Enter。

看到一個有游標在閃的視窗，就是對的地方。Mac 預設的 shell 是 zsh，後面的指令都以 zsh 為準。

## 第 2 步：選一種方式安裝

官方提供三種方式，**我建議新手直接用第一種**。

### 方式 A：官方安裝程式（推薦）

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

下載時畫面不會顯示進度，等它跑完就好。這個方式會**自動在背景更新**，你不用管版本。

### 方式 B：Homebrew

```bash
brew install --cask claude-code
```

Homebrew 有兩個版本可以選：

- `claude-code`：穩定版，通常比最新版晚一週左右，並且會跳過有重大問題的版本。
- `claude-code@latest`：新版一出就會拿到。

要注意 Homebrew 裝的**不會自動更新**，要自己定期跑 `brew upgrade claude-code`。

### 方式 C：npm

如果你本來就有 Node.js 18 以上，可以用 npm：

```bash
npm install -g @anthropic-ai/claude-code@latest
```

!!! tip "不要加 sudo"
    官方特別提醒不要用 `sudo npm install -g`。加了 sudo 之後 Claude Code 自己更新時會卡在權限，反而更麻煩。

!!! note "✍️ 待你補充"
    請補（1–2 句）：你實際用哪一種裝的？為什麼選它？有沒有換過？

## 第 3 步：確認有裝好

**開一個新的終端機視窗**，輸入：

```bash
claude --version
```

有印出版本號（例如 `2.1.xxx (Claude Code)`）就代表成功。

!!! note "📷 待補圖"
    補圖：你自己終端機跑 claude --version 的畫面

想看更完整的檢查，可以跑：

```bash
claude doctor
```

它會列出安裝狀態、設定檔有沒有錯、自動更新是否開著，有問題也會附上建議怎麼修。這個指令只會讀取，不會改你任何東西。

### 如果出現「command not found: claude」

代表安裝位置還沒加進 PATH。用官方安裝程式裝的話，Claude Code 放在 `~/.local/bin`，把它加進 zsh 設定：

```bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

再跑一次 `claude --version` 應該就好了。其他錯誤訊息可以對照官方的[安裝疑難排解](https://code.claude.com/docs/en/troubleshoot-install)。

!!! note "✍️ 待你補充"
    請補：你自己安裝時有沒有卡在哪一步？錯誤訊息是什麼、怎麼解決？這段最能幫到讀者，有一個真實例子就很夠。沒有卡過也可以寫「我裝的時候很順，但朋友卡在……」

## 第 4 步：在專案資料夾裡啟動、登入

Claude Code 會以「你在哪個資料夾啟動」當作工作範圍，所以先切到你的專案：

```bash
cd ~/Projects/my-app
claude
```

第一次啟動會打開瀏覽器請你登入 Claude 帳號，照畫面按下去就好。之後要換帳號，可以在 Claude Code 裡輸入 `/login`。

!!! note "📷 待補圖"
    補圖：第一次啟動時的登入畫面或歡迎畫面（遮掉帳號 email）

如果你用的是 Console 的 API Key，把它設成環境變數 `ANTHROPIC_API_KEY`，啟動時 Claude Code 會問你要不要用這把 key，同意後就不會再跳登入。

## 第 5 步：第一次跟它對話

進去之後直接用中文打字。我建議第一句先讓它認識專案，不要一開始就叫它改東西：

```text
這個專案是做什麼的？用了哪些技術？主要的程式在哪些檔案？
```

接著可以試一個小改動：

```text
幫我把首頁標題改成「我的第一個 AI 專案」，改之前先告訴我你要動哪個檔案。
```

它要改檔案或跑指令前會先問你，你可以一個一個同意。按 <kbd>Shift</kbd> + <kbd>Tab</kbd> 可以切換權限模式，例如讓它自動接受檔案修改，熟悉之後再開會比較安心。

!!! note "📷 待補圖"
    補圖：Claude Code 詢問「要不要修改這個檔案」的畫面

!!! note "✍️ 待你補充"
    請補（2–3 句）：你第一次讓它改程式是改什麼？結果有沒有讓你意外（好的或壞的都可以）？

### 用 /init 建一份專案說明

在專案裡輸入 `/init`，Claude Code 會讀過整個專案，產生一份 `CLAUDE.md`，記錄專案結構、怎麼跑測試、有哪些規則。之後每次啟動它都會先讀這份檔案，不用每次重新解釋。

你也可以自己打開 `CLAUDE.md` 加規則，例如「回答一律用繁體中文」「不要動 `config/` 資料夾」。

!!! note "✍️ 待你補充"
    請補：你自己的 CLAUDE.md 裡最有用的一兩條規則是什麼？（可以直接貼出來，記得拿掉私人資訊）

## 常用指令

**在終端機裡（還沒進 Claude Code）：**

| 指令 | 用途 |
| --- | --- |
| `claude` | 在目前資料夾啟動 |
| `claude --version` | 看版本 |
| `claude doctor` | 檢查安裝與設定 |
| `claude update` | 立刻更新到新版 |

**在 Claude Code 裡：**

| 指令 | 用途 |
| --- | --- |
| `/init` | 產生 CLAUDE.md |
| `/login` | 登入或換帳號 |
| `/config` | 打開設定 |
| `/clear` | 清掉目前對話，重新開始 |
| <kbd>Shift</kbd> + <kbd>Tab</kbd> | 切換權限模式 |
| <kbd>Esc</kbd> | 中斷它正在做的事 |

!!! note "✍️ 待你確認"
    /config、/clear、Esc 這三列是新增的，官方安裝文件沒有列，發布前請在你的版本上試一次。

## 裝完第一週，我覺得最重要的事

!!! note "✍️ 待你補充"
    請改寫成你自己的話：原本這段是「三個習慣」的通用條列。建議改成你真的有在做、而且能講出原因的做法，一到兩個就夠。下面是骨架，可以整段換掉。

**先開 git 再讓它改。** 每次讓 Claude Code 動手前先 commit，改壞了一個指令就能回到原本的樣子。

**對話太長就 /clear。** 對話越長，每次送出的內容越多，也越容易讓它搞混。換一件事做的時候就清掉重來。想省用量可以看〈[Claude Code 很好用，但 Token 總是不夠？8 個實用省 Token 技巧](/posts/save-claude-code-tokens/)〉。

## 更新與移除

用官方安裝程式裝的會自動更新，想馬上更新就跑 `claude update`。Homebrew 裝的要跑 `brew upgrade claude-code`。

要移除官方安裝程式裝的版本：

```bash
rm -f ~/.local/bin/claude
rm -rf ~/.local/share/claude
```

如果連設定和對話紀錄都要清掉，再刪 `~/.claude` 資料夾和 `~/.claude.json`。這會把你的設定、MCP 設定和歷史紀錄一起刪掉，刪之前想清楚。

## 不想用終端機？

官方也有 Claude 桌面版，可以在視窗介面裡用 Claude Code，不用碰終端機。如果你只是想讓 AI 幫你處理檔案、不寫程式，桌面版可能更順手。

!!! note "✍️ 待你補充"
    請補（選填）：你有沒有用過桌面版？跟終端機版比起來你比較喜歡哪個？沒用過可以刪掉這句提示。

## 結語

!!! note "✍️ 待你補充"
    請補（2–3 句）：用了兩個多月之後，你覺得 Claude Code 最改變你工作方式的是什麼？有沒有什麼事你決定不交給它做？

裝好之後，下一步可以看〈[Vibe Coding 是什麼？什麼情況適合，什麼情況千萬不要 Vibe Coding](/posts/vibe-coding/)〉，了解用 AI 寫程式時怎麼分工；想讓它連上外部工具，可以看〈[MCP 是什麼？和 API 差在哪、怎麼選](/posts/what-is-mcp-vs-api-and-deploy/)〉；提示詞怎麼下比較有效，則在〈[Prompt 寫法實戰：同一個需求，好的和壞的 Prompt 差在哪？](/posts/prompt-writing/)〉。

## 參考資料

- [Claude Code 進階安裝說明（官方）](https://code.claude.com/docs/en/setup)
- [Claude Code 快速入門（官方）](https://code.claude.com/docs/en/quickstart)
- [安裝與登入疑難排解（官方）](https://code.claude.com/docs/en/troubleshoot-install)
