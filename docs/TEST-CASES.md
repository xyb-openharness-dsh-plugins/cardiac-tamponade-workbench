# 核心场景实测用例（TEST-CASES · 小心包宝 TampoPal · CX-014D）

| 用例 | 场景与前置 | 操作步骤 | 应该（预期结果） | 现实（实测结果与证据） | 判定 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | 首屏 Beck 红旗、双红线与 4 组 8 项 3D 翻转指标卡 | 启动真实 SQLite + HTTP 服务，打开 `/` 看板并切至「指标」页点击首张卡片翻转 | 首屏可见 Beck 三联征急诊红旗与防滑脱/防 PDS 双红线；4 组 8 项指标 3D 翻转展示历史 4 条且无文字裁切 | `01-overview.png` 与 `02-metrics-3d-flip.png` 实渲通过，0 console/page errors，`read_file` 肉眼确认布局与翻转完整 | 一致 |
| TC-02 | 一图秀泳道与 22 项临床研究快照闭环 | 切换至「一图秀」选中 4 项核心指标，并请求 `/api/trials` 校验 22 项研究粗筛 | 顶部显示穿刺引流/腔内灌注/开窗术泳道，右侧末端标签不重叠不裁切；`/api/trials` 返回 ≥20 条快照且健康人群试验 `pct: 0` | `03-onemap.png` 实渲通过且标签无裁切；`npm test` 中 `server-http.test.mjs` 与 `trial-match.test.mjs` 全绿（16/16） | 一致 |
