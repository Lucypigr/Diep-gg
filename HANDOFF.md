# CORE EVOLUTION 開發交接
2026-12-17（台灣）｜M09.2 v0.9.2 肉鴿變異大型擴充
- 基準 main c2a3a203c1194e84d59b6d94f74546b357a7fc46；原發布 v0.9.1 bd600c832534c106903551e1306e506e508b8a56。
- mutations.ts / mutation-combat.ts / combat.ts / skill-combat.ts / advanced-skills.ts / spatial.ts / world.ts：擴充64變異、共用事件及池；ai-build.ts 更新策略偏好；main.ts / mutation-menu.ts / arena-renderer.ts 擴充原創圖示、戰鬥標記、隔離測試場。
- 原520測試均保留覆蓋（資料總數與版本斷言相應更新），新增32逐項效果與交互、手機／高密度 E2E。五種子報表沿用 reports/m09-five-seeds.json。Actions 配對基準改為 v0.9.1。
- 遠端驗證 [Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/50079001555)：517 Vitest＋41 Playwright＝558項全數通過；[測試截圖及報表](https://github.com/Lucypigr/Diep-gg/actions/runs/50079001555/artifacts/17129682389)。 正式發布 [898aed2](https://github.com/Lucypigr/Diep-gg/commit/898aed24a8fbe2fddc44ef9b2fc8cc4866f1bd9f)，[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/50082510781) 再次517 Vitest＋41 Playwright＝558項全數通過、Pages部署成功；[正式測試截圖與報表](https://github.com/Lucypigr/Diep-gg/actions/runs/50082510781/artifacts/17130468872)。公開網站實際核對 v0.9.2、正常50/50戰局、暫停及主選單、隔離變異測試場與分裂火網套用（3/8、39屬性點）。
- 正式main另一組配對：高畫質60秒17.94→17.76 FPS（P95均100ms），固定192彈11.09→10.99 FPS（P95 200→183.4ms），原32混合9.25→9.18 FPS；新增64池混戰10.95 FPS（P95 250ms、最差366.6ms、模擬19.52秒／實時20.03秒、模擬CPU累計461.4ms、峰值191彈／21召喚／17場域／22視效）。五種子結果完全一致。
- 同runner SwiftShader 1280×720 高畫質 v0.9.1→v0.9.2：正常60秒 16.17→15.80 FPS（P95均116.7ms、最差200.1→183.4ms、模擬CPU 3419.5→3348.3ms）；固定192彈9.85→10.04 FPS（P95均216.7ms）；原32混合壓力8.11→8.09 FPS（P95 283.3→316.6ms）。新增64池50人壓力20秒9.55 FPS（P95 266.6ms、最差383.3ms、模擬19.42秒、峰值191彈／21召喚／17場域／22視效）。非iPhone真機。
- 五個固定種子共250名參賽者，716次合法變異選擇、63種自然獲選，非法成長0；四局1500秒、一局1171.17秒最後存活者勝，首分鐘45／46／50／48／50人存活，結束4／2／6／1／5人；峰值53彈／22召喚／18場域。自然未選齊64種不代表未實作，32新增均有逐項行為測試。
- 本機完整瀏覽器回歸40項通過，舊v0.9.1混合負載一次未達75%模擬時間門檻，單項重跑通過；未調整門檻。 Notion 搜尋無本遊戲專屬頁，不寫入其他專案。M10 未開始。

2026-12-17（台灣）｜v0.9.1 肉鴿變異隨機性修復
- 基準 main cb6f193dec1efb2cd22f5da3e2df65bbe4f19fda（v0.9.0，M10 尚未開始）。src/main.ts 於正式模式 restart()（開始及重開共用入口）更新 seed；URL 顯式 seed 與隔離 scenario 固定種子維持。World／mutations／battlefield 既有種子流與候選快取無需重寫。
- 82 項本機變異測試、TypeScript、正式建置通過；8種子首個三選一均不同、相同種子結果可重現。本機 Playwright 3/3 通過（正常入口／重開、固定 seed=0 與不同種子 Lv.5、手機跨門檻八次變異）；正式發布 [bd600c8](https://github.com/Lucypigr/Diep-gg/commit/bd600c832534c106903551e1306e506e508b8a56)；[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/50023343391) 482 Vitest＋38 Playwright＝520項全數通過，Pages部署成功。正式站 v0.9.1、50/50、重開種子 2746828 → 3834999934 已核對；FPS診斷面板於下一次刷新顯示新 seed。iPhone 真機未測。 原32變異及50人競技不變。
- 無新增素材、未啟動 M10；Notion 未指定。

2026-12-16（台灣）｜M09 v0.9.0
- 基準 main 8e005051f631ebf19c40e3071fc282a47b0546f8，遊戲發布基準05b18760f361c3bd325b8024db2df996520f308e。
- src/core/battlefield.ts：四特殊、六事件、合法掉落／計分、補給、AI公開事件決策與記錄；World與Combat接線，src/render及main支援圖集、預警、雷達／HUD。正式模式八屬性與左右觸控保持，舊技能不恢復。
- tests/battlefield.test.ts、tests/attributes.test.ts、e2e/game.spec.ts；五種子報告 reports/m09-five-seeds.json，CI以v0.8.2遊戲SHA配對效能。隔離event-demo僅7人、event-stress實際50人；正式50人不更動。
- 驗證分支 [Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49773835144)：481 Vitest＋37 Playwright＝518項全數通過；[測試截圖及五種子報表](https://github.com/Lucypigr/Diep-gg/actions/runs/49773835144/artifacts/16987556765)。同runner SwiftShader 1280×720 正常高畫質 v0.8.2→v0.9.0 15.98→16.04 FPS，固定密集彈道10.15→10.11 FPS，效能模式25.59 FPS（10秒）。非iPhone真機。
- 正式發布 [f5062af](https://github.com/Lucypigr/Diep-gg/commit/f5062af72f60fba60233edac97298c920308a28b)：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49776833068) 481 Vitest＋37 Playwright共518項全數通過並部署成功；[正式驗證截圖與報表](https://github.com/Lucypigr/Diep-gg/actions/runs/49776833068/artifacts/16989413147)。正式站實際核對 v0.9.0、正常入口50/50與八屬性入口、隔離50人核心事件預告、啟動、雷達、實戰與血條。
- main同runner SwiftShader正常高畫質12.22→12.17 FPS、固定192彈7.82→7.77 FPS、混合變異6.25→6.28 FPS、效能畫質18.83 FPS（10秒），新增50人核心混戰5.97 FPS（20秒、P95 333.3ms、最差433.3ms、峰值41彈、存活38、模擬CPU累計1209.0ms、渲染建構112.0ms）。核心事件負載本身無舊版等價；非iPhone真機，仍需最佳化及實機驗收。
- 核心/懸賞自然完成率低，需後續平衡。Notion尚未指定本專案專屬頁面。M10未開始。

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
