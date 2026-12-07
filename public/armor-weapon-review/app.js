(function () {
  const D = window.REVIEW_DATA;
  const storeKey = "ym_ss_v30_review_v1";
  let feedback = {};
  try { feedback = JSON.parse(localStorage.getItem(storeKey) || "{}"); } catch (_) {}

  function saveFeedback() {
    try { localStorage.setItem(storeKey, JSON.stringify(feedback)); } catch (_) {}
  }

  // Lightbox
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lbImg");
  const lbCap = document.getElementById("lbCap");
  window.openLB = function (src, cap) {
    if (!src) return;
    lbImg.src = src;
    lbCap.textContent = cap || "";
    lb.classList.remove("hidden");
  };
  document.getElementById("lbClose").onclick = () => lb.classList.add("hidden");
  lb.onclick = (e) => { if (e.target === lb) lb.classList.add("hidden"); };

  // Main Tabs
  document.querySelectorAll("#mainTabs .tab").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("#mainTabs .tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
    };
  });

  // KPIs
  const m = D.meta, wm = D.web_meta;
  document.getElementById("cntArmors").textContent = m.total_armors;
  document.getElementById("cntStarts").textContent = m.yuanmo_starts + m.shaosong_starts;
  document.getElementById("cntWeapons").textContent = m.total_tripo_weapons;
  document.getElementById("cntShields").textContent = m.total_shield_patterns;

  const kpis = [
    { val: `${m.total_armors} 套`, lbl: "可换历史盔甲池（零 T1/T2）", sub: `T3:${m.tier_counts.T3} · T4:${m.tier_counts.T4} · T5:${m.tier_counts.T5} · 将领甲:${m.tier_counts["将领甲"]}` },
    { val: "0 套原版甲", lbl: "彻底屏蔽原版汉末盔甲", sub: "全部 46 套汉末/八王甲移出掉落与初始池" },
    { val: `${m.yuanmo_starts} + ${m.shaosong_starts}`, lbl: "开局核心名将配甲方案", sub: "元末 33 将 + 绍宋 29 将，全部支持脱换" },
    { val: `${m.total_tripo_weapons} 件`, lbl: "Tripo 3D 武器缺口建模清单", sub: `另已有 85+ 现成 3K 授权/战锤模型零成本复用` },
    { val: `${m.total_shield_patterns} 款`, lbl: "大盾彩绘花纹拓展方案", sub: "复用尖顶/方顶大盾模型，直接换贴图实装" },
  ];
  document.getElementById("kpiGrid").innerHTML = kpis.map((k) =>
    `<div class="kpi"><div class="val">${k.val}</div><div class="lbl">${k.lbl}</div><div class="sub">${k.sub}</div></div>`
  ).join("");

  // Vanilla 3K icon style reference box
  if (wm.vanilla_refs && wm.vanilla_refs.length) {
    document.getElementById("vanillaRefBox").innerHTML =
      `<div style="font-size:13px;font-weight:700;color:#4e463e;">3K 人物装备界面甲衣图标原生规范（360×360 & 139×139 透明 RGBA 无头悬浮甲衣）：</div>` +
      wm.vanilla_refs.map((u, i) => `<div class="vanilla-sample"><img src="${u}" /><span>原版风格参考 ${i + 1}<br/>360×360 RGBA</span></div>`).join("");
  }

  // Review bar helper
  function reviewBarHTML(key) {
    const cur = feedback[key] || {};
    return `
      <div class="review-bar" data-rkey="${key}">
        <button class="rbtn ok ${cur.status === 'ok' ? 'on' : ''}" data-act="ok">✓ 确认</button>
        <button class="rbtn edit ${cur.status === 'edit' ? 'on' : ''}" data-act="edit">✎ 需改</button>
        <input class="rnote" type="text" placeholder="备注（如改名/换甲）" value="${(cur.note || '').replace(/"/g, '&quot;')}" />
      </div>`;
  }

  function bindReviewBars(root) {
    root.querySelectorAll(".review-bar").forEach((bar) => {
      const k = bar.dataset.rkey;
      const card = bar.closest(".armor-card, .weapon-card, .shield-card, .start-card");
      bar.querySelectorAll(".rbtn").forEach((btn) => {
        btn.onclick = () => {
          const act = btn.dataset.act;
          feedback[k] = feedback[k] || {};
          feedback[k].status = feedback[k].status === act ? "" : act;
          saveFeedback();
          bar.querySelectorAll(".rbtn").forEach((b) => b.classList.toggle("on", b.dataset.act === feedback[k].status));
          if (card) {
            card.classList.toggle("reviewed-ok", feedback[k].status === "ok");
            card.classList.toggle("reviewed-edit", feedback[k].status === "edit");
          }
        };
      });
      const inp = bar.querySelector(".rnote");
      inp.oninput = () => {
        feedback[k] = feedback[k] || {};
        feedback[k].note = inp.value;
        saveFeedback();
      };
    });
  }

  // TAB 2: 76 ARMORS
  let armTier = "ALL", armMod = "ALL", armQ = "";
  const armorNotice = document.getElementById("armorNotice");
  armorNotice.innerHTML = wm.gen_armor_cnt === m.total_armors
    ? `✅ 全部 <strong>${m.total_armors}</strong> 套原版油画风格 3K 透明 RGBA 无头甲衣图标已生成就绪（左：油画装备图标 / 右：3D 原模对照；战场换甲严格「换甲不换头」）。`
    : `📌 <strong>当前预览说明</strong>：网页里目前先挂了 <strong>${wm.ref_armor_cnt}/${m.total_armors}</strong> 套盔甲的 <strong>3D 原模/兵牌参考图</strong>（仅用于核对每套甲的款式、中文名与属性）；<strong>最终人物装备界面的 76 张甲衣图标</strong>将严格按原版 3K <strong>厚涂油画风无头浮空甲衣（360×360 & 139×139 透明 RGBA）</strong>逐套生成替换！战场 3D 绑定严格遵守<strong>「换甲不换头」</strong>（纯甲身 VMD，剥离一切头盔/头部）。`;

  function renderArmors() {
    const grid = document.getElementById("armorGrid");
    const list = D.armors.filter((a) => {
      if (armTier !== "ALL" && a.tier !== armTier) return false;
      if (armMod !== "ALL" && a.mod !== armMod) return false;
      if (armQ) {
        const hay = `${a.cn_name} ${a.id} ${a.stats} ${a.passive} ${a.lore} ${a.weight_class}`.toLowerCase();
        if (!hay.includes(armQ)) return false;
      }
      return true;
    });
    const modLabel = { both: "元末+绍宋", yuanmo: "仅元末", shaosong: "仅绍宋" };
    grid.innerHTML = list.map((a) => {
      const fk = "armor:" + a.id;
      const st = (feedback[fk] || {}).status || "";
      const hasBoth = a.icon_url && a.ref_url;
      let media = "";
      if (hasBoth) {
        media = `<img src="${a.icon_url}" title="3K 透明甲衣立绘" /><img src="${a.ref_url}" title="3D 实装原模" />`;
      } else if (a.icon_url) {
        media = `<img src="${a.icon_url}" />`;
      } else if (a.ref_url) {
        media = `<img src="${a.ref_url}" />`;
      } else {
        media = `<div class="placeholder-box">待生成 3K 透明甲衣立绘<br/><span style="font-size:11px;color:#8e95a3;">${a.visual_prompt.slice(0, 90)}...</span></div>`;
      }
      const clickSrc = a.icon_url || a.ref_url || "";
      return `
        <div class="armor-card ${st === 'ok' ? 'reviewed-ok' : st === 'edit' ? 'reviewed-edit' : ''}">
          <div class="armor-media ${hasBoth ? 'split' : ''}" onclick="openLB('${clickSrc}', '${a.cn_name} (${a.tier} · 护甲${a.armour_val})')">
            <span class="tag-tl bg-${a.tier}">#${String(a.idx).padStart(2, '0')} ${a.tier} · ${a.weight_class}</span>
            <span class="tag-tr">${modLabel[a.mod]}</span>
            ${media}
          </div>
          <div class="armor-body">
            <div class="armor-title"><span>${a.cn_name}</span><span class="armor-id">${a.id}</span></div>
            <div class="stat-line">${a.stats}</div>
            <div class="passive-line">特效：${a.passive}</div>
            <div class="lore-line">${a.lore}</div>
            ${reviewBarHTML(fk)}
          </div>
        </div>`;
    }).join("");
    bindReviewBars(grid);
  }
  document.querySelectorAll("#armorTierFilters .chip").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll("#armorTierFilters .chip").forEach((x) => x.classList.remove("active"));
      b.classList.add("active"); armTier = b.dataset.tier; renderArmors();
    };
  });
  document.querySelectorAll("#armorModFilters .chip").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll("#armorModFilters .chip").forEach((x) => x.classList.remove("active"));
      b.classList.add("active"); armMod = b.dataset.mod; renderArmors();
    };
  });
  document.getElementById("armorSearch").oninput = (e) => { armQ = e.target.value.trim().toLowerCase(); renderArmors(); };
  renderArmors();

  // TAB 3: STARTING ASSIGNMENTS
  let sMod = "yuanmo", sQ = "";
  function renderStarts() {
    const grid = document.getElementById("startsGrid");
    const src = sMod === "yuanmo" ? D.yuanmo_starts : D.shaosong_starts;
    const list = src.filter((r) => !sQ || `${r.general} ${r.faction} ${r.role} ${r.armour_name} ${r.note}`.toLowerCase().includes(sQ));
    grid.innerHTML = list.map((r) => {
      const fk = `start:${sMod}:${r.general}`;
      const st = (feedback[fk] || {}).status || "";
      const thumb = r.img_url
        ? `<img src="${r.img_url}" />`
        : `<span style="color:#9aa2b0;font-size:11px;text-align:center;padding:4px;">${r.armour_name}</span>`;
      return `
        <div class="start-card ${st === 'ok' ? 'reviewed-ok' : st === 'edit' ? 'reviewed-edit' : ''}">
          <div class="start-thumb" onclick="openLB('${r.img_url || ''}', '${r.general} — ${r.armour_name}')">${thumb}</div>
          <div class="start-info">
            <div class="start-head">
              <span class="start-name">${r.general} <span class="badge">${r.role}</span></span>
              <span class="start-fac">${r.faction}</span>
            </div>
            <div class="start-arm">[${r.tier}] ${r.armour_name}</div>
            <div class="stat-line">${r.stats}</div>
            <div class="lore-line">${r.note}</div>
            ${reviewBarHTML(fk)}
          </div>
        </div>`;
    }).join("");
    bindReviewBars(grid);
  }
  document.querySelectorAll("#startModToggle .chip").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll("#startModToggle .chip").forEach((x) => x.classList.remove("active"));
      b.classList.add("active"); sMod = b.dataset.smod; renderStarts();
    };
  });
  document.getElementById("startSearch").oninput = (e) => { sQ = e.target.value.trim().toLowerCase(); renderStarts(); };
  renderStarts();

  // TAB 4: WEAPONS
  document.getElementById("tier0Grid").innerHTML = D.tier0_existing_weapons.map((g) => `
    <div class="tier0-box">
      <h3><span>${g.cat}</span><span class="badge">${g.count} 件 · ${g.status}</span></h3>
      <ul>${g.items.map((x) => `<li>${x}</li>`).join("")}</ul>
    </div>`).join("");

  document.getElementById("wpnNotice").innerHTML = wm.gen_wpn_cnt === m.total_tripo_weapons
    ? `✅ 全部 <strong>18</strong> 张纯白底 Tripo 3D 武器建模参考图已生成完毕，点击每张卡片的「下载 PNG 原图」即可直接丢给 Tripo 3D 建模！`
    : `📌 已生成 <strong>${wm.gen_wpn_cnt}/${m.total_tripo_weapons}</strong> 张 Tripo 武器建模图（其余待生图额度重置后自动补全）；下方已完整列出全部 18 件缺口的历史形制与替换范围，你可以先确认是否需要增删武器！`;

  let wPrio = "ALL";
  function renderWeapons() {
    const grid = document.getElementById("weaponGrid");
    const list = D.tripo_weapons.filter((w) => wPrio === "ALL" || w.priority === wPrio);
    grid.innerHTML = list.map((w) => {
      const fk = "wpn:" + w.id;
      const st = (feedback[fk] || {}).status || "";
      const media = w.img_url
        ? `<img src="${w.img_url}" />`
        : `<div class="placeholder-box" style="color:#666;">⏳ 待生成纯白底 Tripo 3D 建模参考图<br/>（正侧两视图 · 无手无人 · PBR 材质清晰）</div>`;
      return `
        <div class="weapon-card ${st === 'ok' ? 'reviewed-ok' : st === 'edit' ? 'reviewed-edit' : ''}">
          <div class="weapon-media" onclick="openLB('${w.img_url || ''}', '[${w.priority}] ${w.name}')">
            <span class="prio-tag prio-${w.priority}-bg">${w.priority}</span>
            <span class="tag-tr">${w.mod}</span>
            ${media}
          </div>
          <div class="armor-body">
            <div class="armor-title"><span>${w.name}</span><span class="armor-id">${w.id}</span></div>
            <div class="stat-line">覆盖范围：${w.target}</div>
            <div class="passive-line">替换旧模型：${w.replaces}</div>
            <div class="lore-line">${w.hist_notes}</div>
            ${w.download_url ? `<a class="dl-btn" href="${w.download_url}" download="${w.id}.png">⬇ 下载 Tripo 建模原图 PNG</a>` : ""}
            ${reviewBarHTML(fk)}
          </div>
        </div>`;
    }).join("");
    bindReviewBars(grid);
  }
  document.querySelectorAll("#wpnPrioFilters .chip").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll("#wpnPrioFilters .chip").forEach((x) => x.classList.remove("active"));
      b.classList.add("active"); wPrio = b.dataset.prio; renderWeapons();
    };
  });
  renderWeapons();

  // TAB 5: 24 SHIELD PATTERNS
  const refLabels = [
    "dyzz_dp · 尖顶黑底红眼虎面",
    "dyzz_dp1 · 尖顶朱红白浪王字虎",
    "dyzz_dp2 · 方顶黑金烈焰麒麟",
    "dyzz_dp3 · 方顶青蓝赤焰神狮",
  ];
  document.getElementById("refShieldsRow").innerHTML = (wm.ref_shields || []).map((u, i) => `
    <div class="ref-shield-box" onclick="openLB('${u}', '${refLabels[i] || u}')">
      <img src="${u}" />
      <div>${refLabels[i] || u}</div>
    </div>`).join("");

  document.getElementById("shieldNotice").innerHTML = wm.gen_shd_cnt === m.total_shield_patterns
    ? `✅ 全部 <strong>24</strong> 款大盾彩绘花纹图已生成完毕，点击大图可核对对称构图与矿物颜料质感！`
    : `📌 已生成 <strong>${wm.gen_shd_cnt}/${m.total_shield_patterns}</strong> 款大盾彩绘花纹图（待生图额度重置后自动补全并刷新本页）；下方已按势力与兵系规划好全部 24 款大盾花纹主题供审阅！`;

  const sGrid = document.getElementById("shieldGrid");
  sGrid.innerHTML = D.shield_patterns.map((s, i) => {
    const fk = "shield:" + s.id;
    const st = (feedback[fk] || {}).status || "";
    const media = s.img_url
      ? `<img src="${s.img_url}" />`
      : `<div class="placeholder-box">⏳ 待生成大盾彩绘花纹<br/>${s.shape}</div>`;
    return `
      <div class="shield-card ${st === 'ok' ? 'reviewed-ok' : st === 'edit' ? 'reviewed-edit' : ''}">
        <div class="shield-media" onclick="openLB('${s.img_url || ''}', '#${i + 1} ${s.name}')">
          <span class="tag-tl bg-T4">#${String(i + 1).padStart(2, '0')} ${s.shape.split(' ')[0]}</span>
          ${media}
        </div>
        <div class="armor-body">
          <div class="armor-title"><span>${s.name}</span></div>
          <div class="stat-line">${s.faction}</div>
          <div class="lore-line">${s.desc}</div>
          ${reviewBarHTML(fk)}
        </div>
      </div>`;
  }).join("");
  bindReviewBars(sGrid);

  // Export Markdown review summary
  document.getElementById("btnExport").onclick = () => {
    const lines = ["# 元末 & 绍宋 V3.0 盔甲/武器/大盾审阅意见\n"];
    const entries = Object.entries(feedback).filter(([, v]) => v.status || v.note);
    if (!entries.length) {
      lines.push("（尚未勾选任何修改或确认项，整体通过）");
    } else {
      for (const [k, v] of entries) {
        const tag = v.status === "edit" ? "[需修改]" : v.status === "ok" ? "[已确认]" : "[备注]";
        lines.push(`- ${tag} \`${k}\` ${v.note ? "：" + v.note : ""}`);
      }
    }
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      const btn = document.getElementById("btnExport");
      btn.textContent = "✅ 已复制 Markdown 审阅意见！";
      setTimeout(() => { btn.textContent = "📋 复制审阅意见 (Markdown)"; }, 2200);
    });
  };
})();
