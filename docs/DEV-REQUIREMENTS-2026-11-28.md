# 强约束核对清单（DEV-REQUIREMENTS-2026-11-28 · CX-014D）

1. **双门禁前置**：`package.json` `check` 首两项为 `node scripts/check-frontend-syntax.mjs . && node scripts/check-css-classes.mjs .`（未定义 CSS 类 ≤ 2）。
2. **文案红线零命中**：`node scripts/check-wording.mjs .` 0 命中，不诊断、不自行拔管、不给治疗建议。
3. **数据层无判读列**：`node scripts/check-schema-words.mjs .` 通过，SHA-256 与 `schema/freeze-contract.md` 一致。
4. **病种特异性落地**：
   - 首屏呈现 Beck 三联征与奇脉呼吸困难急诊红旗 + 防滑脱扭曲禁自行拔管/首次减压禁超速防 PDS 双红线；
   - 4 组 8 项指标卡（舒张期暗区深度、每日心包引流液量、SBP、PP、HR、NT-proBNP、SpO2、RR）；
   - 心包穿刺置管引流 / 心包腔内灌注 / 心包开窗术泳道；
   - `data/trials-2026.json` 收录 22 项临床研究快照。
5. **实渲截图与视觉验收**：生成并人工审阅 `docs/screenshots/01-overview.png`、`02-metrics-3d-flip.png`、`03-onemap.png`。
