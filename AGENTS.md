# 專案規則
- 必須保留 Phaser + TypeScript + Vite、固定步長世界模擬與 /Diep-gg/ 子路徑。
- 先讀 PLAN.md、DESIGN.md、CHANGELOG.md、ASSET_CREDITS.md，完成後同步進度。
- 遊戲規則放 src/core，UI、輸入與音效放 src/ui，Phaser 渲染入口 src/main.ts。
- 手機橫向優先、支援直向；操作中斷清除輸入。不得複製既有競品素材或 UI。
- npm ci、check、test、build、e2e 通過才發布。不得回報未實測的手機真機 FPS。
- 每次交付包含玩家入口、驗證與已知問題。保留既有規格，不提前實作後續里程碑。
