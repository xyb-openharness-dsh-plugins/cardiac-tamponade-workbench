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
    { key: 'treatment', label: '穿刺灌注开窗', sub: '置管引流/腔内灌注/开窗泳道', subs: [{ key: 'procedures', label: '穿刺/灌注/开窗历程' }, { key: 'tamponade_record', label: '心包填塞与 Beck 原话' }, { key: 'echo', label: '经胸心超暗区追踪' }] },
    { key: 'care', label: '双红线专护', sub: '引流限速防PDS/Beck体征/灌注开窗', subs: [{ key: 'drainage', label: '引流防滑脱与首次限速防 PDS' }, { key: 'beck', label: 'Beck 三联征与奇脉红旗' }, { key: 'instillation', label: '腔内灌注与开窗随访' }] },
    { key: 'trials', label: '临床研究', sub: '恶性心包积液研究粗筛（22 项）', subs: [{ key: 'match', label: '临床研究粗筛对照' }, { key: 'saved', label: '已收藏待问' }] },
    { key: 'records', label: '资料与报告', sub: '心超/细胞学/用药/本机抽取', subs: [{ key: 'docs', label: '报告与原件' }, { key: 'meds', label: '在用药物' }, { key: 'hospitals', label: '就诊医院' }, { key: 'import', label: '本机文本抽取' }] },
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
    lastImportCandidates: []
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

  function renderTreatment(prof, sub) {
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

  function openDialog(title, bodyHtml, onSubmit) {
    var dlg = $('#dialog'), t = $('#dialog-title'), b = $('#dialog-body'), form = $('#dialog-form')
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
            tamponadeRecord: {}, echoAssessments: [], treatments: [], labs: [], drainageLogs: [], beckLogs: [], instillationLogs: [], meds: [], visitPrep: [], feelings: [], reports: [], docs: [], hospitals: [], savedTrials: []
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

    document.addEventListener('change', function (ev) {
      var t = ev.target
      if (t.id === 'profile-select') {
        state.profileId = t.value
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
      if (ev.target.id === 'trial-kw') { state.trialPrefs.keyword = ev.target.value; render() }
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
