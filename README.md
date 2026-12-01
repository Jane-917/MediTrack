# MediTrack
智慧用藥與健康症狀追蹤系統。純 HTML5、CSS3、Vanilla JavaScript ES Modules，手機優先 RWD。

## 部署
Settings → Pages → Deploy from a branch → main / (root)。本機測試：`python -m http.server 8000`。

## 功能
藥物新增／編輯／刪除、每日服藥勾選、症狀紀錄、七日服藥次數、JSON 匯出、站內提醒、離線快取。

## 結構
index.html：入口；css/style.css：RWD；js/app.js：路由及事件；js/storage.js：本機儲存；js/utils.js：日期及安全文字；js/modules：各頁面；manifest.json / sw.js：PWA。

## 限制
課程展示用途，非醫療診斷工具。資料未加密，不跨裝置同步；提醒僅於頁面運作時有效。不要在共用裝置輸入真實敏感健康資料。尚未支援備份還原、背景推播、歷史完成率。SVG 圖示安裝支援依裝置而異。

## v1.1 OpenFDA
首頁新增靜態打卡展示與雙欄查詢，既有個人紀錄保留。OpenFDA 查詢需網路；只取第一筆美國商品標示、摘要 300 字元，可展開全文並查看原始 JSON。不是醫療建議。
