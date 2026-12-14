# 鋼核進化 CORE EVOLUTION
v0.1.0 · M01 核心戰鬥與開發環境

原創 2D 俯視角科幻競技坦克遊戲。單人本機模擬，5 名獨立 AI、4800×4800 戰區，擊碎資源後必須拾取能量才會升級。等級上限 40，六種一次性強化。

- 正式入口：https://lucypigr.github.io/Diep-gg/
- 電腦：WASD／滑鼠／左鍵，Tab 技能、Esc 暫停。
- 手機：左右雙搖桿、可切換自動射擊，支援直橫向。
- 壓力場景：入口加上 `?stress&seed=7291`，50 輛坦克使用 M01 原型 AI（非 M02 正式競技）。

## 開發
Node.js 22 LTS，`npm ci`、`npm run dev`；網址含 /Diep-gg/。
`npm run check`、`npm test`、`npm run build`、`npx playwright install chromium`、`npm run e2e`。
Phaser 3.90.0、TypeScript 5.9.3、Vite 6.4.6、Vitest 5.1.2、Playwright 1.56.1，依賴鎖定於 package-lock.json。
無後端。GitHub Pages 已啟用 Actions source，透過 Actions 上傳 dist。v0.1.0 已於 2026-12-14（台灣）正式部署；[驗證與部署紀錄](https://github.com/Lucypigr/Diep-gg/actions/runs/49159923647/attempts/2)。

測試情境：`?scenario=training` 固定三個入門晶片、無 AI 干擾；`?scenario=duel` 低血量近距離敵人，用於驗證死亡結算。預設入口不啟用這些情境。
