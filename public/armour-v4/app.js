/* 唐宋元明清 · 骑砍2甲胄装备包 v4 实模审阅图鉴 · 零依赖纯原生应用 */
(function () {
  "use strict";

  const D = window.BLV4 || { meta: {}, modules: [], sets: [], items: [] };
  const STORE_KEY = "blv4_armour_review_store_v1";
  const THEME_KEY = "blv4_theme_v1";

  const VERDICTS = [
    { key: "ok",   label: "✅ 选用", short: "选用", cls: "ok",   hotkey: "1" },
    { key: "star", label: "⭐ 将领", short: "将领", cls: "star", hotkey: "2" },
    { key: "warn", label: "⚠️ 待定", short: "待定", cls: "warn", hotkey: "3" },
    { key: "bad",  label: "❌ 弃用", short: "弃用", cls: "bad",  hotkey: "4" },
  ];
  const VERDICT_MAP = Object.fromEntries(VERDICTS.map(v => [v.key, v]));

  const QUICK_TAGS = [
    "适合甲申", "适合元末", "适合绍宋", "适合九州", "适合隋唐",
    "做将领甲", "做精锐兵种", "做常规兵种", "只要头盔", "只要身甲",
    "只要兵器/马具", "贴图/配色需调", "历史细节优秀", "风格偏奇幻/出戏"
  ];

  const TYPE_ORDER = [
    "HeadArmor", "BodyArmor", "Cape", "HandArmor", "LegArmor",
    "HorseHarness", "Shield", "CraftedWeapon", "Crossbow", "Bow",
    "Arrows", "Bolts", "Thrown", "Banner"
  ];

  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // Index maps
  const MOD_BY_FOLDER = Object.fromEntries((D.modules || []).map(m => [m.folder, m]));
  const ITEM_BY_UID = Object.fromEntries((D.items || []).map(it => [it.uid, it]));
  const SET_BY_ID = Object.fromEntries((D.sets || []).map(s => [s.set_id, s]));

  // State
  let store = loadStore();
  const state = {
    tab: "sets",
    dyn: "ALL",
    search: "",
    modFilter: "ALL",
    typeFilter: "ALL",
    verdictFilter: "ALL",
    hideBloodSmoke: true,
    flipped: {},        // id -> boolean (showing back)
    expandedMods: {},   // folder -> boolean
    reviewFilter: "ALL",
    dlgList: [],        // [{kind:'set'|'item', id:...}]
    dlgIndex: -1,
  };

  function emptyStore() {
    return { schema: "blv4.armour.review.v1", updated_at: "", sets: {}, items: {} };
  }
  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return emptyStore();
      const obj = JSON.parse(raw);
      return { schema: "blv4.armour.review.v1", updated_at: obj.updated_at || "", sets: obj.sets || {}, items: obj.items || {} };
    } catch { return emptyStore(); }
  }
  function saveStore() {
    store.updated_at = new Date().toISOString();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {}
    updateBadges();
  }
  function getRev(kind, id) {
    return (store[kind === "set" ? "sets" : "items"] || {})[id] || null;
  }
  function setRev(kind, id, patch) {
    const bucket = store[kind === "set" ? "sets" : "items"];
    const cur = bucket[id] || { verdict: "", tags: [], note: "" };
    const next = { ...cur, ...patch, updated_at: new Date().toISOString() };
    if (!next.verdict && (!next.tags || !next.tags.length) && !(next.note || "").trim()) {
      delete bucket[id];
    } else {
      bucket[id] = next;
    }
    saveStore();
  }
  function toggleVerdict(kind, id, verdictKey) {
    const cur = getRev(kind, id);
    const nextV = (cur && cur.verdict === verdictKey) ? "" : verdictKey;
    setRev(kind, id, { verdict: nextV });
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => showToast("已复制到剪贴板")).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast("已复制到剪贴板"); } catch { showToast("复制失败，请使用导出 JSON"); }
    document.body.removeChild(ta);
  }

  function matchDyn(dynasties) {
    return state.dyn === "ALL" || (dynasties || []).includes(state.dyn);
  }

  function matchVerdict(kind, id) {
    const rev = getRev(kind, id);
    const v = rev ? rev.verdict : "";
    if (state.verdictFilter === "ALL") return true;
    if (state.verdictFilter === "UNREVIEWED") return !v;
    return v === state.verdictFilter;
  }

  function matchSearch(parts) {
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    const hay = parts.join(" ").toLowerCase();
    return q.split(/\s+/).every(tok => hay.includes(tok));
  }

  function dynBadgesHtml(dynasties) {
    return (dynasties || []).map(d => `<span class="dyn-badge dyn-${esc(d)}">${esc(d)}</span>`).join("");
  }

  function verdictRibbonHtml(rev) {
    if (!rev || !rev.verdict || !VERDICT_MAP[rev.verdict]) return "";
    const m = VERDICT_MAP[rev.verdict];
    return `<span class="verdict-ribbon ${m.cls}">${m.label}</span>`;
  }

  function quickBarHtml(kind, id, rev) {
    const curV = rev ? rev.verdict : "";
    return `<div class="quick-bar">${VERDICTS.map(v =>
      `<button type="button" class="qbtn ${curV === v.key ? "active-" + v.cls : ""}" data-qkind="${kind}" data-qid="${esc(id)}" data-qv="${v.key}">${v.short}</button>`
    ).join("")}</div>`;
  }

  function updateBadges() {
    const setsN = Object.keys(store.sets || {}).length;
    const itemsN = Object.keys(store.items || {}).length;
    const total = setsN + itemsN;
    $("#reviewCount").textContent = total;
    $("#badgeReviews").textContent = total;
    $("#badgeSets").textContent = (D.sets || []).length;
    $("#badgeMods").textContent = (D.modules || []).length;
    $("#badgeItems").textContent = (D.items || []).length;
  }

  // ---------- Render Tabs ----------
  function renderSetsView() {
    const filtered = (D.sets || []).filter(s => {
      if (!matchDyn(s.dynasties)) return false;
      if (state.modFilter !== "ALL" && s.folder !== state.modFilter) return false;
      if (!matchVerdict("set", s.set_id)) return false;
      return matchSearch([s.name, s.mod_name, s.folder, s.set_id, (s.dynasties || []).join(" ")]);
    });

    const modsInDyn = (D.modules || []).filter(m => matchDyn(m.dynasties) && m.set_count > 0);
    const revSets = Object.values(store.sets || {});
    const okN = revSets.filter(r => r.verdict === "ok").length;
    const starN = revSets.filter(r => r.verdict === "star").length;

    const kpi = `
      <div class="kpi-strip">
        <div class="kpi-card"><span class="k-lbl">整套穿搭总数</span><span class="k-val">${(D.sets || []).length}</span><span class="k-sub">覆盖 48 个国风甲胄模组</span></div>
        <div class="kpi-card"><span class="k-lbl">单件装备 / 兵器</span><span class="k-val">${(D.items || []).length}</span><span class="k-sub">含头盔/身甲/肩/手/腿/兵器/火器</span></div>
        <div class="kpi-card"><span class="k-lbl">✅ 已选可用</span><span class="k-val" style="color:var(--ok)">${okN}</span><span class="k-sub">整套审阅状态</span></div>
        <div class="kpi-card"><span class="k-lbl">⭐ 将领候选</span><span class="k-val" style="color:var(--star)">${starN}</span><span class="k-sub">高辨识度华丽甲</span></div>
        <div class="kpi-card"><span class="k-lbl">当前筛选结果</span><span class="k-val">${filtered.length}</span><span class="k-sub">朝代：${state.dyn === "ALL" ? "唐宋元明清" : state.dyn}</span></div>
      </div>`;

    const toolbar = `
      <div class="toolbar">
        <input class="search-input" id="inpSearch" type="search" placeholder="搜索套装名、模组名、ID（如：山字甲、鱼鳞、八旗、万历、玄甲）…" value="${esc(state.search)}">
        <select class="sel" id="selMod">
          <option value="ALL">全部模组 (${modsInDyn.length})</option>
          ${modsInDyn.map(m => `<option value="${esc(m.folder)}" ${state.modFilter === m.folder ? "selected" : ""}>[${m.dynasties.join("/")}] ${esc(m.name)} (${m.set_count}套)</option>`).join("")}
        </select>
        <div class="chip-row">
          ${[
            ["ALL", "全部状态"],
            ["UNREVIEWED", "未审阅"],
            ["ok", "✅ 选用"],
            ["star", "⭐ 将领"],
            ["warn", "⚠️ 待定"],
            ["bad", "❌ 弃用"],
          ].map(([k, lbl]) => `<button type="button" class="chip ${state.verdictFilter === k ? "active" : ""}" data-vf="${k}">${lbl}</button>`).join("")}
        </div>
        <span class="result-meta num">显示 ${filtered.length} 套</span>
      </div>`;

    const slotShort = { HeadArmor: "头", BodyArmor: "身", Cape: "肩/披", HandArmor: "手", LegArmor: "腿", HorseHarness: "马" };
    const cards = filtered.length ? `<div class="sets-grid">${filtered.map(s => {
      const rev = getRev("set", s.set_id);
      const isBack = !!state.flipped[s.set_id];
      const imgSrc = (isBack && s.back_img) ? s.back_img : s.front_img;
      const stCls = rev && rev.verdict ? "st-" + rev.verdict : "";
      const slotsHtml = Object.keys(s.slots || {}).map(k => `<span class="slot-pill">${slotShort[k] || k}</span>`).join("");
      const noteHtml = rev && (rev.note || (rev.tags && rev.tags.length))
        ? `<div class="card-note-preview">${esc([(rev.tags || []).join(" · "), rev.note].filter(Boolean).join(" — "))}</div>`
        : "";
      return `
        <article class="card ${stCls}">
          <div class="card-media ${s.is_horse ? "wide" : ""}" data-open-kind="set" data-open-id="${esc(s.set_id)}">
            <img src="${esc(imgSrc)}" loading="lazy" alt="${esc(s.name)}">
            <div class="badges-tl">${dynBadgesHtml(s.dynasties)}</div>
            ${s.back_img ? `<button type="button" class="flip-btn" data-flip-id="${esc(s.set_id)}">${isBack ? "↻ 正面" : "↻ 背面"}</button>` : ""}
            ${verdictRibbonHtml(rev)}
          </div>
          <div class="card-body">
            <div class="card-title">${esc(s.name)}</div>
            <div class="card-sub">
              <span>${esc(s.mod_name)}</span>
              <span class="num">${s.item_ids.length} 件套</span>
            </div>
            <div class="slot-pills">${slotsHtml}</div>
            ${noteHtml}
            ${quickBarHtml("set", s.set_id, rev)}
          </div>
        </article>`;
    }).join("")}</div>` : `<div class="empty-state">当前筛选条件下没有匹配的套装。</div>`;

    $("#appView").innerHTML = kpi + toolbar + cards;
    state.dlgList = filtered.map(s => ({ kind: "set", id: s.set_id }));
    bindCommonToolbarEvents();
  }

  function renderModulesView() {
    const dynOrder = state.dyn === "ALL" ? ["唐", "宋", "元", "明", "清"] : [state.dyn];
    const toolbar = `
      <div class="toolbar">
        <input class="search-input" id="inpSearch" type="search" placeholder="搜索模组中文名或目录名…" value="${esc(state.search)}">
        <button type="button" class="btn ghost sm" id="btnExpandAll">全部展开</button>
        <button type="button" class="btn ghost sm" id="btnCollapseAll">全部收起</button>
      </div>`;

    let html = toolbar;
    const allOpenable = [];

    for (const dyn of dynOrder) {
      const mods = (D.modules || []).filter(m =>
        (m.dynasties || []).includes(dyn) &&
        matchSearch([m.name, m.folder, m.dynasties.join(" ")])
      );
      if (!mods.length) continue;
      html += `<section class="dyn-section">
        <div class="dyn-header">
          <span class="dyn-badge dyn-${dyn}" style="font-size:13px;padding:3px 10px">${dyn}代</span>
          <h2>${dyn}代装备模组</h2>
          <span class="muted num">${mods.length} 个模组 · ${mods.reduce((a, m) => a + m.set_count, 0)} 套整装 · ${mods.reduce((a, m) => a + m.item_count, 0)} 件散件</span>
        </div>
        <div class="mod-list">`;

      for (const m of mods) {
        const modSets = (D.sets || []).filter(s => s.folder === m.folder);
        const modItems = (D.items || []).filter(it => it.folder === m.folder);
        const isOpen = state.expandedMods[m.folder] !== undefined
          ? state.expandedMods[m.folder]
          : (m.folder !== "CA_BloodSmoke_Items_1.2.x");
        const revCnt = modSets.filter(s => getRev("set", s.set_id)).length + modItems.filter(it => getRev("item", it.uid)).length;

        html += `<div class="mod-panel">
          <div class="mod-panel-head" data-toggle-mod="${esc(m.folder)}">
            <div class="mod-title-row">
              <span>${isOpen ? "▾" : "▸"}</span>
              ${dynBadgesHtml(m.dynasties)}
              <span class="mod-title">${esc(m.name)}</span>
              <span class="mod-folder">${esc(m.folder)}</span>
            </div>
            <div class="chip-row">
              <span class="slot-pill num">${modSets.length} 套穿搭</span>
              <span class="slot-pill num">${modItems.length} 件单品</span>
              <span class="slot-pill num">${m.tex_count} 张贴图</span>
              ${revCnt ? `<span class="slot-pill" style="background:var(--ok-soft);color:var(--ok)">已审 ${revCnt}</span>` : ""}
            </div>
          </div>`;

        if (isOpen) {
          html += `<div class="mod-panel-body">`;
          if (modSets.length) {
            html += `<div class="mod-subhead">整套穿搭 (${modSets.length})</div><div class="sets-grid" style="margin-bottom:16px">`;
            for (const s of modSets) {
              allOpenable.push({ kind: "set", id: s.set_id });
              const rev = getRev("set", s.set_id);
              const isBack = !!state.flipped[s.set_id];
              const imgSrc = (isBack && s.back_img) ? s.back_img : s.front_img;
              html += `
                <article class="card ${rev && rev.verdict ? "st-" + rev.verdict : ""}">
                  <div class="card-media ${s.is_horse ? "wide" : ""}" data-open-kind="set" data-open-id="${esc(s.set_id)}">
                    <img src="${esc(imgSrc)}" loading="lazy" alt="${esc(s.name)}">
                    ${s.back_img ? `<button type="button" class="flip-btn" data-flip-id="${esc(s.set_id)}">${isBack ? "↻ 正面" : "↻ 背面"}</button>` : ""}
                    ${verdictRibbonHtml(rev)}
                  </div>
                  <div class="card-body">
                    <div class="card-title">${esc(s.name)}</div>
                    ${quickBarHtml("set", s.set_id, rev)}
                  </div>
                </article>`;
            }
            html += `</div>`;
          }

          html += `<div class="mod-subhead">模组全部单件 (${modItems.length})</div><div class="items-grid">`;
          for (const it of modItems) {
            allOpenable.push({ kind: "item", id: it.uid });
            const rev = getRev("item", it.uid);
            const isBack = !!state.flipped[it.uid];
            const imgSrc = (isBack && it.back_img) ? it.back_img : it.front_img;
            html += `
              <article class="card ${rev && rev.verdict ? "st-" + rev.verdict : ""}">
                <div class="card-media" data-open-kind="item" data-open-id="${esc(it.uid)}">
                  <img src="${esc(imgSrc)}" loading="lazy" alt="${esc(it.name)}">
                  <div class="badges-tl"><span class="type-badge">${esc(it.type_cn)}</span></div>
                  ${it.back_img ? `<button type="button" class="flip-btn" data-flip-id="${esc(it.uid)}">${isBack ? "↻ 正面" : "↻ 背面"}</button>` : ""}
                  ${verdictRibbonHtml(rev)}
                </div>
                <div class="card-body">
                  <div class="card-title">${esc(it.name)}</div>
                  <div class="card-sub"><span class="num">${esc(it.id)}</span><span class="num">${(it.faces / 1000).toFixed(1)}k面</span></div>
                  ${quickBarHtml("item", it.uid, rev)}
                </div>
              </article>`;
          }
          html += `</div></div>`;
        }
        html += `</div>`;
      }
      html += `</div></section>`;
    }

    $("#appView").innerHTML = html;
    state.dlgList = allOpenable;
    bindCommonToolbarEvents();
    $("#btnExpandAll")?.addEventListener("click", () => {
      for (const m of D.modules) state.expandedMods[m.folder] = true;
      render();
    });
    $("#btnCollapseAll")?.addEventListener("click", () => {
      for (const m of D.modules) state.expandedMods[m.folder] = false;
      render();
    });
    $$("[data-toggle-mod]").forEach(el => el.addEventListener("click", () => {
      const f = el.dataset.toggleMod;
      const cur = state.expandedMods[f] !== undefined ? state.expandedMods[f] : (f !== "CA_BloodSmoke_Items_1.2.x");
      state.expandedMods[f] = !cur;
      render();
    }));
  }

  function renderItemsView() {
    const filtered = (D.items || []).filter(it => {
      if (state.hideBloodSmoke && it.folder === "CA_BloodSmoke_Items_1.2.x") return false;
      if (!matchDyn(it.dynasties)) return false;
      if (state.modFilter !== "ALL" && it.folder !== state.modFilter) return false;
      if (state.typeFilter !== "ALL" && it.type !== state.typeFilter) return false;
      if (!matchVerdict("item", it.uid)) return false;
      return matchSearch([it.name, it.id, it.mesh, it.mod_name, it.folder, it.type_cn]);
    });

    const typeCounts = {};
    for (const it of D.items || []) {
      if (state.hideBloodSmoke && it.folder === "CA_BloodSmoke_Items_1.2.x") continue;
      if (!matchDyn(it.dynasties)) continue;
      typeCounts[it.type] = (typeCounts[it.type] || 0) + 1;
    }
    const typesPresent = TYPE_ORDER.filter(t => typeCounts[t]);
    const typeCnMap = Object.fromEntries((D.items || []).map(it => [it.type, it.type_cn]));
    const modsInDyn = (D.modules || []).filter(m => matchDyn(m.dynasties) && (!state.hideBloodSmoke || m.folder !== "CA_BloodSmoke_Items_1.2.x"));

    const toolbar = `
      <div class="toolbar">
        <input class="search-input" id="inpSearch" type="search" placeholder="搜索单件名称、ID、网格名…" value="${esc(state.search)}">
        <select class="sel" id="selMod">
          <option value="ALL">全部模组 (${modsInDyn.length})</option>
          ${modsInDyn.map(m => `<option value="${esc(m.folder)}" ${state.modFilter === m.folder ? "selected" : ""}>[${m.dynasties.join("/")}] ${esc(m.name)} (${m.item_count})</option>`).join("")}
        </select>
        <button type="button" class="chip ${!state.hideBloodSmoke ? "active" : ""}" id="btnToggleBS" title="明代压缩包内附带的西式火器/制服大包 (177件)">
          ${state.hideBloodSmoke ? "已折叠「鲜血与硝烟」西式包(177) · 点此展开" : "已显示「鲜血与硝烟」西式包(177) · 点此折叠"}
        </button>
        <div class="chip-row" style="width:100%">
          <button type="button" class="chip ${state.typeFilter === "ALL" ? "active" : ""}" data-tf="ALL">全部部位</button>
          ${typesPresent.map(t => `<button type="button" class="chip ${state.typeFilter === t ? "active" : ""}" data-tf="${t}">${esc(typeCnMap[t] || t)} (${typeCounts[t]})</button>`).join("")}
        </div>
        <div class="chip-row" style="width:100%">
          ${[
            ["ALL", "全部状态"],
            ["UNREVIEWED", "未审阅"],
            ["ok", "✅ 选用"],
            ["star", "⭐ 将领"],
            ["warn", "⚠️ 待定"],
            ["bad", "❌ 弃用"],
          ].map(([k, lbl]) => `<button type="button" class="chip ${state.verdictFilter === k ? "active" : ""}" data-vf="${k}">${lbl}</button>`).join("")}
          <span class="result-meta num">显示 ${filtered.length} 件</span>
        </div>
      </div>`;

    const cards = filtered.length ? `<div class="items-grid">${filtered.map(it => {
      const rev = getRev("item", it.uid);
      const isBack = !!state.flipped[it.uid];
      const imgSrc = (isBack && it.back_img) ? it.back_img : it.front_img;
      const stCls = rev && rev.verdict ? "st-" + rev.verdict : "";
      const noteHtml = rev && (rev.note || (rev.tags && rev.tags.length))
        ? `<div class="card-note-preview">${esc([(rev.tags || []).join(" · "), rev.note].filter(Boolean).join(" — "))}</div>`
        : "";
      return `
        <article class="card ${stCls}">
          <div class="card-media" data-open-kind="item" data-open-id="${esc(it.uid)}">
            <img src="${esc(imgSrc)}" loading="lazy" alt="${esc(it.name)}">
            <div class="badges-tl">${dynBadgesHtml(it.dynasties)}<span class="type-badge">${esc(it.type_cn)}</span></div>
            ${it.back_img ? `<button type="button" class="flip-btn" data-flip-id="${esc(it.uid)}">${isBack ? "↻ 正面" : "↻ 背面"}</button>` : ""}
            ${verdictRibbonHtml(rev)}
          </div>
          <div class="card-body">
            <div class="card-title">${esc(it.name)}</div>
            <div class="card-sub">
              <span>${esc(it.mod_name)}</span>
              <span class="num">${(it.faces / 1000).toFixed(1)}k面</span>
            </div>
            ${noteHtml}
            ${quickBarHtml("item", it.uid, rev)}
          </div>
        </article>`;
    }).join("")}</div>` : `<div class="empty-state">当前筛选条件下没有匹配的单件装备。</div>`;

    $("#appView").innerHTML = toolbar + cards;
    state.dlgList = filtered.map(it => ({ kind: "item", id: it.uid }));
    bindCommonToolbarEvents();
    $("#btnToggleBS")?.addEventListener("click", () => {
      state.hideBloodSmoke = !state.hideBloodSmoke;
      render();
    });
    $$("[data-tf]").forEach(b => b.addEventListener("click", () => {
      state.typeFilter = b.dataset.tf;
      render();
    }));
  }

  function renderReviewsView() {
    const rows = [];
    for (const [id, rev] of Object.entries(store.sets || {})) {
      const s = SET_BY_ID[id];
      if (!s) continue;
      rows.push({ kind: "set", id, rev, title: s.name, sub: s.mod_name, dynasties: s.dynasties, thumb: s.front_img, kindCn: "整套穿搭" });
    }
    for (const [uid, rev] of Object.entries(store.items || {})) {
      const it = ITEM_BY_UID[uid];
      if (!it) continue;
      rows.push({ kind: "item", id: uid, rev, title: it.name, sub: `${it.mod_name} · ${it.type_cn}`, dynasties: it.dynasties, thumb: it.front_img, kindCn: "单件" });
    }
    const filtered = rows.filter(r =>
      matchDyn(r.dynasties) &&
      (state.reviewFilter === "ALL" || (r.rev.verdict || "") === state.reviewFilter)
    );

    const cntByV = { ok: 0, star: 0, warn: 0, bad: 0 };
    for (const r of rows) if (r.rev.verdict && cntByV[r.rev.verdict] !== undefined) cntByV[r.rev.verdict]++;

    const kpi = `
      <div class="kpi-strip">
        <div class="kpi-card"><span class="k-lbl">总计已审阅</span><span class="k-val">${rows.length}</span></div>
        <div class="kpi-card"><span class="k-lbl">✅ 选用</span><span class="k-val" style="color:var(--ok)">${cntByV.ok}</span></div>
        <div class="kpi-card"><span class="k-lbl">⭐ 将领候选</span><span class="k-val" style="color:var(--star)">${cntByV.star}</span></div>
        <div class="kpi-card"><span class="k-lbl">⚠️ 待定/需调</span><span class="k-val" style="color:var(--warn)">${cntByV.warn}</span></div>
        <div class="kpi-card"><span class="k-lbl">❌ 弃用</span><span class="k-val" style="color:var(--bad)">${cntByV.bad}</span></div>
      </div>`;

    const toolbar = `
      <div class="toolbar">
        <div class="chip-row">
          ${[["ALL", "全部"], ["ok", "✅ 选用"], ["star", "⭐ 将领"], ["warn", "⚠️ 待定"], ["bad", "❌ 弃用"]].map(([k, lbl]) =>
            `<button type="button" class="chip ${state.reviewFilter === k ? "active" : ""}" data-rf="${k}">${lbl}</button>`
          ).join("")}
        </div>
        <div style="margin-left:auto;display:flex;gap:8px">
          <button type="button" class="btn primary sm" id="btnCopyMd2">复制文本审阅清单</button>
          <button type="button" class="btn ghost sm" id="btnClearRev" style="color:var(--bad)">清空全部记录</button>
        </div>
      </div>`;

    const body = filtered.length ? `
      <table class="review-table">
        <thead><tr><th>预览</th><th>朝代 / 类型</th><th>名称与来源</th><th>结论</th><th>标签与备注</th><th>操作</th></tr></thead>
        <tbody>
          ${filtered.map(r => {
            const vm = VERDICT_MAP[r.rev.verdict];
            return `<tr>
              <td><img class="review-thumb" src="${esc(r.thumb)}" data-open-kind="${r.kind}" data-open-id="${esc(r.id)}" alt=""></td>
              <td>${dynBadgesHtml(r.dynasties)} <span class="slot-pill">${r.kindCn}</span></td>
              <td><strong>${esc(r.title)}</strong><div class="muted" style="font-size:12px">${esc(r.sub)}</div></td>
              <td>${vm ? `<span class="verdict-ribbon ${vm.cls}" style="position:static">${vm.label}</span>` : `<span class="muted">仅备注</span>`}</td>
              <td>
                <div class="slot-pills" style="margin-bottom:4px">${(r.rev.tags || []).map(t => `<span class="slot-pill" style="background:var(--jade-soft);color:var(--jade)">${esc(t)}</span>`).join("")}</div>
                <div style="font-size:12.5px">${esc(r.rev.note || "")}</div>
              </td>
              <td><button type="button" class="btn ghost sm" data-open-kind="${r.kind}" data-open-id="${esc(r.id)}">编辑</button></td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>` : `<div class="empty-state">还没有审阅记录。在「整套穿搭」或「全部单件散件」卡片上点击 ✅ 选用 / ⭐ 将领 / ⚠️ 待定 / ❌ 弃用 即可自动保存在本地浏览器。</div>`;

    $("#appView").innerHTML = kpi + toolbar + body;
    state.dlgList = filtered.map(r => ({ kind: r.kind, id: r.id }));
    $$("[data-rf]").forEach(b => b.addEventListener("click", () => { state.reviewFilter = b.dataset.rf; render(); }));
    $("#btnCopyMd2")?.addEventListener("click", copyReviewSummary);
    $("#btnClearRev")?.addEventListener("click", () => {
      if (!confirm("确定清空所有本地审阅记录吗？建议先导出 JSON 备份。")) return;
      store = emptyStore();
      saveStore();
      render();
      showToast("已清空审阅记录");
    });
    bindCardInteractions();
  }

  function bindCommonToolbarEvents() {
    $("#inpSearch")?.addEventListener("input", e => { state.search = e.target.value; render(); });
    $("#selMod")?.addEventListener("change", e => { state.modFilter = e.target.value; render(); });
    $$("[data-vf]").forEach(b => b.addEventListener("click", () => { state.verdictFilter = b.dataset.vf; render(); }));
    bindCardInteractions();
  }

  function bindCardInteractions() {
    $$("[data-flip-id]").forEach(btn => btn.addEventListener("click", e => {
      e.stopPropagation();
      const id = btn.dataset.flipId;
      state.flipped[id] = !state.flipped[id];
      render();
    }));
    $$("[data-qkind]").forEach(btn => btn.addEventListener("click", e => {
      e.stopPropagation();
      toggleVerdict(btn.dataset.qkind, btn.dataset.qid, btn.dataset.qv);
      render();
    }));
    $$("[data-open-kind]").forEach(el => el.addEventListener("click", () => {
      openLightbox(el.dataset.openKind, el.dataset.openId);
    }));
  }

  // ---------- Lightbox ----------
  const dlg = $("#lightboxDlg");

  function openLightbox(kind, id) {
    const idx = state.dlgList.findIndex(x => x.kind === kind && x.id === id);
    state.dlgIndex = idx;
    renderLightboxContent(kind, id);
    if (!dlg.open) dlg.showModal();
  }

  function renderLightboxContent(kind, id) {
    const rev = getRev(kind, id) || { verdict: "", tags: [], note: "" };
    let title = "", sub = "", frontImg = "", backImg = "", metaRows = [], partsHtml = "";

    if (kind === "set") {
      const s = SET_BY_ID[id];
      if (!s) return;
      title = s.name;
      sub = `${(s.dynasties || []).join("/")} · 模组：${s.mod_name} (${s.folder}) · ID: ${s.set_id}`;
      frontImg = s.front_img;
      backImg = s.back_img;
      metaRows = [
        ["朝代归属", (s.dynasties || []).join(" / ")],
        ["所属模组", `${s.mod_name} (${s.folder})`],
        ["套装件数", `${s.item_ids.length} 件组合`],
      ];
      const parts = (s.item_uids || []).map(u => ITEM_BY_UID[u]).filter(Boolean);
      if (parts.length) {
        partsHtml = `<div>
          <h3 style="margin:0 0 8px;font-size:14px">本套包含分件（点击查看单件详情）</h3>
          <div class="parts-strip">${parts.map(p => `
            <div class="part-mini" data-jump-item="${esc(p.uid)}">
              <img src="${esc(p.front_img)}" alt="${esc(p.name)}">
              <div class="pm-lbl"><div class="pm-type">${esc(p.type_cn)}</div>${esc(p.name)}</div>
            </div>`).join("")}</div>
        </div>`;
      }
    } else {
      const it = ITEM_BY_UID[id];
      if (!it) return;
      title = it.name;
      sub = `${(it.dynasties || []).join("/")} · ${it.type_cn} · 模组：${it.mod_name} · Mesh: ${it.mesh}`;
      frontImg = it.front_img;
      backImg = it.back_img;
      const st = it.stats || {};
      metaRows = [
        ["朝代归属", (it.dynasties || []).join(" / ")],
        ["所属模组", `${it.mod_name} (${it.folder})`],
        ["装备部位", `${it.type_cn} (${it.type})`],
        ["Item ID", it.id],
        ["MetaMesh", it.mesh],
        ["模型面数", `${it.faces.toLocaleString()} 三角面 / ${it.verts.toLocaleString()} 顶点`],
        ...(st.body_armor || st.head_armor || st.arm_armor || st.leg_armor
          ? [["骑砍护甲值", `头:${st.head_armor || "-"} 身:${st.body_armor || "-"} 臂:${st.arm_armor || "-"} 腿:${st.leg_armor || "-"} (${st.material_type || ""})`]]
          : []),
      ];
    }

    $("#dlgTitle").textContent = title;
    $("#dlgSub").textContent = sub;
    $("#dlgCopyId").dataset.copyVal = id;

    const imagesHtml = `
      <div class="dlg-stage">
        <div class="dlg-img-box">
          <img src="${esc(frontImg)}" alt="正面">
          <div class="dlg-img-cap">正面 3/4 视角</div>
        </div>
        ${backImg ? `<div class="dlg-img-box">
          <img src="${esc(backImg)}" alt="背面">
          <div class="dlg-img-cap">背面 3/4 视角</div>
        </div>` : ""}
      </div>`;

    const reviewHtml = `
      <div class="review-box">
        <h3>审阅打标（快捷键 1~4 结论 · ←/→ 翻页）</h3>
        <div class="verdict-row">
          ${VERDICTS.map(v => `<button type="button" class="qbtn ${rev.verdict === v.key ? "active-" + v.cls : ""}" data-dlg-v="${v.key}">${v.label} [${v.hotkey}]</button>`).join("")}
        </div>
        <div class="tag-pills">
          ${QUICK_TAGS.map(t => `<button type="button" class="tag-pill ${(rev.tags || []).includes(t) ? "active" : ""}" data-dlg-tag="${esc(t)}">${esc(t)}</button>`).join("")}
        </div>
        <textarea class="note-area" id="dlgNote" placeholder="输入自定义备注（如：给朱元璋做将领甲 / 去掉披风改兵种 / 头盔很好看单独拆出来）…">${esc(rev.note || "")}</textarea>
      </div>`;

    const infoHtml = `
      <div class="review-box">
        <h3>资产参数</h3>
        <table class="meta-table">
          ${metaRows.map(([k, v]) => `<tr><th>${esc(k)}</th><td class="num">${esc(v)}</td></tr>`).join("")}
        </table>
      </div>`;

    $("#dlgBody").innerHTML = imagesHtml + `<div class="dlg-grid">${reviewHtml}${infoHtml}</div>` + partsHtml;
    dlg.dataset.curKind = kind;
    dlg.dataset.curId = id;

    $$("[data-dlg-v]", dlg).forEach(b => b.addEventListener("click", () => {
      toggleVerdict(kind, id, b.dataset.dlgV);
      renderLightboxContent(kind, id);
      render();
    }));
    $$("[data-dlg-tag]", dlg).forEach(b => b.addEventListener("click", () => {
      const t = b.dataset.dlgTag;
      const cur = getRev(kind, id) || { verdict: "", tags: [], note: "" };
      const tags = new Set(cur.tags || []);
      if (tags.has(t)) tags.delete(t); else tags.add(t);
      setRev(kind, id, { tags: Array.from(tags) });
      renderLightboxContent(kind, id);
      render();
    }));
    $("#dlgNote", dlg)?.addEventListener("input", e => {
      setRev(kind, id, { note: e.target.value });
      render();
    });
    $$("[data-jump-item]", dlg).forEach(el => el.addEventListener("click", () => {
      openLightbox("item", el.dataset.jumpItem);
    }));
  }

  function stepLightbox(delta) {
    if (!state.dlgList.length || state.dlgIndex < 0) return;
    const next = (state.dlgIndex + delta + state.dlgList.length) % state.dlgList.length;
    state.dlgIndex = next;
    const target = state.dlgList[next];
    renderLightboxContent(target.kind, target.id);
  }

  // ---------- Export / Copy ----------
  function buildSummaryText() {
    const lines = [`# 唐宋元明清装备包 v4 审阅清单 (${new Date().toLocaleString()})`, ""];
    const groupBy = vKey => {
      const out = [];
      for (const [id, r] of Object.entries(store.sets || {})) {
        if ((r.verdict || "") !== vKey) continue;
        const s = SET_BY_ID[id];
        if (!s) continue;
        out.push(`- [整套][${s.dynasties.join("/")}] ${s.name} (${s.folder})${r.tags && r.tags.length ? " 【" + r.tags.join("、") + "】" : ""}${r.note ? " — " + r.note : ""}`);
      }
      for (const [uid, r] of Object.entries(store.items || {})) {
        if ((r.verdict || "") !== vKey) continue;
        const it = ITEM_BY_UID[uid];
        if (!it) continue;
        out.push(`- [${it.type_cn}][${it.dynasties.join("/")}] ${it.name} (${it.folder}/${it.id})${r.tags && r.tags.length ? " 【" + r.tags.join("、") + "】" : ""}${r.note ? " — " + r.note : ""}`);
      }
      return out;
    };
    for (const v of VERDICTS) {
      const arr = groupBy(v.key);
      if (arr.length) {
        lines.push(`## ${v.label} (${arr.length})`, ...arr, "");
      }
    }
    const notesOnly = groupBy("");
    if (notesOnly.length) lines.push(`## 仅备注 (${notesOnly.length})`, ...notesOnly, "");
    return lines.join("\n");
  }

  function copyReviewSummary() {
    const txt = buildSummaryText();
    copyText(txt);
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `装备包v4审阅意见_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("已导出审阅 JSON");
  }

  // ---------- Main Render ----------
  function render() {
    updateBadges();
    if (state.tab === "sets") renderSetsView();
    else if (state.tab === "modules") renderModulesView();
    else if (state.tab === "items") renderItemsView();
    else if (state.tab === "reviews") renderReviewsView();
  }

  function init() {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "light" || savedTheme === "dark") {
      document.documentElement.dataset.theme = savedTheme;
    }

    $("#buildMeta").textContent = `${(D.modules || []).length} 个模组 · ${(D.sets || []).length} 套整装 · ${(D.items || []).length} 件装备/兵器 · 生成于 ${D.meta?.built_at || ""}`;

    $$("#dynSwitch button").forEach(btn => btn.addEventListener("click", () => {
      state.dyn = btn.dataset.dyn;
      state.modFilter = "ALL";
      $$("#dynSwitch button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    }));

    $$("#tabbar button").forEach(btn => btn.addEventListener("click", () => {
      state.tab = btn.dataset.tab;
      $$("#tabbar button").forEach(b => b.setAttribute("aria-selected", String(b === btn)));
      render();
    }));

    $("#btnGoReviews").addEventListener("click", () => {
      state.tab = "reviews";
      $$("#tabbar button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === "reviews")));
      render();
    });
    $("#btnExportJson").addEventListener("click", exportJson);
    $("#btnImportJson").addEventListener("click", () => $("#importFileInput").click());
    $("#importFileInput").addEventListener("change", e => {
      const f = e.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const obj = JSON.parse(reader.result);
          store = { schema: "blv4.armour.review.v1", updated_at: new Date().toISOString(), sets: obj.sets || {}, items: obj.items || {} };
          saveStore();
          render();
          showToast("已导入审阅 JSON");
        } catch { showToast("JSON 格式无效"); }
      };
      reader.readAsText(f);
      e.target.value = "";
    });
    $("#btnCopySummary").addEventListener("click", copyReviewSummary);
    $("#btnTheme").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      localStorage.setItem(THEME_KEY, next);
    });

    $("#dlgClose").addEventListener("click", () => dlg.close());
    $("#dlgPrev").addEventListener("click", () => stepLightbox(-1));
    $("#dlgNext").addEventListener("click", () => stepLightbox(1));
    $("#dlgCopyId").addEventListener("click", () => copyText($("#dlgCopyId").dataset.copyVal || ""));
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

    window.addEventListener("keydown", e => {
      if (!dlg.open) return;
      if (document.activeElement && document.activeElement.tagName === "TEXTAREA") return;
      if (e.key === "ArrowLeft") { e.preventDefault(); stepLightbox(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); stepLightbox(1); }
      else if (["1", "2", "3", "4"].includes(e.key)) {
        const v = VERDICTS[Number(e.key) - 1];
        if (v && dlg.dataset.curKind && dlg.dataset.curId) {
          toggleVerdict(dlg.dataset.curKind, dlg.dataset.curId, v.key);
          renderLightboxContent(dlg.dataset.curKind, dlg.dataset.curId);
          render();
        }
      }
    });

    render();
  }

  init();
})();
