/* 恶性心包积液与心包填塞（CX-014D · 小心包宝 TampoPal）规范化数据模型（schema.sql / 0001_initial）
 *
 * 家族四条契约：
 *   1. 看法恒不为结论（viewpoints 只是患者/家属视角记录，无 is_conclusion 列）；
 *   2. 显式 null ≠ 0：未知日期、缺失测量值一律 NULL，不用空串或 0 冒充；
 *   3. 更正只新增版本，不覆盖（事实表带 ver 与 superseded_by，历史行保留）；
 *   4. 事实四层不合并（原始文件 / 导入候选 / 核对事实 / 指标观测分表存放）。
 *
 * 心包填塞数据层红线（0 判读列）：
 *   A. 全库不设任何判读类、分期推算类、危险度推算类或入选资格类列名；
 *   B. 心包积液病因、Beck 三联征/奇脉体征、心室舒张期塌陷超声原话及首次限速减压医嘱仅原话照录，工作台绝不自动下诊断或指导自行拔管；
 *   C. 4 组 8 项核心指标（最大舒张期暗区深度/每日引流液量/SBP/脉压差PP/HR/NT-proBNP/SpO2/RR）仅存客观测量值与自带参考区间；
 *   D. 临床试验匹配仅存核对项数（matched_count / checked_count / unknown_count），pct 读时计算；
 *   E. 私密记录三出口隔离：所有含隐私敏感风险的表均设 is_private（feelings_logs 缺省为 1），
 *      读模型看板摘要 / 复诊导出 / AI 上下文三出口共用同一 filterPublicRecords() 强制排除 is_private=1。
 */

PRAGMA foreign_keys = ON;

/* ---------- 一、档案与页面目录（4） ---------- */

CREATE TABLE IF NOT EXISTS subjects (
  profile_key   TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  age_years     INTEGER,
  meta          TEXT,            -- 侧栏第二行（原发瘤、心包积液/填塞背景与当前引流/开窗状态）
  headline      TEXT,            -- 看板顶部客观事实摘要
  anchor_date   TEXT,            -- 急性心包积液/穿刺置管起点（YYYY-MM-DD，无则 NULL）
  anchor_label  TEXT,            -- 如「急性心包填塞穿刺置管引流起点」
  action_plan   TEXT,            -- 医生行动计划与引流限速/拔管阈值【原话照录】，界面不生成；无则 NULL
  dash_keys     TEXT,            -- JSON 数组：看板快捷卡键序
  created_on    TEXT,
  is_demo       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS section_titles (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  key         TEXT NOT NULL,
  title       TEXT NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, key)
);

CREATE TABLE IF NOT EXISTS metric_defs (
  key           TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,   -- 4大随访分组 key
  unit          TEXT NOT NULL,
  decimals      INTEGER NOT NULL DEFAULT 1,
  chart_mode    TEXT NOT NULL DEFAULT 'curve', -- curve（连续曲线） / dots（离散散点）
  change_mode   TEXT NOT NULL DEFAULT 'abs',   -- pct / abs
  color         TEXT NOT NULL,
  ctcae_term    TEXT,            -- 关联 CTCAE / ESC 条目，无则 NULL
  note          TEXT,
  ord           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS metric_group_titles (
  profile_key TEXT NOT NULL REFERENCES subjects(profile_key),
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  ord         INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_key, category)
);

/* ---------- 二、核心化验与监测指标（1） ---------- */

CREATE TABLE IF NOT EXISTS lab_results (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  metric_key    TEXT NOT NULL REFERENCES metric_defs(key),
  measured_on   TEXT,            -- YYYY-MM-DD，未知则 NULL
  care_phase    TEXT,            -- 急诊减压基线 / 置管引流期 / 心包腔内灌注期 / 心包开窗术后 / 稳定随访
  value         REAL,            -- 数值型测量值
  value_text    TEXT,            -- 补充文本
  unit          TEXT,
  ref_low       REAL,            -- 报告自带参考下限
  ref_high      REAL,            -- 报告自带参考上限
  method        TEXT,            -- 经胸超声心动图 TTE / 引流袋计量 / 无创袖带血压 / 指脉氧 / 电化学发光法
  org           TEXT,            -- 检验/影像机构或「患者自录」
  report_id     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  note          TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 三、心包填塞与恶性心包积液专属临床实体（6） ---------- */

/* 1. 恶性心包积液原发灶、Beck 三联征/奇脉原话与超声心室塌陷原话照录 */
CREATE TABLE IF NOT EXISTS tamponade_records (
  id                         INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key                TEXT NOT NULL REFERENCES subjects(profile_key),
  recorded_on                TEXT,            -- 确诊超声心动图/穿刺细胞学日期
  effusion_etiology_text     TEXT NOT NULL,   -- 心包积液细胞学/血性性质原话
  primary_cancer_text        TEXT,            -- 原发肿瘤病理与当前抗肿瘤方案原话
  beck_triad_verbatim_text   TEXT,            -- Beck 三联征（低血压/颈静脉怒张/心音遥远）病历观察原话照录
  pulsus_paradoxus_note      TEXT,            -- 奇脉（吸气 SBP 降幅 >10 mmHg）与端坐呼吸原话
  echo_collapse_verbatim_text TEXT,           -- 心超最大舒张期暗区深度、右房/右室塌陷与 IVC 宽度原话
  drainage_limit_plan_text   TEXT,            -- 首次心包减压限速禁超速（防 PDS）及拔管阈值医嘱原话
  record_org                 TEXT,
  report_ref                 TEXT,
  is_private                 INTEGER NOT NULL DEFAULT 0,
  ver                        INTEGER NOT NULL DEFAULT 1,
  superseded_by              INTEGER,
  created_on                 TEXT
);

/* 2. 经胸超声心动图心包积液暗区深度与塌陷征象纵向追踪 */
CREATE TABLE IF NOT EXISTS echo_effusion_logs (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key            TEXT NOT NULL REFERENCES subjects(profile_key),
  assessed_on            TEXT NOT NULL,
  timepoint_label        TEXT NOT NULL,
  effusion_depth_mm      REAL,            -- 心包积液最大舒张期暗区深度（mm）
  ivc_diameter_mm        REAL,            -- 下腔静脉内径（mm）
  ra_rv_collapse_note    TEXT,            -- 右心房/右心室舒张期塌陷征象原话
  lvef_pct               REAL,            -- 左室射血分数 LVEF（%）
  report_note_verbatim   TEXT,            -- 超声科报告原话照录
  lab_org                TEXT,
  note                   TEXT,
  is_private             INTEGER NOT NULL DEFAULT 0,
  ver                    INTEGER NOT NULL DEFAULT 1,
  superseded_by          INTEGER,
  created_on             TEXT
);

/* 3. 心包穿刺置管引流 / 心包腔内灌注 / 心包开窗术历程（对应一图秀泳道） */
CREATE TABLE IF NOT EXISTS treatment_courses (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key      TEXT NOT NULL REFERENCES subjects(profile_key),
  course_kind      TEXT NOT NULL,     -- pericardiocentesis_drainage / intrapericardial_instillation / pericardial_window_surgery / systemic_antitumor_support / other
  title            TEXT NOT NULL,     -- 简短标签（用于一图秀泳道）
  regimen_text     TEXT,              -- 完整操作/灌注/开窗方案原话
  start_date       TEXT NOT NULL,
  end_date         TEXT,              -- NULL 表示进行中
  session_count    INTEGER,           -- 灌注或穿刺次数
  cumulative_note  TEXT,              -- 限速阈值、总引流量或开窗术后通畅备注
  status_text      TEXT,              -- 已完成 / 进行中 / 随访观察中
  org              TEXT,
  note             TEXT,
  is_private       INTEGER NOT NULL DEFAULT 0,
  ver              INTEGER NOT NULL DEFAULT 1,
  superseded_by    INTEGER,
  created_on       TEXT
);

/* 4. 心包引流管每日引流量、防滑脱扭曲与首次限速防心包减压综合征（PDS）日志 */
CREATE TABLE IF NOT EXISTS drainage_decompression_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_on               TEXT NOT NULL,
  daily_drainage_ml       REAL,            -- 每日心包引流液量（mL）
  initial_rate_limit_note TEXT,            -- 首次减压禁超速（分段夹闭/限速防 PDS）执行记录
  fluid_appearance_text   TEXT,            -- 引流液性状（暗红血性 / 淡血性 / 浆液淡黄）
  catheter_fixation_note  TEXT,            -- 引流管固定贴膜、防打折扭曲、引流袋低于心脏平面核对（严禁自行拔管）
  pds_guard_note          TEXT,            -- 放液后胸闷/血压/心率反应核对
  org                     TEXT,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ver                     INTEGER NOT NULL DEFAULT 1,
  superseded_by           INTEGER
);

/* 5. Beck 三联征与奇脉/呼吸困难血流动力学急诊红旗日志 */
CREATE TABLE IF NOT EXISTS hemodynamic_beck_logs (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key             TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_on               TEXT NOT NULL,
  sbp_mmhg                REAL,            -- 收缩压 SBP（mmHg）
  dbp_mmhg                REAL,            -- 舒张压 DBP（mmHg）
  pulse_pressure_mmhg     REAL,            -- 脉压差 PP（mmHg）
  resting_hr              REAL,            -- 静息心率（bpm）
  spo2_pct                REAL,            -- 指脉氧饱和度（%）
  resp_rate               REAL,            -- 呼吸频率（次/分）
  beck_signs_note         TEXT,            -- 低血压 / 颈静脉怒张 / 心音遥远观察原话
  paradoxus_dyspnea_note  TEXT,            -- 奇脉与端坐呼吸困难观察原话
  org                     TEXT,
  note                    TEXT,
  is_private              INTEGER NOT NULL DEFAULT 0,
  ver                     INTEGER NOT NULL DEFAULT 1,
  superseded_by           INTEGER
);

/* 6. 心包腔内灌注与心包开窗术随访日志 */
CREATE TABLE IF NOT EXISTS instillation_window_logs (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key          TEXT NOT NULL REFERENCES subjects(profile_key),
  logged_on            TEXT NOT NULL,
  procedure_kind_text  TEXT,            -- 腔内灌注 / 胸腔镜开窗 / 剑突下开窗
  agent_or_window_note TEXT,            -- 药物名称剂量（如顺铂/贝伐珠单抗/博来霉素）或开窗术式原话
  nt_probnp_val        REAL,            -- NT-proBNP（pg/mL）
  crp_val              REAL,            -- 超敏 CRP（mg/L）
  symptom_relief_note  TEXT,            -- 胸痛/低热/呼吸困难缓解及超声对照原话
  org                  TEXT,
  note                 TEXT,
  is_private           INTEGER NOT NULL DEFAULT 0,
  ver                  INTEGER NOT NULL DEFAULT 1,
  superseded_by        INTEGER
);

/* ---------- 四、私密感受、复诊准备与临床试验（4） ---------- */

CREATE TABLE IF NOT EXISTS feelings_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  kind          TEXT NOT NULL,   -- feel / catheter_anxiety / dyspnea_fear / family
  noted_on      TEXT NOT NULL,
  topic         TEXT,
  body          TEXT NOT NULL,
  author        TEXT,            -- 患者 / 家属
  is_private    INTEGER NOT NULL DEFAULT 1,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE IF NOT EXISTS visit_prep_items (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key         TEXT NOT NULL REFERENCES subjects(profile_key),
  item_kind           TEXT NOT NULL, -- question / checklist / reminder
  content             TEXT NOT NULL,
  source_ref          TEXT,
  selected_for_export INTEGER NOT NULL DEFAULT 1,
  added_on            TEXT,
  answered_on         TEXT,          -- NULL = 待问
  is_private          INTEGER NOT NULL DEFAULT 0,
  ver                 INTEGER NOT NULL DEFAULT 1,
  superseded_by       INTEGER
);

CREATE TABLE IF NOT EXISTS trials_matches (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key       TEXT NOT NULL REFERENCES subjects(profile_key),
  nct_id            TEXT NOT NULL,
  record_id         TEXT NOT NULL,
  snapshot_date     TEXT NOT NULL,
  tier_label        TEXT NOT NULL, -- 字段都对得上 / 部分对得上 / 需补充信息 / 硬性条件不满足
  matched_count     INTEGER NOT NULL DEFAULT 0,
  checked_count     INTEGER NOT NULL DEFAULT 0,
  unknown_count     INTEGER NOT NULL DEFAULT 0,
  evidence_json     TEXT,
  status_note       TEXT NOT NULL DEFAULT '登记状态，未核实',
  is_saved          INTEGER NOT NULL DEFAULT 0,
  user_track_state  TEXT,          -- 在跟 / 准备问 / 已归档
  saved_on          TEXT,
  note              TEXT,
  UNIQUE (profile_key, nct_id)
);

CREATE TABLE IF NOT EXISTS viewpoints (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  scope         TEXT,
  body          TEXT NOT NULL,
  author        TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

/* ---------- 五、资料档案、用药、医院与导入闭环（9） ---------- */

CREATE TABLE IF NOT EXISTS reports (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  report_key    TEXT,
  title         TEXT NOT NULL,
  kind          TEXT,            -- 超声心动图 TTE / 心包引流细胞学 / CT胸部心包 / 生化NT-proBNP
  reported_on   TEXT,
  source_state  TEXT,            -- 原件已登记 / 官方入口 / 未取得原件 / 仅题录
  key_finding   TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS hospitals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  dept          TEXT,
  contact       TEXT,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  doc_type      TEXT,
  doc_date      TEXT,
  state         TEXT,            -- 已登记 / 已核对 / 待核对
  file_path     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  created_on    TEXT
);

CREATE TABLE IF NOT EXISTS meds (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  name          TEXT NOT NULL,
  schedule_text TEXT,
  since_on      TEXT,
  note          TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER
);

CREATE TABLE IF NOT EXISTS profile_facts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  fact_key      TEXT NOT NULL,
  fact_value    TEXT NOT NULL,
  fact_date     TEXT,
  is_private    INTEGER NOT NULL DEFAULT 0,
  ver           INTEGER NOT NULL DEFAULT 1,
  superseded_by INTEGER,
  UNIQUE (profile_key, fact_key, ver)
);

CREATE TABLE IF NOT EXISTS import_batches (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_key   TEXT NOT NULL REFERENCES subjects(profile_key),
  imported_on   TEXT,
  source_desc   TEXT,
  status        TEXT             -- pending / partial / done / failed
);

CREATE TABLE IF NOT EXISTS import_candidates (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  target_table  TEXT NOT NULL,
  payload       TEXT NOT NULL,
  in_use        INTEGER NOT NULL DEFAULT 0,
  is_private    INTEGER NOT NULL DEFAULT 0,
  review_note   TEXT
);

CREATE TABLE IF NOT EXISTS import_conflicts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id      INTEGER NOT NULL REFERENCES import_batches(id),
  candidate_id  INTEGER REFERENCES import_candidates(id),
  conflict_kind TEXT,            -- duplicate / unit_mismatch / method_mismatch
  detail        TEXT,
  resolved_on   TEXT
);

CREATE TABLE IF NOT EXISTS app_setting (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* ---------- 六、查询索引 ---------- */

CREATE INDEX IF NOT EXISTS idx_lab_profile_metric ON lab_results(profile_key, metric_key, measured_on);
CREATE INDEX IF NOT EXISTS idx_tamponade_records_profile ON tamponade_records(profile_key, recorded_on);
CREATE INDEX IF NOT EXISTS idx_echo_effusion_profile ON echo_effusion_logs(profile_key, assessed_on);
CREATE INDEX IF NOT EXISTS idx_treatments_profile ON treatment_courses(profile_key, start_date);
CREATE INDEX IF NOT EXISTS idx_drainage_decompression_profile ON drainage_decompression_logs(profile_key, logged_on);
CREATE INDEX IF NOT EXISTS idx_hemodynamic_beck_profile ON hemodynamic_beck_logs(profile_key, logged_on);
CREATE INDEX IF NOT EXISTS idx_instillation_window_profile ON instillation_window_logs(profile_key, logged_on);
CREATE INDEX IF NOT EXISTS idx_feelings_profile ON feelings_logs(profile_key, noted_on, is_private);
CREATE INDEX IF NOT EXISTS idx_visits_profile ON visit_prep_items(profile_key, added_on);
CREATE INDEX IF NOT EXISTS idx_trials_profile ON trials_matches(profile_key, is_saved);
