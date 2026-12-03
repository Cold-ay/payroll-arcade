# 網頁獎勵廣告開通

出糧街機嘅「帶薪摸魚」提供免費釣魚。玩家拋竿、提竿，再自行決定返工或重玩。獎勵廣告只喺獨立碼頭嘅前景網頁、完成一局之後提供。正式帳戶資料留空時，兩邊都只提供免費遊戲。

## 網域同審批

1. 現有出糧台係 `payroll-arcade.pages.dev`，獨立遊戲預設係 `payroll-arcade-pier.pages.dev`。兩個都係獨立嘅可註冊站點。`pages.dev` 列於 Public Suffix List，Google AdSense 接受呢類平台上嘅獨立專案網址。可以先送實際放廣告嘅碼頭站審核。如果你亦喺出糧台做驗證，可以加入出糧台網址。Google 或你揀嘅合作夥伴會自行審批。部分 Ad Manager 合作夥伴可以對代管子網域有額外要求。
2. 想長期用自家品牌，可以將自己嘅域名綁到 Cloudflare Pages，分開出糧台同碼頭，例如主域及 `play.` 子域。更新 `dist/pier-settings.js` 嘅網域設定、對應連結同桌寵/備份容許來源後重新部署。換域會改變瀏覽器儲存空間，舊站先備份、喺新站還原。今次接入毋須購買域名。
3. 由零開始自行開 Google Ad Manager，需要先有有效嘅 AdSense 帳戶。喺 AdSense 嘅 Sites 加入實際投放嘅 `payroll-arcade-pier.pages.dev`。先填下文嘅公開發布商 ID，再部署，首頁便會輸出帳戶驗證 meta tag。亦可用帳戶提供嘅 `ads.txt` 驗證。按 Google 要求完成內容、私隱、帳戶及付款設定，確認 Sites 顯示 Ready。然後用同一個 AdSense 帳戶開 Ad Manager，建立第一張訂單前確認聯播網時區同貨幣。經 MCM 合作方接入就跟佢嘅網域批准流程。[Google 官方開戶流程](https://support.google.com/admanager/answer/7084151?hl=zh-Hant)

[Google 可加入嘅網域](https://support.google.com/adsense/answer/12170421?hl=zh-Hant) · [Public Suffix List](https://publicsuffix.org/list/public_suffix_list.dat) · [Google 網站驗證](https://support.google.com/adsense/answer/12169212?hl=zh-Hant) · [MCM 網站資格](https://support.google.com/admanager/answer/10111490?hl=en)

## 連接真實廣告

1. 使用有網頁廣告需求嘅 Google Ad Manager 聯播網。可用有實際廣告主嘅直接訂單，亦可以透過符合資格嘅 Ad Exchange 帳戶或 Google Certified Publishing Partner 引入買家。先向合作方確認佢支援桌面及流動網頁 rewarded 需求，核對分成、付款條款同用戶地區。
2. 喺 Ad Manager 建立專用嘅網頁獎勵廣告單元，獎勵設一份紙箱潛艇動畫，設定對應訂單或程序化需求。按 Google 指引檢查 non-instream video 保護設定，確保目標版位容許所需需求。首輪容許影片同展示廣告競投。
3. 編輯 [發布商設定](../dist/pier-settings.js)。`publisherId` 填公開嘅 `pub-` 加 16 位帳戶號碼，`authorizedSellers` 逐行貼帳戶或合作夥伴提供嘅賣方紀錄，照用佢提供嘅 DIRECT / RESELLER 關係。`adUnitPath` 最後先填完整嘅 `/聯播網號碼/廣告單元`。呢啲係公開識別資料。登入密碼、API 金鑰、付款資料由帳戶持有人直接喺 Google 處理。
4. 部署兩個站，確認碼頭首頁有你嘅驗證 meta，根路徑 `/ads.txt` 內容與帳戶指示一致。如果只有驗證設定、未填廣告單元，免費遊戲照常可用。Google 樣本站位無法用作正式單元。
5. 首版支援實際連線地區香港、澳門、台灣、美國。Cloudflare 提供國家訊號，界面語言或者貓嘅目的地並非廣告定位依據。出示獎勵及資料說明後，玩家同意準備廣告先載入官方 limited-ads GPT，準備好再由玩家按播放。開啟 Global Privacy Control、其他地區、未知地區或無廣告供應嘅用戶可以照玩免費遊戲。正式擴至歐洲經濟區、英國或瑞士前，先處理適用嘅同意規定及經 Google 認證嘅 CMP。程序化 limited ads 嘅無效流量防範可能用到 Cookie 或本機儲存，請核對帳戶設定及網站私隱說明。
6. 用 Ad Manager 官方測試環境驗證新設定。正常投放後用後台報表核對投放及入帳。獎勵只喺 GPT 發出 `rewardedSlotGranted` 後記錄，一次觀看最多解鎖一次。提前關閉、無填充、網絡失敗、未支援嘅裝置都可直接返工。呢款獎勵係本機可重播嘅外觀收藏，持有者亦可選擇加入加密備份，伺服器無金錢或代幣交易。日後如要另做高價值權益，要另行設計驗證。

[Google 網頁獎勵廣告設定](https://support.google.com/admanager/answer/9116812?hl=zh-Hant) · [Ad Exchange 帳戶與合作夥伴](https://support.google.com/admanager/answer/188529?hl=zh-Hant) · [獎勵政策](https://support.google.com/adsense/answer/9121589?hl=zh-Hant) · [Limited ads](https://support.google.com/admanager/answer/9882911) · [同意管理](https://support.google.com/admanager/answer/13554116)

## 比較收入同玩家反應

第一個版位放喺完成免費釣魚之後，讓玩家選擇一款明確、可重播嘅動畫。玩家已經有潛艇，就直接提供重播。下一輪值得試地域化收藏，例如澳門蛋撻推車、台灣珍奶艇、美國外賣咖啡車。先展示獎品，再測試邊款受歡迎。現金、禮品卡、真實工資加成均不屬於此收藏。

保留同一個免費入口，按相同地區、裝置同期間比較「影片＋展示」及有足夠流量後嘅替代設定。廣告收入除以主動摸魚局數，再乘 1,000，會同時反映選擇觀看、填充同價格。可用 Ad Manager 按地區、裝置、Creative technology 查看曝光、填充、實收及每千次曝光收入。若另行量度入口、領取率或回訪，使用合適同意下嘅總量。網站預設沒有加第三方分析程式。後續可比較有付款訂單嘅本地午餐或咖啡贊助。單次 eCPM 同回訪都要睇實際數據。[收入指標](https://support.google.com/admanager/answer/6334268)

## 部署同測試

出糧台使用 repo 根目錄嘅原有 Cloudflare Pages 專案。獨立碼頭用同一 repo 嘅 `main`，另一個 Pages 專案根目錄填 `pier`、Build command 填 `node ../scripts/build-pier.mjs`、輸出目錄填 `public`。碼頭函式同靜態資產獨立部署，無薪金、備份或桌寵資料庫綁定。每次推送 main 都會更新兩個站。

在 repo 根目錄執行 `node scripts/build-pier.mjs`，然後喺 `pier/` 執行 `wrangler pages dev` 可試玩獨立碼頭。`npm test` 包括廣告事件、私隱門檻同失敗情況，測試用合成廣告事件。
