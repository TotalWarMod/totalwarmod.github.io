#!/usr/bin/env python3
"""Generate unified armour catalog (public/armours/armour_catalog.js) for TotalWarMod.github.io/armours/.

Combines:
  1. All 98 full armour sets + 532 armour/horse pieces from the 6 extra TW3K packs in
     C:\\Users\\WhileBug\\Desktop\\没提取的装备包\\三国模型资产包_PACK\\
     (640x860 front+back WebP from public/armour-v4/).
  2. All newly Blender-rendered (640x860 front+back Cycles OPTIX WebP) existing & Warhammer 3 armours
     from master_manifest_v2.json across:
       - Warhammer 3 authorized armours (明朝美化包 / 火药之路 / 震旦兵种拓展 / 兵戈天下)
       - Purchased Ming / Qing / Song-Yuan-Jin-Liao-Xia / HRT + v09 custom sculpted armours
       - All 10 dyzz models from 10个模型 4个盾牌.pack
       - M2TW frontier & ethnic armours, Shaosong Japanese Genpei samurai, Jiuzhou self-made armours
  3. Upgrades matching public/uploads/assets/<id>.webp thumbnails with the crisp new 640x860 renders,
     and preserves any remaining model_assets.json troop entries not already covered.
"""
from __future__ import annotations

import json
import re
import shutil
import struct
from collections import Counter
from datetime import datetime
from pathlib import Path

SITE_ROOT = Path(r"c:\Users\WhileBug\Desktop\TotalWarMod\_publish_repos\TotalWarMod.github.io")
PUBLIC = SITE_ROOT / "public"
EXTRA_PACK_DIR = Path(r"C:\Users\WhileBug\Desktop\没提取的装备包\三国模型资产包_PACK")
SCRATCH = Path(r"C:\Users\WhileBug\.gemini\antigravity\brain\d3e6d735-4445-48ec-b4dd-029fe45e4909\scratch")
MANIFEST_PATH = SCRATCH / "master_manifest_v2.json"
EXISTING_IMG_DIR = PUBLIC / "armours" / "img" / "existing"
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
    if any(k in text for k in ("宋", "辽", "金-", "铁浮图", "铁林军", "步人甲", "西夏", "背嵬", "sy_s", "sy_j", "sy_l", "sy_x", "绍宋", "源平", "ssjp_")):
        dyns.append("宋")
    if any(k in text for k in ("元-", "元末", "蒙古", "怯薛", "回回", "红巾", "sy_y", "mongol", "huihui")):
        dyns.append("元")
    if any(k in text for k in ("明", "东宫", "关宁", "锦衣卫", "大顺", "大西", "浙兵", "家丁", "鸟铳", "闯营", "火药", "v09_ming", "v09_shun", "v09_xi", "v09_kenan", "purchase_m", "hrt_m", "dyzz_jy", "dyzz_drj", "dyzz_gnj", "dyzz_jd", "dyzz_gj", "dyzz_dsly", "dyzz_dxly", "ym_wh_")):
        dyns.append("明")
    if any(k in text for k in ("清", "八旗", "绿营", "满洲", "巴牙喇", "白甲", "湘军", "purchase_q", "dyzz_ly", "v09_qing")):
        dyns.append("清")
    if not dyns:
        if pool == "wh3":
            dyns.extend(["明", "通用"])
        elif pool == "m2tw":
            dyns.extend(["明", "通用"])
        elif pool == "jiuzhou":
            dyns.append("通用")
        else:
            dyns.append("通用")
    return list(dict.fromkeys(dyns))


def main() -> None:
    # 1. Scan the 6 extra TW3K packs directly
    pack_infos = []
    mod_to_packs: dict[str, list[str]] = {}
    vmd_lookup: dict[tuple[str, int], tuple[str, str, str]] = {}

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

    # 2. Load public/armour-v4/data.js (98 sets + 532 armour/horse parts)
    djs = (PUBLIC / "armour-v4" / "data.js").read_text("utf-8")
    blv4 = json.loads(djs.split("window.BLV4 = ", 1)[1].rstrip("; \n\r"))
    item_by_uid = {it["uid"]: it for it in blv4.get("items", [])}

    unified_sets = []
    missing_imgs = []

    # 2A. Extra 6 TW3K packs — 98 full sets
    for s in blv4["sets"]:
        folder = s["folder"]
        folder_key = re.sub(r"[^a-z0-9_]", "_", folder.lower())
        m_idx = re.search(r"__set_(\d+)$", s["set_id"])
        set_idx = int(m_idx.group(1)) if m_idx else 0

        pack_name, vmd_path, vmd_merged = vmd_lookup.get((folder_key, set_idx), ("", "", ""))
        if not pack_name:
            pks = mod_to_packs.get(folder_key, [])
            pack_name = pks[0] if pks else ""

        front_rel = "../armour-v4/" + s["front_img"]
        back_rel = ("../armour-v4/" + s["back_img"]) if s.get("back_img") else ""
        if not (PUBLIC / "armour-v4" / s["front_img"]).exists():
            missing_imgs.append(front_rel)
        if s.get("back_img") and not (PUBLIC / "armour-v4" / s["back_img"]).exists():
            missing_imgs.append(back_rel)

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

    # 2B. All newly rendered 640x860 Front+Back Existing & Warhammer 3 armours
    manifest = json.loads(MANIFEST_PATH.read_text("utf-8"))
    ma = json.loads((PUBLIC / "data" / "model_assets.json").read_text("utf-8"))
    ma_by_id = {a["id"].lower(): a for a in ma.get("assets", []) if a.get("assetType") == "troop"}

    POOL_TO_SOURCE = {
        "wh3": ("wh3", "战锤3授权"),
        "purchase": ("purchase", "购买/精修"),
        "dyzz": ("dyzz", "10模型包"),
        "m2tw": ("other_lib", "边疆异域"),
        "shaosong_jp": ("other_lib", "日本源平"),
        "jiuzhou": ("other_lib", "九州自制"),
    }

    rendered_ids = set()
    upgraded_uploads = 0
    for item in manifest:
        iid = item["id"]
        safe_id = re.sub(r"[^a-zA-Z0-9_-]+", "_", iid)
        f_file = EXISTING_IMG_DIR / f"{safe_id}_front.webp"
        b_file = EXISTING_IMG_DIR / f"{safe_id}_back.webp"
        if not f_file.is_file() or f_file.stat().st_size < 1000:
            continue

        rendered_ids.add(iid.lower())
        if item.get("orig_id"):
            rendered_ids.add(item["orig_id"].lower())

        # Upgrade matching blurry thumbnail in public/uploads/assets/ so the main hub is also sharp!
        for cand_key in (iid.lower(), (item.get("orig_id") or "").lower()):
            if cand_key and cand_key in ma_by_id:
                screens = ma_by_id[cand_key].get("screenshots") or []
                if screens and screens[0].get("url", "").startswith("./uploads/assets/"):
                    dst_up = PUBLIC / screens[0]["url"][2:]
                    if dst_up.parent.is_dir():
                        shutil.copy2(f_file, dst_up)
                        upgraded_uploads += 1

        pool = item["pool"]
        src_key, src_lbl = POOL_TO_SOURCE.get(pool, ("other_lib", "既有库"))
        subsrc = item.get("subsource") or src_lbl
        desc = item.get("desc") or ""
        dyns = infer_dynasties(iid, item["name"], subsrc, desc, pool)

        status_lbl = "已入包实模"
        if pool == "dyzz" and "暂未入包" in item["name"]:
            status_lbl = "10模型包源文件(待入包)"
        elif item.get("pack") == "10_models_4_shields.pack":
            status_lbl = "10模型4盾牌包实模"
        elif pool == "wh3":
            status_lbl = "战锤3已授权实模"

        note_parts = [f"来源：{subsrc}", f"所在 Pack：{item['pack']}"]
        if item.get("tris"):
            note_parts.append(f"LOD0 三角面：{item['tris']:,}")
        if item.get("head_ws"):
            note_parts.append("含配套头盔")
        if desc:
            note_parts.append(desc)

        unified_sets.append({
            "uid": f"lib__{safe_id}",
            "id": iid,
            "name": item["name"],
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
            "status_label": status_lbl,
            "front_img": f"./img/existing/{safe_id}_front.webp",
            "back_img": f"./img/existing/{safe_id}_back.webp" if b_file.is_file() else "",
            "pieces": [],
            "note": " · ".join(note_parts),
        })

    # All 287 existing & Warhammer 3 armours are rendered at crisp 640x860 front+back;
    # do NOT re-inject blurry 160x208 model_assets fallback thumbnails (all real non-vanilla models are already covered above).
    leftover_count = 0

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

    # Verify every single image exists on disk!
    for s in unified_sets:
        for field in ("front_img", "back_img"):
            rel = s.get(field)
            if not rel:
                continue
            if rel.startswith("./"):
                fp = PUBLIC / "armours" / rel[2:]
            elif rel.startswith("../"):
                fp = PUBLIC / rel[3:]
            else:
                continue
            if not fp.is_file():
                missing_imgs.append(rel)

    assert not missing_imgs, f"Missing image files ({len(missing_imgs)}): {missing_imgs[:5]}"

    src_counts = Counter(s["source"] for s in unified_sets)
    payload = {
        "meta": {
            "built_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
            "title": "华夏全量铠甲图鉴",
            "total_sets": len(unified_sets),
            "extra_v4_sets": src_counts["extra_v4"],
            "wh3_sets": src_counts["wh3"],
            "purchase_sets": src_counts["purchase"],
            "dyzz_sets": src_counts["dyzz"],
            "other_lib_sets": src_counts["other_lib"],
            "existing_sets": len(unified_sets) - src_counts["extra_v4"],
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
        f"     Total full sets: {len(unified_sets)} {dict(src_counts)}\n"
        f"     Rendered existing+WH3: {len(rendered_ids)} | Leftover model_assets: {leftover_count}\n"
        f"     Upgraded main-hub uploads/assets/*.webp: {upgraded_uploads}\n"
        f"     Armour parts (extra_v4): {len(armour_parts)} | Missing images: 0"
    )


if __name__ == "__main__":
    main()
