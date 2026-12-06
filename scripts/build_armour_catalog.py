#!/usr/bin/env python3
"""Generate unified armour catalog (public/armours/armour_catalog.js) for TotalWarMod.github.io/armours/.

Combines:
  1. All 66 troop armour assets already tracked in public/data/model_assets.json (with ../uploads/assets/*.webp).
  2. All 98 full armour sets + 532 armour/horse pieces from the 6 extra TW3K packs in
     C:\\Users\\WhileBug\\Desktop\\没提取的装备包\\三国模型资产包_PACK\\
     (matched against public/armour-v4/data.js, README_三国pack清单.txt, and actual PFH5 pack entries).
"""
from __future__ import annotations

import json
import re
import struct
import sys
from datetime import datetime
from pathlib import Path

SITE_ROOT = Path(r"c:\Users\WhileBug\Desktop\TotalWarMod\_publish_repos\TotalWarMod.github.io")
PUBLIC = SITE_ROOT / "public"
EXTRA_PACK_DIR = Path(r"C:\Users\WhileBug\Desktop\没提取的装备包\三国模型资产包_PACK")
OUT_JS = PUBLIC / "armours" / "armour_catalog.js"

ARMOUR_SLOTS = {"HeadArmor", "BodyArmor", "Cape", "HandArmor", "LegArmor", "HorseHarness"}
SLOT_CN_MAP = {
    "HeadArmor": "头盔",
    "BodyArmor": "身甲",
    "Cape": "肩披/罩袍",
    "HandArmor": "护臂",
    "LegArmor": "腿甲/战靴",
    "HorseHarness": "战马具装",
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
        pos += 1  # comp
        end = idx.index(0, pos)
        names.append(idx[pos:end].decode("utf-8", "replace").replace("\\", "/"))
        pos = end + 1
    return names


def infer_existing_dynasty(asset: dict) -> list[str]:
    text = f"{asset.get('name', '')} {asset.get('category', '')} {asset.get('note', '')}"
    scope = asset.get("modScope", "")
    dyns = []
    if any(k in text for k in ("唐",)):
        dyns.append("唐")
    if any(k in text for k in ("宋", "辽", "金-", "铁浮图", "铁林军", "步人甲", "西夏", "背嵬")):
        dyns.append("宋")
    if any(k in text for k in ("元-", "蒙古", "怯薛", "回回", "红巾")):
        dyns.append("元")
    if any(k in text for k in ("明", "东宫", "关宁", "锦衣卫", "大顺", "大西", "浙兵", "家丁", "鸟铳", "闯营", "火药")):
        dyns.append("明")
    if any(k in text for k in ("清", "八旗", "绿营", "满洲", "巴牙喇", "白甲")):
        dyns.append("清")
    if not dyns:
        if scope == "jiashen":
            dyns.append("明")
        elif scope == "shaosong_yuanmo":
            dyns.extend(["宋", "元"])
        else:
            dyns.append("通用")
    # Deduplicate preserving order
    return list(dict.fromkeys(dyns))


def main() -> None:
    # 1. Scan the 6 extra TW3K packs directly to build exact pack -> vmd / parts index
    pack_infos = []
    mod_to_packs: dict[str, list[str]] = {}
    vmd_lookup: dict[tuple[str, int], tuple[str, str, str]] = {}  # (folder_lower, set_idx_0based) -> (pack_name, vmd_split, vmd_merged)
    pack_parts_by_mod: dict[str, tuple[str, list[str]]] = {}  # folder_lower -> (pack_name, [part_rmv2_paths])

    PACK_META_ZH = {
        "01_tang_armour_v4_models.pack": ("唐代甲胄模型资产包", "唐"),
        "02_song_armour_v4_models.pack": ("宋代甲胄模型资产包", "宋"),
        "03_yuan_armour_v4_models.pack": ("元代甲胄模型资产包", "元"),
        "04_ming_armour_v4_models.pack": ("明代国风甲胄模型资产包", "明"),
        "05_qing_armour_v4_models.pack": ("清代甲胄模型资产包", "清"),
        "06_ming_bloodsmoke_v4_models.pack": ("鲜血与硝烟西式装备/火器包", "明"),
    }

    for pack_path in sorted(EXTRA_PACK_DIR.glob("*.pack")):
        pname = pack_path.name
        size_mb = round(pack_path.stat().st_size / (1024 * 1024), 1)
        entries = read_pfh5_names(pack_path)
        rmv2_cnt = sum(1 for e in entries if e.endswith(".rigid_model_v2"))
        dds_cnt = sum(1 for e in entries if e.endswith(".dds"))
        vmds = sorted(e for e in entries if e.endswith(".variantmeshdefinition"))
        split_vmds = [v for v in vmds if not v.endswith("_merged.variantmeshdefinition")]

        # Map each mod folder inside blv4/<mod>/
        mods_in_pack = set()
        for e in entries:
            m = re.match(r"variantmeshes/_variantmodels/blv4/([^/]+)/parts/(.+\.rigid_model_v2)$", e)
            if m:
                mod_key = m.group(1).lower()
                mods_in_pack.add(mod_key)
                pack_parts_by_mod.setdefault(mod_key, (pname, []))[1].append(e)
        for mk in mods_in_pack:
            mod_to_packs.setdefault(mk, []).append(pname)

        # Map set VMDs: blv4_<dyn>/<mod>_set_01.variantmeshdefinition
        for v in split_vmds:
            m = re.match(r"variantmeshes/variantmeshdefinitions/blv4_[^/]+/(.+)_set_?(\d+)\.variantmeshdefinition$", v)
            if m:
                mod_key = m.group(1).lower()
                set_idx = int(m.group(2)) - 1
                merged = v.replace(".variantmeshdefinition", "_merged.variantmeshdefinition")
                if merged not in vmds:
                    merged = ""
                # Keep first matching pack (primary dynasty pack) if duplicated across packs
                vmd_lookup.setdefault((mod_key, set_idx), (pname, v, merged))

        zh_title, dyn = PACK_META_ZH.get(pname, (pname, "通用"))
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

    # 2. Load public/armour-v4/data.js (98 sets + 49 modules + 617 items)
    djs = (PUBLIC / "armour-v4" / "data.js").read_text("utf-8")
    blv4 = json.loads(djs.split("window.BLV4 = ", 1)[1].rstrip("; \n\r"))

    mod_map = {m["folder"]: m for m in blv4["modules"]}
    item_by_uid = {it["uid"]: it for it in blv4.get("items", [])}

    # Build unified full sets list (both extra v4 sets + existing mod_assets troop armours)
    unified_sets = []
    missing_imgs = []

    # 2A. Extra 6 TW3K packs — 98 full sets
    for s in blv4["sets"]:
        folder = s["folder"]
        folder_key = re.sub(r"[^a-z0-9_]", "_", folder.lower())
        # Extract set index from set_id like "Feng_Qianniuwei__set_0"
        m_idx = re.search(r"__set_(\d+)$", s["set_id"])
        set_idx = int(m_idx.group(1)) if m_idx else 0

        pack_name, vmd_path, vmd_merged = vmd_lookup.get((folder_key, set_idx), ("", "", ""))
        if not pack_name:
            # Fallback by mod_to_packs
            pks = mod_to_packs.get(folder_key, [])
            pack_name = pks[0] if pks else ""

        front_rel = "../armour-v4/" + s["front_img"]
        back_rel = ("../armour-v4/" + s["back_img"]) if s.get("back_img") else ""
        if not (PUBLIC / "armour-v4" / s["front_img"]).exists():
            missing_imgs.append(front_rel)
        if s.get("back_img") and not (PUBLIC / "armour-v4" / s["back_img"]).exists():
            missing_imgs.append(back_rel)

        # Resolve piece thumbnails for lightbox breakdown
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

        unified_sets.append({
            "uid": f"v4__{s['set_id']}",
            "id": s["set_id"],
            "name": s["name"],
            "mod_name": s["mod_name"],
            "folder": folder,
            "source": "extra_v4",
            "source_label": "新增装备包",
            "pack": pack_name,
            "all_packs": mod_to_packs.get(folder_key, [pack_name] if pack_name else []),
            "vmd": vmd_path,
            "vmd_merged": vmd_merged,
            "dynasties": s.get("dynasties", ["通用"]),
            "category": f"{s['mod_name']}（{pack_name.split('_')[0]}号包）" if pack_name else s["mod_name"],
            "is_horse": bool(s.get("is_horse", False)),
            "status": "ready_pack",
            "status_label": "已转三国原生 Pack",
            "front_img": front_rel,
            "back_img": back_rel,
            "pieces": pieces,
            "note": f"来源模组：{s['mod_name']}（{folder}）· 三国原生 RMV2 v8 + PBR DDS 2048px，支持分槽替换或单槽合体调用。",
        })

    # 2B. Existing 66 troop armours from public/data/model_assets.json
    ma = json.loads((PUBLIC / "data" / "model_assets.json").read_text("utf-8"))
    SCOPE_LABELS = {
        "jiashen": "甲申 1644",
        "shaosong": "绍宋 1127",
        "yuanmo": "元末 1360",
        "shaosong_yuanmo": "绍宋 / 元末共用",
        "shared": "三作通用 / 扩展库",
    }
    STATUS_LABELS = {
        "done": "已入包可用",
        "in_progress": "整理/待入包",
        "todo": "待制作",
        "review": "待验收",
    }
    existing_count = 0
    for a in ma.get("assets", []):
        if a.get("assetType") != "troop":
            continue
        existing_count += 1
        screens = a.get("screenshots") or []
        raw_url = screens[0].get("url", "") if screens else ""
        # Normalize "./uploads/assets/foo.webp" -> "../uploads/assets/foo.webp"
        img_rel = raw_url.replace("./uploads/", "../uploads/") if raw_url.startswith("./") else raw_url
        if raw_url.startswith("./"):
            if not (PUBLIC / raw_url[2:]).exists():
                missing_imgs.append(img_rel)
        back_rel = ""
        if len(screens) > 1:
            u2 = screens[1].get("url", "")
            back_rel = u2.replace("./uploads/", "../uploads/") if u2.startswith("./") else u2

        dyns = infer_existing_dynasty(a)
        scope = a.get("modScope", "shared")
        unified_sets.append({
            "uid": f"existing__{a['id']}",
            "id": a["id"],
            "name": a["name"],
            "mod_name": SCOPE_LABELS.get(scope, scope),
            "folder": a.get("category", ""),
            "source": "existing",
            "source_label": "既有 Mod 资产库",
            "pack": a.get("packLocation", "") or SCOPE_LABELS.get(scope, ""),
            "all_packs": [a.get("packLocation", "")] if a.get("packLocation") else [],
            "vmd": "",
            "vmd_merged": "",
            "dynasties": dyns,
            "category": a.get("category", "既有兵模"),
            "is_horse": False,
            "status": a.get("status", "done"),
            "status_label": STATUS_LABELS.get(a.get("status", "done"), "既有资产"),
            "front_img": img_rel,
            "back_img": back_rel,
            "pieces": [],
            "note": a.get("note", "") or f"分类：{a.get('category', '')} · 格式：{a.get('fileFormat', 'RMV2 + DDS')}",
        })

    # 3. Extra 6 packs — All armour & horse harness individual parts (532 pieces)
    armour_parts = []
    for it in blv4.get("items", []):
        itype = it.get("type", "")
        if itype not in ARMOUR_SLOTS:
            continue
        folder = it["folder"]
        folder_key = re.sub(r"[^a-z0-9_]", "_", folder.lower())
        pks = mod_to_packs.get(folder_key, [])
        pack_name = pks[0] if pks else ""
        front_rel = ("../armour-v4/" + it["front_img"]) if it.get("front_img") else ""
        back_rel = ("../armour-v4/" + it["back_img"]) if it.get("back_img") else ""
        if it.get("front_img") and not (PUBLIC / "armour-v4" / it["front_img"]).exists():
            missing_imgs.append(front_rel)
        armour_parts.append({
            "uid": it["uid"],
            "id": it["id"],
            "name": it["name"],
            "mod_name": it["mod_name"],
            "folder": folder,
            "pack": pack_name,
            "dynasties": it.get("dynasties", ["通用"]),
            "slot": itype,
            "slot_cn": SLOT_CN_MAP.get(itype, it.get("type_cn", itype)),
            "verts": it.get("verts", 0),
            "faces": it.get("faces", 0),
            "front_img": front_rel,
            "back_img": back_rel,
        })

    assert not missing_imgs, f"Missing image files ({len(missing_imgs)}): {missing_imgs[:5]}"

    payload = {
        "meta": {
            "built_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "title": "华夏全量铠甲图鉴",
            "total_sets": len(unified_sets),
            "extra_v4_sets": len(blv4["sets"]),
            "existing_sets": existing_count,
            "extra_v4_parts": len(armour_parts),
            "extra_pack_count": len(pack_infos),
        },
        "packs": pack_infos,
        "sets": unified_sets,
        "parts": armour_parts,
    }

    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "// Auto-generated by scripts/build_armour_catalog.py — DO NOT EDIT BY HAND\n"
        "window.ARMOUR_CATALOG = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(
        f"[OK] Wrote {OUT_JS} ({OUT_JS.stat().st_size:,} B)\n"
        f"     Full sets: {len(unified_sets)} (extra_v4={len(blv4['sets'])}, existing={existing_count})\n"
        f"     Armour parts (extra_v4): {len(armour_parts)}\n"
        f"     Extra TW3K packs indexed: {len(pack_infos)} | Missing images: 0"
    )


if __name__ == "__main__":
    main()
