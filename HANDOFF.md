# CORE EVOLUTION 開發交接
2026-12-16（台灣）｜M09 v0.9.0
- 基準 main 8e005051f631ebf19c40e3071fc282a47b0546f8，遊戲發布基準05b18760f361c3bd325b8024db2df996520f308e。
- src/core/battlefield.ts：四特殊、六事件、合法掉落／計分、補給、AI公開事件決策與記錄；World與Combat接線，src/render及main支援圖集、預警、雷達／HUD。正式模式八屬性與左右觸控保持，舊技能不恢復。
- tests/battlefield.test.ts、tests/attributes.test.ts、e2e/game.spec.ts；五種子報告 reports/m09-five-seeds.json，CI以v0.8.2遊戲SHA配對效能。隔離event-demo僅7人、event-stress實際50人；正式50人不更動。
- 等完整驗證及部署，iPhone真機待測。Notion尚未指定本專案專屬頁面。M10未開始。

2026-12-16（台灣）｜M08.1.1 v0.8.2
- 基準 main 82147376467d0ab01d6ab2b6a9e0107e49464b67。新增屬性基礎數值目前→下一級、作用及成功回饋（src/ui/attribute-preview.ts、attribute-panel.ts）；擴大左右觸控區（controls.ts、touch-vector.ts、style.css、index.html）。不改戰鬥平衡、成長規則或里程碑 M09。
- 規格與測試：全部25形態預覽對照真實購買、6px死區及30px滿幅、直橫向雙指和中心開火／取消、UI隔離。
- 正式發布 [05b1876](https://github.com/Lucypigr/Diep-gg/commit/05b18760f361c3bd325b8024db2df996520f308e)：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49767978347) 452 Vitest＋34 Playwright，共486項全數通過，Pages部署成功。正式站已核對 v0.8.2、50/50、屬性面板八項目前→下一級數值與效果說明。iPhone真機操作感仍待玩家實測。
- Notion未指定本專案專屬開發頁面，未同步。

2026-12-16（台灣）｜M08.1 v0.8.1
- GitHub: Lucypigr/Diep-gg，main；正式 https://lucypigr.github.io/Diep-gg/
- 基準 M08 c66717055084acae8af65f5613ea41f8a873fb56。新版 World 預設 attributes，舊技能相關測試顯式 legacy；八屬性參數 src/core/attributes.ts，UI src/ui/attribute-panel.ts。
- 25形態、32變異、50參賽者，固定60Hz及既有渲染池維持。AI 16構築僅在正式模式投資屬性；隔離舊技能場保留。
- 驗證入口：npm run check、npm test、npm run build、npm run e2e；Actions 保存實際截圖與五種子報告。[驗證分支CI](https://github.com/Lucypigr/Diep-gg/actions/runs/49724837333) 424 Vitest＋33 Playwright共457項通過，五種子與本機一致，非法0。[截圖及統計](https://github.com/Lucypigr/Diep-gg/actions/runs/49724837333/artifacts/16965639374)。驗證commit 2a39bef5349657a49b8c6c391e3efd53ee999b4c；正式發布commit 0179c8c363a332012ff3658e22568bcfc377d356；[main CI及Pages部署](https://github.com/Lucypigr/Diep-gg/actions/runs/49727439221) 完整457項通過。正式網站首屏v0.8.1、50/50戰局、屬性面板展開／收合期間戰局繼續已驗證。main同runner正常高畫質10.46→10.63 FPS（非真機）。
- 下一步：M08.1 已發布，後續才進 M09；iPhone真機畫面／效能與長期平衡待玩家實測。請勿建立其他遊戲的 Notion 日誌。
