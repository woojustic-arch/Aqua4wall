# AquaWall 親子互動數位水族箱

一個具親子互動感、類水族館互動牆的網頁應用程式。支援手機掃描 QR Code 上傳手繪圖，透過 Gemini AI 自動去背（並內建前端即時色鍵去背備援滑桿）變成水族箱內的動態生物，即時同步到大螢幕展示。

## 主要功能

- **主展示牆 (`/`)**
  - 明亮可愛插畫風海洋造景：陽光光束（God rays）、緩緩上升的氣泡、浮游微粒、搖曳海草與沙地。
  - **白天 / 黑夜模式**：白天呈現陽光灑落的淺海藍；黑夜切換深海微光與發光珊瑚。
  - **3 款主題造景**：熱帶珊瑚礁、神秘沉船遺跡、海草森林。
  - **橫式 16:9 / 直式 9:16 構圖切換**。
  - **6 隻預設範例生物**：首次載入自動呈現，避免畫面冷清。
  - **7 種物理移動模式**：小丑魚 (`swimmer`)、水母 (`jellyfish`)、魟魚 (`ray`)、海馬 (`seahorse`)、蝦子 (`shrimp`)、寄居蟹 (`bottom_crawler`)、垃圾魚 (`glass_cleaner`)。
  - **S / M / L 體型與游速連動**：體型越小越輕快靈活，體型越大越沉穩緩慢。
  - **親子互動與螢幕保護**：點擊／滑過生物會吐出泡泡、驚嚇游開並顯示名稱標籤；5 秒無操作自動淡出所有控制列。
  - **右上角精簡工具列**：全螢幕切換、顯示／隱藏生物、生物管理抽屜（含 QR Code 彈窗、單隻刪除／隱藏、重設範例）、功能設定面板（音效／光影／主題／方向）。

- **手機掃碼上傳頁 (`/upload`)**
  - 支援直接開啟手機相機拍手繪圖或從相簿選取。
  - 呼叫 `/api/remove-bg`（Cloudflare Pages Function + Gemini 影像編輯模型）去背，顯示「正在幫你的小魚換衣服...」動畫。
  - **不中斷備援機制**：若未設定 API Key 或連線逾時，自動切換至前端即時色鍵（Chroma Key）去背並提供容許度與邊緣柔化滑桿（白底去背 / 綠幕去背 / 保留原圖）。
  - 支援填寫名稱（限 12 字）、7 種移動方式卡片單選、S/M/L 體型選擇。
  - 送出後出現「你的生物已經游進水族箱囉！」，主螢幕即時伴隨泡泡特效游出。

## 本機開發

```bash
npm install
npm run dev
```

> **本機展示模式**：即使尚未設定 Supabase 與 Gemini API Key，本專案仍可完整運行！透過 `localStorage` + `BroadcastChannel` 技術，在同一瀏覽器開啟 `/` 與 `/upload` 兩個分頁即可即時體驗上傳同步效果。

## 部署至 Cloudflare Pages + Supabase

1. **建立 Supabase 專案**
   - 前往 Supabase SQL Editor 執行 `supabase/schema.sql`，建立 `creatures` 資料表、Realtime 頻道與 `creatures` 公開 Storage Bucket。
2. **設定 Cloudflare Pages 環境變數**（參考 `.env.example`）
   - `VITE_SUPABASE_URL`：你的 Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`：你的 Supabase Anon Public Key
   - `GEMINI_API_KEY`：你的 Gemini API Key（**僅供 `functions/api/remove-bg.ts` 後端代理使用，不會暴露到前端**）
   - `GEMINI_IMAGE_MODEL`（選填）：預設為 `gemini-2.0-flash-exp-image-generation`
3. **部署建置設定**
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - `public/_redirects` 已內建 SPA 路由重導，確保直接造訪 `/upload` 可正常載入。
