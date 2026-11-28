# 数据模型与迁移说明（SCHEMA · 小心包宝 TampoPal · CX-014D）

- 迁移文件：`schema/0001_initial.sql`（24 张表，0 判读列）
- 冻结镜像：`schema/schema.sql` 与 `schema/freeze-contract.md`
- 核心领域表：
  - `tamponade_records`：心包积液性质、原发肿瘤、Beck 三联征/奇脉原话、心超塌陷原话、首次限速防 PDS 医嘱原话；
  - `echo_effusion_logs`：经胸心超最大舒张期暗区深度（mm）、IVC 内径与塌陷解除追踪；
  - `treatment_courses`：心包穿刺置管引流 / 心包腔内灌注 / 心包开窗术 / 全身协同治疗泳道；
  - `drainage_decompression_logs`：每日心包引流液量（mL）、首次减压限速执行与防滑脱扭曲核对；
  - `hemodynamic_beck_logs`：SBP、DBP、脉压差 PP、静息 HR、SpO₂、RR 与 Beck/奇脉观察；
  - `instillation_window_logs`：心包腔内灌注与开窗术后 NT-proBNP/CRP 及症状缓解随访；
  - `lab_results`：4 组 8 项核心指标统一客观测量表。
- 私密隔离：`feelings_logs` 默认 `is_private=1`，通过 `lib/privacy.mjs` 的 `filterPublicRecords` 在看板、导出、AI 上下文三出口强制过滤。
