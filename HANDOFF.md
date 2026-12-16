# CORE EVOLUTION 開發交接
2026-12-16（台灣）｜M08.1 v0.8.1
- GitHub: Lucypigr/Diep-gg，main；正式 https://lucypigr.github.io/Diep-gg/
- 基準 M08 c66717055084acae8af65f5613ea41f8a873fb56。新版 World 預設 attributes，舊技能相關測試顯式 legacy；八屬性參數 src/core/attributes.ts，UI src/ui/attribute-panel.ts。
- 25形態、32變異、50參賽者，固定60Hz及既有渲染池維持。AI 16構築僅在正式模式投資屬性；隔離舊技能場保留。
- 驗證入口：npm run check、npm test、npm run build、npm run e2e；Actions 保存實際截圖與五種子報告。[驗證分支CI](https://github.com/Lucypigr/Diep-gg/actions/runs/49724837333) 424 Vitest＋33 Playwright共457項通過，五種子與本機一致，非法0。[截圖及統計](https://github.com/Lucypigr/Diep-gg/actions/runs/49724837333/artifacts/16965639374)。驗證commit 2a39bef5349657a49b8c6c391e3efd53ee999b4c；正式發布commit 0179c8c363a332012ff3658e22568bcfc377d356；[main CI及Pages部署](https://github.com/Lucypigr/Diep-gg/actions/runs/49727439221) 完整457項通過。正式網站首屏v0.8.1、50/50戰局、屬性面板展開／收合期間戰局繼續已驗證。main同runner正常高畫質10.46→10.63 FPS（非真機）。
- 下一步：M08.1 已發布，後續才進 M09；iPhone真機畫面／效能與長期平衡待玩家實測。請勿建立其他遊戲的 Notion 日誌。
