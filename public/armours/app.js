(function () {
  'use strict';

  const DATA = window.ARMOUR_CATALOG || { meta: {}, packs: [], sets: [], parts: [] };
  const ROSTERS = window.ROSTERS_DATA || { yuanmo: null, shaosong: null };

  const THEME_KEY = 'twm_armours_theme_v1';
  const CURATION_KEY = 'twm_sy_curation_v1';       // { [armourId]: { ym: bool, ss: bool, discard: bool, tiers: [1..6], roles: [] } }
  const REPLACE_KEY = 'twm_sy_replacements_v1';    // { "yuanmo:Z3": { armourId, note } }

  const TIER_META = {
    1: { label: 'T1 · 乡兵民壮 / 基层炮灰', short: '乡兵民壮', cls: 't1' },
    2: { label: 'T2 · 城守常规 / 基础营兵', short: '城守常规', cls: 't2' },
    3: { label: 'T3 · 骨干正兵 / 制式主力', short: '骨干正兵', cls: 't3' },
    4: { label: 'T4 · 精锐主力 / 战阵核心', short: '精锐主力', cls: 't4' },
    5: { label: 'T5 · 最高顶阶 / 王牌亲军（取消 T6）', short: '顶阶王牌', cls: 't5' },
  };
  const LANE_KEYS = ['1', '2', '3', '4', '5', 'GEN'];

  const ATTR_ZH = {
    hide_forest: '林地隐藏',
    hide_scrub: '灌木隐藏',
    guerrilla_deploy: '先锋部署',
    charge_negation_vs_large: '抵消大型冲锋',
    charge_negation_vs_all: '抵消全冲锋',
    charge_reflect_vs_large: '反制大型冲锋',
    charge_reflect_vs_all: '反制全冲锋',
    scare: '惊骇敌人',
    causes_fear: '引发恐惧',
    causes_terror: '引发惊恐',
    immune_to_psychology: '免疫心理',
    encourage: '鼓舞友军',
    fatigue_immune: '免疫疲劳',
    strider: '地形适应',
    snipe: '隐匿射击',
    fire_whilst_moving: '移动射击',
    unbreakable: '死战不退',
    disciplined: '军纪严明',
    resistant_to_fatigue: '耐疲劳',
    vanguard: '先锋部署',
    stalk: '潜行',
    expert_charge_defence: '精锐防冲锋',
  };

  const ABIL_ZH = {
    fm_shield_wall: '盾墙阵',
    fm_spear_wall: '矛墙阵',
    fm_pike_wall: '长枪阵',
    fm_circle: '圆阵',
    fm_turtle: '龟甲阵',
    fm_hollow_square: '空心方阵',
    fm_loose: '散阵',
    fm_wedge: '楔形阵',
    fm_diamond: '菱形阵',
    fm_cantabrian: '游骑圆环阵',
    ab_caltrops: '铁蒺藜',
    ab_hamstring: '断筋斩马',
    ab_flaming_shot: '火箭',
    ab_poison_arrows: '毒箭',
    ab_smoke: '烟幕',
    ab_precision_shot: '精准齐射',
    ab_rapid_fire: '速射',
    ab_fire_arrow: '火箭齐射',
    ab_second_wind: '重振体能',
    ab_inspire: '奋勇鼓舞',
    ab_frenzy: '狂热冲锋',
  };

  const TRAINING_ZH = {
    rabble: '民壮乌合',
    poorly_trained: '新募初练',
    trained: '正规训练',
    highly_trained: '精锐久练',
    elite: '百战王牌',
  };

  const armourById = new Map(DATA.sets.map((s) => [s.id, s]));

  const state = {
    tab: 'sets',              // 'sets' | 'filter' | 'yuanmo' | 'shaosong' | 'parts' | 'packs'
    dynasty: 'ALL',
    source: 'ALL',
    packFilter: 'ALL',
    slotFilter: 'ALL',
    search: '',
    compact: false,
    limit: 60,
    flipped: new Set(),
    // Curation (Model Filter) sub-filters — unified for 元末+绍宋
    curStatus: 'unassigned',  // 'unassigned' | 'ALL' | 'assigned' | 'discard'
    dragPayload: null,        // { aid, fromTier: number|null|'discard' }
    // Roster sub-page state (per mod)
    rosterCamp: { yuanmo: 'ALL', shaosong: 'ALL' },
    rosterFaction: { yuanmo: 'ALL', shaosong: 'ALL' },
    rosterScope: { yuanmo: 'ALL', shaosong: 'ALL' }, // 'ALL' | 'exclusive' | 'replaced' | 'pending'
    rosterShowFrontier: { yuanmo: false, shaosong: false }, // hide frontier lines by default!
    rosterView: { yuanmo: 'tiers', shaosong: 'tiers' }, // 'tiers' | 'lines'
    rosterSearch: { yuanmo: '', shaosong: '' },
    // Persistent user data
    curation: {},
    replacements: {},
    // Lightbox & Line Modal state
    lightboxList: [],
    lightboxIdx: -1,
    activeLineModal: null,    // { modKey, lineId, unitIdx, pickerMode: 'matched' | 'mod' | 'all', pickerSearch: '', pickerTier: 'ALL' }
  };

  // Load persisted settings
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
    const savedCur = JSON.parse(localStorage.getItem(CURATION_KEY) || '{}');
    if (savedCur && typeof savedCur === 'object') state.curation = savedCur;
    const savedRep = JSON.parse(localStorage.getItem(REPLACE_KEY) || '{}');
    if (savedRep && typeof savedRep === 'object') state.replacements = savedRep;
  } catch {}

  // Support direct hash navigation (#sets, #filter, #yuanmo, #shaosong, #parts, #packs)
  function syncTabFromHash() {
    const h = (location.hash || '').replace(/^#/, '').toLowerCase();
    if (['sets', 'filter', 'yuanmo', 'shaosong', 'parts', 'packs'].includes(h)) {
      state.tab = h;
    }
  }
  syncTabFromHash();

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制${label || ''}：${text.length > 52 ? text.slice(0, 52) + '…' : text}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(`已复制${label || ''}`);
    }
  }

  function downloadJson(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function saveCuration() {
    try { localStorage.setItem(CURATION_KEY, JSON.stringify(state.curation)); } catch {}
    updateBadges();
  }

  function saveReplacements() {
    try { localStorage.setItem(REPLACE_KEY, JSON.stringify(state.replacements)); } catch {}
    updateBadges();
  }

  function getCur(armourId) {
    const raw = state.curation[armourId];
    if (!raw) return { selected: false, discard: false, general: false, tiers: [] };
    const tiers = Array.isArray(raw.tiers) ? raw.tiers.map(Number).filter((t) => t >= 1 && t <= 6) : [];
    const general = Boolean(raw.general);
    const selected = Boolean(raw.selected || raw.ym || raw.ss || (!raw.discard && (tiers.length > 0 || general)));
    return { selected: !raw.discard && selected, discard: Boolean(raw.discard), general: !raw.discard && general, tiers };
  }

  function setCur(armourId, patch) {
    const prev = getCur(armourId);
    const next = {
      selected: prev.selected,
      discard: prev.discard,
      general: prev.general,
      tiers: [...prev.tiers],
      ...patch,
    };
    if (next.discard) {
      next.selected = false;
      next.general = false;
      next.tiers = [];
    } else if (next.tiers.length > 0 || next.general) {
      next.selected = true;
    }
    if (!next.selected && !next.discard && !next.tiers.length && !next.general) {
      delete state.curation[armourId];
    } else {
      state.curation[armourId] = {
        selected: next.selected,
        ym: next.selected,
        ss: next.selected,
        general: next.general,
        discard: next.discard,
        tiers: [...new Set(next.tiers)].sort((a, b) => a - b),
      };
    }
    saveCuration();
  }

  function matchDynasty(dynList) {
    if (state.dynasty === 'ALL') return true;
    return Array.isArray(dynList) && dynList.includes(state.dynasty);
  }

  function countCurationStats() {
    let selected = 0, dis = 0, unassigned = 0;
    const byTier = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const s of DATA.sets) {
      const c = getCur(s.id);
      if (c.discard) {
        dis++;
      } else if (c.selected && c.tiers.length > 0) {
        selected++;
        c.tiers.forEach((t) => { byTier[t] = (byTier[t] || 0) + 1; });
      } else if (c.selected) {
        selected++;
      } else {
        unassigned++;
      }
    }
    return { selected, dis, unassigned, byTier };
  }

  function updateBadges() {
    const m = DATA.meta || {};
    const cs = countCurationStats();
    const repCnt = Object.keys(state.replacements).length;
    const ymLines = ROSTERS.yuanmo ? ROSTERS.yuanmo.lines.filter((l) => l.scope !== 'frontier').length : 0;
    const ssLines = ROSTERS.shaosong ? ROSTERS.shaosong.lines.filter((l) => l.scope !== 'frontier').length : 0;

    $('#buildMeta').textContent =
      `精选去重 ${m.total_sets || DATA.sets.length} 套主力铠甲（已移除边疆异域与换盔重复模，头盔默认随甲原配 · 元末/绍宋共用入选池）· 元末 ${ymLines} 主线 / 绍宋 ${ssLines} 主线`;
    $('#badgeSets').textContent = DATA.sets.length;
    $('#badgeFilter').textContent = `${cs.selected}/${DATA.sets.length}`;
    $('#badgeYuanmo').textContent = ymLines;
    $('#badgeShaosong').textContent = ssLines;
    $('#badgeParts').textContent = DATA.parts.length;
    $('#badgePacks').textContent = DATA.packs.length + 2;
    $('#curatedCount').textContent = cs.selected;
    $('#replaceCount').textContent = repCnt;
  }

  function getFilteredSets(forFilterPage = false) {
    const q = state.search.trim().toLowerCase();
    return DATA.sets.filter((s) => {
      if (!matchDynasty(s.dynasties)) return false;
      if (state.source !== 'ALL' && s.source !== state.source) return false;
      if (state.packFilter !== 'ALL') {
        const mp = s.pack === state.packFilter || (Array.isArray(s.all_packs) && s.all_packs.includes(state.packFilter));
        if (!mp) return false;
      }
      if (forFilterPage) {
        const c = getCur(s.id);
        if (state.curStatus === 'unassigned' && (c.selected || c.discard)) return false;
        if (state.curStatus === 'assigned' && !c.selected) return false;
        if (state.curStatus === 'discard' && !c.discard) return false;
      }
      if (q) {
        const hay = `${s.name} ${s.id} ${s.mod_name} ${s.pack} ${s.vmd} ${s.category} ${s.note}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getFilteredParts() {
    const q = state.search.trim().toLowerCase();
    return DATA.parts.filter((p) => {
      if (!matchDynasty(p.dynasties)) return false;
      if (state.slotFilter !== 'ALL' && p.slot !== state.slotFilter) return false;
      if (state.packFilter !== 'ALL' && p.pack !== state.packFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.id} ${p.mod_name} ${p.pack} ${p.slot_cn} ${p.folder}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function sourceBadgeHtml(s) {
    const srcMap = {
      extra_v4: ['src-extra', '新增包'],
      wh3: ['src-wh3', '战锤3'],
      sy_purchase: ['src-purchase', '宋元正版'],
      dyzz_keep: ['src-dyzz', '精选明甲'],
      frontier_jp: ['src-existing', s.source_label || '边疆/日本'],
    };
    const [cls, txt] = srcMap[s.source] || ['src-existing', s.source_label || '既有库'];
    return `<span class="badge ${cls}">${esc(txt)}</span>`;
  }

  function renderArmourCard(s, idx, showCurationControls) {
    const isBack = state.flipped.has(s.uid) && s.back_img;
    const imgSrc = isBack ? s.back_img : s.front_img;
    const c = getCur(s.id);
    const dynBadges = (s.dynasties || []).slice(0, 2).map((d) => `<span class="badge dyn-${esc(d)}">${esc(d)}</span>`).join('');
    const copyPayload = s.vmd || s.id;
    const copyLabel = s.vmd ? (s.vmd.endsWith('.wsmodel') ? '复制WS' : '复制VMD') : '复制ID';

    let cardCls = 'card';
    if (c.discard) cardCls += ' is-discarded';
    else if (c.selected) cardCls += ' is-curated-both';

    const curBadges = [];
    if (c.selected && (c.tiers.length || c.general)) {
      const lbls = [...c.tiers.map((t) => 'T' + t), ...(c.general ? ['将'] : [])];
      curBadges.push(`<span class="badge dyn-宋">✓ ${lbls.join('/')}</span>`);
    } else if (c.discard) curBadges.push(`<span class="badge slot">已淘汰</span>`);

    return `
      <article class="${cardCls}" data-uid="${esc(s.uid)}">
        <div class="card-media" data-open-set="${idx}">
          <img src="${esc(imgSrc)}" alt="${esc(s.name)}" loading="lazy" decoding="async">
          <div class="badges-tl">${dynBadges}${sourceBadgeHtml(s)}${curBadges.join('')}</div>
          <div class="media-acts">
            ${s.back_img ? `<button type="button" class="mini-icon-btn ${isBack ? 'active' : ''}" data-flip="${esc(s.uid)}" title="切换正/背面视角">${isBack ? '背' : '正/背'}</button>` : ''}
          </div>
        </div>
        <div class="card-body">
          <h3 class="card-title" data-open-set="${idx}">${esc(s.name)}</h3>
          <div class="card-sub" title="${esc(s.category)}">${esc(s.mod_name)} · ${esc(s.status_label)}</div>
          <div class="card-foot">
            <span class="pack-tag" title="${esc(s.pack)}">${esc(s.pack || s.id)}</span>
            <button type="button" class="copy-mini" data-copy="${esc(copyPayload)}" data-copy-lbl="${copyLabel}">${copyLabel}</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderSourceToolbar(forFilterPage) {
    const cntBySrc = { extra_v4: 0, wh3: 0, sy_purchase: 0, dyzz_keep: 0, frontier_jp: 0 };
    let totalDyn = 0;
    for (const s of DATA.sets) {
      if (!matchDynasty(s.dynasties)) continue;
      totalDyn++;
      if (cntBySrc[s.source] !== undefined) cntBySrc[s.source]++;
    }
    const packOptions = DATA.packs
      .map((pk) => `<option value="${esc(pk.pack)}" ${state.packFilter === pk.pack ? 'selected' : ''}>${esc(pk.pack)}（${esc(pk.title)}）</option>`)
      .join('');

    return `
      <div class="toolbar">
        <div class="toolbar-left">
          <div class="chip-group">
            <button type="button" class="chip ${state.source === 'ALL' ? 'active' : ''}" data-source="ALL">全部来源 (${totalDyn})</button>
            <button type="button" class="chip ${state.source === 'extra_v4' ? 'active' : ''}" data-source="extra_v4">🆕 新增装备包 (${cntBySrc.extra_v4})</button>
            <button type="button" class="chip wh3 ${state.source === 'wh3' ? 'active' : ''}" data-source="wh3">⚔️ 战锤3去重 (${cntBySrc.wh3})</button>
            <button type="button" class="chip purchase ${state.source === 'sy_purchase' ? 'active' : ''}" data-source="sy_purchase">🛒 宋元正版 (${cntBySrc.sy_purchase})</button>
            <button type="button" class="chip dyzz ${state.source === 'dyzz_keep' ? 'active' : ''}" data-source="dyzz_keep">🛡️ 精选明甲 (${cntBySrc.dyzz_keep})</button>
          </div>
        </div>
        <div class="toolbar-right">
          ${!forFilterPage ? `
            <select class="select" id="packSelect" aria-label="按资产包筛选">
              <option value="ALL">全部资产包</option>
              ${packOptions}
            </select>` : ''}
          <input type="search" class="input search" id="searchInput" placeholder="搜索铠甲名 / 模组 / ID…" value="${esc(state.search)}">
          <button type="button" class="btn sm" id="btnDensity">${state.compact ? '标准网格' : '紧凑网格'}</button>
          ${(state.source !== 'ALL' || state.packFilter !== 'ALL' || state.search || state.dynasty !== 'ALL' || (forFilterPage && (state.curStatus !== 'ALL' || state.curTier !== 'ALL')))
            ? `<button type="button" class="btn ghost sm" id="btnResetFilters">重置筛选</button>` : ''}
        </div>
      </div>
    `;
  }

  function renderSetsTab() {
    const list = getFilteredSets(false);
    state.lightboxList = list.map((s) => ({ kind: 'set', item: s }));
    const shown = list.slice(0, state.limit);

    $('#appView').innerHTML = `
      ${renderSourceToolbar(false)}
      <div class="result-meta">
        <span>当前展示 <strong class="num">${shown.length}</strong> / <strong class="num">${list.length}</strong> 套精选铠甲（已移除 HRT 精品 / v09 / 九州 / 清军 / 多余明甲与 10 模型包，保留「明·水兵 / 戚家军 / 明·边军 / 明式白银全身札甲」，并合并重复内衬与战锤重复模）</span>
        <button type="button" class="btn primary sm" data-switch-tab="filter">去模型筛选打标 (T1–T6) →</button>
      </div>
      ${shown.length === 0
        ? `<div class="empty">没有匹配的铠甲条目，请切换朝代或清空搜索词。</div>`
        : `<div class="grid ${state.compact ? 'compact' : ''}">${shown.map((s, i) => renderArmourCard(s, i, false)).join('')}</div>`}
      ${shown.length < list.length
        ? `<div class="load-more-wrap"><button type="button" class="btn primary" id="btnLoadMore">加载更多（剩余 ${list.length - shown.length} 套）</button></div>`
        : ''}
    `;
  }

  function renderFilterTab() {
    const cs = countCurationStats();
    const leftList = getFilteredSets(true);
    // Lightbox indexes ALL DATA.sets so clicking any card in left pool OR right lanes zooms seamlessly!
    state.lightboxList = DATA.sets.map((s) => ({ kind: 'set', item: s }));
    const lbIndexById = new Map(DATA.sets.map((s, i) => [s.id, i]));

    // Preserve scroll positions across drag-and-drop re-renders
    const prevLeftScroll = $('#poolScroll') ? $('#poolScroll').scrollTop : 0;
    const prevRightScroll = $('#lanesScroll') ? $('#lanesScroll').scrollTop : 0;

    const srcOpts = [
      ['ALL', '全部来源'],
      ['extra_v4', '🆕 新增装备包'],
      ['wh3', '⚔️ 战锤3去重'],
      ['sy_purchase', '🛒 宋元正版'],
      ['dyzz_keep', '🛡️ 精选明甲'],
    ];

    const leftCardsHtml = leftList.length === 0
      ? `<div class="empty" style="padding:36px 12px;">当前筛选下暂无待分配模型（可切到「全部」查看全部 ${DATA.sets.length} 套）。</div>`
      : `<div class="pool-grid">
          ${leftList.map((s) => {
            const c = getCur(s.id);
            const isBack = state.flipped.has(s.uid) && s.back_img;
            const imgSrc = isBack ? s.back_img : s.front_img;
            const lbIdx = lbIndexById.get(s.id) ?? 0;
            const cls = `drag-card ${c.discard ? 'is-discarded' : (c.selected ? 'is-assigned' : '')}`;
            return `
              <article class="${cls}" draggable="true" data-drag-aid="${esc(s.id)}" data-drag-from="pool">
                <div class="drag-card-media" data-open-set="${lbIdx}" title="拖到右侧 T1–T6 隧道，或点击放大查看正反图">
                  <img src="${esc(imgSrc)}" alt="${esc(s.name)}" loading="lazy" decoding="async">
                  <div class="badges-tl">
                    ${(c.tiers.length || c.general) ? `<span class="badge dyn-宋">${[...c.tiers.map((t) => 'T' + t), ...(c.general ? ['将'] : [])].join('/')}</span>` : sourceBadgeHtml(s)}
                  </div>
                  <div class="media-acts">
                    ${s.back_img ? `<button type="button" class="mini-icon-btn ${isBack ? 'active' : ''}" data-flip="${esc(s.uid)}" title="翻面">${isBack ? '背' : '正/背'}</button>` : ''}
                  </div>
                </div>
                <div class="drag-card-body">
                  <div class="drag-card-title" title="${esc(s.name)} · ${esc(s.mod_name)}">${esc(s.name)}</div>
                  <div class="drag-card-quick">
                    ${[1, 2, 3, 4, 5].map((t) => `<button type="button" class="qt-btn ${c.tiers.includes(t) ? 'on' : ''}" data-cur-tier="${t}" data-aid="${esc(s.id)}">T${t}</button>`).join('')}
                    <button type="button" class="qt-btn gen ${c.general ? 'on' : ''}" data-cur-gen="1" data-aid="${esc(s.id)}" title="归入将军甲">将</button>
                    <button type="button" class="qt-btn dis ${c.discard ? 'on' : ''}" data-cur-mod="discard" data-aid="${esc(s.id)}" title="淘汰">✕</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>`;

    const lanesHtml = [1, 2, 3, 4, 5].map((t) => {
      const tm = TIER_META[t];
      const inLane = DATA.sets.filter((s) => {
        const c = getCur(s.id);
        return c.selected && !c.discard && c.tiers.includes(t);
      });
      return `
        <section class="tier-lane" data-drop-tier="${t}">
          <div class="lane-label ${tm.cls}">
            <div class="lane-tier-big">T${t}</div>
            <div class="lane-tier-sub">${esc(tm.short)}</div>
            <div class="lane-tier-cnt num">${inLane.length} 套</div>
          </div>
          <div class="lane-body">
            ${inLane.length === 0
              ? `<div class="lane-empty">将左侧铠甲卡片拖放到此 T${t} 隧道（元末 & 绍宋通用）</div>`
              : inLane.map((s) => `
                  <div class="lane-card" draggable="true" data-drag-aid="${esc(s.id)}" data-drag-from="${t}" data-open-set="${lbIndexById.get(s.id) ?? 0}" title="${esc(s.name)}（可拖动换阶，点击查看大图）">
                    <img src="${esc(s.front_img)}" alt="${esc(s.name)}" loading="lazy">
                    <div class="lane-card-name">${esc(s.name)}</div>
                    <button type="button" class="lane-card-rm" data-rm-from-tier="${t}" data-aid="${esc(s.id)}" title="移出 T${t}">×</button>
                  </div>
                `).join('')}
          </div>
        </section>
      `;
    }).join('');

    const genList = DATA.sets.filter((s) => getCur(s.id).general);
    const generalLaneHtml = `
      <section class="tier-lane" data-drop-tier="GEN">
        <div class="lane-label tgen">
          <div class="lane-tier-big" style="font-size:17px;">👑 将军</div>
          <div class="lane-tier-sub">将军甲</div>
          <div class="lane-tier-cnt num">${genList.length} 套</div>
        </div>
        <div class="lane-body">
          ${genList.length === 0
            ? `<div class="lane-empty">将适合武将 / 将领穿戴的铠甲拖放到此「将军甲」通道</div>`
            : genList.map((s) => `
                <div class="lane-card" draggable="true" data-drag-aid="${esc(s.id)}" data-drag-from="GEN" data-open-set="${lbIndexById.get(s.id) ?? 0}" title="${esc(s.name)}（可拖动换阶，点击查看大图）">
                  <img src="${esc(s.front_img)}" alt="${esc(s.name)}" loading="lazy">
                  <div class="lane-card-name">${esc(s.name)}</div>
                  <button type="button" class="lane-card-rm" data-rm-from-tier="GEN" data-aid="${esc(s.id)}" title="移出将军甲">×</button>
                </div>
              `).join('')}
        </div>
      </section>
    `;

    const discardedList = DATA.sets.filter((s) => getCur(s.id).discard);
    const discardLaneHtml = `
      <section class="tier-lane discard-lane" data-drop-tier="discard">
        <div class="lane-label tdis">
          <div class="lane-tier-big" style="font-size:15px;">🗑️ 淘汰</div>
          <div class="lane-tier-cnt num">${discardedList.length} 套</div>
        </div>
        <div class="lane-body">
          ${discardedList.length === 0
            ? `<div class="lane-empty" style="min-height:60px;">不采用的模型拖到这里淘汰（随时可点 × 恢复）</div>`
            : discardedList.map((s) => `
                <div class="lane-card" style="width:68px;opacity:0.7;" draggable="true" data-drag-aid="${esc(s.id)}" data-drag-from="discard" data-open-set="${lbIndexById.get(s.id) ?? 0}" title="${esc(s.name)}">
                  <img src="${esc(s.front_img)}" alt="${esc(s.name)}" loading="lazy">
                  <div class="lane-card-name">${esc(s.name)}</div>
                  <button type="button" class="lane-card-rm" data-rm-from-tier="discard" data-aid="${esc(s.id)}" title="恢复待选">×</button>
                </div>
              `).join('')}
        </div>
      </section>
    `;

    $('#appView').innerHTML = `
      <div class="board-wrap">
        <div class="board-pane" id="poolDropZone" data-drop-tier="pool">
          <div class="pane-head">
            <div class="pane-head-row">
              <strong style="font-size:13.5px;">🛡️ 模型候选池（按住拖到右侧 T1–T5 / 将军甲）</strong>
              <div class="chip-group">
                <button type="button" class="chip ${state.curStatus === 'unassigned' ? 'active' : ''}" data-cur-status="unassigned" style="padding:3px 9px;font-size:11.5px;">未分配 (${cs.unassigned})</button>
                <button type="button" class="chip ${state.curStatus === 'ALL' ? 'active' : ''}" data-cur-status="ALL" style="padding:3px 9px;font-size:11.5px;">全部 (${DATA.sets.length})</button>
                <button type="button" class="chip ${state.curStatus === 'assigned' ? 'active' : ''}" data-cur-status="assigned" style="padding:3px 9px;font-size:11.5px;">已入阶 (${cs.selected})</button>
              </div>
            </div>
            <div class="pane-head-row">
              <select class="select" id="boardSourceSelect" style="padding:4px 8px;font-size:12px;">
                ${srcOpts.map(([k, l]) => `<option value="${k}" ${state.source === k ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
              <input type="search" class="input" id="searchInput" style="flex:1;min-width:120px;padding:4px 9px;font-size:12px;" placeholder="搜索铠甲名 / 模组…" value="${esc(state.search)}">
            </div>
          </div>
          <div class="pane-scroll" id="poolScroll">${leftCardsHtml}</div>
        </div>

        <div class="board-pane">
          <div class="pane-head">
            <div class="pane-head-row">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">🎯 T1–T5 入选阶位隧道（元末 & 绍宋共用 · 已取消 T6）</strong>
                <span class="cstat-pill" style="padding:2px 9px;font-size:11.5px;border-color:#22c55e;color:#4ade80;">已入选 ${cs.selected} 套</span>
                <span style="font-size:11px;color:var(--muted);">提示：隧道间可直接互拖改阶，按住 Shift 拖动可跨多阶复用</span>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn primary sm" id="btnExportAll">导出 JSON</button>
                <button type="button" class="btn sm" id="btnCopyCurationMd">复制摘要</button>
                <button type="button" class="btn sm" id="btnImportJson">导入</button>
                <button type="button" class="btn ghost sm" data-switch-tab="yuanmo">元末换模 →</button>
                <button type="button" class="btn ghost sm" data-switch-tab="shaosong">绍宋换模 →</button>
              </div>
            </div>
          </div>
          <div class="lanes-scroll" id="lanesScroll">
            ${lanesHtml}
            ${generalLaneHtml}
            ${discardLaneHtml}
          </div>
        </div>
      </div>
    `;

    if ($('#poolScroll')) $('#poolScroll').scrollTop = prevLeftScroll;
    if ($('#lanesScroll')) $('#lanesScroll').scrollTop = prevRightScroll;
  }

  /* ==================== Roster Sub-Pages (元末 / 绍宋) ==================== */
  function getRepKey(modKey, lineId) {
    return `${modKey}:${lineId}`;
  }

  function renderRosterLineCard(modKey, ln, tierFilter) {
    const rep = state.replacements[getRepKey(modKey, ln.id)];
    const repArmour = rep ? armourById.get(rep.armourId) : null;
    const displayImg = repArmour ? repArmour.front_img : ln.front_img;
    const tierUnits = tierFilter ? ln.units.filter((u) => u.tier === tierFilter) : ln.units;
    const shownUnits = tierUnits.length ? tierUnits : ln.units;
    const isGeneric = ln.group_type === 'generic' || ln.is_shared;

    return `
      <article class="line-card ${repArmour ? 'has-replacement' : ''}" data-open-line="${esc(ln.id)}" data-line-mod="${esc(modKey)}" data-line-tier="${tierFilter || ''}">
        <div class="line-card-media">
          <img src="${esc(displayImg)}" alt="${esc(ln.name)}" loading="lazy" decoding="async">
          <div class="badges-tl">
            <span class="badge slot">${esc(ln.camp)}</span>
            ${isGeneric ? `<span class="badge src-existing">通用线</span>` : `<span class="badge src-extra">特色线</span>`}
            ${!tierFilter ? `<span class="badge dyn-元">${esc(ln.tiers_label)}</span>` : ''}
          </div>
          ${repArmour ? `
            <img class="orig-inset" src="${esc(ln.front_img)}" alt="原模型" title="原建模">
            <div class="rep-ribbon">✓ 已换 → ${esc(repArmour.name)}</div>
          ` : ''}
        </div>
        <div class="line-card-body">
          ${ln.major_line ? `<div style="font-size:10.5px;color:var(--accent);font-weight:700;margin-bottom:2px;letter-spacing:.2px;">${isGeneric ? '🌐 ' : '⭐ '}${esc(ln.major_line)}</div>` : ''}
          <h3 class="line-card-title">
            <span>${esc(ln.name)}</span>
            <span class="line-card-code">${shownUnits.length}兵种</span>
          </h3>
          <div class="line-card-role">${esc(ln.role || ln.theme || ln.note)}</div>
          ${ln.armour_name ? `<div style="font-size:10.5px;color:var(--muted);margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(ln.armour_name)}">🛡️ ${esc(ln.armour_name)}</div>` : ''}
          <div class="line-units-chips">
            ${shownUnits.slice(0, 5).map((u) => `<span class="unit-chip">T${u.tier} ${esc(u.name)}</span>`).join('')}
            ${shownUnits.length > 5 ? `<span class="unit-chip">+${shownUnits.length - 5}</span>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  function renderRosterTab(modKey) {
    const roster = ROSTERS[modKey];
    if (!roster) {
      $('#appView').innerHTML = `<div class="empty">未加载 ${esc(modKey)} 兵种线数据。</div>`;
      return;
    }

    const camp = state.rosterCamp[modKey];
    const facId = state.rosterFaction[modKey];
    const scope = state.rosterScope[modKey];
    const showFrontier = state.rosterShowFrontier[modKey];
    const viewMode = state.rosterView[modKey];
    const q = (state.rosterSearch[modKey] || '').trim().toLowerCase();

    const hasFrontierLines = roster.lines.some((ln) => ln.scope === 'frontier');
    const activeFactions = showFrontier ? roster.factions : roster.factions.filter((f) => f.role !== 'frontier');
    const activeLines = showFrontier ? roster.lines : roster.lines.filter((ln) => ln.scope !== 'frontier');
    const camps = ['ALL', ...Array.from(new Set(activeFactions.map((f) => f.camp)))];
    const visibleFactions = camp === 'ALL' ? activeFactions : activeFactions.filter((f) => f.camp === camp);
    const selectedFaction = facId !== 'ALL' ? activeFactions.find((f) => f.id === facId) : null;

    // Precompute playable unit count per faction
    const facUnitCount = new Map();
    const facLineCount = new Map();
    for (const ln of activeLines) {
      const cnt = (ln.units || []).length;
      for (const fid of (ln.factions || [])) {
        facUnitCount.set(fid, (facUnitCount.get(fid) || 0) + cnt);
        facLineCount.set(fid, (facLineCount.get(fid) || 0) + 1);
      }
    }

    // Filter lines
    const filteredLines = activeLines.filter((ln) => {
      if (facId !== 'ALL') {
        if (!Array.isArray(ln.factions) || !ln.factions.includes(facId)) return false;
      } else if (camp !== 'ALL') {
        const campFacIds = new Set(visibleFactions.map((f) => f.id));
        const matchCamp = ln.camp === camp || (Array.isArray(ln.factions) && ln.factions.some((fid) => campFacIds.has(fid)));
        if (!matchCamp) return false;
      }
      const isGeneric = ln.group_type === 'generic' || ln.is_shared;
      if (scope === 'generic' && !isGeneric) return false;
      if (scope === 'exclusive' && isGeneric) return false;
      const hasRep = Boolean(state.replacements[getRepKey(modKey, ln.id)]);
      if (scope === 'replaced' && !hasRep) return false;
      if (scope === 'pending' && hasRep) return false;
      if (q) {
        const uHay = ln.units.map((u) => `${u.name} ${u.id} ${(u.tags || []).join(' ')}`).join(' ');
        const hay = `${ln.name} ${ln.id} ${ln.major_line || ''} ${ln.armour_name || ''} ${ln.camp} ${ln.role} ${ln.armour_id} ${uHay}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const filteredUnitTotal = filteredLines.reduce((acc, ln) => acc + (ln.units || []).length, 0);
    const modRepCount = activeLines.filter((ln) => state.replacements[getRepKey(modKey, ln.id)]).length;
    const roleTag = (r) => r === 'core' ? '⭐核心' : (r === 'main' ? '主力' : '地方');

    const facBanner = selectedFaction ? `
      <div class="faction-banner">
        <h3>
          <span>${esc(selectedFaction.name)}</span>
          <span class="badge dyn-明">${esc(selectedFaction.camp)}</span>
          <span class="badge slot">${roleTag(selectedFaction.role)} · 顶阶 T${selectedFaction.tier_cap}</span>
          <span class="badge src-existing">可用兵种线 ${filteredLines.length} 条 · 可玩兵种 ${filteredUnitTotal} 个</span>
        </h3>
        ${selectedFaction.playstyle ? `<p>${esc(selectedFaction.playstyle)}</p>` : ''}
        <div class="faction-sw">
          ${selectedFaction.strong ? `<span class="sw-strong">▲ 优势：${esc(selectedFaction.strong)}</span>` : ''}
          ${selectedFaction.weak ? `<span class="sw-weak">▼ 短板：${esc(selectedFaction.weak)}</span>` : ''}
        </div>
      </div>
    ` : '';

    let boardHtml = '';
    if (filteredLines.length === 0) {
      boardHtml = `<div class="empty">当前筛选条件下没有匹配的兵种线。</div>`;
    } else if (viewMode === 'tiers') {
      // Spread across T1..T5 horizontal bands (T6 removed in V5!)
      const bands = [];
      for (let t = 1; t <= 5; t++) {
        const linesInT = filteredLines.filter((ln) => ln.tiers.includes(t) || ln.units.some((u) => u.tier === t));
        if (!linesInT.length) continue;
        const unitCntInT = linesInT.reduce((acc, ln) => acc + ln.units.filter((u) => u.tier === t).length, 0);
        const tm = TIER_META[t];
        bands.push(`
          <section class="tier-band">
            <div class="tier-band-head">
              <div class="tier-band-title">
                <span class="tier-pill ${tm.cls}">T${t}</span>
                <span>${esc(tm.label)}</span>
              </div>
              <span style="font-size:12px;color:var(--muted);">${linesInT.length} 条兵种线 · ${unitCntInT} 个兵种</span>
            </div>
            <div class="tier-grid">
              ${linesInT.map((ln) => renderRosterLineCard(modKey, ln, t)).join('')}
            </div>
          </section>
        `);
      }
      boardHtml = bands.join('');
    } else {
      boardHtml = `<div class="tier-grid" style="padding:0;">${filteredLines.map((ln) => renderRosterLineCard(modKey, ln, null)).join('')}</div>`;
    }

    const genLineCnt = activeLines.filter((ln) => ln.group_type === 'generic' || ln.is_shared).length;
    const facLineCnt = activeLines.length - genLineCnt;

    $('#appView').innerHTML = `
      <div class="curation-banner">
        <div class="curation-stats">
          <strong style="font-size:15px;">${modKey === 'yuanmo' ? '⚔️ 元末 1360（V5 精简重制版）' : '🏹 绍宋 1127（V5 精简重制版）'}</strong>
          <span class="cstat-pill">${activeFactions.length} 势力 · ${activeLines.length} 线（通用 ${genLineCnt} / 特色 ${facLineCnt}）· ${roster.total_units} 独立兵种</span>
          <span class="cstat-pill" style="border-color:#22c55e;color:#4ade80;">T1–T5 体系（已取消 T6）· 100% 采用自选甲</span>
          ${modRepCount > 0 ? `<span class="cstat-pill" style="border-color:#f59e0b;color:#fbbf24;">已微调换模 ${modRepCount} 线</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${hasFrontierLines ? `<button type="button" class="btn sm ${showFrontier ? 'primary' : ''}" data-toggle-frontier="${esc(modKey)}">${showFrontier ? '隐藏周边外藩' : '显示周边外藩'}</button>` : ''}
          <button type="button" class="btn primary sm" data-export-rep-md="${esc(modKey)}">复制换模工单 (MD)</button>
          <button type="button" class="btn sm" id="btnExportAll">导出完整 JSON</button>
          <button type="button" class="btn ghost sm" data-switch-tab="filter">← 去甲胄筛选池</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-left">
          <div class="chip-group">
            ${camps.map((c) => `<button type="button" class="chip ${camp === c ? 'active' : ''}" data-roster-camp="${esc(c)}" data-rmod="${esc(modKey)}">${c === 'ALL' ? '全部阵营' : esc(c)}</button>`).join('')}
          </div>
        </div>
        <div class="toolbar-right">
          <select class="select" id="rosterFactionSelect" data-rmod="${esc(modKey)}" aria-label="按势力筛选">
            <option value="ALL">全部势力 (${visibleFactions.length})</option>
            ${visibleFactions.map((f) => `<option value="${esc(f.id)}" ${facId === f.id ? 'selected' : ''}>${esc(f.name)} [${esc(f.camp)} · ${roleTag(f.role)} · ${facUnitCount.get(f.id) || 0}兵种]</option>`).join('')}
          </select>
          <select class="select" id="rosterScopeSelect" data-rmod="${esc(modKey)}" aria-label="按线类型筛选">
            <option value="ALL" ${scope === 'ALL' ? 'selected' : ''}>全部兵种线</option>
            <option value="generic" ${scope === 'generic' ? 'selected' : ''}>仅看通用大线 (${genLineCnt})</option>
            <option value="exclusive" ${scope === 'exclusive' ? 'selected' : ''}>仅看势力特色线 (${facLineCnt})</option>
            <option value="replaced" ${scope === 'replaced' ? 'selected' : ''}>仅看已换模微调</option>
          </select>
          <input type="search" class="input search" id="rosterSearchInput" data-rmod="${esc(modKey)}" placeholder="搜索大线 / 兵种 / 甲胄 / Tag…" value="${esc(state.rosterSearch[modKey])}">
          <div class="chip-group">
            <button type="button" class="chip ${viewMode === 'tiers' ? 'active' : ''}" data-roster-view="tiers" data-rmod="${esc(modKey)}">T1–T5 摊开</button>
            <button type="button" class="chip ${viewMode === 'lines' ? 'active' : ''}" data-roster-view="lines" data-rmod="${esc(modKey)}">按线总览</button>
          </div>
        </div>
      </div>

      ${facBanner}

      <div class="result-meta">
        <span>点击任意兵种线卡片可查看 <strong>全部兵种数值、原版参考底版、武器、属性、技能、Tag</strong>，并可随时一键更换建模！</span>
        <span>当前匹配 <strong class="num">${filteredLines.length}</strong> 条兵种线 · <strong class="num">${filteredUnitTotal}</strong> 个兵种</span>
      </div>

      ${boardHtml}
    `;
  }

  /* ==================== Line Detail & Live Replacement Modal ==================== */
  function openLineModal(modKey, lineId, preferredTier) {
    const roster = ROSTERS[modKey];
    if (!roster) return;
    const ln = roster.lines.find((x) => x.id === lineId);
    if (!ln) return;
    let unitIdx = 0;
    if (preferredTier) {
      const found = ln.units.findIndex((u) => u.tier === Number(preferredTier));
      if (found >= 0) unitIdx = found;
    }
    state.activeLineModal = {
      modKey,
      lineId,
      unitIdx,
      pickerMode: 'matched',
      pickerSearch: '',
      pickerTier: preferredTier ? String(preferredTier) : 'ALL',
    };
    renderLineModal();
    const dlg = $('#lineDlg');
    if (!dlg.open) dlg.showModal();
  }

  function renderLineModal() {
    const m = state.activeLineModal;
    if (!m) return;
    const roster = ROSTERS[m.modKey];
    const ln = roster.lines.find((x) => x.id === m.lineId);
    if (!ln) return;
    const u = ln.units[m.unitIdx] || ln.units[0] || null;
    const repKey = getRepKey(m.modKey, ln.id);
    const rep = state.replacements[repKey];
    const repArmour = rep ? armourById.get(rep.armourId) : null;

    const facNames = (ln.factions || []).map((fid) => {
      const f = roster.factions.find((x) => x.id === fid);
      return f ? f.name : fid;
    });

    $('#lineDlgTitle').textContent = `${ln.name} (${ln.id})`;
    $('#lineDlgSub').textContent = `${roster.name} · ${ln.camp} · 阶位 ${ln.tiers_label} · 共 ${ln.units.length} 个兵种 · 适用势力：${facNames.slice(0, 6).join('、')}${facNames.length > 6 ? ` 等 ${facNames.length} 家` : ''}`;

    // Unit detail section
    let unitDetailHtml = '<div class="empty">该线暂无兵种条目</div>';
    if (u) {
      const st = u.stats || {};
      const attrChips = (u.attributes || []).map((a) => `<span class="u-tag attr" title="${esc(a)}">${esc(ATTR_ZH[a] || a)}</span>`).join('');
      const abilChips = (u.abilities || []).map((a) => `<span class="u-tag abil" title="${esc(a)}">${esc(ABIL_ZH[a] || a)}</span>`).join('');
      const tagChips = (u.tags || []).map((t) => `<span class="u-tag"># ${esc(t)}</span>`).join('');

      unitDetailHtml = `
        <div class="unit-tabs">
          ${ln.units.map((uu, i) => `
            <button type="button" class="unit-tab-btn ${i === m.unitIdx ? 'active' : ''}" data-pick-unit="${i}">
              <span class="tier-pill t${uu.tier}" style="font-size:10px;padding:1px 5px;">T${uu.tier}</span>
              ${esc(uu.name)}
            </button>
          `).join('')}
        </div>

        <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">
          <strong>${esc(u.name)}</strong>（<code>${esc(u.id)}</code>）· ${esc(u.category)} ${u.tier_why ? `· ${esc(u.tier_why)}` : ''}
        </div>

        <div class="stats-grid">
          <div class="stat-cell"><div class="sk">编制人数</div><div class="sv">${u.men || 160}</div></div>
          <div class="stat-cell"><div class="sk">护甲</div><div class="sv">${st.armour ?? '-'}</div></div>
          <div class="stat-cell"><div class="sk">近战防御</div><div class="sv">${st.melee_defence ?? '-'}</div></div>
          <div class="stat-cell"><div class="sk">士气</div><div class="sv">${st.morale ?? '-'}</div></div>
          <div class="stat-cell"><div class="sk">冲锋加成</div><div class="sv">${st.charge_bonus ?? '-'}</div></div>
          ${st.hp_per_man ? `<div class="stat-cell"><div class="sk">单人血量</div><div class="sv">${st.hp_per_man}</div></div>` : ''}
          ${st.ammo ? `<div class="stat-cell"><div class="sk">弹药</div><div class="sv">${st.ammo}</div></div>` : ''}
          <div class="stat-cell"><div class="sk">招募费用</div><div class="sv">${st.cost ?? '-'}</div></div>
          <div class="stat-cell"><div class="sk">每回合维护</div><div class="sv">${st.upkeep ?? '-'}</div></div>
          <div class="stat-cell"><div class="sk">训练度</div><div class="sv" style="font-size:12.5px;">${esc(TRAINING_ZH[st.training] || st.training || '-')}</div></div>
          ${u.campaign_cap ? `<div class="stat-cell"><div class="sk">全图限募</div><div class="sv">${u.campaign_cap} 队</div></div>` : ''}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;margin-bottom:10px;">
          <div class="stat-cell"><div class="sk">近战武器 / 副装</div><div style="margin-top:2px;">${esc(u.melee_weapon || '—')}${u.secondary ? ` + ${esc(u.secondary)}` : ''}</div></div>
          <div class="stat-cell"><div class="sk">远程武器</div><div style="margin-top:2px;">${esc(u.missile_weapon || '无')}</div></div>
          <div class="stat-cell"><div class="sk">招募途径</div><div style="margin-top:2px;">${esc(u.recruit || '常规招募')}</div></div>
          <div class="stat-cell"><div class="sk">原版参考底版</div><div style="margin-top:2px;">${esc(u.donor || '—')}</div></div>
        </div>

        ${tagChips ? `<div style="font-size:11px;color:var(--muted);margin-top:6px;">战术 Tag</div><div class="tag-row">${tagChips}</div>` : ''}
        ${attrChips ? `<div style="font-size:11px;color:var(--muted);margin-top:6px;">被动属性 (Attributes)</div><div class="tag-row">${attrChips}</div>` : ''}
        ${abilChips ? `<div style="font-size:11px;color:var(--muted);margin-top:6px;">阵型与主动技能 (Abilities)</div><div class="tag-row">${abilChips}</div>` : ''}

        <div style="margin-top:10px;font-size:12px;color:var(--muted);line-height:1.55;">
          ${u.front_back ? `<div><strong>站位：</strong>${esc(u.front_back)}</div>` : ''}
          ${u.strong_vs ? `<div><strong style="color:#4ade80;">克制：</strong>${esc(u.strong_vs)}</div>` : ''}
          ${u.weak_vs ? `<div><strong style="color:#f87171;">被克：</strong>${esc(u.weak_vs)}</div>` : ''}
          ${u.pairs_with ? `<div><strong>搭配：</strong>${esc(u.pairs_with)}</div>` : ''}
          ${u.note ? `<div><strong>备注：</strong>${esc(u.note)}</div>` : ''}
        </div>
      `;
    }

    // Linked Model Replacement Picker (unified pool for 元末 & 绍宋)
    const lineTiers = new Set(ln.tiers || []);
    const pq = (m.pickerSearch || '').trim().toLowerCase();

    const matchedPool = DATA.sets.filter((s) => {
      const c = getCur(s.id);
      if (!c.selected || c.discard) return false;
      return c.tiers.length === 0 || c.tiers.some((t) => lineTiers.has(t));
    });
    const modPool = DATA.sets.filter((s) => {
      const c = getCur(s.id);
      return c.selected && !c.discard;
    });
    const allPool = DATA.sets.filter((s) => !getCur(s.id).discard);

    let activeMode = m.pickerMode;
    let candidates = activeMode === 'matched' ? matchedPool : (activeMode === 'mod' ? modPool : allPool);
    if (pq) {
      candidates = candidates.filter((s) => `${s.name} ${s.id} ${s.mod_name} ${s.category}`.toLowerCase().includes(pq));
    }

    $('#lineDlgBody').innerHTML = `
      <div class="line-detail-grid">
        <div>
          <div class="line-section">
            <h4>
              <span>📋 兵种线定位与特色</span>
              <code style="font-size:11px;color:var(--muted);">原甲: ${esc(ln.armour_id || '—')}</code>
            </h4>
            ${ln.theme ? `<div style="font-weight:700;color:var(--accent);margin-bottom:4px;font-size:13.5px;">${esc(ln.theme)}</div>` : ''}
            <div style="font-size:12.5px;color:var(--muted);line-height:1.55;">
              ${esc(ln.niche || ln.role || ln.note)}
              ${ln.combo ? `<div style="margin-top:6px;"><strong>机制组合：</strong>${esc(ln.combo)}</div>` : ''}
              ${ln.vmd ? `<div style="margin-top:6px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><span>实模 VMD：</span><code style="font-size:11px;">${esc(ln.vmd)}</code><button type="button" class="copy-mini" data-copy="${esc(ln.vmd)}" data-copy-lbl="VMD路径">复制</button></div>` : ''}
            </div>
          </div>

          <div class="line-section">
            <h4><span>⚔️ 兵种列表与具体数值（点击切换查看）</span></h4>
            ${unitDetailHtml}
          </div>
        </div>

        <div>
          <div class="line-section">
            <h4>
              <span>🔗 联动换模（对照预览）</span>
              ${repArmour ? `<button type="button" class="btn ghost sm" id="btnClearLineRep">撤销换模</button>` : ''}
            </h4>
            <div class="compare-box">
              <div class="compare-slot">
                <div class="clbl">当前在用实模</div>
                <img src="${esc(ln.front_img)}" alt="当前建模">
                <div class="cname">${esc(ln.armour_id || ln.name)}</div>
              </div>
              <div class="compare-slot ${repArmour ? 'new-slot' : ''}">
                <div class="clbl">${repArmour ? '✓ 拟更换新甲' : '尚未指定新甲'}</div>
                ${repArmour
                  ? `<img src="${esc(repArmour.front_img)}" alt="${esc(repArmour.name)}"><div class="cname">${esc(repArmour.name)}</div>`
                  : `<div style="aspect-ratio:3/4;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:12px;padding:12px;">点击下方任意候选铠甲即可一键指定替换</div>`}
              </div>
            </div>

            <div class="chip-group" style="margin-bottom:8px;">
              <button type="button" class="chip ${activeMode === 'matched' ? 'active' : ''}" data-picker-mode="matched">🎯 本阶位隧道 (${matchedPool.length})</button>
              <button type="button" class="chip ${activeMode === 'mod' ? 'active' : ''}" data-picker-mode="mod">📌 全部已入选 (${modPool.length})</button>
              <button type="button" class="chip ${activeMode === 'all' ? 'active' : ''}" data-picker-mode="all">🛡️ 全部精选 (${allPool.length})</button>
            </div>

            <div style="display:flex;gap:6px;margin-bottom:10px;">
              <input type="search" class="input" id="pickerSearchInput" style="flex:1;" placeholder="筛选候选新甲名称/来源…" value="${esc(m.pickerSearch)}">
            </div>

            ${candidates.length === 0 ? `
              <div class="empty" style="padding:20px;font-size:12.5px;">
                ${activeMode !== 'all'
                  ? `你还没有在「🎯 模型筛选打标」里把铠甲拖进 ${ln.tiers_label} 隧道。<br><br><button type="button" class="btn primary sm" data-picker-mode="all">先从全部 ${allPool.length} 套精选中直接挑选</button>`
                  : '没有匹配的候选铠甲。'}
              </div>
            ` : `
              <div class="picker-grid">
                ${candidates.slice(0, 60).map((s) => {
                  const c = getCur(s.id);
                  const isSel = repArmour && repArmour.id === s.id;
                  return `
                    <div class="pick-card ${isSel ? 'selected' : ''}" data-assign-armour="${esc(s.id)}" title="点击指定为「${esc(ln.name)}」的新建模">
                      <img src="${esc(s.front_img)}" alt="${esc(s.name)}" loading="lazy">
                      <div class="pick-card-info">
                        <div class="pick-card-name">${esc(s.name)}</div>
                        <div class="pick-card-tiers">
                          ${c.tiers.length ? c.tiers.map((t) => `<span class="mini-t">T${t}</span>`).join('') : `<span style="color:var(--muted);font-size:10px;">${esc(s.source_label)}</span>`}
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  }

  /* ==================== Parts & Packs Tabs ==================== */
  function renderPartCard(p, idx) {
    const uid = `part__${p.uid}`;
    const isBack = state.flipped.has(uid) && p.back_img;
    const imgSrc = isBack ? p.back_img : p.front_img;
    const dynBadges = (p.dynasties || []).slice(0, 1).map((d) => `<span class="badge dyn-${esc(d)}">${esc(d)}</span>`).join('');
    return `
      <article class="card" data-uid="${esc(uid)}">
        <div class="card-media square" data-open-part="${idx}">
          <img src="${esc(imgSrc)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
          <div class="badges-tl">${dynBadges}<span class="badge slot">${esc(p.slot_cn)}</span></div>
          <div class="media-acts">
            ${p.back_img ? `<button type="button" class="mini-icon-btn ${isBack ? 'active' : ''}" data-flip="${esc(uid)}">${isBack ? '背' : '正/背'}</button>` : ''}
          </div>
        </div>
        <div class="card-body">
          <h3 class="card-title" data-open-part="${idx}">${esc(p.name)}</h3>
          <div class="card-sub">${esc(p.mod_name)} · <span class="num">${p.faces || 0}</span>面</div>
          <div class="card-foot">
            <span class="pack-tag">${esc(p.pack || p.folder)}</span>
            <button type="button" class="copy-mini" data-copy="${esc(p.id)}" data-copy-lbl="散件ID">复制ID</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderPartsTab() {
    const list = getFilteredParts();
    state.lightboxList = list.map((p) => ({ kind: 'part', item: p }));
    const shown = list.slice(0, state.limit);
    const slots = [['ALL', '全部部位'], ['HeadArmor', '头盔'], ['BodyArmor', '身甲'], ['Cape', '肩披/罩袍'], ['HandArmor', '护臂'], ['LegArmor', '腿甲/战靴'], ['HorseHarness', '战马具装']];
    const slotCounts = {};
    for (const p of DATA.parts) {
      if (!matchDynasty(p.dynasties)) continue;
      slotCounts[p.slot] = (slotCounts[p.slot] || 0) + 1;
      slotCounts.ALL = (slotCounts.ALL || 0) + 1;
    }
    $('#appView').innerHTML = `
      <div class="toolbar">
        <div class="toolbar-left">
          <div class="chip-group">
            ${slots.map(([k, lbl]) => `<button type="button" class="chip ${state.slotFilter === k ? 'active' : ''}" data-slot="${k}">${lbl} (${slotCounts[k] || 0})</button>`).join('')}
          </div>
        </div>
        <div class="toolbar-right">
          <input type="search" class="input search" id="searchInput" placeholder="搜索散件名 / 头盔 / 身甲…" value="${esc(state.search)}">
        </div>
      </div>
      <div class="grid ${state.compact ? 'compact' : ''}">${shown.map((p, i) => renderPartCard(p, i)).join('')}</div>
      ${shown.length < list.length ? `<div class="load-more-wrap"><button type="button" class="btn primary" id="btnLoadMore">加载更多（剩余 ${list.length - shown.length} 件）</button></div>` : ''}
    `;
  }

  function renderPacksTab() {
    const packCards = DATA.packs.map((pk) => {
      const setsInPack = DATA.sets.filter((s) => s.source === 'extra_v4' && (s.pack === pk.pack || (s.all_packs || []).includes(pk.pack)));
      const partsInPack = DATA.parts.filter((p) => p.pack === pk.pack);
      const thumbs = (setsInPack.length ? setsInPack : partsInPack).slice(0, 4);
      return `
        <article class="pack-card">
          <div class="pack-card-head">
            <div><h3>${esc(pk.title)}</h3><div class="pack-filename">${esc(pk.pack)}</div></div>
            <span class="badge dyn-${esc(pk.dynasty)}">${esc(pk.dynasty)}</span>
          </div>
          <div class="pack-stats">
            <div class="stat-box"><strong class="num">${pk.size_mb}</strong><span>体积 MB</span></div>
            <div class="stat-box"><strong class="num">${setsInPack.length}</strong><span>留用整套</span></div>
            <div class="stat-box"><strong class="num">${partsInPack.length}</strong><span>留用散件</span></div>
            <div class="stat-box"><strong class="num">${pk.dds_count}</strong><span>PBR DDS</span></div>
          </div>
          <div class="pack-thumbs">${thumbs.map((t) => `<img src="${esc(t.front_img)}" alt="${esc(t.name)}" loading="lazy">`).join('')}</div>
          <button type="button" class="btn primary sm" data-jump-pack="${esc(pk.pack)}">浏览本包全部 ${setsInPack.length} 套 →</button>
        </article>
      `;
    }).join('');

    const pools = [
      { src: 'wh3', title: '⚔️ 战锤 3 授权甲胄（已按身甲去重）', sub: `已剔除 ${DATA.meta.wh3_dupes_removed || 72} 套换盔/重复项，保留独立身甲 + 默认原配头盔`, badge: 'src-wh3', lbl: '战锤3' },
      { src: 'sy_purchase', title: '🛒 购买·宋元金辽夏正版甲胄', sub: '宋步人甲/乌锤甲/背嵬甲/辽铁林军/金铁浮图/西夏瘊子甲/元铁网重甲', badge: 'src-purchase', lbl: '宋元正版' },
    ];
    const poolCards = pools.map((pl) => {
      const items = DATA.sets.filter((s) => s.source === pl.src);
      return `
        <article class="pack-card">
          <div class="pack-card-head">
            <div><h3>${esc(pl.title)}</h3><div class="pack-filename">${esc(pl.sub)}</div></div>
            <span class="badge ${pl.badge}">${esc(pl.lbl)}</span>
          </div>
          <div class="pack-thumbs">${items.slice(0, 4).map((t) => `<img src="${esc(t.front_img)}" alt="${esc(t.name)}" loading="lazy">`).join('')}</div>
          <button type="button" class="btn primary sm" data-jump-source="${esc(pl.src)}">浏览全部 ${items.length} 套 →</button>
        </article>
      `;
    }).join('');

    $('#appView').innerHTML = `
      <h2 class="section-h">🆕 新增三国原生装备包（留用唐/宋/元 + 明水兵/戚家军/明边军）</h2>
      <div class="packs-grid">${packCards}</div>
      <h2 class="section-h">⚔️ 既有库留用实模池（已移除 HRT/v09/九州/清军/多余明甲与 10 模型包）</h2>
      <div class="packs-grid">${poolCards}</div>
    `;
  }

  /* ==================== Armour Lightbox ==================== */
  function openLightbox(idx) {
    if (idx < 0 || idx >= state.lightboxList.length) return;
    state.lightboxIdx = idx;
    renderLightbox();
    const dlg = $('#lightboxDlg');
    if (!dlg.open) dlg.showModal();
  }

  function renderLightbox() {
    const entry = state.lightboxList[state.lightboxIdx];
    if (!entry) return;
    const isSet = entry.kind === 'set';
    const it = entry.item;
    $('#dlgTitle').textContent = it.name;
    $('#dlgSub').textContent = isSet
      ? `${it.source_label} · ${it.mod_name} · 朝代：${(it.dynasties || []).join('/')} · ${state.lightboxIdx + 1}/${state.lightboxList.length}`
      : `散件 · ${it.slot_cn} · ${it.mod_name} · ${state.lightboxIdx + 1}/${state.lightboxList.length}`;

    const c = isSet ? getCur(it.id) : null;
    const curBar = isSet ? `
      <div class="line-section" style="margin-bottom:12px;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
          <div class="curate-row">
            <strong style="font-size:12px;margin-right:4px;">快捷归入阶位（元末/绍宋共用）：</strong>
            ${[1, 2, 3, 4, 5, 6].map((t) => `<button type="button" class="curate-btn tier-btn ${c.tiers.includes(t) ? 'on' : ''}" data-cur-tier="${t}" data-aid="${esc(it.id)}">T${t}</button>`).join('')}
            <button type="button" class="curate-btn qt-btn gen ${c.general ? 'on' : ''}" style="padding:3px 8px;font-size:11px;" data-cur-gen="1" data-aid="${esc(it.id)}">👑 将军甲</button>
          </div>
          <div class="curate-row">
            <button type="button" class="curate-btn mod-dis ${c.discard ? 'on' : ''}" data-cur-mod="discard" data-aid="${esc(it.id)}">${c.discard ? '✕ 已淘汰（点此恢复）' : '淘汰此甲'}</button>
          </div>
        </div>
      </div>
    ` : '';

    const viewsHtml = `
      <div class="dlg-views">
        <div class="dlg-view-card"><span class="view-lbl">正面实模渲染</span><img src="${esc(it.front_img)}" alt="${esc(it.name)} 正面"></div>
        ${it.back_img ? `<div class="dlg-view-card"><span class="view-lbl">背面实模渲染</span><img src="${esc(it.back_img)}" alt="${esc(it.name)} 背面"></div>` : ''}
      </div>
    `;
    const metaHtml = `
      <div class="dlg-meta-grid">
        <div class="meta-item"><div class="meta-k">所属资产包（Pack）</div><div class="meta-v"><code>${esc(it.pack || '—')}</code>${it.pack ? `<button type="button" class="copy-mini" data-copy="${esc(it.pack)}" data-copy-lbl="Pack">复制</button>` : ''}</div></div>
        <div class="meta-item"><div class="meta-k">资产 ID</div><div class="meta-v"><code>${esc(it.id)}</code><button type="button" class="copy-mini" data-copy="${esc(it.id)}" data-copy-lbl="ID">复制</button></div></div>
        ${isSet && it.vmd ? `<div class="meta-item" style="grid-column:1/-1;"><div class="meta-k">${it.vmd.endsWith('.wsmodel') ? 'WSMODEL 路径' : 'VMD 路径'}</div><div class="meta-v"><code>${esc(it.vmd)}</code><button type="button" class="copy-mini" data-copy="${esc(it.vmd)}" data-copy-lbl="路径">复制</button></div></div>` : ''}
        ${isSet && it.note ? `<div class="meta-item" style="grid-column:1/-1;"><div class="meta-k">说明</div><div class="meta-v"><span>${esc(it.note)}</span></div></div>` : ''}
      </div>
    `;
    $('#dlgBody').innerHTML = `${curBar}${viewsHtml}${metaHtml}`;
  }

  /* ==================== Export Helpers ==================== */
  function exportFullPlanJson() {
    const payload = {
      exported_at: new Date().toISOString(),
      curation: state.curation,
      replacements: state.replacements,
    };
    downloadJson(`yuanmo_shaosong_armour_plan_${new Date().toISOString().slice(0, 10)}.json`, payload);
    showToast('已导出打标与换模方案 JSON');
  }

  function copyCurationMarkdown() {
    const lines = ['# 元末 / 绍宋 通用入选铠甲阶位表（T1–T6）'];
    for (let t = 1; t <= 6; t++) {
      const hit = DATA.sets.filter((s) => {
        const c = getCur(s.id);
        return c.selected && !c.discard && c.tiers.includes(t);
      });
      if (hit.length) {
        lines.push('', `## T${t} · ${TIER_META[t].short} (${hit.length}套)`);
        hit.forEach((s) => lines.push(`- ${s.name} (\`${s.id}\` | ${s.pack})`));
      }
    }
    const genHit = DATA.sets.filter((s) => getCur(s.id).general);
    if (genHit.length) {
      lines.push('', `## 👑 将军甲 (${genHit.length}套)`);
      genHit.forEach((s) => lines.push(`- ${s.name} (\`${s.id}\` | ${s.pack})`));
    }
    copyText(lines.join('\n'), 'T1-T6及将军甲入选摘要');
  }

  function copyReplacementsMarkdown(modKey) {
    const roster = ROSTERS[modKey];
    if (!roster) return;
    const lines = [`# ${roster.name} 兵种线换模工单`];
    let cnt = 0;
    for (const ln of roster.lines) {
      const rep = state.replacements[getRepKey(modKey, ln.id)];
      if (!rep) continue;
      const a = armourById.get(rep.armourId);
      cnt++;
      lines.push(`${cnt}. **[${ln.id}] ${ln.name}** (${ln.tiers_label})：原 \`${ln.armour_id || '-'}\` → 新 **${a ? a.name : rep.armourId}** (\`${rep.armourId}\` | Pack: \`${a ? a.pack : '-'}\` | Path: \`${a ? a.vmd : '-'}\`)`);
    }
    if (!cnt) {
      showToast('本 Mod 尚未指定任何换模方案');
      return;
    }
    copyText(lines.join('\n'), `${roster.name}换模工单`);
  }

  /* ==================== Master Render & Events ==================== */
  function render() {
    document.querySelectorAll('#dynSwitch button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.dyn === state.dynasty));
    });
    document.querySelectorAll('#tabbar button').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
    });
    // Show dynasty switch only on armour tabs
    const showDyn = ['sets', 'filter', 'parts'].includes(state.tab);
    $('#dynSwitch').style.visibility = showDyn ? 'visible' : 'hidden';
    $('#appView').classList.toggle('is-board', state.tab === 'filter');

    if (state.tab === 'sets') renderSetsTab();
    else if (state.tab === 'filter') renderFilterTab();
    else if (state.tab === 'yuanmo') renderRosterTab('yuanmo');
    else if (state.tab === 'shaosong') renderRosterTab('shaosong');
    else if (state.tab === 'parts') renderPartsTab();
    else renderPacksTab();
  }

  function switchTab(tab) {
    state.tab = tab;
    state.limit = 60;
    if (location.hash !== `#${tab}`) history.replaceState(null, '', `#${tab}`);
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCurationClick(e) {
    const rmBtn = e.target.closest('[data-rm-from-tier]');
    if (rmBtn) {
      e.stopPropagation();
      const aid = rmBtn.dataset.aid;
      const from = rmBtn.dataset.rmFromTier;
      const c = getCur(aid);
      if (from === 'discard') {
        setCur(aid, { discard: false });
      } else if (from === 'GEN') {
        setCur(aid, { general: false, selected: c.tiers.length > 0 });
      } else {
        const t = Number(from);
        const nextTiers = c.tiers.filter((x) => x !== t);
        setCur(aid, { tiers: nextTiers, selected: nextTiers.length > 0 || c.general });
      }
      render();
      return true;
    }
    const genBtn = e.target.closest('[data-cur-gen]');
    if (genBtn) {
      e.stopPropagation();
      const aid = genBtn.dataset.aid;
      const c = getCur(aid);
      const nextGen = !c.general;
      setCur(aid, { general: nextGen, selected: nextGen || c.tiers.length > 0, discard: false });
      render();
      if ($('#lightboxDlg').open) renderLightbox();
      return true;
    }
    const modBtn = e.target.closest('[data-cur-mod]');
    if (modBtn) {
      e.stopPropagation();
      const aid = modBtn.dataset.aid;
      const c = getCur(aid);
      setCur(aid, { discard: !c.discard });
      render();
      if ($('#lightboxDlg').open) renderLightbox();
      return true;
    }
    const tierBtn = e.target.closest('[data-cur-tier]');
    if (tierBtn) {
      e.stopPropagation();
      const aid = tierBtn.dataset.aid;
      const t = Number(tierBtn.dataset.curTier);
      const c = getCur(aid);
      const tiers = c.tiers.includes(t) ? c.tiers.filter((x) => x !== t) : [...c.tiers, t].sort((a, b) => a - b);
      setCur(aid, { tiers, selected: tiers.length > 0, discard: false });
      render();
      if ($('#lightboxDlg').open) renderLightbox();
      return true;
    }
    return false;
  }

  $('#dynSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-dyn]');
    if (!btn) return;
    state.dynasty = btn.dataset.dyn;
    state.limit = 60;
    render();
  });

  $('#tabbar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tab]');
    if (!btn) return;
    switchTab(btn.dataset.tab);
  });

  $('#btnQuickExport').addEventListener('click', exportFullPlanJson);
  $('#btnTheme').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch {}
  });

  $('#appView').addEventListener('click', (e) => {
    if (handleCurationClick(e)) return;

    const sw = e.target.closest('[data-switch-tab]');
    if (sw) { switchTab(sw.dataset.switchTab); return; }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) { e.stopPropagation(); copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLbl || ''); return; }

    const flipBtn = e.target.closest('[data-flip]');
    if (flipBtn) {
      e.stopPropagation();
      const uid = flipBtn.dataset.flip;
      if (state.flipped.has(uid)) state.flipped.delete(uid);
      else state.flipped.add(uid);
      render();
      return;
    }

    const srcBtn = e.target.closest('button[data-source]');
    if (srcBtn) { state.source = srcBtn.dataset.source; state.limit = 60; render(); return; }

    const curSt = e.target.closest('button[data-cur-status]');
    if (curSt) { state.curStatus = curSt.dataset.curStatus; state.limit = 60; render(); return; }

    const curTf = e.target.closest('button[data-cur-tier-filter]');
    if (curTf) { state.curTier = curTf.dataset.curTierFilter; state.limit = 60; render(); return; }

    const slotBtn = e.target.closest('button[data-slot]');
    if (slotBtn) { state.slotFilter = slotBtn.dataset.slot; state.limit = 60; render(); return; }

    const openSet = e.target.closest('[data-open-set]');
    if (openSet) { openLightbox(Number(openSet.dataset.openSet)); return; }

    const openPart = e.target.closest('[data-open-part]');
    if (openPart) { openLightbox(Number(openPart.dataset.openPart)); return; }

    const openLine = e.target.closest('[data-open-line]');
    if (openLine) {
      openLineModal(openLine.dataset.lineMod, openLine.dataset.openLine, openLine.dataset.lineTier);
      return;
    }

    const rCamp = e.target.closest('[data-roster-camp]');
    if (rCamp) {
      const m = rCamp.dataset.rmod;
      state.rosterCamp[m] = rCamp.dataset.rosterCamp;
      state.rosterFaction[m] = 'ALL';
      render();
      return;
    }

    const rView = e.target.closest('[data-roster-view]');
    if (rView) {
      state.rosterView[rView.dataset.rmod] = rView.dataset.rosterView;
      render();
      return;
    }

    const togFr = e.target.closest('[data-toggle-frontier]');
    if (togFr) {
      const m = togFr.dataset.toggleFrontier;
      state.rosterShowFrontier[m] = !state.rosterShowFrontier[m];
      state.rosterCamp[m] = 'ALL';
      state.rosterFaction[m] = 'ALL';
      render();
      return;
    }

    const expRep = e.target.closest('[data-export-rep-md]');
    if (expRep) { copyReplacementsMarkdown(expRep.dataset.exportRepMd); return; }

    const jumpPack = e.target.closest('[data-jump-pack]');
    if (jumpPack) {
      state.packFilter = jumpPack.dataset.jumpPack;
      state.source = 'extra_v4';
      state.dynasty = 'ALL';
      switchTab('sets');
      return;
    }

    const jumpSrc = e.target.closest('[data-jump-source]');
    if (jumpSrc) {
      state.packFilter = 'ALL';
      state.source = jumpSrc.dataset.jumpSource;
      state.dynasty = 'ALL';
      switchTab('sets');
      return;
    }

    if (e.target.id === 'btnExportAll') { exportFullPlanJson(); return; }
    if (e.target.id === 'btnCopyCurationMd') { copyCurationMarkdown(); return; }
    if (e.target.id === 'btnImportJson') { $('#importFileInput').click(); return; }
    if (e.target.id === 'btnDensity') { state.compact = !state.compact; render(); return; }
    if (e.target.id === 'btnLoadMore') { state.limit += 60; render(); return; }
    if (e.target.id === 'btnResetFilters') {
      state.dynasty = 'ALL'; state.source = 'ALL'; state.packFilter = 'ALL';
      state.slotFilter = 'ALL'; state.search = ''; state.curStatus = 'ALL'; state.curTier = 'ALL';
      state.limit = 60;
      render();
    }
  });

  $('#appView').addEventListener('change', (e) => {
    if (e.target.id === 'packSelect') { state.packFilter = e.target.value; state.limit = 60; render(); }
    else if (e.target.id === 'boardSourceSelect') { state.source = e.target.value; render(); }
    else if (e.target.id === 'rosterFactionSelect') {
      state.rosterFaction[e.target.dataset.rmod] = e.target.value;
      render();
    } else if (e.target.id === 'rosterScopeSelect') {
      state.rosterScope[e.target.dataset.rmod] = e.target.value;
      render();
    }
  });

  // HTML5 Drag & Drop for the Split-Screen T1-T6 Tier Board
  $('#appView').addEventListener('dragstart', (e) => {
    const el = e.target.closest('[data-drag-aid]');
    if (!el) return;
    const aid = el.dataset.dragAid;
    const from = el.dataset.dragFrom || 'pool';
    state.dragPayload = { aid, from };
    el.classList.add('dragging');
    try {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', JSON.stringify(state.dragPayload));
    } catch {}
  });

  $('#appView').addEventListener('dragend', (e) => {
    const el = e.target.closest('[data-drag-aid]');
    if (el) el.classList.remove('dragging');
    document.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
    state.dragPayload = null;
  });

  $('#appView').addEventListener('dragover', (e) => {
    const lane = e.target.closest('[data-drop-tier]');
    if (!lane) return;
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'move'; } catch {}
    if (!lane.classList.contains('drag-over')) {
      document.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
      lane.classList.add('drag-over');
    }
  });

  $('#appView').addEventListener('dragleave', (e) => {
    const lane = e.target.closest('[data-drop-tier]');
    if (lane && !lane.contains(e.relatedTarget)) {
      lane.classList.remove('drag-over');
    }
  });

  $('#appView').addEventListener('drop', (e) => {
    const lane = e.target.closest('[data-drop-tier]');
    if (!lane) return;
    e.preventDefault();
    lane.classList.remove('drag-over');

    let payload = state.dragPayload;
    if (!payload) {
      try { payload = JSON.parse(e.dataTransfer.getData('text/plain') || 'null'); } catch {}
    }
    if (!payload || !payload.aid) return;

    const { aid, from } = payload;
    const target = lane.dataset.dropTier;
    const c = getCur(aid);
    const armour = armourById.get(aid);
    const nm = armour ? armour.name : aid;

    if (target === 'discard') {
      setCur(aid, { discard: true });
      showToast(`已移入淘汰区：${nm}`);
    } else if (target === 'pool') {
      // Dragged back to left pool -> remove from source lane
      if (from === 'discard') {
        setCur(aid, { discard: false });
        showToast(`已恢复到候选池：${nm}`);
      } else if (from === 'GEN') {
        setCur(aid, { general: false, selected: c.tiers.length > 0 });
        showToast(`已移出将军甲：${nm}`);
      } else if (/^[1-6]$/.test(String(from))) {
        const nextTiers = c.tiers.filter((x) => x !== Number(from));
        setCur(aid, { tiers: nextTiers, selected: nextTiers.length > 0 || c.general });
        showToast(`已移出 T${from}：${nm}`);
      }
    } else if (target === 'GEN') {
      let nextTiers = [...c.tiers];
      if (/^[1-6]$/.test(String(from)) && !e.shiftKey) {
        nextTiers = nextTiers.filter((x) => x !== Number(from));
      }
      setCur(aid, { selected: true, discard: false, general: true, tiers: nextTiers });
      showToast(`已放入 👑 将军甲：${nm}`);
    } else if (/^[1-6]$/.test(String(target))) {
      const toT = Number(target);
      let nextTiers = [...c.tiers];
      let nextGen = c.general;
      if (/^[1-6]$/.test(String(from)) && Number(from) !== toT && !e.shiftKey) {
        nextTiers = nextTiers.filter((x) => x !== Number(from));
      } else if (from === 'GEN' && !e.shiftKey) {
        nextGen = false;
      }
      if (!nextTiers.includes(toT)) nextTiers.push(toT);
      setCur(aid, { selected: true, discard: false, general: nextGen, tiers: nextTiers });
      showToast(`已放入 T${toT} 隧道：${nm}`);
    }
    state.dragPayload = null;
    render();
  });

  $('#appView').addEventListener('input', (e) => {
    if (e.target.id === 'searchInput') {
      state.search = e.target.value;
      state.limit = 60;
      const pos = e.target.selectionStart;
      render();
      const inp = $('#searchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    } else if (e.target.id === 'rosterSearchInput') {
      const m = e.target.dataset.rmod;
      state.rosterSearch[m] = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const inp = $('#rosterSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    }
  });

  // Import JSON handler
  $('#importFileInput').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.curation && typeof data.curation === 'object') {
        state.curation = { ...state.curation, ...data.curation };
        saveCuration();
      }
      if (data.replacements && typeof data.replacements === 'object') {
        state.replacements = { ...state.replacements, ...data.replacements };
        saveReplacements();
      }
      render();
      showToast('已成功导入打标与换模方案！');
    } catch {
      showToast('导入失败：JSON 格式无效');
    }
    e.target.value = '';
  });

  // Armour Lightbox events
  $('#dlgClose').addEventListener('click', () => $('#lightboxDlg').close());
  $('#lightboxDlg').addEventListener('click', (e) => {
    if (handleCurationClick(e)) return;
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) { copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLbl || ''); return; }
    if (e.target === $('#lightboxDlg')) $('#lightboxDlg').close();
  });
  $('#dlgPrev').addEventListener('click', () => {
    if (!state.lightboxList.length) return;
    state.lightboxIdx = (state.lightboxIdx - 1 + state.lightboxList.length) % state.lightboxList.length;
    renderLightbox();
  });
  $('#dlgNext').addEventListener('click', () => {
    if (!state.lightboxList.length) return;
    state.lightboxIdx = (state.lightboxIdx + 1) % state.lightboxList.length;
    renderLightbox();
  });

  // Line Detail & Replacement Modal events
  $('#lineDlgClose').addEventListener('click', () => $('#lineDlg').close());
  $('#lineDlg').addEventListener('click', (e) => {
    if (e.target === $('#lineDlg')) { $('#lineDlg').close(); return; }
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) { copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLbl || ''); return; }

    const uBtn = e.target.closest('[data-pick-unit]');
    if (uBtn && state.activeLineModal) {
      state.activeLineModal.unitIdx = Number(uBtn.dataset.pickUnit);
      renderLineModal();
      return;
    }
    const pmBtn = e.target.closest('[data-picker-mode]');
    if (pmBtn && state.activeLineModal) {
      state.activeLineModal.pickerMode = pmBtn.dataset.pickerMode;
      renderLineModal();
      return;
    }
    const assignBtn = e.target.closest('[data-assign-armour]');
    if (assignBtn && state.activeLineModal) {
      const m = state.activeLineModal;
      const aid = assignBtn.dataset.assignArmour;
      const a = armourById.get(aid);
      state.replacements[getRepKey(m.modKey, m.lineId)] = { armourId: aid, updatedAt: new Date().toISOString() };
      saveReplacements();
      renderLineModal();
      render();
      showToast(`已指定新建模：${a ? a.name : aid}`);
      return;
    }
    if (e.target.id === 'btnClearLineRep' && state.activeLineModal) {
      const m = state.activeLineModal;
      delete state.replacements[getRepKey(m.modKey, m.lineId)];
      saveReplacements();
      renderLineModal();
      render();
      showToast('已撤销该兵种线的换模指定');
    }
  });

  $('#lineDlg').addEventListener('input', (e) => {
    if (e.target.id === 'pickerSearchInput' && state.activeLineModal) {
      state.activeLineModal.pickerSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderLineModal();
      const inp = $('#pickerSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    }
  });

  window.addEventListener('keydown', (e) => {
    if ($('#lightboxDlg').open) {
      if (e.key === 'ArrowLeft') $('#dlgPrev').click();
      else if (e.key === 'ArrowRight') $('#dlgNext').click();
    }
  });
  window.addEventListener('hashchange', () => { syncTabFromHash(); render(); });

  updateBadges();
  render();
})();
