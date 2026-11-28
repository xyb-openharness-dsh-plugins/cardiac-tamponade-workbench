# 原型与生产差异矩阵（DIFF-MATRIX · 小心包宝 TampoPal · CX-014D）

| 模块 / 页面 | 原型源 (`prototypes/v0.1`) | 生产产物 (`public/` + `dsh/` + `lib/`) | 一致性校验 |
| :--- | :--- | :--- | :--- |
| 看板与 Beck 急诊红旗/双红线 | `index.html` + `app.js` | `scripts/migrate-public.mjs` 定点移植，接入 `/api/bootstrap` | `check-ui-parity.mjs` PASS |
| 4 组 8 项 3D 翻转指标卡 | `demo-data.js` + `style.css` | SQLite `metric_groups` / `metric_defs` / `lab_results` 同源读取 | `test/db-crud.test.mjs` PASS |
| 多指标一图秀与 3 泳道 | SVG `padR=168` + `treatment_courses` | 同步读取 `treatment_courses` 与 `lab_results` | Puppeteer 实渲截图验收 |
| 22 项临床试验粗筛 | `trial-match.js` + `data/trials-2026.json` | `dsh/workbench.js` `trialMatch()` 读取 `data/trials-2026.json` | `test/trial-match.test.mjs` + `server-http.test.mjs` |
| 原生 AI 对话壳 | `agent-pane` 演示坞 | `src/client.js` → `lib/client.js` (`customFrame: true`) | `check-agent-pane-contract.mjs` PASS |
