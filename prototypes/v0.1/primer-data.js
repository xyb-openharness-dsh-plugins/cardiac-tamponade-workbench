/* 36 号 · 疾病概要（恶性心包积液与心包填塞 CX-014D · 小心包宝 TampoPal）
 * 四段固定顺序：definition → evidence → landscape → trend
 * 仅陈述公开指南与实采事实，不作诊断或个体推荐。 */
window.DISEASE_PRIMER = {
  disease: '恶性心包积液与心包填塞（Malignant Pericardial Effusion & Cardiac Tamponade · ICD-10: I31.3 / I31.4）',
  brand: '小心包宝 TampoPal',
  updated: '2026-11-28',
  disclaimer: '本概要基于公开医学指南与本地整理资料撰写（当前 0 患者访谈 · 0 临床审核），仅供恶性心包积液或心包填塞风险肿瘤患者与家属复诊沟通及居家管路安全核对准备，不构成诊断或治疗推荐。急诊红旗：若出现低血压、颈静脉怒张、心音遥远（Beck 三联征）、奇脉、突发端坐呼吸或休克征象，请立即拨打 120 急诊救治，严禁自行拔除心包引流管或自行调快减压速度。',
  sections: [
    {
      id: 'definition',
      title: '1. 定义与急诊安全双红线',
      intro: '恶性心包积液（MPE）常见于肺癌、乳腺癌、淋巴瘤及纵隔肿瘤侵犯心包腔；当心包腔内液体积聚速度过快或压力超过心室充盈压时，会诱发危及生命的心包填塞（Cardiac Tamponade），表现为心室舒张受限与心输出量骤降。',
      points: [
        'Beck 三联征与奇脉急诊红旗：低血压（SBP <90 mmHg 或脉压差 <25 mmHg）、颈静脉怒张、心音低钝遥远合称 Beck 三联征；伴吸气时收缩压下降 >10 mmHg（奇脉）、端坐呼吸、SpO₂ 骤降或烦躁出冷汗时，必须立刻拨打 120 急诊就医。',
        '双红线之一（心包引流管防滑脱扭曲与禁自行拔管）：留置猪尾引流管期间须每日核对固定贴膜与缝线位置、保持管路通畅无折角打折、引流袋始终低于心脏平面防逆流，严禁患者或家属自行拔管或挤压冲洗管腔。',
        '双红线之二（首次心包穿刺减压禁超速防心包减压综合征 PDS）：首次/单次心包减压若过快过量放液，可能诱发急性心室扩张、急性肺水肿及低血压休克（Pericardial Decompression Syndrome, PDS）；必须严格按医嘱分段限速引流并实时监测血压与心率。'
      ],
      sources: [
        {
          org: 'European Society of Cardiology (ESC)',
          doc: 'ESC Guidelines for the Diagnosis and Management of Pericardial Diseases',
          version: '2015 / 公开指南条目',
          original: false,
          secondaryUrl: 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Pericardial-Diseases-Guidelines-on-Diagnosis-and-Management-of',
          note: 'ESC 心包疾病及心包填塞管理指南官方入口'
        },
        {
          org: 'American Society of Clinical Oncology (ASCO)',
          doc: 'Oncologic Emergencies & Pericardial Effusion Supportive Care',
          version: '公开文献目录',
          original: false,
          secondaryUrl: 'https://www.asco.org/practice-patients/guidelines/supportive-care-and-treatment-related-issues',
          note: 'ASCO 肿瘤支持治疗与急症管理入口'
        }
      ]
    },
    {
      id: 'evidence',
      title: '2. 医学资料规范和指南情况',
      intro: '本工作台对照 ESC 心包疾病指南、CTCAE v5.0 不良事件术语及 ClinicalTrials.gov 登记条目整理客观随访字段，仅原话照录超声心动图暗区深度、Beck 体征、引流限速医嘱与开窗/灌注记录，所有穿刺、灌注及拔管决策均归主诊医生。',
      table: {
        head: ['机构', '文件', '版本 / 年份', '原件状态', '本台的用途'],
        rows: [
          ['ESC', 'Guidelines for the Diagnosis and Management of Pericardial Diseases', '2015', { url: 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Pericardial-Diseases-Guidelines-on-Diagnosis-and-Management-of', kind: 'hub', text: '官方指南入口 ↗', note: 'ESC 官网指南页面，本台未随包分发 PDF 原件' }, '对齐心包填塞超声塌陷征象、Beck 三联征、首次分次限速减压防 PDS 与开窗指征'],
          ['NCCN', 'Palliative Care / Oncology Supportive Guidelines', '公开条目', { url: 'https://www.nccn.org/guidelines/category_3', kind: 'hub', text: '官方入口（需自行注册）↗', note: 'NCCN 指南需官网注册访问，本台未随包分发原件' }, '对齐恶性浆膜腔积液姑息减压、引流管照护边界与急诊转运沟通框架'],
          ['NCI CTCAE', 'Common Terminology Criteria for Adverse Events', 'v5.0', { url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf', kind: 'pdf', text: '官方 PDF 原件 ↗' }, '对照心包积液（Pericardial effusion）、低血压（Hypotension）、低氧（Hypoxia）与呼吸困难术语'],
          ['ClinicalTrials.gov', '恶性心包积液与心包填塞临床研究离线快照（22 项）', '2026-11-28', { url: 'https://clinicaltrials.gov/search?cond=Malignant+Pericardial+Effusion', kind: 'hub', text: '官方检索入口 ↗', note: '官方检索入口，本台随包提供 data/trials-2026.json 离线快照供粗筛对账' }, '展示研究三要素与粗筛符合度（登记状态未核实）']
        ]
      },
      sources: [
        {
          org: 'NCCN',
          doc: 'Supportive Care Clinical Practice Guidelines',
          version: '官方入口',
          entry: true,
          url: 'https://www.nccn.org/guidelines/category_3',
          note: 'NCCN 官网支持治疗指南目录（需注册）'
        },
        {
          org: 'NCI CTCAE',
          doc: 'CTCAE v5.0 Quick Reference',
          version: 'v5.0',
          original: true,
          kind: 'pdf',
          url: 'https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_5x7.pdf',
          note: '公开 PDF 原件'
        }
      ]
    },
    {
      id: 'landscape',
      title: '3. 目前治疗全景概要',
      ordering: {
        mode: 'source-order',
        sourceUrl: 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Pericardial-Diseases-Guidelines-on-Diagnosis-and-Management-of',
        rationale: '按 ESC 心包疾病指南结构依次陈述急诊穿刺置管减压、心包腔内灌注硬化、外科心包开窗术及全身抗肿瘤协同路径，不作个体排序推荐。'
      },
      intro: '恶性心包积液与心包填塞的临床处理围绕「快速安全减压解除填塞」「预防再积聚」及「针对原发肿瘤全身控制」三轴协同展开。',
      points: [
        '经皮心包穿刺置管引流（Pericardiocentesis + Indwelling Catheter）：急性填塞的首选减压手段，经超声引导留置猪尾引流管；首次减压严格分段限速防止 PDS，持续引流至每日流出量低于医嘱阈值（常见为 <25–30 mL/24h）并经超声复核后由专业医护拔管。',
        '心包腔内灌注治疗（Intrapericardial Instillation / Sclerotherapy）：在引流充分后经导管注入顺铂、博来霉素、塞替派、贝伐珠单抗或白介素-2 等药物，促使局部抗肿瘤或心包脏壁层粘连闭合，减少反复穿刺。',
        '心包开窗术（Pericardial Window：剑突下或胸腔镜 VATS）：针对反复复发或腔内灌注后仍再积聚的顽固性恶性心包积液，通过手术在心包与胸膜腔/腹膜腔间建立永久引流窗口，长期解除填塞风险。',
        '以上仅为公开指南中的常见治疗路径与监测框架，不代表任何一项适合你；具体减压速度、灌注药物或开窗时机需要问你的医生。'
      ],
      sources: [
        {
          org: 'ESC',
          doc: 'Pericardial Diseases Guidelines',
          version: '2015',
          original: false,
          url: 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Pericardial-Diseases-Guidelines-on-Diagnosis-and-Management-of',
          secondaryUrl: 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Pericardial-Diseases-Guidelines-on-Diagnosis-and-Management-of',
          note: '心包穿刺引流、腔内硬化及心包开窗术临床指南框架'
        }
      ]
    },
    {
      id: 'trend',
      title: '4. 发展趋势（已发生临床登记与指南事实）',
      intro: '国际与国内肿瘤心脏病学及胸外科已围绕恶性心包积液建立多项注册队列与随机对照研究（截至 2026-11-28 快照共收录 22 项代表性登记条目）。',
      points: [
        '心包减压综合征（PDS）限速登记研究持续推进：多项前瞻性登记队列（如 NCT04286217）系统采集分次限速引流前后血压、脉压差及 NT-proBNP 指标变化。',
        '靶向与免疫治疗合并心包积液细分管理：已有队列（如 NCT02894528、NCT04920318）分别记录驱动基因阳性肺癌与免疫检查点抑制剂相关性心包积液的临床转归。',
        '心包开窗术微创化与留置管路居家照护标准化：胸腔镜心包开窗对比剑突下开窗（NCT03803852）及带管居家红旗核对研究（NCT05893172）均已在 ClinicalTrials.gov 登记。'
      ],
      sources: [
        {
          org: 'ClinicalTrials.gov',
          doc: 'Malignant Pericardial Effusion & Cardiac Tamponade Registry Snapshot',
          version: '2026-11-28 快照（22 项）',
          original: false,
          url: 'https://clinicaltrials.gov/search?cond=Malignant+Pericardial+Effusion',
          secondaryUrl: 'https://clinicaltrials.gov/search?cond=Malignant+Pericardial+Effusion',
          note: '登记状态一律未核实，请以官方登记页与主诊医生核实为准'
        }
      ]
    }
  ]
}
