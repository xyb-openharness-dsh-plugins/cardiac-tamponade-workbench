# 开发计划（DEV-PLAN · 小心包宝 TampoPal · CX-014D · Issue #192）

- M0/M1：需求拆解与数据契约冻结（4 组 8 项指标、Beck 三联征急诊红旗、防滑脱/防 PDS 双红线、穿刺/灌注/开窗泳道、`data/trials-2026.json` 22 项快照）。
- M2：HTML 交互原型 `prototypes/v0.1`（3D 翻转指标卡、一图秀、临床试验粗筛、疾病概要 `?` 整页视图）。
- M3/M4：SQLite 24 表增量迁移（`schema/0001_initial.sql`）、`lib/db.mjs`、`dsh/workbench.js`、`dsh/server.js`、`dsh/mineru.js`。
- M5：DSH customFrame 客户端外壳 `src/client.js` → `lib/client.js` 与 `public/` 定点移植。
- M6：全套单测（11 文件）、门禁脚本 `npm run check`、Puppeteer 三张实渲截图肉眼验收。
- M7：`npm pack --pack-destination release/`、`main` 与 `v0.1.0` tag 推送、GitHub Release 发布。
