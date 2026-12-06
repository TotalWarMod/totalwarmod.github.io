(function () {
  'use strict';

  const DATA = window.ARMOUR_CATALOG || { meta: {}, packs: [], sets: [], parts: [] };
  const STORAGE_KEY = 'twm_armours_shortlist_v1';
  const THEME_KEY = 'twm_armours_theme_v1';

  const state = {
    tab: 'sets',          // 'sets' | 'parts' | 'packs' | 'shortlist'
    dynasty: 'ALL',       // 'ALL' | '唐' | '宋' | '元' | '明' | '清' | '通用'
    source: 'ALL',        // 'ALL' | 'extra_v4' | 'existing'
    packFilter: 'ALL',
    slotFilter: 'ALL',
    search: '',
    compact: false,
    limit: 48,
    flipped: new Set(),   // uids showing back view
    shortlist: new Set(), // bookmarked uids
    lightboxList: [],
    lightboxIdx: -1,
  };

  // Restore saved theme & shortlist
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
    const savedStars = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(savedStars)) savedStars.forEach((u) => state.shortlist.add(u));
  } catch {}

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

  function saveShortlist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.shortlist]));
    } catch {}
    updateBadges();
  }

  function toggleStar(uid) {
    if (state.shortlist.has(uid)) {
      state.shortlist.delete(uid);
      showToast('已移出待用清单');
    } else {
      state.shortlist.add(uid);
      showToast('已加入待用清单');
    }
    saveShortlist();
    render();
    if ($('#lightboxDlg').open && state.lightboxIdx >= 0) {
      renderLightbox();
    }
  }

  function matchDynasty(dynList) {
    if (state.dynasty === 'ALL') return true;
    return Array.isArray(dynList) && dynList.includes(state.dynasty);
  }

  function getFilteredSets() {
    const q = state.search.trim().toLowerCase();
    return DATA.sets.filter((s) => {
      if (!matchDynasty(s.dynasties)) return false;
      if (state.source !== 'ALL' && s.source !== state.source) return false;
      if (state.packFilter !== 'ALL') {
        const matchPack =
          s.pack === state.packFilter ||
          (Array.isArray(s.all_packs) && s.all_packs.includes(state.packFilter)) ||
          s.category === state.packFilter;
        if (!matchPack) return false;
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

  function getShortlistEntries() {
    const setMap = new Map(DATA.sets.map((s) => [s.uid, { kind: 'set', item: s }]));
    const partMap = new Map(DATA.parts.map((p) => [`part__${p.uid}`, { kind: 'part', item: p }]));
    const out = [];
    for (const uid of state.shortlist) {
      if (setMap.has(uid)) out.push(setMap.get(uid));
      else if (partMap.has(uid)) out.push(partMap.get(uid));
    }
    return out;
  }

  function updateBadges() {
    const m = DATA.meta || {};
    $('#buildMeta').textContent =
      `共 ${m.total_sets || DATA.sets.length} 整套铠甲（新增 6 包 ${m.extra_v4_sets || 0} 套 + 既有库 ${m.existing_sets || 0} 套）· ${m.extra_v4_parts || DATA.parts.length} 甲胄散件 · 更新 ${m.built_at || ''}`;
    $('#badgeSets').textContent = DATA.sets.length;
    $('#badgeParts').textContent = DATA.parts.length;
    $('#badgePacks').textContent = DATA.packs.length + 1;
    $('#badgeShortlist').textContent = state.shortlist.size;
    $('#starCount').textContent = state.shortlist.size;
  }

  function renderSetCard(s, idx) {
    const isBack = state.flipped.has(s.uid) && s.back_img;
    const imgSrc = isBack ? s.back_img : s.front_img;
    const starred = state.shortlist.has(s.uid);
    const dynBadges = (s.dynasties || [])
      .slice(0, 2)
      .map((d) => `<span class="badge dyn-${esc(d)}">${esc(d)}</span>`)
      .join('');
    const srcBadge =
      s.source === 'extra_v4'
        ? `<span class="badge src-extra">新增包</span>`
        : `<span class="badge src-existing">既有库</span>`;
    const copyPayload = s.vmd || s.id;
    const copyLabel = s.vmd ? '复制VMD' : '复制ID';

    return `
      <article class="card" data-uid="${esc(s.uid)}">
        <div class="card-media" data-open-set="${idx}">
          <img src="${esc(imgSrc)}" alt="${esc(s.name)}" loading="lazy" decoding="async">
          <div class="badges-tl">${dynBadges}${srcBadge}</div>
          <div class="media-acts">
            ${s.back_img ? `<button type="button" class="mini-icon-btn ${isBack ? 'active' : ''}" data-flip="${esc(s.uid)}" title="切换正/背面视角">${isBack ? '背' : '正/背'}</button>` : ''}
            <button type="button" class="mini-icon-btn ${starred ? 'active' : ''}" data-star="${esc(s.uid)}" title="加入/移出待用清单">${starred ? '★' : '☆'}</button>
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

  function renderPartCard(p, idx) {
    const uid = `part__${p.uid}`;
    const isBack = state.flipped.has(uid) && p.back_img;
    const imgSrc = isBack ? p.back_img : p.front_img;
    const starred = state.shortlist.has(uid);
    const dynBadges = (p.dynasties || [])
      .slice(0, 1)
      .map((d) => `<span class="badge dyn-${esc(d)}">${esc(d)}</span>`)
      .join('');

    return `
      <article class="card" data-uid="${esc(uid)}">
        <div class="card-media square" data-open-part="${idx}">
          <img src="${esc(imgSrc)}" alt="${esc(p.name)}" loading="lazy" decoding="async">
          <div class="badges-tl">${dynBadges}<span class="badge slot">${esc(p.slot_cn)}</span></div>
          <div class="media-acts">
            ${p.back_img ? `<button type="button" class="mini-icon-btn ${isBack ? 'active' : ''}" data-flip="${esc(uid)}" title="切换正/背面视角">${isBack ? '背' : '正/背'}</button>` : ''}
            <button type="button" class="mini-icon-btn ${starred ? 'active' : ''}" data-star="${esc(uid)}" title="加入/移出待用清单">${starred ? '★' : '☆'}</button>
          </div>
        </div>
        <div class="card-body">
          <h3 class="card-title" data-open-part="${idx}">${esc(p.name)}</h3>
          <div class="card-sub">${esc(p.mod_name)} · <span class="num">${p.faces || 0}</span>面</div>
          <div class="card-foot">
            <span class="pack-tag" title="${esc(p.pack)}">${esc(p.pack || p.folder)}</span>
            <button type="button" class="copy-mini" data-copy="${esc(p.id)}" data-copy-lbl="散件ID">复制ID</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderSetsTab() {
    const list = getFilteredSets();
    state.lightboxList = list.map((s) => ({ kind: 'set', item: s }));
    const shown = list.slice(0, state.limit);

    const extraCnt = DATA.sets.filter((s) => s.source === 'extra_v4' && matchDynasty(s.dynasties)).length;
    const existCnt = DATA.sets.filter((s) => s.source === 'existing' && matchDynasty(s.dynasties)).length;

    const packOptions = DATA.packs
      .map((pk) => `<option value="${esc(pk.pack)}" ${state.packFilter === pk.pack ? 'selected' : ''}>${esc(pk.pack)}（${esc(pk.title)}）</option>`)
      .join('');

    const html = `
      <div class="toolbar">
        <div class="toolbar-left">
          <div class="chip-group">
            <button type="button" class="chip ${state.source === 'ALL' ? 'active' : ''}" data-source="ALL">全部来源 (${extraCnt + existCnt})</button>
            <button type="button" class="chip ${state.source === 'extra_v4' ? 'active' : ''}" data-source="extra_v4">🆕 新增 6 个三国装备包 (${extraCnt})</button>
            <button type="button" class="chip jade ${state.source === 'existing' ? 'active' : ''}" data-source="existing">📦 既有 Mod 资产库 (${existCnt})</button>
          </div>
        </div>
        <div class="toolbar-right">
          <select class="select" id="packSelect" aria-label="按资产包筛选">
            <option value="ALL">全部资产包</option>
            ${packOptions}
          </select>
          <input type="search" class="input search" id="searchInput" placeholder="搜索铠甲名 / 模组 / VMD / Pack…" value="${esc(state.search)}">
          <button type="button" class="btn sm" id="btnDensity">${state.compact ? '标准网格' : '紧凑网格'}</button>
          ${(state.source !== 'ALL' || state.packFilter !== 'ALL' || state.search || state.dynasty !== 'ALL')
            ? `<button type="button" class="btn ghost sm" id="btnResetFilters">重置筛选</button>` : ''}
        </div>
      </div>

      <div class="result-meta">
        <span>当前展示 <strong class="num">${shown.length}</strong> / <strong class="num">${list.length}</strong> 套铠甲（点击卡片查看大图、正反对比与单件拆解）</span>
        <span>提示：点击卡片右上角 <strong>正/背</strong> 可直接翻面预览</span>
      </div>

      ${shown.length === 0
        ? `<div class="empty">没有匹配的铠甲条目，请切换朝代或清空搜索词。</div>`
        : `<div class="grid ${state.compact ? 'compact' : ''}">${shown.map((s, i) => renderSetCard(s, i)).join('')}</div>`}

      ${shown.length < list.length
        ? `<div class="load-more-wrap"><button type="button" class="btn primary" id="btnLoadMore">加载更多（剩余 ${list.length - shown.length} 套）</button></div>`
        : ''}
    `;
    $('#appView').innerHTML = html;
  }

  function renderPartsTab() {
    const list = getFilteredParts();
    state.lightboxList = list.map((p) => ({ kind: 'part', item: p }));
    const shown = list.slice(0, state.limit);

    const slots = [
      ['ALL', '全部部位'],
      ['HeadArmor', '头盔'],
      ['BodyArmor', '身甲'],
      ['Cape', '肩披/罩袍'],
      ['HandArmor', '护臂'],
      ['LegArmor', '腿甲/战靴'],
      ['HorseHarness', '战马具装'],
    ];
    const slotCounts = {};
    for (const p of DATA.parts) {
      if (!matchDynasty(p.dynasties)) continue;
      if (state.packFilter !== 'ALL' && p.pack !== state.packFilter) continue;
      slotCounts[p.slot] = (slotCounts[p.slot] || 0) + 1;
      slotCounts.ALL = (slotCounts.ALL || 0) + 1;
    }

    const packOptions = DATA.packs
      .map((pk) => `<option value="${esc(pk.pack)}" ${state.packFilter === pk.pack ? 'selected' : ''}>${esc(pk.pack)}（${esc(pk.title)}）</option>`)
      .join('');

    const html = `
      <div class="toolbar">
        <div class="toolbar-left">
          <div class="chip-group">
            ${slots.map(([k, lbl]) => `<button type="button" class="chip ${state.slotFilter === k ? 'active' : ''}" data-slot="${k}">${lbl} (${slotCounts[k] || 0})</button>`).join('')}
          </div>
        </div>
        <div class="toolbar-right">
          <select class="select" id="packSelect" aria-label="按资产包筛选">
            <option value="ALL">全部新增 Pack</option>
            ${packOptions}
          </select>
          <input type="search" class="input search" id="searchInput" placeholder="搜索散件名 / 头盔 / 身甲 / 模组…" value="${esc(state.search)}">
        </div>
      </div>

      <div class="result-meta">
        <span>当前展示 <strong class="num">${shown.length}</strong> / <strong class="num">${list.length}</strong> 件独立甲胄散件（支持在三国分槽 VMD 中自由混搭，含 06 号鲜血与硝烟西式甲胄）</span>
      </div>

      ${shown.length === 0
        ? `<div class="empty">没有匹配的甲胄散件。</div>`
        : `<div class="grid ${state.compact ? 'compact' : ''}">${shown.map((p, i) => renderPartCard(p, i)).join('')}</div>`}

      ${shown.length < list.length
        ? `<div class="load-more-wrap"><button type="button" class="btn primary" id="btnLoadMore">加载更多（剩余 ${list.length - shown.length} 件）</button></div>`
        : ''}
    `;
    $('#appView').innerHTML = html;
  }

  function renderPacksTab() {
    const packCards = DATA.packs.map((pk) => {
      const setsInPack = DATA.sets.filter((s) => s.source === 'extra_v4' && (s.pack === pk.pack || (s.all_packs || []).includes(pk.pack)));
      const partsInPack = DATA.parts.filter((p) => p.pack === pk.pack);
      const thumbs = (setsInPack.length > 0 ? setsInPack : partsInPack).slice(0, 4);
      const targetTab = setsInPack.length > 0 ? 'sets' : 'parts';

      return `
        <article class="pack-card">
          <div class="pack-card-head">
            <div>
              <h3>${esc(pk.title)}</h3>
              <div class="pack-filename">${esc(pk.pack)}</div>
            </div>
            <span class="badge dyn-${esc(pk.dynasty)}">${esc(pk.dynasty)}</span>
          </div>
          <div class="pack-stats">
            <div class="stat-box"><strong class="num">${pk.size_mb}</strong><span>体积 MB</span></div>
            <div class="stat-box"><strong class="num">${setsInPack.length}</strong><span>整套穿搭</span></div>
            <div class="stat-box"><strong class="num">${partsInPack.length}</strong><span>甲胄散件</span></div>
            <div class="stat-box"><strong class="num">${pk.dds_count}</strong><span>PBR DDS</span></div>
          </div>
          <div class="pack-thumbs">
            ${thumbs.map((t) => `<img src="${esc(t.front_img)}" alt="${esc(t.name)}" loading="lazy">`).join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:auto;">
            <button type="button" class="btn primary sm" style="flex:1;" data-jump-pack="${esc(pk.pack)}" data-jump-tab="${targetTab}">
              浏览本包${setsInPack.length > 0 ? `全部 ${setsInPack.length} 套` : `全部 ${partsInPack.length} 件散件`} →
            </button>
            <button type="button" class="btn sm" data-copy="${esc(pk.pack)}" data-copy-lbl="Pack名">复制包名</button>
          </div>
        </article>
      `;
    }).join('');

    const existingList = DATA.sets.filter((s) => s.source === 'existing');
    const existingThumbs = existingList.slice(0, 4);

    const html = `
      <h2 class="section-h">🆕 新增 6 个三国原生甲胄 Pack（三国模型资产包_PACK）</h2>
      <p class="section-desc">全部已转三国原生 RMV2 v8（4 档 LOD + 121 骨 male01 骨架对齐）+ 2048px PBR DDS（含通道重排与完整 Mipmap），RPFM / AssetEditor 打开即用。</p>
      <div class="packs-grid">${packCards}</div>

      <h2 class="section-h">📦 已有三大 Mod / 扩展库既有兵模铠甲</h2>
      <p class="section-desc">收录自甲申 1644、绍宋 1127、元末 1360 与山河明月/藩镇起义/震旦拓展既有模型资产库。</p>
      <div class="packs-grid">
        <article class="pack-card">
          <div class="pack-card-head">
            <div>
              <h3>既有 Mod 兵模铠甲合集</h3>
              <div class="pack-filename">model_assets.json（甲申 / 绍宋 / 元末 / 通用）</div>
            </div>
            <span class="badge src-existing">既有库</span>
          </div>
          <div class="pack-stats">
            <div class="stat-box"><strong class="num">${existingList.length}</strong><span>兵模铠甲</span></div>
            <div class="stat-box"><strong class="num">${existingList.filter((x) => x.mod_name.includes('甲申')).length}</strong><span>甲申 1644</span></div>
            <div class="stat-box"><strong class="num">${existingList.filter((x) => x.mod_name.includes('绍宋')).length}</strong><span>绍宋/元末</span></div>
            <div class="stat-box"><strong class="num">${existingList.filter((x) => x.mod_name.includes('通用')).length}</strong><span>三作通用</span></div>
          </div>
          <div class="pack-thumbs">
            ${existingThumbs.map((t) => `<img src="${esc(t.front_img)}" alt="${esc(t.name)}" loading="lazy">`).join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:auto;">
            <button type="button" class="btn primary sm" style="flex:1;" id="btnJumpExisting">浏览全部 ${existingList.length} 套既有铠甲 →</button>
            <a class="btn sm" href="../?tab=assets" style="text-decoration:none;">去资产库编辑</a>
          </div>
        </article>
      </div>
    `;
    $('#appView').innerHTML = html;
  }

  function renderShortlistTab() {
    const entries = getShortlistEntries();
    state.lightboxList = entries;
    const html = `
      <div class="toolbar">
        <div class="toolbar-left">
          <strong>⭐ 我的待用铠甲清单（共 <span class="num">${entries.length}</span> 项）</strong>
          <span style="color:var(--muted);font-size:12.5px;">用于重制兵种线时快速挑选心仪铠甲并一键导出 Pack / VMD 路径</span>
        </div>
        <div class="toolbar-right">
          <button type="button" class="btn primary sm" id="btnCopyShortlist2">一键复制完整清单</button>
          ${entries.length ? `<button type="button" class="btn ghost sm" id="btnClearShortlist">清空清单</button>` : ''}
        </div>
      </div>

      ${entries.length === 0
        ? `<div class="empty">还没有收藏任何铠甲。在「全部整套铠甲」或「新增包甲胄散件」中点击卡片右上角 <strong>☆</strong> 即可加入待用清单。</div>`
        : `<div class="grid">${entries.map((e, i) => (e.kind === 'set' ? renderSetCard(e.item, i) : renderPartCard(e.item, i))).join('')}</div>`}
    `;
    $('#appView').innerHTML = html;
  }

  function render() {
    // Sync active dynasty pill & tab
    document.querySelectorAll('#dynSwitch button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.dyn === state.dynasty));
    });
    document.querySelectorAll('#tabbar button').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
    });

    if (state.tab === 'sets') renderSetsTab();
    else if (state.tab === 'parts') renderPartsTab();
    else if (state.tab === 'packs') renderPacksTab();
    else renderShortlistTab();
  }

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
    const uid = isSet ? it.uid : `part__${it.uid}`;
    const starred = state.shortlist.has(uid);

    $('#dlgTitle').textContent = it.name;
    $('#dlgSub').textContent = isSet
      ? `${it.source_label} · ${it.mod_name} · 朝代：${(it.dynasties || []).join('/')} · ${state.lightboxIdx + 1}/${state.lightboxList.length}`
      : `新增包散件 · ${it.slot_cn} · ${it.mod_name} · ${it.faces || 0} 面 · ${state.lightboxIdx + 1}/${state.lightboxList.length}`;

    const starBtn = $('#dlgStar');
    starBtn.textContent = starred ? '★ 已在待用清单' : '☆ 加入待用清单';
    starBtn.classList.toggle('starred', starred);

    const viewsHtml = `
      <div class="dlg-views">
        <div class="dlg-view-card">
          <span class="view-lbl">正面实模渲染</span>
          <img src="${esc(it.front_img)}" alt="${esc(it.name)} 正面">
        </div>
        ${it.back_img ? `
          <div class="dlg-view-card">
            <span class="view-lbl">背面实模渲染</span>
            <img src="${esc(it.back_img)}" alt="${esc(it.name)} 背面">
          </div>` : ''}
      </div>
    `;

    const metaBlocks = [];
    metaBlocks.push(`
      <div class="meta-item">
        <div class="meta-k">所属资产包（Pack）</div>
        <div class="meta-v"><code>${esc(it.pack || '—')}</code>${it.pack ? `<button type="button" class="copy-mini" data-copy="${esc(it.pack)}" data-copy-lbl="Pack名">复制</button>` : ''}</div>
      </div>
    `);
    metaBlocks.push(`
      <div class="meta-item">
        <div class="meta-k">资产 ID / 模组目录</div>
        <div class="meta-v"><code>${esc(it.id)}</code><button type="button" class="copy-mini" data-copy="${esc(it.id)}" data-copy-lbl="ID">复制</button></div>
      </div>
    `);
    if (isSet && it.vmd) {
      metaBlocks.push(`
        <div class="meta-item">
          <div class="meta-k">三国分槽 VMD 路径（推荐，可单部位混搭）</div>
          <div class="meta-v"><code>${esc(it.vmd)}</code><button type="button" class="copy-mini" data-copy="${esc(it.vmd)}" data-copy-lbl="分槽VMD">复制</button></div>
        </div>
      `);
    }
    if (isSet && it.vmd_merged) {
      metaBlocks.push(`
        <div class="meta-item">
          <div class="meta-k">三国合体 VMD 路径（单槽整套直接调用）</div>
          <div class="meta-v"><code>${esc(it.vmd_merged)}</code><button type="button" class="copy-mini" data-copy="${esc(it.vmd_merged)}" data-copy-lbl="合体VMD">复制</button></div>
        </div>
      `);
    }
    if (isSet && it.note) {
      metaBlocks.push(`
        <div class="meta-item" style="grid-column: 1 / -1;">
          <div class="meta-k">说明与备注</div>
          <div class="meta-v"><span>${esc(it.note)}</span></div>
        </div>
      `);
    }

    let piecesHtml = '';
    if (isSet && Array.isArray(it.pieces) && it.pieces.length > 0) {
      piecesHtml = `
        <div>
          <div class="meta-k" style="margin-bottom:8px;font-weight:700;">本套包含散件拆解（共 ${it.pieces.length} 件，可单独提取替换）</div>
          <div class="pieces-row">
            ${it.pieces.map((pc) => `
              <div class="piece-card">
                ${pc.img ? `<img src="${esc(pc.img)}" alt="${esc(pc.name)}" loading="lazy">` : ''}
                <div class="piece-slot">${esc(pc.slot_cn)}</div>
                <div class="piece-name">${esc(pc.name)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    $('#dlgBody').innerHTML = `${viewsHtml}<div class="dlg-meta-grid">${metaBlocks.join('')}</div>${piecesHtml}`;
  }

  function copyShortlistSummary() {
    const entries = getShortlistEntries();
    if (!entries.length) {
      showToast('待用清单为空，请先点击铠甲卡片右上角 ☆ 收藏');
      return;
    }
    const lines = [`# 华夏铠甲待用清单（共 ${entries.length} 项）`];
    entries.forEach((e, i) => {
      const it = e.item;
      if (e.kind === 'set') {
        lines.push(`${i + 1}. [整套|${(it.dynasties || []).join('/')}] ${it.name} | Pack: ${it.pack || '-'} | ${it.vmd || it.id}`);
      } else {
        lines.push(`${i + 1}. [散件:${it.slot_cn}|${(it.dynasties || []).join('/')}] ${it.name} | Pack: ${it.pack || '-'} | ID: ${it.id}`);
      }
    });
    copyText(lines.join('\n'), `待用清单（${entries.length}项）`);
  }

  // Global Event Delegation
  $('#dynSwitch').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-dyn]');
    if (!btn) return;
    state.dynasty = btn.dataset.dyn;
    state.limit = 48;
    render();
  });

  $('#tabbar').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tab]');
    if (!btn) return;
    state.tab = btn.dataset.tab;
    state.limit = 48;
    render();
  });

  $('#btnToggleShortlist').addEventListener('click', () => {
    state.tab = 'shortlist';
    render();
  });
  $('#btnCopyShortlist').addEventListener('click', copyShortlistSummary);

  $('#btnTheme').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch {}
  });

  $('#appView').addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      e.stopPropagation();
      copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLbl || '');
      return;
    }
    const flipBtn = e.target.closest('[data-flip]');
    if (flipBtn) {
      e.stopPropagation();
      const uid = flipBtn.dataset.flip;
      if (state.flipped.has(uid)) state.flipped.delete(uid);
      else state.flipped.add(uid);
      render();
      return;
    }
    const starBtn = e.target.closest('[data-star]');
    if (starBtn) {
      e.stopPropagation();
      toggleStar(starBtn.dataset.star);
      return;
    }
    const srcBtn = e.target.closest('button[data-source]');
    if (srcBtn) {
      state.source = srcBtn.dataset.source;
      state.limit = 48;
      render();
      return;
    }
    const slotBtn = e.target.closest('button[data-slot]');
    if (slotBtn) {
      state.slotFilter = slotBtn.dataset.slot;
      state.limit = 48;
      render();
      return;
    }
    const openSet = e.target.closest('[data-open-set]');
    if (openSet) {
      openLightbox(Number(openSet.dataset.openSet));
      return;
    }
    const openPart = e.target.closest('[data-open-part]');
    if (openPart) {
      openLightbox(Number(openPart.dataset.openPart));
      return;
    }
    const jumpPack = e.target.closest('[data-jump-pack]');
    if (jumpPack) {
      state.packFilter = jumpPack.dataset.jumpPack;
      state.source = 'extra_v4';
      state.dynasty = 'ALL';
      state.slotFilter = 'ALL';
      state.tab = jumpPack.dataset.jumpTab || 'sets';
      state.limit = 48;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (e.target.id === 'btnJumpExisting') {
      state.packFilter = 'ALL';
      state.source = 'existing';
      state.dynasty = 'ALL';
      state.tab = 'sets';
      state.limit = 48;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (e.target.id === 'btnDensity') {
      state.compact = !state.compact;
      render();
      return;
    }
    if (e.target.id === 'btnLoadMore') {
      state.limit += 48;
      render();
      return;
    }
    if (e.target.id === 'btnResetFilters') {
      state.dynasty = 'ALL';
      state.source = 'ALL';
      state.packFilter = 'ALL';
      state.slotFilter = 'ALL';
      state.search = '';
      state.limit = 48;
      render();
      return;
    }
    if (e.target.id === 'btnCopyShortlist2') {
      copyShortlistSummary();
      return;
    }
    if (e.target.id === 'btnClearShortlist') {
      state.shortlist.clear();
      saveShortlist();
      render();
      showToast('已清空待用清单');
    }
  });

  $('#appView').addEventListener('change', (e) => {
    if (e.target.id === 'packSelect') {
      state.packFilter = e.target.value;
      state.limit = 48;
      render();
    }
  });

  $('#appView').addEventListener('input', (e) => {
    if (e.target.id === 'searchInput') {
      state.search = e.target.value;
      state.limit = 48;
      const pos = e.target.selectionStart;
      render();
      const inp = $('#searchInput');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(pos, pos);
      }
    }
  });

  // Lightbox controls
  $('#dlgClose').addEventListener('click', () => $('#lightboxDlg').close());
  $('#lightboxDlg').addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      copyText(copyBtn.dataset.copy, copyBtn.dataset.copyLbl || '');
      return;
    }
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
  $('#dlgStar').addEventListener('click', () => {
    const entry = state.lightboxList[state.lightboxIdx];
    if (!entry) return;
    const uid = entry.kind === 'set' ? entry.item.uid : `part__${entry.item.uid}`;
    toggleStar(uid);
  });

  window.addEventListener('keydown', (e) => {
    const dlg = $('#lightboxDlg');
    if (!dlg.open) return;
    if (e.key === 'ArrowLeft') $('#dlgPrev').click();
    else if (e.key === 'ArrowRight') $('#dlgNext').click();
    else if (e.key === 's' || e.key === 'S') $('#dlgStar').click();
  });

  // Init
  updateBadges();
  render();
})();
