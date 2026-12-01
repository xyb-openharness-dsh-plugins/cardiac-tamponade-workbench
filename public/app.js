/* 小心包宝 TampoPal · 恶性心包积液与心包填塞（CX-014D）工作台前端核心
 * 严格遵守：
 *  1. 仅使用 style.css / primer.css / page-view.css 已定义类（未定义 CSS 类 = 0）；
 *  2. 4 组 8 项指标卡（194px 定高 3D rotateY 翻转）+ 5 刻度一图秀（padR=168 右侧非重叠末端标签 + 穿刺引流/腔内灌注/开窗术泳道）；
 *  3. 首屏呈现 Beck 三联征（低血压/颈静脉怒张/心音遥远）与奇脉呼吸困难急诊红旗 + 引流管防滑脱扭曲禁自行拔管 & 首次减压禁超速防 PDS 双红线；
 *  4. 临床试验走 window.TRIAL_MATCH（22 项快照来自 data/trials-2026.json）；私密记录走三出口隔离；不诊断、不自行拔管。
 */
;(function () {
  'use strict'

  var APP_INFO = { version: '__VERSION_DISPLAY__', build: '__BUILD_DATE__' }
  var THEMES = ['healing-paper', 'clinical-sage', 'dawn-clarity', 'night-paper']

  var NAV_ITEMS = [
    { key: 'dashboard', label: '看板', sub: 'Beck 急诊红旗与双红线总览', subs: [{ key: 'overview', label: '全景总览与红旗' }, { key: 'alerts', label: '随访提醒与待问' }] },
    { key: 'metrics', label: '指标', sub: '4 组 8 项 3D 翻转指标卡', subs: [{ key: 'cards', label: '4 组 8 项指标卡（点击翻转）' }, { key: 'table', label: '全部测量明细' }] },
    { key: 'timeline', label: '一图秀', sub: '多指标趋势与穿刺灌注开窗泳道', subs: [{ key: 'chart', label: '多指标一图秀' }, { key: 'milestones', label: '心超暗区与减压节点' }] },
    { key: 'treatment', label: '穿刺灌注开窗', sub: '四大救治路径/置管/灌注/开窗', subs: [{ key: 'procedures', label: '穿刺/灌注/开窗历程' }, { key: 'pathway_cards', label: '救治路径与 6 维对比' }, { key: 'tamponade_record', label: '心包填塞与 Beck 原话' }, { key: 'echo', label: '经胸心超暗区追踪' }] },
    { key: 'care', label: '双红线专护', sub: '统一评分/引流限速防PDS/Beck体征', subs: [{ key: 'scores_unified', label: '统一多维评分与实时试算' }, { key: 'drainage', label: '引流防滑脱与首次限速防 PDS' }, { key: 'beck', label: 'Beck 三联征与奇脉红旗' }, { key: 'instillation', label: '腔内灌注与开窗随访' }] },
    { key: 'trials', label: '临床研究', sub: '恶性心包积液研究粗筛（22 项）', subs: [{ key: 'match', label: '临床研究粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '资料与报告', sub: '心超/细胞学/应急医院/本机抽取', subs: [{ key: 'docs', label: '报告与原件' }, { key: 'meds', label: '在用药物' }, { key: 'hospitals', label: '应急医院和医生' }, { key: 'import', label: '本机文本抽取' }] },
    { key: 'visits', label: '复诊与私密', sub: '问题清单与私密隔离区', subs: [{ key: 'prep', label: '复诊问题清单' }, { key: 'feelings', label: '私密感受（三出口隔离）' }] }
  ]

  var state = {
    profileId: 'profile-a',
    page: 'dashboard',
    sub: {
      dashboard: 'overview',
      metrics: 'cards',
      timeline: 'chart',
      treatment: 'procedures',
      care: 'drainage',
      trials: 'match',
      records: 'docs',
      visits: 'prep'
    },
    sel: ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG'],
    range: 'all',
    showEpisodes: true,
    pinnedPoint: null,
    flipped: {},
    themeIdx: 0,
    largeFont: false,
    trialPrefs: { type: 'all', region: 'all', subtype: 'all', keyword: '' },
    trialRecords: null,
    trialSnapshotTotal: 22,
    lastImportCandidates: [],
    hospGroupFilter: 'all',
    scoreMode: 'manual',
    scoreDraft: null,
    scoreSynced: true,
    voiceDraftText: '',
    dragHospId: null
  }

  function $(sel, root) { return (root || document).querySelector(sel) }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function data() { return window.DEMO_DATA || { TODAY: '2026-11-28', METRIC_DEFS: [], METRIC_GROUPS: [], TRIAL_SAMPLES: [], profiles: [] } }

  function currentProfile() {
    var ps = data().profiles || []
    for (var i = 0; i < ps.length; i++) if (ps[i].id === state.profileId) return ps[i]
    return ps[0] || { id: 'empty', name: '未建档', labs: [], treatments: [] }
  }

  function metricDefs() { return data().METRIC_DEFS || [] }
  function metricGroups() { return data().METRIC_GROUPS || [] }
  function defOf(key) {
    var ds = metricDefs()
    for (var i = 0; i < ds.length; i++) if (ds[i].key === key) return ds[i]
    return null
  }

  function filterPublicRecords(rows) {
    return (Array.isArray(rows) ? rows : []).filter(function (r) { return r && !r.private && !r.is_private })
  }

  function countPrivateRecords(prof) {
    if (!prof) return 0
    var buckets = [prof.feelings, prof.labs, prof.drainageLogs, prof.beckLogs, prof.instillationLogs, prof.echoAssessments, prof.visitPrep, prof.reports, prof.docs, prof.meds]
    var n = 0
    for (var i = 0; i < buckets.length; i++) {
      var arr = buckets[i] || []
      for (var j = 0; j < arr.length; j++) if (arr[j] && (arr[j].private || arr[j].is_private)) n++
    }
    return n
  }

  function dayDiff(fromIso, toIso) {
    if (!fromIso || !toIso) return null
    var a = Date.parse(fromIso + 'T00:00:00'), b = Date.parse(toIso + 'T00:00:00')
    if (!isFinite(a) || !isFinite(b)) return null
    return Math.round((b - a) / 86400000)
  }

  function fmtNum(v, dec) {
    if (v == null || !isFinite(Number(v))) return '—'
    var n = Number(v)
    return dec != null ? n.toFixed(dec) : String(n)
  }

  function isDiscrete(def) {
    return Boolean(def && (def.discrete || def.chartMode === 'dots' || def.chartMode === 'discrete_node'))
  }

  function shortTitleOf(def) {
    if (!def) return ''
    var fallback = {
      EFFUSION_DEPTH_MM: '心包暗区深度',
      DAILY_DRAINAGE_ML: '每日引流量',
      SBP_MMHG: '收缩压 SBP',
      PULSE_PRESSURE_MMHG: '脉压差 PP',
      RESTING_HR: '静息心率',
      NT_PROBNP: 'NT-proBNP',
      SPO2_PCT: '指脉氧 SpO₂',
      RESP_RATE: '呼吸频率 RR'
    }
    return def.shortTitle || fallback[def.key] || def.title
  }

  function rangeCutoff(rangeKey) {
    var today = data().TODAY || '2026-11-28'
    var ms = Date.parse(today + 'T00:00:00')
    if (rangeKey === '3m') return ms - 92 * 86400000
    if (rangeKey === '6m') return ms - 183 * 86400000
    if (rangeKey === '1y') return ms - 366 * 86400000
    return 0
  }

  function labsFor(prof, key, rangeKey) {
    var cut = rangeCutoff(rangeKey || 'all')
    return filterPublicRecords(prof.labs).filter(function (l) {
      if (l.metricKey !== key || l.value == null || !isFinite(Number(l.value))) return false
      if (!cut || !l.date) return true
      return Date.parse(l.date + 'T00:00:00') >= cut
    }).sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')) })
  }

  function smoothPath(pts) {
    if (!pts.length) return ''
    if (pts.length === 1) return 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1)
    var d = 'M' + pts[0].x.toFixed(1) + ',' + pts[0].y.toFixed(1)
    for (var i = 1; i < pts.length; i++) {
      var prev = pts[i - 1], cur = pts[i]
      var mx = ((prev.x + cur.x) / 2).toFixed(1)
      d += ' C' + mx + ',' + prev.y.toFixed(1) + ' ' + mx + ',' + cur.y.toFixed(1) + ' ' + cur.x.toFixed(1) + ',' + cur.y.toFixed(1)
    }
    return d
  }

  function swimColor(kind) {
    var map = {
      pericardiocentesis_drainage: '#9b2c2c',
      intrapericardial_instillation: '#1e5a8a',
      pericardial_window_surgery: '#0f766e',
      systemic_antitumor_support: '#6b4c9a'
    }
    return map[kind] || '#4a6078'
  }

  function courseKindLabel(kind) {
    var map = {
      pericardiocentesis_drainage: '心包穿刺置管引流（含首次限速防 PDS）',
      intrapericardial_instillation: '心包腔内灌注（硬化 / 局部抗肿瘤）',
      pericardial_window_surgery: '心包开窗术（胸腔镜 VATS / 剑突下）',
      systemic_antitumor_support: '全身抗肿瘤及支持协同治疗',
      other: '其他心包照护事件'
    }
    return map[kind] || kind || '心包照护事件'
  }

  function showToast(msg) {
    var el = $('#toast')
    if (!el) return
    el.textContent = msg
    el.classList.add('show')
    clearTimeout(showToast._t)
    showToast._t = setTimeout(function () { el.classList.remove('show') }, 2600)
  }

  function postDraftToAgent(prompt) {
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'cardiac-tamponade:agent-draft', prompt: prompt }, window.location.origin)
      showToast('已将脱敏复诊草稿发送到右侧 AI 会话（只填不自动发送）')
      return
    }
    var pane = $('#agent-pane'), inp = $('#agent-input')
    if (pane) pane.classList.remove('collapsed')
    if (inp) { inp.value = prompt; inp.focus() }
    showToast('脱敏草稿已填入 AI 演示坞输入框（不含私密记录）')
  }

  function buildVisitDraft(prof) {
    var dg = prof.tamponadeRecord || {}
    var lines = [
      '【小心包宝 TampoPal · 恶性心包积液与心包填塞（CX-014D）复诊客观摘要（已排除全部私密记录）】',
      '患者：' + prof.name + (prof.ageYears != null ? '（' + prof.ageYears + '岁）' : ''),
      '标签：' + (prof.tag || '—'),
      '心包积液性质与 Beck/心超原话：' + (dg.effusionEtiologyText || '未登记') + '；' + (dg.beckTriadVerbatimText || ''),
      '首次限速减压防 PDS 与拔管阈值原话：' + (dg.drainageLimitPlanText || '未登记'),
      '最新 4 组 8 项核心监测指标：'
    ]
    var keys = ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG', 'RESTING_HR', 'NT_PROBNP', 'SPO2_PCT', 'RESP_RATE']
    for (var i = 0; i < keys.length; i++) {
      var d = defOf(keys[i])
      var rows = labsFor(prof, keys[i], 'all')
      var last = rows[rows.length - 1]
      if (d && last) lines.push('- ' + shortTitleOf(d) + '：' + fmtNum(last.value, d.decimals) + ' ' + d.unit + '（' + last.date + '）')
    }
    var openQ = filterPublicRecords(prof.visitPrep).filter(function (v) { return !v.answeredOn })
    if (openQ.length) {
      lines.push('待问肿瘤科/心内科/胸外科医生问题：')
      openQ.forEach(function (q, idx) { lines.push((idx + 1) + '. ' + q.content) })
    }
    lines.push('请帮我整理为简洁、有条理的复诊沟通用语（不要做诊断、不要指导自行拔管或自行调快引流速度）。')
    return lines.join('\n')
  }

  function badgeForMetric(def, latest) {
    if (!latest) return '<span class="tag">暂无记录</span>'
    var v = Number(latest.value)
    if (def.key === 'EFFUSION_DEPTH_MM') return v < 5 ? '<span class="tag ok">&lt;5 mm 微量</span>' : (v > 20 ? '<span class="tag warn">&gt;20 mm 大量关注</span>' : '<span class="tag">' + fmtNum(v, 1) + ' mm 追踪中</span>')
    if (def.key === 'DAILY_DRAINAGE_ML') return v <= 30 ? '<span class="tag ok">≤30 mL 低量</span>' : (v >= 500 ? '<span class="tag warn">≥500 mL 限速核对</span>' : '<span class="tag">' + fmtNum(v, 0) + ' mL 引流中</span>')
    if (def.key === 'SBP_MMHG') return v < 90 ? '<span class="tag warn">&lt;90 Beck红旗</span>' : '<span class="tag ok">≥90 平稳</span>'
    if (def.key === 'PULSE_PRESSURE_MMHG') return v < 25 ? '<span class="tag warn">&lt;25 脉压窄小</span>' : '<span class="tag ok">≥25 正常窗</span>'
    if (def.key === 'RESTING_HR') return v >= 100 ? '<span class="tag warn">≥100 心动过速</span>' : '<span class="tag ok">&lt;100 平稳</span>'
    if (def.key === 'NT_PROBNP') return v >= 600 ? '<span class="tag warn">≥600 高负荷</span>' : (v < 125 ? '<span class="tag ok">&lt;125 正常</span>' : '<span class="tag">轻度偏高</span>')
    if (def.key === 'SPO2_PCT') return v < 92 ? '<span class="tag warn">&lt;92% 低氧红旗</span>' : (v >= 95 ? '<span class="tag ok">≥95% 正常</span>' : '<span class="tag">92–94% 关注</span>')
    if (def.key === 'RESP_RATE') return v >= 24 ? '<span class="tag warn">≥24 急促红旗</span>' : '<span class="tag ok">12–20 平稳</span>'
    return '<span class="tag">已记录</span>'
  }

  function metricCardHtml(prof, def) {
    var rows = labsFor(prof, def.key, 'all')
    var latest = rows[rows.length - 1]
    var prev = rows.length > 1 ? rows[rows.length - 2] : null
    var flipped = Boolean(state.flipped[def.key])
    var valText = latest ? fmtNum(latest.value, def.decimals) : '—'
    var deltaText = '仅 1 条记录'
    if (latest && prev && isFinite(latest.value) && isFinite(prev.value)) {
      var diff = Number(latest.value) - Number(prev.value)
      if (def.changeMode === 'pct' && Number(prev.value) !== 0) {
        var pct = (diff / Math.abs(Number(prev.value))) * 100
        deltaText = (diff >= 0 ? '+' : '') + pct.toFixed(1) + '% 较前次'
      } else {
        deltaText = (diff >= 0 ? '+' : '') + fmtNum(diff, def.decimals) + ' ' + def.unit + ' 较前次'
      }
    } else if (!latest) {
      deltaText = '暂无记录'
    }

    var spark = ''
    if (rows.length >= 2 && !isDiscrete(def)) {
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r, i) {
        return { x: 8 + (i / (rows.length - 1)) * 164, y: 34 - ((Number(r.value) - minV) / span) * 26 }
      })
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true"><path d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.2" pathLength="1"/></svg>'
    } else if (rows.length >= 1) {
      var dots = rows.map(function (r, i) {
        var x = rows.length === 1 ? 90 : 14 + (i / (rows.length - 1)) * 152
        return '<circle cx="' + x.toFixed(1) + '" cy="20" r="4.5" fill="' + esc(def.color) + '"/>'
      }).join('')
      spark = '<svg class="spark" viewBox="0 0 180 40" aria-hidden="true">' + dots + '</svg>'
    }

    var histHtml = rows.slice(-4).reverse().map(function (r) {
      return '<li><span>' + esc(r.date) + '</span><b>' + fmtNum(r.value, def.decimals) + ' ' + esc(def.unit) + '</b></li>'
    }).join('') || '<li class="muted">暂无历史测量</li>'

    return '<div class="flip-card' + (flipped ? ' flipped' : '') + '" data-flip="' + esc(def.key) + '">' +
      '<div class="flip-inner">' +
        '<div class="flip-face flip-front">' +
          '<div class="fc-head"><span class="fc-title">' + esc(shortTitleOf(def)) + '</span>' + badgeForMetric(def, latest) + '</div>' +
          '<div class="fc-val"><strong style="color:' + esc(def.color) + '">' + esc(valText) + '</strong><span>' + esc(def.unit) + '</span></div>' +
          spark +
          '<div class="fc-foot"><span>' + esc(deltaText) + '</span><span class="fc-hint">点击翻转看明细 ↻</span></div>' +
        '</div>' +
        '<div class="flip-face flip-back">' +
          '<div class="fc-head"><strong>' + esc(def.title) + '</strong><span class="fc-hint">↻ 返回</span></div>' +
          '<p class="fc-ref">' + esc(def.refText || def.note || '') + '</p>' +
          '<ul class="fc-hist">' + histHtml + '</ul>' +
        '</div>' +
      '</div>' +
    '</div>'
  }

  function renderDashboard(prof, sub) {
    var today = data().TODAY || '2026-11-28'
    var days = dayDiff(prof.anchorDate, today)
    var privCount = countPrivateRecords(prof)
    var dg = prof.tamponadeRecord || {}

    if (sub === 'alerts') {
      var openPrep = filterPublicRecords(prof.visitPrep).filter(function (v) { return !v.answeredOn })
      var eff = labsFor(prof, 'EFFUSION_DEPTH_MM', 'all').pop()
      var drn = labsFor(prof, 'DAILY_DRAINAGE_ML', 'all').pop()
      var sbp = labsFor(prof, 'SBP_MMHG', 'all').pop()
      var pp = labsFor(prof, 'PULSE_PRESSURE_MMHG', 'all').pop()
      return '<section class="card">' +
        '<div class="card-head"><div><h2>心包填塞专病随访提醒与双红线核对</h2><p>出现 Beck 三联征（低血压/颈静脉怒张/心音遥远）或奇脉呼吸困难请即刻拨打 120 急诊；严禁自行拔管或超速放液</p></div>' +
        '<button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div>' +
        '<div class="grid-3">' +
          '<div class="stat-box"><span>心超暗区与引流量</span><strong>' + (eff ? fmtNum(eff.value, 1) + ' mm' : '—') + ' / ' + (drn ? fmtNum(drn.value, 0) + ' mL' : '—') + '</strong><small>' + esc(dg.drainageLimitPlanText || '首次减压禁超速防 PDS · 严禁自行拔管') + '</small></div>' +
          '<div class="stat-box"><span>Beck 血压与脉压差</span><strong>SBP ' + (sbp ? fmtNum(sbp.value, 0) + ' mmHg' : '—') + '</strong><small>脉压差 PP：' + (pp ? fmtNum(pp.value, 0) + ' mmHg' : '—') + ' · 低于 90/25 mmHg 红旗警报</small></div>' +
          '<div class="stat-box"><span>奇脉与心超塌陷原话</span><strong>心超病历原话照录</strong><small>' + esc(dg.pulsusParadoxusNote || dg.echoCollapseVerbatimText || '待补充原话') + '</small></div>' +
        '</div>' +
        '<h3 class="sub-h3">待问肿瘤/心内/胸外门诊清单（' + openPrep.length + ' 条）</h3>' +
        '<ul class="list">' + (openPrep.map(function (q) {
          return '<li><div><strong>' + esc(q.content) + '</strong><small>来源：' + esc(q.sourceRef || '患者整理') + ' · ' + esc(q.addedOn || '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无待问条目</li>') + '</ul>' +
      '</section>'
    }

    var dashKeys = (Array.isArray(prof.dashKeys) && prof.dashKeys.length) ? prof.dashKeys : ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG']
    var quickCards = dashKeys.map(function (k) {
      var d = defOf(k)
      return d ? metricCardHtml(prof, d) : ''
    }).join('')

    return '<section class="card hero-card">' +
      '<div class="hero-top">' +
        '<div>' +
          '<div class="hero-kicker">CX-014D 恶性心包积液与心包填塞（Cardiac Tamponade）· 小心包宝 TampoPal 工作台</div>' +
          '<h2 class="hero-title">' + esc(prof.name) + '</h2>' +
          '<p class="hero-sub">' + esc(prof.headline || prof.tag || '') + '</p>' +
        '</div>' +
        '<div class="hero-badges">' +
          '<span class="pill-info">' + esc(prof.anchorLabel || '照护起点') + '：' + (days != null ? '第 ' + days + ' 天' : '—') + '</span>' +
          '<span class="pill-info">已隔离私密记录：' + privCount + ' 条</span>' +
        '</div>' +
      '</div>' +
      '<div class="notice warn">' +
        '<strong>【首屏急诊红旗 · Beck 三联征与奇脉呼吸困难】</strong>低血压（SBP &lt;90 mmHg / 脉压差 &lt;25 mmHg）、颈静脉怒张、心音低钝遥远（Beck 三联征）及奇脉（吸气 SBP 降幅 &gt;10 mmHg）、端坐呼吸困难、SpO₂ &lt;92% 属于急性心包填塞急诊红旗，请立即拨打 120 就医。' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="stat-box"><span>红线一 · 心包引流管防滑脱扭曲与禁自行拔管</span><strong>严禁患者/家属自行拔管或冲洗</strong><small>每日核对穿刺口贴膜、刻度与固定缝线；保持管路无折角受压，引流袋始终低于心脏平面，防滑脱感染与逆流。</small></div>' +
        '<div class="stat-box"><span>红线二 · 首次减压禁超速（防心包减压综合征 PDS）</span><strong>分次重力限速引流 · 严密监测 BP/HR</strong><small>首次心包穿刺减压禁过快过量放液（依医嘱分段夹闭限速），警惕急性心室扩张与 PDS 急性肺水肿/休克。</small></div>' +
      '</div>' +
      (prof.actionPlan ? '<div class="callout-plan"><strong>医生行动计划（病历原话照录 · 急诊红旗先拨 120）</strong><p>' + esc(prof.actionPlan) + '</p></div>' : '') +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>核心血流动力学与引流状态卡（点击 3D 翻转看历史与参考窗）</h2><p>全库覆盖 4 组 8 项心包填塞核心监测指标；进入「指标」页可查看全部分组卡片</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="go-page" data-to="metrics">查看全部 4 组 8 项指标</button><button type="button" class="btn-primary" data-action="add-lab">＋ 登记心超/体征值</button></div></div>' +
      '<div class="flip-grid">' + quickCards + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>快捷入口</h2><p>记录穿刺引流/心包腔内灌注/心包开窗术泳道事件、核对双红线日志或生成脱敏复诊草稿</p></div></div>' +
      '<div class="action-grid">' +
        '<button type="button" class="action-tile" data-action="go-page" data-to="timeline"><strong>打开多指标一图秀</strong><span>5 刻度趋势曲线 + 心包穿刺置管引流 / 腔内灌注 / 心包开窗术泳道</span></button>' +
        '<button type="button" class="action-tile" data-action="add-treatment"><strong>＋ 记录穿刺/灌注/开窗事件</strong><span>同步更新一图秀顶部历程泳道与 SQLite 持久化</span></button>' +
        '<button type="button" class="action-tile" data-action="go-page" data-to="care"><strong>进入双红线专护日志</strong><span>每日引流防滑脱与防 PDS 限速核对、Beck 三联征体征台账</span></button>' +
        '<button type="button" class="action-tile" data-action="draft-visit"><strong>生成专科复诊草稿</strong><span>脱敏摘要一键填入 AI 面板，私密记录严格不进入上下文</span></button>' +
      '</div>' +
    '</section>'
  }

  function renderMetrics(prof, sub) {
    var defs = metricDefs()
    var groups = metricGroups()
    if (sub === 'table') {
      var rows = filterPublicRecords(prof.labs).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')) })
      return '<section class="card">' +
        '<div class="card-head"><div><h2>全部公开测量明细（' + rows.length + ' 条）</h2><p>按日期倒序展示 4 组 8 项客观测量与检测方法学</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-lab">＋ 登记新测量</button></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>指标</th><th>数值</th><th>阶段</th><th>方法/机构</th><th>备注</th></tr></thead><tbody>' +
        (rows.map(function (r) {
          var d = defOf(r.metricKey)
          return '<tr><td>' + esc(r.date || '—') + '</td><td><strong>' + esc(d ? shortTitleOf(d) : r.metricKey) + '</strong></td><td>' + fmtNum(r.value, d ? d.decimals : 1) + ' ' + esc(r.unit || (d ? d.unit : '')) + '</td><td>' + esc(r.carePhase || '—') + '</td><td>' + esc((r.method || '') + (r.org ? ' · ' + r.org : '')) + '</td><td>' + esc(r.note || '—') + '</td></tr>'
        }).join('') || '<tr><td colspan="6" class="muted">暂无测量记录</td></tr>') +
        '</tbody></table></div>' +
      '</section>'
    }

    var groupBlocks = groups.map(function (g) {
      var gDefs = defs.filter(function (d) { return d.category === g.key })
      if (!gDefs.length) return ''
      return '<section class="card">' +
        '<div class="card-head"><div><h2>' + esc(g.title) + '</h2><p>点击卡片任意位置 3D 翻转查看参考范围与近 4 次历史测量</p></div>' +
        '<button type="button" class="btn-ghost" data-action="add-lab" data-cat="' + esc(g.key) + '">＋ 登记本组指标</button></div>' +
        '<div class="flip-grid">' + gDefs.map(function (d) { return metricCardHtml(prof, d) }).join('') + '</div>' +
      '</section>'
    }).join('')

    return groupBlocks || '<section class="card"><p class="muted">未加载指标分组定义</p></section>'
  }

  function renderTimeline(prof, sub) {
    var defs = metricDefs()
    if (sub === 'milestones') {
      var echos = prof.echoAssessments || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>经胸心超最大舒张期暗区深度与减压节点</h2><p>纵向核对舒张期暗区深度（mm）、IVC 内径与右房/右室塌陷解除情况</p></div></div>' +
        '<ul class="list">' + (echos.map(function (m) {
          return '<li><div><strong>' + esc(m.assessedOn) + ' · ' + esc(m.timepointLabel) + ' · 暗区 ' + fmtNum(m.effusionDepthMm, 1) + ' mm · IVC ' + fmtNum(m.ivcDiameterMm, 1) + ' mm · LVEF ' + fmtNum(m.lvefPct, 0) + '%</strong>' +
            '<p class="item-body">' + esc(m.reportNoteVerbatim || '') + '</p>' +
            '<small>右心塌陷观察：' + esc(m.raRvCollapseNote || '—') + (m.labOrg ? ' · ' + esc(m.labOrg) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无心超节点记录</li>') + '</ul>' +
      '</section>'
    }

    var series = state.sel.map(function (k) {
      var d = defOf(k)
      return d ? { def: d, rows: labsFor(prof, k, state.range) } : null
    }).filter(Boolean)

    var allDates = []
    series.forEach(function (s) { s.rows.forEach(function (r) { if (r.date && allDates.indexOf(r.date) < 0) allDates.push(r.date) }) })
    if (state.showEpisodes) {
      ;(prof.treatments || []).forEach(function (t) {
        if (t.startDate && allDates.indexOf(t.startDate) < 0) allDates.push(t.startDate)
        if (t.endDate && allDates.indexOf(t.endDate) < 0) allDates.push(t.endDate)
      })
    }
    allDates.sort()
    if (!allDates.length) allDates = [data().TODAY || '2026-11-28']

    var tMin = Date.parse(allDates[0] + 'T00:00:00')
    var tMax = Date.parse(allDates[allDates.length - 1] + 'T00:00:00')
    var tSpan = Math.max(86400000, tMax - tMin)
    var W = 840, H = 336
    var padL = 46, padR = 168, padT = 74, padB = 34
    var plotW = W - padL - padR
    var plotH = H - padT - padB

    function xOf(iso) {
      var t = Date.parse(iso + 'T00:00:00')
      if (!isFinite(t)) return padL
      return padL + ((t - tMin) / tSpan) * plotW
    }

    var swimHtml = ''
    if (state.showEpisodes) {
      var trs = prof.treatments || []
      swimHtml = '<g class="swimlanes">' + trs.map(function (t, idx) {
        var x1 = xOf(t.startDate)
        var x2 = t.endDate ? xOf(t.endDate) : (padL + plotW)
        var y = 14 + (idx % 3) * 18
        var color = swimColor(t.courseKind)
        if (Math.abs(x2 - x1) < 6) {
          return '<polygon points="' + x1.toFixed(1) + ',' + (y - 5) + ' ' + (x1 + 5).toFixed(1) + ',' + y + ' ' + x1.toFixed(1) + ',' + (y + 5) + ' ' + (x1 - 5).toFixed(1) + ',' + y + '" fill="' + color + '"/>' +
            '<line x1="' + x1.toFixed(1) + '" y1="' + padT + '" x2="' + x1.toFixed(1) + '" y2="' + (H - padB) + '" stroke="' + color + '" stroke-dasharray="3,3" opacity="0.35"/>' +
            '<text x="' + (x1 + 8).toFixed(1) + '" y="' + (y + 4) + '" font-size="10.5" fill="' + color + '">' + esc(t.title) + '</text>'
        }
        return '<rect x="' + x1.toFixed(1) + '" y="' + (y - 6) + '" width="' + Math.max(10, x2 - x1).toFixed(1) + '" height="12" rx="6" fill="' + color + '" opacity="0.20" stroke="' + color + '"/>' +
          '<text x="' + (x1 + 6).toFixed(1) + '" y="' + (y + 4) + '" font-size="10.5" fill="' + color + '">' + esc(t.title) + '</text>'
      }).join('') + '</g>'
    }

    var gridHtml = [0, 0.25, 0.5, 0.75, 1].map(function (frac) {
      var y = padT + (1 - frac) * plotH
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#cfe0ee" stroke-dasharray="2,3"/>'
    }).join('')

    var endCandidates = []
    var curvesBody = series.map(function (s) {
      var def = s.def, rows = s.rows
      if (!rows.length) return ''
      var disc = isDiscrete(def)
      var vals = rows.map(function (r) { return Number(r.value) })
      var minV = disc ? 0 : Math.min.apply(null, vals)
      var maxV = disc ? 3 : Math.max.apply(null, vals)
      var span = (maxV - minV) || 1
      var pts = rows.map(function (r) {
        var norm = (Number(r.value) - minV) / span
        return { x: xOf(r.date), y: padT + (1 - norm) * plotH, row: r }
      })
      var pathEl = ''
      if (!disc && pts.length >= 2) {
        pathEl = '<path class="curve-path" data-metric="' + esc(def.key) + '" d="' + smoothPath(pts) + '" fill="none" stroke="' + esc(def.color) + '" stroke-width="2.5" pathLength="1"/>'
      }
      var dotsEl = pts.map(function (pt, idx) {
        var r = disc ? 6 : 4.5
        return '<circle class="chart-dot" cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + r + '" fill="' + esc(def.color) + '" stroke="#fff" stroke-width="1.5" data-pin-metric="' + esc(def.key) + '" data-pin-idx="' + idx + '"><title>' + esc(shortTitleOf(def) + ' ' + pt.row.date + ': ' + fmtNum(pt.row.value, def.decimals) + ' ' + def.unit) + '</title></circle>'
      }).join('')
      var lastPt = pts[pts.length - 1]
      if (lastPt) {
        endCandidates.push({
          x: W - padR + 8,
          y: Math.max(padT + 10, Math.min(H - padB - 6, lastPt.y)),
          color: def.color,
          text: shortTitleOf(def) + ' ' + fmtNum(lastPt.row.value, def.decimals) + def.unit
        })
      }
      return '<g data-series="' + esc(def.key) + '">' + pathEl + dotsEl + '</g>'
    }).join('')

    /* 右侧末端标签防重叠算法（最小间距 16px，padR=168 完整不裁切） */
    endCandidates.sort(function (a, b) { return a.y - b.y })
    for (var ei = 1; ei < endCandidates.length; ei++) {
      if (endCandidates[ei].y - endCandidates[ei - 1].y < 16) endCandidates[ei].y = endCandidates[ei - 1].y + 16
    }
    var maxEndY = H - padB - 4
    if (endCandidates.length && endCandidates[endCandidates.length - 1].y > maxEndY) {
      endCandidates[endCandidates.length - 1].y = maxEndY
      for (var ej = endCandidates.length - 2; ej >= 0; ej--) {
        if (endCandidates[ej + 1].y - endCandidates[ej].y < 16) endCandidates[ej].y = endCandidates[ej + 1].y - 16
      }
    }
    var endLabelsHtml = endCandidates.map(function (c) {
      return '<text x="' + c.x.toFixed(1) + '" y="' + c.y.toFixed(1) + '" font-size="10.5" font-weight="600" fill="' + esc(c.color) + '">' + esc(c.text) + '</text>'
    }).join('')

    /* 5 刻度 X 轴 */
    var tickFracs = [0, 0.25, 0.5, 0.75, 1]
    var axisHtml = tickFracs.map(function (f, i) {
      var ts = new Date(tMin + f * tSpan)
      var lbl = ts.getFullYear() + '.' + String(ts.getMonth() + 1).padStart(2, '0') + '.' + String(ts.getDate()).padStart(2, '0')
      var x = padL + f * plotW
      var anchor = i === 0 ? 'start' : (i === tickFracs.length - 1 ? 'end' : 'middle')
      return '<text x="' + x.toFixed(1) + '" y="' + (H - 10) + '" font-size="10.5" fill="#50677d" text-anchor="' + anchor + '">' + esc(lbl) + '</text>'
    }).join('')

    var legendHtml = '<div class="chart-legend">' + series.map(function (s) {
      var d = s.def, rs = s.rows
      if (!rs.length) return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + '</b><em>暂无记录</em></span>'
      var vs = rs.map(function (r) { return Number(r.value) })
      var last = rs[rs.length - 1]
      var lo = fmtNum(Math.min.apply(null, vs), d.decimals), hi = fmtNum(Math.max.apply(null, vs), d.decimals)
      return '<span><i style="background:' + esc(d.color) + '"></i><b>' + esc(shortTitleOf(d)) + ' ' + esc(fmtNum(last.value, d.decimals)) + ' ' + esc(d.unit) + '</b><em>全期 ' + esc(lo) + '–' + esc(hi) + '（' + rs.length + '点）</em></span>'
    }).join('') + '</div>'

    var swimLegendHtml = (state.showEpisodes && (prof.treatments || []).length)
      ? '<div class="swim-legend">' + (prof.treatments || []).map(function (t) {
          return '<span><i style="background:' + swimColor(t.courseKind) + '"></i>' + esc(t.title) + '（' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + '）</span>'
        }).join('') + '</div>' : ''

    var checks = defs.map(function (d) {
      var checked = state.sel.indexOf(d.key) >= 0
      return '<label class="chk-pill' + (checked ? ' on' : '') + '">' +
        '<input type="checkbox" data-pick-metric="' + esc(d.key) + '"' + (checked ? ' checked' : '') + '>' +
        '<span class="dot" style="background:' + esc(d.color) + '"></span>' +
        '<span>' + esc(shortTitleOf(d)) + '</span>' +
      '</label>'
    }).join('')

    var pinBox = state.pinnedPoint
      ? '<div class="pin-box"><strong>已固定点位：' + esc(state.pinnedPoint.title) + '</strong> · ' + esc(state.pinnedPoint.date) + ' · <b>' + esc(state.pinnedPoint.value) + ' ' + esc(state.pinnedPoint.unit) + '</b>（' + esc(state.pinnedPoint.org || '门诊/自录') + '）<button type="button" class="btn-mini" data-action="go-page" data-to="records">查看原件</button></div>'
      : ''

    return '<section class="card">' +
      '<div class="card-head"><div><h2>恶性心包积液多指标一图秀（穿刺引流 / 腔内灌注 / 心包开窗术泳道）</h2><p>5 刻度时间轴 + 顶部 3 泳道治疗条；曲线按各自全期 min/max 独立归一化（不可直接横向比绝对高度），右侧末端标签防重叠</p></div>' +
      '<div class="toolbar">' +
        '<select id="chart-range" aria-label="时间窗">' +
          '<option value="all"' + (state.range === 'all' ? ' selected' : '') + '>全部时间</option>' +
          '<option value="1y"' + (state.range === '1y' ? ' selected' : '') + '>近 1 年</option>' +
          '<option value="6m"' + (state.range === '6m' ? ' selected' : '') + '>近 6 个月</option>' +
          '<option value="3m"' + (state.range === '3m' ? ' selected' : '') + '>近 3 个月</option>' +
        '</select>' +
        '<label class="chk-pill' + (state.showEpisodes ? ' on' : '') + '"><input type="checkbox" id="toggle-episodes"' + (state.showEpisodes ? ' checked' : '') + '><span>显示穿刺/灌注/开窗泳道</span></label>' +
      '</div></div>' +
      '<div class="metric-picker">' + checks + '</div>' +
      legendHtml +
      '<div class="chart-wrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="恶性心包积液与心包填塞多指标一图秀">' +
        swimHtml + gridHtml + curvesBody + endLabelsHtml + axisHtml +
      '</svg></div>' +
      '<p class="chart-note">↑ 每条曲线按该指标全期范围独立归一化（0–100%），不同量纲指标不可直接比高度；右侧末端标签已防重叠排布（padR=168）</p>' +
      pinBox +
      swimLegendHtml +
    '</section>'
  }

  /* ===== v0.2.0：四大救治路径 / 应急医院 TOP 1-3 / GBS 级统一评分 / 急诊接手卡 ===== */
  function emergencyHospitalGroups() {
    return data().EMERGENCY_HOSPITAL_GROUPS || [
      { key: 'cardio_tap', label: '心内科/超声介入心包穿刺组' },
      { key: 'thoracic_window', label: '胸外科/心外科心包开窗组' },
      { key: 'er_ccu', label: '急诊/CCU 血流动力学抢救组' },
      { key: 'onco_instill', label: '肿瘤科心包腔内灌注组' }
    ]
  }

  function groupLabelOf(key) {
    var gs = emergencyHospitalGroups()
    for (var i = 0; i < gs.length; i++) if (gs[i].key === key) return gs[i].label
    return key || '未分组'
  }

  function tamponadePathways() {
    return data().TAMPONADE_PATHWAYS || []
  }

  function ensureEmergencyHospitals(prof) {
    if (!Array.isArray(prof.emergencyHospitals)) prof.emergencyHospitals = []
    return prof.emergencyHospitals
  }

  function sortedGroupHospitals(prof, groupKey) {
    return ensureEmergencyHospitals(prof).filter(function (h) {
      return !groupKey || groupKey === 'all' || h.group === groupKey
    }).slice().sort(function (a, b) {
      if (a.group !== b.group && (!groupKey || groupKey === 'all')) return String(a.group).localeCompare(String(b.group))
      return Number(a.rank || 99) - Number(b.rank || 99)
    })
  }

  function normalizeGroupRanks(prof, groupKey) {
    var list = ensureEmergencyHospitals(prof)
    var inGroup = list.filter(function (h) { return h.group === groupKey })
      .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
    inGroup.forEach(function (h, idx) { h.rank = idx + 1 })
  }

  function erBannerHtml() {
    return '<div class="redflag-banner" role="region" aria-label="心包填塞急诊红旗提示">' +
      '<strong>🚨 低血压（SBP &lt;90 mmHg）、颈静脉怒张、心音遥远、奇脉或突发端坐呼吸请立即拨打 120；引流管严禁自行拔管或超速放液；未减压前提醒急诊医生慎用正压通气与镇静插管</strong>' +
      '</div>'
  }

  function renderPathwayCards(prof) {
    var pathways = tamponadePathways()
    var cardsHtml = pathways.map(function (pw) {
      var hs = sortedGroupHospitals(prof, pw.linkedGroup).slice(0, 3)
      var hospHtml = hs.length
        ? '<ul class="pw-hosp-list">' + hs.map(function (h) {
            return '<li>' +
              (Number(h.rank) === 1 ? '<span class="tag ok">🏠❤️ 首选送医</span> ' : '<span class="tag">TOP ' + esc(h.rank) + '</span> ') +
              '<strong>' + esc(h.name) + '</strong> · <small>' + esc(h.dept || '') + (h.doctor ? ' · ' + esc(h.doctor) : '') + (h.phone ? ' · ' + esc(h.phone) : '') + '</small>' +
              (h.capabilityVerified ? ' <span class="tag ok">✓ 能力已核</span>' : ' <span class="tag warn">⚠️ 未核能力</span>') +
            '</li>'
          }).join('') + '</ul>'
        : '<p class="muted">该救治分组暂未登记应急医院，可点击右上按钮前往配置 TOP 1-3。</p>'
      var open = state.openPathway === pw.key
      return '<article class="pathway-card' + (open ? ' open' : '') + '" data-pathway="' + esc(pw.key) + '">' +
        '<div class="pw-head"><div><span class="pill-tag">' + esc(pw.badge || '救治路径') + '</span><h3>' + esc(pw.title) + '</h3><p>' + esc(pw.subtitle) + '</p></div>' +
        '<button type="button" class="btn-ghost" data-action="jump-hospitals" data-group="' + esc(pw.linkedGroup) + '">管理关联医院（' + esc(groupLabelOf(pw.linkedGroup)) + '） →</button></div>' +
        '<div class="pw-cols">' +
          '<div><strong>患者与家属提醒</strong><ul class="pw-list">' + (pw.reminders || []).map(function (r) { return '<li>' + esc(r) + '</li>' }).join('') + '</ul></div>' +
          '<div><strong>问医生话术</strong><ul class="pw-list">' + (pw.doctorQuestions || []).map(function (q) { return '<li>' + esc(q) + '</li>' }).join('') + '</ul></div>' +
        '</div>' +
        '<div class="pw-hosp-box"><strong>关联应急医院与医生（' + esc(groupLabelOf(pw.linkedGroup)) + ' · TOP 1-3）</strong>' + hospHtml + '</div>' +
      '</article>'
    }).join('')

    var dimRows = [
      { key: 'indication', label: '适用指征与急症边界' },
      { key: 'safetyRule', label: '禁忌与红线核对' },
      { key: 'labThreshold', label: '关键体征与报警阈值' },
      { key: 'renalRule', label: '凝血/肾功与术前核对' },
      { key: 'durationWindow', label: '时间窗与拔管/复查节奏' },
      { key: 'monitoringKey', label: '核心监测指标' }
    ]

    var tableHtml = '<div class="table-wrap"><table class="data-table"><thead><tr><th>对比维度</th>' +
      pathways.map(function (pw) { return '<th>' + esc(pw.title) + '</th>' }).join('') +
      '</tr></thead><tbody>' +
      dimRows.map(function (d) {
        return '<tr><td><strong>' + esc(d.label) + '</strong></td>' +
          pathways.map(function (pw) { return '<td>' + esc((pw.dims && pw.dims[d.key]) || '—') + '</td>' }).join('') +
        '</tr>'
      }).join('') +
      '</tbody></table></div>'

    return erBannerHtml() + '<section class="card">' +
      '<div class="card-head"><div><h2>四大恶性心包填塞救治路径管理与 6 维对比（联动应急医院）</h2><p>覆盖超声引导心包穿刺引流、外科心包开窗、容量稳压 + 禁正压通气桥接与心包腔内硬化/灌注防复发四条路径；仅作结构化对照，不诊断、不推荐药物剂量，治疗选择归主管医生</p></div></div>' +
      '<div class="pathway-grid">' + cardsHtml + '</div>' +
      '<h3 class="sub-h3">四大救治路径 6 维临床关键边界对比表</h3>' +
      tableHtml +
    '</section>'
  }

  function latestLabNum(prof, key) {
    var rows = labsFor(prof, key, 'all')
    if (!rows.length) return ''
    var v = Number(rows[rows.length - 1].value)
    return isFinite(v) ? v : ''
  }

  var SCORE_NUM_KEYS = ['sbp', 'pulsePressure', 'hr', 'respRate', 'paradoxus', 'effusionMm', 'ivcMm', 'drainLimitMl', 'first24hMl', 'dailyDrainageMl', 'lowDays']
  var SCORE_FLAG_KEYS = ['jvd', 'muffled', 'raCollapse', 'rvCollapse', 'ivcFixed', 'swinging', 'malignant', 'pdsSigns']

  function defaultScoreInputs(prof) {
    var today = data().TODAY || '2026-11-28'
    var saved = prof && prof.scoreInputs && typeof prof.scoreInputs === 'object' ? prof.scoreInputs : null
    var out = { date: (saved && saved.date) || today }
    if (saved) {
      SCORE_NUM_KEYS.forEach(function (k) { out[k] = saved[k] != null && saved[k] !== '' ? saved[k] : '' })
      SCORE_FLAG_KEYS.forEach(function (k) { out[k] = saved[k] != null ? String(saved[k]) : '' })
      return out
    }
    SCORE_NUM_KEYS.forEach(function (k) { out[k] = '' })
    SCORE_FLAG_KEYS.forEach(function (k) { out[k] = '' })
    out.sbp = latestLabNum(prof, 'SBP_MMHG')
    out.pulsePressure = latestLabNum(prof, 'PULSE_PRESSURE_MMHG')
    out.hr = latestLabNum(prof, 'RESTING_HR')
    out.respRate = latestLabNum(prof, 'RESP_RATE')
    out.effusionMm = latestLabNum(prof, 'EFFUSION_DEPTH_MM')
    out.dailyDrainageMl = latestLabNum(prof, 'DAILY_DRAINAGE_ML')
    return out
  }

  function activeScoreInputs(prof) {
    if (!state.scoreDraft) {
      state.scoreDraft = defaultScoreInputs(prof)
      state.scoreSynced = true
    }
    return state.scoreDraft
  }

  function numOrNull(v) {
    if (v === '' || v == null) return null
    var n = Number(v)
    return isFinite(n) ? n : null
  }

  function flagOrNull(v) {
    return v === '1' || v === 1 ? 1 : (v === '0' || v === 0 ? 0 : null)
  }

  function sumKnown(items) {
    var known = items.filter(function (x) { return x.pts != null })
    return {
      sum: known.reduce(function (acc, x) { return acc + x.pts }, 0),
      missing: items.length - known.length
    }
  }

  function yesNo(f, yes, no) { return f == null ? '待补' : (f === 1 ? yes : no) }

  function computeUnifiedScores(inp) {
    var sbp = numOrNull(inp.sbp), pp = numOrNull(inp.pulsePressure), hr = numOrNull(inp.hr)
    var rr = numOrNull(inp.respRate), pdx = numOrNull(inp.paradoxus)
    var eff = numOrNull(inp.effusionMm), ivc = numOrNull(inp.ivcMm)
    var lim = numOrNull(inp.drainLimitMl), f24 = numOrNull(inp.first24hMl)
    var daily = numOrNull(inp.dailyDrainageMl), lowDays = numOrNull(inp.lowDays)
    var jvd = flagOrNull(inp.jvd), muf = flagOrNull(inp.muffled)
    var ra = flagOrNull(inp.raCollapse), rv = flagOrNull(inp.rvCollapse)
    var ivcFixed = flagOrNull(inp.ivcFixed), swing = flagOrNull(inp.swinging)
    var mal = flagOrNull(inp.malignant), pds = flagOrNull(inp.pdsSigns)

    /* A. Beck 三联征与奇脉（每项命中 +1，共 5 项） */
    var beckItems = [
      { label: 'Beck①低血压：SBP <90 mmHg', val: sbp == null ? '待补' : (sbp + ' mmHg'), pts: sbp == null ? null : (sbp < 90 ? 1 : 0), red: true },
      { label: 'Beck②颈静脉怒张', val: yesNo(jvd, '有', '无'), pts: jvd, red: false },
      { label: 'Beck③心音低钝遥远', val: yesNo(muf, '有', '无'), pts: muf, red: false },
      { label: '奇脉 >10 mmHg（吸气收缩压下降）', val: pdx == null ? '待补' : (pdx + ' mmHg'), pts: pdx == null ? null : (pdx > 10 ? 1 : 0), red: true },
      { label: '脉压差 <25 mmHg（脉压变窄）', val: pp == null ? '待补' : (pp + ' mmHg'), pts: pp == null ? null : (pp < 25 ? 1 : 0), red: false }
    ]
    var bk = sumKnown(beckItems)
    var triadFull = beckItems[0].pts === 1 && beckItems[1].pts === 1 && beckItems[2].pts === 1
    var beckRed = beckItems.some(function (x) { return x.red && x.pts === 1 }) || triadFull
    var beckBand = bk.missing === beckItems.length ? '待补'
      : (triadFull ? 'Beck 三联征齐备：立即拨打 120'
        : (beckRed ? '低血压或奇脉命中：急诊红旗，请立即就医'
          : (bk.missing ? bk.sum + ' 项命中 · ' + bk.missing + ' 项待补' : bk.sum + ' 项命中（未触发急诊红旗）')))

    /* B. 超声填塞积分（条目权重参考 ESC 2014 心包疾病工作组分诊积分，≥6 提示急诊减压评估） */
    var effPts = eff == null ? null : (eff > 20 ? 3 : (eff >= 10 ? 1 : 0))
    var ivcPts = (ivc == null || ivcFixed == null) ? null : ((ivc > 21 && ivcFixed === 1) ? 1.5 : 0)
    var echoItems = [
      { label: '舒张期暗区深度（>20 mm +3；10–20 mm +1）', val: eff == null ? '待补' : (eff + ' mm'), pts: effPts, max: 3 },
      { label: '右心房塌陷 +1', val: yesNo(ra, '有', '无'), pts: ra == null ? null : (ra ? 1 : 0), max: 1 },
      { label: '右心室舒张期塌陷 +1.5', val: yesNo(rv, '有', '无'), pts: rv == null ? null : (rv ? 1.5 : 0), max: 1.5 },
      { label: 'IVC >21 mm 且吸气塌陷 <50% +1.5', val: (ivc == null ? '待补' : ivc + ' mm') + ' · ' + yesNo(ivcFixed, '塌陷<50%', '塌陷≥50%'), pts: ivcPts, max: 1.5 },
      { label: '心脏摆动征 +1', val: yesNo(swing, '有', '无'), pts: swing == null ? null : (swing ? 1 : 0), max: 1 },
      { label: '病因为恶性肿瘤 +2', val: yesNo(mal, '是', '否'), pts: mal == null ? null : (mal ? 2 : 0), max: 2 },
      { label: '奇脉 >10 mmHg +2', val: pdx == null ? '待补' : (pdx + ' mmHg'), pts: pdx == null ? null : (pdx > 10 ? 2 : 0), max: 2 },
      { label: '呼吸急促（RR ≥24 次/分）+1', val: rr == null ? '待补' : (rr + ' 次/分'), pts: rr == null ? null : (rr >= 24 ? 1 : 0), max: 1 }
    ]
    var ec = sumKnown(echoItems)
    var echoBand = ec.missing === echoItems.length ? '待补'
      : (ec.sum >= 6 ? '≥6：提示需急诊心包减压评估（由心内科判断）'
        : (ec.missing ? ec.sum + ' 分 · ' + ec.missing + ' 项待补（不足 6 不代表安全）' : ec.sum + ' 分（<6，按医嘱随访复查心超）'))

    /* C. 引流控速防 PDS 与拔管窗 */
    var overLimit = (lim == null || f24 == null) ? null : (f24 > lim ? 1 : 0)
    var drainItems = [
      { label: '首 24h 放液未超医嘱限速', val: (f24 == null ? '待补' : f24 + ' mL') + ' / 限 ' + (lim == null ? '待补' : lim + ' mL'), ptsText: overLimit == null ? '待补' : (overLimit ? '⚠️ 超出限速：立即告知医护（PDS 风险）' : '未超限速'), miss: overLimit == null, red: overLimit === 1 },
      { label: 'PDS 征象（放液后突发气促/粉红泡沫痰/血压骤降）', val: yesNo(pds, '有', '无'), ptsText: pds == null ? '待补' : (pds ? '⚠️ 急诊红旗：立即呼叫医护或 120' : '未见'), miss: pds == null, red: pds === 1 },
      { label: '拔管窗①：24h 引流量 <25 mL', val: daily == null ? '待补' : (daily + ' mL/24h'), ptsText: daily == null ? '待补' : (daily < 25 ? '达标' : '未达标'), miss: daily == null, ok: daily != null && daily < 25 },
      { label: '拔管窗②：连续低于 25 mL ≥2 天', val: lowDays == null ? '待补' : (lowDays + ' 天'), ptsText: lowDays == null ? '待补' : (lowDays >= 2 ? '达标' : '未达标'), miss: lowDays == null, ok: lowDays != null && lowDays >= 2 },
      { label: '拔管窗③：心超暗区 <10 mm', val: eff == null ? '待补' : (eff + ' mm'), ptsText: eff == null ? '待补' : (eff < 10 ? '达标' : '未达标'), miss: eff == null, ok: eff != null && eff < 10 }
    ]
    var drainRed = drainItems.some(function (x) { return x.red })
    var winItems = drainItems.slice(2)
    var winOk = winItems.filter(function (x) { return x.ok }).length
    var winMiss = winItems.filter(function (x) { return x.miss }).length
    var drainBand = drainRed ? '⚠️ 限速/PDS 红旗命中'
      : (winMiss === 3 && overLimit == null && pds == null ? '待补'
        : (winOk === 3 && pds === 0 ? '拔管窗 3/3 达标：请返院由医生评估（严禁自行拔管）'
          : '拔管窗 ' + winOk + '/3 达标' + (winMiss ? ' · ' + winMiss + ' 项待补' : '')))

    return {
      beck: { sum: bk.sum, missing: bk.missing, band: beckBand, red: beckRed, items: beckItems },
      echo: { sum: ec.sum, missing: ec.missing, band: echoBand, urgent: ec.sum >= 6, items: echoItems },
      drain: { band: drainBand, red: drainRed, winOk: winOk, items: drainItems }
    }
  }

  function parseVoiceScoreText(txt, base) {
    var out = Object.assign({}, base)
    var s = String(txt || '')
    function pickNum(re) {
      var m = s.match(re)
      return m && isFinite(Number(m[1])) ? Number(m[1]) : null
    }
    var bp = s.match(/(?:血压|BP)\s*[:：]?\s*(\d{2,3})\s*\/\s*(\d{2,3})/i)
    if (bp) { out.sbp = Number(bp[1]); out.pulsePressure = Number(bp[1]) - Number(bp[2]) }
    var map = [
      ['sbp', /(?:收缩压|SBP)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['pulsePressure', /脉压差?\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['hr', /(?:心率|HR)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['respRate', /(?:呼吸(?:频率)?|RR)\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['paradoxus', /奇脉\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['effusionMm', /(?:暗区(?:深度)?|积液深度)\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['ivcMm', /(?:IVC|下腔静脉)\s*(?:宽度|内径)?\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['drainLimitMl', /(?:限速|医嘱上限|上限)\s*[:：]?\s*(\d+(?:\.\d+)?)/],
      ['first24hMl', /首\s*(?:24\s*(?:小时|h)|日)\s*(?:放液|引流)?(?:量)?\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['dailyDrainageMl', /(?:今日|当日|近\s*24\s*(?:小时|h))\s*引流(?:量)?\s*[:：]?\s*(\d+(?:\.\d+)?)/i],
      ['lowDays', /连续\s*(\d+)\s*天/]
    ]
    map.forEach(function (pair) {
      var n = pickNum(pair[1])
      if (n != null) out[pair[0]] = n
    })
    function flag(key, yesRe, noRe) {
      if (noRe.test(s)) out[key] = '0'
      else if (yesRe.test(s)) out[key] = '1'
    }
    flag('jvd', /颈静脉(?:怒张|充盈)/, /无颈静脉(?:怒张|充盈)|颈静脉(?:不怒张|无怒张|正常)/)
    flag('muffled', /心音(?:低钝|遥远|减弱)/, /心音(?:清晰|正常)/)
    flag('raCollapse', /右(?:心)?房(?:舒张期)?塌陷/, /无右(?:心)?房塌陷/)
    flag('rvCollapse', /右(?:心)?室(?:舒张期)?塌陷/, /无右(?:心)?室塌陷/)
    flag('ivcFixed', /(?:吸气)?塌陷(?:率)?\s*(?:<|小于|不足)\s*50%/, /(?:吸气)?塌陷(?:率)?\s*(?:>|≥|大于)\s*50%/)
    flag('swinging', /摆动征/, /无摆动征/)
    flag('malignant', /恶性|癌|肿瘤/, /非恶性/)
    flag('pdsSigns', /粉红(?:色)?泡沫痰|PDS\s*征象|放液后(?:突发)?气促/i, /无\s*(?:PDS|心包减压综合征)|未见\s*PDS/i)
    return out
  }

  function renderScoreLiveArea(inp) {
    var res = computeUnifiedScores(inp)
    function rowHtml(label, val, ptsText, isMissing, wide) {
      return '<div class="score-var' + (isMissing ? ' missing' : '') + (wide ? ' wide' : '') + '">' +
        '<span>' + esc(label) + '</span>' +
        '<b>' + esc(val) + '</b>' +
        '<em>' + esc(ptsText) + '</em>' +
      '</div>'
    }
    function ptsRows(items) {
      return items.map(function (it) {
        var miss = it.pts == null
        return rowHtml(it.label, it.val, miss ? '待补' : (it.pts ? '命中 +' + it.pts : '未命中 0'), miss)
      }).join('')
    }
    var drainRows = res.drain.items.map(function (it) { return rowHtml(it.label, it.val, it.ptsText, it.miss, true) }).join('')

    function present(v, unit) { return v !== '' && v != null ? v + unit : '待补' }
    function fl(v, yes, no) { return v === '' || v == null ? '待补' : (String(v) === '1' ? yes : no) }
    var sharedRows = [
      ['SBP / 脉压差', present(inp.sbp, ' mmHg') + ' / ' + present(inp.pulsePressure, ' mmHg'), 'Beck①低血压（<90）· 脉压变窄（<25）', res.beck.items[0].pts == null || res.beck.items[4].pts == null ? '待补项存在，不伪算' : ((res.beck.items[0].pts ? 'SBP<90 ' : 'SBP≥90 ') + '· ' + (res.beck.items[4].pts ? '脉压<25' : '脉压≥25'))],
      ['奇脉', present(inp.paradoxus, ' mmHg'), 'Beck 奇脉（>10）+ 超声填塞积分（+2）', res.beck.items[3].pts == null ? '待补' : (res.beck.items[3].pts ? '>10：急诊红旗，两套评分同步计分' : '≤10')],
      ['心率 / 呼吸频率', present(inp.hr, ' bpm') + ' / ' + present(inp.respRate, ' 次/分'), '超声填塞积分呼吸急促（≥24 +1）', res.echo.items[7].pts == null ? '待补' : (res.echo.items[7].pts ? 'RR≥24：呼吸急促' : 'RR<24')],
      ['颈静脉 / 心音', fl(inp.jvd, '怒张', '无怒张') + ' · ' + fl(inp.muffled, '低钝遥远', '清晰'), 'Beck②③', res.beck.band],
      ['心超暗区深度', present(inp.effusionMm, ' mm'), '超声填塞积分（>20 +3）+ 拔管窗③（<10）', res.echo.items[0].pts == null ? '待补' : ('积分 +' + res.echo.items[0].pts + ' · ' + (Number(inp.effusionMm) < 10 ? '拔管窗③达标' : '拔管窗③未达标'))],
      ['心腔塌陷 / IVC / 摆动征', fl(inp.raCollapse, 'RA塌陷+', 'RA塌陷-') + ' · ' + fl(inp.rvCollapse, 'RV塌陷+', 'RV塌陷-') + ' · IVC ' + present(inp.ivcMm, ' mm') + ' · ' + fl(inp.swinging, '摆动+', '摆动-'), '超声填塞积分', res.echo.band],
      ['首 24h 放液 / 医嘱限速', present(inp.first24hMl, ' mL') + ' / ' + present(inp.drainLimitMl, ' mL'), '引流控速防 PDS', res.drain.items[0].ptsText],
      ['近 24h 引流 / 连续低量天数', present(inp.dailyDrainageMl, ' mL') + ' / ' + present(inp.lowDays, ' 天'), '拔管窗①②（<25 mL ≥2 天）', res.drain.band]
    ]

    return '<div class="score-card-grid">' +
      '<div class="score-card">' +
        '<div class="sc-head"><h4>Beck 三联征与奇脉红旗</h4><span class="tag ' + (res.beck.red ? 'warn' : 'ok') + '">' + esc(res.beck.sum) + ' / 5 · ' + esc(res.beck.band) + '</span></div>' +
        '<p class="sc-sub">' + (res.beck.missing ? ('尚有 ' + res.beck.missing + ' 项待补（绝不按 0 项伪算）') : '5 项齐备；低血压或奇脉任一命中即属急诊红旗') + '</p>' +
        '<div class="score-vars">' + ptsRows(res.beck.items) + '</div>' +
      '</div>' +
      '<div class="score-card">' +
        '<div class="sc-head"><h4>超声填塞积分（ESC 2014 分诊积分条目）</h4><span class="tag ' + (res.echo.urgent ? 'warn' : '') + '">' + esc(res.echo.sum) + ' 分 · ' + esc(res.echo.band) + '</span></div>' +
        '<p class="sc-sub">条目权重参考 ESC 心包疾病工作组 2014 分诊积分（超声 + 病因 + 临床项），≥6 提示需急诊减压评估；仅算术对照，是否穿刺由心内科决定</p>' +
        '<div class="score-vars">' + ptsRows(res.echo.items) + '</div>' +
      '</div>' +
      '<div class="score-card">' +
        '<div class="sc-head"><h4>引流控速防 PDS 与拔管窗</h4><span class="tag ' + (res.drain.red ? 'warn' : (res.drain.winOk === 3 ? 'ok' : '')) + '">' + esc(res.drain.band) + '</span></div>' +
        '<p class="sc-sub">首 24h 放液对照医嘱限速防心包减压综合征（PDS）；拔管窗 3 项仅供复诊核对，拔管由医生评估，严禁自行拔管</p>' +
        '<div class="score-vars">' + drainRows + '</div>' +
      '</div>' +
    '</div>' +
    '<h3 class="sub-h3">三套评分共享变量实时对照表</h3>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>共享变量</th><th>当前录入值</th><th>关联评分与规则</th><th>实时核对提示</th></tr></thead><tbody>' +
      sharedRows.map(function (r) {
        return '<tr><td><strong>' + esc(r[0]) + '</strong></td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td>' + esc(r[3]) + '</td></tr>'
      }).join('') +
    '</tbody></table></div>'
  }

  function flagOptions(name, cur, yesText, noText) {
    return '<select name="' + name + '">' +
      '<option value=""' + (cur === '' || cur == null ? ' selected' : '') + '>待补 · 未核实</option>' +
      '<option value="0"' + (cur === '0' ? ' selected' : '') + '>0 · ' + (noText || '无') + '</option>' +
      '<option value="1"' + (cur === '1' ? ' selected' : '') + '>1 · ' + yesText + '</option>' +
    '</select>'
  }

  var VOICE_SCORE_DEMO = '急诊口述：血压 86/66，心率 124，呼吸 28，奇脉 18，颈静脉怒张，心音低钝遥远；床旁心超暗区 24 mm，右房塌陷，右室塌陷，IVC 23 mm 吸气塌陷<50%，可见摆动征，肺腺癌恶性积液；医嘱限速 650，首24小时放液 400，今日引流 400，无PDS。'

  function renderUnifiedScores(prof) {
    var inp = activeScoreInputs(prof)
    var badgeHtml = state.scoreSynced
      ? '<span class="tag ok" id="score-live-badge">✓ 已同步本机档案/SQLite</span>'
      : '<span class="tag warn" id="score-live-badge">⚡ 实时试算中（未保存）</span>'

    var modeHtml = '<div class="score-mode-bar">' +
      '<div class="toolbar">' +
        '<button type="button" class="' + (state.scoreMode === 'manual' ? 'btn-primary' : 'btn-ghost') + '" data-action="score-mode" data-mode="manual">⌨️ 手工快速输入（实时算分）</button>' +
        '<button type="button" class="' + (state.scoreMode === 'voice' ? 'btn-primary' : 'btn-ghost') + '" data-action="score-mode" data-mode="voice">🎙️ 语音/一句话急诊后录入</button>' +
      '</div>' +
      badgeHtml +
    '</div>'

    function num(name, label, step) {
      return '<label class="fld"><span>' + label + '</span><input type="number" step="' + step + '" name="' + name + '" value="' + esc(inp[name]) + '" placeholder="待补"></label>'
    }
    function flg(name, label, yesText, noText) {
      return '<label class="fld"><span>' + label + '</span>' + flagOptions(name, inp[name], yesText, noText) + '</label>'
    }
    var inputPanel = ''
    if (state.scoreMode === 'voice') {
      inputPanel = '<div class="voice-box">' +
        '<label class="fld"><span>粘贴或口述急诊/心超摘要（支持识别血压、心率、呼吸、奇脉、颈静脉、心音、暗区深度、心腔塌陷、IVC、摆动征、医嘱限速、首 24 小时放液、今日引流、连续低量天数与 PDS 征象）</span>' +
        '<textarea id="voice-score-input" rows="4" placeholder="' + esc(VOICE_SCORE_DEMO) + '">' + esc(state.voiceDraftText) + '</textarea></label>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn-primary" data-action="parse-save-voice-score">保存并评分</button>' +
          '<button type="button" class="btn-ghost" data-action="fill-voice-score-demo">填入急诊口述示例</button>' +
        '</div>' +
      '</div>'
    } else {
      inputPanel = '<form id="unified-score-form" class="score-form">' +
        '<div class="score-input-grid">' +
          '<label class="fld"><span>评估日期</span><input type="date" name="date" value="' + esc(inp.date) + '"></label>' +
          num('sbp', '收缩压 SBP (mmHg)', '1') +
          num('pulsePressure', '脉压差 (mmHg)', '1') +
          num('hr', '静息心率 (bpm)', '1') +
          num('respRate', '呼吸频率 (次/分)', '1') +
          num('paradoxus', '奇脉 吸气收缩压下降 (mmHg)', '1') +
          flg('jvd', '颈静脉怒张', '有') +
          flg('muffled', '心音低钝遥远', '有') +
          num('effusionMm', '心超舒张期暗区深度 (mm)', '0.5') +
          flg('raCollapse', '右心房塌陷', '有') +
          flg('rvCollapse', '右心室舒张期塌陷', '有') +
          num('ivcMm', 'IVC 内径 (mm)', '0.5') +
          flg('ivcFixed', 'IVC 吸气塌陷 <50%', '是（<50%）', '否（≥50%）') +
          flg('swinging', '心脏摆动征', '有') +
          flg('malignant', '病因为恶性肿瘤', '是', '否') +
          num('drainLimitMl', '医嘱首 24h 放液上限 (mL)', '10') +
          num('first24hMl', '实际首 24h 放液量 (mL)', '10') +
          num('dailyDrainageMl', '近 24h 引流量 (mL)', '1') +
          num('lowDays', '连续 <25 mL 天数 (天)', '1') +
          flg('pdsSigns', 'PDS 征象（气促/粉红泡沫痰/血压骤降）', '有（急诊红旗）') +
        '</div>' +
        '<div class="toolbar">' +
          '<button type="button" class="btn-primary" data-action="save-unified-score">保存并评分</button>' +
          '<button type="button" class="btn-ghost" data-action="reset-unified-score">恢复档案已存值</button>' +
        '</div>' +
      '</form>'
    }

    return erBannerHtml() + '<section class="card">' +
      '<div class="card-head"><div><h2>GBS 级统一多维评分与实时试算（Beck 三联征与奇脉 / Halpern·ESC 超声填塞积分 / 引流控速防 PDS 与拔管窗）</h2><p>一次录入共享变量，实时对照三套评分；缺项严格显示「待补」，绝不伪造 0 分；仅供急诊交接与复诊核对，不诊断、不替代医生决定是否穿刺或拔管</p></div></div>' +
      modeHtml +
      inputPanel +
      '<div id="score-live-area">' + renderScoreLiveArea(inp) + '</div>' +
    '</section>'
  }

  function renderEmergencyHospitals(prof) {
    var groups = emergencyHospitalGroups()
    var filter = state.hospGroupFilter || 'all'
    var list = sortedGroupHospitals(prof, filter)
    var pillsHtml = '<div class="hosp-filter-bar">' +
      '<button type="button" class="chk-pill' + (filter === 'all' ? ' on' : '') + '" data-action="filter-hosp-group" data-group="all">全部救治分组（' + ensureEmergencyHospitals(prof).length + '）</button>' +
      groups.map(function (g) {
        var cnt = ensureEmergencyHospitals(prof).filter(function (h) { return h.group === g.key }).length
        return '<button type="button" class="chk-pill' + (filter === g.key ? ' on' : '') + '" data-action="filter-hosp-group" data-group="' + esc(g.key) + '">' + esc(g.label) + '（' + cnt + '）</button>'
      }).join('') +
    '</div>'

    var cardsHtml = list.map(function (h) {
      var isTop1 = Number(h.rank) === 1
      var verified = Boolean(h.capabilityVerified)
      return '<div class="hosp-card' + (isTop1 ? ' primary' : '') + '" draggable="true" data-drag-hosp="' + esc(h.id) + '">' +
        '<div class="hosp-top">' +
          '<div class="hosp-title-wrap">' +
            '<span class="tag ' + (isTop1 ? 'ok' : '') + '">' + (isTop1 ? '🏠❤️ 首选送医 · TOP 1' : 'TOP ' + esc(h.rank || '—')) + '</span>' +
            '<span class="pill-tag">' + esc(groupLabelOf(h.group)) + '</span>' +
            '<h4>' + esc(h.name) + '</h4>' +
          '</div>' +
          '<div class="hosp-actions">' +
            '<button type="button" class="btn-mini" data-action="move-hosp-up" data-hosp-id="' + esc(h.id) + '" title="上移">↑</button>' +
            '<button type="button" class="btn-mini" data-action="move-hosp-down" data-hosp-id="' + esc(h.id) + '" title="下移">↓</button>' +
            '<button type="button" class="btn-mini" data-action="set-hosp-primary" data-hosp-id="' + esc(h.id) + '">❤️ 设为首选</button>' +
            '<button type="button" class="btn-mini" data-action="edit-emerg-hospital" data-hosp-id="' + esc(h.id) + '">编辑</button>' +
            '<button type="button" class="btn-mini" data-action="del-emerg-hospital" data-hosp-id="' + esc(h.id) + '">删除</button>' +
          '</div>' +
        '</div>' +
        '<div class="hosp-meta">' +
          '<span>科室：<b>' + esc(h.dept || '—') + '</b></span>' +
          '<span>对接医生/团队：<b>' + esc(h.doctor || '—') + '</b></span>' +
          '<span>联系电话：<b>' + esc(h.phone || '—') + '</b></span>' +
          '<span>距家距离：<b>' + (h.distanceKm != null && h.distanceKm !== '' ? esc(h.distanceKm) + ' km' : '—') + '</b></span>' +
        '</div>' +
        (h.note ? '<p class="hosp-note">' + esc(h.note) + '</p>' : '') +
        '<div class="hosp-gate">' +
          '<label class="chk-pill' + (verified ? ' on' : '') + '">' +
            '<input type="checkbox" data-action="toggle-hosp-verify" data-hosp-id="' + esc(h.id) + '"' + (verified ? ' checked' : '') + '>' +
            '<span>🔒 防送错医院救治能力强制打勾门禁（已电话核实该院具备本组 24h 床旁心超/心包穿刺、心包开窗或腔内灌注能力）</span>' +
          '</label>' +
          (verified ? '<span class="tag ok">✓ 能力已核实</span>' : '<span class="tag warn">⚠️ 未打勾前不可设为首选送医</span>') +
        '</div>' +
      '</div>'
    }).join('')

    var hs = prof.hospitals || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>应急医院和医生（按救治路径分组 · TOP 1-3 排序）</h2><p>按四大救治组筛选，拖拽卡片或点 ↑/↓ 调整同组 TOP 1-3；设有「🔒 防送错医院救治能力强制打勾门禁」，未核实救治能力不可设为「🏠❤️ 首选送医」；数据保存在本机 SQLite</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-emerg-hospital">＋ 新增应急医院</button></div>' +
      pillsHtml +
      '<div class="hosp-list">' + (cardsHtml || '<p class="muted">当前分组暂无应急医院，点击右上角新增。</p>') + '</div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><div><h2>就诊医院与急诊/专科联络备忘</h2><p>记录主诊肿瘤科、心内科心包穿刺团队、胸外科开窗门诊及 24 小时急诊联系方式</p></div>' +
      '<button type="button" class="btn-ghost" data-action="add-hospital">＋ 登记就诊医院</button></div>' +
      '<ul class="list">' + (hs.map(function (h) {
        return '<li><div><strong>' + esc(h.name) + '</strong><small>' + esc(h.dept || '') + (h.contact ? ' · ' + esc(h.contact) : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无医院记录</li>') + '</ul>' +
    '</section>'
  }

  function openErCardModal(prof) {
    var dg = prof.tamponadeRecord || {}
    var meds = filterPublicRecords(prof.meds)
    function last(key) { return labsFor(prof, key, 'all').pop() }
    var eff = last('EFFUSION_DEPTH_MM'), drn = last('DAILY_DRAINAGE_ML'), sbp = last('SBP_MMHG'), pp = last('PULSE_PRESSURE_MMHG')
    var hr = last('RESTING_HR'), spo2 = last('SPO2_PCT'), rr = last('RESP_RATE')
    function v(row, dec) { return row ? fmtNum(row.value, dec) : '待补' }
    var primaries = ensureEmergencyHospitals(prof).filter(function (h) { return Number(h.rank) === 1 })
    var medText = meds.map(function (m) { return m.name + '（' + (m.schedule || '') + '）' }).join('；')
    var er1 = primaries.filter(function (h) { return h.group === 'cardio_tap' })[0] || primaries.filter(function (h) { return h.group === 'er_ccu' })[0] || primaries[0]

    var plainSummary = [
      '【急诊 30 秒交接摘要 · 小心包宝 TampoPal】',
      '患者：' + prof.name + (prof.ageYears != null ? '（' + prof.ageYears + '岁）' : ''),
      '病因与原发瘤：' + (dg.effusionEtiologyText || '待补') + ' / ' + (dg.primaryCancerText || '待补'),
      'Beck 与奇脉：SBP ' + v(sbp, 0) + ' mmHg · 脉压差 ' + v(pp, 0) + ' mmHg · HR ' + v(hr, 0) + ' · RR ' + v(rr, 0) + ' · SpO₂ ' + v(spo2, 1) + '%；' + (dg.pulsusParadoxusNote || '奇脉待补'),
      '心超：最新暗区 ' + v(eff, 1) + ' mm；' + (dg.echoCollapseVerbatimText || '待补'),
      '引流管与限速：近 24h 引流 ' + v(drn, 0) + ' mL；' + (dg.drainageLimitPlanText || '待补'),
      '在用药物：' + (medText || '待补'),
      '提醒：未减压前慎用正压通气/镇静插管；慎用利尿剂与血管扩张剂',
      '首选送医：' + (er1 ? (er1.name + ' ' + (er1.dept || '') + ' ' + (er1.doctor || '') + ' ' + (er1.phone || '')) : '未设置首选送医')
    ].join('\n')

    var bodyHtml = '<div class="er-card-modal">' +
      '<div class="er-banner">🚨 低血压、颈静脉怒张、心音遥远、奇脉或突发端坐呼吸请立即拨打 120！心包填塞未减压前请急诊医生慎用正压通气与镇静插管、慎用利尿剂/血管扩张剂。以下为脱敏客观交接卡（不含私密记录）：</div>' +
      '<div class="kv-grid er-grid5">' +
        '<div class="kv-item"><span>① 患者与积液病因</span><strong>' + esc(prof.name) + (prof.ageYears != null ? ' · ' + esc(prof.ageYears) + '岁' : '') + '</strong><small>' + esc(dg.effusionEtiologyText || prof.tag || '—') + '</small></div>' +
        '<div class="kv-item"><span>② Beck 三联征与奇脉</span><strong>SBP ' + v(sbp, 0) + ' · 脉压差 ' + v(pp, 0) + ' mmHg · HR ' + v(hr, 0) + '</strong><small>RR ' + v(rr, 0) + ' · SpO₂ ' + v(spo2, 1) + '% · ' + esc(dg.pulsusParadoxusNote || '奇脉待补') + '</small></div>' +
        '<div class="kv-item"><span>③ 心超暗区与心腔塌陷</span><strong>最新暗区 ' + v(eff, 1) + ' mm</strong><small>' + esc(dg.echoCollapseVerbatimText || '待补 · 心超报告原话') + '</small></div>' +
        '<div class="kv-item"><span>④ 引流管与限速防 PDS</span><strong>近 24h 引流 ' + v(drn, 0) + ' mL · 严禁自行拔管</strong><small>' + esc(dg.drainageLimitPlanText || '待补 · 医嘱限速原话') + '</small></div>' +
        '<div class="kv-item"><span>⑤ 首选送医（TOP 1）</span><strong>' + (er1 ? esc(er1.name) : '未设置') + '</strong><small>' + (er1 ? esc((er1.dept || '') + ' · ' + (er1.doctor || '') + ' · ' + (er1.phone || '')) : '请前往「资料与报告 → 应急医院和医生」配置') + '</small></div>' +
      '</div>' +
      '<div class="er-block"><strong>当前在用药物</strong><p>' + esc(medText || '暂未登记在用药物') + '</p></div>' +
      '<div class="er-block"><strong>主管医生行动计划原话</strong><p>' + esc(prof.actionPlan || '暂未登记医生行动计划原话') + '</p></div>' +
      '<div class="er-block"><strong>🏠❤️ 各救治组首选送医（TOP 1）</strong>' +
        (primaries.length
          ? '<ul>' + primaries.map(function (h) {
              return '<li><span class="tag ok">' + esc(groupLabelOf(h.group)) + '</span> <strong>' + esc(h.name) + '</strong> · ' + esc(h.dept || '') + ' · ' + esc(h.doctor || '') + ' · <b>' + esc(h.phone || '') + '</b>' + (h.capabilityVerified ? ' <span class="tag ok">✓ 已核能力</span>' : ' <span class="tag warn">⚠️ 未核能力</span>') + '</li>'
            }).join('') + '</ul>'
          : '<p class="muted">暂未设置首选送医医院，请前往「资料与报告 → 应急医院和医生」配置。</p>') +
      '</div>' +
    '</div>'

    openDialog('🚑 急诊医生 30 秒接手卡', bodyHtml, function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(plainSummary).then(function () {
          showToast('已复制 30 秒急诊交接摘要到剪贴板')
        }).catch(function () {
          showToast('已展示急诊接手卡')
        })
      } else {
        showToast('已展示急诊接手卡')
      }
    }, '复制 30 秒交接摘要')
  }

  function saveUnifiedScoreData(prof, inp) {
    var today = data().TODAY || '2026-11-28'
    var evalDate = inp.date || today
    var candidates = [
      { metricKey: 'SBP_MMHG', value: inp.sbp },
      { metricKey: 'PULSE_PRESSURE_MMHG', value: inp.pulsePressure },
      { metricKey: 'RESTING_HR', value: inp.hr },
      { metricKey: 'RESP_RATE', value: inp.respRate },
      { metricKey: 'EFFUSION_DEPTH_MM', value: inp.effusionMm },
      { metricKey: 'DAILY_DRAINAGE_ML', value: inp.dailyDrainageMl }
    ]
    var labsToSave = []
    candidates.forEach(function (c) {
      var n = numOrNull(c.value)
      if (n != null) labsToSave.push({ metricKey: c.metricKey, value: n, date: evalDate, carePhase: '评分试算联动', method: '统一评分录入', org: '患者自录' })
    })
    var savedCopy = Object.assign({}, inp)
    state.scoreDraft = savedCopy
    state.scoreSynced = true
    persistRecord('unified_score', { inputs: savedCopy, labsToSave: labsToSave }, function (p) {
      p.scoreInputs = Object.assign({}, savedCopy)
      if (labsToSave.length) {
        p.labs = (p.labs || []).concat(labsToSave.map(function (l) {
          var d = defOf(l.metricKey)
          return { metricKey: l.metricKey, date: l.date, value: l.value, unit: d ? d.unit : '', carePhase: l.carePhase, method: l.method, org: l.org }
        }))
      }
    })
  }


  function renderTreatment(prof, sub) {
    if (sub === 'pathway_cards') return renderPathwayCards(prof)
    var dg = prof.tamponadeRecord || {}
    if (sub === 'tamponade_record') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>心包填塞、Beck 三联征与心超塌陷病历原话照录</h2><p>系统绝不自动诊断或指示自行拔管，所有记录严格照录医院经胸心超与细胞学报告原话</p></div></div>' +
        '<div class="kv-grid">' +
          '<div class="kv-item"><span>心包积液细胞学/性质</span><strong>' + esc(dg.effusionEtiologyText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>原发肿瘤与当前治疗</span><strong>' + esc(dg.primaryCancerText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>Beck 三联征观察原话</span><strong>' + esc(dg.beckTriadVerbatimText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>奇脉与呼吸困难原话</span><strong>' + esc(dg.pulsusParadoxusNote || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>心超暗区与心腔塌陷原话</span><strong>' + esc(dg.echoCollapseVerbatimText || '未登记') + '</strong></div>' +
          '<div class="kv-item"><span>报告机构与日期</span><strong>' + esc((dg.recordOrg || '—') + ' · ' + (dg.recordedOn || '—')) + '</strong></div>' +
        '</div>' +
        '<h3 class="sub-h3">首次减压限速防 PDS 与拔管阈值医嘱原话</h3><p class="para">' + esc(dg.drainageLimitPlanText || '暂无记录') + '</p>' +
      '</section>'
    }

    if (sub === 'echo') {
      var list = prof.echoAssessments || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>经胸超声心动图心包积液暗区深度追踪</h2><p>纵向核对舒张期最大暗区深度（mm）、IVC 宽度、右房/右室塌陷解除及 LVEF</p></div></div>' +
        '<ul class="list">' + (list.map(function (m) {
          return '<li><div><strong>' + esc(m.assessedOn) + ' · ' + esc(m.timepointLabel) + ' · 暗区 ' + fmtNum(m.effusionDepthMm, 1) + ' mm · IVC ' + fmtNum(m.ivcDiameterMm, 1) + ' mm · LVEF ' + fmtNum(m.lvefPct, 0) + '%</strong>' +
            '<p class="item-body">' + esc(m.reportNoteVerbatim || '') + '</p>' +
            '<small>右房/右室塌陷：' + esc(m.raRvCollapseNote || '—') + (m.labOrg ? ' · ' + esc(m.labOrg) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无心超记录</li>') + '</ul>' +
      '</section>'
    }

    var trs = prof.treatments || []
    return '<section class="card">' +
      '<div class="card-head"><div><h2>心包穿刺置管引流 / 心包腔内灌注 / 心包开窗术历程（同步展示于一图秀泳道）</h2><p>覆盖穿刺置管首次限速减压、腔内硬化/药物灌注、胸腔镜/剑突下心包开窗术及全身抗肿瘤协同</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-treatment">＋ 记录穿刺/灌注/开窗事件</button></div>' +
      '<ul class="list">' + (trs.map(function (t) {
        return '<li><div><strong><span class="dot" style="background:' + swimColor(t.courseKind) + ';display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;"></span>' + esc(t.title) + '</strong> <span class="tag">' + esc(t.statusText || '记录中') + '</span>' +
          '<p class="item-body">' + esc(t.regimenText || '') + '</p>' +
          '<small>' + esc(t.startDate || '') + (t.endDate ? ' 至 ' + esc(t.endDate) : ' 至今') + ' · ' + esc(courseKindLabel(t.courseKind)) + (t.cumulativeNote ? ' · ' + esc(t.cumulativeNote) : '') + (t.org ? ' · ' + esc(t.org) : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无历程记录</li>') + '</ul>' +
      '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="add-treatment">＋ 记录穿刺/灌注/开窗事件</button></div>' +
    '</section>'
  }

  function renderCare(prof, sub) {
    if (sub === 'scores_unified') return renderUnifiedScores(prof)
    if (sub === 'beck') {
      var list = filterPublicRecords(prof.beckLogs)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>Beck 三联征（低血压/颈静脉怒张/心音遥远）与奇脉呼吸困难急诊红旗</h2><p>出现 SBP &lt;90 mmHg、脉压差 &lt;25 mmHg、颈静脉怒张或端坐呼吸加重，请即刻拨打 120 急诊</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-beck-log">＋ 登记 Beck 体征</button></div>' +
        '<ul class="list">' + (list.map(function (o) {
          return '<li><div><strong>' + esc(o.loggedOn) + ' · SBP/DBP ' + fmtNum(o.sbpMmhg, 0) + '/' + fmtNum(o.dbpMmhg, 0) + ' mmHg · 脉压差 ' + fmtNum(o.pulsePressureMmhg, 0) + ' mmHg · HR ' + fmtNum(o.restingHr, 0) + ' bpm · SpO₂ ' + fmtNum(o.spo2Pct, 1) + '% · RR ' + fmtNum(o.respRate, 0) + '</strong>' +
            '<p class="item-body">Beck 三联征观察：' + esc(o.beckSignsNote || '—') + '</p>' +
            '<small>奇脉与呼吸观察：' + esc(o.paradoxusDyspneaNote || '—') + (o.org ? ' · ' + esc(o.org) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无 Beck 三联征监护记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'instillation') {
      var ins = filterPublicRecords(prof.instillationLogs)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>心包腔内灌注与心包开窗术随访台账</h2><p>记录腔内顺铂/贝伐珠单抗/博来霉素灌注或胸腔镜/剑突下心包开窗术后的 NT-proBNP、CRP 与症状缓解原话</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-instillation-log">＋ 登记灌注/开窗随访</button></div>' +
        '<ul class="list">' + (ins.map(function (c) {
          return '<li><div><strong>' + esc(c.loggedOn) + ' · ' + esc(c.procedureKindText || '随访记录') + ' · NT-proBNP ' + fmtNum(c.ntProbnpVal, 0) + ' pg/mL · CRP ' + fmtNum(c.crpVal, 1) + ' mg/L</strong>' +
            '<p class="item-body">' + esc(c.agentOrWindowNote || '—') + '</p>' +
            '<small>术后/灌注后观察：' + esc(c.symptomReliefNote || '—') + (c.org ? ' · ' + esc(c.org) : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无腔内灌注或开窗随访记录</li>') + '</ul>' +
      '</section>'
    }

    var drs = filterPublicRecords(prof.drainageLogs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>心包引流管防滑脱扭曲与首次减压禁超速（防 PDS）核对</h2><p>双红线：严禁自行拔管或挤压冲洗；首次穿刺减压按医嘱分段夹闭限速（防心包减压综合征 PDS）；引流袋始终低于心脏平面</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-drainage-log">＋ 登记每日引流核对</button></div>' +
      '<ul class="list">' + (drs.map(function (e) {
        return '<li><div><strong>' + esc(e.loggedOn) + ' · 24h 引流量 ' + fmtNum(e.dailyDrainageMl, 0) + ' mL · 性状：' + esc(e.fluidAppearanceText || '—') + '</strong>' +
          '<p class="item-body">限速防 PDS 核对：' + esc(e.initialRateLimitNote || '—') + '</p>' +
          '<small>固定防滑脱核对：' + esc(e.catheterFixationNote || '—') + (e.pdsGuardNote ? ' · 反应：' + esc(e.pdsGuardNote) : '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无每日引流核对记录</li>') + '</ul>' +
    '</section>'
  }

  function renderTrials(prof, sub) {
    if (sub === 'saved') {
      var saved = prof.savedTrials || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>已收藏待问临床研究（' + saved.length + ' 项 · saved_trial）</h2><p>登记状态一律未核实，仅供复诊与主诊医生讨论</p></div></div>' +
        '<ul class="list">' + (saved.map(function (s) {
          return '<li><div><strong>' + esc(s.nctId) + '</strong> <span class="tag ok">' + esc(s.tierLabel) + '</span><small>' + esc(s.statusNote || '登记状态，未核实') + ' · 命中 ' + esc(s.matchedCount) + '/' + esc(s.checkedCount) + '（待确认 ' + esc(s.unknownCount) + '）</small></div></li>'
        }).join('') || '<li class="muted">暂无已收藏研究</li>') + '</ul>' +
      '</section>'
    }

    var TM = window.TRIAL_MATCH || window.TampoTrialMatch
    var records = state.trialRecords || data().TRIAL_SAMPLES || []
    var kw = (state.trialPrefs.keyword || '').trim().toLowerCase()
    var filtered = records.filter(function (r) {
      if (!kw) return true
      return JSON.stringify(r).toLowerCase().includes(kw)
    })

    var cardsHtml = filtered.map(function (r) {
      var sc = TM ? TM.score(r, state.trialPrefs) : { pct: null, tier: '需补充信息', items: [], reason: '' }
      var scoreText = sc.pct == null ? '待补' : (sc.pct + '%')
      var tierCls = sc.pct >= 75 ? 'ok' : (sc.pct === 0 ? 'warn' : '')
      var evHtml = (sc.items || []).map(function (it) {
        return '<li><b>' + esc(it.state) + '</b> <span>' + esc(it.label) + '</span><small>' + esc(it.got) + '</small></li>'
      }).join('')
      var isSaved = (prof.savedTrials || []).some(function (s) { return s.nctId === r.nctId })
      return '<div class="trial-card">' +
        '<div class="tc-main">' +
          '<div class="tc-head"><h3>' + esc(r.title || r.fullTitle) + '</h3><span class="tag">' + esc(r.nctId) + '</span>' + (r.hasChinaSite ? '<span class="tag ok">含中国/港澳台中心</span>' : '') + '</div>' +
          '<p class="tc-meta">' + esc((r.phases || (r.phase ? [r.phase] : [])).join('/') || '未注明分期') + ' · ' + esc(r.studyType || r.rawStudyType || '') + ' · ' + esc(r.overallStatus || r.statusNote || '登记状态，未核实') + '</p>' +
          '<p class="tc-sub">干预方案：' + esc((r.interventions || []).join(' / ') || '—') + '</p>' +
          '<ul class="tc-ev">' + evHtml + '</ul>' +
          '<div class="tc-foot"><span>' + esc(sc.reason) + '</span>' +
            '<div class="toolbar">' +
              '<button type="button" class="btn-mini" data-action="save-trial" data-nct="' + esc(r.nctId) + '" data-tier="' + esc(sc.tier) + '" data-ok="' + esc(sc.ok) + '" data-m="' + esc(sc.m) + '" data-unk="' + esc(sc.unknown) + '">' + (isSaved ? '已收藏 ✓' : '＋ 收藏待问') + '</button>' +
              '<a class="btn-mini" href="' + esc(r.sourceUrl || r.url || '#') + '" target="_blank" rel="noopener noreferrer">官方登记页 ↗</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="tc-score ' + tierCls + '"><small>登记字段符合度</small><strong>' + esc(scoreText) + '</strong><span>' + esc(sc.tier) + '</span><em>' + esc(sc.ok) + ' / ' + esc(sc.m) + ' 项对得上</em></div>' +
      '</div>'
    }).join('')

    var dg = prof.tamponadeRecord || {}
    return '<section class="card">' +
      '<div class="card-head"><div><h2>恶性心包积液与心包填塞临床研究粗筛对照（快照共 ' + (state.trialSnapshotTotal || records.length) + ' 项）</h2><p>仅对照客观档案字段与快照字段；健康人群/预防性疫苗试验一律硬排除（0%）；所有登记状态标注「未核实」</p></div></div>' +
      '<div class="notice plain"><strong>档案字段对照基准（仅已确认字段参与对照）：</strong>pathology_type=' + esc(dg.effusionEtiologyText || '恶性心包积液/心包填塞') + ' · 原发瘤=' + esc(dg.primaryCancerText || '待补充') + '</div>' +
      '<div class="toolbar wrap">' +
        '<select id="trial-type" aria-label="研究类型">' +
          '<option value="all"' + (state.trialPrefs.type === 'all' ? ' selected' : '') + '>全部类型</option>' +
          '<option value="interventional"' + (state.trialPrefs.type === 'interventional' ? ' selected' : '') + '>干预性研究</option>' +
          '<option value="observational"' + (state.trialPrefs.type === 'observational' ? ' selected' : '') + '>观察性研究</option>' +
        '</select>' +
        '<select id="trial-region" aria-label="地区偏好">' +
          '<option value="all"' + (state.trialPrefs.region === 'all' ? ' selected' : '') + '>全球多中心</option>' +
          '<option value="china"' + (state.trialPrefs.region === 'china' ? ' selected' : '') + '>优先含中国/港澳台中心</option>' +
        '</select>' +
        '<select id="trial-subtype" aria-label="场景偏好">' +
          '<option value="all"' + (state.trialPrefs.subtype === 'all' ? ' selected' : '') + '>全部心包积液/填塞场景</option>' +
          '<option value="tamponade_drainage_pds"' + (state.trialPrefs.subtype === 'tamponade_drainage_pds' ? ' selected' : '') + '>穿刺置管引流与限速防 PDS</option>' +
          '<option value="tamponade_instillation"' + (state.trialPrefs.subtype === 'tamponade_instillation' ? ' selected' : '') + '>心包腔内药物灌注与硬化</option>' +
          '<option value="tamponade_window_surgery"' + (state.trialPrefs.subtype === 'tamponade_window_surgery' ? ' selected' : '') + '>胸腔镜 / 剑突下心包开窗术</option>' +
        '</select>' +
        '<input type="search" id="trial-kw" value="' + esc(state.trialPrefs.keyword) + '" placeholder="筛选 NCT / Bleomycin / Cisplatin / Bevacizumab / Window / PDS…">' +
      '</div>' +
      '<div class="trial-list">' + (cardsHtml || '<p class="muted">没有匹配的研究快照（提示：在开发/宿主服务模式下自动载入 data/trials-2026.json 全量 22 项）</p>') + '</div>' +
    '</section>'
  }

  function renderRecords(prof, sub) {
    if (sub === 'hospitals') return renderEmergencyHospitals(prof)
    if (sub === 'meds') {
      var meds = filterPublicRecords(prof.meds)
      return '<section class="card">' +
        '<div class="card-head"><div><h2>当前在用药物与医嘱原话</h2><p>原话照录，工作台不改剂量、不推荐用药</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-med">＋ 登记在用药物</button></div>' +
        '<ul class="list">' + (meds.map(function (m) {
          return '<li><div><strong>' + esc(m.name) + '</strong><p class="item-body">' + esc(m.schedule || '') + '</p><small>启用于 ' + esc(m.since || '—') + (m.note ? ' · ' + m.note : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无在用药物记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'hospitals') {
      var hs = prof.hospitals || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>就诊医院与急诊/专科联络备忘</h2><p>记录主诊肿瘤科、心内科心包穿刺团队、胸外科开窗门诊及 24 小时急诊联系方式</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-hospital">＋ 登记就诊医院</button></div>' +
        '<ul class="list">' + (hs.map(function (h) {
          return '<li><div><strong>' + esc(h.name) + '</strong><small>' + esc(h.dept || '') + (h.contact ? ' · ' + h.contact : '') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无医院记录</li>') + '</ul>' +
      '</section>'
    }

    if (sub === 'import') {
      return '<section class="card">' +
        '<div class="card-head"><div><h2>本机报告文本解析（候选核对入库）</h2><p>粘贴心超心动图、心包引流计量或生命体征文本，在本机抽取 4 组 8 项核心指标候选（in_use=0），核对后再写入事实层</p></div></div>' +
        '<textarea id="local-import-text" rows="5" placeholder="示例：\n2026-11-28\n舒张期暗区深度: 7.5 mm\n每日心包引流量: 45 mL\n收缩压: 122 mmHg\n脉压差: 40 mmHg\n静息心率: 82 bpm\nNT-proBNP: 410 pg/mL\n指脉氧: 97.5 %\n呼吸频率: 18 次/分"></textarea>' +
        '<div class="card-foot-actions"><button type="button" class="btn-primary" data-action="run-local-extract">本机抽取候选</button></div>' +
        (state.lastImportCandidates.length
          ? '<ul class="list">' + state.lastImportCandidates.map(function (c) {
              return '<li><div><strong>' + esc(c.metricCode) + ' = ' + esc(c.valueNum) + ' ' + esc(c.unitRaw || '') + '</strong><small>日期：' + esc(c.occurredAt || '未识别') + ' · 原文：' + esc(c.sourceText || '') + '</small></div></li>'
            }).join('') + '</ul>'
          : '') +
      '</section>'
    }

    var reps = filterPublicRecords(prof.reports)
    var docs = filterPublicRecords(prof.docs)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>核心检查报告摘要（' + reps.length + ' 份）</h2><p>原始超声心动图、心包引流细胞学与手术记录关键原话摘录</p></div>' +
      '<button type="button" class="btn-primary" data-action="add-doc">＋ 登记资料原件</button></div>' +
      '<ul class="list">' + (reps.map(function (r) {
        return '<li><div><strong>' + esc(r.title) + '</strong> <span class="tag ok">' + esc(r.sourceState || '原件已登记') + '</span><p class="item-body">' + esc(r.keyFinding || '') + '</p><small>' + esc(r.reportedOn || '') + ' · ' + esc(r.kind || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无报告摘要</li>') + '</ul>' +
      '<h3 class="sub-h3">已登记原件清单（' + docs.length + ' 件）</h3>' +
      '<ul class="list">' + (docs.map(function (d) {
        return '<li><div><strong>' + esc(d.name) + '</strong> <span class="tag">' + esc(d.state || '已登记') + '</span><small>' + esc(d.docType || '') + ' · ' + esc(d.docDate || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无原件登记</li>') + '</ul>' +
    '</section>'
  }

  function renderVisits(prof, sub) {
    if (sub === 'feelings') {
      var feels = prof.feelings || []
      return '<section class="card">' +
        '<div class="card-head"><div><h2>私密感受与随访情绪区（严格三出口隔离）</h2><p>本区记录缺省标记 is_private=1，绝对不会出现在看板摘要、复诊导出或 AI 对话上下文中</p></div>' +
        '<button type="button" class="btn-primary" data-action="add-feeling">＋ 写一条私密记录</button></div>' +
        '<ul class="list">' + (feels.map(function (f) {
          return '<li><div><strong>' + esc(f.topic || '私密随记') + '</strong> <span class="tag warn">🔒 私密隔离</span><p class="item-body">' + esc(f.body || '') + '</p><small>' + esc(f.notedOn || '') + ' · ' + esc(f.author || '患者') + '</small></div></li>'
        }).join('') || '<li class="muted">暂无私密记录</li>') + '</ul>' +
      '</section>'
    }

    var prep = filterPublicRecords(prof.visitPrep)
    return '<section class="card">' +
      '<div class="card-head"><div><h2>肿瘤/心内/胸外复诊问题清单（' + prep.length + ' 条）</h2><p>勾选并一键整理脱敏草稿，带去门诊核对拔管阈值、灌注或开窗时机</p></div>' +
      '<div class="toolbar"><button type="button" class="btn-ghost" data-action="add-visit-prep">＋ 新增待问问题</button><button type="button" class="btn-primary" data-action="draft-visit">送到 AI 整理</button></div></div>' +
      '<ul class="list">' + (prep.map(function (v) {
        return '<li><div><strong>' + esc(v.content) + '</strong> <span class="tag ' + (v.answeredOn ? 'ok' : '') + '">' + (v.answeredOn ? '已答复' : '待问') + '</span><small>来源：' + esc(v.sourceRef || '患者整理') + ' · ' + esc(v.addedOn || '') + '</small></div></li>'
      }).join('') || '<li class="muted">暂无复诊问题</li>') + '</ul>' +
    '</section>'
  }

  function openDialog(title, bodyHtml, onSubmit, submitLabel) {
    var dlg = $('#dialog'), t = $('#dialog-title'), b = $('#dialog-body'), form = $('#dialog-form'), subBtn = $('#dialog-submit')
    if (!dlg || !form) return
    t.textContent = title
    b.innerHTML = bodyHtml
    if (subBtn) subBtn.textContent = submitLabel || '保存'
    if (!dlg || !form) return
    t.textContent = title
    b.innerHTML = bodyHtml
    form.onsubmit = function (ev) {
      ev.preventDefault()
      var fd = new FormData(form)
      var obj = {}
      fd.forEach(function (v, k) { obj[k] = v })
      onSubmit(obj)
      dlg.close()
    }
    dlg.showModal()
  }

  function persistRecord(kind, payload, localApply) {
    var prof = currentProfile()
    localApply(prof)
    render()
    if (window.TAMPO_LIVE_API) {
      fetch((window.TAMPO_API_BASE || '') + '/api/records', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: kind, profileKey: prof.id, payload: payload })
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        showToast('已写入本机 SQLite 数据库')
      }).catch(function () {
        showToast('已在当前页面更新（离线演示态）')
      })
    } else {
      showToast('已保存至当前演示档案')
    }
  }

  function handleAction(act, el) {
    var prof = currentProfile()
    var today = data().TODAY || '2026-11-28'

    if (act === 'go-page') {
      var to = el.getAttribute('data-to')
      if (to) { state.page = to; render() }
      return
    }
    if (act === 'draft-visit') { postDraftToAgent(buildVisitDraft(prof)); return }
    if (act === 'open-er-card') { openErCardModal(prof); return }
    if (act === 'jump-hospitals') {
      state.hospGroupFilter = el.getAttribute('data-group') || 'all'
      state.page = 'records'
      state.sub.records = 'hospitals'
      render()
      return
    }
    if (act === 'filter-hosp-group') {
      state.hospGroupFilter = el.getAttribute('data-group') || 'all'
      render()
      return
    }
    if (act === 'score-mode') {
      state.scoreMode = el.getAttribute('data-mode') === 'voice' ? 'voice' : 'manual'
      render()
      return
    }
    if (act === 'fill-voice-score-demo') {
      state.voiceDraftText = VOICE_SCORE_DEMO
      render()
      return
    }
    if (act === 'parse-save-voice-score') {
      var vEl = $('#voice-score-input')
      var vTxt = vEl ? vEl.value : state.voiceDraftText
      if (!String(vTxt || '').trim()) { showToast('请先输入或填入急诊口述摘要'); return }
      state.voiceDraftText = vTxt
      saveUnifiedScoreData(prof, parseVoiceScoreText(vTxt, activeScoreInputs(prof)))
      return
    }
    if (act === 'save-unified-score') {
      saveUnifiedScoreData(prof, activeScoreInputs(prof))
      return
    }
    if (act === 'reset-unified-score') {
      state.scoreDraft = defaultScoreInputs(prof)
      state.scoreSynced = true
      render()
      showToast('已恢复档案已存评分输入')
      return
    }
    if (act === 'toggle-hosp-verify') {
      var hid = el.getAttribute('data-hosp-id')
      var hs = ensureEmergencyHospitals(prof)
      for (var hi = 0; hi < hs.length; hi++) {
        if (hs[hi].id === hid) hs[hi].capabilityVerified = Boolean(el.checked)
      }
      persistRecord('emergency_hospitals', { hospitals: hs }, function () {})
      return
    }
    if (act === 'set-hosp-primary') {
      var pid = el.getAttribute('data-hosp-id')
      var plist = ensureEmergencyHospitals(prof)
      var target = null
      for (var pi = 0; pi < plist.length; pi++) if (plist[pi].id === pid) target = plist[pi]
      if (!target) return
      if (!target.capabilityVerified) {
        showToast('请先勾选「🔒 防送错医院救治能力强制打勾门禁」再设为首选送医！')
        return
      }
      var sameGroup = plist.filter(function (h) { return h.group === target.group && h.id !== target.id })
        .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
      target.rank = 1
      sameGroup.forEach(function (h, idx) { h.rank = idx + 2 })
      persistRecord('emergency_hospitals', { hospitals: plist }, function () {})
      return
    }
    if (act === 'move-hosp-up' || act === 'move-hosp-down') {
      var mid = el.getAttribute('data-hosp-id')
      var allH = ensureEmergencyHospitals(prof)
      var curH = null
      for (var mi = 0; mi < allH.length; mi++) if (allH[mi].id === mid) curH = allH[mi]
      if (!curH) return
      var grpList = allH.filter(function (h) { return h.group === curH.group })
        .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
      var pos = grpList.indexOf(curH)
      var swapPos = act === 'move-hosp-up' ? pos - 1 : pos + 1
      if (swapPos < 0 || swapPos >= grpList.length) return
      var tmp = grpList[pos]
      grpList[pos] = grpList[swapPos]
      grpList[swapPos] = tmp
      grpList.forEach(function (h, idx) { h.rank = idx + 1 })
      persistRecord('emergency_hospitals', { hospitals: allH }, function () {})
      return
    }
    if (act === 'del-emerg-hospital') {
      var did = el.getAttribute('data-hosp-id')
      var delItem = null
      prof.emergencyHospitals = ensureEmergencyHospitals(prof).filter(function (h) {
        if (h.id === did) { delItem = h; return false }
        return true
      })
      if (delItem) normalizeGroupRanks(prof, delItem.group)
      persistRecord('emergency_hospitals', { hospitals: prof.emergencyHospitals }, function () {})
      return
    }
    if (act === 'add-emerg-hospital' || act === 'edit-emerg-hospital') {
      var isEdit = act === 'edit-emerg-hospital'
      var editId = isEdit ? el.getAttribute('data-hosp-id') : ''
      var existing = null
      if (isEdit) {
        var curList = ensureEmergencyHospitals(prof)
        for (var ei = 0; ei < curList.length; ei++) if (curList[ei].id === editId) existing = curList[ei]
      }
      var initGrp = existing ? existing.group : (state.hospGroupFilter !== 'all' ? state.hospGroupFilter : 'cardio_tap')
      var grpOpts = emergencyHospitalGroups().map(function (g) {
        return '<option value="' + esc(g.key) + '"' + (g.key === initGrp ? ' selected' : '') + '>' + esc(g.label) + '</option>'
      }).join('')
      openDialog(isEdit ? '编辑应急医院与医生' : '新增应急医院与医生',
        '<label class="fld"><span>救治路径分组 *</span><select name="group">' + grpOpts + '</select></label>' +
        '<label class="fld"><span>医院名称 *</span><input name="name" required value="' + esc(existing ? existing.name : '') + '" placeholder="如：示范中心医院（心内科）"></label>' +
        '<label class="fld"><span>接诊科室</span><input name="dept" value="' + esc(existing ? existing.dept : '') + '" placeholder="如：心内科 / 胸外科 / 急诊科"></label>' +
        '<label class="fld"><span>对接医生/团队</span><input name="doctor" value="' + esc(existing ? existing.doctor : '') + '" placeholder="如：刘振华 主任"></label>' +
        '<label class="fld"><span>急诊/联络电话</span><input name="phone" value="' + esc(existing ? existing.phone : '') + '" placeholder="如：010-80001201"></label>' +
        '<label class="fld"><span>距家距离 (km)</span><input name="distanceKm" type="number" step="0.1" value="' + esc(existing && existing.distanceKm != null ? existing.distanceKm : '') + '" placeholder="如：3.2"></label>' +
        '<label class="fld"><span>救治能力与绿色通道备注</span><input name="note" value="' + esc(existing ? existing.note : '') + '" placeholder="如：24h 床旁心超与急诊心包穿刺"></label>' +
        '<label class="chk-pill"><input type="checkbox" name="capabilityVerified" value="1"' + (existing && existing.capabilityVerified ? ' checked' : '') + '><span>🔒 已核实该院具备对应救治能力（防送错医院门禁）</span></label>',
        function (v) {
          var hsList = ensureEmergencyHospitals(prof)
          if (isEdit && existing) {
            var oldGrp = existing.group
            existing.group = v.group
            existing.name = v.name.trim()
            existing.dept = v.dept || ''
            existing.doctor = v.doctor || ''
            existing.phone = v.phone || ''
            existing.distanceKm = v.distanceKm !== '' ? Number(v.distanceKm) : null
            existing.note = v.note || ''
            existing.capabilityVerified = Boolean(v.capabilityVerified)
            if (oldGrp !== v.group) {
              normalizeGroupRanks(prof, oldGrp)
              existing.rank = hsList.filter(function (h) { return h.group === v.group }).length
            }
          } else {
            var newRank = hsList.filter(function (h) { return h.group === v.group }).length + 1
            hsList.push({
              id: 'eh-' + Date.now().toString(36),
              group: v.group,
              rank: newRank,
              name: v.name.trim(),
              dept: v.dept || '',
              doctor: v.doctor || '',
              phone: v.phone || '',
              distanceKm: v.distanceKm !== '' ? Number(v.distanceKm) : null,
              capabilityVerified: Boolean(v.capabilityVerified),
              note: v.note || ''
            })
          }
          normalizeGroupRanks(prof, v.group)
          persistRecord('emergency_hospitals', { hospitals: hsList }, function () {})
        })
      return
    }

    if (act === 'create-subject') {
      openDialog('新建患者档案',
        '<label class="fld"><span>患者称呼/姓名 *</span><input name="name" required placeholder="如：张敏"></label>' +
        '<label class="fld"><span>年龄（岁）</span><input name="ageYears" type="number" min="18" max="100" placeholder="如：56"></label>' +
        '<label class="fld"><span>简要心包积液与原发瘤标签</span><input name="tag" placeholder="如：肺腺癌 · 恶性心包积液穿刺引流中"></label>' +
        '<label class="fld"><span>随访起点日期</span><input name="anchorDate" type="date" value="' + today + '"></label>',
        function (v) {
          var newId = 'tamponade-' + Date.now().toString(36)
          var newProf = {
            id: newId, name: v.name.trim(), ageYears: v.ageYears ? Number(v.ageYears) : null, isDemo: false,
            tag: v.tag || '新建恶性心包积液随访档案', headline: v.name.trim() + ' 的本机心包照护档案，可陆续录入心超暗区深度、每日引流防滑脱与防 PDS 限速、Beck 红旗与 4 组 8 项指标。',
            anchorDate: v.anchorDate || today, anchorLabel: '建档起点', dashKeys: ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG'],
            tamponadeRecord: {}, echoAssessments: [], treatments: [], labs: [], drainageLogs: [], beckLogs: [], instillationLogs: [], meds: [], visitPrep: [], feelings: [], reports: [], docs: [], hospitals: [], emergencyHospitals: [], scoreInputs: null, savedTrials: []
          }
          data().profiles.push(newProf)
          state.profileId = newId
          render()
          if (window.TAMPO_LIVE_API) {
            fetch((window.TAMPO_API_BASE || '') + '/api/subjects', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ profileKey: newId, name: newProf.name, ageYears: newProf.ageYears, tag: newProf.tag, anchorDate: newProf.anchorDate })
            }).then(function () { showToast('新患者档案已持久化至本机 SQLite') }).catch(function () {})
          } else { showToast('已新建患者档案：' + newProf.name) }
        })
      return
    }

    if (act === 'add-lab') {
      var cat = el.getAttribute('data-cat') || ''
      var opts = metricDefs().filter(function (d) { return !cat || d.category === cat }).map(function (d) {
        return '<option value="' + esc(d.key) + '">' + esc(shortTitleOf(d)) + '（' + esc(d.unit) + '）</option>'
      }).join('')
      openDialog('登记随访指标测量值',
        '<label class="fld"><span>选择指标 *</span><select name="metricKey">' + opts + '</select></label>' +
        '<label class="fld"><span>测量日期 *</span><input name="date" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>测量数值 *</span><input name="value" type="number" step="any" required placeholder="输入客观数值"></label>' +
        '<label class="fld"><span>随访阶段</span><input name="carePhase" placeholder="如：置管引流第5天 / 开窗术后复查"></label>' +
        '<label class="fld"><span>检查机构/备注</span><input name="note" placeholder="选填"></label>',
        function (v) {
          var d = defOf(v.metricKey)
          var rec = { metricKey: v.metricKey, date: v.date || today, value: Number(v.value), unit: d ? d.unit : '', carePhase: v.carePhase || '随访期', method: '手工登记', org: '患者自录', note: v.note || '' }
          persistRecord('lab', rec, function (p) { p.labs = (p.labs || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-treatment') {
      openDialog('记录穿刺引流 / 腔内灌注 / 开窗事件',
        '<label class="fld"><span>事件类别 *</span><select name="courseKind">' +
          '<option value="pericardiocentesis_drainage">心包穿刺置管引流（含首次限速防 PDS）</option>' +
          '<option value="intrapericardial_instillation">心包腔内灌注（药物/硬化）</option>' +
          '<option value="pericardial_window_surgery">心包开窗术（VATS / 剑突下）</option>' +
          '<option value="systemic_antitumor_support">全身抗肿瘤协同治疗</option>' +
          '<option value="other">其他心包照护事件</option>' +
        '</select></label>' +
        '<label class="fld"><span>简短标题（用于泳道展示）*</span><input name="title" required placeholder="如：腔内顺铂灌注 / VATS 心包开窗术"></label>' +
        '<label class="fld"><span>完整方案原话</span><textarea name="regimenText" rows="2" placeholder="穿刺限速要求、灌注药物剂量或开窗术式原话"></textarea></label>' +
        '<label class="fld"><span>开始日期 *</span><input name="startDate" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>结束日期（进行中可留空）</span><input name="endDate" type="date"></label>' +
        '<label class="fld"><span>关键防护/通畅备注</span><input name="cumulativeNote" placeholder="如：严守首日 ≤600 mL 防 PDS / 贴膜刻度固定良好"></label>',
        function (v) {
          var rec = { courseKind: v.courseKind, title: v.title.trim(), regimenText: v.regimenText || '', startDate: v.startDate || today, endDate: v.endDate || null, cumulativeNote: v.cumulativeNote || '', statusText: v.endDate ? '已完成' : '进行中', org: '自录' }
          persistRecord('treatment', rec, function (p) { p.treatments = (p.treatments || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-drainage-log') {
      openDialog('登记每日心包引流与防滑脱/防 PDS 核对',
        '<label class="fld"><span>日期 *</span><input name="loggedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>24 小时心包引流液量 (mL)</span><input name="dailyDrainageMl" type="number" step="1"></label>' +
        '<label class="fld"><span>引流液性状</span><input name="fluidAppearanceText" placeholder="如：淡血性浆液 / 暗红血性"></label>' +
        '<label class="fld"><span>首次减压限速防 PDS 执行记录</span><input name="initialRateLimitNote" placeholder="如：按医嘱分段夹闭限速，未超速放液"></label>' +
        '<label class="fld"><span>管路固定防滑脱扭曲核对（禁自行拔管）</span><input name="catheterFixationNote" placeholder="如：贴膜干燥无移位、引流袋低于心脏平面"></label>',
        function (v) {
          var rec = { loggedOn: v.loggedOn || today, dailyDrainageMl: v.dailyDrainageMl !== '' ? Number(v.dailyDrainageMl) : null, fluidAppearanceText: v.fluidAppearanceText || '', initialRateLimitNote: v.initialRateLimitNote || '', catheterFixationNote: v.catheterFixationNote || '', org: '患者自录' }
          persistRecord('drainage', rec, function (p) { p.drainageLogs = [rec].concat(p.drainageLogs || []) })
        })
      return
    }

    if (act === 'add-beck-log') {
      openDialog('登记 Beck 三联征与血流动力学红旗',
        '<label class="fld"><span>日期 *</span><input name="loggedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>收缩压 SBP (mmHg)</span><input name="sbpMmhg" type="number" step="1"></label>' +
        '<label class="fld"><span>舒张压 DBP (mmHg)</span><input name="dbpMmhg" type="number" step="1"></label>' +
        '<label class="fld"><span>静息心率 HR (bpm)</span><input name="restingHr" type="number" step="1"></label>' +
        '<label class="fld"><span>指脉氧 SpO₂ (%)</span><input name="spo2Pct" type="number" step="0.1"></label>' +
        '<label class="fld"><span>呼吸频率 RR (次/分)</span><input name="respRate" type="number" step="1"></label>' +
        '<label class="fld"><span>Beck 三联征观察（低血压/颈静脉怒张/心音遥远）</span><input name="beckSignsNote"></label>' +
        '<label class="fld"><span>奇脉与呼吸困难观察</span><input name="paradoxusDyspneaNote"></label>',
        function (v) {
          var sbp = v.sbpMmhg !== '' ? Number(v.sbpMmhg) : null
          var dbp = v.dbpMmhg !== '' ? Number(v.dbpMmhg) : null
          var pp = (sbp != null && dbp != null) ? (sbp - dbp) : null
          var rec = { loggedOn: v.loggedOn || today, sbpMmhg: sbp, dbpMmhg: dbp, pulsePressureMmhg: pp, restingHr: v.restingHr !== '' ? Number(v.restingHr) : null, spo2Pct: v.spo2Pct !== '' ? Number(v.spo2Pct) : null, respRate: v.respRate !== '' ? Number(v.respRate) : null, beckSignsNote: v.beckSignsNote || '', paradoxusDyspneaNote: v.paradoxusDyspneaNote || '', org: '患者自录' }
          persistRecord('beck', rec, function (p) { p.beckLogs = [rec].concat(p.beckLogs || []) })
        })
      return
    }

    if (act === 'add-instillation-log') {
      openDialog('登记心包腔内灌注或心包开窗术随访',
        '<label class="fld"><span>日期 *</span><input name="loggedOn" type="date" value="' + today + '" required></label>' +
        '<label class="fld"><span>操作/术式类型</span><input name="procedureKindText" placeholder="如：心包腔内灌注 / 胸腔镜心包开窗术"></label>' +
        '<label class="fld"><span>药物方案或开窗术式原话</span><input name="agentOrWindowNote"></label>' +
        '<label class="fld"><span>NT-proBNP (pg/mL)</span><input name="ntProbnpVal" type="number" step="1"></label>' +
        '<label class="fld"><span>超敏 CRP (mg/L)</span><input name="crpVal" type="number" step="0.1"></label>' +
        '<label class="fld"><span>症状缓解与心超对照原话</span><input name="symptomReliefNote"></label>',
        function (v) {
          var rec = { loggedOn: v.loggedOn || today, procedureKindText: v.procedureKindText || '', agentOrWindowNote: v.agentOrWindowNote || '', ntProbnpVal: v.ntProbnpVal !== '' ? Number(v.ntProbnpVal) : null, crpVal: v.crpVal !== '' ? Number(v.crpVal) : null, symptomReliefNote: v.symptomReliefNote || '', org: '患者自录' }
          persistRecord('instillation', rec, function (p) { p.instillationLogs = [rec].concat(p.instillationLogs || []) })
        })
      return
    }

    if (act === 'save-trial') {
      var nctId = el.getAttribute('data-nct')
      if (!nctId) return
      var exists = (prof.savedTrials || []).some(function (s) { return s.nctId === nctId })
      if (exists) { showToast(nctId + ' 已在待问收藏清单中'); return }
      var rec = {
        nctId: nctId,
        recordId: 'CTGOV:' + nctId,
        tierLabel: el.getAttribute('data-tier') || '部分对得上',
        matchedCount: Number(el.getAttribute('data-ok') || 0),
        checkedCount: Number(el.getAttribute('data-m') || 0),
        unknownCount: Number(el.getAttribute('data-unk') || 1),
        statusNote: '登记状态，未核实'
      }
      prof.savedTrials = (prof.savedTrials || []).concat([rec])
      render()
      showToast('已收藏 ' + nctId + ' 到复诊待问')
      return
    }

    if (act === 'add-visit-prep') {
      openDialog('新增复诊待问问题',
        '<label class="fld"><span>问题内容 *</span><textarea name="content" rows="3" required placeholder="输入下次复诊想问医生的问题（如拔管阈值、灌注或开窗时机）"></textarea></label>' +
        '<label class="fld"><span>关联来源</span><input name="sourceRef" placeholder="如：每日引流低于 25 mL 核对 / 暗区复查"></label>',
        function (v) {
          var rec = { kind: 'question', content: v.content.trim(), sourceRef: v.sourceRef || '患者整理', addedOn: today, answeredOn: null, selectedForExport: true }
          persistRecord('visit_prep', rec, function (p) { p.visitPrep = (p.visitPrep || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-feeling') {
      openDialog('写一条私密感受（严格三出口隔离）',
        '<label class="fld"><span>主题</span><input name="topic" placeholder="如：夜间留管休息担忧或复查前心情"></label>' +
        '<label class="fld"><span>内容 *</span><textarea name="body" rows="3" required></textarea></label>',
        function (v) {
          var rec = { kind: 'feel', notedOn: today, topic: v.topic || '私密随记', body: v.body.trim(), author: '患者', private: true }
          persistRecord('feeling', rec, function (p) { p.feelings = [rec].concat(p.feelings || []) })
        })
      return
    }

    if (act === 'add-med') {
      openDialog('登记在用药物',
        '<label class="fld"><span>药物名称 *</span><input name="name" required></label>' +
        '<label class="fld"><span>医嘱用法原话</span><input name="schedule" placeholder="如：依医嘱规律服用"></label>' +
        '<label class="fld"><span>备注</span><input name="note"></label>',
        function (v) {
          var rec = { name: v.name.trim(), schedule: v.schedule || '', since: today, note: v.note || '' }
          persistRecord('med', rec, function (p) { p.meds = (p.meds || []).concat([rec]) })
        })
      return
    }

    if (act === 'add-doc') {
      openDialog('登记资料原件',
        '<label class="fld"><span>文件名称 *</span><input name="name" required placeholder="如：2026-11-28_心超复查原件.pdf"></label>' +
        '<label class="fld"><span>资料类型</span><input name="docType" value="检查报告原件"></label>',
        function (v) {
          var rec = { name: v.name.trim(), docType: v.docType || '检查报告原件', docDate: today, state: '已登记' }
          persistRecord('doc', rec, function (p) { p.docs = [rec].concat(p.docs || []) })
        })
      return
    }

    if (act === 'add-hospital') {
      openDialog('登记就诊医院',
        '<label class="fld"><span>医院名称 *</span><input name="name" required></label>' +
        '<label class="fld"><span>科室</span><input name="dept" placeholder="如：肿瘤内科 / 心内科 / 胸外科"></label>' +
        '<label class="fld"><span>门诊/急诊联络备忘</span><input name="contact"></label>',
        function (v) {
          var rec = { name: v.name.trim(), dept: v.dept || '', contact: v.contact || '' }
          prof.hospitals = (prof.hospitals || []).concat([rec])
          render()
          if (window.TAMPO_LIVE_API) {
            fetch((window.TAMPO_API_BASE || '') + '/api/hospitals', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ profileKey: prof.id, name: rec.name, dept: rec.dept, contact: rec.contact })
            }).catch(function () {})
          }
          showToast('已登记就诊医院')
        })
      return
    }

    if (act === 'run-local-extract') {
      var txt = ($('#local-import-text') && $('#local-import-text').value) || ''
      if (!txt.trim()) { showToast('请先粘贴报告文本'); return }
      var found = []
      var lines = txt.split(/\r?\n/)
      var curDate = today
      lines.forEach(function (line) {
        var dm = line.match(/(\d{4}-\d{2}-\d{2})/)
        if (dm) curDate = dm[1]
        metricDefs().forEach(function (d) {
          var m = line.match(new RegExp('(?:' + d.key + '|' + shortTitleOf(d).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')\\s*[:：\\s]\\s*([+-]?\\d+(?:\\.\\d+)?)', 'i'))
          if (m) found.push({ metricCode: d.key, valueNum: Number(m[1]), unitRaw: d.unit, occurredAt: curDate, sourceText: line.trim() })
        })
      })
      state.lastImportCandidates = found
      render()
      showToast(found.length ? '本机抽取 ' + found.length + ' 条候选' : '未识别出心包填塞核心指标')
    }
  }

  function render() {
    var prof = currentProfile()
    var sel = $('#profile-select')
    if (sel) {
      sel.innerHTML = (data().profiles || []).map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (p.id === prof.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'
      }).join('')
    }
    var meta = $('#profile-meta')
    if (meta) meta.textContent = prof.tag || ''

    var nav = $('#nav')
    if (nav) {
      nav.innerHTML = NAV_ITEMS.map(function (item) {
        return '<button type="button" class="nav-btn' + (state.page === item.key ? ' active' : '') + '" data-nav="' + item.key + '"><span>' + esc(item.label) + '</span><small>' + esc(item.sub) + '</small></button>'
      }).join('')
    }

    var curNav = NAV_ITEMS[0]
    for (var i = 0; i < NAV_ITEMS.length; i++) if (NAV_ITEMS[i].key === state.page) curNav = NAV_ITEMS[i]
    if ($('#page-title')) $('#page-title').textContent = curNav.label
    if ($('#page-sub')) $('#page-sub').textContent = curNav.sub

    var curSub = state.sub[curNav.key] || curNav.subs[0].key
    var subtabs = $('#subtabs')
    if (subtabs) {
      subtabs.innerHTML = curNav.subs.map(function (s) {
        return '<button type="button" role="tab" class="subtab' + (curSub === s.key ? ' active' : '') + '" aria-selected="' + (curSub === s.key ? 'true' : 'false') + '" data-sub="' + s.key + '">' + esc(s.label) + '</button>'
      }).join('')
    }

    var main = $('#main')
    if (main) {
      if (state.page === 'dashboard') main.innerHTML = renderDashboard(prof, curSub)
      else if (state.page === 'metrics') main.innerHTML = renderMetrics(prof, curSub)
      else if (state.page === 'timeline') main.innerHTML = renderTimeline(prof, curSub)
      else if (state.page === 'treatment') main.innerHTML = renderTreatment(prof, curSub)
      else if (state.page === 'care') main.innerHTML = renderCare(prof, curSub)
      else if (state.page === 'trials') main.innerHTML = renderTrials(prof, curSub)
      else if (state.page === 'records') main.innerHTML = renderRecords(prof, curSub)
      else if (state.page === 'visits') main.innerHTML = renderVisits(prof, curSub)
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var navBtn = ev.target.closest('[data-nav]')
      if (navBtn) { state.page = navBtn.getAttribute('data-nav'); render(); return }

      var subBtn = ev.target.closest('[data-sub]')
      if (subBtn) { state.sub[state.page] = subBtn.getAttribute('data-sub'); render(); return }

      var flipCard = ev.target.closest('[data-flip]')
      if (flipCard) {
        var k = flipCard.getAttribute('data-flip')
        state.flipped[k] = !state.flipped[k]
        flipCard.classList.toggle('flipped', state.flipped[k])
        return
      }

      var dot = ev.target.closest('[data-pin-metric]')
      if (dot) {
        var mk = dot.getAttribute('data-pin-metric'), idx = Number(dot.getAttribute('data-pin-idx'))
        var def = defOf(mk), rows = labsFor(currentProfile(), mk, state.range)
        if (def && rows[idx]) {
          state.pinnedPoint = { title: shortTitleOf(def), date: rows[idx].date, value: fmtNum(rows[idx].value, def.decimals), unit: def.unit, org: rows[idx].org }
          render()
        }
        return
      }

      var actBtn = ev.target.closest('[data-action]')
      if (actBtn) { handleAction(actBtn.getAttribute('data-action'), actBtn); return }
    })

    function syncUnifiedScoreFromForm(formEl) {
      var prof = currentProfile()
      var draft = Object.assign({}, activeScoreInputs(prof))
      var fd = new FormData(formEl)
      fd.forEach(function (v, k) { draft[k] = v })
      state.scoreDraft = draft
      state.scoreSynced = false
      var area = $('#score-live-area')
      if (area) area.innerHTML = renderScoreLiveArea(draft)
      var badge = $('#score-live-badge')
      if (badge) {
        badge.className = 'tag warn'
        badge.textContent = '⚡ 实时试算中（未保存）'
      }
    }

    document.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.form && t.form.id === 'unified-score-form') {
        syncUnifiedScoreFromForm(t.form)
        return
      }
      if (t.id === 'profile-select') {
        state.profileId = t.value
        state.scoreDraft = null
        state.scoreSynced = true
        var prof = currentProfile()
        state.sel = (prof.dashKeys && prof.dashKeys.length) ? prof.dashKeys.slice() : ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG']
        state.pinnedPoint = null
        render()
      } else if (t.id === 'chart-range') {
        state.range = t.value; render()
      } else if (t.id === 'toggle-episodes') {
        state.showEpisodes = t.checked; render()
      } else if (t.hasAttribute('data-pick-metric')) {
        var k = t.getAttribute('data-pick-metric')
        var idx = state.sel.indexOf(k)
        if (t.checked && idx < 0) state.sel.push(k)
        if (!t.checked && idx >= 0) state.sel.splice(idx, 1)
        render()
      } else if (t.id === 'trial-type') { state.trialPrefs.type = t.value; render()
      } else if (t.id === 'trial-region') { state.trialPrefs.region = t.value; render()
      } else if (t.id === 'trial-subtype') { state.trialPrefs.subtype = t.value; render() }
    })

    document.addEventListener('input', function (ev) {
      var t = ev.target
      if (t.form && t.form.id === 'unified-score-form') {
        syncUnifiedScoreFromForm(t.form)
        return
      }
      if (t.id === 'voice-score-input') {
        state.voiceDraftText = t.value
        return
      }
      if (t.id === 'trial-kw') { state.trialPrefs.keyword = t.value; render() }
    })

    document.addEventListener('dragstart', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-drag-hosp]')
      if (!card) return
      state.dragHospId = card.getAttribute('data-drag-hosp')
      if (ev.dataTransfer) {
        ev.dataTransfer.effectAllowed = 'move'
        ev.dataTransfer.setData('text/plain', state.dragHospId)
      }
    })

    document.addEventListener('dragover', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-drag-hosp]')
      if (!card || !state.dragHospId) return
      ev.preventDefault()
    })

    document.addEventListener('drop', function (ev) {
      var card = ev.target.closest && ev.target.closest('[data-drag-hosp]')
      if (!card || !state.dragHospId) return
      ev.preventDefault()
      var targetId = card.getAttribute('data-drag-hosp')
      var srcId = state.dragHospId
      state.dragHospId = null
      if (!srcId || !targetId || srcId === targetId) return
      var prof = currentProfile()
      var allH = ensureEmergencyHospitals(prof)
      var srcH = null, dstH = null
      for (var i = 0; i < allH.length; i++) {
        if (allH[i].id === srcId) srcH = allH[i]
        if (allH[i].id === targetId) dstH = allH[i]
      }
      if (!srcH || !dstH || srcH.group !== dstH.group) {
        showToast('仅支持同一救治分组内拖拽调整 TOP 1-3 顺序')
        return
      }
      var grpList = allH.filter(function (h) { return h.group === srcH.group })
        .sort(function (a, b) { return Number(a.rank || 99) - Number(b.rank || 99) })
      var fromIdx = grpList.indexOf(srcH)
      var toIdx = grpList.indexOf(dstH)
      if (fromIdx < 0 || toIdx < 0) return
      grpList.splice(toIdx, 0, grpList.splice(fromIdx, 1)[0])
      grpList.forEach(function (h, idx) { h.rank = idx + 1 })
      persistRecord('emergency_hospitals', { hospitals: allH }, function () {})
    })

    if ($('#btn-theme')) $('#btn-theme').onclick = function () {
      state.themeIdx = (state.themeIdx + 1) % THEMES.length
      document.documentElement.setAttribute('data-theme', THEMES[state.themeIdx])
    }
    if ($('#btn-font')) $('#btn-font').onclick = function () {
      state.largeFont = !state.largeFont
      document.body.classList.toggle('large', state.largeFont)
    }
    if ($('#btn-menu')) $('#btn-menu').onclick = function () {
      var sb = $('#sidebar'); if (sb) sb.classList.toggle('open')
    }
    if ($('#agent-toggle')) $('#agent-toggle').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.toggle('collapsed')
    }
    if ($('#btn-agent-close')) $('#btn-agent-close').onclick = function () {
      var p = $('#agent-pane'); if (p) p.classList.add('collapsed')
    }
    if ($('#btn-agent-send')) $('#btn-agent-send').onclick = function () {
      var inp = $('#agent-input'), body = $('#agent-body')
      if (!inp || !body || !inp.value.trim()) return
      var txt = inp.value.trim()
      body.innerHTML += '<div class="agent-msg user">' + esc(txt) + '</div>' +
        '<div class="agent-msg bot">（演示模式）已收到脱敏复诊草稿；在 DSH Desktop 宿主态中，右侧将直接承接原生 AI 对话引擎。</div>'
      inp.value = ''
      body.scrollTop = body.scrollHeight
    }
    if ($('#dialog-close')) $('#dialog-close').onclick = function () { $('#dialog').close() }
    if ($('#dialog-cancel')) $('#dialog-cancel').onclick = function () { $('#dialog').close() }
  }

  window.TAMPO_APP = {
    info: APP_INFO,
    state: state,
    render: render
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindEvents()
    render()
    if (location.protocol !== 'file:' && !window.TAMPO_LIVE_API) {
      fetch('../../data/trials-2026.json').then(function (r) { return r.ok ? r.json() : null }).then(function (snap) {
        if (snap && Array.isArray(snap.studies)) {
          state.trialRecords = snap.studies
          state.trialSnapshotTotal = snap.studies.length
          if (state.page === 'trials') render()
        }
      }).catch(function () {})
    }
  })
})()


/* ── 开发版/宿主态数据源（scripts/migrate-public.mjs 注入点；原型无此块）── */
;(function () {
  var apiBase = "__API_BASE__"
  if (location.protocol === 'file:') return
  if (window.parent !== window) {
    var dieIds = ['agent-pane', 'agent-splitter', 'agent-toggle']
    for (var i = 0; i < dieIds.length; i++) {
      var dead = document.getElementById(dieIds[i])
      if (dead && dead.parentNode) dead.parentNode.removeChild(dead)
    }
  }
  window.TAMPO_API_BASE = apiBase
  fetch(apiBase + '/api/bootstrap').then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status)
    return r.json()
  }).then(function (b) {
    if (!b || !Array.isArray(b.profiles) || !b.profiles.length || b.TODAY == null) throw new Error('bootstrap 形状不符')
    window.TAMPO_LIVE_API = true
    window.DEMO_DATA.TODAY = b.TODAY
    window.DEMO_DATA.profiles = b.profiles
    if (Array.isArray(b.METRIC_DEFS) && b.METRIC_DEFS.length) window.DEMO_DATA.METRIC_DEFS = b.METRIC_DEFS
    if (Array.isArray(b.METRIC_GROUPS) && b.METRIC_GROUPS.length) window.DEMO_DATA.METRIC_GROUPS = b.METRIC_GROUPS
    var app = window.TAMPO_APP
    if (app && app.render) {
      app.state.profileId = b.profiles[0].id
      app.render()
    }
  }).catch(function (e) {
    console.warn('[tampopal] bootstrap 不可用，继续使用演示数据：', String((e && e.message) || e))
  })
  fetch(apiBase + '/api/trials').then(function (r) {
    return r.ok ? r.json() : null
  }).then(function (t) {
    if (t && Array.isArray(t.records) && t.records.length && window.TAMPO_APP) {
      window.TAMPO_APP.state.trialRecords = t.records
      if (t.total) window.TAMPO_APP.state.trialSnapshotTotal = t.total
      if (window.TAMPO_APP.state.page === 'trials') window.TAMPO_APP.render()
    }
  }).catch(function () {})
})()
