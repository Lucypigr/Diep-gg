# CHANGELOG
## v0.2.0 — M02 50 輛坦克競技場（2026-12-15，台灣）
- 預設 50 名獨立參賽者，共用戰鬥規則、資源實體拾取與 6 種合法一次性技能；安全格狀出生、四區 440 資源。
- 新增競技積分、擊殺來源、死亡掉落上限、淘汰排名、最後存活及 25 分鐘時間裁決；強化排行榜、HUD、有限感知雷達、死亡效果。
- 分批 AI 決策、動態坦克/碎片及靜態資源空間索引、池重用、視野外特效剔除、低畫質方案和唯讀效能統計。保留固定 60Hz 全局模擬，未改武器數值。
- M01 39 項原則測試保留。第一次 M02 模擬第 60 秒只剩 4 輛；調校採集優先及威脅反應後固定 seed 7291 全局 25 分鐘，第 60 秒剩 46 輛、25 分鐘剩 7 輛，48 名曾升級、47 名曾購買技能、AI 43 次擊殺、最高 Lv.25、峰值 49 投射物。未使用傷害/射速減益；不代表所有 seed 的平衡均已完成。
- 本機 npm ci、TypeScript、Vitest 與 Vite 建置通過；本機 Chromium 系統沙箱 socket 限制無法啟動，送 validation 分支至維持 Ubuntu 24.04 / Node22 的遠端 CI；僅 main 可以發布。
- Notion 專案頁面未指定，待同步；M03 未開始。

## v0.1.0 — M01 核心戰鬥與開發環境（2026-12-14，台灣）
- 原創 Phaser 科幻戰場、4800×4800 地圖、障礙、攝影機、雷達、坦克機身及砲塔。
- 移動、射擊、固定步長、空間分區、投射物池及生命週期、受擊粒子／閃光、原創合成音效。
- 三種資源擊碎與實際拾取、連續升級、Lv.40 / 39 點、六種唯一技能及 AI 相同規則。
- 5 名獨立 AI；另實作 50 輛 M01 AI 壓力情境，非 M02。
- 桌面及手機雙指搖桿、暫停、死亡重來、技能配點、畫質切換；原創 UI。
- 建立鎖定依賴、GitHub Pages Actions、README、AGENTS、PLAN、DESIGN（原 GDD 20 頁全文）、ASSET_CREDITS。
- 本機驗證：TypeScript 通過；Vitest 39/39；Vite 正式建置通過（JS 1.51 MB，gzip 約 350 KB）；Playwright 4/4，含桌面採集升級配點、雙指及直橫向、死亡重來、壓力。
- 1280×720 Chromium Headless Shell 軟體 WebGL，AMD EPYC 9V74，固定 seed 7291，50 輛起始、約 9.32 模擬秒、末段 14 輛存活、峰值 92 投射物、末段 18、平均約 41.27 FPS；非手機真機。
- 手機 844×390、390×844，Chromium 模擬觸控，非 iPhone 實機。首升目標與更長時間壓力仍需真人試玩；正式部署結果需查 GitHub Actions。
- Notion 未指定，日誌僅 GitHub。
- CI 首輪：GitHub Actions run 49159516081 在 Ubuntu 26.04 的 Playwright 安裝階段失敗；已固定 Ubuntu 24.04，相容性重驗中；未部署未驗證版本。
- 首輪 npm ci 報告開發依賴稽核警告（4 項），另行確認；不因此宣稱依賴零漏洞。
- CI 第二輪：Ubuntu 24.04 Chromium 安裝通過，手機、死亡重開與壓力測試通過；桌面固定等待在較慢 runner 下超時。改為等待真實掉落，訓練測試場景隔離 AI 並延長逐步移動窗口，不變更預設遊戲。
- 鎖定依賴更新：Vite 6.4.6、Vitest 5.1.2；本機 npm audit 回報 0 項已知漏洞，TypeScript、39 項核心測試及建置重新通過。
- 第三輪遠端驗證（遊戲程式 commit 187f7d21a2640108694e816ac74e5476cf65b5ae，Actions run 49159923647）：npm ci、型別檢查、39/39 Vitest、正式建置、4/4 Playwright、截圖 artifact 全部通過。壓力場景 50 輛起始、峰值 91 顆、末段 19 顆、17 輛存活、33.48 FPS（遠端軟體 WebGL，7.58 模擬秒）。
- 發布唯一阻礙：GitHub API has_pages=false，configure-pages 回報 Not Found；尚未部署。需由 repository 管理者在 Settings > Pages > Source 選 GitHub Actions，再重跑驗證發布 workflow。此筆僅更新文件，不改已驗證遊戲程式。

- 發布完成（2026-12-14 台灣）：管理者啟用 Pages 後重跑 Actions run 49159923647 attempt 2；verify 與 deploy 均成功，39/39 Vitest、4/4 Playwright、正式建置及 artifact 通過。壓力場景固定 seed 7291，50 輛起始、23 輛存活、峰值 91 顆投射物、末段 24 顆、31.27 FPS（CI Chromium 軟體 WebGL，6.27 模擬秒）。發布程式 commit 187f7d21a2640108694e816ac74e5476cf65b5ae；公開網址 https://lucypigr.github.io/Diep-gg/ 。正式 Chrome 瀏覽器已開啟開始畫面、進入戰場、顯示 HUD 與六種技能配點介面，未見遊戲來源 console error；完整操作流程由 CI E2E 驗證，iPhone 真機 FPS 與首升節奏仍待實測。尚未指定 Notion 開發日誌頁面。未開始 M02。

