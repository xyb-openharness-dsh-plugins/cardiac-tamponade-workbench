# Schema 冻结契约（小心包宝 TampoPal · 恶性心包积液与心包填塞 · CX-014D）

- 冻结迁移文件：`schema/0001_initial.sql`
- 全量镜像文件：`schema/schema.sql`
- SHA-256：`8d1a12712e64801d80b8ef80b037cbe5063b069de32edaa692d37b63afba0543`
- 冻结日期：`2026-11-28`

## 不可变契约

1. `0001_initial.sql` 冻结后禁止原地修改，后续变更只能新增 `0002_*.sql` 增量迁移。
2. `schema/schema.sql` 必须与 `schema/0001_initial.sql` 保持逐字节一致。
3. 全库 24 张表严禁出现任何判读类、分期推算类、危险度推算类或入选资格类列名；心包积液病因、Beck 三联征/奇脉体征、心室塌陷超声与首次减压限速防 PDS 医嘱仅原话照录，绝不自行拔管。
4. 所有私密敏感表均带 `is_private` 字段（`feelings_logs` 缺省为 `1`），看板摘要 / 复诊导出 / AI 对话上下文三出口共享 `lib/privacy.mjs` 强制隔离。
