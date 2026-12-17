# 有序記帳｜純網頁遷移方案

## 實作方向

將目前以 Expo SDK／Expo Router／Metro 產生網站的流程，改為直接使用 Vite 建置及預覽的瀏覽器網站。沿用 React、React Native Web 與現有畫面元件和樣式，讓總覽、帳目、規劃、圖表、快速記帳表單、內建計算器、日期選擇器、CSV 匯入匯出及固定收支功能維持原樣；只替換 Expo 專用入口、分頁路由與預覽／建置流程。網站以手機版為主要使用情境，不新增重新設計。

使用輕量的瀏覽器歷史路由支援首頁、四個分頁、帳目月份 query 參數與 OAuth callback 深連結。保留現有 OAuth callback 與 API 服務，不移除其登入回呼能力；前端直接建置為靜態網站，API 仍由既有伺服器服務。

## 本機資料相容

帳本資料由 AsyncStorage 的 Web 實作直接放在同源 `localStorage`，儲存鍵本身沒有額外前綴。改用小型瀏覽器儲存 adapter，沿用下列原鍵名及 JSON 值格式：`zhangxu.entries.v2`、`zhangxu.settlements.v1`、`zhangxu.installments.v1`、`zhangxu.subscriptions.v1`、`zhangxu.billing-occurrences.v1`、`yousu.income-category-reclassified.v1`。不清除、不重設、不複製或更名既有帳目及規劃資料；載入後仍用同一批鍵讀寫。

## 路由與建置

以 Vite 作為唯一網站開發／前端建置工具，使用 React plugin、瀏覽器 history fallback、`react-native` 對應至 React Native Web，保留當前元件外觀。`/api` 開發請求轉送至既有 3000 埠 API；正式版仍採靜態前端加既有 API 服務。刪除不再需要的 Expo Router／Metro 啟動入口與原生 App 啟動腳本，不改動伺服器 OAuth API。

## 主要結構

- `index.html`、`src/main.tsx`、`vite.config.ts`：網站文件入口、React 掛載、Vite 前端路由 fallback、React Native Web alias 與 API proxy。
- `app/web-app.tsx`、`lib/web-router.tsx`：網站主殼、四分頁導覽與瀏覽器 query／OAuth callback 路由。
- `app/(tabs)/*.tsx`、`components/*.tsx`：保留現有畫面、互動元件與視覺，不重寫帳務邏輯。
- `lib/finance-store.tsx`、`lib/browser-storage.ts`：保留 Finance store、資料鍵名及資料模型，將 AsyncStorage 換成相容的同源 localStorage adapter。
- `server/`、`shared/`：保留既有 OAuth／API 服務；前端及伺服器建置產物分開。
- `public/manus-routes.json`：列出網站目前所有使用者頁面路由，與實際入口一致。

## 設計沿用

沿用已完成的沉穩深色高級介面：暗墨綠底色與卡片、低飽和色彩、克制的金色焦點、清晰財務數字及手機優先操作。遷移只改技術入口與服務流程，不改配色、文案、排列或既有使用體驗。
