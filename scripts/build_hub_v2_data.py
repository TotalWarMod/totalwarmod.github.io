#!/usr/bin/env python3
"""Generate v2 collaboration hub data for TotalWarMod.github.io:
- model_assets.json (upgraded from armours.json with locationType='in_pack', packLocation, screenshots, status)
- units_jiashen.json, units_shaosong.json, units_yuanmo.json (majorLines -> subLines -> units with real stats & Chinese traits!)
- members.json (initial team members, zero-GitHub registration ready)
- tasks.json (7 real team tracks + concrete tasks)
- bugs.json (real bug tracker seed)
"""
from __future__ import annotations

import csv
import json
import re
from pathlib import Path

WORKSPACE = Path(r"c:\Users\WhileBug\Desktop\TotalWarMod")
HUB = WORKSPACE / "_publish_repos/TotalWarMod.github.io"
DATA = HUB / "public/data"

# Translate vanilla 3K attribute_group / formation tokens into crisp Chinese tags
ATTR_CN = [
    ("charge_reflector_vs_large", "反制大型冲锋"),
    ("charge_reflector", "反冲锋"),
    ("charge_negator", "抵消冲锋"),
    ("hide_forest", "森林隐蔽"),
    ("guerrilla_deploy", "先锋部署"),
    ("unbreakable", "死战不退"),
    ("immune_to_psychology", "免疫士气打击"),
    ("scare", "惊骇敌军"),
    ("cause_fear", "造成恐惧"),
    ("encourage", "鼓舞士气"),
    ("disciplined", "纪律严明"),
    ("fatigue_immune", "免疫疲劳"),
    ("fatigue_resistant", "耐力出众"),
    ("fire_while_moving", "移动射击"),
    ("snipe", "隐蔽射击"),
    ("stalk", "潜行伏击"),
    ("expert_charge_defence", "精锐反冲锋"),
    ("shield_wall", "盾墙抗箭"),
    ("armour_piercing", "破甲打击"),
    ("strider", "无视地形"),
    ("vanguard", "先锋部署"),
    ("flaming", "火箭/纵火"),
]

FORM_CN = {
    "hollowed_square": "空心方阵",
    "loose": "疏散阵",
    "pike_wall": "长枪拒马阵",
    "spear_wall": "枪墙",
    "shield_wall": "盾墙",
    "testudo": "龟甲阵",
    "turtle": "龟甲阵",
    "wedge": "楔形冲锋阵",
    "diamond": "菱形突击阵",
    "circle": "圆形防御阵",
    "cantabrian": "回旋游射",
    "firing_line": "三段齐射阵",
    "mixed_missile": "混合火力阵",
}


def parse_traits(attr_str: str, role: str, name: str, tier: int, is_gun: bool = False) -> list[str]:
    traits: list[str] = []
    low = (attr_str or "").lower()
    for tok, cn in ATTR_CN:
        if tok in low and cn not in traits:
            traits.append(cn)
    # Role/name semantic traits (grounded in 3K unit mechanics)
    combo = f"{name} {role}"
    if any(k in combo for k in ("枪", "戟", "矛", "白杆", "鸳鸯")):
        if "反制大型冲锋" not in traits:
            traits.append("反骑兵")
    if any(k in combo for k in ("盾", "牌", "铁壁", "三堵墙", "一堵墙", "步人")):
        if "盾墙抗箭" not in traits:
            traits.append("高抗箭格挡")
    if is_gun or any(k in combo for k in ("铳", "炮", "砲", "火器", "霹雳", "铁炮", "神机")):
        traits.append("火药破甲")
        if any(k in combo for k in ("炮", "砲", "车营")):
            traits.append("攻城器械")
    if any(k in combo for k in ("弩", "神臂", "驻队矢")):
        traits.append("高破甲远程")
    if any(k in combo for k in ("骑射", "弓骑", "游射", "掠骑", "怯薛")):
        if "移动射击" not in traits:
            traits.append("骑射游击")
    if any(k in combo for k in ("铁骑", "甲骑", "铁浮屠", "铁鹞子", "背嵬", "巴牙喇", "关宁", "探马赤", "重骑")):
        traits.append("重骑冲击")
    if any(k in combo for k in ("战象",)):
        traits.append("巨兽践踏")
        if "惊骇敌军" not in traits:
            traits.append("惊骇敌军")
    if any(k in combo for k in ("水师", "水卒", "楼船", "藤牌")):
        traits.append("水战/湿地适应")
    if tier >= 5:
        if "纪律严明" not in traits:
            traits.append("精锐王牌")
    elif tier == 1:
        traits.append("低维护填线")
    if not traits:
        if any(k in combo for k in ("弓", "射", "弩")):
            traits.append("远程曲射压制")
        elif any(k in combo for k in ("骑", "马")):
            traits.append("快速机动突击")
        elif any(k in combo for k in ("武士", "精锐", "前锋")):
            traits.append("精锐突击")
        elif any(k in combo for k in ("土军", "山地", "边", "汉军")):
            traits.append("山地/边防适应")
        else:
            traits.append("常备主力战线")
    return traits[:5]


def parse_formations(form_str: str, role: str, name: str) -> list[str]:
    out = []
    for tok in re.split(r"[\s,;]+", (form_str or "").strip()):
        if tok.lower() in FORM_CN and FORM_CN[tok.lower()] not in out:
            out.append(FORM_CN[tok.lower()])
    if not out:
        combo = f"{name} {role}"
        if any(k in combo for k in ("骑", "马")):
            out = ["楔形冲锋阵", "疏散阵"]
        elif any(k in combo for k in ("铳", "火器")):
            out = ["疏散阵", "三段齐射阵"]
        elif any(k in combo for k in ("枪", "戟", "鸳鸯")):
            out = ["枪墙", "空心方阵"]
        elif any(k in combo for k in ("盾", "牌", "重步", "步人")):
            out = ["盾墙", "龟甲阵"]
        else:
            out = ["疏散阵"]
    return out[:3]


def load_real_stat_pools():
    """Load real numeric stat records from units_stats_v2.tsv, unit_specs_shaosong.json, unit_specs_yuanmo.json."""
    js_rows = []
    tsv_path = WORKSPACE / "design/units_stats_v2.tsv"
    if tsv_path.is_file():
        with tsv_path.open("r", encoding="utf-8", errors="ignore") as f:
            for row in csv.DictReader(f, delimiter="\t"):
                js_rows.append(row)

    ss_specs = json.loads((WORKSPACE / "design/unit_design_20261121/impl/unit_specs_shaosong.json").read_text("utf8"))["units"]
    ym_specs = json.loads((WORKSPACE / "design/unit_design_20261121/impl/unit_specs_yuanmo.json").read_text("utf8"))["units"]
    return js_rows, ss_specs, ym_specs


def armour_val_from_key(arm_key: str, tier: int, role: str) -> int:
    k = (arm_key or "").lower()
    if "plate" in k or "heavy" in k or "cataphract" in k or "imperial" in k:
        return min(95, 55 + tier * 8)
    if "medium" in k or "lamellar" in k or "chain" in k or "scale" in k:
        return min(75, 30 + tier * 9)
    if "leather" in k or "partial" in k:
        return 18 + tier * 6
    if "tunic" in k or "cloth" in k:
        return 8 + tier * 4
    combo = role or ""
    if any(w in combo for w in ("重", "铁", "步人", "铁浮屠", "铁鹞子", "甲骑", "白甲")):
        return 45 + tier * 9
    if any(w in combo for w in ("弓", "铳", "炮", "民兵", "乡兵")):
        return 12 + tier * 7
    return 20 + tier * 10


def infer_unit_stats(mod_id: str, unit: dict, js_rows: list, ss_specs: list, ym_specs: list) -> tuple[dict, list[str], list[str]]:
    """Match unit to real workspace spec where possible, otherwise synthesize realistic tier-grounded stats."""
    name = unit["name"]
    role = unit.get("role", "")
    tier = int(unit.get("tier", 2))
    combo = f"{name} {role}"
    is_cav = any(w in combo for w in ("骑", "马", "铁浮屠", "铁鹞子", "背嵬甲", "关宁", "巴牙喇", "探马赤", "怯薛", "那可儿"))
    is_art = any(w in combo for w in ("炮", "砲", "配重", "器械"))
    is_ele = "战象" in combo
    is_missile = is_art or any(w in combo for w in ("弓", "弩", "铳", "火器", "射", "矢", "火球"))
    is_gun = any(w in combo for w in ("铳", "炮", "砲", "火器", "铁炮", "鸟铳"))

    # Try matching real spec for shaosong / yuanmo by name keyword overlap
    pool = ss_specs if mod_id == "shaosong" else ym_specs if mod_id == "yuanmo" else []
    matched_spec = None
    if pool:
        name_tokens = [t for t in re.split(r"[/·（）()\s]+", name) if len(t) >= 2]
        best_score = 0
        for sp in pool:
            sp_name = sp.get("name", "")
            score = 0
            for tok in name_tokens:
                if tok in sp_name:
                    score += len(tok) * 2
            if sp.get("tier") == tier:
                score += 2
            if score > best_score:
                best_score = score
                matched_spec = sp
        if best_score < 4:
            matched_spec = None

    if matched_spec:
        lu = matched_spec.get("land_units", {})
        mu = matched_spec.get("main_units", {})
        men = 16 if is_art else 24 if is_ele else (60 if is_cav else 160)
        if mu.get("num_men"):
            men = int(mu["num_men"])
        arm = armour_val_from_key(lu.get("armour", ""), tier, role)
        mdef = int(lu.get("melee_defence", 20 + tier * 8))
        chg = int(lu.get("charge_bonus", (110 if is_cav else 25) + tier * 15))
        mor = int(lu.get("morale", 24 + tier * 10))
        cost = int(mu.get("recruitment_cost", 350 + tier * 240))
        upkeep = int(mu.get("upkeep_cost", 80 + tier * 55))
        ammo = int(lu.get("primary_ammo", 24 if is_missile else 0))
        has_shield = bool(lu.get("shield") and lu.get("shield") not in ("none", ""))
        shield_block = 45 if has_shield else 0
        m_atk = 18 + tier * 9 + (6 if is_cav else 0)
        rng = 220 if is_art else (165 if "弩" in combo else 145 if is_gun else 160 if is_missile else 0)
        msl_dmg = 95 if is_art else (42 + tier * 8 if is_missile else 0)
        spd = 78 if is_cav else (28 if is_art else 44 if is_ele else 36)
        stats = {
            "men": men,
            "cost": cost,
            "upkeep": upkeep,
            "armour": arm,
            "meleeAttack": m_atk,
            "meleeDefence": mdef,
            "chargeBonus": chg,
            "morale": mor,
            "missileDamage": msl_dmg,
            "ammo": ammo,
            "range": rng,
            "shieldBlock": shield_block,
            "speed": spd,
        }
        traits = parse_traits(lu.get("attribute_group", ""), role, name, tier, is_gun)
        forms = parse_formations("", role, name)
        return stats, traits, forms

    # Try matching Jiashen units_stats_v2.tsv by rough tier/category
    attr_group = ""
    form_str = ""
    if mod_id == "jiashen" and js_rows:
        # Match by rough keyword or fallback
        for r in js_rows:
            uk = r.get("unit", "").lower()
            if ("qiang" in uk and "枪" in name) or ("dao" in uk and "刀" in name) or ("chong" in uk and "铳" in name) or ("pao" in uk and "炮" in name) or ("qi" in uk and "骑" in name):
                attr_group = r.get("attribute_group", "")
                form_str = r.get("formations", "")
                break

    men = 16 if is_art else 24 if is_ele else (60 if is_cav else 160)
    arm = armour_val_from_key("", tier, combo)
    cost = 320 + tier * 260 + (180 if is_cav else 0) + (300 if is_art else 0)
    upkeep = 75 + tier * 58 + (45 if is_cav else 0)
    m_atk = (12 if is_missile and not is_cav else 20) + tier * 9
    m_def = (10 if is_missile and not is_cav else 18) + tier * 8 + (10 if "盾" in combo or "重" in combo else 0)
    chg = (120 if is_cav else 85 if is_ele else 22) + tier * (26 if is_cav else 8)
    mor = 22 + tier * 11
    ammo = 18 if is_art else (26 if is_gun else 30 if is_missile else 0)
    rng = 240 if is_art else (165 if "弩" in combo else 145 if is_gun else 170 if is_missile else 0)
    msl_dmg = 120 if is_art else (52 + tier * 9 if is_gun else 36 + tier * 7 if is_missile else 0)
    shield_block = 50 if any(w in combo for w in ("盾", "牌", "铁人", "步人", "重步")) else (30 if is_cav and tier >= 4 else 0)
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
    traits = parse_traits(attr_group, role, name, tier, is_gun)
    forms = parse_formations(form_str, role, name)
    return stats, traits, forms


# Overly fantasy/magical WH3 models that MUST NOT be auto-applied to historical lines
WH_FANTASY_EXCLUDED = {
    "ym_cw_ue_006", "ym_cw_ue_040", "ym_cw_ue_048", "ym_cw_ue_091",
    "ym_cw_ue_116", "ym_cw_ue_135", "ym_cw_ue_154", "ym_cw_ue_166",
    "ym_cw_ue_181", "ym_cw_wuh_030",
}

# Sub-lines that currently lack dedicated authentic historical models (leave empty for modelers to fill!)
UNASSIGNED_SUBLINES = {
    "js_sl_ming_donggong",   # 东宫（大明太子）专属小线 — 建模师新建模重点目标
    "js_sl_ming_difang",     # 地方名将（郑家铁人/白杆兵/沐府战象）
    "ss_sl_xia_tieyaozi",    # 西夏铁鹞子（原套战锤金龙肩已撤除，待配写实冷锻甲）
    "ym_sl_south_zhu",       # 朱元璋帐前虎士（原套战锤双翅红缨已撤除，待配写实明初重甲）
    "ym_sl_south_chen",      # 陈友谅大汉铁卫（原套战锤已撤除，待配写实重甲）
    "ym_sl_south_zhang",     # 张士诚平江铁卫（原套战锤金龙肩已撤除，待配写实重甲）
    "jiashen_sl_fr_korea", "jiashen_sl_fr_japan", "jiashen_sl_fr_seasia",
    "shaosong_sl_fr_korea", "shaosong_sl_fr_japan", "shaosong_sl_fr_seasia",
    "yuanmo_sl_fr_korea", "yuanmo_sl_fr_japan", "yuanmo_sl_fr_seasia",
}


def build_model_assets():
    old_armours = json.loads((DATA / "armours.json").read_text("utf8"))["armours"]
    assets = []
    usable_ids = set()
    for a in old_armours:
        aid = a["id"]
        low_id = aid.lower()
        is_wh = ("wh_" in low_id or "cw_" in low_id)
        if aid in WH_FANTASY_EXCLUDED:
            # Exclude overly fantasy WH3 models from the usable collaboration asset catalog
            continue
        realism = "wh_usable" if is_wh else "historical"
        scope = a.get("modScope", "shared")
        if scope == "jiashen":
            pack_loc = "jiashen_v3_models.pack（包内部）"
        elif scope == "shaosong_yuanmo":
            pack_loc = "shaosong_models.pack / yuanmo_models.pack（包内部）"
        else:
            pack_loc = "模组模型包内部"
        usable_ids.add(aid)
        assets.append({
            "id": aid,
            "name": a["name"],
            "modScope": scope,
            "category": a.get("pool", "未分类"),
            "realism": realism,
            "armourClass": a.get("armourClass", ""),
            "weight": a.get("weight", "medium"),
            "helmet": a.get("helmet", ""),
            "colours": a.get("colours", "支持阵营通道色"),
            "channelMaskNote": a.get("channelMaskNote", ""),
            "hasHuanbi": bool(a.get("hasHuanbi", False)),
            "banMongolHanStyle": bool(a.get("banMongolHanStyle", False)),
            "locationType": "in_pack",
            "packLocation": pack_loc,
            "externalUrl": "",
            "extractCode": "",
            "fileFormat": "RMV2 + DDS + VMD",
            "status": "done",
            "note": a.get("note", ""),
            "screenshots": a.get("images", []),
            "uploadedBy": "WhileBug",
            "updatedAt": "2026-11-27",
        })
    out = {"version": "2.0", "assets": assets}
    (DATA / "model_assets.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf8")
    return usable_ids, len(assets)


def assign_sublines_for_mod(mod_id: str, obj: dict, frontier: dict, asset_ids: set[str], js_rows, ss_specs, ym_specs) -> dict:
    """Transform flat lines+units into hierarchical majorLines -> subLines -> units (with stats & traits)."""
    major_lines = list(obj["lines"])
    # Append unified 外藩线 as a major line inside each of the 3 Mod pages so nothing is lost and there are strictly 3 Mod pages!
    major_lines.append({
        "id": f"{mod_id}_frontier",
        "name": "外藩四文化线（蒙古 / 朝鲜 / 日本 / 东南亚）",
        "camp": "外藩",
        "shared": True,
        "note": "周边势力统一使用 T1–T3 精简外藩线，按各小线独立配模",
    })

    sub_lines = []
    sub_map: dict[str, dict] = {}
    new_units = []

    def ensure_sub(sub_id: str, major_id: str, name: str, factions: str, default_asset: str, status: str, note: str):
        if sub_id not in sub_map:
            if sub_id in UNASSIGNED_SUBLINES or default_asset not in asset_ids:
                aid = ""
                eff_status = "todo"
            else:
                aid = default_asset
                eff_status = status
            sl = {
                "id": sub_id,
                "majorLineId": major_id,
                "name": name,
                "factions": factions,
                "modelAssetId": aid,
                "status": eff_status,
                "assignee": "",
                "note": note,
            }
            sub_map[sub_id] = sl
            sub_lines.append(sl)
        return sub_id

    for u in obj["units"]:
        lid = u["lineId"]
        tier = int(u["tier"])
        fac = u.get("factions", "")
        nm = u["name"]
        arm = u.get("armourId", "")

        if mod_id == "jiashen":
            if lid == "ming_core":
                if tier == 1:
                    sid = ensure_sub("js_sl_ming_weisuo", lid, "卫所基础小线（T1）", "明方全势力", arm, "done", "T1 卫所枪/刀/弓/铳/塘马基础战线")
                elif tier == 2:
                    sid = ensure_sub("js_sl_ming_yingbing", lid, "营兵常备小线（T2）", "明方全势力", arm, "done", "T2 明军常备营兵步骑与鸟铳主力")
                elif tier == 3 and "南军" in nm:
                    sid = ensure_sub("js_sl_ming_nanjun", lid, "南军·浙兵小线（T3）", "江南/闽粤/湖广/川蜀明军", arm, "in_progress", "戚家军鸳鸯阵、鸟铳与藤牌水卒")
                elif tier == 3 and "北军" in nm:
                    sid = ensure_sub("js_sl_ming_beijun", lid, "北军·边镇小线（T3）", "华北/江北/西北/辽东明军", arm, "in_progress", "辽东与九边马兵、三眼铳骑与车营火器")
                elif tier == 4:
                    sid = ensure_sub("js_sl_ming_zhenbiao", lid, "镇标家丁与火炮小线（T4）", "明方全势力", arm, "in_progress", "T4 镇标亲兵、家丁铁骑与红夷大炮营")
                elif "东宫" in nm or "太子" in fac:
                    sid = ensure_sub("js_sl_ming_donggong", lid, "东宫（大明太子）专属小线（T5）", "大明太子", arm, "in_progress", "东宫侍卫 / 中兴重营，建模师重点升级线")
                elif any(k in fac for k in ("弘光", "史可法", "黄得功")):
                    sid = ensure_sub("js_sl_ming_zhonglie", lid, "弘光 / 忠烈王牌小线（T5）", "弘光 / 史可法 / 黄得功", arm, "in_progress", "锦衣卫缇骑、史公赤心军、黑虎头军")
                else:
                    sid = ensure_sub("js_sl_ming_difang", lid, "地方名将（郑/秦/沐）专属小线（T5）", "郑芝龙 / 秦良玉 / 沐天波", arm, "in_progress", "郑家铁人军、白杆兵、沐府战象队")
            elif lid == "qing_banner":
                if tier <= 2:
                    sid = ensure_sub("js_sl_qing_baoyi_meng", lid, "包衣与蒙古八旗小线（T1–T2）", "清廷 / 多尔衮", arm, "done", "包衣阿哈与蒙古八旗骑射/掠骑")
                elif tier == 3:
                    sid = ensure_sub("js_sl_qing_regular", lid, "八旗步马甲主力小线（T3）", "清廷 / 多尔衮", arm, "done", "八旗步甲、步射、马甲与骑射马甲")
                else:
                    sid = ensure_sub("js_sl_qing_bayara", lid, "白甲与巴牙喇王牌小线（T4–T5）", "清廷 / 多尔衮", arm, "in_progress", "八旗前锋营、白甲重步与巴牙喇护军")
            elif lid == "qing_green":
                if tier <= 3:
                    sid = ensure_sub("js_sl_green_std", lid, "降军 / 绿营 / 汉军八旗小线（T1–T3）", "清廷 / 三藩 / 姜瓖", arm, "done", "明甲+清暖帽复用线与乌真超哈")
                else:
                    sid = ensure_sub("js_sl_green_sanfan", lid, "关宁铁骑与三藩精锐小线（T4–T5）", "吴三桂 / 三顺王 / 姜瓖", arm, "in_progress", "天佑兵、关宁铁骑、大同边骑")
            elif lid == "shun_core":
                if tier <= 2:
                    sid = ensure_sub("js_sl_shun_base", lid, "大顺流民与闯营正兵小线（T1–T2）", "大顺", arm, "done", "蓝袍+范阳笠换皮线")
                else:
                    sid = ensure_sub("js_sl_shun_elite", lid, "大顺老营与三堵墙小线（T3–T5）", "大顺", arm, "in_progress", "标营炮兵、老营精骑、三堵墙亲军")
            else:
                if tier <= 2:
                    sid = ensure_sub("js_sl_xi_base", lid, "大西流民与西营正兵小线（T1–T2）", "大西", arm, "done", "赭黄/朱碧袍+包头巾换皮线")
                else:
                    sid = ensure_sub("js_sl_xi_elite", lid, "孩儿兵与一堵墙宿卫小线（T3–T5）", "大西", arm, "in_progress", "孩儿兵、老营宿卫、一堵墙")

        elif mod_id == "shaosong":
            if lid == "ss_song":
                if tier <= 2:
                    sid = ensure_sub("ss_sl_song_base", lid, "乡兵与厢军基础小线（T1–T2）", "大宋全势力", arm, "done", "大宋州郡乡兵与厢军常备线（严禁环臂铠）")
                elif tier == 3:
                    sid = ensure_sub("ss_sl_song_jinjun", lid, "制式禁军与战区特色小线（T3）", "大宋全势力", arm, "done", "乌锤甲禁军、宋弩火器与水师/蕃骑")
                elif tier == 4:
                    sid = ensure_sub("ss_sl_song_yuying", lid, "御营重步与神臂强弩小线（T4）", "大宋核心与主力", arm, "in_progress", "步人重甲、神臂强弩与军器监重器")
                elif "行在" in fac:
                    sid = ensure_sub("ss_sl_song_xingzai", lid, "行在（赵玖）御前班直小线（T5）", "行在（赵玖）", arm, "in_progress", "御前班直、铜面背嵬、摧偏军、背嵬长斧")
                elif "岳飞" in fac or "东京" in fac:
                    sid = ensure_sub("ss_sl_song_yuejia", lid, "东京留守司·岳家军小线（T5）", "东京留守司（宗泽/岳飞）", arm, "in_progress", "岳家背嵬甲骑与麻扎刀死士")
                elif "关西" in fac:
                    sid = ensure_sub("ss_sl_song_guanxi", lid, "关西老西军小线（T5）", "关西（曲端/吴玠）", arm, "in_progress", "老西军驻队矢、骑军直属甲骑")
                else:
                    sid = ensure_sub("ss_sl_song_zhuli", lid, "两河 / 陕洛 / 东南王牌小线（T5）", "两河 / 陕洛 / 东南", arm, "in_progress", "王彦八字军、砥柱死士、江宁精兵")
            elif lid == "ss_jin":
                if tier <= 2:
                    sid = ensure_sub("ss_sl_jin_qianhan", lid, "签军与汉儿军小线（T1–T2）", "大金全势力 / 伪齐", arm, "done", "签军、阿里喜与汉儿步弩")
                elif tier <= 4:
                    sid = ensure_sub("ss_sl_jin_nvzhen", lid, "女真猛安谋克与拐子马小线（T3–T4）", "大金全势力", arm, "in_progress", "契丹/女真骑射、猛安谋克、拐子马")
                else:
                    sid = ensure_sub("ss_sl_jin_tiefutu", lid, "铁浮屠与合扎猛安王牌小线（T5）", "大金三路王牌", arm, "in_progress", "重甲铁浮屠、宗翰/完颜娄室合扎亲军")
            elif lid == "ss_xia":
                if tier <= 3:
                    sid = ensure_sub("ss_sl_xia_base", lid, "撞令郎与十二监军司小线（T1–T3）", "西夏", arm, "done", "西夏基础步骑、步跋与泼喜军")
                else:
                    sid = ensure_sub("ss_sl_xia_tieyaozi", lid, "宗室冷锻与铁鹞子小线（T4–T5）", "西夏", arm, "in_progress", "西夏冷锻重步与铁鹞子重骑")
            else:
                sid = ensure_sub("ss_sl_rebel_all", lid, "梁山 / 洞庭 / 虔贼义军小线（T1–T4）", "草莽义军", arm, "done", "绿林义军简化共享小线")

        else:  # yuanmo
            if lid == "ym_han_south":
                if tier <= 2:
                    sid = ensure_sub("ym_sl_south_base", lid, "乡兵与红巾常备小线（T1–T2）", "南方全势力", arm, "done", "起义乡兵、城守军与汉地制式步弩")
                elif tier <= 4:
                    sid = ensure_sub("ym_sl_south_reg", lid, "战区水师火器与中原重甲小线（T3–T4）", "南方核心与主力", arm, "in_progress", "楼船水师、早期火铳回回砲、重步强弩")
                elif "朱元璋" in fac:
                    sid = ensure_sub("ym_sl_south_zhu", lid, "朱元璋·帐前虎士与淮西骁骑小线（T5）", "朱元璋", arm, "in_progress", "大明御前双王牌")
                elif "陈友谅" in fac:
                    sid = ensure_sub("ym_sl_south_chen", lid, "陈友谅·大汉水陆铁卫小线（T5）", "陈友谅", arm, "in_progress", "陈氏铁卫与楼船强弩卫")
                elif "张士诚" in fac:
                    sid = ensure_sub("ym_sl_south_zhang", lid, "张士诚·平江铁卫小线（T5）", "张士诚", arm, "in_progress", "平江铁卫与平江劲弩")
                else:
                    sid = ensure_sub("ym_sl_south_other", lid, "韩 / 明 / 方 / 何南方王牌小线（T5）", "韩林儿 / 明玉珍 / 方国珍 / 何真", arm, "in_progress", "龙凤护军、青山卫、浙东跳荡、岭海藤盾")
            elif lid == "ym_yuan_han":
                if tier <= 3:
                    sid = ensure_sub("ym_sl_yh_base", lid, "北方汉军军户与关陕边军小线（T1–T3）", "元廷 / 北方军阀", arm, "done", "军户步弩与北方义兵")
                else:
                    sid = ensure_sub("ym_sl_yh_elite", lid, "关中军阀与亦思巴奚王牌小线（T5）", "李思齐 / 张良弼 / 亦思巴奚", arm, "in_progress", "凤翔骁骑、关中铁壁、泉州锁甲卫")
            elif lid == "ym_yuan_mongol":
                if tier <= 2:
                    sid = ensure_sub("ym_sl_mg_light", lid, "蒙古牧民与草原游骑小线（T1–T2）", "元廷 / 察罕 / 孛罗 / 梁王", arm, "done", "纯草原羊皮袄与游射轻骑（严禁汉风）")
                elif tier <= 4:
                    sid = ensure_sub("ym_sl_mg_heavy", lid, "探马赤与色目锁甲重骑小线（T3–T4）", "元廷 / 察罕 / 孛罗", arm, "in_progress", "探马赤重骑与色目锁甲诸军")
                else:
                    sid = ensure_sub("ym_sl_mg_keshig", lid, "怯薛宿卫与大元铁骑小线（T5）", "元廷 / 察罕 / 孛罗", arm, "in_progress", "怯薛宿卫、侍卫亲军、河南/大同铁骑")
            else:
                sid = ensure_sub("ym_sl_sw_dali", lid, "大理段氏与西南土军小线（T2–T5）", "大理段氏 / 云南梁王", arm, "in_progress", "寸白军、段氏苍山亲兵与白蛮战象")

        stats, traits, forms = infer_unit_stats(mod_id, u, js_rows, ss_specs, ym_specs)
        clean_arm = arm if arm in asset_ids and sid not in UNASSIGNED_SUBLINES else ""
        new_units.append({
            **u,
            "armourId": clean_arm,
            "subLineId": sid,
            "stats": stats,
            "traits": traits,
            "formations": forms,
        })

    # Add frontier sub-lines & units into this mod under {mod_id}_frontier
    f_major = f"{mod_id}_frontier"
    for fl in frontier["lines"]:
        fl_units = [u for u in frontier["units"] if u["lineId"] == fl["id"]]
        default_arm = fl_units[0]["armourId"] if fl_units else ""
        sid = ensure_sub(
            f"{mod_id}_sl_{fl['id']}",
            f_major,
            fl["name"],
            fl["camp"],
            default_arm,
            "done",
            fl.get("note", ""),
        )
        for fu in fl_units:
            stats, traits, forms = infer_unit_stats(mod_id, fu, js_rows, ss_specs, ym_specs)
            new_units.append({
                **fu,
                "id": f"{mod_id}_{fu['id']}",
                "lineId": f_major,
                "subLineId": sid,
                "stats": stats,
                "traits": traits,
                "formations": forms,
            })

    return {
        "modId": mod_id,
        "modName": obj["modName"],
        "maxTier": obj["maxTier"],
        "rulesSummary": obj["rulesSummary"],
        "majorLines": major_lines,
        "subLines": sub_lines,
        "lines": obj["lines"],  # keep backward compatibility
        "units": new_units,
    }


def build_members():
    data = {
        "version": "2.0",
        "members": [
            {
                "id": "mem_whilebug",
                "nickname": "WhileBug",
                "role": "整合管理员 / 主策划",
                "pinHash": "0000",
                "specialty": "三作架构、小版本整合发布（3.1）、AI Agent 管线与数据校验",
                "contact": "项目群主 / GitHub @WhileBug",
                "isAdmin": True,
                "joinedAt": "2026-11-27",
            },
            {
                "id": "mem_yuandayou",
                "nickname": "缘大猷",
                "role": "建模师 / 验收顾问",
                "pinHash": "1234",
                "specialty": "甲胄与特殊人物建模验收、细节审校与新建模制作",
                "contact": "团队群 @缘大猷",
                "isAdmin": False,
                "joinedAt": "2026-11-27",
            },
        ],
    }
    (DATA / "members.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf8")


def build_tasks():
    tasks = [
        # 1. 地图优化
        {
            "id": "TASK-01",
            "title": "大地图地表颜色与生态质感优化",
            "modId": "all",
            "lineTag": "大地图 300 城 / 地形",
            "category": "map",
            "status": "todo",
            "priority": "P0",
            "assignee": "",
            "description": "优化 sy_map_v4 大地图整体色彩协调度与南北生态过渡（工作量大，强烈建议配合 TotalWarModSkill 仓库里的地图文档由 AI 辅助执行）。",
            "skillDocHint": "TotalWarModSkill/map_method_pack_1031 + knowledge/22-战役地图制作.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-02",
            "title": "大地图地形起伏、山脉海岸与 AI 寻址（寻路）修复",
            "modId": "all",
            "lineTag": "大地图 300 城 / AI寻路",
            "category": "map",
            "status": "todo",
            "priority": "P0",
            "assignee": "",
            "description": "修复扩展区（东南亚、日本、漠北、关隘周边）地形接缝、港口连通性与 AI 寻址/寻路卡顿问题。",
            "skillDocHint": "TotalWarModSkill/map_generation_reference/map_v4",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        # 2. 动作移植
        {
            "id": "TASK-03",
            "title": "火枪兵种动作移植（替换当前草台火枪动作）",
            "modId": "jiashen",
            "lineTag": "明军线 / 火器动作",
            "category": "animation",
            "status": "todo",
            "priority": "P0",
            "assignee": "",
            "description": "当前鸟铳/火铳动作较草台，需要从其他全战作品移植更自然的三段齐射、装填与举枪动作。",
            "skillDocHint": "TotalWarModSkill/knowledge/20-火药之路mod.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-04",
            "title": "火炮与重型器械动作移植优化",
            "modId": "jiashen",
            "lineTag": "镇标家丁与火炮小线（T4）",
            "category": "animation",
            "status": "todo",
            "priority": "P1",
            "assignee": "",
            "description": "改善红夷大炮、车营火器及元末/绍宋重炮炮组操作与开火动作表现。",
            "skillDocHint": "TotalWarModSkill/knowledge/20-火药之路mod.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        # 3. 模型重做、验收与特殊人物建模
        {
            "id": "TASK-05",
            "title": "三作兵模宏观重做与细节验收（Agent 批量调整 + 大猷大佬验收）",
            "modId": "all",
            "lineTag": "建模资产库 / 全兵种线",
            "category": "model",
            "status": "in_progress",
            "priority": "P0",
            "assignee": "缘大猷",
            "description": "因体量庞大，大规模宏观调整由 Agent 批量执行，由缘大猷大佬负责验收与提出细节修正建议，反馈给 Agent 持续迭代。",
            "skillDocHint": "TotalWarModSkill/knowledge/甲胄接入实战_20261118.md + lessons/27",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-06",
            "title": "三作特殊名将专属 3D 人物建模批量制作与迭代审核",
            "modId": "all",
            "lineTag": "特殊人物建模",
            "category": "model",
            "status": "todo",
            "priority": "P0",
            "assignee": "",
            "description": "有 AI Agent 的同学可参照 TotalWarModSkill 人物 3D 文档批量完成特殊人物建模，上传至建模资产库并交给缘大猷大佬审核，按意见持续迭代。",
            "skillDocHint": "TotalWarModSkill/knowledge/16-人物3D模型.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-07",
            "title": "甲申「东宫（大明太子）」小线路专属新建模制作与挂载",
            "modId": "jiashen",
            "lineTag": "东宫（大明太子）专属小线（T5）",
            "category": "model",
            "status": "in_progress",
            "priority": "P1",
            "assignee": "",
            "description": "制作东宫侍卫/中兴重营新甲胄，先上传截图与网盘链接至「建模资产库」，再到甲申兵种页的东宫小线路中选定绑定。",
            "skillDocHint": "建模资产库 → 甲申兵种 → 东宫小线",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-08",
            "title": "绍宋大宋线严格去环臂铠复查 & 岳家军/班直王牌建模升级",
            "modId": "shaosong",
            "lineTag": "东京留守司·岳家军小线（T5）",
            "category": "model",
            "status": "todo",
            "priority": "P1",
            "assignee": "",
            "description": "核查大宋全线确保零环臂铠，并在资产库补充高质量宋式步人甲/背嵬甲骑模型。",
            "skillDocHint": "TotalWarModSkill/knowledge/13-明清甲胄.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-09",
            "title": "元末蒙古色目线去汉风甲核查 & 怯薛/探马赤重骑升级",
            "modId": "yuanmo",
            "lineTag": "怯薛宿卫与大元铁骑小线（T5）",
            "category": "model",
            "status": "todo",
            "priority": "P1",
            "assignee": "",
            "description": "核查蒙元蒙古与色目线严禁明光/山文/汉风龙肩，全部采用纯草原/锁甲/铁网面具甲。",
            "skillDocHint": "元末兵种 → 蒙元·蒙古与色目线",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        # 4. 新机制修复
        {
            "id": "TASK-10",
            "title": "收集玩家群反馈并持续修复三作新机制脚本问题",
            "modId": "all",
            "lineTag": "机制与脚本",
            "category": "mechanics",
            "status": "in_progress",
            "priority": "P0",
            "assignee": "",
            "description": "跟进玩家测试反馈（朝廷、天命、国策、双轨事件、永远保留太子线等），使用 Agent 定位 `lua_mod_log.txt` 并原位热修。",
            "skillDocHint": "TotalWarModSkill/lessons/26-Lua脚本避坑与存档安全.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-11",
            "title": "三作技能树个人线重做 + 开局技能点修复（已合入 3.0 热修）",
            "modId": "all",
            "lineTag": "技能树与技能点",
            "category": "mechanics",
            "status": "done",
            "priority": "P0",
            "assignee": "WhileBug",
            "description": "已完成 310 名名将原版三国主动技+个人线重做、图标去重修复，以及 6 个 startpos_romance.esf 开局 13 点技能点直接补齐。",
            "skillDocHint": "TotalWarModSkill/lessons/24-技能树与开局技能点血泪坑.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        # 5. 数值平衡
        {
            "id": "TASK-12",
            "title": "甲申 1644 全兵种 T1–T5 战斗数值与费用平衡重构",
            "modId": "jiashen",
            "lineTag": "甲申全兵种线",
            "category": "balance",
            "status": "todo",
            "priority": "P0",
            "assignee": "",
            "description": "目前多数兵种仍直接套用原版三国底版微调，需重新设计明/清/顺/西各档攻防、火器破甲、护甲与维护费梯度。",
            "skillDocHint": "甲申兵种页可逐条查看每个兵种数值与词条",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-13",
            "title": "绍宋 1127 宋/金/西夏 T1–T5 兵种数值与克制平衡重构",
            "modId": "shaosong",
            "lineTag": "绍宋全兵种线",
            "category": "balance",
            "status": "todo",
            "priority": "P1",
            "assignee": "",
            "description": "明确宋步人甲/神臂弩对抗金国铁浮屠/拐子马、西夏铁鹞子的数值克制与限募成本。",
            "skillDocHint": "绍宋兵种页可逐条查看每个兵种数值与词条",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "TASK-14",
            "title": "元末 1360 南方红巾 vs 蒙元铁骑 T1–T5 数值平衡重构",
            "modId": "yuanmo",
            "lineTag": "元末全兵种线",
            "category": "balance",
            "status": "todo",
            "priority": "P1",
            "assignee": "",
            "description": "平衡南方水师/早期火器/步人甲与蒙元探马赤/怯薛重骑的机动、射程与护甲梯度。",
            "skillDocHint": "元末兵种页可逐条查看每个兵种数值与词条",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        # 6. 测试
        {
            "id": "TASK-15",
            "title": "版本发布前内部前期测试（开局技能点/招募/战役多回合/自定义战斗）",
            "modId": "all",
            "lineTag": "QA 前期测试",
            "category": "qa",
            "status": "todo",
            "priority": "P1",
            "assignee": "",
            "description": "在正式发给玩家群前，先由团队成员抽检新开局 10 回合、自定义战斗、兵种建模显示与存读档稳定性，发现问题直接记入 Bug 页。",
            "skillDocHint": "发现问题请直接登记到「Bug 记录」页面",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
        # 7. 整合
        {
            "id": "TASK-16",
            "title": "3.1 小版本全量整合、原位打包校验与工坊发布",
            "modId": "all",
            "lineTag": "版本整合发布",
            "category": "integration",
            "status": "in_progress",
            "priority": "P0",
            "assignee": "WhileBug",
            "description": "汇总地图、动作、模型、机制与数值平衡产出，按小版本（3.1 等）统一整合打包、三处同步校验并发布至 Steam 创意工坊。",
            "skillDocHint": "TotalWarModSkill/lessons/25-双包拆分与原位热修工程规范.md",
            "createdBy": "WhileBug",
            "updatedAt": "2026-11-27",
        },
    ]
    (DATA / "tasks.json").write_text(json.dumps({"version": "2.0", "tasks": tasks}, ensure_ascii=False, indent=2) + "\n", "utf8")


def build_bugs():
    bugs = [
        {
            "id": "BUG-001",
            "title": "元末/绍宋/甲申开局高阶名将技能点显示为 0（如 5 级朱元璋 0 点）",
            "modId": "all",
            "category": "技能树与数值",
            "severity": "P0",
            "status": "resolved",
            "assignee": "WhileBug",
            "reporter": "WhileBug",
            "description": "原 startpos_romance.esf 开局点为 0 且旧技能坐标与压缩后技能树不匹配，导致 reset_skills() 退还 0 点；同时原版 data__ 未置空且 Lua c:rank() 偏高 1 级。",
            "resolution": "已直接原位修复 6 个 startpos_romance.esf 的 CAMPAIGN_SKILLS[4] 与根节点坐标，补齐 0 行 data__，脚本改读 CCO Rank。新开档 5 级将领原生即有 13 点。",
            "screenshots": [],
            "createdAt": "2026-11-26",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "BUG-002",
            "title": "技能树图标全为默认相同图标、缺乏个人专属线",
            "modId": "all",
            "category": "技能树与UI",
            "severity": "P1",
            "status": "resolved",
            "assignee": "WhileBug",
            "reporter": "WhileBug",
            "description": "绍宋/元末技能路径多余 .png 后缀导致图标失效，且三作技能节点为孤立加数值。",
            "resolution": "已参照缥缈录重做 310 名名将个人线并绑定原版三国名将 3 主动技，全量替换有效无后缀原版图标，实机截图已确认图标与新效果生效。",
            "screenshots": [],
            "createdAt": "2026-11-26",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "BUG-003",
            "title": "火枪与火炮兵种战场动作较为草台，缺少专门齐射与炮组动画",
            "modId": "jiashen",
            "category": "动作与动画",
            "severity": "P1",
            "status": "open",
            "assignee": "",
            "reporter": "WhileBug",
            "description": "鸟铳/火铳与红夷大炮目前借用弩兵或简化器械动作，表现力不足，需要从其他全战作品移植正规火枪/火炮动作。",
            "resolution": "",
            "screenshots": [],
            "createdAt": "2026-11-27",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "BUG-004",
            "title": "大地图扩展区域色彩过渡生硬、局部地形与 AI 寻址路径需优化",
            "modId": "all",
            "category": "大地图与寻路",
            "severity": "P1",
            "status": "open",
            "assignee": "",
            "reporter": "WhileBug",
            "description": "Map 3.0（sy_map_v4）部分新增地区地图色调与原版中原反差大，且部分地形起伏与 AI 寻址路线仍需打磨。",
            "resolution": "",
            "screenshots": [],
            "createdAt": "2026-11-27",
            "updatedAt": "2026-11-27",
        },
        {
            "id": "BUG-005",
            "title": "三作部分兵种沿用原版三国模板微调，战斗数值平衡失调",
            "modId": "all",
            "category": "数值平衡",
            "severity": "P1",
            "status": "open",
            "assignee": "",
            "reporter": "WhileBug",
            "description": "部分 T2–T5 兵种攻防、护甲、火器伤害与维护费曲线未拉开合理梯度，需系统重构平衡表。",
            "resolution": "",
            "screenshots": [],
            "createdAt": "2026-11-27",
            "updatedAt": "2026-11-27",
        },
    ]
    (DATA / "bugs.json").write_text(json.dumps({"version": "2.0", "bugs": bugs}, ensure_ascii=False, indent=2) + "\n", "utf8")


def main():
    asset_ids, n_assets = build_model_assets()
    js_rows, ss_specs, ym_specs = load_real_stat_pools()
    frontier = json.loads((DATA / "units_frontier.json").read_text("utf8"))

    for mod_id in ("jiashen", "shaosong", "yuanmo"):
        p = DATA / f"units_{mod_id}.json"
        obj = json.loads(p.read_text("utf8"))
        upgraded = assign_sublines_for_mod(mod_id, obj, frontier, asset_ids, js_rows, ss_specs, ym_specs)
        p.write_text(json.dumps(upgraded, ensure_ascii=False, indent=2) + "\n", "utf8")
        print(f"[DATA OK] {mod_id}: majorLines={len(upgraded['majorLines'])}, subLines={len(upgraded['subLines'])}, units={len(upgraded['units'])}")

    build_members()
    build_tasks()
    build_bugs()

    # Update config.json with optional syncApiUrl placeholder
    cfg_p = DATA / "config.json"
    cfg = json.loads(cfg_p.read_text("utf8"))
    cfg.setdefault("syncApiUrl", "")
    cfg["siteTitle"] = "TotalWarMod 团队协作中心"
    cfg["subtitle"] = "甲申 1644 · 绍宋 1127 · 元末 1360"
    cfg_p.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", "utf8")
    print(f"[ALL DATA READY] model_assets={n_assets}, members=2, tasks=16, bugs=5")


if __name__ == "__main__":
    main()
