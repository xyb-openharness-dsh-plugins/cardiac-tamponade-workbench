# 里程碑证据账本（MILESTONE-EVIDENCE · 小心包宝 TampoPal · CX-014D · Issue #192）

- **M0–M2（需求/原型基线）**：`prototypes/v0.1/{index.html,app.js,style.css,demo-data.js,primer-data.js,primer.js,primer.css,page-view.js,page-view.css,trial-match.js}`、`data/trials-2026.json`（22 项研究快照）。
- **M3–M5（Schema/SQLite/服务端/外壳）**：`schema/0001_initial.sql` & `schema/schema.sql`（24 表，SHA-256 `8d1a12712e64801d80b8ef80b037cbe5063b069de32edaa692d37b63afba0543`）、`lib/db.mjs`、`dsh/{index.js,workbench.js,server.js,mineru.js}`、`src/client.js` → `lib/client.js`、`public/*`。
- **M6（门禁、单测与 Puppeteer 实渲验收）**：
  - `npm run check`：退出码 0（28 个 JS 文件语法通过；CSS 覆盖使用 115 类、未定义 0 类；文案红线 8 条规则 0 命中；路由前缀同源 `API_PREFIX=cardiac-tamponade`；`ui-parity` 10 件一致）。
  - `npm test`：退出码 0，16/16 全部通过（11 个测试文件，包含 SQLite CRUD、私密三出口隔离、MinerU 8 项指标抽取、22 项试验快照 `/api/trials`、粗筛纯函数、打包内容检查）。
  - `node scripts/capture-shots.mjs`：退出码 0，0 console/page errors，生成并经 `read_file` 肉眼审阅 `docs/screenshots/01-overview.png`、`02-metrics-3d-flip.png`、`03-onemap.png`。
- **M7（打包与 GitHub Release）**：`npm pack --pack-destination release/` 生成 `release/xyb-community-cardiac-tamponade-workbench-0.1.0.tgz` 并推送 `main` 与 `v0.1.0` tag、发布 GitHub Release。
- **未执行项**：本机 DSH Desktop 实机装机（按分工由协调者统一收口，不修改 `.github` 或 DSH Desktop profile 文件）。
