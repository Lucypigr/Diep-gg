# 鋼核進化 CORE EVOLUTION
v0.9.2 · M09.2 肉鴿變異大型擴充

前版 v0.9.1 正式發布 [bd600c8](https://github.com/Lucypigr/Diep-gg/commit/bd600c832534c106903551e1306e506e508b8a56)；[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/50023343391) 482 Vitest＋38 Playwright＝520項全數通過，Pages部署成功。正式站 v0.9.1、50/50、重開種子 2746828 → 3834999934 已核對；FPS診斷面板於下一次刷新顯示新 seed。iPhone 真機未測。

### M09.2 64 種肉鴿變異
- 八類各 8 種，Lv.5～40 每五級三選一，最多 8 個；相容候選與種子回放保留，不恢復正式模式的舊技能樹。
- 新增分裂彈匣、扇形火網、回旋彈頭、磁導彈頭；延時炸彈、重力爆破、連環引爆、雷區部署；破盾彈、遠距校準、致命節奏、穿透聚焦；應急護盾、偏轉力場、能源修復、動能裝甲；衝鋒震波、脫離引擎、動能穿刺、巡航推進；防禦無人機、修復無人機、集中火力、雷霆陣型；火焰、冰霜、電荷、腐蝕彈頭；相位彈頭、能量吸收、時間干擾、量子回擊。
- 主選單「變異測試場」或 `?scenario=mutation-expansion-lab&seed=7291`：無舊技能的正式屬性規則，64 張卡及六套測試構築。原 `mutation-lab` 繼續保留舊技能相容場。50 人新變異混合壓力：`?scenario=mutation-expansion-stress&seed=7291`。
- 遠端驗證 [Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/50079001555)：517 Vitest＋41 Playwright＝558項全數通過；[測試截圖及報表](https://github.com/Lucypigr/Diep-gg/actions/runs/50079001555/artifacts/17129682389)。 正式發布 [898aed2](https://github.com/Lucypigr/Diep-gg/commit/898aed24a8fbe2fddc44ef9b2fc8cc4866f1bd9f)，[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/50082510781) 再次517 Vitest＋41 Playwright＝558項全數通過、Pages部署成功；[正式測試截圖與報表](https://github.com/Lucypigr/Diep-gg/actions/runs/50082510781/artifacts/17130468872)。公開網站實際核對 v0.9.2、正常50/50戰局、暫停及主選單、隔離變異測試場與分裂火網套用（3/8、39屬性點）。
- 正式main另一組配對：高畫質60秒17.94→17.76 FPS（P95均100ms），固定192彈11.09→10.99 FPS（P95 200→183.4ms），原32混合9.25→9.18 FPS；新增64池混戰10.95 FPS（P95 250ms、最差366.6ms、模擬19.52秒／實時20.03秒、模擬CPU累計461.4ms、峰值191彈／21召喚／17場域／22視效）。五種子結果完全一致。
- 同runner SwiftShader 1280×720 高畫質 v0.9.1→v0.9.2：正常60秒 16.17→15.80 FPS（P95均116.7ms、最差200.1→183.4ms、模擬CPU 3419.5→3348.3ms）；固定192彈9.85→10.04 FPS（P95均216.7ms）；原32混合壓力8.11→8.09 FPS（P95 283.3→316.6ms）。新增64池50人壓力20秒9.55 FPS（P95 266.6ms、最差383.3ms、模擬19.42秒、峰值191彈／21召喚／17場域／22視效）。非iPhone真機。
- 五個固定種子共250名參賽者，716次合法變異選擇、63種自然獲選，非法成長0；四局1500秒、一局1171.17秒最後存活者勝，首分鐘45／46／50／48／50人存活，結束4／2／6／1／5人；峰值53彈／22召喚／18場域。自然未選齊64種不代表未實作，32新增均有逐項行為測試。

### M09 v0.9.0 歷史驗證

驗證分支 [Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49773835144)：481 Vitest＋37 Playwright＝518項全數通過；[測試截圖及五種子報表](https://github.com/Lucypigr/Diep-gg/actions/runs/49773835144/artifacts/16987556765)。同runner SwiftShader 1280×720 正常高畫質 v0.8.2→v0.9.0 15.98→16.04 FPS，固定密集彈道10.15→10.11 FPS，效能模式25.59 FPS（10秒）。非iPhone真機。

正式發布 [f5062af](https://github.com/Lucypigr/Diep-gg/commit/f5062af72f60fba60233edac97298c920308a28b)：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49776833068) 481 Vitest＋37 Playwright共518項全數通過並部署成功；[正式驗證截圖與報表](https://github.com/Lucypigr/Diep-gg/actions/runs/49776833068/artifacts/16989413147)。正式站實際核對 v0.9.0、正常入口50/50與八屬性入口、隔離50人核心事件預告、啟動、雷達、實戰與血條。

main同runner SwiftShader正常高畫質12.22→12.17 FPS、固定192彈7.82→7.77 FPS、混合變異6.25→6.28 FPS、效能畫質18.83 FPS（10秒），新增50人核心混戰5.97 FPS（20秒、P95 333.3ms、最差433.3ms、峰值41彈、存活38、模擬CPU累計1209.0ms、渲染建構112.0ms）。核心事件負載本身無舊版等價；非iPhone真機，仍需最佳化及實機驗收。

### M09 動態戰場
- 外圍保留初期基礎採集，內圈高價值爭奪；4800×4800、原有障礙與通道不變。特殊資源：黃金能源250 XP（限時）、游離核心150 XP（移動）、防禦晶簇350 XP（預警反擊）、巨型古代核心1000 XP（中立範圍及彈道攻擊，擊毀者另+10分）。全部須接觸實體掉落才獲得經驗。
- 六種事件：能源風暴、古代核心啟動、資源枯竭、重力異常、軍械補給、霸主懸賞。2分鐘後首次預告12秒，其後約2～3分鐘一次；HUD與雷達顯示區域及剩餘時間。補給接觸即獲24秒暫時強化；懸賞僅公開領先者大致區域，合規淘汰+15分。
- 事件隔離驗收（7名參賽者）：`?scenario=event-demo&event=core&seed=7291`，event可用 storm/core/drought/gravity/supply/bounty；`?scenario=event-stress&event=core&seed=7291` 為獨立50人事件壓力測試。兩者不改正式入口或戰績。正常模式不預先跳時間。
- 正式入口仍為新版八屬性、左右觸控、50人、25形態、32變異，舊技能只在隔離相容模式。

正式發布 [05b1876](https://github.com/Lucypigr/Diep-gg/commit/05b18760f361c3bd325b8024db2df996520f308e)：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49767978347) 452 Vitest＋34 Playwright，共486項全數通過，Pages部署成功。正式站已核對 v0.8.2、50/50、屬性面板八項目前→下一級數值與效果說明。iPhone真機操作感仍待玩家實測。

M08.1 驗證分支 [2a39bef](https://github.com/Lucypigr/Diep-gg/commit/2a39bef5349657a49b8c6c391e3efd53ee999b4c) 已通過 [Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49724837333)：424 Vitest＋33 Playwright，共457項；五種子3926次合法屬性強化、734次合法變異選擇。[手機截圖與統計](https://github.com/Lucypigr/Diep-gg/actions/runs/49724837333/artifacts/16965639374)。同runner高畫質正常戰局12.43→12.41 FPS（SwiftShader，非iPhone真機）。正式發布 [0179c8c](https://github.com/Lucypigr/Diep-gg/commit/0179c8c363a332012ff3658e22568bcfc377d356)：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49727439221) 424＋33項全部通過，Pages 部署成功，線上確認 v0.8.1、50/50、八項屬性面板展開收合及戰局不中斷。main 同 runner 正常高畫質10.46→10.63 FPS，效能模式17.86 FPS；非真機。

上一版 M08 v0.8.0 已正式發布（2026-12-16 台灣）；[main 驗證及部署](https://github.com/Lucypigr/Diep-gg/actions/runs/49617566844)，兩輪各 357 Vitest＋28 Playwright（385 項）均通過，正式入口 50/50 和 AI 觀摩已驗證。iPhone 真機效能待測。

原創 2D 俯視角科幻競技坦克遊戲。單人本機模擬，49 名獨立 AI、4800×4800 四區戰場、440 個能源資源，擊碎資源後必須拾取能量才會升級。等級上限 40，正式戰局共八項即時屬性配點，每項上限8級，單局39點。原112技能只保留於隔離相容測試，不在正式戰局購買或生效。

- **普通成長：**生命、恢復、撞擊、傷害、攻速、彈速、穿透、移速；配點面板直接展示目前 → 下一級的實際基礎數值與作用說明，成功強化立即顯示本次變化。
- 正式入口：https://lucypigr.github.io/Diep-gg/
- 電腦：WASD／滑鼠／左鍵，Space 當前能力、Q 切換能力、Tab 屬性配點、Esc 暫停。
- 手機：左右擴大觸控區，左側觸碰方向即移動、右側按住即射擊（中心維持原瞄準方向）、滑動改方向，雙指獨立控制；可切換自動射擊，支援直橫向；有職業或變異主動能力時顯示共用能力鍵與切換、冷卻。
- Lv.8 選擇8種基礎職業；Lv.22 選擇該分支2種進階職業。免費進化，保留屬性、變異、當前生命比例及有效冷卻。按「屬性配點」展開，單點 + 即時強化，不暫停、不需確認，點數可保留。
- Lv.5、10、15、20、25、30、35、40 各一次三選一，最多8種不同變異，不消耗屬性點。跨級先按實際門檻順序處理進化與變異；按狀態欄「變異」查看本局能力。AI使用同樣三選一規則。
- AI：原16種構築方向、八個性及五難度，改為八屬性權重配點，仍依職業、變異、近期戰鬥及觀察調整。正式模式不搜尋舊融合天賦；保留有限感知及戰術反制。結算顯示屬性、變異及戰績。
- AI構築觀摩：主選單「舊構築反制觀摩」或 `?scenario=ai-build-demo&diagnostics=1`，隔離五種合法高等構築交戰。FPS診斷顯示附近可見AI、規劃與反制可信度。正常入口不顯示對手的隱藏構築。
- 變異測試場：主選單「變異測試場」或 `?scenario=mutation-lab`，選擇職業後點「變異」，可檢視64種變異、加入單項測試或載入六套合法技能構築。時空回溯加入既有共用能力鍵。隔離壓力：`?scenario=mutation-stress&seed=7291`；跨門檻驗證：`?scenario=mutation-test`。
- 舊技能相容測試場：主選單「舊技能相容測試場」或 `?scenario=skill-lab`，提供39點、十二套合法構築（M05六套＋M06六套）與固定／移動目標；不影響正式戰局。`?scenario=skill-stress` 是50人混合技能壓力情境，測試機淘汰後仍持續量測其他存活 AI（僅隔離診斷，不改正式死亡流程）。
- 職業測試場：主選單「職業測試場」或 `?scenario=job-lab`，可切換全部 25 種形態、測試目標與障礙，不計正式戰績。`?scenario=profession-stress` 為 50 輛混合形態合法投射物及能力密集負載；`?scenario=evolution-test` 為隔離的大 XP 碎片進化測試。
- 預設 50 輛坦克，單局淘汰、25 分鐘上限；每拾取 100 XP 得 1 分、擊殺得 20 分，時間到只比較存活者。
- 手機排行榜預設收合，雷達僅顯示 750 單位範圍敵人。
- 正式戰局每次開始／重開產生新的 32-bit 亂數種子；按「FPS」可查看當局 seed。入口加上 `?seed=7291` 可固定重現地圖、AI、變異及事件；隔離測試場未顯式指定 seed 時保留 7291。舊 `?stress` URL 仍可使用，與正式規則相同。
- 畫質：在戰場右上角按 FX 依序切換自動、高、標準、效能；自動有 15/30 秒持續判定及冷卻，畫質偏好儲存於 LocalStorage。效能模式縮小實際繪圖緩衝區（長寬 70%），CSS 與世界視野不變。
- 手機實測：按 FPS 或以 `?diagnostics=1` 進入，顯示 FPS、平均與 P95 影格時間、畫質及繪圖緩衝區、存活與彈量。
- 開發診斷：`window.coreDiagnostics()`（唯讀；FPS、影格時間、AI / 模擬 / CPU 渲染建構耗時、坦克 / 投射物 / 資源 / 碎片數）。

- 開始畫面可切換休閒、標準、挑戰；標準五種難度比例為 10／16／14／7／2，數值完全相同，差異來自反應、瞄準、閃避與戰術。八種個性獨立分配。
- M03 開發診斷：`?scenario=ai-demo&diagnostics=1` 為獨立場景，顯示可見 AI 的感知圓、預判線及撤離方向。公開正常戰局仍是 50 人；未啟用 FPS 時不畫診斷線。

v0.3.0 已於 2026-12-15（台灣）正式部署：[發布驗證](https://github.com/Lucypigr/Diep-gg/actions/runs/49347585315)；78 項 Vitest + 13 項 Playwright 全數通過，正式入口版本與建置資源一致。高畫質同 runner 60 秒 16.64→16.11 FPS，效能畫質短測 26.00 FPS；非 iPhone 真機。詳細數據、戰局與已知限制見 CHANGELOG。

v0.4.0 已於 2026-12-15（台灣）發布：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49363618243)；兩輪 122 Vitest +17 Playwright 全數通過。正式入口50人、v0.4.0、線上圖鑑與部署能力實際驗證通過。全部25形態均可於隔離測試場操作，五種子完整競技與逐職業統計見 CHANGELOG；正常高畫質同 runner 16.0→16.1、18.0→17.9 FPS，效能畫質 25.97／28.60 FPS（10秒），未測iPhone真機。重裝職業存活偏強，後續需平衡。

v0.5.0 已於 2026-12-15（台灣）正式發布：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49375251862)；兩輪179 Vitest＋20 Playwright 全數通過，正式入口 v0.5.0 及50人戰局、四系技能樹已實際驗證。正常高畫質同 runner 14.70→15.98、18.05→18.03 FPS；效能畫質10秒23.38／28.05 FPS，非iPhone真機。五種子、六構築、手機與壓力報表以及已知平衡限制見 CHANGELOG。

v0.6.0 已於 2026-12-16（台灣）正式發布：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49587693269)；兩輪260 Vitest＋22 Playwright共282項全數通過；正式站 v0.6.0、50人戰局、八系與16融合介面已確認。兩輪相同 runner 正常高畫質 18.06→18.02、18.08→18.00 FPS；高密度混合 10.77／10.99 FPS，非iPhone真機。五種子與合法分配統計、實戰截圖及已知限制見 CHANGELOG。

v0.7.0 已於 2026-12-16（台灣）正式發布：[main Actions](https://github.com/Lucypigr/Diep-gg/actions/runs/49602098815)；309 Vitest＋25 Playwright共334項全數通過；正式入口50/50、32變異、跨級三選一與保留39技能點已實測。五種子704次合法選擇、32種皆觸發、重複及非法0；高畫質正常戰局同runner 18.02→17.88 FPS，混合高壓9.07 FPS（軟體WebGL，非真機）。[完整截圖與報表](https://github.com/Lucypigr/Diep-gg/actions/runs/49602098815/artifacts/16910142514)，詳細數據及限制見 CHANGELOG。

## 開發
Node.js 22 LTS，`npm ci`、`npm run dev`；網址含 /Diep-gg/。
`npm run check`、`npm test`、`npm run build`、`npx playwright install chromium`、`npm run e2e`。
Phaser 3.90.0、TypeScript 5.9.3、Vite 6.4.6、Vitest 5.1.2、Playwright 1.56.1，依賴鎖定於 package-lock.json。
無後端。GitHub Pages 已啟用 Actions source，透過 Actions 上傳 dist。v0.2.0 已於 2026-12-15（台灣）正式部署；[驗證與部署紀錄](https://github.com/Lucypigr/Diep-gg/actions/runs/49332485470)。52 項 Vitest、6 項 Playwright 全數通過。60 秒軟體 WebGL 平均 16.62 FPS，未達 60 FPS；不代表 iPhone 真機效能。

v0.2.1 已於 2026-12-15（台灣）正式部署：[發布驗證](https://github.com/Lucypigr/Diep-gg/actions/runs/49339425016)；60 項 Vitest + 10 項 Playwright 通過。兩次同 runner 高畫質 60 秒 FPS 分別 14.82→20.28、9.21→12.75（+36.9%／+38.4%），效能模式短測 31.00／19.80 FPS；SwiftShader 非 iPhone 效能，尚未達 60 FPS。完整數據見 CHANGELOG。

M02.1 預生成原創圖集、重用 Sprite 及文字、TileSprite 格線，保持 M02 戰鬥／AI／60Hz 規則不變。WebGL 關閉多重取樣，保留圖集抗鋸齒及線性過濾；固定步長累積使用實際影格間隔（長停頓最多補 15 步），避免低 FPS 時 Phaser 平滑 delta 造成模擬變慢。繪圖 CPU 與 Phaser 提交 CPU 分開量測，實際 GPU raster 時間未取得。

測試情境：`?scenario=training` 固定三個入門晶片、無 AI 干擾；`?scenario=duel` 低血量近距離敵人，用於驗證死亡結算。`?scenario=render-stress` 為隔離開發情境，50 輛以原射速/射程朝外射擊 10 模擬秒後回到原 AI，用於重現 100+ 投射物，不影響正式入口。預設入口不啟用這些情境。


M02 發布流程：validation/** 不部署；通過才推進 main，main 重新驗證後部署。由截圖查到直向畫布問題，修正後取消前一個發布工作，最終 main 完整 CI 通過再部署。
