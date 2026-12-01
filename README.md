# 出糧街機 · Payroll Arcade

一隻打字貓陪你返工。輸入月薪、每月工作日數同每日工時，就可以睇到今更收入逐毫秒累積。休假試算會顯示全薪、部分有薪或無薪假之後嘅預計月薪。

[開出糧台](https://payroll-arcade.pages.dev/) · [直接開陪工模式](https://payroll-arcade.pages.dev/#companion)

## 返工更表

喺[返工更表](https://payroll-arcade.pages.dev/#calendar)揀平時返工嘅星期同時間，再撳日期改個別日子。可以排額外嘅更、例休、全薪假、部分有薪假或無薪假。日曆顯示每更時段、當日收入同所選月份嘅預計收入。預設星期一至五，朝九開始，時數跟現有薪金設定；時間用裝置所在地時區。

更表時薪等於固定月薪除以該月每週更表嘅原定總工時。全薪假照出糧，部分有薪假按所填比例計，例休同無薪假留作休息。夜更跨月時用開工當日嘅月份計薪。更表顯示成個月嘅預測，亦會顯示按安排截至而家嘅收入。

撳「開始按更表計薪」，主畫面、置頂貓同成就道具袋會由嗰刻起用更表計薪。熄咗分頁再返嚟都會補計編定時段。改更或改人工時，之前入帳嘅收入會保留。可以隨時轉返手動打卡。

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

撳「將陪工貓置頂」。貓會喺你揀嘅城市打字、揮鎬掘金、追毛線球同俾你摸頭。放假嗰陣都可以陪佢玩。支援文件畫中畫嘅桌面瀏覽器可以直接撳小窗內嘅動作掣，撳隻貓就會摸佢個頭。

Mac Safari 會先顯示影片預覽，再撳「將貓同即時收入置頂」。保留原本分頁，切去其他 app 都睇到貓同銀碼。小窗顯示原生前後跳十秒掣時，可以用嚟轉動作，亦可以喺網頁直接指定動作。淨想睇貓就揀「只睇陪工貓」。如果裝置需要普通小窗，可以喺預覽下面開啟。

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

`scripts/render-pet-companions.py` 用 Python、Pillow 同 FFmpeg 重建四段地方版像素寵物動畫。
