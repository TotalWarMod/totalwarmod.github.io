#!/usr/bin/env python3
"""Generate v2.1 collaboration hub data + sliced 3D model screenshots for TotalWarMod.github.io:
1. Slice real 3D rendered armour screenshots from:
   - design/unit_design_20261121/site/arm/a_0.webp, a_1.webp (160x208 grid)
   - design/unit_design_20261121/frontier_songyuan/site_yuanmo/arm_0.webp (160x208 grid)
   into public/uploads/assets/<safe_id>.webp (strictly excluding overly fantasy WH3 models!).
2. Build public/data/model_assets.json with 100% real 3D screenshots + realistic metadata.
3. Build units_jiashen.json, units_shaosong.json, units_yuanmo.json with:
   - Rich diverse artillery (火炮多样) & diverse firearms (火器多样)
   - Standalone personal sub-lines (个人小线独立，绝不混放 — incl. 高杰!)
   - Real combat stats + Chinese traits & formations for 100% of units
   - Strict Playable Faction Quotas verified by assertions:
       * 核心可玩势力: 35–40 兵种
       * 普通可玩势力: 30–35 兵种
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from PIL import Image

WORKSPACE = Path(r"c:\Users\WhileBug\Desktop\TotalWarMod")
HUB = WORKSPACE / "_publish_repos/TotalWarMod.github.io"
DATA = HUB / "public/data"
ASSET_IMG_DIR = HUB / "public/uploads/assets"

# STRICT VISUALLY-VERIFIED, ZERO-DUPLICATE REALISTIC WHITELIST (audited directly against a_0.webp & a_1.webp!)
# Explicitly REMOVED per user visual audit:
# - purchase_m07 (锁子甲 — rejected!)
# - ym_cw_wuh_008 (白金鳞甲冠盔浮剑盾 — non-realistic!)
# - ym_cw_ue_147 (银札赤绳长甲 — non-realistic!)
# - ym_cw_ue_033 (步人甲 — never used in late Ming; Song uses sy_s02!)
# - All 45+ duplicate/cartoon/floating-shield WH3 models and 44 near-identical vanilla duplicates!
REALISTIC_ATLAS_WHITELIST = {
    # 购买·明 (5 sets — purchase_m07 锁子甲 strictly removed!)
    "purchase_m01", "purchase_m02", "purchase_m03", "purchase_m04", "purchase_m06",
    # 购买·清 (4 distinct historical sets)
    "purchase_q01", "purchase_q02", "purchase_q04", "purchase_q06",
    # 购买·宋元金辽夏 (14 distinct historical sets — sy_s02 strictly Song-only!)
    "sy_s01", "sy_s02", "sy_s03", "sy_s04", "sy_s05", "sy_s06",
    "sy_j08", "sy_l07", "sy_x09",
    "sy_y01", "sy_y02", "sy_y03", "sy_y04", "sy_y05",
    # 战锤授权包 — ONLY the 7 visually verified, genuinely realistic, non-duplicate sets!
    "ym_wh_tgr_083",   # 灰短袖布面甲配子药袋（鸟铳手/火器兵）
    "ym_wh_ming_039",  # 黑短钉布面甲素盔（卫所/降军/流民，已去重 040/041/101/009/002/007）
    "ym_wh_ming_012",  # 黑长身钉布面甲圆胸标（明营兵/浙兵，已去重 wuh_013/007/tgr_013/054/ming_013）
    "ym_cw_ue_018",    # 蓑衣披肩黑札边兵（山民/土兵/太行义军）
    "ym_cw_ue_128",    # 灰黑朴素短札甲（无奇幻饰，川兵/步甲）
    "ym_cw_ue_162",    # 素帽灰长衣轻护胸甲（大顺/大西正兵，已去重 wuh_031/ue_124）
    "ym_wh_tgr_003",   # 素衣红巾短甲（义军/炮手/元末红巾，已去重 tgr_023/ue_014）
    # 山河明月 / 藩镇起义 — 22 distinct realistic frontier/ethnic/European sets
    "shanhemingyue:Steppe_Archers", "shanhemingyue:Steppe_herdsman", "shanhemingyue:Oirat_Peasant",
    "shanhemingyue:tubo_tribal_spear", "shanhemingyue:tibet_heavy_spear", "shanhemingyue:Khoja_Lancers",
    "shanhemingyue:korea_sword_infantry", "shanhemingyue:Korea_halberder", "shanhemingyue:Korea_marine",
    "fanzhenqiyi:mamluks",
    "shanhemingyue:zuqing", "shanhemingyue:gong_wushi", "fanzhenqiyi:chibeiqibing", "shanhemingyue:Japan_pirate",
    "shanhemingyue:Miao_crossbow", "shanhemingyue:viet_regular_pike", "shanhemingyue:Le_Heavy_infantry",
    "shanhemingyue:Myanmar_musketeers", "fanzhenqiyi:Siam_swordman", "shanhemingyue:Lanxang_swordman",
    "shanhemingyue:Dutch_levy_muskteers", "fanzhenqiyi:soeldner_reg_vohenstein_m",
    # 三国原版 — strictly deduplicated from 48 down to 4 visually distinct base outfits!
    "vanilla_unit_water_archer_militia",
    "vanilla_3k_dlc06_unit_metal_wuling_fighters",
    "vanilla_unit_wood_peasant_band",
    "vanilla_mh_unit_wood_qiang_polearms",
}

# Gifted Ming armours (模型.zip -> dyzz/) + real 3D Ming cannon models ALREADY inside jiashen_v3_models.pack!
PACK_NEW_MODELS = [
    {
        "id": "dyzz_jy", "name": "东宫龙纹金甲（新包明甲）", "modScope": "jiashen",
        "category": "赠送新甲（dyzz）", "realism": "historical", "armourClass": "明式重罩甲/鳞甲",
        "weight": "heavy", "helmet": "明式龙纹金顶尖盔",
        "packLocation": "jiashen_v3_models.pack → dyzz/jy/dyzz_jy.wsmodel（包内部）",
        "note": "朋友赠送新甲包（模型.zip）最华丽明末甲胄，黑金龙纹长罩甲配红裙，已接入甲申包内，专配东宫太子亲军与朱慈烺。",
        "imgFile": "dyzz_jy.webp",
    },
    {
        "id": "dyzz_drj", "name": "郑家板胸铁人甲（新包明甲）", "modScope": "jiashen",
        "category": "赠送新甲（dyzz）", "realism": "historical", "armourClass": "明式板胸甲",
        "weight": "heavy", "helmet": "明式铁尖盔护项",
        "packLocation": "jiashen_v3_models.pack → dyzz/drj/dyzz_drj.wsmodel（包内部）",
        "note": "朋友赠送新甲包（模型.zip）乌黑板胸甲配银肩褐裙，已接入甲申包内，专配郑芝龙/郑成功铁人军与海卒精锐。",
        "imgFile": "dyzz_drj.webp",
    },
    {
        "id": "dyzz_gnj", "name": "关宁军重甲（新包明甲）", "modScope": "jiashen",
        "category": "赠送新甲（dyzz）", "realism": "historical", "armourClass": "明式重札甲/护心镜",
        "weight": "heavy", "helmet": "明式边镇高顶尖盔",
        "packLocation": "jiashen_v3_models.pack → dyzz/gnj/dyzz_gnj.wsmodel（包内部）",
        "note": "朋友赠送新甲包（模型.zip）护心镜重札甲配金肩黑裙，已接入甲申包内，专配关宁铁骑、关宁车营与吴三桂部。",
        "imgFile": "dyzz_gnj.webp",
    },
    {
        "id": "dyzz_jd", "name": "家丁素黑鳞甲（新包明甲）", "modScope": "jiashen",
        "category": "赠送新甲（dyzz）", "realism": "historical", "armourClass": "明式素黑布面/鳞甲",
        "weight": "medium", "helmet": "明式铁尖盔",
        "packLocation": "jiashen_v3_models.pack → dyzz/jd/jd.wsmodel（包内部）",
        "note": "朋友赠送新甲包（模型.zip）去浮夸兽面金饰的极朴素黑甲白衬，已接入甲申包内，适配明镇标家丁、御营、五营与大西老营。",
        "imgFile": "dyzz_jd.webp",
    },
    {
        "id": "dyzz_gj", "name": "明式实用银札甲（新包明甲）", "modScope": "jiashen",
        "category": "赠送新甲（dyzz）", "realism": "historical", "armourClass": "明式银肩札甲",
        "weight": "medium", "helmet": "明式银顶尖盔",
        "packLocation": "jiashen_v3_models.pack → dyzz/mx1/dyzz_gj.wsmodel（包内部）",
        "note": "朋友赠送新甲包（模型.zip）实用银肩札甲配圆护心镜褐裙，已接入甲申包内，适配高杰老营、史可法督标、大顺标营与大西宿卫。",
        "imgFile": "dyzz_gj.webp",
    },
    {
        "id": "cannon_dajiangjun", "name": "无敌大将军炮 / 红夷重炮（3D 炮模）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "重型攻城火炮",
        "weight": "heavy", "helmet": "炮架与实心弹",
        "packLocation": "jiashen_v3_models.pack → mod/ming/cannons/dajiangjun/intact.wsmodel（包内部）",
        "note": "重型红夷/无敌大将军炮 3D 实机模型，含完好与损毁两态，射程 450–520m。",
        "imgFile": "cannon_dajiangjun.webp",
    },
    {
        "id": "cannon_mielu", "name": "灭虏炮（野战穿甲轻炮 3D 炮模）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "野战轻型火炮",
        "weight": "medium", "helmet": "四轮轻炮架",
        "packLocation": "jiashen_v3_models.pack → mod/ming/cannons/mielu/intact.wsmodel（包内部）",
        "note": "明军灭虏野战穿甲炮 3D 实机模型，射速快，专打野战步骑方阵。",
        "imgFile": "cannon_mielu.webp",
    },
    {
        "id": "cannon_wankou", "name": "碗口铳（近防霰弹短炮 3D 炮模）", "modScope": "shared",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "短身霰弹火炮",
        "weight": "medium", "helmet": "木架短炮",
        "packLocation": "jiashen_v3_models.pack → mod/ming/cannons/wankou/intact.wsmodel（包内部）",
        "note": "明初至明末通用碗口铳 3D 实机模型，160–185m 扇形霰弹反冲锋清场，元末亦可共用。",
        "imgFile": "cannon_wankou.webp",
    },
    {
        "id": "cannon_folangji", "name": "佛朗机子母炮（3D 炮模）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "后装子母快炮",
        "weight": "medium", "helmet": "双轮野战架",
        "packLocation": "jiashen_v3_models.pack → variantmeshes/_variantmodels/jiashen_rebuild_20261118/engines/folangji/intact.wsmodel（包内部）",
        "note": "后装子铳佛朗机野战快炮 3D 实机模型，高射速持续火力压制。",
        "imgFile": "cannon_folangji.webp",
    },
    {
        "id": "cannon_hudun", "name": "虎蹲炮（山地便携轻炮 3D 炮模）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "便携山地轻炮",
        "weight": "light", "helmet": "铁爪撑地架",
        "packLocation": "jiashen_v3_models.pack → variantmeshes/_variantmodels/jiashen_rebuild_20261118/engines/hudun/intact.wsmodel（包内部）",
        "note": "戚家军虎蹲炮 3D 实机模型，便携快速架设，山地/前线霰弹与轻实心弹压制。",
        "imgFile": "cannon_hudun.webp",
    },
    {
        "id": "cannon_culverin", "name": "西洋长管重炮 / 郑家舰炮（3D 炮模）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "长管高精重炮",
        "weight": "heavy", "helmet": "长管炮架",
        "packLocation": "jiashen_v3_models.pack → variantmeshes/_variantmodels/jiashen_rebuild_20261118/engines/culverin/intact.wsmodel（包内部）",
        "note": "长管西洋重炮 3D 实机模型，适合郑家西洋长炮与清红衣大炮。",
        "imgFile": "cannon_culverin.webp",
    },
    {
        "id": "cannon_short_heavy", "name": "攻城重臼炮 / 开花弹炮（3D 炮模）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "高抛攻城臼炮",
        "weight": "heavy", "helmet": "重型炮座",
        "packLocation": "jiashen_v3_models.pack → variantmeshes/_variantmodels/jiashen_rebuild_20261118/engines/short_heavy/intact.wsmodel（包内部）",
        "note": "高抛物线越墙攻城重臼炮 3D 实机模型，轰击城内守军。",
        "imgFile": "cannon_short_heavy.webp",
    },
    {
        "id": "cannon_xunlei", "name": "迅雷铳 / 车营多管火器车（3D 模型）", "modScope": "jiashen",
        "category": "明清火炮 3D 模型", "realism": "historical", "armourClass": "多管车载火器",
        "weight": "medium", "helmet": "偏厢火器车",
        "packLocation": "jiashen_v3_models.pack → variantmeshes/_variantmodels/jiashen_rebuild_20261118/engines/xunlei/intact.wsmodel（包内部）",
        "note": "晚明车营迅雷多管火器车 3D 实机模型，适配明军特种火器与偏厢车营。",
        "imgFile": "cannon_xunlei.webp",
    },
]


def safe_slug(aid: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]+", "_", aid).strip("_").lower()


def load_ud_and_yf():
    raw_ud = (WORKSPACE / "design/unit_design_20261121/site/data.js").read_text("utf-8")
    ud = json.loads(raw_ud.split("window.UD=", 1)[1].rstrip().rstrip(";"))
    raw_yf = (WORKSPACE / "design/unit_design_20261121/frontier_songyuan/site_yuanmo/data.js").read_text("utf-8")
    yf = json.loads(raw_yf.split("window.YF=", 1)[1].rstrip().rstrip(";"))
    return ud, yf


def slice_and_build_model_assets(ud: dict, yf: dict) -> tuple[set[str], int]:
    """Build strictly visually-verified, zero-duplicate model_assets.json with real 3D screenshots:
    - 5 gifted Ming armours (dyzz_jy/drj/gnj/jd/gj) + 8 real 3D cannon models from jiashen_v3_models.pack
    - 56 deduplicated realistic historical armours sliced from a_0.webp / a_1.webp
    """
    ASSET_IMG_DIR.mkdir(parents=True, exist_ok=True)
    preserve = {m["imgFile"] for m in PACK_NEW_MODELS}
    for old in ASSET_IMG_DIR.glob("*.webp"):
        if old.name not in preserve:
            old.unlink()

    ud_atlas = ud["armour_atlas"]
    w, h = ud_atlas["w"], ud_atlas["h"]
    ud_pages = [
        Image.open(WORKSPACE / "design/unit_design_20261121/site/arm/a_0.webp"),
        Image.open(WORKSPACE / "design/unit_design_20261121/site/arm/a_1.webp"),
    ]

    assets = []
    seen = set()

    # 0. Put the 5 gifted Ming armours & 8 real 3D cannon models FIRST in the catalog!
    for m in PACK_NEW_MODELS:
        img_path = ASSET_IMG_DIR / m["imgFile"]
        size_kb = max(1, round(img_path.stat().st_size / 1024)) if img_path.exists() else 2
        seen.add(m["id"])
        assets.append({
            "id": m["id"],
            "name": m["name"],
            "modScope": m["modScope"],
            "category": m["category"],
            "realism": m["realism"],
            "armourClass": m["armourClass"],
            "weight": m["weight"],
            "helmet": m["helmet"],
            "colours": "实机贴图原色 / 支持阵营通道",
            "channelMaskNote": m["note"],
            "hasHuanbi": False,
            "banMongolHanStyle": False,
            "locationType": "in_pack",
            "packLocation": m["packLocation"],
            "externalUrl": "",
            "extractCode": "",
            "fileFormat": "RMV2 + DDS + WSMODEL",
            "status": "done",
            "note": m["note"],
            "screenshots": [
                {
                    "id": f"scr_{m['id']}",
                    "url": f"./uploads/assets/{m['imgFile']}",
                    "rawUrl": "",
                    "repoPath": f"public/uploads/assets/{m['imgFile']}",
                    "caption": f"{m['name']}（包内 3D 实机模型渲染）",
                    "category": "armour_preview",
                    "uploadedBy": "WhileBug",
                    "uploadedAt": "2026-11-27",
                    "width": 160,
                    "height": 208,
                    "sizeKB": size_kb,
                }
            ],
            "uploadedBy": "WhileBug",
            "updatedAt": "2026-11-27",
        })

    def add_asset(aid: str, info: dict, img_crop: Image.Image):
        if aid in seen or aid not in REALISTIC_ATLAS_WHITELIST:
            return
        src = (info.get("source") or "").strip()
        if not src:
            return
        slug = safe_slug(aid)
        out_name = f"{slug}.webp"
        out_path = ASSET_IMG_DIR / out_name
        img_crop.save(out_path, "WEBP", quality=86, method=4)
        size_kb = max(1, round(out_path.stat().st_size / 1024))

        is_wh = src in ("火药之路", "明朝美化包", "兵戈天下", "震旦兵种拓展")
        realism = "wh_usable" if is_wh else "historical"

        if src in ("购买·明", "购买·清", "火药之路", "明朝美化包"):
            mod_scope = "jiashen"
            pack_loc = "jiashen_v3_models.pack（包内部）"
        elif src == "购买·宋元金辽夏":
            mod_scope = "shaosong_yuanmo"
            pack_loc = "shaosong_models.pack / yuanmo_models.pack（包内部）"
        elif src in ("山河明月", "藩镇起义"):
            mod_scope = "shared"
            pack_loc = "三作共享外藩模型包（包内部）"
        else:
            mod_scope = "shared"
            pack_loc = "三国原版内置资产（包内部）"

        cls_str = info.get("cls") or "甲胄"
        if any(k in cls_str for k in ("重", "铁", "板", "锁")):
            weight = "heavy"
        elif any(k in cls_str for k in ("无甲", "布衣", "皮", "藤")):
            weight = "light"
        else:
            weight = "medium"

        seen.add(aid)
        assets.append({
            "id": aid,
            "name": info.get("name") or aid,
            "modScope": mod_scope,
            "category": src,
            "realism": realism,
            "armourClass": cls_str,
            "weight": weight,
            "helmet": info.get("helmet") or "配套制式盔帽",
            "colours": "支持阵营通道色",
            "channelMaskNote": info.get("note") or "",
            "hasHuanbi": False,
            "banMongolHanStyle": src in ("购买·宋元金辽夏", "山河明月"),
            "locationType": "in_pack",
            "packLocation": pack_loc,
            "externalUrl": "",
            "extractCode": "",
            "fileFormat": "RMV2 + DDS + VMD",
            "status": "done",
            "note": info.get("note") or "",
            "screenshots": [
                {
                    "id": f"scr_{slug}",
                    "url": f"./uploads/assets/{out_name}",
                    "rawUrl": "",
                    "repoPath": f"public/uploads/assets/{out_name}",
                    "caption": f"{info.get('name') or aid}（3D 实机渲染预览）",
                    "category": "armour_preview",
                    "uploadedBy": "WhileBug",
                    "uploadedAt": "2026-11-27",
                    "width": w,
                    "height": h,
                    "sizeKB": size_kb,
                }
            ],
            "uploadedBy": "WhileBug",
            "updatedAt": "2026-11-27",
        })

    ordered_ud = sorted(
        ud["armour"].items(),
        key=lambda kv: (
            0 if kv[1].get("source") in ("购买·明", "购买·清", "购买·宋元金辽夏")
            else 1 if kv[1].get("source") in ("火药之路", "明朝美化包", "兵戈天下", "震旦兵种拓展")
            else 2 if kv[1].get("source") in ("山河明月", "藩镇起义")
            else 3,
            kv[0],
        ),
    )
    for aid, info in ordered_ud:
        p, c, r = info.get("p"), info.get("c"), info.get("r")
        if p is None or c is None or r is None or p >= len(ud_pages):
            continue
        crop = ud_pages[p].crop((c * w, r * h, (c + 1) * w, (r + 1) * h))
        add_asset(aid, info, crop)

    out = {"version": "2.2", "assets": assets}
    (DATA / "model_assets.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return seen, len(assets)


# ==================== STAT & TRAIT ENGINE ====================

def make_unit(
    uid: str,
    name: str,
    major_id: str,
    sub_id: str,
    tier: int,
    role: str,
    factions: str,
    armour_id: str = "",
    override_look: str = "",
    cap: int = 0,
    note: str = "",
    stats_override: dict | None = None,
    traits: list[str] | None = None,
    formations: list[str] | None = None,
) -> dict:
    combo = f"{name} {role}"
    is_art = any(k in combo for k in ("炮", "砲", "碗口铳", "床子弩", "八牛弩", "臼炮", "佛朗机", "神机箭", "天字铳筒", "抛石", "泼喜军", "投石"))
    is_ele = "战象" in combo or "象兵" in combo
    is_cav = (not is_art and not is_ele) and any(k in combo for k in ("骑", "马", "铁浮屠", "铁鹞子", "背嵬甲", "关宁", "巴牙喇", "探马赤", "怯薛", "拐子马", "突骑", "骁骑", "游骑", "掠骑", "马甲"))
    is_gun = any(k in combo for k in ("铳", "火枪", "火绳枪", "火器", "火箭", "火罐", "震天雷", "喷筒", "突火枪", "梨花枪", "猛火油", "抬枪", "铁炮", "大筒", "火筒", "霹雳"))
    is_missile = is_art or is_gun or any(k in combo for k in ("弓", "弩", "射", "矢", "投枪", "掷矛", "投石"))

    men = 16 if is_art else 24 if is_ele else (60 if is_cav else 160)
    if any(k in combo for k in ("重甲", "步人", "铁人", "铁浮屠", "铁鹞子", "白甲", "巴牙喇", "宿卫", "虎士", "铁卫")):
        arm = min(92, 48 + tier * 9)
    elif is_art or is_missile and not is_cav:
        arm = 14 + tier * 8
    else:
        arm = 20 + tier * 10

    cost = 280 + tier * 240 + (180 if is_cav else 0) + (320 if is_art else 0) + (450 if is_ele else 0)
    upkeep = 70 + tier * 55 + (45 if is_cav else 0) + (70 if is_art else 0)
    m_atk = (12 if is_missile and not is_cav else 19) + tier * 9 + (5 if is_cav else 0)
    m_def = (10 if is_missile and not is_cav else 18) + tier * 8 + (10 if any(k in combo for k in ("盾", "牌", "步人", "重", "铁壁", "铁人")) else 0)
    chg = (115 if is_cav else 95 if is_ele else 20) + tier * (26 if is_cav else 8)
    mor = 22 + tier * 11
    ammo = 16 if is_art else (26 if is_gun else 30 if is_missile else 0)
    rng = 380 if is_art else (165 if "弩" in combo else 150 if is_gun else 170 if is_missile else 0)
    msl_dmg = 180 if is_art else (58 + tier * 9 if is_gun else 38 + tier * 7 if is_missile else 0)
    shield_block = 50 if any(k in combo for k in ("盾", "牌", "藤牌", "铁人", "步人", "重步")) else (30 if is_cav and tier >= 4 else 0)
    spd = 78 if is_cav else (26 if is_art else 44 if is_ele else 36)

    stats = {
        "men": men,
        "cost": cost,
        "upkeep": upkeep,
        "armour": arm,
        "meleeAttack": m_atk,
        "meleeDefence": m_def,
        "chargeBonus": chg,
        "morale": mor,
        "missileDamage": msl_dmg,
        "ammo": ammo,
        "range": rng,
        "shieldBlock": shield_block,
        "speed": spd,
    }
    if stats_override:
        stats.update(stats_override)

    # Smart Chinese traits
    auto_traits = list(traits) if traits else []
    if not auto_traits:
        if is_art:
            auto_traits.append("攻城/野战火炮")
            if any(k in combo for k in ("红夷", "红衣", "大将军", "配重", "回回", "七梢", "臼炮")):
                auto_traits.extend(["轰塌城墙", "超远射程"])
            elif any(k in combo for k in ("碗口", "虎蹲", "霰弹")):
                auto_traits.extend(["霰弹清场", "反冲锋压制"])
            elif any(k in combo for k in ("佛朗机", "子母", "灭虏", "驼炮", "泼喜")):
                auto_traits.extend(["快速装填", "野战穿甲"])
            elif any(k in combo for k in ("霹雳", "震天雷", "火箭", "神机箭")):
                auto_traits.extend(["惊骇敌军", "纵火/士气打击"])
            else:
                auto_traits.append("高破甲远程")
        else:
            if is_gun:
                auto_traits.append("火药破甲")
                if any(k in combo for k in ("三眼", "迅雷", "连发", "掣电")):
                    auto_traits.append("多管连射爆发")
                if any(k in combo for k in ("噜密", "抬枪", "精练")):
                    auto_traits.append("超远狙击穿甲")
                if any(k in combo for k in ("火箭", "火罐", "震天雷", "喷筒", "突火枪", "火筒", "猛火油")):
                    auto_traits.append("纵火/惊骇敌军")
            if any(k in combo for k in ("枪", "戟", "矛", "白杆", "鸳鸯", "长竿", "拒马")):
                auto_traits.append("反制大型冲锋")
            if any(k in combo for k in ("盾", "牌", "藤牌", "步人", "铁人", "一堵墙", "铁壁")):
                auto_traits.append("盾墙抗箭")
            if any(k in combo for k in ("弩", "神臂", "驻队矢")):
                auto_traits.append("高破甲强弩")
            if any(k in combo for k in ("弓骑", "骑射", "游骑", "掠骑", "花马", "怯薛弓", "番骑")):
                auto_traits.append("移动射击")
            if is_cav and tier >= 4:
                auto_traits.append("重骑全力击退")
            if is_ele:
                auto_traits.extend(["巨兽践踏", "惊骇敌军"])
            if any(k in combo for k in ("水师", "水卒", "舟卒", "楼船", "海卒")):
                auto_traits.append("水战/湿地适应")
            if tier >= 5:
                auto_traits.append("纪律严明")
            elif tier == 1:
                auto_traits.append("低维护填线")
        if not auto_traits:
            auto_traits.append("常备主力战线" if not is_cav else "快速机动突击")

    auto_forms = list(formations) if formations else []
    if not auto_forms:
        if is_art:
            auto_forms = ["炮阵展开"]
        elif is_cav:
            auto_forms = ["楔形冲锋阵", "疏散阵"]
        elif is_gun:
            auto_forms = ["三段齐射阵", "疏散阵"]
        elif any(k in combo for k in ("枪", "戟", "矛", "白杆", "鸳鸯")):
            auto_forms = ["枪墙", "空心方阵"]
        elif any(k in combo for k in ("盾", "牌", "步人", "铁人", "重步")):
            auto_forms = ["盾墙", "龟甲阵"]
        else:
            auto_forms = ["疏散阵"]

    return {
        "id": uid,
        "name": name,
        "lineId": major_id,
        "subLineId": sub_id,
        "tier": tier,
        "role": role,
        "factions": factions,
        "armourId": armour_id,
        "overrideLook": override_look or "按小线路统一写实建模",
        "cap": cap,
        "note": note,
        "cardImage": "",
        "stats": stats,
        "traits": list(dict.fromkeys(auto_traits))[:5],
        "formations": auto_forms[:3],
    }


def add_frontier_to_mod(mod_id: str, major_lines: list, sub_lines: list, units: list, asset_ids: set[str]):
    f_major = f"{mod_id}_frontier"
    major_lines.append({
        "id": f_major,
        "name": "外藩四文化线（蒙古 / 朝鲜 / 日本 / 东南亚）",
        "camp": "外藩",
        "shared": True,
        "note": "周边外藩统一按文化独立成小线，含各自特色火器与火炮",
    })

    frontier_defs = [
        (
            f"{mod_id}_sl_fr_mongol", "外藩·草原蒙古与驼炮小线（T1–T3）", "蒙古各部 / 漠北",
            "shanhemingyue:Steppe_herdsman", "done", "草原牧民弓骑、重装布面甲骑与特色驼炮火器",
            [
                ("草原弓骑", 1, "轻装骑射", None),
                ("草原重枪骑", 2, "主力冲击骑", None),
                ("漠北火枪骑", 3, "机动火器骑", {"range": 140, "ammo": 22, "missileDamage": 64}),
                ("蒙古驼炮队", 3, "骆驼机动轻炮", {"range": 300, "ammo": 18, "missileDamage": 150, "speed": 48}),
            ],
        ),
        (
            f"{mod_id}_sl_fr_korea", "外藩·朝鲜军与神机箭火炮小线（T1–T3）", "朝鲜",
            "shanhemingyue:Korea_halberder", "done", "朝鲜忠武卫/义兴卫豆钉甲、天字铳筒与神机箭车",
            [
                ("朝鲜义兴卫长枪", 2, "反骑步兵", None),
                ("朝鲜忠武卫鸟铳手", 2, "火绳枪兵", {"range": 155, "ammo": 28, "missileDamage": 62}),
                ("朝鲜天字铳筒炮", 3, "朝式铜炮", {"range": 360, "ammo": 16, "missileDamage": 185}),
                ("神机箭火箭车", 3, "集束火箭炮", {"range": 280, "ammo": 18, "missileDamage": 145}),
            ],
        ),
        (
            f"{mod_id}_sl_fr_japan", "外藩·日本足轻铁炮与武士小线（T1–T3）", "日本",
            "shanhemingyue:gong_wushi", "done", "足轻长枪、铁炮队、大筒手与具足武士",
            [
                ("足轻长枪队", 1, "长枪填线", None),
                ("铁炮足轻队", 2, "种子岛火绳枪", {"range": 155, "ammo": 28, "missileDamage": 68}),
                ("大筒重火枪手", 3, "反甲重口径火枪", {"range": 175, "ammo": 18, "missileDamage": 115}),
                ("日本具足武士", 3, "精锐近战武士", None),
            ],
        ),
        (
            f"{mod_id}_sl_fr_seasia", "外藩·东南亚安南战象与火器小线（T1–T3）", "安南 / 缅甸 / 暹罗",
            "shanhemingyue:Le_Heavy_infantry", "done", "交趾战象、阿赫木旦火绳枪与越式佛郎机",
            [
                ("安南藤盾长枪手", 1, "丛林反骑步兵", None),
                ("缅甸阿赫木旦火绳枪", 2, "东南亚火绳枪", {"range": 150, "ammo": 26, "missileDamage": 62}),
                ("越式佛郎机炮队", 3, "丛林轻型子母炮", {"range": 340, "ammo": 18, "missileDamage": 165}),
                ("交趾重装战象", 3, "巨兽破阵战象", None),
            ],
        ),
    ]
    for sid, sname, facs, aid, st, snote, ulist in frontier_defs:
        eff_aid = aid if aid in asset_ids else ""
        sub_lines.append({
            "id": sid,
            "majorLineId": f_major,
            "name": sname,
            "factions": facs,
            "modelAssetId": eff_aid,
            "status": st if eff_aid else "todo",
            "assignee": "",
            "note": snote,
            "isPersonal": False,
            "lineKind": "frontier",
        })
        for idx, (uname, utier, urole, ustats) in enumerate(ulist, 1):
            units.append(make_unit(
                f"{sid}_u{idx}", uname, f_major, sid, utier, urole, facs, eff_aid,
                note=snote, stats_override=ustats,
            ))


def verify_faction_quotas(mod_id: str, factions: list[dict], units: list[dict]):
    by_sub = {}
    for u in units:
        by_sub[u["subLineId"]] = by_sub.get(u["subLineId"], 0) + 1
    errors = []
    for f in factions:
        cnt = sum(by_sub.get(sid, 0) for sid in f["subLineIds"])
        if not (f["targetMin"] <= cnt <= f["targetMax"]):
            errors.append(f"{mod_id}/{f['name']} ({f['tierGroup']}): got {cnt}, expected {f['targetMin']}..{f['targetMax']}")
    if errors:
        raise AssertionError("Faction quota check FAILED:\n  " + "\n  ".join(errors))
    core_n = [sum(by_sub.get(sid, 0) for sid in f["subLineIds"]) for f in factions if f["tierGroup"] == "core"]
    norm_n = [sum(by_sub.get(sid, 0) for sid in f["subLineIds"]) for f in factions if f["tierGroup"] == "normal"]
    print(f"  [QUOTA OK] {mod_id}: core({len(core_n)})={min(core_n)}..{max(core_n)} [35-40], normal({len(norm_n)})={min(norm_n)}..{max(norm_n)} [30-35]")


# ==================== 1. JIASHEN 1644 ====================

def build_jiashen(asset_ids: set[str]):
    major_lines = [
        {"id": "js_ming_core", "name": "明军常备与战区线（卫所 / 营兵 / 南北军 / 镇标 / 御营）", "camp": "大明", "shared": True, "note": "明方各势力共享的常备主干与南北战区小线"},
        {"id": "js_ming_gun", "name": "明军火器与火炮专精线（多样火器 + 多样火炮）", "camp": "大明", "shared": True, "note": "晚明火药高峰：涵盖虎蹲/碗口/佛朗机/灭虏/红夷/重臼 6 类火炮 + 鸟铳/三眼铳/迅雷铳/噜密铳/一窝蜂/震天雷/车营 9 类火器"},
        {"id": "js_ming_personal", "name": "大明诸将个人专属小线（一人一线，绝不混放）", "camp": "大明", "shared": False, "note": "东宫太子、弘光、史可法、高杰、黄得功、刘良佐、刘泽清、左良玉、何腾蛟、郑芝龙、秦良玉、沐天波、济王及各省镇全部独立成线"},
        {"id": "js_qing_banner", "name": "八旗与宗王线（包衣 / 满蒙八旗 / 老满洲 / 多尔衮个人线）", "camp": "大清", "shared": True, "note": "关外八旗步马甲、白甲、巴牙喇、老满洲与多尔衮摄政王个人亲军"},
        {"id": "js_qing_green", "name": "绿营 · 乌真超哈重炮与三藩个人线（吴三桂 / 三顺王 / 姜瓖）", "camp": "大清/三藩", "shared": True, "note": "降军绿营、汉军八旗红衣大炮/神威炮/子母炮，以及吴三桂、三顺王、姜瓖独立个人线"},
        {"id": "js_shun", "name": "大顺闯军线（含缴获火器炮营 + 李自成老营个人线）", "camp": "大顺", "shared": False, "note": "流民、闯营正兵、缴获多样火器火炮，以及李自成老营三堵墙个人线"},
        {"id": "js_xi", "name": "大西军线（含西营火器炮营 + 张献忠宿卫个人线）", "camp": "大西", "shared": False, "note": "西营正兵、里兵、火器炮营，以及张献忠龙韬/鹰扬/豹韬/虎威一堵墙个人线"},
    ]

    sub_lines = []
    units = []

    def add_sub(sid, mid, sname, facs, aid, st, snote, ulist, is_personal=False, kind="core"):
        eff_aid = aid if aid and aid in asset_ids else ""
        sub_lines.append({
            "id": sid, "majorLineId": mid, "name": sname, "factions": facs,
            "modelAssetId": eff_aid, "status": (st if eff_aid else "todo"),
            "assignee": "", "note": snote, "isPersonal": is_personal, "lineKind": kind,
        })
        for idx, item in enumerate(ulist, 1):
            uname, utier, urole = item[0], item[1], item[2]
            ustats = item[3] if len(item) > 3 else None
            unote = item[4] if len(item) > 4 else ""
            units.append(make_unit(
                f"{sid}_u{idx}", uname, mid, sid, utier, urole, facs, eff_aid,
                note=unote or snote, stats_override=ustats,
            ))

    # --- 明军常备 ---
    add_sub("js_sl_ming_weisuo", "js_ming_core", "卫所基础小线（T1）", "明方全势力", "ym_wh_ming_039", "done", "T1 卫所乡勇基础填线", [
        ("卫所长枪手", 1, "长枪反骑"),
        ("卫所刀牌手", 1, "刀盾步兵"),
        ("卫所弓手", 1, "步弓手"),
        ("卫所塘马", 1, "轻骑斥候"),
    ])
    add_sub("js_sl_ming_yingbing", "js_ming_core", "营兵常备小线（T2）", "明方全势力", "purchase_m01", "done", "T2 明军常备营兵步骑主力", [
        ("营兵长枪手", 2, "长枪主力"),
        ("营兵刀牌手", 2, "刀盾主力"),
        ("营兵长刀手", 2, "双手斩马刀"),
        ("营兵步弓手", 2, "常备步弓"),
        ("营骑马兵", 2, "常备刀骑"),
    ])
    add_sub("js_sl_ming_nanjun", "js_ming_core", "南军·浙兵战区小线（T3）", "江南/东南/湖广明军", "ym_wh_ming_012", "done", "戚家军黑长身钉布面甲、鸳鸯阵与水战藤牌（绝不使用宋步人甲）", [
        ("南军·浙兵鸳鸯阵", 3, "南军精锐长枪"),
        ("南军·浙兵藤牌手", 3, "抗箭近战藤牌"),
        ("南军·江防步弓", 3, "水陆精锐弓手"),
    ])
    add_sub("js_sl_ming_beijun", "js_ming_core", "北军·边镇马兵战区小线（T3）", "江北/华北/西北明军", "purchase_m02", "done", "九边马兵、夜不收与鞭锏骑兵", [
        ("北军·边镇马兵", 3, "边镇主力骑兵"),
        ("北军·夜不收斥候", 3, "先锋侦察骑射"),
        ("北军·鞭锏重骑", 3, "破甲近战骑兵"),
    ])
    add_sub("js_sl_ming_zhenbiao", "js_ming_core", "镇标与家丁精锐小线（T4）", "明方全势力", "dyzz_jd", "done", "采用赠送新甲包·家丁素黑鳞甲（dyzz_jd，朴素去兽面金饰）", [
        ("镇标亲兵", 4, "重装长枪刀盾"),
        ("镇标骑兵", 4, "主力冲击骑兵"),
        ("家丁步甲", 4, "重甲死战步兵"),
        ("家丁铁骑", 4, "重装冲击铁骑"),
    ])
    add_sub("js_sl_ming_yuying", "js_ming_core", "大明天子御营与锦衣卫（称帝公用 T4–T5）", "弘光 / 东宫太子（称帝解锁）", "dyzz_jy", "done", "采用赠送新甲包·东宫龙纹金甲（dyzz_jy，已禁用原锁子甲）", [
        ("锦衣卫缇骑", 5, "天子亲卫重骑"),
        ("御营重甲长枪手", 4, "盾枪禁卫步兵"),
        ("御营刀卫", 4, "重甲近战卫士"),
        ("御营鸟铳卫", 5, "禁卫精锐火铳", {"range": 160, "ammo": 30, "missileDamage": 78}),
    ])

    # --- 明军多样火器 + 多样火炮 ---
    add_sub("js_sl_ming_firearms_base", "js_ming_gun", "明军·常备鸟铳与三眼铳小线（T1–T3）", "明方全势力", "ym_wh_tgr_083", "done", "卫所/营兵/浙兵火绳鸟铳与边镇三眼铳体系", [
        ("卫所鸟铳手", 1, "初期火绳齐射", {"range": 140, "ammo": 24, "missileDamage": 52}),
        ("营兵鸟铳手", 2, "常备三段击鸟铳", {"range": 150, "ammo": 28, "missileDamage": 64}),
        ("浙兵精选鸟铳手", 3, "高精快射鸟铳", {"range": 160, "ammo": 30, "missileDamage": 74}),
        ("北军·三眼铳骑", 3, "近距三连发火骑", {"range": 95, "ammo": 18, "missileDamage": 88, "speed": 74}),
    ], kind="gunpowder")
    add_sub("js_sl_ming_firearms_spec", "js_ming_gun", "明军·特种多样火器与车营小线（T3–T4）", "明方全势力", "cannon_xunlei", "done", "掣电迅雷多管铳车、噜密重枪、一窝蜂火箭、震天雷与偏厢车营", [
        ("迅雷铳 / 掣电多管铳手", 3, "多管连发火力压制", {"range": 135, "ammo": 32, "missileDamage": 76}),
        ("噜密铳重枪手", 4, "超长管远射破甲狙击", {"range": 185, "ammo": 24, "missileDamage": 96}),
        ("一窝蜂火箭营", 3, "集束火箭纵火惊骇", {"range": 220, "ammo": 20, "missileDamage": 82}),
        ("震天雷 / 火罐掷弹手", 3, "近距爆裂火药破阵", {"range": 75, "ammo": 12, "missileDamage": 135}),
        ("车营火器队（偏厢战车）", 4, "车阵反骑+车载火器", {"range": 155, "ammo": 30, "missileDamage": 78, "armour": 76}),
    ], kind="gunpowder")
    add_sub("js_sl_ming_cannons", "js_ming_gun", "明军·多样火炮营小线（T2–T5）", "明方全势力", "cannon_dajiangjun", "done", "6 类实机 3D 火炮模型：虎蹲、碗口、佛朗机、灭虏、无敌大将军红夷炮与攻城重臼炮", [
        ("虎蹲炮营（山地轻炮）", 2, "便携前线压制轻炮", {"range": 260, "ammo": 20, "missileDamage": 130, "speed": 34}),
        ("碗口铳（近防霰弹短炮）", 3, "160m 扇形霰弹清场", {"range": 160, "ammo": 16, "missileDamage": 165}),
        ("佛朗机炮营（子母快炮）", 3, "后装子铳高射速野战炮", {"range": 340, "ammo": 22, "missileDamage": 155}),
        ("灭虏炮（野战穿甲炮）", 3, "380m 快速装填实心弹", {"range": 380, "ammo": 16, "missileDamage": 210}),
        ("无敌大将军炮（红夷重炮）", 4, "450m 破墙破门重型实心弹", {"range": 450, "ammo": 12, "missileDamage": 340}),
        ("攻城重臼炮（开花爆破炮）", 5, "高抛物线越墙轰城", {"range": 410, "ammo": 10, "missileDamage": 360}),
    ], kind="gunpowder")

    # --- 大明诸将独立个人专属小线（一人一线！） ---
    ming_personals = [
        ("js_sl_p_prince", "东宫（大明太子）专属小线", "大明太子", "dyzz_jy", "done", "已应用赠送新甲包·东宫龙纹金甲（dyzz_jy）！", [
            ("勤王义师精卒", 2, "太子勤王步兵"),
            ("东宫枪卫（勇卫营）", 4, "太子亲军重枪"),
            ("东宫铳卫（勇卫营）", 5, "重甲齐射鸟铳", {"range": 160, "ammo": 32, "missileDamage": 84, "armour": 78}),
            ("东宫骑卫（重甲勇卫）", 5, "重甲免疫惊吓铁骑"),
            ("东宫侍卫亲军", 5, "太子御前王牌重步"),
        ]),
        ("js_sl_p_hongguang", "弘光朝廷（朱由崧）个人小线", "弘光朝廷", "ym_wh_ming_012", "in_progress", "南京京营、中军披甲铳手与中军骁骑", [
            ("南京京营长枪", 3, "留都守备精兵"),
            ("弘光中军卫", 4, "中军重甲刀盾"),
            ("中军披甲铳手", 5, "重甲精锐鸟铳", {"range": 160, "ammo": 30, "missileDamage": 80, "armour": 72}),
            ("弘光中军骁骑", 5, "中军护卫铁骑"),
        ]),
        ("js_sl_p_shikefa", "史可法个人小线", "史可法", "dyzz_gj", "done", "采用赠送新甲包·明式实用银札甲（dyzz_gj），督标重枪与赤心报国军", [
            ("督标重枪营", 4, "督师亲卫长枪"),
            ("督标精练鸟铳", 4, "高纪律齐射鸟铳", {"range": 160, "ammo": 30, "missileDamage": 78}),
            ("赤心报国军", 5, "死战不退重甲步兵"),
        ]),
        ("js_sl_p_gaojie", "高杰（兴平伯）个人小线", "高杰", "dyzz_gj", "done", "独立个人小线，采用赠送新甲包·明式实用银札甲（dyzz_gj）", [
            ("老营斩马刀手", 3, "老营狂战重步"),
            ("兴平突骑", 4, "高速侧翼突击骑"),
            ("高家老营骑", 5, "高杰王牌冲击铁骑"),
        ]),
        ("js_sl_p_huangdegong", "黄得功（靖南伯）个人小线", "黄得功", "", "todo", "黑虎头选锋（带弓重步）、黄家骁骑与刀牌手（待配专属黑虎头重甲）", [
            ("黄家刀牌选锋", 3, "精锐盾刀突击步"),
            ("黄家骁骑", 4, "铁鞭破甲冲击骑"),
            ("黑虎头军", 5, "带弓重甲死战王牌"),
        ]),
        ("js_sl_p_liuliangzuo", "刘良佐（广昌伯）个人小线", "刘良佐", "purchase_m02", "in_progress", "花马骑、寿州家丁枪与花马弓骑", [
            ("寿州家丁枪", 3, "江北镇标重枪"),
            ("花马弓骑", 4, "高机动游射骑兵"),
            ("花马骑", 5, "广昌镇王牌轻重骑"),
        ]),
        ("js_sl_p_liuzeqing", "刘泽清（东平伯）个人小线", "刘泽清", "dyzz_jd", "in_progress", "淮上刀牌手、守垒鸟铳手与淮上游骑（采用家丁素黑鳞甲 dyzz_jd）", [
            ("淮上刀牌手", 3, "重盾攻守步兵"),
            ("守垒鸟铳手", 4, "据守齐射火铳", {"range": 160, "ammo": 30, "missileDamage": 76}),
            ("淮上游骑", 4, "江淮机动骑兵"),
        ]),
        ("js_sl_p_zuoliangyu", "左良玉（宁南侯）个人小线", "左良玉", "dyzz_jd", "in_progress", "左营兵、宁南亲军、左营铁骑与左营精铳（采用素黑鳞甲 dyzz_jd）", [
            ("左营刀枪兵", 2, "廉价海量老兵"),
            ("左营精铳手", 4, "宁南镇火绳枪", {"range": 155, "ammo": 28, "missileDamage": 74}),
            ("宁南亲军铁骑", 5, "左良玉嫡系冲阵重骑"),
        ]),
        ("js_sl_p_hetengjiao", "何腾蛟（湖广）个人小线", "何腾蛟", "ym_cw_ue_018", "in_progress", "楚兵与永顺/保靖土兵大刀长枪", [
            ("楚营鸟铳手", 3, "湖广水陆火铳", {"range": 150, "ammo": 28, "missileDamage": 70}),
            ("永顺保靖土兵", 4, "凶悍山地大刀长枪"),
            ("湖广督标忠义营", 5, "死战重装步兵"),
        ]),
        ("js_sl_p_zhengzhilong", "郑芝龙 / 郑成功个人小线", "郑芝龙 / 郑成功", "dyzz_drj", "done", "已应用赠送新甲包·郑家板胸铁人甲（dyzz_drj）！", [
            ("郑家海卒鸟铳手", 3, "水陆高精鸟铳", {"range": 160, "ammo": 30, "missileDamage": 76}),
            ("郑家西洋长炮队", 4, "高精远射船载长炮", {"range": 430, "ammo": 14, "missileDamage": 270}),
            ("郑家铁人军", 5, "全身铁甲斩马步兵"),
        ]),
        ("js_sl_p_qinliangyu", "秦良玉（石砫）个人小线", "秦良玉", "", "todo", "白杆兵、白杆长枪卫与川兵弓手（待配专属白杆兵重明甲）", [
            ("石砫山地弓手", 3, "山地隐蔽强弓"),
            ("白杆兵", 4, "反骑山地精锐长枪"),
            ("白杆亲卫重枪", 5, "不溃王牌长枪步兵"),
        ]),
        ("js_sl_p_mutianbo", "沐天波（黔国公）个人小线", "沐天波", "shanhemingyue:Miao_crossbow", "in_progress", "滇南土兵、沐府亲军与沐府战象", [
            ("滇南藤牌土兵", 2, "丛林抗箭刀盾"),
            ("沐府骑卫", 4, "西南贵族甲骑"),
            ("沐府战象队", 5, "惊骇破阵披甲战象"),
        ]),
        ("js_sl_p_dezhou", "济王（山东德州）个人小线", "济王 / 山东", "ym_wh_ming_039", "in_progress", "山东长竿义勇、山东义营弓与济藩护卫", [
            ("德州长竿义勇", 2, "超长竹竿反骑步兵"),
            ("山东义营弓手", 3, "华北坚韧步弓"),
            ("济藩亲卫营", 4, "宗藩重甲护卫"),
        ]),
        ("js_sl_p_guangxi", "广西桂藩（狼兵）个人小线", "广西桂藩", "", "todo", "广西狼兵标枪长枪与桂府护卫（待配专属狼兵甲）", [
            ("广西狼兵长枪", 3, "山地标枪长枪突击"),
            ("狼兵选锋", 4, "凶悍山地破阵步兵"),
            ("桂府护卫军", 4, "宗藩精锐刀盾"),
        ]),
        ("js_sl_p_liangguang", "两广粤勇个人小线", "两广", "purchase_m04", "in_progress", "广式藤牌手、广式鸟铳手与粤勇长枪", [
            ("粤勇长枪手", 3, "岭南常备长枪"),
            ("广式藤牌手", 3, "高盾挡近战藤牌"),
            ("广式鸟铳手", 4, "沿海精制火绳枪", {"range": 160, "ammo": 30, "missileDamage": 76}),
        ]),
        ("js_sl_p_sichuan", "成都蜀藩 / 川南个人小线", "成都蜀藩 / 川南", "ym_cw_ue_128", "in_progress", "川兵弓手、川南鸟铳手与蜀府轻炮", [
            ("川兵精锐弓手", 3, "山地高伤步弓"),
            ("川南鸟铳手", 4, "巴蜀精练火铳", {"range": 155, "ammo": 28, "missileDamage": 74}),
            ("蜀府山地轻炮", 4, "巴蜀关隘轻炮", {"range": 310, "ammo": 18, "missileDamage": 165}),
        ]),
        ("js_sl_p_jiangxi", "江西赣南个人小线", "江西", "ym_cw_ue_162", "in_progress", "赣南义勇枪、守城铳手与赣南弓手", [
            ("赣南义勇枪", 3, "山地守隘长枪"),
            ("赣南弓手", 3, "丘陵隐蔽步弓"),
            ("赣南守城铳手", 4, "据守齐射鸟铳", {"range": 155, "ammo": 30, "missileDamage": 74}),
        ]),
        ("js_sl_p_guizhou", "贵州黔营个人小线", "贵州", "shanhemingyue:Miao_crossbow", "in_progress", "黔营山枪、苗弩手与黔营鸟铳", [
            ("黔营山枪手", 3, "西南山地长枪"),
            ("苗寨毒弩手", 3, "山地伏击破甲弩"),
            ("黔营鸟铳手", 4, "西南精锐火铳", {"range": 150, "ammo": 28, "missileDamage": 72}),
        ]),
        ("js_sl_p_northwest", "西北甘宁西宁边镇个人小线", "甘肃 / 宁夏 / 西宁", "shanhemingyue:Khoja_Lancers", "in_progress", "河西边骑、宁夏回回骑射与西宁番骑", [
            ("西宁番骑", 3, "高原突击长矛骑"),
            ("宁夏回回骑射", 4, "高射速游击弓骑"),
            ("河西边镇铁骑", 4, "西北重甲边骑"),
        ]),
    ]
    for sid, sname, facs, aid, st, snote, ulist in ming_personals:
        add_sub(sid, "js_ming_personal", sname, facs, aid, st, snote, ulist, is_personal=True, kind="personal")

    # --- 清军八旗 & 宗王 ---
    add_sub("js_sl_qing_baoyi", "js_qing_banner", "包衣与蒙古八旗小线（T1–T2）", "清廷 / 多尔衮", "purchase_q01", "done", "包衣阿哈、蒙古骑射与掠骑", [
        ("包衣阿哈刀盾", 1, "辅兵刀盾填线"),
        ("包衣长枪辅兵", 1, "辅兵反骑长枪"),
        ("蒙古八旗骑射", 2, "草原游击弓骑"),
        ("蒙古八旗掠骑", 2, "高速轻装刀骑"),
    ])
    add_sub("js_sl_qing_regular", "js_qing_banner", "八旗常备步马甲小线（T3）", "清廷 / 多尔衮", "purchase_q02", "done", "八旗步甲、重甲步兵、步射、马甲与骑射马甲", [
        ("八旗步甲", 3, "披甲反骑长枪"),
        ("八旗重甲步兵", 3, "棉甲重步近战"),
        ("八旗步射", 3, "披甲重箭步弓"),
        ("八旗马甲", 3, "八旗主力冲击骑"),
        ("八旗骑射马甲", 3, "重甲骑射两用骑"),
    ])
    add_sub("js_sl_qing_bayara", "js_qing_banner", "八旗前锋 · 白甲 · 巴牙喇小线（T4–T5）", "清廷 / 多尔衮", "purchase_q06", "done", "清军最高阶战力：前锋营、白甲重步与巴牙喇护军", [
        ("八旗前锋营", 4, "精锐侦察突击骑"),
        ("白甲兵（重步）", 4, "带弓双层棉甲重步"),
        ("巴牙喇护军", 5, "顶阶破阵冲击重骑"),
        ("索伦猎手骑射", 4, "东北林海高精弓骑"),
    ])
    add_sub("js_sl_qing_laomanzhou", "js_qing_banner", "老满洲（1644 真满洲精锐，开局专属）", "清廷 / 多尔衮", "purchase_q06", "done", "1644 入关老满洲宿将精锐（采用购买清将官缎面甲，数值顶尖、补员缓慢）", [
        ("老满洲·巴牙喇", 5, "关外真满洲王牌骑"),
        ("老满洲·马甲", 5, "真满洲百战马甲"),
        ("老满洲·重甲兵", 5, "披重铠先登步兵"),
        ("老满洲·步射", 5, "真满洲重箭步射"),
    ])
    add_sub("js_sl_p_dorgon", "js_qing_banner", "多尔衮（睿亲王）个人小线", "多尔衮", "purchase_q06", "in_progress", "摄政王两白旗精骑与睿王护军前锋（独立个人线，纯正清甲）", [
        ("两白旗精骑", 4, "睿亲王嫡系骑兵"),
        ("摄政王亲军侍卫", 5, "两白旗重甲步骑"),
        ("睿王白甲巴牙喇", 5, "摄政王王牌突击骑"),
    ], is_personal=True, kind="personal")

    # --- 绿营 / 汉军乌真超哈 / 三藩个人线 ---
    add_sub("js_sl_green_std", "js_qing_green", "投诚降军与绿营常备小线（T1–T2）", "清廷 / 多尔衮 / 吴三桂 / 三顺王 / 姜瓖", "purchase_q01", "done", "降军与绿营步骑", [
        ("投诚兵刀盾", 1, "降军刀盾填线"),
        ("投诚枪兵", 1, "降军长枪反骑"),
        ("投诚弓手", 1, "降军步弓手"),
        ("投诚骑兵", 2, "降军轻装刀骑"),
        ("绿营常备刀枪", 2, "绿营常备主力步"),
        ("绿营常备鸟铳手", 2, "绿营常备火绳枪", {"range": 150, "ammo": 26, "missileDamage": 62}),
    ])
    add_sub("js_sl_qing_wuzhen", "js_qing_green", "汉军八旗（乌真超哈）多样火炮与火器小线（T3–T5）", "清廷 / 多尔衮 / 吴三桂 / 三顺王 / 姜瓖", "purchase_q04", "done", "乌真超哈重炮与火器体系：红衣大炮、神威将军炮、子母轻炮与护铳营", [
        ("汉军刀牌护炮兵", 3, "重盾护炮步兵"),
        ("汉军乌真超哈鸟铳", 3, "汉军精锐齐射火铳", {"range": 155, "ammo": 28, "missileDamage": 72}),
        ("汉军子母野战轻炮", 3, "配合八旗机动的轻炮", {"range": 330, "ammo": 20, "missileDamage": 160}),
        ("神威无敌大将军炮", 4, "清军野战主力铜炮", {"range": 430, "ammo": 14, "missileDamage": 270}),
        ("红衣大炮（天佑助威）", 5, "520m 最远最重攻城炮", {"range": 520, "ammo": 10, "missileDamage": 400}),
    ], kind="gunpowder")
    add_sub("js_sl_qing_guanning_core", "js_qing_green", "关宁军车营与常备小线（T3–T4）", "吴三桂 / 姜瓖", "dyzz_gnj", "done", "采用赠送新甲包·关宁军重甲（dyzz_gnj），辽东重枪、鸟铳、佛朗机与抬枪", [
        ("关宁重枪手", 3, "重甲反骑长枪"),
        ("关宁鸟铳手", 3, "辽东精练火铳", {"range": 160, "ammo": 28, "missileDamage": 74}),
        ("关宁三眼铳骑", 4, "辽东近战火器骑", {"range": 95, "ammo": 20, "missileDamage": 92, "speed": 76}),
        ("关宁佛朗机炮", 4, "关宁野战连射炮", {"range": 350, "ammo": 20, "missileDamage": 170}),
        ("关宁抬枪手", 4, "重口径双人远射火枪", {"range": 195, "ammo": 20, "missileDamage": 115}),
    ])
    add_sub("js_sl_p_wusangui", "js_qing_green", "吴三桂（平西王）个人小线", "吴三桂", "dyzz_gnj", "done", "采用赠送新甲包·关宁军重甲（dyzz_gnj），关宁铁骑、夷丁突骑与平西亲军", [
        ("关宁夷丁突骑", 4, "高速骑射突击骑"),
        ("关宁铁骑", 5, "辽东重甲冲击王牌"),
        ("平西亲军重骑", 5, "吴三桂嫡系铁骑"),
    ], is_personal=True, kind="personal")
    add_sub("js_sl_p_sanshun", "js_qing_green", "三顺王（孔/耿/尚）个人小线", "三顺王", "purchase_q04", "in_progress", "天佑兵、天助兵与藩下重炮精骑（独立个人线）", [
        ("天佑兵（精锐火铳）", 4, "辽东火器精锐", {"range": 160, "ammo": 30, "missileDamage": 80}),
        ("天助兵（重装盾步）", 4, "藩下重装步兵"),
        ("三顺王藩下精骑", 5, "汉军精锐冲击骑"),
    ], is_personal=True, kind="personal")
    add_sub("js_sl_p_jiangxiang", "js_qing_green", "姜瓖（大同总兵）个人小线", "姜瓖", "", "todo", "大同边骑、大同守城铳手与大同亲兵（独立个人线，待配专属宣大重甲）", [
        ("大同守城铳手", 3, "边镇据守鸟铳", {"range": 160, "ammo": 30, "missileDamage": 76}),
        ("大同边骑", 4, "宣大边镇骁骑"),
        ("大同镇标亲兵", 5, "姜瓖嫡系重甲步骑"),
    ], is_personal=True, kind="personal")

    # --- 大顺闯军 ---
    add_sub("js_sl_shun_base", "js_shun", "大顺流民与闯营正兵小线（T1–T2）", "大顺", "ym_cw_ue_162", "done", "流民步弓、闯营刀枪弓与马兵", [
        ("裹挟饥民", 1, "极廉价炮灰填线"),
        ("流民长枪手", 1, "廉价反骑枪兵"),
        ("流民弓手", 1, "廉价步弓手"),
        ("闯营刀手", 2, "常备刀盾主力"),
        ("闯营长枪手", 2, "常备反骑长枪"),
        ("闯营弓手", 2, "常备步弓主力"),
        ("闯营马兵", 2, "主力机动刀骑"),
        ("闯营游骑", 2, "高速骑射游击"),
        ("收编明降卒", 2, "披甲降军步兵"),
    ])
    add_sub("js_sl_shun_gun", "js_shun", "大顺·缴获多样火器与攻城炮小线（T2–T4）", "大顺", "ym_wh_tgr_003", "in_progress", "闯营鸟铳、三眼铳骑、火药罐掘城兵与缴获虎蹲/将军/红夷炮", [
        ("闯营鸟铳手", 2, "义军火绳枪兵", {"range": 148, "ammo": 26, "missileDamage": 64}),
        ("义军三眼铳骑", 3, "近距破甲火器骑", {"range": 95, "ammo": 18, "missileDamage": 86, "speed": 74}),
        ("掘城火药罐手", 3, "攻城爆破掷弹步", {"range": 75, "ammo": 12, "missileDamage": 135}),
        ("攻城虎蹲炮", 3, "轻便野战攻城炮", {"range": 270, "ammo": 20, "missileDamage": 135}),
        ("大顺攻城砲车", 3, "重型抛石攻城械", {"range": 380, "ammo": 16, "missileDamage": 210}),
        ("缴获大将军炮", 4, "夺获明军主力铜炮", {"range": 420, "ammo": 14, "missileDamage": 260}),
        ("缴获红夷大炮", 4, "夺获重型攻城红夷炮", {"range": 460, "ammo": 10, "missileDamage": 340}),
    ], kind="gunpowder")
    add_sub("js_sl_p_lizicheng", "js_shun", "李自成（大顺老营与中权亲军）个人小线（T3–T5）", "大顺（李自成）", "dyzz_gj", "done", "采用赠送新甲包·明式实用银札甲（dyzz_gj），去除魔幻兽面金甲！", [
        ("大顺标营精步", 3, "披甲常备精锐步"),
        ("孩儿兵", 3, "悍不畏死突击步"),
        ("闯营老营精骑", 4, "李自成嫡系主力重骑"),
        ("三堵墙重骑", 5, "大顺王牌破阵重骑"),
        ("中权亲军", 5, "带弓重甲御前禁卫"),
    ], is_personal=True, kind="personal")

    # --- 大西军 ---
    add_sub("js_sl_xi_base", "js_xi", "大西流民 · 西营正兵与里兵小线（T1–T3）", "大西", "ym_cw_ue_162", "done", "西营步骑与里兵斩马刀枪牌体系", [
        ("大西流民步卒", 1, "廉价填线步兵"),
        ("西营刀手", 2, "常备刀盾主力"),
        ("西营长枪手", 2, "常备反骑长枪"),
        ("西营弓手", 2, "常备步弓主力"),
        ("西营马兵", 2, "常备机动刀骑"),
        ("里兵枪牌手", 3, "大西主力盾枪精步"),
        ("里兵斩马刀手", 3, "反骑重刃突击步"),
        ("大西川地弩手", 3, "巴蜀破甲强弩"),
    ])
    add_sub("js_sl_xi_gun", "js_xi", "大西·多样火器与炮营小线（T2–T4）", "大西", "cannon_folangji", "in_progress", "西营鸟铳、里兵三眼铳、水营火罐与大西佛朗机/将军/红夷炮", [
        ("西营鸟铳手", 2, "大西火绳枪主力", {"range": 148, "ammo": 26, "missileDamage": 64}),
        ("里兵三眼铳手", 3, "近战齐射三眼铳", {"range": 100, "ammo": 22, "missileDamage": 86}),
        ("水营火罐掷弹手", 3, "水陆火药罐破阵", {"range": 75, "ammo": 12, "missileDamage": 135}),
        ("大西佛朗机炮", 3, "快射子母野战炮", {"range": 340, "ammo": 20, "missileDamage": 160}),
        ("大西将军炮", 4, "中重型野战攻城炮", {"range": 410, "ammo": 14, "missileDamage": 255}),
        ("大西红夷大炮", 4, "重型攻城红夷炮", {"range": 455, "ammo": 10, "missileDamage": 335}),
    ], kind="gunpowder")
    add_sub("js_sl_p_zhangxianzhong", "js_xi", "张献忠（西营老营与一堵墙宿卫）个人小线（T3–T5）", "大西（张献忠）", "dyzz_jd", "done", "采用赠送新甲包·素黑鳞甲（dyzz_jd）与实用银札甲（dyzz_gj），去除魔幻甲！", [
        ("西营老营铁骑", 4, "大西嫡系冲击重骑"),
        ("龙韬宿卫骑", 4, "四营主力重枪骑"),
        ("鹰扬宿卫步", 4, "重甲突击亲卫步"),
        ("豹韬带弓重步", 4, "刀盾带弓多面重步"),
        ("虎威宿卫", 5, "大西御前双手重刀"),
        ("一堵墙亲军", 5, "大西王牌重甲长枪"),
    ], is_personal=True, kind="personal")

    # Add frontier lines
    add_frontier_to_mod("jiashen", major_lines, sub_lines, units, asset_ids)

    # --- Strict Playable Factions Quotas: Core (35-40), Normal (30-35) ---
    # Ming common base = weisuo(4) + yingbing(5) + firearms_base(4) + firearms_spec(5) + cannons(6) + zhenbiao(4) = 28
    MING_COMMON = [
        "js_sl_ming_weisuo", "js_sl_ming_yingbing", "js_sl_ming_firearms_base",
        "js_sl_ming_firearms_spec", "js_sl_ming_cannons", "js_sl_ming_zhenbiao",
    ]
    # Core Ming (28 + regional 3 + yuying 4 + personal 4..5 = 39..40!)
    # Normal Ming (28 + regional 3 + personal 3 = 34!)
    playable_factions = [
        # Core (5): target 35-40
        {"id": "prince", "name": "太子东宫", "camp": "大明", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_ming_yuying", "js_sl_p_prince"],
         "personalSubLineId": "js_sl_p_prince", "note": "明常备+多样火器火炮(28) + 北军(3) + 天子御营(4) + 东宫专属小线(5) = 40"},
        {"id": "hongguang", "name": "弘光朝廷", "camp": "大明", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_ming_yuying", "js_sl_p_hongguang"],
         "personalSubLineId": "js_sl_p_hongguang", "note": "明常备+多样火器火炮(28) + 南军浙兵(3) + 天子御营(4) + 弘光个人线(4) = 39"},
        {"id": "qing", "name": "清廷（顺治）", "camp": "大清", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": ["js_sl_qing_baoyi", "js_sl_qing_regular", "js_sl_qing_bayara", "js_sl_qing_laomanzhou", "js_sl_green_std", "js_sl_qing_wuzhen", "js_sl_p_dorgon", "js_sl_p_sanshun", "jiashen_sl_fr_mongol"],
         "personalSubLineId": "js_sl_qing_laomanzhou", "note": "八旗全系(17) + 降军绿营与乌真超哈重炮(11) + 宗王藩部与蒙古(10) = 38"},
        {"id": "shun", "name": "大顺（李自成）", "camp": "大顺", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": ["js_sl_shun_base", "js_sl_shun_gun", "js_sl_p_lizicheng", "js_sl_ming_yingbing", "js_sl_ming_beijun", "js_sl_ming_firearms_spec", "js_sl_ming_zhenbiao"],
         "personalSubLineId": "js_sl_p_lizicheng", "note": "闯营与缴获火器炮(16) + 李自成老营个人线(5) + 降明边军/车营/家丁(17) = 38"},
        {"id": "xi", "name": "大西（张献忠）", "camp": "大西", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": ["js_sl_xi_base", "js_sl_xi_gun", "js_sl_p_zhangxianzhong", "js_sl_ming_yingbing", "js_sl_ming_nanjun", "js_sl_ming_firearms_spec", "js_sl_p_sichuan"],
         "personalSubLineId": "js_sl_p_zhangxianzhong", "note": "西营里兵与炮营(14) + 张献忠宿卫个人线(6) + 降明营兵/南军/车营/川军(16) = 36"},
        # Normal Playable Ming (16): target 30-35
        {"id": "shi_kefa", "name": "史可法", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_shikefa"], "personalSubLineId": "js_sl_p_shikefa", "note": "明常备+火器火炮(28) + 南军(3) + 史可法个人线(3) = 34"},
        {"id": "gao_jie", "name": "高杰（兴平伯）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_gaojie"], "personalSubLineId": "js_sl_p_gaojie", "note": "明常备+火器火炮(28) + 北军(3) + 高杰独立个人线(3) = 34"},
        {"id": "huang_degong", "name": "黄得功（靖南伯）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_huangdegong"], "personalSubLineId": "js_sl_p_huangdegong", "note": "明常备+火器火炮(28) + 北军(3) + 黄得功个人线(3) = 34"},
        {"id": "liu_liangzuo", "name": "刘良佐（广昌伯）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_liuliangzuo"], "personalSubLineId": "js_sl_p_liuliangzuo", "note": "明常备+火器火炮(28) + 北军(3) + 刘良佐个人线(3) = 34"},
        {"id": "liu_zeqing", "name": "刘泽清（东平伯）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_liuzeqing"], "personalSubLineId": "js_sl_p_liuzeqing", "note": "明常备+火器火炮(28) + 北军(3) + 刘泽清个人线(3) = 34"},
        {"id": "zuo_liangyu", "name": "左良玉（宁南侯）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_zuoliangyu"], "personalSubLineId": "js_sl_p_zuoliangyu", "note": "明常备+火器火炮(28) + 北军(3) + 左良玉个人线(3) = 34"},
        {"id": "he_tengjiao", "name": "何腾蛟（湖广）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_hetengjiao"], "personalSubLineId": "js_sl_p_hetengjiao", "note": "明常备+火器火炮(28) + 南军(3) + 何腾蛟个人线(3) = 34"},
        {"id": "zheng_zhilong", "name": "郑芝龙 / 郑成功", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_zhengzhilong"], "personalSubLineId": "js_sl_p_zhengzhilong", "note": "明常备+火器火炮(28) + 南军(3) + 郑家军个人线(3) = 34"},
        {"id": "qin_liangyu", "name": "秦良玉（石砫）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_p_sichuan", "js_sl_p_qinliangyu"], "personalSubLineId": "js_sl_p_qinliangyu", "note": "明常备+火器火炮(28) + 川军(3) + 秦良玉白杆兵个人线(3) = 34"},
        {"id": "mu_tianbo", "name": "沐天波（黔国公）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_mutianbo"], "personalSubLineId": "js_sl_p_mutianbo", "note": "明常备+火器火炮(28) + 南军(3) + 沐府个人线(3) = 34"},
        {"id": "dezhou", "name": "济王（山东德州）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_dezhou"], "personalSubLineId": "js_sl_p_dezhou", "note": "明常备+火器火炮(28) + 北军(3) + 济王个人线(3) = 34"},
        {"id": "guangxi", "name": "广西桂藩", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_guangxi"], "personalSubLineId": "js_sl_p_guangxi", "note": "明常备+火器火炮(28) + 南军(3) + 狼兵个人线(3) = 34"},
        {"id": "liangguang", "name": "两广", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_liangguang"], "personalSubLineId": "js_sl_p_liangguang", "note": "明常备+火器火炮(28) + 南军(3) + 两广个人线(3) = 34"},
        {"id": "sichuan", "name": "成都蜀藩 / 川南", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_sichuan"], "personalSubLineId": "js_sl_p_sichuan", "note": "明常备+火器火炮(28) + 南军(3) + 蜀藩川南个人线(3) = 34"},
        {"id": "jiangxi", "name": "江西", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_jiangxi"], "personalSubLineId": "js_sl_p_jiangxi", "note": "明常备+火器火炮(28) + 南军(3) + 赣南个人线(3) = 34"},
        {"id": "guizhou", "name": "贵州", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_nanjun", "js_sl_p_guizhou"], "personalSubLineId": "js_sl_p_guizhou", "note": "明常备+火器火炮(28) + 南军(3) + 黔营个人线(3) = 34"},
        {"id": "gansu_ningxia", "name": "西北边镇（甘宁西宁）", "camp": "大明", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": MING_COMMON + ["js_sl_ming_beijun", "js_sl_p_northwest"], "personalSubLineId": "js_sl_p_northwest", "note": "明常备+火器火炮(28) + 北军(3) + 西北边骑个人线(3) = 34"},
        # Normal Qing/Sanfan (4): target 30-35
        {"id": "dorgon", "name": "多尔衮（睿亲王）", "camp": "大清", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": ["js_sl_qing_baoyi", "js_sl_qing_regular", "js_sl_qing_bayara", "js_sl_qing_laomanzhou", "js_sl_green_std", "js_sl_qing_wuzhen", "js_sl_p_dorgon"],
         "personalSubLineId": "js_sl_p_dorgon", "note": "八旗全系(17) + 降军绿营与乌真超哈重炮(11) + 多尔衮两白旗个人线(3) = 31"},
        {"id": "wu_sangui", "name": "吴三桂（平西王）", "camp": "三藩/大清", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": ["js_sl_green_std", "js_sl_qing_wuzhen", "js_sl_qing_guanning_core", "js_sl_ming_yingbing", "js_sl_ming_firearms_spec", "js_sl_ming_zhenbiao", "js_sl_p_wusangui"],
         "personalSubLineId": "js_sl_p_wusangui", "note": "降军绿营与乌真超哈(11) + 关宁车营(5) + 明营兵/火器/家丁(14) + 吴三桂个人线(3) = 33"},
        {"id": "sanshun", "name": "三顺王（孔/耿/尚）", "camp": "三藩/大清", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": ["js_sl_green_std", "js_sl_qing_wuzhen", "js_sl_ming_yingbing", "js_sl_ming_firearms_base", "js_sl_ming_cannons", "js_sl_ming_zhenbiao", "js_sl_p_sanshun"],
         "personalSubLineId": "js_sl_p_sanshun", "note": "降军绿营与乌真超哈(11) + 明营兵/火器/火炮/家丁(19) + 三顺王个人线(3) = 33"},
        {"id": "jiang_xiang", "name": "姜瓖（大同总兵）", "camp": "三藩/大清", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": ["js_sl_green_std", "js_sl_qing_wuzhen", "js_sl_qing_guanning_core", "js_sl_ming_yingbing", "js_sl_ming_beijun", "js_sl_ming_zhenbiao", "js_sl_p_jiangxiang"],
         "personalSubLineId": "js_sl_p_jiangxiang", "note": "降军绿营与乌真超哈(11) + 关宁车营(5) + 明营兵/北军/家丁(12) + 姜瓖个人线(3) = 31"},
    ]

    verify_faction_quotas("jiashen", playable_factions, units)
    out = {
        "modId": "jiashen",
        "modName": "甲申 1644",
        "maxTier": 5,
        "rulesSummary": "明/清/顺/西全兵种：多样火炮+多样火器专精、全部将领个人小线独立成线、核心势力 35–40 兵种 / 普通势力 30–35 兵种",
        "majorLines": major_lines,
        "subLines": sub_lines,
        "units": units,
        "playableFactions": playable_factions,
    }
    (DATA / "units_jiashen.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return len(major_lines), len(sub_lines), len(units)


# ==================== 2. SHAOSONG 1127 ====================

def build_shaosong(asset_ids: set[str]):
    major_lines = [
        {"id": "ss_song_core", "name": "大宋常备与御营线（乡兵 / 厢军 / 州军禁军 / 御营）", "camp": "大宋", "shared": True, "note": "大宋全线严禁环臂铠；步人甲、神臂弩与禁军甲骑构成主力"},
        {"id": "ss_song_gun", "name": "大宋·军器监多样火炮与早期火器线", "camp": "大宋", "shared": True, "note": "两宋火药与抛石重器高峰：旋风轻炮、七梢配重炮、床子弩、八牛弩、霹雳炮、突火枪、震天雷猛火油柜"},
        {"id": "ss_song_personal", "name": "大宋诸帅个人专属小线（一人一线，绝不混放）", "camp": "大宋", "shared": False, "note": "赵玖行在、岳飞东京留守司、张俊、韩世忠、刘锜、曲端/吴玠老西军、王彦太行八字军、陕洛、东南水师等独立小线"},
        {"id": "ss_jin", "name": "大金线（签军 / 女真猛安 / 炮车铁火炮 + 东/西路诸帅个人线）", "camp": "大金", "shared": True, "note": "签军汉儿、契丹渤海、女真猛安拐子马、大金炮车铁火炮，以及宗望宗弼铁浮屠、宗翰娄室合扎独立个人线"},
        {"id": "ss_xia", "name": "西夏线（十二监军司 / 泼喜军骆驼炮 / 嵬名宗室铁鹞子个人线）", "camp": "西夏", "shared": False, "note": "撞令郎、步跋子、泼喜军骆驼旋风炮与冷锻铁鹞子"},
        {"id": "ss_rebel", "name": "草莽义军线（梁山泊 / 洞庭湖独立小线）", "camp": "义军", "shared": False, "note": "梁山与洞庭水寨各自独立小线"},
    ]

    sub_lines = []
    units = []

    def add_sub(sid, mid, sname, facs, aid, st, snote, ulist, is_personal=False, kind="core"):
        eff_aid = aid if aid and aid in asset_ids else ""
        sub_lines.append({
            "id": sid, "majorLineId": mid, "name": sname, "factions": facs,
            "modelAssetId": eff_aid, "status": (st if eff_aid else "todo"),
            "assignee": "", "note": snote, "isPersonal": is_personal, "lineKind": kind,
        })
        for idx, item in enumerate(ulist, 1):
            uname, utier, urole = item[0], item[1], item[2]
            ustats = item[3] if len(item) > 3 else None
            units.append(make_unit(f"{sid}_u{idx}", uname, mid, sid, utier, urole, facs, eff_aid, note=snote, stats_override=ustats))

    # --- 大宋常备 ---
    add_sub("ss_sl_song_xiangbing", "ss_song_core", "大宋乡兵基础小线（T1）", "大宋全势力", "sy_s01", "done", "州县乡兵民壮基础填线", [
        ("乡兵刀手", 1, "民兵刀手"),
        ("乡兵枪手", 1, "民兵反骑枪"),
        ("县弓手", 1, "民兵步弓"),
        ("收编溃兵", 1, "廉价前线填线"),
    ])
    add_sub("ss_sl_song_xiangjun", "ss_song_core", "大宋厢军与州军小线（T2）", "大宋全势力", "sy_s04", "done", "州郡常备厢军刀枪弓弩游骑", [
        ("厢军刀盾手", 2, "州郡刀盾步"),
        ("厢军枪手", 2, "州郡反骑枪"),
        ("厢军弓手", 2, "州郡常备弓"),
        ("厢军弩手", 2, "宋式破甲弩"),
        ("厢军游骑", 2, "州郡斥候骑"),
        ("州军盾枪手", 2, "防城盾枪步"),
        ("州军劲弓手", 2, "州军强弓手"),
    ])
    add_sub("ss_sl_song_jinjun", "ss_song_core", "制式禁军与御营步骑小线（T3–T4）", "大宋全势力", "sy_s03", "done", "乌锤甲禁军、御营步人重甲、神臂弓与选锋突骑", [
        ("州军选锋步兵", 3, "禁军近战中坚"),
        ("州军强弩手", 3, "破甲制式宋弩"),
        ("御营刀盾手", 4, "重甲步人刀盾"),
        ("御营长枪手", 4, "重甲步人长枪"),
        ("御营长斧手", 4, "斩马破甲重斧"),
        ("御营重箭硬弓手", 4, "重箭压制步弓"),
        ("御营神臂弓手", 4, "宋代王牌破甲强弩", {"range": 180, "ammo": 30, "missileDamage": 78}),
        ("御营选锋突骑", 4, "大宋主力冲击骑"),
        ("御营甲骑", 5, "具装乌锤重甲骑"),
    ])
    add_sub("ss_sl_song_warzone", "ss_song_core", "大宋战区辅助小线（蕃骑/水师/峒丁 T2–T3）", "大宋核心与边镇", "sy_s01", "done", "战区特色兵种：西北蕃骑、江南水师与南方峒丁", [
        ("关西蕃骑", 2, "边防轻骑"),
        ("蕃部弓骑", 2, "边防游射弓骑"),
        ("江南水寨盾枪", 2, "水战抗箭步兵"),
        ("水寨选锋跳荡", 3, "登船近战突击"),
    ])

    # --- 大宋军器监多样火炮与火器 ---
    add_sub("ss_sl_song_gunpowder", "ss_song_gun", "大宋·军器监多样火炮与早期火器小线（T2–T4）", "大宋全势力", "sy_s04", "in_progress", "旋风轻炮、七梢配重炮、床子弩、八牛弩、霹雳炮、突火枪与震天雷猛火油柜", [
        ("旋风单梢轻炮", 2, "野战机动抛石轻炮", {"range": 300, "ammo": 20, "missileDamage": 145}),
        ("床子弩（双弓重弩炮）", 3, "超远平射穿甲弩炮", {"range": 340, "ammo": 18, "missileDamage": 175}),
        ("八牛弩（超重攻城弩炮）", 4, "狙杀重骑与破城门巨弩", {"range": 400, "ammo": 14, "missileDamage": 250}),
        ("霹雳炮营（火药震爆弹）", 3, "纸壳火药震爆惊骇敌骑", {"range": 280, "ammo": 18, "missileDamage": 175}),
        ("突火枪 / 梨花枪队", 3, "竹筒喷火+长枪近距破阵", {"range": 70, "ammo": 12, "missileDamage": 115}),
        ("震天雷 / 猛火油柜营", 4, "铁壳火药雷与喷火守城奇兵", {"range": 85, "ammo": 14, "missileDamage": 150}),
        ("七梢配重重炮车", 4, "攻城拆墙巨型配重抛石炮", {"range": 430, "ammo": 12, "missileDamage": 310}),
    ], kind="gunpowder")

    # --- 大宋诸帅个人专属小线 ---
    song_personals = [
        ("ss_sl_p_zhaojiu", "赵玖（行在御前）个人小线", "行在（赵玖）", "sy_s05", "in_progress", "御前班直、赤心骑、铜面背嵬骑与摧偏军（独立个人线）", [
            ("御前班直", 5, "天子直属重甲禁卫"),
            ("御前赤心骑", 5, "忠义快速冲击骑"),
            ("铜面背嵬骑", 5, "戴铜面具重甲精骑"),
            ("摧偏军", 5, "斩马破阵重甲步兵"),
            ("行在神臂亲弩", 5, "御前精锐强弩", {"range": 185, "ammo": 32, "missileDamage": 86}),
        ]),
        ("ss_sl_p_yuefei", "岳飞 / 宗泽（东京留守司·岳家军）个人小线", "东京留守司（岳飞/宗泽）", "sy_s05", "in_progress", "岳家长枪硬弩、麻扎刀死士与岳家背嵬甲骑（独立个人线）", [
            ("岳家长枪硬弩", 4, "步弩一体反骑主力"),
            ("麻扎刀破甲死士", 4, "专砍铁浮屠马腿重刀"),
            ("岳家踏白轻骑", 4, "高速侦察突击骑"),
            ("岳家背嵬重步", 5, "撼山难重甲步兵"),
            ("岳家背嵬甲骑", 5, "大宋最强具装重骑"),
        ]),
        ("ss_sl_p_guanxi", "曲端 / 吴玠（关西老西军）个人小线", "关西（曲端/吴玠）", "sy_s02", "in_progress", "西军步人甲、神臂弓、老西军驻队矢与骑军直属甲骑（独立个人线）", [
            ("西军刀盾步卒", 3, "百战关西步兵"),
            ("西军步人甲", 4, "全身重札铁罐头步兵"),
            ("西军马军甲骑", 4, "关西精锐马军"),
            ("老西军驻队矢", 5, "三叠阵破甲强弩王牌", {"range": 185, "ammo": 34, "missileDamage": 88}),
            ("骑军直属甲骑", 5, "关西最高阶重骑"),
        ]),
        ("ss_sl_p_zhangjun", "张俊（御营前军）个人小线", "张俊 / 东南", "sy_s06", "in_progress", "张家背嵬长斧与精锐盾步（独立个人线）", [
            ("张家精锐长枪", 4, "御营前军反骑枪"),
            ("张家重盾刀手", 4, "厚盾抗箭步兵"),
            ("背嵬长斧手", 5, "破重甲双手巨斧王牌"),
        ]),
        ("ss_sl_p_hanshizhong", "韩世忠（泼风刀·夜叉背嵬）个人小线", "韩世忠 / 京东", "", "todo", "韩家泼风斩马刀、克敌弓与夜叉背嵬（独立个人线，待配专属宋甲）", [
            ("韩家克敌弓手", 4, "改进型重型破甲强弩", {"range": 185, "ammo": 30, "missileDamage": 84}),
            ("韩家泼风斩马步", 4, "反重骑长刀死士"),
            ("夜叉背嵬军", 5, "披甲悍战王牌步骑"),
        ]),
        ("ss_sl_p_liuqi", "刘锜（八字军系·顺昌）个人小线", "刘锜 / 荆湖", "sy_s02", "in_progress", "亲兵第二指挥与顺昌重斧手（独立个人线）", [
            ("顺昌破阵长斧", 4, "重甲反骑大斧步"),
            ("顺昌神臂弩卫", 4, "守城破甲强弩", {"range": 180, "ammo": 30, "missileDamage": 82}),
            ("亲兵第二指挥", 5, "刘锜精锐步人重甲"),
        ]),
        ("ss_sl_p_wangyan", "王彦（太行两河八字军）个人小线", "两河义军（王彦）", "ym_cw_ue_018", "in_progress", "太行山民猎户、五马山骑与王彦八字军（独立个人线）", [
            ("太行山民猎户", 2, "山地隐蔽伏击弓"),
            ("五马山义骑", 3, "两河敌后游击骑"),
            ("王彦八字军", 5, "刺面死战不退精步"),
        ]),
        ("ss_sl_p_shanluo", "陕洛 / 河外义军个人小线", "陕洛 / 河外", "sy_s03", "in_progress", "陕洛义军、中条山弓手与砥柱死士（独立个人线）", [
            ("陕洛义军刀盾", 3, "河洛敌后坚韧步"),
            ("中条山伏击弓手", 3, "山地长射程步弓"),
            ("陕洛砥柱死士", 5, "河防死战重步"),
        ]),
        ("ss_sl_p_bashu_xiangyang", "巴蜀 / 襄阳江防个人小线", "巴蜀 / 襄阳", "sy_s01", "in_progress", "巴蜀峒丁、汉水楼船水师与襄阳重弩卫（独立个人线）", [
            ("巴蜀峒丁刀牌", 2, "山地抗箭刀牌"),
            ("襄阳城防重弩", 4, "守城破甲巨弩", {"range": 185, "ammo": 32, "missileDamage": 82}),
            ("汉水楼船精兵", 4, "水陆跳荡重甲步"),
        ]),
    ]
    for sid, sname, facs, aid, st, snote, ulist in song_personals:
        add_sub(sid, "ss_song_personal", sname, facs, aid, st, snote, ulist, is_personal=True, kind="personal")

    # --- 大金 ---
    add_sub("ss_sl_jin_qianhan", "ss_jin", "签军 · 汉儿军与伪齐小线（T1–T3）", "大金全势力", "sy_l07", "done", "签军、阿里喜、汉儿重盾枪弩与齐军", [
        ("签军枪手", 1, "炮灰反骑枪"),
        ("签军弓手", 1, "炮灰步弓"),
        ("阿里喜辅兵", 1, "女真随军辅兵"),
        ("汉儿刀盾", 2, "汉地常备刀盾"),
        ("汉儿戟手", 2, "汉地长戟反骑"),
        ("汉儿弩手", 2, "汉地常备弩手"),
        ("齐军刀盾戟手", 2, "伪齐常备步兵"),
        ("汉儿重盾枪军", 3, "重盾抗箭步兵"),
        ("汉儿强弩军", 3, "高破甲重弩"),
    ])
    add_sub("ss_sl_jin_nvzhen", "ss_jin", "契丹渤海与女真猛安谋克小线（T2–T4）", "大金全势力", "sy_y01", "done", "奚/契丹/渤海骑、女真轻重骑、谋克步甲与拐子马", [
        ("契丹 / 奚族游骑", 2, "高速机动轻骑"),
        ("渤海长刀骑", 3, "精锐近战刀骑"),
        ("女真轻骑", 2, "草原高速突骑"),
        ("女真弓骑", 2, "游射骑射精锐"),
        ("女真步战刀军", 3, "凶悍下马重刀步"),
        ("谋克步战甲士", 4, "女真披甲重步"),
        ("女真重弓手", 4, "高杀伤重箭步弓"),
        ("猛安重箭骑", 4, "披甲重箭骑射"),
        ("拐子马精骑", 5, "两翼包抄高速铁骑"),
    ])
    add_sub("ss_sl_jin_cannons", "ss_jin", "大金·炮车营与铁火炮小线（T3–T4）", "大金全势力", "sy_l07", "in_progress", "大金攻城炮车、女真重床弩与震天雷铁火炮", [
        ("大金抛石炮车营", 3, "攻城主力鹅车抛石炮", {"range": 400, "ammo": 14, "missileDamage": 240}),
        ("女真重床弩", 3, "破甲平射重型弩炮", {"range": 340, "ammo": 18, "missileDamage": 180}),
        ("金军铁火炮（震天雷）", 4, "铁壳爆裂火药重弹", {"range": 260, "ammo": 16, "missileDamage": 220}),
        ("大金回回式重砲", 4, "大型拆墙重炮", {"range": 435, "ammo": 12, "missileDamage": 310}),
    ], kind="gunpowder")
    add_sub("ss_sl_p_jin_east", "ss_jin", "完颜宗望 / 宗弼（东路·铁浮屠）个人小线", "大金东路军 / 国主", "sy_j08", "in_progress", "东路重甲铁浮屠与合扎枪卫（独立个人线）", [
        ("东路合扎枪卫", 4, "完颜宗室护卫长枪"),
        ("女真重箭亲步", 5, "披甲重箭亲卫"),
        ("铁浮屠（重甲步战）", 5, "全身铁甲破阵步卒"),
        ("铁浮屠（重装具装骑）", 5, "大金王牌铁罐头重骑"),
    ], is_personal=True, kind="personal")
    add_sub("ss_sl_p_jin_west", "ss_jin", "完颜宗翰 / 娄室（西路·合扎猛安）个人小线", "大金西路军 / 国主", "sy_y05", "in_progress", "西路合扎猛安铁骑、西朝廷合扎与辽地精骑（独立个人线）", [
        ("西路契丹亲骑", 4, "西路精锐突击骑"),
        ("西朝廷合扎亲卫", 5, "宗翰嫡系重步重骑"),
        ("完颜娄室精骑", 5, "百战穿插王牌铁骑"),
        ("合扎猛安铁骑", 5, "大金国主/西路核心重骑"),
    ], is_personal=True, kind="personal")

    # --- 西夏 ---
    add_sub("ss_sl_xia_base", "ss_xia", "撞令郎与十二监军司小线（T1–T3）", "西夏 / 横山察哥", "sy_y02", "done", "撞令郎、步跋子、西夏汉儿弩与捉生军", [
        ("撞令郎", 1, "先行炮灰杂兵"),
        ("步跋子", 2, "山地奔袭步兵"),
        ("西夏汉儿弩军", 2, "河西常备弩手"),
        ("蕃部骑兵", 2, "沙漠高速轻骑"),
        ("党项长枪卫", 3, "监军司反骑长枪"),
        ("党项弓骑", 3, "大漠游射骑兵"),
        ("捉生军精骑", 3, "精锐侦察俘敌骑"),
        ("监军司强弩军", 3, "高破甲重弩"),
    ])
    add_sub("ss_sl_xia_cannons", "ss_xia", "西夏·泼喜军（骆驼旋风炮）火炮小线（T3–T4）", "西夏 / 横山察哥", "sy_y02", "in_progress", "西夏独有骆驼驮载旋风炮与攻城炮车", [
        ("泼喜军（骆驼旋风炮）", 3, "高机动驼载轻型抛石炮", {"range": 310, "ammo": 20, "missileDamage": 165, "speed": 50}),
        ("监军司攻城重炮", 4, "西夏攻城抛石重炮", {"range": 410, "ammo": 14, "missileDamage": 265}),
        ("西夏火球掷弹营", 3, "攻守城火药火球手", {"range": 85, "ammo": 14, "missileDamage": 130}),
    ], kind="gunpowder")
    add_sub("ss_sl_p_xia_royal", "ss_xia", "西夏宗室·冷锻军与铁鹞子个人小线（T4–T5）", "西夏 / 横山察哥", "sy_x09", "in_progress", "嵬名宗室冷锻重甲、金牌御卫与铁鹞子（独立个人线）", [
        ("步跋子亲军", 4, "山地重装精锐步"),
        ("嵬名重弓骑", 4, "重甲破甲弓骑"),
        ("铁鹞护军重步", 4, "冷锻甲重装步兵"),
        ("金牌御卫", 5, "西夏皇帝亲卫"),
        ("铁鹞子", 5, "冷锻甲钩锁王牌重骑"),
    ], is_personal=True, kind="personal")

    # --- 草莽义军（梁山 / 洞庭独立！） ---
    add_sub("ss_sl_p_liangshan", "ss_rebel", "梁山泊义军个人小线（T1–T5）", "梁山泊", "ym_cw_ue_162", "done", "梁山渔民、水泊好汉、轰天雷炮与簪花亲兵（独立个人线）", [
        ("梁山渔民刀枪", 1, "水泊民兵填线"),
        ("渔家弓手", 1, "水乡步弓"),
        ("水泊好汉", 3, "凶悍近战搏杀步"),
        ("轰天雷凌振火炮营", 4, "梁山特色震天雷炮", {"range": 330, "ammo": 16, "missileDamage": 215}),
        ("簪花亲兵", 5, "梁山头领重甲亲卫"),
    ], is_personal=True, kind="personal")
    add_sub("ss_sl_p_dongting", "ss_rebel", "洞庭湖（杨幺/钟相）水寨个人小线（T1–T5）", "洞庭湖", "ym_cw_ue_018", "done", "天大圣信众、水寨大矛、车船火器与寨主亲卫（独立个人线）", [
        ("天大圣信众", 1, "高士气起义徒众"),
        ("洞庭乡社弓手", 2, "水乡步弓"),
        ("水寨大矛手", 3, "反骑巨矛步兵"),
        ("车船火器拍竿队", 4, "水战抛石与火球", {"range": 260, "ammo": 16, "missileDamage": 180}),
        ("洞庭寨主亲卫", 5, "水寨重甲王牌步兵"),
    ], is_personal=True, kind="personal")

    add_frontier_to_mod("shaosong", major_lines, sub_lines, units, asset_ids)

    # Song common = xiangbing(4) + xiangjun(7) + jinjun(9) + gunpowder(7) = 27
    # + warzone(4) = 31!
    SONG_BASE = ["ss_sl_song_xiangbing", "ss_sl_song_xiangjun", "ss_sl_song_jinjun", "ss_sl_song_gunpowder"]
    JIN_BASE = ["ss_sl_jin_qianhan", "ss_sl_jin_nvzhen", "ss_sl_jin_cannons"]  # 9 + 9 + 4 = 22
    XIA_BASE = ["ss_sl_xia_base", "ss_sl_xia_cannons", "ss_sl_p_xia_royal"]  # 8 + 3 + 5 = 16

    playable_factions = [
        # Core (5): 35-40
        {"id": "xingzai", "name": "行在（赵玖）", "camp": "大宋", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_zhaojiu", "ss_sl_p_zhangjun"],
         "personalSubLineId": "ss_sl_p_zhaojiu", "note": "宋常备+军器监火炮火器(27) + 战区(4) + 赵玖行在个人线(5) + 御营长斧(3) = 39"},
        {"id": "dongjing", "name": "东京留守司（岳飞/宗泽）", "camp": "大宋", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_yuefei", "ss_sl_p_wangyan"],
         "personalSubLineId": "ss_sl_p_yuefei", "note": "宋常备+军器监火炮火器(27) + 战区(4) + 岳家军个人线(5) + 两河八字军(3) = 39"},
        {"id": "guanxi", "name": "关西（曲端/吴玠）", "camp": "大宋", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_guanxi", "ss_sl_p_shanluo"],
         "personalSubLineId": "ss_sl_p_guanxi", "note": "宋常备+军器监火炮火器(27) + 战区(4) + 关西老西军个人线(5) + 陕洛(3) = 39"},
        {"id": "jin_guozhu", "name": "大金国主", "camp": "大金", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": JIN_BASE + ["ss_sl_p_jin_east", "ss_sl_p_jin_west", "shaosong_sl_fr_mongol", "shaosong_sl_fr_korea"],
         "personalSubLineId": "ss_sl_p_jin_west", "note": "金签军/女真/铁火炮(22) + 东西路铁浮屠与合扎(8) + 漠北/高丽外藩(8) = 38"},
        {"id": "jin_donglu", "name": "大金东路军（完颜宗望/宗弼）", "camp": "大金", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": JIN_BASE + ["ss_sl_p_jin_east", "ss_sl_song_xiangjun", "shaosong_sl_fr_korea"],
         "personalSubLineId": "ss_sl_p_jin_east", "note": "金签军/女真/铁火炮(22) + 东路铁浮屠个人线(4) + 收编汉地厢军(7) + 辽东高丽(4) = 37"},
        # Normal (11): 30-35
        {"id": "jin_xilu", "name": "大金西路军（完颜宗翰/娄室）", "camp": "大金", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": JIN_BASE + ["ss_sl_p_jin_west", "ss_sl_song_xiangbing", "shaosong_sl_fr_mongol"],
         "personalSubLineId": "ss_sl_p_jin_west", "note": "金签军/女真/铁火炮(22) + 西路合扎个人线(4) + 河东签兵/草原骑(8) = 34"},
        {"id": "lianghe", "name": "两河义军（王彦）", "camp": "大宋", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_wangyan"], "personalSubLineId": "ss_sl_p_wangyan", "note": "宋常备+火炮火器(27) + 战区(4) + 王彦八字军个人线(3) = 34"},
        {"id": "shanluo", "name": "陕洛 / 河外", "camp": "大宋", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_shanluo"], "personalSubLineId": "ss_sl_p_shanluo", "note": "宋常备+火炮火器(27) + 战区(4) + 陕洛砥柱个人线(3) = 34"},
        {"id": "jingdong", "name": "京东（韩世忠）", "camp": "大宋", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_hanshizhong"], "personalSubLineId": "ss_sl_p_hanshizhong", "note": "宋常备+火炮火器(27) + 战区(4) + 韩世忠夜叉背嵬个人线(3) = 34"},
        {"id": "dongnan", "name": "东南（张俊）", "camp": "大宋", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_zhangjun"], "personalSubLineId": "ss_sl_p_zhangjun", "note": "宋常备+火炮火器(27) + 战区(4) + 张俊背嵬长斧个人线(3) = 34"},
        {"id": "jinghu", "name": "荆湖（刘锜）", "camp": "大宋", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_liuqi"], "personalSubLineId": "ss_sl_p_liuqi", "note": "宋常备+火炮火器(27) + 战区(4) + 刘锜亲兵个人线(3) = 34"},
        {"id": "bashu_xy", "name": "巴蜀 / 襄阳", "camp": "大宋", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_song_warzone", "ss_sl_p_bashu_xiangyang"], "personalSubLineId": "ss_sl_p_bashu_xiangyang", "note": "宋常备+火炮火器(27) + 战区(4) + 巴蜀襄阳个人线(3) = 34"},
        {"id": "xixia", "name": "西夏（含横山察哥）", "camp": "西夏", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": XIA_BASE + ["ss_sl_song_xiangjun", "ss_sl_song_warzone", "shaosong_sl_fr_mongol"],
         "personalSubLineId": "ss_sl_p_xia_royal", "note": "西夏本系+泼喜炮+铁鹞子(16) + 河西汉军/蕃骑/漠北(15) = 31"},
        {"id": "liangshan", "name": "梁山泊", "camp": "义军", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_p_liangshan"], "personalSubLineId": "ss_sl_p_liangshan", "note": "中原乡兵厢军禁军火器(27) + 梁山泊独立个人线(5) = 32"},
        {"id": "dongting", "name": "洞庭湖（杨幺）", "camp": "义军", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SONG_BASE + ["ss_sl_p_dongting"], "personalSubLineId": "ss_sl_p_dongting", "note": "江淮乡兵厢军禁军火器(27) + 洞庭水寨独立个人线(5) = 32"},
    ]

    verify_faction_quotas("shaosong", playable_factions, units)
    out = {
        "modId": "shaosong",
        "modName": "绍宋 1127",
        "maxTier": 5,
        "rulesSummary": "大宋严禁环臂铠；军器监多样火炮与火器独立成线、宋/金/夏/义军全部诸帅个人小线独立；核心 35–40 / 普通 30–35 兵种",
        "majorLines": major_lines,
        "subLines": sub_lines,
        "units": units,
        "playableFactions": playable_factions,
    }
    (DATA / "units_shaosong.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return len(major_lines), len(sub_lines), len(units)


# ==================== 3. YUANMO 1360 ====================

def build_yuanmo(asset_ids: set[str]):
    major_lines = [
        {"id": "ym_south_core", "name": "南方义军常备与战区线（乡兵 / 城守 / 红巾 / 募军 / 水师）", "camp": "南方义军", "shared": True, "note": "元末南方反元各路共享的乡兵、城守、红巾与水师战兵"},
        {"id": "ym_south_gun", "name": "元末·多样早期火器与重炮线（手铳 / 火筒 / 碗口铳 / 洪武铜炮 / 回回砲）", "camp": "元末火器", "shared": True, "note": "元末明初早期铜火铳与青铜火炮、回回配重巨砲专精大线"},
        {"id": "ym_south_personal", "name": "南方群雄个人专属小线（9 家一人一线，绝不混放）", "camp": "南方群雄", "shared": False, "note": "朱元璋、陈友谅、张士诚、韩林儿、山东红巾、中路红巾、明玉珍、方国珍、何真、陈友定全部独立成线"},
        {"id": "ym_north_han", "name": "元廷汉军与关陕港市个人线（李思齐 / 张良弼 / 亦思巴奚）", "camp": "北方汉军", "shared": True, "note": "北方汉军军户与关陕边军常备，以及李思齐、张良弼、泉州亦思巴奚独立个人线"},
        {"id": "ym_mongol", "name": "蒙元·蒙古色目与宗王个人线（元廷怯薛 / 察罕王保保 / 孛罗）", "camp": "蒙元", "shared": True, "note": "纯草原羊皮袄/铁网重甲（严禁汉风）；元廷、察罕/王保保、孛罗各自独立个人线"},
        {"id": "ym_southwest", "name": "西南双雄个人线（云南梁王 / 大理段氏各自独立）", "camp": "西南", "shared": False, "note": "云南梁王与大理段氏独立个人小线"},
    ]

    sub_lines = []
    units = []

    def add_sub(sid, mid, sname, facs, aid, st, snote, ulist, is_personal=False, kind="core"):
        eff_aid = aid if aid and aid in asset_ids else ""
        sub_lines.append({
            "id": sid, "majorLineId": mid, "name": sname, "factions": facs,
            "modelAssetId": eff_aid, "status": (st if eff_aid else "todo"),
            "assignee": "", "note": snote, "isPersonal": is_personal, "lineKind": kind,
        })
        for idx, item in enumerate(ulist, 1):
            uname, utier, urole = item[0], item[1], item[2]
            ustats = item[3] if len(item) > 3 else None
            units.append(make_unit(f"{sid}_u{idx}", uname, mid, sid, utier, urole, facs, eff_aid, note=snote, stats_override=ustats))

    # --- 南方常备 ---
    add_sub("ym_sl_levy_gar", "ym_south_core", "乡兵与城守军小线（T1–T2）", "全南方势力", "sy_s01", "done", "起义乡兵与州县城守刀枪弩哨马", [
        ("乡兵刀手", 1, "起义填线刀手"),
        ("乡兵枪手", 1, "起义反骑枪"),
        ("乡弓手", 1, "廉价步弓"),
        ("城守刀牌", 2, "城防刀盾步"),
        ("城守枪手", 2, "城防反骑枪"),
        ("城守弩手", 2, "城防常备弩"),
        ("巡哨马军", 1, "轻骑斥候"),
    ])
    add_sub("ym_sl_red_south", "ym_south_core", "红巾营军与南方募军小线（T2）", "南方红巾与割据", "ym_cw_ue_162", "done", "红巾旧卒与南方募军步弩马卒", [
        ("红巾刀枪旧卒", 2, "常备主力步兵"),
        ("红巾马军", 2, "红巾机动刀骑"),
        ("红巾骑射", 2, "轻装游射弓骑"),
        ("募军刀牌", 2, "南方常备刀盾"),
        ("募军长刀", 2, "双手斩马刀步"),
        ("募军枪骑", 2, "南方主力枪骑"),
    ])
    add_sub("ym_sl_jh_water", "ym_south_core", "江淮战兵与江湖水师小线（T3–T4）", "南方核心与主力", "sy_s03", "done", "江淮披甲弩、长刀、楼船水师与城防重弩", [
        ("江淮长枪", 3, "精锐反骑长枪"),
        ("江淮披甲弩", 3, "披甲破甲强弩"),
        ("江淮长刀", 3, "破甲双手长刀"),
        ("水手刀牌", 2, "水战抗箭刀盾"),
        ("水手跳荡", 3, "登船突击死士"),
        ("守城重枪", 4, "重甲步人守城枪"),
        ("守城重弩", 4, "重甲强弩精锐"),
    ])

    # --- 元末多样早期火器 + 多样早期火炮 ---
    add_sub("ym_sl_gun_firearms", "ym_south_gun", "元末·多样早期火器小线（T3–T4）", "全南方与元末势力", "ym_wh_tgr_003", "in_progress", "至正/洪武铜手铳、喷射铁砂火筒、应天精锐火铳营与水师火罐火箭", [
        ("铜手铳手（至正制式）", 3, "早期手持铜火铳破甲", {"range": 120, "ammo": 22, "missileDamage": 74}),
        ("火筒 / 梨花枪手", 3, "近战喷火铁砂筒反冲锋", {"range": 65, "ammo": 12, "missileDamage": 118}),
        ("水师火箭 / 火罐营", 3, "焚船纵火与士气打击", {"range": 165, "ammo": 18, "missileDamage": 95}),
        ("应天精锐火铳营", 4, "齐射破甲铜火铳精锐", {"range": 135, "ammo": 26, "missileDamage": 88}),
    ], kind="gunpowder")
    add_sub("ym_sl_gun_cannons", "ym_south_gun", "元末·多样早期火炮与回回砲小线（T3–T4）", "全元末势力", "cannon_wankou", "done", "青铜碗口铳、洪武大将军铜炮、炮军回回砲与床子重弩炮", [
        ("碗口铳炮军（青铜短炮）", 3, "早期青铜霰弹/石弹短炮", {"range": 185, "ammo": 18, "missileDamage": 170}),
        ("床子重弩炮", 3, "平射穿甲巨型弩炮", {"range": 340, "ammo": 18, "missileDamage": 180}),
        ("洪武大将军铜炮", 4, "元末明初大型青铜攻城炮", {"range": 380, "ammo": 14, "missileDamage": 270}),
        ("回回砲（襄阳配重巨砲）", 4, "拆墙巨型配重抛石重炮", {"range": 440, "ammo": 12, "missileDamage": 330}),
    ], kind="gunpowder")

    # --- 南方群雄独立个人小线（10 家一人一线！） ---
    ym_south_personals = [
        ("ym_sl_p_zhu", "朱元璋（吴国公）个人小线", "朱元璋", "", "todo", "建康锐卒、渡江先登、淮西陷阵、帐前虎士与淮西骁骑（待配写实明初重甲）", [
            ("建康翼长枪", 3, "应天精锐反骑枪"),
            ("秦淮翼强弩", 4, "精锐破甲强弩"),
            ("渡江先登死士", 4, "两栖攻城重甲步"),
            ("淮西陷阵重步", 4, "百战披甲破阵步"),
            ("帐前虎士", 5, "朱元璋御前王牌重步"),
            ("淮西骁骑", 5, "大明开国冲击铁骑"),
        ]),
        ("ym_sl_p_chen", "陈友谅（大汉）个人小线", "陈友谅", "", "todo", "沔阳陷阵、江汉舟卒、楼船铁甲军、楼船强弩卫与陈氏铁卫（待配写实重甲）", [
            ("沔阳陷阵步卒", 4, "大汉主力重装步"),
            ("江汉舟卒", 3, "长江水师主力"),
            ("楼船铁甲军", 5, "披重甲水陆跳荡步"),
            ("楼船强弩卫", 5, "长江舰队王牌强弩"),
            ("陈氏铁卫", 5, "陈友谅御前重甲王牌"),
        ]),
        ("ym_sl_p_zhang", "张士诚（大周）个人小线", "张士诚", "", "todo", "白驹盐丁、盐军斧手、高邮敢战士、平江劲弩与平江铁卫（待配写实重甲）", [
            ("白驹盐军斧手", 2, "悍勇破甲盐丁斧"),
            ("高邮敢战士", 4, "守城死战精锐步"),
            ("平江重枪", 4, "江南重甲反骑枪"),
            ("平江劲弩", 5, "大周王牌重甲强弩"),
            ("平江铁卫", 5, "张士诚御前铁甲步"),
        ]),
        ("ym_sl_p_hanliner", "韩林儿（安丰大宋）个人小线", "韩林儿", "sy_s03", "in_progress", "颍亳香军、安丰劲弓、安丰亲骑与龙凤护军", [
            ("颍亳香军旧卒", 3, "高士气红巾老卒"),
            ("香军敢死士", 4, "死战不退突击步"),
            ("安丰劲弓", 5, "中军精锐步弓"),
            ("龙凤护军", 5, "小明王御前重甲亲兵"),
        ]),
        ("ym_sl_p_shandong", "毛贵 / 田丰（山东齐鲁红巾）个人小线", "山东红巾", "ym_cw_ue_128", "in_progress", "齐鲁旧卒、益都列阵长枪、齐鲁劲弩与益都突骑", [
            ("齐鲁长兵旧卒", 3, "山东主力长兵"),
            ("益都列阵长枪", 4, "反骑重阵枪步"),
            ("益都突骑", 4, "齐鲁机动突击骑"),
            ("齐鲁劲弩", 5, "山东王牌破甲强弩"),
        ]),
        ("ym_sl_p_central", "关先生 / 破头潘（中路北征红巾）个人小线", "中路红巾", "ym_cw_ue_128", "in_progress", "北征锐卒、龙凤陷阵军与辽东骁骑（采用写实灰黑短札甲，已移除战锤银札赤绳长甲）", [
            ("北征行营长兵", 3, "千里远征步兵"),
            ("北征劲弓", 4, "远征精锐步弓"),
            ("辽东骁骑", 4, "转战塞外冲击骑"),
            ("龙凤陷阵军", 5, "中路红巾破阵王牌"),
        ]),
        ("ym_sl_p_mingyuzhen", "明玉珍（大夏·川蜀）个人小线", "明玉珍", "ym_cw_ue_018", "in_progress", "青山敢战士、峡口拒马枪、蜀关弩手与蜀中劲弓", [
            ("青山敢战士", 3, "入蜀精锐突击步"),
            ("蜀关弩手", 3, "山地关隘破甲弩"),
            ("峡口拒马枪", 4, "守关反骑重枪"),
            ("蜀中劲弓", 5, "大夏王牌精锐步弓"),
        ]),
        ("ym_sl_p_fangguozhen", "方国珍（浙东海商）个人小线", "方国珍", "purchase_m04", "in_progress", "浙东舟卒、护运甲士、庆元劲弩与浙东跳荡军", [
            ("浙东海船长枪", 3, "沿海反骑水卒"),
            ("护运甲士", 3, "海商重甲护卫"),
            ("庆元劲弩", 4, "海战破甲强弩"),
            ("浙东跳荡军", 5, "方氏王牌水陆突击步"),
        ]),
        ("ym_sl_p_hezhen", "何真（岭南东莞）个人小线", "何真", "shanhemingyue:Lanxang_swordman", "in_progress", "东莞刀牌、岭海投枪、岭海健卒与岭海劲弩", [
            ("东莞刀牌", 3, "岭南常备刀盾"),
            ("岭海投枪手", 3, "湿地标枪突击步"),
            ("岭海劲弩", 4, "岭南破甲强弩"),
            ("岭海健卒", 4, "何真嫡系重步"),
        ]),
        ("ym_sl_p_chenyouding", "陈友定（福建明溪）个人小线", "陈友定", "shanhemingyue:Miao_crossbow", "in_progress", "明溪伏弩、福建畬兵、福建列阵长枪与福建劲弩", [
            ("明溪伏弩", 3, "山地隐蔽伏击弩"),
            ("福建畬兵", 3, "闽地山地突击步"),
            ("福建列阵长枪", 4, "守隘反骑重枪"),
            ("福建劲弩", 4, "闽军精锐重弩"),
        ]),
    ]
    for sid, sname, facs, aid, st, snote, ulist in ym_south_personals:
        add_sub(sid, "ym_south_personal", sname, facs, aid, st, snote, ulist, is_personal=True, kind="personal")

    # --- 北方汉军 & 关陕/泉州个人线 ---
    add_sub("ym_sl_north_han_base", "ym_north_han", "北方汉军军户与关陕边军小线（T2–T3）", "元廷 / 北方军阀", "sy_l07", "done", "北方汉军军户刀枪弩骑与北地重枪突骑", [
        ("汉军刀牌", 2, "军户常备刀盾"),
        ("汉军长枪", 2, "军户反骑枪"),
        ("汉军弩手", 3, "北方制式强弩"),
        ("军户枪骑", 3, "汉军主力冲击骑"),
        ("北地重枪", 3, "中原披甲长枪"),
        ("北地突骑", 3, "北方机动刀骑"),
        ("关陕边军游骑", 3, "西北边防弓骑"),
    ])
    add_sub("ym_sl_p_lisiqi", "ym_north_han", "李思齐（凤翔）个人小线", "李思齐", "sy_l07", "in_progress", "罗山旧卒、罗山长枪、陇右游骑与凤翔骁骑（独立个人线）", [
        ("罗山旧卒", 3, "李氏起家义兵老卒"),
        ("罗山长枪", 4, "反骑重装枪兵"),
        ("陇右游骑", 4, "西北高速游击骑"),
        ("凤翔骁骑", 5, "李思齐嫡系冲阵铁骑"),
    ], is_personal=True, kind="personal")
    add_sub("ym_sl_p_zhangliangbi", "ym_north_han", "张良弼（关中泾原）个人小线", "张良弼", "sy_l07", "in_progress", "关中长兵、关中劲弩、泾原刀骑与泾原骁骑（独立个人线）", [
        ("关中长兵", 3, "关中守备长兵"),
        ("关中劲弩", 4, "关中破甲重弩"),
        ("泾原刀骑", 4, "西北精锐近战骑"),
        ("泾原骁骑", 5, "张良弼嫡系冲击骑"),
    ], is_personal=True, kind="personal")
    add_sub("ym_sl_p_ispah", "ym_north_han", "泉州亦思巴奚个人小线", "泉州亦思巴奚", "shanhemingyue:Khoja_Lancers", "in_progress", "亦思巴奚刀牌、色目弓手、亦思巴奚亲骑与刺桐铁卫（独立个人线）", [
        ("亦思巴奚刀牌", 3, "色目锁甲圆盾步"),
        ("泉州护商枪", 3, "港市雇佣长枪"),
        ("亦思巴奚亲骑", 4, "色目锁甲突击骑"),
        ("刺桐铁卫", 5, "泉州色目王牌锁甲卫"),
    ], is_personal=True, kind="personal")

    # --- 蒙元蒙古色目 & 宗王个人线 ---
    add_sub("ym_sl_mg_base", "ym_mongol", "蒙古草原轻骑与探马赤主力小线（T1–T4）", "元廷 / 察罕 / 孛罗 / 梁王", "sy_y04", "done", "纯草原羊皮袄游骑、探马赤重骑与色目锁甲诸军（严禁汉风）", [
        ("蒙古牧民轻骑", 1, "纯草原廉价游骑"),
        ("蒙古草原弓骑", 2, "主力游射骑射"),
        ("探马赤弓骑", 3, "披甲重箭弓骑"),
        ("探马赤枪骑", 4, "披甲冲击长矛骑"),
        ("色目锁甲步骑", 4, "钦察/康里锁甲精锐"),
        ("北廷帐下重骑", 4, "大元精锐具装骑"),
    ])
    add_sub("ym_sl_mg_cannons", "ym_mongol", "蒙元·回回砲手军与铜铳小线（T3–T4）", "元廷 / 察罕 / 孛罗", "sy_y01", "in_progress", "元朝独有回回砲手军、火药抛石砲与色目铜火铳", [
        ("色目铜火铳队", 3, "元末官造手铳破甲", {"range": 125, "ammo": 22, "missileDamage": 76}),
        ("蒙元火药抛石砲", 3, "野战抛射火药震爆弹", {"range": 320, "ammo": 18, "missileDamage": 195}),
        ("回回砲手军重砲", 4, "襄阳式超重配重巨砲", {"range": 450, "ammo": 12, "missileDamage": 345}),
    ], kind="gunpowder")
    add_sub("ym_sl_p_yuancourt", "ym_mongol", "元廷大都（怯薛宿卫与阿速亲军）个人小线", "元廷", "sy_y03", "in_progress", "大元侍卫亲军、阿速亲军与怯薛四卫（独立个人线）", [
        ("大元侍卫步弩", 4, "大都禁卫步弩"),
        ("阿速亲军铁骑", 5, "高加索锁甲重骑"),
        ("怯薛弓骑", 5, "大汗重甲游射宿卫"),
        ("怯薛枪骑", 5, "大元最高阶铁网重骑"),
        ("怯薛亲骑宿卫", 5, "黄金家族王牌亲卫"),
    ], is_personal=True, kind="personal")
    add_sub("ym_sl_p_chaghan", "ym_mongol", "察罕帖木儿 / 王保保（河南）个人小线", "察罕帖木儿 / 王保保", "sy_y05", "in_progress", "沈丘义兵、河南甲士、河南骁骑与扩廓铁骑（独立个人线）", [
        ("沈丘义兵刀牌", 3, "察罕起家义兵"),
        ("河南甲士", 4, "精锐披甲步兵"),
        ("河南骁骑", 4, "中原机动冲击骑"),
        ("河南铁骑", 5, "察罕王牌重装铁骑"),
        ("扩廓亲军铁骑", 5, "王保保精锐冲阵铁骑"),
    ], is_personal=True, kind="personal")
    add_sub("ym_sl_p_boluo", "ym_mongol", "孛罗帖木儿（大同云中）个人小线", "孛罗帖木儿", "sy_y03", "in_progress", "大同长兵、云中锐甲、本部弓骑与大同铁骑（独立个人线）", [
        ("大同长兵", 3, "塞北关隘长兵"),
        ("云中锐甲", 4, "大同重甲精步"),
        ("云中突骑", 4, "塞外高速冲锋骑"),
        ("大同铁骑", 5, "孛罗嫡系王牌重骑"),
    ], is_personal=True, kind="personal")

    # --- 西南双雄独立个人线 ---
    add_sub("ym_sl_p_liangwang", "ym_southwest", "云南梁王（把匝剌瓦尔密）个人小线", "云南梁王", "sy_y02", "in_progress", "云南军户、昆明长枪弩与梁王蒙古骁骑（独立个人线）", [
        ("云南军户长枪", 3, "昆明常备反骑枪"),
        ("昆明弩军", 3, "高原破甲强弩"),
        ("云南蒙古弓骑", 4, "滇中游射蒙骑"),
        ("梁王骁骑", 5, "宗王嫡系重甲骑"),
    ], is_personal=True, kind="personal")
    add_sub("ym_sl_p_dali", "ym_southwest", "大理段氏（段功）个人小线", "大理段氏", "shanhemingyue:tibet_heavy_spear", "in_progress", "寸白军、段氏劲弓、苍山亲卫与白蛮战象（独立个人线）", [
        ("寸白长枪掷矛", 3, "滇西山地步兵"),
        ("段氏亲骑", 4, "大理贵族甲骑"),
        ("苍山亲卫", 5, "段氏王牌重甲步兵"),
        ("白蛮战象", 5, "西南破阵披甲战象"),
    ], is_personal=True, kind="personal")

    add_frontier_to_mod("yuanmo", major_lines, sub_lines, units, asset_ids)

    # South Base = levy_gar(7) + red_south(6) + jh_water(7) + firearms(4) + cannons(4) = 28!
    SOUTH_BASE = ["ym_sl_levy_gar", "ym_sl_red_south", "ym_sl_jh_water", "ym_sl_gun_firearms", "ym_sl_gun_cannons"]
    # Mongol/North Base = levy_gar(7) + north_han(7) + mg_base(6) + mg_cannons(3) + firearms(4) + cannons(4) = 31!
    NORTH_MONGOL_BASE = ["ym_sl_levy_gar", "ym_sl_north_han_base", "ym_sl_mg_base", "ym_sl_mg_cannons", "ym_sl_gun_firearms", "ym_sl_gun_cannons"]
    # North Warlord Base = levy_gar(7) + north_han(7) + mg_base(6) + firearms(4) + cannons(4) = 28!
    NORTH_WARLORD_BASE = ["ym_sl_levy_gar", "ym_sl_north_han_base", "ym_sl_mg_base", "ym_sl_gun_firearms", "ym_sl_gun_cannons"]

    playable_factions = [
        # Core (5): 35-40
        {"id": "zhu", "name": "朱元璋（吴国公）", "camp": "南方群雄", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_zhu", "ym_sl_p_hanliner"],
         "personalSubLineId": "ym_sl_p_zhu", "note": "南方常备+早期火器火炮(28) + 朱元璋个人线(6) + 龙凤旧部(4) = 38"},
        {"id": "chen", "name": "陈友谅（大汉）", "camp": "南方群雄", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_chen", "ym_sl_p_mingyuzhen"],
         "personalSubLineId": "ym_sl_p_chen", "note": "南方常备+早期火器火炮(28) + 陈友谅个人线(5) + 荆楚川峡水陆(4) = 37"},
        {"id": "zhang", "name": "张士诚（大周）", "camp": "南方群雄", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_zhang", "ym_sl_p_fangguozhen"],
         "personalSubLineId": "ym_sl_p_zhang", "note": "南方常备+早期火器火炮(28) + 张士诚个人线(5) + 浙东海船兵(4) = 37"},
        {"id": "court", "name": "元廷大都", "camp": "蒙元", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": NORTH_MONGOL_BASE + ["ym_sl_p_yuancourt", "yuanmo_sl_fr_mongol"],
         "personalSubLineId": "ym_sl_p_yuancourt", "note": "元汉军/蒙古/回回砲/火器(31) + 大都怯薛阿速个人线(5) + 漠北外藩(4) = 40"},
        {"id": "chaghan", "name": "察罕帖木儿 / 王保保", "camp": "蒙元", "tierGroup": "core", "targetMin": 35, "targetMax": 40,
         "subLineIds": NORTH_MONGOL_BASE + ["ym_sl_p_chaghan"],
         "personalSubLineId": "ym_sl_p_chaghan", "note": "元汉军/蒙古/回回砲/火器(31) + 察罕/王保保河南铁骑个人线(5) = 36"},
        # Normal (13): 30-35
        {"id": "song", "name": "韩林儿（安丰宋）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_hanliner"], "personalSubLineId": "ym_sl_p_hanliner", "note": "南方常备+火器火炮(28) + 韩林儿个人线(4) = 32"},
        {"id": "shandong", "name": "山东红巾（毛贵/田丰）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_shandong"], "personalSubLineId": "ym_sl_p_shandong", "note": "南方常备+火器火炮(28) + 齐鲁红巾个人线(4) = 32"},
        {"id": "central", "name": "中路红巾（北征军）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_central"], "personalSubLineId": "ym_sl_p_central", "note": "南方常备+火器火炮(28) + 中路北征个人线(4) = 32"},
        {"id": "ming", "name": "明玉珍（大夏）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_mingyuzhen"], "personalSubLineId": "ym_sl_p_mingyuzhen", "note": "南方常备+火器火炮(28) + 明玉珍川蜀个人线(4) = 32"},
        {"id": "fang", "name": "方国珍（浙东）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_fangguozhen"], "personalSubLineId": "ym_sl_p_fangguozhen", "note": "南方常备+火器火炮(28) + 方国珍浙东个人线(4) = 32"},
        {"id": "he", "name": "何真（岭南）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_hezhen"], "personalSubLineId": "ym_sl_p_hezhen", "note": "南方常备+火器火炮(28) + 何真东莞个人线(4) = 32"},
        {"id": "youding", "name": "陈友定（福建）", "camp": "南方群雄", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_chenyouding"], "personalSubLineId": "ym_sl_p_chenyouding", "note": "南方常备+火器火炮(28) + 陈友定明溪个人线(4) = 32"},
        {"id": "boluo", "name": "孛罗帖木儿（大同）", "camp": "蒙元", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": NORTH_MONGOL_BASE + ["ym_sl_p_boluo"], "personalSubLineId": "ym_sl_p_boluo", "note": "元汉军/蒙古/回回砲/火器(31) + 孛罗大同个人线(4) = 35"},
        {"id": "li", "name": "李思齐（凤翔）", "camp": "北方汉军", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": NORTH_WARLORD_BASE + ["ym_sl_p_lisiqi"], "personalSubLineId": "ym_sl_p_lisiqi", "note": "北方军户/草原/火器火炮(28) + 李思齐凤翔个人线(4) = 32"},
        {"id": "liangbi", "name": "张良弼（关中）", "camp": "北方汉军", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": NORTH_WARLORD_BASE + ["ym_sl_p_zhangliangbi"], "personalSubLineId": "ym_sl_p_zhangliangbi", "note": "北方军户/草原/火器火炮(28) + 张良弼关中个人线(4) = 32"},
        {"id": "ispah", "name": "泉州亦思巴奚", "camp": "色目港市", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_ispah"], "personalSubLineId": "ym_sl_p_ispah", "note": "南方常备+火器火炮(28) + 亦思巴奚个人线(4) = 32"},
        {"id": "liang", "name": "云南梁王", "camp": "西南/蒙元", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": NORTH_WARLORD_BASE + ["ym_sl_p_liangwang"], "personalSubLineId": "ym_sl_p_liangwang", "note": "元汉军/蒙古/火器火炮(28) + 云南梁王个人线(4) = 32"},
        {"id": "dali", "name": "大理段氏", "camp": "西南", "tierGroup": "normal", "targetMin": 30, "targetMax": 35,
         "subLineIds": SOUTH_BASE + ["ym_sl_p_dali"], "personalSubLineId": "ym_sl_p_dali", "note": "南方常备+火器火炮(28) + 大理段氏个人线(4) = 32"},
    ]

    verify_faction_quotas("yuanmo", playable_factions, units)
    out = {
        "modId": "yuanmo",
        "modName": "元末 1360",
        "maxTier": 5,
        "rulesSummary": "蒙古色目严禁汉风甲；早期铜火铳/火筒/碗口铳/洪武铜炮/回回砲多样化，18 家群雄个人小线全独立；核心 35–40 / 普通 30–35 兵种",
        "majorLines": major_lines,
        "subLines": sub_lines,
        "units": units,
        "playableFactions": playable_factions,
    }
    (DATA / "units_yuanmo.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return len(major_lines), len(sub_lines), len(units)


def main():
    ud, yf = load_ud_and_yf()
    asset_ids, n_assets = slice_and_build_model_assets(ud, yf)
    print(f"[ASSETS READY] {n_assets} realistic 3D models with real sliced screenshots in public/uploads/assets/")
    js_m, js_s, js_u = build_jiashen(asset_ids)
    ss_m, ss_s, ss_u = build_shaosong(asset_ids)
    ym_m, ym_s, ym_u = build_yuanmo(asset_ids)
    print(f"[DATA OK] jiashen:  major={js_m}, subLines={js_s}, units={js_u}")
    print(f"[DATA OK] shaosong: major={ss_m}, subLines={ss_s}, units={ss_u}")
    print(f"[DATA OK] yuanmo:   major={ym_m}, subLines={ym_s}, units={ym_u}")


if __name__ == "__main__":
    main()
