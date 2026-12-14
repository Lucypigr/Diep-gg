# 鋼核進化 CORE EVOLUTION
v0.2.0 · M02 50 輛坦克競技場

原創 2D 俯視角科幻競技坦克遊戲。單人本機模擬，49 名獨立 AI、4800×4800 四區戰場、440 個能源資源，擊碎資源後必須拾取能量才會升級。等級上限 40，六種一次性強化。

- 正式入口：https://lucypigr.github.io/Diep-gg/
- 電腦：WASD／滑鼠／左鍵，Tab 技能、Esc 暫停。
- 手機：左右雙搖桿、可切換自動射擊，支援直橫向。
- 預設 50 輛坦克，單局淘汰、25 分鐘上限；每拾取 100 XP 得 1 分、擊殺得 20 分，時間到只比較存活者。
- 手機排行榜預設收合，雷達僅顯示 750 單位範圍敵人。
- 固定種子：入口加上 `?seed=7291`（預設），舊 `?stress` URL 仍可使用，與正式規則相同。
- 開發診斷：`window.coreDiagnostics()`（唯讀；FPS、影格時間、AI / 模擬 / CPU 渲染建構耗時、坦克 / 投射物 / 資源 / 碎片數）。

## 開發
Node.js 22 LTS，`npm ci`、`npm run dev`；網址含 /Diep-gg/。
`npm run check`、`npm test`、`npm run build`、`npx playwright install chromium`、`npm run e2e`。
Phaser 3.90.0、TypeScript 5.9.3、Vite 6.4.6、Vitest 5.1.2、Playwright 1.56.1，依賴鎖定於 package-lock.json。
無後端。GitHub Pages 已啟用 Actions source，透過 Actions 上傳 dist。v0.2.0 已於 2026-12-15（台灣）正式部署；[驗證與部署紀錄](https://github.com/Lucypigr/Diep-gg/actions/runs/49332485470)。52 項 Vitest、6 項 Playwright 全數通過。60 秒軟體 WebGL 平均 16.62 FPS，未達 60 FPS；不代表 iPhone 真機效能。

測試情境：`?scenario=training` 固定三個入門晶片、無 AI 干擾；`?scenario=duel` 低血量近距離敵人，用於驗證死亡結算。預設入口不啟用這些情境。


M02 發布流程：validation/** 不部署；通過才推進 main，main 重新驗證後部署。由截圖查到直向畫布問題，修正後取消前一個發布工作，最終 main 完整 CI 通過再部署。
