# CORE EVOLUTION 開發交接
2026-12-16（台灣）｜M08.1 v0.8.1
- GitHub: Lucypigr/Diep-gg，main；正式 https://lucypigr.github.io/Diep-gg/
- 基準 M08 c66717055084acae8af65f5613ea41f8a873fb56。新版 World 預設 attributes，舊技能相關測試顯式 legacy；八屬性參數 src/core/attributes.ts，UI src/ui/attribute-panel.ts。
- 25形態、32變異、50參賽者，固定60Hz及既有渲染池維持。AI 16構築僅在正式模式投資屬性；隔離舊技能場保留。
- 驗證入口：npm run check、npm test、npm run build、npm run e2e；Actions 保存實際截圖與五種子報告。尚未核對 CI/部署之前不標已發布。
- 下一步：完成 M08.1 驗收，後續才進 M09；iPhone真機畫面／效能與長期平衡待玩家實測。請勿建立其他遊戲的 Notion 日誌。
