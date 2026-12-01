/* 小心包宝 TampoPal · 恶性心包积液与心包填塞（CX-014D）演示数据（prototypes/v0.1 & SQLite 唯一同源种子）
 * 诚实声明：0 患者访谈 · 0 临床审核；以下双档案均为贴合 ESC 心包疾病指南与肿瘤急症照护规范的虚构合成随访示例。
 */
;(function (global) {
  'use strict'

  var TODAY = '2026-11-28'

  /* 4 组 8 项核心指标（分组顺序与一图秀完全同源） */
  var METRIC_GROUPS = [
    { key: 'pericardial_effusion_burden', title: '1. 心包积液超声负荷与引流减压' },
    { key: 'hemodynamic_beck_vitals', title: '2. 血流动力学与 Beck 血压脉压红旗' },
    { key: 'cardiopulm_stress_response', title: '3. 心肺代偿与心肌负荷' },
    { key: 'oxygenation_respiration', title: '4. 氧合与呼吸代偿' }
  ]

  var METRIC_DEFS = [
    /* 组 1：心包积液超声负荷与引流减压 */
    {
      key: 'EFFUSION_DEPTH_MM',
      title: '心包积液最大舒张期暗区深度',
      shortTitle: '心包暗区深度',
      category: 'pericardial_effusion_burden',
      unit: 'mm',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#9b2c2c',
      ctcaeTerm: 'Pericardial effusion',
      note: '心超舒张期：微量 <5 · 少量 5–9 · 中量 10–20 · 大量 >20 mm（结合心腔塌陷原话）。'
    },
    {
      key: 'DAILY_DRAINAGE_ML',
      title: '每日心包引流液量',
      shortTitle: '每日引流量',
      category: 'pericardial_effusion_burden',
      unit: 'mL',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#1e5a8a',
      ctcaeTerm: null,
      note: '24h 引流量（mL）；严守首次减压禁超速防 PDS，达拔管阈值后心超核对。'
    },

    /* 组 2：血流动力学与 Beck 血压脉压红旗 */
    {
      key: 'SBP_MMHG',
      title: '收缩压（SBP）',
      shortTitle: '收缩压 SBP',
      category: 'hemodynamic_beck_vitals',
      unit: 'mmHg',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#c53030',
      ctcaeTerm: 'Hypotension',
      note: '正常 90–139 mmHg；<90 mmHg 为 Beck 三联征低血压急诊红旗，须即刻 120。'
    },
    {
      key: 'PULSE_PRESSURE_MMHG',
      title: '脉压差（PP = SBP - DBP）',
      shortTitle: '脉压差 PP',
      category: 'hemodynamic_beck_vitals',
      unit: 'mmHg',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#b7791f',
      ctcaeTerm: null,
      note: '正常 30–50 mmHg；<25 mmHg 伴奇脉 >10 mmHg 为心室充盈受限客观信号。'
    },

    /* 组 3：心肺代偿与心肌负荷 */
    {
      key: 'RESTING_HR',
      title: '静息心率（HR）',
      shortTitle: '静息心率',
      category: 'cardiopulm_stress_response',
      unit: 'bpm',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#c05621',
      ctcaeTerm: 'Sinus tachycardia',
      note: '正常 60–99 bpm；≥100 bpm 窦性心动过速常为心包填塞早期代偿体征。'
    },
    {
      key: 'NT_PROBNP',
      title: 'N 末端 B 型利钠肽原（NT-proBNP）',
      shortTitle: 'NT-proBNP',
      category: 'cardiopulm_stress_response',
      unit: 'pg/mL',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'pct',
      color: '#6b4c9a',
      ctcaeTerm: null,
      note: '正常 <125 pg/mL；减压后骤升伴肺水肿须警惕心包减压综合征（PDS）。'
    },

    /* 组 4：氧合与呼吸代偿 */
    {
      key: 'SPO2_PCT',
      title: '静息指脉氧饱和度（SpO₂）',
      shortTitle: '指脉氧 SpO₂',
      category: 'oxygenation_respiration',
      unit: '%',
      decimals: 1,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#0b7285',
      ctcaeTerm: 'Hypoxia',
      note: '正常 95%–100%；<92% 伴端坐呼吸或发绀须即刻急诊吸氧并评估积液。'
    },
    {
      key: 'RESP_RATE',
      title: '呼吸频率（RR）',
      shortTitle: '呼吸频率 RR',
      category: 'oxygenation_respiration',
      unit: '次/分',
      decimals: 0,
      chartMode: 'curve',
      changeMode: 'abs',
      color: '#2f855a',
      ctcaeTerm: 'Dyspnea',
      note: '正常 12–20 次/分；≥24 次/分伴无法平卧或奇脉为急性呼吸窘迫急诊红旗。'
    }
  ]

  function buildSeries(dates, phases, org, map) {
    var out = []
    var defMap = {}
    for (var i = 0; i < METRIC_DEFS.length; i++) defMap[METRIC_DEFS[i].key] = METRIC_DEFS[i]
    Object.keys(map).forEach(function (k) {
      var spec = map[k]
      var def = defMap[k] || {}
      for (var j = 0; j < dates.length; j++) {
        if (spec.vals[j] == null) continue
        out.push({
          metricKey: k,
          date: dates[j],
          carePhase: phases[j],
          value: spec.vals[j],
          unit: def.unit || '',
          refLow: spec.refLow != null ? spec.refLow : null,
          refHigh: spec.refHigh != null ? spec.refHigh : null,
          method: spec.method || '标准检验/床旁监测',
          org: org,
          note: (spec.notes && spec.notes[j]) || ''
        })
      }
    })
    return out
  }

  var DATES_A = ['2026-11-18', '2026-11-22', '2026-11-26']
  var PHASES_A = ['急诊穿刺置管前基线', '限速分段引流第4天', '稳定减压第8天（复查心超）']

  var DATES_B = ['2026-06-15', '2026-06-22', '2026-07-14', '2026-09-05', '2026-11-20']
  var PHASES_B = ['急性填塞穿刺置管', '腔内顺铂+贝伐灌注后', '积液反弹准备开窗', '胸腔镜心包开窗术后1月', '开窗术后稳定随访']

  var profiles = [
    {
      id: 'profile-a',
      name: '陈海涛（模拟档案 A · 初治急性期）',
      ageYears: 61,
      tag: '61岁男 · 肺腺癌 IV 期合并急性恶性心包积液 · 猪尾管留置限速引流第 10 天',
      headline: '肺腺癌化疗间隙期突发端坐呼吸与脉压差变窄（20 mmHg），床旁心超示大量心包积液（26.0 mm）伴右房舒张期塌陷；急诊行超声引导心包穿刺置管，严格执行首次分次限速减压防心包减压综合征（PDS），暗区已回落至 7.5 mm，正在等待引流量降至医嘱拔管阈值。',
      anchorDate: '2026-11-18',
      anchorLabel: '心包穿刺置管减压起点',
      actionPlan: '【主诊医生原话照录】1）保持心包猪尾引流管贴膜妥善固定、避免扭曲受压，引流袋始终低于心脏平面，严禁患者或家属自行拔管或挤压冲洗；2）如出现 SBP <90 mmHg、突发胸闷气短、颈静脉怒张或引流液突然变鲜红且量骤增 >100 mL/h，立即拨打 120 或急诊返院；3）连续 2 天每日引流量 <25 mL 后返院复查心超评估拔管时机。',
      dashKeys: ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG'],
      isDemo: true,
      tamponadeRecord: {
        recordedOn: '2026-11-18',
        effusionEtiologyText: '血性心包积液细胞学涂片查见肺腺癌细胞（TTF-1 阳性），确认恶性心包积液',
        primaryCancerText: '右肺上叶腺癌 cT3N2M1a IV 期（EGFR 野生型），行培美曲塞+卡铂方案第 3 周期后',
        beckTriadVerbatimText: '急诊入室记录：BP 88/68 mmHg（低血压 + 脉压差 20 mmHg）、颈静脉充盈怒张、听诊心音低钝遥远（Beck 三联征阳性表现）',
        pulsusParadoxusNote: '奇脉 16 mmHg（>10 mmHg 阳性），伴不能平卧端坐呼吸（RR 28 次/分，SpO₂ 91.5%）',
        echoCollapseVerbatimText: '急诊床旁 TTE：心包腔大量液性暗区，左室后壁/游离壁舒张期最大暗区深度 26.0 mm，伴右心房及右心室游离壁舒张早期轻度塌陷，下腔静脉增宽至 23 mm 且吸气塌陷率 <50%',
        drainageLimitPlanText: '【首次减压禁超速红线】穿刺首日严格分次重力引流：首次放液 250 mL 后夹闭 2 小时监测血压心率，首 24 小时总引流量严格限速控制在 ≤650 mL，防范心包减压综合征（PDS）急性心衰肺水肿；日常严禁自行拔管',
        recordOrg: '示范中心医院 · 急诊心超与肿瘤科 MDT',
        reportRef: 'TTE-2026-1118-01'
      },
      echoAssessments: [
        { assessedOn: '2026-11-18', timepointLabel: '急诊置管前', effusionDepthMm: 26.0, ivcDiameterMm: 23.0, raRvCollapseNote: '右心房舒张期塌陷明显，右室前壁轻度塌陷，呈现心包填塞血流动力学征象', lvefPct: 58, reportNoteVerbatim: '大量心包积液（后壁26mm/心尖22mm），心脏呈摆动征，IVC 23mm 呼吸变异消失', labOrg: '示范中心医院超声科' },
        { assessedOn: '2026-11-22', timepointLabel: '限速引流第4天', effusionDepthMm: 13.5, ivcDiameterMm: 18.0, raRvCollapseNote: '右房/右室塌陷征象已完全消失，摆动征消失', lvefPct: 60, reportNoteVerbatim: '中量心包积液（后壁13.5mm），引流管尖端在位良好，未见心包腔内凝血块堵塞', labOrg: '示范中心医院超声科' },
        { assessedOn: '2026-11-26', timepointLabel: '减压第8天', effusionDepthMm: 7.5, ivcDiameterMm: 15.0, raRvCollapseNote: '各心腔充盈舒张良好，无填塞征象', lvefPct: 62, reportNoteVerbatim: '少量心包积液（最大暗区7.5mm），IVC 15mm 吸气塌陷 >50%', labOrg: '示范中心医院超声科' }
      ],
      treatments: [
        {
          courseKind: 'pericardiocentesis_drainage',
          title: '心包穿刺置管引流（首次限速防PDS）',
          regimenText: '剑突下经胸心超引导留置 7F 猪尾引流管；首日分段夹闭限速（首次 250 mL 后暂停 2h，首 24h ≤650 mL），全程监测 SBP/PP/SpO₂ 预防心包减压综合征',
          startDate: '2026-11-18',
          endDate: null,
          sessionCount: 1,
          cumulativeNote: '引流管妥善缝线加贴膜固定，每日换药核对防滑脱扭曲，引流量已由 580 mL 降至 45 mL/24h',
          statusText: '进行中',
          org: '示范中心医院心内科与肿瘤科'
        }
      ],
      labs: buildSeries(DATES_A, PHASES_A, '示范中心医院心超室/临床监护', {
        EFFUSION_DEPTH_MM: { vals: [26.0, 13.5, 7.5], refLow: 0, refHigh: 5, method: '经胸超声心动图 TTE', notes: ['大量积液伴右房塌陷', '中量回落，塌陷解除', '少量残余 7.5mm'] },
        DAILY_DRAINAGE_ML: { vals: [580, 185, 45], refLow: 0, refHigh: 30, method: '心包引流袋 24h 计量', notes: ['首24h严格限速≤650mL防PDS', '色泽由暗红转淡血性', '逐步接近医嘱拔管阈值'] },
        SBP_MMHG: { vals: [88, 114, 122], refLow: 90, refHigh: 139, method: '无创袖带血压', notes: ['Beck低血压红旗<90', '减压后血压回升稳态', '平稳'] },
        PULSE_PRESSURE_MMHG: { vals: [20, 34, 40], refLow: 30, refHigh: 50, method: 'SBP-DBP 差值', notes: ['脉压差窄小<25mmHg', '脉压差明显拓宽', '恢复正常30-50'] },
        RESTING_HR: { vals: [122, 92, 82], refLow: 60, refHigh: 99, method: '静息心率', notes: ['代偿性心动过速', '显著回落', '平稳'] },
        NT_PROBNP: { vals: [1480, 720, 410], refLow: 0, refHigh: 125, method: '电化学发光法', notes: ['填塞期高张力应激', '未发生PDS肺水肿，稳步回落', '持续回落'] },
        SPO2_PCT: { vals: [91.5, 96.5, 97.5], refLow: 95, refHigh: 100, method: '静息指脉氧', notes: ['端坐呼吸低氧', '脱氧指脉氧恢复', '平稳'] },
        RESP_RATE: { vals: [28, 20, 18], refLow: 12, refHigh: 20, method: '静息呼吸频率', notes: ['明显呼吸窘迫≥24', '可平卧休息', '平稳'] }
      }),
      drainageLogs: [
        { loggedOn: '2026-11-18', dailyDrainageMl: 580, initialRateLimitNote: '首日分段夹闭：首次引流 250 mL 夹闭 2 小时，24h 累计 580 mL（严守 ≤650 mL 限速红线）', fluidAppearanceText: '暗红色血性液体，送检细胞学', catheterFixationNote: '双翼蝶形贴膜 + 思乐扣固定，引流袋挂于床沿低于心脏平面 30 cm，无打折扭曲', pdsGuardNote: '放液后 SBP 升至 106 mmHg，无咳嗽咳粉红泡沫痰，未出现 PDS', org: '示范中心医院肿瘤病房' },
        { loggedOn: '2026-11-26', dailyDrainageMl: 45, initialRateLimitNote: '持续重力低压引流，引流量较前明显减少', fluidAppearanceText: '淡浆液血性，清亮无絮状物', catheterFixationNote: '穿刺口干燥无渗液红肿，管路刻度 14 cm 原位无滑脱，患者及家属明确严禁自行拔管', pdsGuardNote: '活动平卧无胸闷，SBP 122 mmHg', org: '示范中心医院肿瘤病房' }
      ],
      beckLogs: [
        { loggedOn: '2026-11-18', sbpMmhg: 88, dbpMmhg: 68, pulsePressureMmhg: 20, restingHr: 122, spo2Pct: 91.5, respRate: 28, beckSignsNote: 'SBP 88 mmHg + 颈静脉怒张明显 + 心音低钝遥远（Beck 三联征齐备）', paradoxusDyspneaNote: '奇脉 16 mmHg，被迫端坐位呼吸', org: '示范中心医院急诊科' },
        { loggedOn: '2026-11-26', sbpMmhg: 122, dbpMmhg: 82, pulsePressureMmhg: 40, restingHr: 82, spo2Pct: 97.5, respRate: 18, beckSignsNote: '低血压与颈静脉怒张消退，心音清晰', paradoxusDyspneaNote: '奇脉 <6 mmHg，夜间可完全平卧入睡', org: '示范中心医院肿瘤科' }
      ],
      instillationLogs: [],
      meds: [
        { name: '托拉塞米片（小剂量利尿协同）', schedule: '10 mg 口服 qd（医嘱核对下按液体负荷使用）', since: '2026-11-20', note: '配合每日体重与引流量监测，防过度利尿致低血压' }
      ],
      visitPrep: [
        { kind: 'question', content: '目前每日引流量已降至 45 mL 且暗区 7.5 mm，预计达到连续几天低于 25 mL 可以预约心超核对拔管，或是否需要考虑一次腔内灌注？', sourceRef: '引流拔管阈值与后续巩固', selectedForExport: true, addedOn: '2026-11-27' },
        { kind: 'checklist', content: '带上近 10 天每日心包引流量及性状记录表、11-18 与 11-26 两份超声心动图原件', sourceRef: '复诊必带资料', selectedForExport: true, addedOn: '2026-11-27' }
      ],
      feelings: [
        { kind: 'catheter_anxiety', notedOn: '2026-11-20', topic: '胸口留着一根心包引流管晚上都不敢翻身', body: '刚装上引流管时生怕翻身把管子压扁或者扯出来，护士反复教我把袋子挂在床边低于心脏位置、千万不能自己拉扯，现在记录好每天的毫升数心里稳了不少。', author: '患者', private: true }
      ],
      reports: [
        { reportKey: 'RPT-A-01', title: '急诊床旁超声心动图与心包填塞首诊报告', kind: '超声心动图 TTE', reportedOn: '2026-11-18', sourceState: '原件已登记', keyFinding: '大量心包积液（26.0 mm）伴右房舒张期塌陷、IVC 23 mm；Beck 三联征阳性' },
        { reportKey: 'RPT-A-02', title: '置管第 8 天心超复查与引流液细胞学报告', kind: '超声心动图 TTE / 细胞学', reportedOn: '2026-11-26', sourceState: '原件已登记', keyFinding: '积液暗区回落至 7.5 mm，心腔塌陷解除；心包积液查见肺腺癌细胞' }
      ],
      docs: [
        { name: '2026-11-18_急诊心超与首次限速减压记录.pdf', docType: '影像原件', docDate: '2026-11-18', state: '已核对' },
        { name: '2026-11-26_心包积液细胞学及复查TTE报告.pdf', docType: '检验原件', docDate: '2026-11-26', state: '已核对' }
      ],
      hospitals: [
        { name: '示范中心医院', dept: '肿瘤内科 / 心包疾病急诊随访门诊', contact: '24 小时管路固定急诊支持通道' }
      ],
      savedTrials: [
        { nctId: 'NCT04286217', recordId: 'CTGOV:NCT04286217', tierLabel: '字段都对得上', matchedCount: 3, checkedCount: 3, unknownCount: 1, statusNote: '登记状态，未核实' }
      ]
    },
    {
      id: 'profile-b',
      name: '苏婉仪（模拟档案 B · 长期多周期灌注+开窗）',
      ageYears: 52,
      tag: '52岁女 · 乳腺癌复发转移顽固性心包积液 · 穿刺引流→腔内灌注→胸腔镜开窗稳定期',
      headline: '乳腺癌术后复发并发恶性心包积液，6 月经历首次穿刺置管引流（限速防 PDS）及心包腔内顺铂+贝伐珠单抗灌注；7 月积液再次增厚至 21.0 mm 后顺利行胸腔镜心包开窗术，术后 4 个月随访心超暗区稳定在 4.0 mm，SBP 118 mmHg、脉压差 42 mmHg、可正常平卧日常步行。',
      anchorDate: '2026-06-15',
      anchorLabel: '首次恶性心包积液穿刺减压起点',
      actionPlan: '【主诊医生原话照录】1）胸腔镜心包开窗术后心包-胸膜引流通道通畅，目前维持每 2 个月复查一次经胸心超与 NT-proBNP；2）日常若突然出现发热胸痛、气促不能平卧、双下肢水肿或 SBP 骤降 <90 mmHg，须立即携开窗手术出院小结急诊就医；3）全身抗肿瘤内分泌/CDK4/6 抑制剂方案按乳腺肿瘤科医嘱规律随访。',
      dashKeys: ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'NT_PROBNP'],
      isDemo: true,
      tamponadeRecord: {
        recordedOn: '2026-06-15',
        effusionEtiologyText: '浆液血性心包积液查见乳腺浸润性导管癌转移细胞（ER 80% 强阳性，HER2 1+）',
        primaryCancerText: '左乳腺浸润性导管癌术后 4 年伴纵隔及心包转移，现行氟维司群联合瑞波西利全身治疗',
        beckTriadVerbatimText: '6 月首次急性期记录：BP 92/70 mmHg（脉压差 22 mmHg）、颈静脉充盈、心音低钝',
        pulsusParadoxusNote: '首次急性期奇脉 14 mmHg，胸腔镜心包开窗术后奇脉完全消失（<5 mmHg）',
        echoCollapseVerbatimText: '2026-06 基线暗区 28.5 mm 伴右室舒张早期受压；2026-07 灌注后曾短期回落至 11.0 mm 随后再增至 21.0 mm；2026-09 开窗术后回落至 5.5 mm，2026-11 稳定在 4.0 mm 无填塞',
        drainageLimitPlanText: '首次置管严格限速 ≤600 mL/24h；开窗术后已无心包外置引流管，转为影像学与 Beck 红旗长期监测',
        recordOrg: '示范肿瘤中心 · 乳腺肿瘤科与胸外科 MDT',
        reportRef: 'TTE-B-2026-0615 / VATS-2026-0718'
      },
      echoAssessments: [
        { assessedOn: '2026-06-15', timepointLabel: '首次心包填塞', effusionDepthMm: 28.5, ivcDiameterMm: 22.5, raRvCollapseNote: '右房及右室舒张早期塌陷，大量积液伴摆动征', lvefPct: 57, reportNoteVerbatim: '心包大量积液（最大舒张期暗区 28.5 mm），提示心包填塞血流动力学受限', labOrg: '示范肿瘤中心超声科' },
        { assessedOn: '2026-06-22', timepointLabel: '灌注后第1周', effusionDepthMm: 11.0, ivcDiameterMm: 16.5, raRvCollapseNote: '心腔塌陷解除', lvefPct: 60, reportNoteVerbatim: '心包腔内灌注后积液明显减少（11.0 mm）', labOrg: '示范肿瘤中心超声科' },
        { assessedOn: '2026-07-14', timepointLabel: '灌注后复发评估', effusionDepthMm: 21.0, ivcDiameterMm: 20.0, raRvCollapseNote: '积液再度增多伴轻微右房受压，胸外科评估行心包开窗术', lvefPct: 59, reportNoteVerbatim: '心包积液再增至 21.0 mm，建议心包开窗建立长期内引流窗口', labOrg: '示范肿瘤中心超声科' },
        { assessedOn: '2026-09-05', timepointLabel: '开窗术后1月', effusionDepthMm: 5.5, ivcDiameterMm: 14.0, raRvCollapseNote: '无任何心室受压或缩窄表现', lvefPct: 63, reportNoteVerbatim: '胸腔镜心包开窗术后改变，心包仅见微量暗区 5.5 mm', labOrg: '示范肿瘤中心超声科' },
        { assessedOn: '2026-11-20', timepointLabel: '术后4月稳定', effusionDepthMm: 4.0, ivcDiameterMm: 13.5, raRvCollapseNote: '各腔室大小正常，心包窗口通畅', lvefPct: 64, reportNoteVerbatim: '心包微量生理性暗区 4.0 mm，连续稳定无再积聚', labOrg: '示范肿瘤中心超声科' }
      ],
      treatments: [
        {
          courseKind: 'pericardiocentesis_drainage',
          title: '首次心包穿刺置管引流（限速防PDS）',
          regimenText: '超声引导留置猪尾引流管，首日分次限速放液（≤600 mL/24h），连续 5 天累计引流 1420 mL 至每日 <30 mL',
          startDate: '2026-06-15',
          endDate: '2026-06-21',
          sessionCount: 1,
          cumulativeNote: '平稳减压无心包减压综合征（PDS）发生',
          statusText: '已完成',
          org: '示范肿瘤中心心内科'
        },
        {
          courseKind: 'intrapericardial_instillation',
          title: '心包腔内灌注（顺铂 40mg + 贝伐珠单抗）',
          regimenText: '引流充分后经猪尾管分 2 次腔内灌注顺铂联合贝伐珠单抗硬化控制积液，灌注后夹管 24h 并多体位翻身',
          startDate: '2026-06-22',
          endDate: '2026-07-13',
          sessionCount: 2,
          cumulativeNote: '短期降至 11.0 mm，但 3 周后仍复发反弹至 21.0 mm',
          statusText: '已完成',
          org: '示范肿瘤中心乳腺肿瘤科'
        },
        {
          courseKind: 'pericardial_window_surgery',
          title: '胸腔镜心包开窗术（VATS 长期内引流）',
          regimenText: '全麻单孔胸腔镜行左侧心包开窗术（4×4 cm 窗口），建立心包至胸膜腔永久引流通道并留置胸管 4 天拔除',
          startDate: '2026-07-18',
          endDate: '2026-08-18',
          sessionCount: 1,
          cumulativeNote: '术后心包暗区稳定消退至 4.0–5.5 mm，未再发生填塞',
          statusText: '已完成',
          org: '示范肿瘤中心胸外科'
        },
        {
          courseKind: 'systemic_antitumor_support',
          title: '氟维司群 + 瑞波西利全身控瘤维持',
          regimenText: '开窗术后体能恢复，持续内分泌靶向协同控制全身病灶，每 2 月复查心超',
          startDate: '2026-08-19',
          endDate: null,
          sessionCount: 4,
          cumulativeNote: '心超连续 4 个月稳定无积液反弹',
          statusText: '进行中',
          org: '示范肿瘤中心乳腺肿瘤科'
        }
      ],
      labs: buildSeries(DATES_B, PHASES_B, '示范肿瘤中心检验科/超声科', {
        EFFUSION_DEPTH_MM: { vals: [28.5, 11.0, 21.0, 5.5, 4.0], refLow: 0, refHigh: 5, method: '经胸超声心动图 TTE', notes: ['大量积液伴填塞', '灌注后明显回落', '复发反弹准备开窗', '开窗术后稳定微量', '持续稳定 4.0mm'] },
        DAILY_DRAINAGE_ML: { vals: [540, 25, 420, 0, 0], refLow: 0, refHigh: 30, method: '引流袋/胸管24h计量', notes: ['首次置管首日限速540mL', '灌注前降至25mL', '开窗术前再置管引流', '已拔除全部外置引流管', '无外置引流管'] },
        SBP_MMHG: { vals: [92, 112, 98, 116, 118], refLow: 90, refHigh: 139, method: '无创袖带血压', notes: ['急性期偏低临界', '回升稳定', '复发期轻度波动', '平稳', '平稳'] },
        PULSE_PRESSURE_MMHG: { vals: [22, 36, 26, 40, 42], refLow: 30, refHigh: 50, method: 'SBP-DBP 差值', notes: ['脉压差窄小 22mmHg', '拓宽至正常', '复发期再次偏窄', '开窗后恢复 40mmHg', '正常 42mmHg'] },
        RESTING_HR: { vals: [118, 86, 106, 78, 74], refLow: 60, refHigh: 99, method: '静息心率', notes: ['心动过速代偿', '平稳', '再积聚期心率上升', '开窗术后平稳', '正常 74bpm'] },
        NT_PROBNP: { vals: [1620, 480, 960, 185, 112], refLow: 0, refHigh: 125, method: '电化学发光法', notes: ['急性心包填塞升高', '明显下降', '复发期再次抬高', '术后迅速回落', '恢复正常 <125'] },
        SPO2_PCT: { vals: [92.0, 97.0, 94.0, 98.0, 98.5], refLow: 95, refHigh: 100, method: '静息指脉氧', notes: ['活动低氧气促', '恢复良好', '轻度下降', '正常', '正常'] },
        RESP_RATE: { vals: [26, 18, 23, 17, 16], refLow: 12, refHigh: 20, method: '静息呼吸频率', notes: ['呼吸急促 ≥24', '恢复平卧', '复发气短', '平稳', '平稳'] }
      }),
      drainageLogs: [
        { loggedOn: '2026-06-15', dailyDrainageMl: 540, initialRateLimitNote: '首次分次限速放液，首 24h 共引流 540 mL（严控 ≤600 mL 防 PDS）', fluidAppearanceText: '浆液血性', catheterFixationNote: '缝线妥善固定防滑脱，未自行拔管', pdsGuardNote: '全程无急性肺水肿及低血压反弹', org: '示范肿瘤中心' },
        { loggedOn: '2026-07-18', dailyDrainageMl: 420, initialRateLimitNote: '胸腔镜心包开窗术中彻底吸净积液并接胸腔闭式引流 4 天后顺利拔管', fluidAppearanceText: '淡血性浆液', catheterFixationNote: '胸管按外科医嘱复查胸片后于医院专业拔除', pdsGuardNote: '术后血流动力学稳定，SBP 116 mmHg', org: '示范肿瘤中心胸外科' }
      ],
      beckLogs: [
        { loggedOn: '2026-06-15', sbpMmhg: 92, dbpMmhg: 70, pulsePressureMmhg: 22, restingHr: 118, spo2Pct: 92.0, respRate: 26, beckSignsNote: '颈静脉怒张、心音低钝，脉压差窄至 22 mmHg', paradoxusDyspneaNote: '奇脉 14 mmHg，夜间不能平卧', org: '示范肿瘤中心急诊科' },
        { loggedOn: '2026-11-20', sbpMmhg: 118, dbpMmhg: 76, pulsePressureMmhg: 42, restingHr: 74, spo2Pct: 98.5, respRate: 16, beckSignsNote: 'Beck 三联征全阴性，心音正常', paradoxusDyspneaNote: '无奇脉、无端坐呼吸，可平卧整夜安睡', org: '示范肿瘤中心门诊' }
      ],
      instillationLogs: [
        { loggedOn: '2026-06-22', procedureKindText: '心包腔内药物灌注', agentOrwindowNote: '顺铂 40 mg + 贝伐珠单抗 200 mg 心包腔内灌注 2 次，夹管 24h 均匀分布', ntProbnpVal: 480, crpVal: 18.5, symptomReliefNote: '灌注后胸闷短暂缓解，3 周后积液再度增多转为外科开窗评估', org: '示范肿瘤中心乳腺肿瘤科' },
        { loggedOn: '2026-07-18', procedureKindText: '胸腔镜心包开窗术（VATS）', agentOrWindowNote: '单孔 VATS 左侧心包 4×4 cm 开窗术，建立永久心包-胸膜引流窗口', ntProbnpVal: 185, crpVal: 8.2, symptomReliefNote: '术后 4 个月积液稳定在 4.0 mm，彻底摆脱反复穿刺置管', org: '示范肿瘤中心胸外科' }
      ],
      meds: [
        { name: '氟维司群注射液', schedule: '500 mg 肌注 q4w', since: '2026-08-19', note: '乳腺肿瘤科维持方案' },
        { name: '瑞波西利片（Ribociclib）', schedule: '400 mg 口服 qd（用 3 周停 1 周）', since: '2026-08-19', note: '规律复查心电图 QTc 与血常规' }
      ],
      visitPrep: [
        { kind: 'question', content: '开窗术后已连续 4 个月心超暗区稳定在 4.0 mm，下次心超与 NT-proBNP 复查间隔是否可以延长到每 3 个月一次？', sourceRef: '开窗术后长期复查节奏', selectedForExport: true, addedOn: '2026-11-24' },
        { kind: 'checklist', content: '携带胸腔镜心包开窗手术记录、11 月心超原件与最新 NT-proBNP 化验单', sourceRef: '复诊必带资料', selectedForExport: true, addedOn: '2026-11-24' }
      ],
      feelings: [
        { kind: 'dyspnea_fear', notedOn: '2026-07-15', topic: '灌注后积液又长回来那晚特别喘不上气', body: '原本以为灌药就能压住，7 月中旬夜里突然又坐起来喘气，看着心超单从 11 涨到 21 真的崩溃。好在胸外科很快安排了微创开窗，现在能踏实平躺睡觉了。', author: '患者', private: true }
      ],
      reports: [
        { reportKey: 'RPT-B-01', title: '首次恶性心包积液心超与穿刺细胞学报告', kind: '超声心动图 TTE', reportedOn: '2026-06-15', sourceState: '原件已登记', keyFinding: '最大暗区 28.5 mm 伴右房右室塌陷，细胞学查见乳腺癌细胞' },
        { reportKey: 'RPT-B-02', title: '胸腔镜心包开窗术后 4 个月复查心超', kind: '超声心动图 TTE', reportedOn: '2026-11-20', sourceState: '原件已登记', keyFinding: '心包仅见微量暗区 4.0 mm，无缩窄及复发征象，LVEF 64%' }
      ],
      docs: [
        { name: '2026-06-15_首次心包填塞TTE与穿刺限速记录.pdf', docType: '影像原件', docDate: '2026-06-15', state: '已核对' },
        { name: '2026-07-18_胸腔镜心包开窗手术出院小结.pdf', docType: '手术原件', docDate: '2026-07-18', state: '已核对' }
      ],
      hospitals: [
        { name: '示范肿瘤中心', dept: '乳腺肿瘤科 / 胸外科心包开窗随访门诊', contact: '肿瘤心脏病多学科团队' }
      ],
      savedTrials: [
        { nctId: 'NCT03803852', recordId: 'CTGOV:NCT03803852', tierLabel: '字段都对得上', matchedCount: 4, checkedCount: 4, unknownCount: 1, statusNote: '登记状态，未核实' },
        { nctId: 'NCT02636530', recordId: 'CTGOV:NCT02636530', tierLabel: '字段都对得上', matchedCount: 3, checkedCount: 3, unknownCount: 1, statusNote: '登记状态，未核实' }
      ]
    }
  ]

  /* v0.2.0：应急医院救治分组、四大心包填塞救治路径、演示档案的应急医院与统一评分输入 */
  var EMERGENCY_HOSPITAL_GROUPS = [
    { key: 'cardio_tap', label: '心内科/超声介入心包穿刺组' },
    { key: 'thoracic_window', label: '胸外科/心外科心包开窗组' },
    { key: 'er_ccu', label: '急诊/CCU 血流动力学抢救组' },
    { key: 'onco_instill', label: '肿瘤科心包腔内灌注组' }
  ]

  var TAMPONADE_PATHWAYS = [
    {
      key: 'ECHO_PERICARDIOCENTESIS',
      title: '超声引导经皮心包穿刺置管引流',
      subtitle: '心包填塞或大量恶性心包积液的一线减压路径：超声引导穿刺 + 留置猪尾管延长引流',
      badge: '一线减压 · 急诊',
      linkedGroup: 'cardio_tap',
      dims: {
        indication: '心包填塞血流动力学受限（Beck 三联征/奇脉/心腔塌陷）或有症状的大量恶性心包积液；ESC 分诊积分 ≥6 提示需急诊减压评估（由心内科判断）',
        safetyRule: '首次放液须分次限速（常用参考首次 ≤1 L，具体以医嘱为准，本档案医嘱首 24h ≤650 mL）防心包减压综合征（PDS）；穿刺前核对凝血与血小板；引流管妥善固定，严禁自行拔管或挤压冲洗',
        labThreshold: 'SBP <90 mmHg、脉压差 <25 mmHg、奇脉 >10 mmHg 或放液后突发气促/咳粉红泡沫痰须立即呼叫医护',
        renalRule: '凝血功能（INR）、血小板与抗凝/抗血小板药物须术前核对；引流液送细胞学与生化',
        durationWindow: '恶性积液常延长置管引流数日，常用拔管参考为 24h 引流量 <25–30 mL 且复查心超暗区明显回落（以医嘱为准）',
        monitoringKey: '24h 引流量与性状、SBP/脉压差/心率、SpO₂/呼吸频率、心超暗区深度、穿刺口与管路刻度'
      },
      reminders: [
        '引流袋始终低于心脏平面，管路勿打折受压；任何情况下不要自行拔管或挤压冲洗',
        '放液后出现突发胸闷气促、咳粉红泡沫痰或血压骤降，立即呼叫医护或拨打 120'
      ],
      doctorQuestions: [
        '我的首次放液限速与每日引流上限是多少？什么情况需要夹闭引流？',
        '达到怎样的 24h 引流量与心超暗区可以评估拔管？'
      ]
    },
    {
      key: 'SURGICAL_WINDOW',
      title: '外科心包开窗术（剑突下 / 胸腔镜 VATS）',
      subtitle: '穿刺后反复复发、包裹分隔性积液或穿刺困难时建立长期内引流窗口的外科路径',
      badge: '防复发 · 外科',
      linkedGroup: 'thoracic_window',
      dims: {
        indication: '穿刺或腔内灌注后积液反复复发、包裹分隔性积液、穿刺入路困难，或需心包活检明确病因',
        safetyRule: '全麻插管与正压通气可在未减压的填塞状态下诱发循环崩溃，术前多需先行穿刺减压或由麻醉团队评估；术后胸管由外科按影像评估拔除，严禁自行处理',
        labThreshold: '术前心超、凝血与血常规、体能状态评估；术后关注发热、胸痛、气促与胸管引流量',
        renalRule: '麻醉与围术期评估由胸外科/麻醉科完成；同步核对抗肿瘤药物停药窗',
        durationWindow: '住院数日，胸管多在数日内拔除；术后 1 个月及之后定期复查心超（以外科医嘱为准）',
        monitoringKey: '心超暗区深度、NT-proBNP、胸管引流量、体温与伤口、SBP/心率'
      },
      reminders: [
        '开窗术后突然发热胸痛、气促不能平卧或血压骤降，请携手术记录立即急诊',
        '按外科医嘱定期复查心超，及早发现再积聚'
      ],
      doctorQuestions: [
        '我是否适合剑突下或胸腔镜开窗？麻醉前是否需要先穿刺减压？',
        '开窗术后多久复查心超与 NT-proBNP？复发时找哪个团队？'
      ]
    },
    {
      key: 'VOLUME_BRIDGE',
      title: '血流动力学容量稳压 + 禁正压通气桥接',
      subtitle: '等待穿刺/开窗减压前的急诊临时稳压路径：维持前负荷、避免正压通气与降前负荷药物',
      badge: '红线 · 桥接',
      linkedGroup: 'er_ccu',
      dims: {
        indication: '已出现低血压或休克前期、需转运或等待减压的心包填塞患者；仅作减压前临时桥接，不能替代心包减压',
        safetyRule: '未减压前尽量避免气管插管正压通气与深镇静（可骤降静脉回流致循环崩溃）；慎用利尿剂、硝酸酯等血管扩张剂；补液与升压药由急诊/CCU 医生决定',
        labThreshold: 'SBP <90 mmHg、脉压差 <25 mmHg、心率 >100 bpm、SpO₂ <95% 或意识改变提示病情危重，须尽快减压',
        renalRule: '补液量需结合心肾功能与容量状态由医生评估；记录尿量与乳酸（如已检测）',
        durationWindow: '分钟至小时级桥接，目标是尽快转入可行心包穿刺或开窗的团队',
        monitoringKey: 'SBP/脉压差、心率、SpO₂/呼吸频率、意识与尿量、奇脉'
      },
      reminders: [
        '向急诊医生主动说明“疑似心包填塞，正在等待心包穿刺”，提醒插管/镇静前先评估减压',
        '在家出现低血压、颈静脉怒张、心音遥远或端坐呼吸，立即拨打 120，不要自行服用利尿药'
      ],
      doctorQuestions: [
        '若在急诊等待减压，是否需要补液？哪些药物（如利尿剂）需要暂停？',
        '本地哪家医院能 24 小时做床旁心超与急诊心包穿刺？'
      ]
    },
    {
      key: 'INTRAPERICARDIAL_SCLEROSIS',
      title: '心包腔内硬化 / 局部灌注防复发',
      subtitle: '充分引流后经心包导管腔内灌注抗肿瘤或硬化药物，降低恶性心包积液复发的路径',
      badge: '防复发 · 腔内',
      linkedGroup: 'onco_instill',
      dims: {
        indication: '恶性心包积液充分引流后仍有复发风险者；药物选择常结合原发肿瘤（如肺癌常用顺铂、乳腺癌可选塞替派等），由肿瘤科决定',
        safetyRule: '灌注前须确认积液已充分引流、导管在位；灌注后按医嘱夹管与变换体位；警惕胸痛、发热、心律失常与缩窄性改变',
        labThreshold: '灌注前后核对血常规、肝肾功能；灌注后胸痛、发热或血压下降须及时告知医护',
        renalRule: '顺铂等药物须核对肾功能（肌酐/eGFR）与骨髓储备；与全身抗肿瘤方案协同评估',
        durationWindow: '通常单次或数次灌注，夹管时长与复查节奏以肿瘤科医嘱为准；灌注后数周复查心超评估疗效',
        monitoringKey: '心超暗区复发趋势、NT-proBNP、CRP、体温与胸痛、血常规与肾功能'
      },
      reminders: [
        '灌注后按护士指导多体位翻身，夹管期间勿自行开放或拔除导管',
        '灌注后出现持续胸痛、发热或气促加重，及时联系肿瘤科或急诊'
      ],
      doctorQuestions: [
        '我适合哪种腔内灌注药物？灌注几次、何时复查心超判断是否复发？',
        '如果灌注后仍复发，是否转胸外科评估心包开窗？'
      ]
    }
  ]

  profiles[0].emergencyHospitals = [
    { id: 'eh-a-1', group: 'cardio_tap', rank: 1, name: '示范中心医院（心内科心包穿刺团队）', dept: '心内科 / 超声介入', doctor: '刘振华 主任（超声引导心包穿刺）', phone: '010-80001201', distanceKm: 3.2, capabilityVerified: true, note: '24h 床旁心超与急诊心包穿刺置管' },
    { id: 'eh-a-2', group: 'cardio_tap', rank: 2, name: '区人民医院心内科', dept: '心内科', doctor: '何晨 副主任', phone: '010-80003209', distanceKm: 1.8, capabilityVerified: false, note: '距家最近，夜间心包穿刺能力待核实' },
    { id: 'eh-a-3', group: 'thoracic_window', rank: 1, name: '示范中心医院（胸外科）', dept: '胸外科', doctor: '韩立 主任（剑突下/VATS 开窗）', phone: '010-80001233', distanceKm: 3.2, capabilityVerified: true, note: '剑突下与胸腔镜心包开窗术' },
    { id: 'eh-a-4', group: 'er_ccu', rank: 1, name: '示范中心医院急诊科 / CCU', dept: '急诊科 / CCU', doctor: '急诊值班医生（胸痛中心）', phone: '010-80001120', distanceKm: 3.2, capabilityVerified: true, note: '胸痛中心绿色通道，可床旁心超' },
    { id: 'eh-a-5', group: 'er_ccu', rank: 2, name: '区人民医院急诊科', dept: '急诊科', doctor: '急诊值班医生', phone: '010-80003120', distanceKm: 1.8, capabilityVerified: false, note: '仅作就近稳压转运，心包穿刺能力待核实' },
    { id: 'eh-a-6', group: 'onco_instill', rank: 1, name: '示范中心医院肿瘤内科', dept: '肿瘤内科', doctor: '杨帆 副主任', phone: '010-80001266', distanceKm: 3.2, capabilityVerified: true, note: '心包腔内顺铂灌注评估' }
  ]
  profiles[0].scoreInputs = {
    date: '2026-11-18', sbp: 88, pulsePressure: 20, hr: 122, respRate: 28, paradoxus: 16,
    jvd: '1', muffled: '1', effusionMm: 26, raCollapse: '1', rvCollapse: '1', ivcMm: 23, ivcFixed: '1', swinging: '1', malignant: '1',
    drainLimitMl: 650, first24hMl: 580, dailyDrainageMl: 580, lowDays: 0, pdsSigns: '0'
  }

  profiles[1].emergencyHospitals = [
    { id: 'eh-b-1', group: 'cardio_tap', rank: 1, name: '示范肿瘤中心（心内科）', dept: '心内科 / 超声介入', doctor: '周岚 主任', phone: '010-80005201', distanceKm: 5.6, capabilityVerified: true, note: '超声引导心包穿刺与延长置管引流' },
    { id: 'eh-b-2', group: 'thoracic_window', rank: 1, name: '示范肿瘤中心（胸外科）', dept: '胸外科', doctor: '高鹏 主任（VATS 开窗主刀）', phone: '010-80005233', distanceKm: 5.6, capabilityVerified: true, note: '既往 VATS 心包开窗手术团队' },
    { id: 'eh-b-3', group: 'er_ccu', rank: 1, name: '市第一人民医院急诊科', dept: '急诊科 / CCU', doctor: '急诊值班医生', phone: '010-80006120', distanceKm: 2.4, capabilityVerified: false, note: '距家最近，床旁心超与心包穿刺能力待核实' },
    { id: 'eh-b-4', group: 'onco_instill', rank: 1, name: '示范肿瘤中心乳腺肿瘤科', dept: '乳腺肿瘤科', doctor: '林静 主任', phone: '010-80005266', distanceKm: 5.6, capabilityVerified: true, note: '既往腔内顺铂+贝伐珠单抗灌注' }
  ]
  profiles[1].scoreInputs = {
    date: '2026-11-20', sbp: 118, pulsePressure: 42, hr: 74, respRate: 16, paradoxus: 4,
    jvd: '0', muffled: '0', effusionMm: 4, raCollapse: '0', rvCollapse: '0', ivcMm: 13.5, ivcFixed: '0', swinging: '0', malignant: '1',
    drainLimitMl: '', first24hMl: '', dailyDrainageMl: 0, lowDays: '', pdsSigns: '0'
  }

  global.DEMO_DATA = {
    TODAY: TODAY,
    METRIC_GROUPS: METRIC_GROUPS,
    METRIC_DEFS: METRIC_DEFS,
    TRIAL_SAMPLES: [],
    EMERGENCY_HOSPITAL_GROUPS: EMERGENCY_HOSPITAL_GROUPS,
    TAMPONADE_PATHWAYS: TAMPONADE_PATHWAYS,
    profiles: profiles
  }
})(typeof window !== 'undefined' ? window : globalThis)
