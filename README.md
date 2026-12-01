# MediTrack
智慧用藥與健康症狀追蹤系統。純 HTML5、CSS3、Vanilla JavaScript ES Modules，手機優先 RWD。

## 部署
Settings → Pages → Deploy from a branch → main / (root)。本機測試：`python -m http.server 8000`。

## 功能
藥物新增／編輯／刪除、每日服藥勾選、症狀紀錄、七日服藥次數、JSON 匯出、站內提醒、離線快取。

## 結構
index.html：入口；css/style.css：RWD；js/app.js：路由及事件；js/storage.js：本機儲存；js/utils.js：日期及安全文字；js/modules：各頁面；manifest.json / sw.js：PWA。

## 限制
課程展示用途，非醫療診斷工具。資料未加密，不跨裝置同步；提醒僅於頁面運作時有效。不要在共用裝置輸入真實敏感健康資料。尚未支援備份還原、背景推播。SVG 圖示安裝支援依裝置而異。

## v1.1 OpenFDA
首頁新增靜態打卡展示與雙欄查詢，既有個人紀錄保留。OpenFDA 查詢需網路；只取第一筆美國商品標示、摘要 300 字元，可展開全文並查看原始 JSON。不是醫療建議。

## v1.2 每日打卡與七日達成率
首頁與用藥頁共用 meditrack-v1 資料；medHistory 保存每日 YYYY-MM-DD 和 percentage，medLastDate 記錄本機日期。每日打卡依日期鍵值自動重置，不刪除昨日紀錄。Chart.js 4.4.9 CDN；缺失的前六天只在圖表模擬，不寫入真實歷史。離線時若 CDN 未載入，顯示七日數字。每個時段計一劑；刪除時段會調整當日分母，歷史日志保留。現有資料不會被清除。
