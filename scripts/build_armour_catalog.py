#!/usr/bin/env python3
"""Generate curated Yuanmo & Shaosong armour catalog + live T1-T6 faction rosters for TotalWarMod.github.io/armours/.

Outputs:
  1. public/armours/armour_catalog.js  — Curated & deduplicated armour pool for Yuanmo + Shaosong selection:
       - Discards: 购买·明(HRT精品), 自制精修(v09), 九州自制, ALL 清军甲, ALL 购买/shared明军甲 & 10模型包
       - Explicit Ming/10-model keeps: 明·水兵 (mjsb0706), 戚家军 (Qijiajun01), 明·边军 (mjbj0711), 明式白银全身札甲 (dyzz_gj)
       - Deduplicates: standalone 内衬 sets (attached as notes on parent armour), duplicate robes,
         and 17 visual+structural duplicate clusters in Warhammer 3 (111 -> ~70 unique)
  2. public/armours/rosters_data.js    — Full Yuanmo (44 factions / 105 lines / 465 units) &
       Shaosong (48 factions / 114 lines / 567 units) T1-T6 rosters with real 640x860 model images,
       full stats, weapons, attributes, abilities, tags, and tactical notes.
"""
from __future__ import annotations

import json
import re
import struct
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

import numpy as np
from PIL import Image

WORKSPACE = Path(r"c:\Users\WhileBug\Desktop\TotalWarMod")
SITE_ROOT = WORKSPACE / "_publish_repos/TotalWarMod.github.io"
PUBLIC = SITE_ROOT / "public"
EXTRA_PACK_DIR = Path(r"C:\Users\WhileBug\Desktop\没提取的装备包\三国模型资产包_PACK")
SCRATCH = Path(r"C:\Users\WhileBug\.gemini\antigravity\brain\d3e6d735-4445-48ec-b4dd-029fe45e4909\scratch")
ROSTER_V4_DIR = WORKSPACE / "design/song_yuan_v4_20261124"

MANIFEST_PATH = SCRATCH / "master_manifest_v2.json"
LINE_MAP_PATH = SCRATCH / "roster_line_mapping.json"
EXISTING_IMG_DIR = PUBLIC / "armours/img/existing"
ROSTER_IMG_DIR = PUBLIC / "armours/img/rosters"
OUT_ARMOUR_JS = PUBLIC / "armours/armour_catalog.js"
OUT_ROSTERS_JS = PUBLIC / "armours/rosters_data.js"

ARMOUR_SLOTS = {"HeadArmor", "BodyArmor", "Cape", "HandArmor", "LegArmor", "HorseHarness"}
SLOT_CN_MAP = {
    "HeadArmor": "头盔",
    "BodyArmor": "身甲",
    "Cape": "肩披/罩袍",
    "HandArmor": "护臂",
    "LegArmor": "腿甲/战靴",
    "HorseHarness": "战马具装",
}

# Explicit keep folders in 04_ming_armour_v4_models.pack (user requested: 明·水兵, 戚家军, 明·边军 mjbj0711)
MING_V4_KEEP_FOLDERS = {"mjsb0706", "qijiajun01", "mjbj0711"}
# Explicit keep from 10-model pack (user requested: 明式白银全身札甲)
DYZZ_KEEP_IDS = {"dyzz_gj"}
# Discarded extra_v4 specific sets (Ming armours tucked in Song/Yuan packs + duplicate robes)
EXTRA_V4_DROP_IDS = {
    "Feng_Mingshenjiying__set_0",  # 明·神机营 in 03_yuan
    "QL_gfzbbao__set_3",           # 国风明朝金漆鱼鳞甲
    "QL_gfzbbao__set_4",           # 国风明朝银漆鱼鳞甲
    "QL_gfzbbao__set_5",           # 国风明朝黑漆鱼鳞甲
    "Feng_Tangxuanjiajun__set_0",  # 重复唐-缺胯袍
    "Feng_Lianghonyuplus__set_1",  # 梁红玉原版（保留增强版）
}


def read_pfh5_names(pack_path: Path) -> list[str]:
    names = []
    with pack_path.open("rb") as f:
        magic, flags, _pfc, pfs, fc, fs, _ts = struct.unpack("<4s6I", f.read(28))
        assert magic == b"PFH5", f"Bad magic in {pack_path}"
        has_ts = bool(flags & 0x40)
        if pfs:
            f.seek(pfs, 1)
        idx = f.read(fs)
    pos = 0
    for _ in range(fc):
        pos += 4
        if has_ts:
            pos += 4
        pos += 1
        end = idx.index(0, pos)
        names.append(idx[pos:end].decode("utf-8", "replace").replace("\\", "/"))
        pos = end + 1
    return names


def infer_dynasties(item_id: str, name: str, subsource: str, desc: str = "", pool: str = "") -> list[str]:
    text = f"{item_id} {name} {subsource} {desc}".lower()
    dyns = []
    if any(k in text for k in ("唐", "tang")):
        dyns.append("唐")
    if any(k in text for k in ("宋", "辽", "金-", "金朝", "铁浮图", "铁林军", "步人甲", "西夏", "背嵬", "sy_s", "sy_j", "sy_l", "sy_x", "绍宋", "源平", "ssjp_")):
        dyns.append("宋")
    if any(k in text for k in ("元-", "元·", "元末", "蒙古", "怯薛", "回回", "红巾", "sy_y", "mongol", "huihui")):
        dyns.append("元")
    if any(k in text for k in ("明", "戚家军", "边军", "水兵", "火药", "dyzz_gj", "ym_wh_")):
        dyns.append("明")
    if not dyns:
        if pool == "wh3":
            dyns.extend(["宋", "元", "通用"])
        elif pool == "m2tw":
            dyns.extend(["通用"])
        else:
            dyns.append("通用")
    return list(dict.fromkeys(dyns))


def fg_signature(p: Path):
    im = Image.open(p).convert("RGB").resize((120, 160), Image.Resampling.BILINEAR)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    bg = arr[2, 2]
    mask = np.abs(arr - bg).sum(axis=2) > 0.08
    ys, xs = np.where(mask)
    if len(ys) < 20:
        crop = arr
    else:
        crop = arr[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
    crop_im = Image.fromarray((crop * 255).astype(np.uint8)).resize((48, 64), Image.Resampling.BILINEAR)
    c_arr = np.asarray(crop_im, dtype=np.float32) / 255.0
    c_mask = np.abs(c_arr - bg).sum(axis=2) > 0.08
    return c_arr, c_mask


def fg_distance(a, b) -> float:
    arr1, m1 = a
    arr2, m2 = b
    union = m1 | m2
    inter = m1 & m2
    iou = float(inter.sum()) / max(1, int(union.sum()))
    if iou < 0.72:
        return 1.0
    mae = float(np.abs(arr1[union] - arr2[union]).mean())
    t_u = union[16:52, :]
    t_mae = float(np.abs(arr1[16:52, :][t_u] - arr2[16:52, :][t_u]).mean()) if t_u.sum() > 20 else 1.0
    return min(mae, t_mae * 1.05)


def body_only_signature(p: Path):
    """Bottom-anchored body-only crop (boots up to collar, completely excluding helmet/plume)."""
    im = Image.open(p).convert("RGB").resize((160, 215), Image.Resampling.BILINEAR)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    bg = arr[2, 2]
    mask = np.abs(arr - bg).sum(axis=2) > 0.08
    ys, xs = np.where(mask)
    if len(ys) < 30:
        return np.zeros((48, 48, 3), np.float32), np.zeros((48, 48), bool)
    y1 = int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    w = max(20, x1 - x0)
    y_top = max(0, int(y1 - w * 0.92))
    crop = arr[y_top:y1 + 1, x0:x1 + 1]
    crop_im = Image.fromarray((crop * 255).astype(np.uint8)).resize((48, 48), Image.Resampling.BILINEAR)
    c_arr = np.asarray(crop_im, dtype=np.float32) / 255.0
    c_mask = np.abs(c_arr - bg).sum(axis=2) > 0.08
    return c_arr, c_mask


def body_only_distance(a, b) -> float:
    arr1, m1 = a
    arr2, m2 = b
    union = m1 | m2
    inter = m1 & m2
    iou = float(inter.sum()) / max(1, int(union.sum()))
    if iou < 0.80:
        return 1.0
    return float(np.abs(arr1[union] - arr2[union]).mean())


def deduplicate_wh3(wh3_items: list[dict]) -> tuple[list[dict], dict[str, list[str]]]:
    """Merge visual (full + body-only helmet-invariant) & metadata duplicate clusters in Warhammer 3 armours."""
    ex_list = json.loads((WORKSPACE / "design/jiashen_roster_v2_20261120/armour/existing.json").read_text("utf-8"))
    ex_by_id = {x["id"].lower(): x for x in ex_list}
    wl_items = {
        k.lower(): v
        for k, v in json.loads((ROSTER_V4_DIR / "armour_whitelist.json").read_text("utf-8")).get("items_by_id", {}).items()
    }

    sigs = {}
    bsigs = {}
    for x in wh3_items:
        p = EXISTING_IMG_DIR / f"{x['safe_id']}_front.webp"
        sigs[x["id"]] = fg_signature(p)
        bsigs[x["id"]] = body_only_signature(p)

    ids = [x["id"] for x in wh3_items]
    by_id = {x["id"]: x for x in wh3_items}
    adj = defaultdict(set)

    # 1. Visual foreground similarity (full + helmet-excluded body-only!)
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            if fg_distance(sigs[ids[i]], sigs[ids[j]]) < 0.075 or body_only_distance(bsigs[ids[i]], bsigs[ids[j]]) < 0.085:
                adj[ids[i]].add(ids[j])
                adj[ids[j]].add(ids[i])

    # 2. Structural metadata (duplicate_of / visual_body_id / style_family)
    fams = defaultdict(list)
    for x in wh3_items:
        iid = x["id"].lower()
        ex = ex_by_id.get(iid)
        if ex:
            if ex.get("duplicate_of"):
                rep = ex["duplicate_of"].lower()
                for x2 in wh3_items:
                    if x2["id"].lower() == rep:
                        adj[x["id"]].add(x2["id"])
                        adj[x2["id"]].add(x["id"])
            if ex.get("style_family"):
                fams[ex["style_family"]].append(x["id"])
        w = wl_items.get(iid)
        if w and w.get("visual_body_id"):
            vb = w["visual_body_id"].lower()
            for x2 in wh3_items:
                w2 = wl_items.get(x2["id"].lower())
                if w2 and w2.get("visual_body_id", "").lower() == vb and x2["id"] != x["id"]:
                    adj[x["id"]].add(x2["id"])
                    adj[x2["id"]].add(x["id"])
    for mems in fams.values():
        if len(mems) > 1:
            for m in mems[1:]:
                adj[mems[0]].add(m)
                adj[m].add(mems[0])

    # Connected components -> pick best representative per cluster
    def rep_score(it: dict):
        iid = it["id"]
        is_named = 1 if iid.startswith(("ym_wh_", "ym_cw_")) else 0
        has_cn = 1 if not it["name"].startswith(("ym_", "wh3", "战锤甲胄")) else 0
        has_head = 1 if (it.get("head_ws") or it.get("height", 0) >= 1.8) else 0
        return (is_named, has_cn, has_head, it.get("tris", 0))

    visited = set()
    kept = []
    aliases_map = {}
    for iid in ids:
        if iid in visited:
            continue
        comp = []
        st = [iid]
        while st:
            cur = st.pop()
            if cur in visited:
                continue
            visited.add(cur)
            comp.append(cur)
            for nb in adj[cur]:
                if nb not in visited:
                    st.append(nb)
        comp_items = [by_id[c] for c in comp]
        comp_items.sort(key=rep_score, reverse=True)
        best = comp_items[0]
        kept.append(best)
        if len(comp_items) > 1:
            aliases_map[best["id"]] = [c["id"] for c in comp_items[1:]]
    return kept, aliases_map


def build_armour_catalog() -> tuple[dict, dict[str, dict]]:
    """Build curated & deduplicated armour_catalog.js. Returns (payload, all_sets_by_id_or_alias)."""
    pack_infos = []
    mod_to_packs: dict[str, list[str]] = {}
    vmd_lookup: dict[tuple[str, int], tuple[str, str, str]] = {}

    PACK_META_ZH = {
        "01_tang_armour_v4_models.pack": ("唐代甲胄模型资产包", "唐"),
        "02_song_armour_v4_models.pack": ("宋代甲胄模型资产包", "宋"),
        "03_yuan_armour_v4_models.pack": ("元代甲胄模型资产包", "元"),
        "04_ming_armour_v4_models.pack": ("明代精选留用包（水兵/戚家军/边军）", "明"),
    }

    for pack_path in sorted(EXTRA_PACK_DIR.glob("*.pack")):
        pname = pack_path.name
        if pname not in PACK_META_ZH:
            continue  # Discard 05_qing and 06_ming_bloodsmoke!
        size_mb = round(pack_path.stat().st_size / (1024 * 1024), 1)
        entries = read_pfh5_names(pack_path)
        rmv2_cnt = sum(1 for e in entries if e.endswith(".rigid_model_v2"))
        dds_cnt = sum(1 for e in entries if e.endswith(".dds"))
        vmds = sorted(e for e in entries if e.endswith(".variantmeshdefinition"))
        split_vmds = [v for v in vmds if not v.endswith("_merged.variantmeshdefinition")]

        mods_in_pack = set()
        for e in entries:
            m = re.match(r"variantmeshes/_variantmodels/blv4/([^/]+)/parts/(.+\.rigid_model_v2)$", e)
            if m:
                mods_in_pack.add(m.group(1).lower())
        for mk in mods_in_pack:
            mod_to_packs.setdefault(mk, []).append(pname)

        for v in split_vmds:
            m = re.match(r"variantmeshes/variantmeshdefinitions/blv4_[^/]+/(.+)_set_?(\d+)\.variantmeshdefinition$", v)
            if m:
                mod_key = m.group(1).lower()
                set_idx = int(m.group(2)) - 1
                merged = v.replace(".variantmeshdefinition", "_merged.variantmeshdefinition")
                if merged not in vmds:
                    merged = ""
                vmd_lookup.setdefault((mod_key, set_idx), (pname, v, merged))

        zh_title, dyn = PACK_META_ZH[pname]
        pack_infos.append({
            "pack": pname,
            "title": zh_title,
            "dynasty": dyn,
            "size_mb": size_mb,
            "rmv2_count": rmv2_cnt,
            "dds_count": dds_cnt,
            "set_vmd_count": len(split_vmds),
            "mod_count": len(mods_in_pack),
        })

    # Load blv4 data.js
    djs = (PUBLIC / "armour-v4/data.js").read_text("utf-8")
    blv4 = json.loads(djs.split("window.BLV4 = ", 1)[1].rstrip("; \n\r"))
    item_by_uid = {it["uid"]: it for it in blv4.get("items", [])}

    # Detect which folders have an inner-lining ("内衬") set so we drop the standalone inner lining
    # and note it on the parent armour set!
    folders_with_lining = set()
    for s in blv4["sets"]:
        if "内衬" in s["name"]:
            folders_with_lining.add(s["folder"])

    unified_sets = []
    missing_imgs = []
    kept_v4_folders = set()

    # 1. Extra TW3K Packs (curated: 01_tang, 02_song [no Ming], 03_yuan [no Ming], 04_ming [ONLY 水兵/戚家军/边军])
    for s in blv4["sets"]:
        sid = s["set_id"]
        folder = s["folder"]
        folder_key = re.sub(r"[^a-z0-9_]", "_", folder.lower())
        m_idx = re.search(r"__set_(\d+)$", sid)
        set_idx = int(m_idx.group(1)) if m_idx else 0

        pack_name, vmd_path, vmd_merged = vmd_lookup.get((folder_key, set_idx), ("", "", ""))
        if not pack_name:
            pks = mod_to_packs.get(folder_key, [])
            pack_name = pks[0] if pks else ""

        # Filter out Qing pack (05_qing) & Bloodsmoke (06_ming_bloodsmoke)
        # Note: Hom_HuanBiYuLingJia (环臂鱼鳞甲) was in 05_qing; skip ALL 05_qing & 06_ming_bloodsmoke cleanly
        if not pack_name or pack_name.startswith(("05_qing", "06_ming")):
            continue
        # In 04_ming, keep ONLY 明·水兵 (mjsb0706), 戚家军 (Qijiajun01), 明·边军 (mjbj0711)!
        if pack_name.startswith("04_ming") and folder_key not in MING_V4_KEEP_FOLDERS:
            continue
        # Drop explicit Ming sets tucked in Song/Yuan packs & duplicate robes
        if sid in EXTRA_V4_DROP_IDS:
            continue
        # Drop standalone 内衬 sets (attach as note to the main armour!)
        if "内衬" in s["name"]:
            continue

        kept_v4_folders.add(folder_key)
        front_rel = "../armour-v4/" + s["front_img"]
        back_rel = ("../armour-v4/" + s["back_img"]) if s.get("back_img") else ""

        pieces = []
        for slot_key, item_id in (s.get("slots") or {}).items():
            uid = f"{folder}__{item_id}"
            it = item_by_uid.get(uid)
            pieces.append({
                "slot": slot_key,
                "slot_cn": SLOT_CN_MAP.get(slot_key, slot_key),
                "id": item_id,
                "name": it.get("name", item_id) if it else item_id,
                "img": ("../armour-v4/" + it["front_img"]) if (it and it.get("front_img")) else "",
            })

        lining_note = " · 附带配套内衬（不单独列项）" if folder in folders_with_lining else ""
        dyns = [d for d in s.get("dynasties", ["通用"]) if d != "清"] or ["通用"]
        unified_sets.append({
            "uid": f"v4__{sid}",
            "id": sid,
            "name": s["name"],
            "mod_name": s["mod_name"],
            "folder": folder,
            "source": "extra_v4",
            "source_label": "新增装备包",
            "pack": pack_name,
            "all_packs": mod_to_packs.get(folder_key, [pack_name]),
            "vmd": vmd_path,
            "vmd_merged": vmd_merged,
            "dynasties": dyns,
            "category": f"{s['mod_name']}（{pack_name.split('_')[0]}号包）",
            "is_horse": bool(s.get("is_horse", False)),
            "status": "ready_pack",
            "status_label": "已转三国原生 Pack",
            "front_img": front_rel,
            "back_img": back_rel,
            "pieces": pieces,
            "aliases": [],
            "note": f"来源模组：{s['mod_name']}（{folder}）· 三国原生 RMV2 v8 + 2048px PBR DDS{lining_note}",
        })

    # 2. Existing & Warhammer 3 rendered armours (curated & deduplicated!)
    manifest = json.loads(MANIFEST_PATH.read_text("utf-8"))
    wh3_raw = []
    other_kept = []

    for item in manifest:
        iid = item["id"]
        safe_id = re.sub(r"[^a-zA-Z0-9_-]+", "_", iid)
        f_file = EXISTING_IMG_DIR / f"{safe_id}_front.webp"
        if not f_file.is_file() or f_file.stat().st_size < 1000:
            continue
        item["safe_id"] = safe_id
        pool = item["pool"]
        subsrc = item.get("subsource", "")

        # STRICT DISCARD RULES per user request:
        # - Discard 购买·明(HRT精品)
        if "HRT" in subsrc or iid.startswith("hrt_"):
            continue
        # - Discard 自制精修(v09)
        if "v09" in subsrc or iid.startswith("v09_"):
            continue
        # - Discard 九州自制
        if pool == "jiuzhou" or iid.startswith("jz_"):
            continue
        # - Discard ALL 清军甲
        if "清" in subsrc or iid.startswith("purchase_q") or iid == "dyzz_ly":
            continue
        # - Discard ALL 购买的明军甲 (keep ONLY 购买·宋元金辽夏!)
        if pool == "purchase" and subsrc != "购买·宋元金辽夏":
            continue
        # - Discard ALL 10模型包 EXCEPT 明式白银全身札甲 (dyzz_gj)
        if pool == "dyzz" and iid not in DYZZ_KEEP_IDS:
            continue
        # - Temporarily discard ALL 边疆异域 (m2tw) & 日本源平 (shaosong_jp) per user request
        if pool in ("m2tw", "shaosong_jp"):
            continue

        if pool == "wh3":
            wh3_raw.append(item)
        else:
            other_kept.append(item)

    # Deduplicate WH3 armours!
    wh3_deduped, wh3_aliases = deduplicate_wh3(wh3_raw)
    print(f"[Dedup] WH3: {len(wh3_raw)} -> {len(wh3_deduped)} unique ({len(wh3_raw) - len(wh3_deduped)} duplicates merged)")

    POOL_TO_SOURCE = {
        "wh3": ("wh3", "战锤3授权"),
        "purchase": ("sy_purchase", "宋元金辽夏正版"),
        "dyzz": ("dyzz_keep", "精选留用明甲"),
        "m2tw": ("frontier_jp", "边疆异域"),
        "shaosong_jp": ("frontier_jp", "日本源平"),
    }

    for item in other_kept + wh3_deduped:
        iid = item["id"]
        safe_id = item["safe_id"]
        b_file = EXISTING_IMG_DIR / f"{safe_id}_back.webp"
        pool = item["pool"]
        src_key, src_lbl = POOL_TO_SOURCE.get(pool, ("frontier_jp", "既有库"))
        subsrc = item.get("subsource") or src_lbl
        desc = item.get("desc") or ""
        dyns = infer_dynasties(iid, item["name"], subsrc, desc, pool)
        aliases = wh3_aliases.get(iid, [])

        note_parts = [f"来源：{subsrc}", f"所在 Pack：{item['pack']}"]
        if item.get("tris"):
            note_parts.append(f"LOD0 三角面：{item['tris']:,}")
        if item.get("head_ws"):
            note_parts.append("含配套头盔")
        if aliases:
            note_parts.append(f"已合并 {len(aliases)} 个同款/重复战锤变体")
        if desc:
            note_parts.append(desc)

        unified_sets.append({
            "uid": f"lib__{safe_id}",
            "id": iid,
            "name": item["name"].replace("（10模型包·已入包）", ""),
            "mod_name": subsrc,
            "folder": pool,
            "source": src_key,
            "source_label": src_lbl,
            "pack": item["pack"],
            "all_packs": [item["pack"]],
            "vmd": item["body_ws"],
            "vmd_merged": item.get("head_ws") or "",
            "dynasties": dyns,
            "category": subsrc,
            "is_horse": False,
            "status": "done",
            "status_label": "精选保留实模" if src_key == "dyzz_keep" else ("战锤3去重实模" if src_key == "wh3" else "已入包实模"),
            "front_img": f"./img/existing/{safe_id}_front.webp",
            "back_img": f"./img/existing/{safe_id}_back.webp" if b_file.is_file() else "",
            "pieces": [],
            "aliases": aliases,
            "note": " · ".join(note_parts),
        })

    # 3. Curated extra_v4 parts (only from kept folders!)
    armour_parts = []
    for it in blv4.get("items", []):
        itype = it.get("type", "")
        if itype not in ARMOUR_SLOTS:
            continue
        folder = it["folder"]
        folder_key = re.sub(r"[^a-z0-9_]", "_", folder.lower())
        if folder_key not in kept_v4_folders:
            continue
        pks = mod_to_packs.get(folder_key, [])
        pack_name = pks[0] if pks else ""
        front_rel = ("../armour-v4/" + it["front_img"]) if it.get("front_img") else ""
        back_rel = ("../armour-v4/" + it["back_img"]) if it.get("back_img") else ""
        armour_parts.append({
            "uid": it["uid"],
            "id": it["id"],
            "name": it["name"],
            "mod_name": it["mod_name"],
            "folder": folder,
            "pack": pack_name,
            "dynasties": [d for d in it.get("dynasties", ["通用"]) if d != "清"] or ["通用"],
            "slot": itype,
            "slot_cn": SLOT_CN_MAP.get(itype, it.get("type_cn", itype)),
            "verts": it.get("verts", 0),
            "faces": it.get("faces", 0),
            "front_img": front_rel,
            "back_img": back_rel,
        })

    # Verify all armour images exist
    for s in unified_sets:
        for field in ("front_img", "back_img"):
            rel = s.get(field)
            if not rel:
                continue
            fp = (PUBLIC / "armours" / rel[2:]) if rel.startswith("./") else (PUBLIC / rel[3:])
            if not fp.is_file():
                missing_imgs.append(rel)
    assert not missing_imgs, f"Missing armour images: {missing_imgs[:5]}"

    src_counts = Counter(s["source"] for s in unified_sets)
    payload = {
        "meta": {
            "built_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "title": "元末 / 绍宋 铠甲筛选与兵种线换模平台",
            "total_sets": len(unified_sets),
            "extra_v4_sets": src_counts["extra_v4"],
            "wh3_sets": src_counts["wh3"],
            "sy_purchase_sets": src_counts["sy_purchase"],
            "dyzz_keep_sets": src_counts["dyzz_keep"],
            "frontier_jp_sets": src_counts["frontier_jp"],
            "extra_v4_parts": len(armour_parts),
            "extra_pack_count": len(pack_infos),
            "wh3_dupes_removed": len(wh3_raw) - len(wh3_deduped),
        },
        "packs": pack_infos,
        "sets": unified_sets,
        "parts": armour_parts,
    }

    OUT_ARMOUR_JS.write_text(
        "// Auto-generated by scripts/build_armour_catalog.py — DO NOT EDIT BY HAND\n"
        "window.ARMOUR_CATALOG = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(
        f"[OK] Wrote {OUT_ARMOUR_JS} ({OUT_ARMOUR_JS.stat().st_size:,} B)\n"
        f"     Curated sets: {len(unified_sets)} {dict(src_counts)}\n"
        f"     Curated parts: {len(armour_parts)} | Packs: {len(pack_infos)} | Missing images: 0"
    )
    return payload


def build_rosters_data():
    """Build public/armours/rosters_data.js for Yuanmo (44 factions / 105 lines / 465 units) & Shaosong (48 factions / 114 lines / 567 units)."""
    line_map = json.loads(LINE_MAP_PATH.read_text("utf-8"))

    # Fallback image for the 6 vanilla Nanman/Yellow Turban lines if not rendered
    FALLBACK_IMG = {
        "vanilla_3k_dlc06_unit_metal_wuling_fighters": "../uploads/assets/vanilla_3k_dlc06_unit_metal_wuling_fighters.webp",
        "vanilla_unit_metal_yellow_turban_warriors": "./img/existing/m2tw_tusi_miao_front.webp",
        "vanilla_3k_dlc06_unit_metal_nanman_warriors": "./img/existing/m2tw_tusi_miao_front.webp",
        "vanilla_3k_dlc06_unit_wood_shields_of_the_south": "./img/existing/m2tw_tusi_miao_front.webp",
        "vanilla_3k_dlc06_unit_metal_nanzhong_champions": "./img/existing/m2tw_tusi_zang_front.webp",
    }

    def resolve_line_imgs(mod_key: str, line_id: str, aid: str) -> tuple[str, str, str]:
        lm = line_map.get(f"{mod_key}:{line_id}")
        if lm:
            iid = lm["img_id"]
            vmd = lm.get("vmd") or (lm["ws_list"][0] if lm.get("ws_list") else "")
            # Check img/existing first, then img/rosters
            if (EXISTING_IMG_DIR / f"{iid}_front.webp").is_file():
                f_rel = f"./img/existing/{iid}_front.webp"
                b_rel = f"./img/existing/{iid}_back.webp" if (EXISTING_IMG_DIR / f"{iid}_back.webp").is_file() else ""
                return f_rel, b_rel, vmd
            if (ROSTER_IMG_DIR / f"{iid}_front.webp").is_file():
                f_rel = f"./img/rosters/{iid}_front.webp"
                b_rel = f"./img/rosters/{iid}_back.webp" if (ROSTER_IMG_DIR / f"{iid}_back.webp").is_file() else ""
                return f_rel, b_rel, vmd
        # Fallback
        fb = FALLBACK_IMG.get((aid or "").lower(), "")
        if fb:
            return fb, "", ""
        # Last resort: check uploads/assets
        safe = (aid or "").lower().replace(":", "_")
        if (PUBLIC / "uploads/assets" / f"{safe}.webp").is_file():
            return f"../uploads/assets/{safe}.webp", "", ""
        return "./img/existing/sy_s01_front.webp", "./img/existing/sy_s01_back.webp", ""

    rosters_out = {}
    missing_r_imgs = []

    for mod_key, fn, label in [
        ("yuanmo", "yuanmo_roster_v4.json", "元末 1360"),
        ("shaosong", "shaosong_roster_v4.json", "绍宋 1127"),
    ]:
        raw = json.loads((ROSTER_V4_DIR / fn).read_text("utf-8"))
        factions = [
            {
                "id": f["id"],
                "name": f["name"],
                "camp": f.get("camp", "其他"),
                "role": f.get("role", "regular"),
                "tier_cap": f.get("tier_cap", 5),
                "playstyle": f.get("playstyle", ""),
                "strong": f.get("strong", ""),
                "weak": f.get("weak", ""),
            }
            for f in raw.get("factions", [])
        ]

        units_by_line = defaultdict(list)
        all_units = []
        for u in raw.get("units", []):
            st = u.get("stats") or {}
            mw = u.get("melee_weapon") or {}
            rw = u.get("missile_weapon") or {}
            rec = u.get("recruit") or {}
            u_clean = {
                "id": u["id"],
                "name": u["name"],
                "line": u.get("line", ""),
                "tier": int(u.get("tier", 1) or 1),
                "tier_why": u.get("tier_why", ""),
                "category": u.get("category", ""),
                "men": u.get("men") or st.get("men") or 160,
                "armour_id": u.get("armour_id", ""),
                "factions": u.get("factions", []),
                "stats": {
                    "armour": st.get("armour", 0),
                    "melee_defence": st.get("melee_defence", 0),
                    "morale": st.get("morale", 0),
                    "charge_bonus": st.get("charge_bonus", 0),
                    "hp_per_man": st.get("hp_per_man", 0),
                    "ammo": st.get("ammo", 0),
                    "cost": st.get("cost", 0),
                    "upkeep": st.get("upkeep", 0),
                    "training": st.get("training_level", ""),
                },
                "melee_weapon": mw.get("type", "") if isinstance(mw, dict) else str(mw),
                "missile_weapon": (
                    f"{rw.get('type', '')}（{rw.get('range_note', '')}）".strip("（）")
                    if isinstance(rw, dict) and rw.get("type")
                    else ""
                ),
                "secondary": u.get("secondary", ""),
                "attributes": u.get("attributes") or [],
                "abilities": u.get("abilities") or [],
                "tags": u.get("tags") or [],
                "front_back": u.get("front_back", ""),
                "pairs_with": u.get("pairs_with", ""),
                "strong_vs": u.get("strong_vs", ""),
                "weak_vs": u.get("weak_vs", ""),
                "recruit": rec.get("how", "") if isinstance(rec, dict) else str(rec),
                "campaign_cap": u.get("campaign_cap"),
                "note": u.get("note", ""),
                "donor": (u.get("donor") or {}).get("name", ""),
            }
            units_by_line[u_clean["line"]].append(u_clean)
            all_units.append(u_clean)

        lines_clean = []
        for ln in raw.get("lines", []):
            lid = ln["id"]
            l_units = sorted(units_by_line.get(lid, []), key=lambda x: (x["tier"], x["id"]))
            tiers_present = sorted(set(u["tier"] for u in l_units))
            if not tiers_present:
                # Parse from ln["tiers"] string like "T1～T2"
                tiers_present = [int(t) for t in re.findall(r"T(\d)", ln.get("tiers", ""))] or [1]
            front_img, back_img, vmd_path = resolve_line_imgs(mod_key, lid, ln.get("armour_id", ""))
            for rel in (front_img, back_img):
                if not rel:
                    continue
                fp = (PUBLIC / "armours" / rel[2:]) if rel.startswith("./") else (PUBLIC / rel[3:])
                if not fp.is_file():
                    missing_r_imgs.append((mod_key, lid, rel))

            ident = ln.get("identity") or {}
            lines_clean.append({
                "id": lid,
                "name": ln["name"],
                "scope": ln.get("scope", "playable"),
                "is_shared": bool(ln.get("is_shared_common", False)),
                "camp": ln.get("camp", "通用"),
                "armour_id": ln.get("armour_id", ""),
                "tiers": tiers_present,
                "tiers_label": ln.get("tiers", "T" + "/T".join(map(str, tiers_present))),
                "role": ln.get("role", ""),
                "factions": ln.get("factions", []),
                "note": ln.get("note", ""),
                "theme": ident.get("signature_theme", ""),
                "niche": ident.get("tactical_niche", ""),
                "combo": ident.get("unique_mechanic_combo", ""),
                "front_img": front_img,
                "back_img": back_img,
                "vmd": vmd_path,
                "units": l_units,
            })

        rosters_out[mod_key] = {
            "id": mod_key,
            "name": label,
            "factions": factions,
            "lines": lines_clean,
            "total_units": len(all_units),
        }
        print(f"[Roster] {label}: {len(factions)} factions, {len(lines_clean)} lines, {len(all_units)} units")

    assert not missing_r_imgs, f"Missing roster images ({len(missing_r_imgs)}): {missing_r_imgs[:5]}"

    OUT_ROSTERS_JS.write_text(
        "// Auto-generated by scripts/build_armour_catalog.py — DO NOT EDIT BY HAND\n"
        "window.ROSTERS_DATA = " + json.dumps(rosters_out, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"[OK] Wrote {OUT_ROSTERS_JS} ({OUT_ROSTERS_JS.stat().st_size:,} B) | Missing roster images: 0")


def main() -> None:
    build_armour_catalog()
    build_rosters_data()


if __name__ == "__main__":
    main()
