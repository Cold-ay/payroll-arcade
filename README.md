# 出糧街機 · Payroll Arcade

一隻打字貓陪你返工。輸入月薪、每月工作日數同每日工時，就可以睇到今更收入逐毫秒累積。休假試算會顯示全薪、部分有薪或無薪假之後嘅預計月薪。

[開出糧台](https://payroll-arcade.pages.dev/) · [直接開陪工模式](https://payroll-arcade.pages.dev/#companion)

## 成就道具袋

每累積一個完整嘅當地貨幣單位，就有 1 個遊戲點數。喺成就簿可以睇已解鎖數量，用點數換虛擬道具。香港有雞蛋仔、澳門有葡撻、台灣有珍奶，美國有紐約薄餅。鍾意嘅道具可以換幾次，道具袋會記住每款件數。計薪同成就解鎖都照用歷來累積收入計算。

雞蛋仔可以畀貓食，奶茶可以畀貓飲，每次用一份。紅衫魚布偶同旅行明信片可以成日拎出嚟玩。第一次使用同類道具就會解鎖一段貓動畫，用晒最後一份都仲可以重播。道具袋儲存喺呢個瀏覽器嘅 IndexedDB，每個地區嘅試玩同個人紀錄各有自己嘅收藏。[打開成就道具袋](https://payroll-arcade.pages.dev/#collection)

## 準備食飯

撳「準備食飯」，或者喺道具袋揀「我都想歎吓」，填入真實店舖嘅價錢，就睇到相當於幾多分鐘人工，同今更收入夠買幾多份。想睇餐牌，可以自己開香港或台灣 foodpanda、澳門 mFood 或美國 DoorDash。實際買完可以手動記低金額，亦可以撤回上一筆。呢份獎勵紀錄獨立儲存，計薪會繼續。[試算今日飯錢](https://payroll-arcade.pages.dev/#lunch)

## 語言、地區同風景

撳頁頂嘅地區掣，可以揀繁體中文（香港、澳門、台灣）或者 English (US)。每個地區有自己嘅貨幣、薪金設定、休假試算同成就。返到之前嘅地區，就會見返嗰度嘅紀錄。

想帶隻貓去旅行，可以直接撳打字貓畫面上嘅地名。大三巴牌坊、台北 101、紐約自由女神像同香港霓虹街景都可以配任何語言或貨幣，置頂小窗亦會用你揀嘅風景。

[澳門](https://payroll-arcade.pages.dev/?region=zh-MO) · [台灣](https://payroll-arcade.pages.dev/?region=zh-TW) · [United States](https://payroll-arcade.pages.dev/?region=en-US)

## 置頂陪工小窗

喺貓畫面下面或者「陪工模式」撳「置頂小窗」。Mac Safari 會先顯示原生影片預覽，再撳「將貓同實時銀碼置頂」。保留原本分頁，切去其他 app 都睇到同一更嘅貓同銀碼。可以拖去螢幕角落、拉邊調整大小。如果 macOS 將畫面收埋喺邊，撳螢幕邊嘅箭嘴就可以展開。

Mac Safari 會用當地打字貓短片同「今更已賺」原生字幕顯示銀碼，背景更新跟瀏覽器播放節奏。支援文件畫中畫嘅桌面瀏覽器可以直接置頂。喜歡淨睇貓，或者實時畫面喺目前裝置開唔到，可以揀「只睇打字貓」，再撳「將打字貓置頂」。普通小窗可以獨立睇貓同計薪。

## 本機運行

網站用原生 HTML、CSS 同 JavaScript，所有媒體同字型都隨專案提供。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

用瀏覽器開啟 `http://127.0.0.1:8000`。薪金、打卡紀錄同假期試算保存在該瀏覽器、該網址嘅 localStorage。

## Cloudflare Pages

以 Git 整合連接本 repo。正式分支用 `main`，Framework preset 選 `None`，Build command 留空，Build output directory 填 `dist`。專案根目錄使用預設值。

## 測試與素材

```sh
node --test tests/*.test.cjs
```

`dist/` 包含完整前端原始碼及可直接部署的網站。`scripts/render-loops.mjs` 使用 Node.js、FFmpeg、原始貓圖與 `artwork/typing-plate.png` 重建四個循環動畫。
