#!/usr/bin/env python3
"""Seed TotalWarMod Hub static JSON/Markdown data from the three local Mod repositories."""
from __future__ import annotations

import csv
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent  # .../TotalWarMods
SITE = Path(__file__).resolve().parent.parent        # .../totalwarmod.github.io
DATA_DIR = SITE / "public" / "data"
UPLOADS_DIR = SITE / "public" / "uploads"

DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
(UPLOADS_DIR / ".gitkeep").write_text("", encoding="utf-8")


def write_json(name: str, payload: object) -> None:
    p = DATA_DIR / name
    p.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {p}")


def seed_config_and_permissions() -> None:
    write_json(
        "config.json",
        {
            "owner": "TotalWarMod",
            "repo": "totalwarmod.github.io",
            "branch": "main",
            "siteTitle": "TotalWarMod 协作设计中心",
            "subtitle": "甲申 1644 · 绍宋 1127 · 元末 1360",
            "mapTargetMax": 350,
            "mapTargetIdeal": 300,
        },
    )
    write_json(
        "permissions.json",
        {
            "updatedAt": "2026-11-27",
            "defaultPublishMode": "direct",
            "members": [
                {
                    "username": "WhileBug",
                    "displayName": "WhileBug (主策划)",
                    "role": "admin",
                    "scopes": ["all"],
                    "note": "组织管理员，拥有全部模块编辑、传图与权限分配权限",
                }
            ],
            "scopeLabels": {
                "all": "全部模块",
                "plan": "总设计文档",
                "map": "大地图 300 城",
                "armours": "甲胄图库",
                "jiashen": "甲申兵种线",
                "shaosong": "绍宋兵种线",
                "yuanmo": "元末兵种线",
                "frontier": "外藩兵种线",
                "gallery": "公共图库",
            },
        },
    )


def seed_plan() -> None:
    src = ROOT / "MOD_REDESIGN_MASTER_PLAN.md"
    dst = DATA_DIR / "plan.md"
    shutil.copy2(src, dst)
    print(f"copied {dst}")


def seed_map_regions() -> None:
    src = ROOT / "Mod-Shaosong/v4_pipeline/map3_pruning_plan.json"
    raw = json.loads(src.read_text(encoding="utf-8"))
    kept_src = raw["kept_regions"]

    inland_theaters = {"中原华北", "巴蜀荆楚", "江南江淮", "关陇河西", "岭南云贵"}
    liaodong_keep = {
        "辽东城", "玄菟", "乌骨城", "白山靺鞨", "新城", "达末娄",
        "国内城", "扶余城", "拂涅", "黑水靺鞨", "室韦", "粟末靺鞨",
    }
    korea_keep = {
        "平壤", "义州", "安州", "带方", "栅城", "汉山", "江陵", "熊津", "完山", "金城（新罗）",
    }
    japan_keep = {
        "对马", "博多", "长崎", "熊本", "鹿儿岛", "松山", "广岛", "冈山", "松江", "大坂",
        "京都", "名古屋", "金泽", "骏府", "江户", "松本", "新潟", "仙台", "秋田", "松前",
    }
    seasia_keep = {
        "谅山", "乂安", "富春", "会安", "毗阇耶", "宾童龙", "吴哥", "乌栋", "波雷诺哥",
        "琅勃拉邦", "万象", "阿瑜陀耶", "素可泰", "清迈", "呵叻", "洛坤", "阿瓦", "蒲甘",
        "东吁", "勃固",
    }
    island_keep = {"流求", "赤嵌", "琉球", "耽罗"}

    # Pick 10 hubs in 漠南戈壁 (all capitals first, then top non-capitals up to 10)
    monan_rows = [r for r in kept_src if r.get("theater") == "漠南戈壁"]
    monan_caps = [r["key"] for r in monan_rows if r.get("is_capital")]
    monan_keep = set(monan_caps)
    if len(monan_keep) < 10:
        # Prefer 马场 / 战略节点
        extras = [r["key"] for r in monan_rows if r["key"] not in monan_keep and "马场" in r["name_zh"]]
        extras += [r["key"] for r in monan_rows if r["key"] not in monan_keep and r["key"] not in extras]
        for k in extras:
            if len(monan_keep) >= 10:
                break
            monan_keep.add(k)

    mobei_keep = {
        r["key"] for r in kept_src if r.get("theater") == "漠北草原" and r.get("is_capital")
    }

    regions = []
    for r in kept_src:
        key = r["key"]
        name = r["name_zh"]
        theater = r.get("theater", "其他")
        is_pass = bool(r.get("is_pass"))
        is_cap = bool(r.get("is_capital"))
        is_vanilla = key.startswith("3k_")

        status = "keep"
        reason = ""

        if theater in {"海域与水系", "不可通行区域"}:
            status = "keep"
            reason = "基础水系/不可通行框架保留"
        elif theater == "西域北疆":
            status = "delete"
            reason = "西域/中亚/印度方向整区删除"
        elif theater == "青藏高原":
            status = "delete"
            reason = "青藏高原整区删除（明末无戏份）"
        elif theater == "南方沿海":
            status = "delete"
            reason = "南方沿海新增县级密点全部删除"
        elif theater in inland_theaters:
            if is_pass:
                status = "keep"
                reason = "战略关隘 100% 保留"
            elif is_vanilla:
                status = "keep"
                reason = "华夏内陆原版 3K 城池保留"
            else:
                status = "delete"
                reason = "华夏内陆 RTZ 新增普通城删除，回归原版郡县"
        elif theater == "辽东东北":
            if name in liaodong_keep:
                status = "keep"
                reason = "辽东东北核心 12 城（含乌骨城关隘）保留"
            else:
                status = "delete"
                reason = "辽东次级林场/粮田/渔场资源点合并"
        elif theater == "漠南戈壁":
            if key in monan_keep:
                status = "keep"
                reason = "漠南蒙古核心主部/节点保留"
            else:
                status = "delete"
                reason = "漠南冗余牧场/盐池/马场合并"
        elif theater == "漠北草原":
            if key in mobei_keep:
                status = "keep"
                reason = "漠北草原 6 大核心牙帐保留"
            else:
                status = "delete"
                reason = "漠北次级马场/铁矿合并"
        elif theater == "朝鲜半岛":
            if name in korea_keep:
                status = "keep"
                reason = "朝鲜半岛 10 城精简方案保留"
            else:
                status = "delete"
                reason = "朝鲜过密城点合并"
        elif theater == "日本列岛":
            if name in japan_keep:
                status = "keep"
                reason = "日本列岛 20 城方案保留"
            else:
                status = "delete"
                reason = "日本过密藩国城点合并"
        elif theater == "中南半岛（东南亚）":
            if name in seasia_keep:
                status = "keep"
                reason = "东南亚 20 城方案保留"
            else:
                status = "delete"
                reason = "东南亚近印度边缘及冗余小城合并"
        elif theater == "海岛与琉球":
            if name in island_keep:
                status = "keep"
                reason = "海岛（台湾/琉球/耽罗）全部保留"
            else:
                status = "delete"
                reason = "奄美并入琉球（可一键切换保留）"

        regions.append(
            {
                "key": key,
                "name": name,
                "province": r.get("province_zh", ""),
                "theater": theater,
                "source": "vanilla" if is_vanilla else ("rtz" if key.startswith("rtz_") else ("mea" if key.startswith("mea_") else "syx")),
                "isPass": is_pass,
                "isCapital": is_cap,
                "status": status,
                "reason": reason,
                "q": r.get("q"),
                "r": r.get("r"),
                "note": "",
            }
        )

    kept_count = sum(1 for x in regions if x["status"] == "keep")
    land_kept = sum(
        1 for x in regions if x["status"] == "keep" and x["theater"] not in {"海域与水系", "不可通行区域"}
    )
    print(f"map regions seeded: total={len(regions)}, kept={kept_count}, land_kept={land_kept}")

    write_json(
        "map_regions.json",
        {
            "version": "redesign_300_v1",
            "targetMax": 350,
            "targetIdeal": 300,
            "regions": regions,
            "mapImages": [],
        },
    )


def seed_armours() -> None:
    armours = []

    # 1. Jiashen armours from 兵种衣甲v2.tsv
    jiashen_meta = {
        "AS-M01": ("明绵甲步兵", "medium", "布面甲/绵甲", "外袍/衬袖套通道色；大顺加蓝袍+范阳笠复用", "H-AS-M01"),
        "AS-M02": ("明齐腰边骑布面甲", "medium", "布面甲", "甲面与裙摆套阵营色；大顺/大西骑兵加袍换帽复用", "H-AS-M02"),
        "AS-M03": ("明轻装哨骑甲", "light", "皮甲/布袍", "布袍与腰带套阵营色", "H-AS-M03"),
        "AS-M04": ("明水军齐腰甲", "light", "布面甲/短甲", "水军号衣与头巾套阵营色", "H-AS-M04"),
        "AS-M05": ("浙兵戚家军钉甲", "medium", "布面甲/钉甲", "白/蓝号衣与胖袄袖套阵营色", "H-AS-M05"),
        "AS-M06": ("神机车营短甲", "medium", "布面甲", "短甲面料与袖口套阵营色", "H-AS-M06"),
        "AS-M07": ("明御林军重明甲", "heavy", "明甲/鱼鳞甲", "金漆/黑漆重甲，内袍套势力色", "H-AS-M07"),
        "AS-Q01": ("清包衣阿哈箭衣坎肩", "light", "无甲布衣", "坎肩与袖缘套旗色通道", "H-AS-Q01"),
        "AS-Q02": ("清八旗正兵泡钉棉甲", "medium", "棉甲", "棉甲面料直接套八旗旗色及镶边", "H-AS-Q02"),
        "AS-Q03": ("清八旗步射棉甲", "medium", "棉甲", "棉甲面料套八旗旗色", "H-AS-Q03"),
        "AS-Q04": ("清汉军八旗裲裆短甲", "medium", "短棉甲", "箭衣与短甲套汉军旗/三顺王通道色", "H-AS-Q04"),
        "AS-Q05": ("清八旗前锋轻重甲", "heavy", "双层棉铁甲", "内衬与旗饰套旗色，护肩原色", "H-AS-Q05"),
        "AS-Q06": ("清八旗巴牙喇护军重甲", "heavy", "双层铁札棉甲", "正黄/镶黄/正白/镶白专属旗色，铁护肩原色", "H-AS-Q06"),
        "HRT-M05": ("关宁铁骑重复合甲", "heavy", "二片甲/复合甲", "吴三桂专属（降清后肩系白布标识）", "H-HRT-M05"),
        "HRT-M06": ("花马骑边军甲", "medium", "布面甲", "刘良佐专属边骑甲", "H-HRT-M06"),
        "HRT-M07": ("晚明家丁重二片甲", "heavy", "二片甲", "甲面与甲裙套阵营主辅色，分节铁臂缚与护心镜原色", "H-HRT-M07"),
        "HRT-M08": ("锦衣卫飞鱼罩甲", "heavy", "飞鱼服罩甲", "天子亲军专属配色", "H-HRT-M08"),
        "HRT-M10": ("高家老营骑青袍甲", "medium", "青袍罩布面甲", "高杰专属", "H-HRT-M10"),
        "HRT-M11": ("大同边镇重布面甲", "heavy", "布面甲", "北军边镇/姜瓖专属，甲面套通道色", "H-HRT-M11"),
        "HRT-M12": ("围子手北军重步甲", "medium", "布面甲", "北军阵战步兵，甲面套通道色", "H-HRT-M12"),
        "HRT-M13": ("明营兵制式布面甲", "medium", "布面甲", "全明军 T2 营兵主力，甲面与红袖胖袄套通道色；顺/西/绿营换皮母版", "H-HRT-M13"),
        "HRT-M14": ("明镇标长身布面甲", "heavy", "长身布面甲", "全明军 T4 标营主力，长甲面套通道色，护心镜原色", "H-HRT-M14"),
        "HRT-M15": ("左营旧布面甲", "medium", "布面甲", "左良玉专属", "H-HRT-M15"),
        "HRT-M16": ("楚兵紫花布甲", "medium", "布面甲", "湖广楚兵专属，大顺标营亦可加蓝袍复用", "H-HRT-M16"),
        "HRT-M17": ("南京京营青甲金钉", "medium", "布面甲", "弘光京营专属", "H-HRT-M17"),
        "HRT-M18": ("明卫所兵红胖袄背心甲", "light", "胖袄/铁背心", "全明军 T1 卫所主力（替代乡勇），胖袄套通道色；大西换皮母版", "H-HRT-M18"),
        "HRT-M19": ("督标营青甲", "heavy", "长身布面甲", "史可法督标/赤心军专属", "H-HRT-M19"),
        "HRT-M20": ("西南狼兵土兵甲", "light", "藤甲/绵甲", "桂王/西南土司专属", "H-HRT-M20"),
        "HRT-M21": ("川兵绵甲背心", "light", "绵甲", "川蜀弓弩专属", "H-HRT-M21"),
        "HRT-M22": ("黄家黑虎头重甲", "heavy", "重布面甲", "黄得功专属", "H-HRT-M22"),
        "HRT-M23": ("白杆兵重明甲", "heavy", "明甲/布面甲", "秦良玉白杆兵专属；大顺三堵墙加袍换帽复用", "H-HRT-M23"),
        "V1-mongol": ("清蒙塞外蒙古袍毛帽", "light", "皮甲/蒙古袍", "蒙古袍与腰带套通道色，无汉风", "H-V1-mongol"),
        "V1-xifan": ("西北番骑皮袍", "light", "皮甲", "甘陕番骑专属", "H-V1-xifan"),
        "V1-huihui": ("宁夏回回骑射袍甲", "light", "皮甲/轻札", "宁夏回回骑射", "H-V1-huihui"),
        "V1-liumin": ("流民破短褐", "light", "无甲布衣", "大顺/大西 T1 流民底模（顺加旧蓝袍，西加头巾）", "H-V1-liumin"),
    }

    j_path = ROOT / "Mod-Jiashen/design/兵种衣甲v2.tsv"
    j_examples: dict[str, list[str]] = {}
    with j_path.open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            k = row["甲"].strip()
            if k:
                j_examples.setdefault(k, []).append(row["名称"])

    for aid, (title, weight, aclass, ch_note, helm) in jiashen_meta.items():
        armours.append(
            {
                "id": aid,
                "name": title,
                "modScope": "jiashen",
                "pool": "清八旗购置甲" if aid.startswith("AS-Q") else ("明购置甲" if aid.startswith("AS-M") else ("HRT重做明甲" if aid.startswith("HRT-") else "塞外/流民基础")),
                "armourClass": aclass,
                "weight": weight,
                "helmet": helm,
                "colours": "支持阵营通道色" if "通道色" in ch_note else "势力专属涂装",
                "channelMaskNote": ch_note,
                "hasHuanbi": False,
                "banMongolHanStyle": not aid.startswith(("AS-Q", "V1-mongol")),
                "note": f"原配兵种示例：{'、'.join(j_examples.get(aid, [])[:5])}" if j_examples.get(aid) else "",
                "images": [],
            }
        )

    # 2. Shaosong & Yuanmo armours from armour_whitelist.json
    aw_path = ROOT / "Mod-Shaosong/v4_pipeline/armour_whitelist.json"
    aw = json.loads(aw_path.read_text(encoding="utf-8"))

    # Pure steppe/Eurasian/non-Han-heavy armours allowed for Yuan Mongol troops
    mongol_allowed_ids = {
        "sy_y01", "sy_y02", "sy_y03", "sy_y04", "sy_y05",
        "sy_j08", "sy_l07", "sy_x09",
        "purchase_m07",
        "ym_cw_ue_006", "ym_cw_wuh_025", "ym_cw_wuh_028", "ym_cw_wuh_048", "ym_cw_ue_018",
        "V09", "V54", "V57",
    }

    for entry in aw.get("playable_families", []):
        vid = entry["visual_body_id"]
        has_hb = bool(entry.get("has_arm_guard_huanbi"))
        # Flag whether this armour has strong Chinese/Han style (banned for Yuan Mongol troops)
        ban_mongol = vid not in mongol_allowed_ids
        if vid.startswith("sy_s") or vid.startswith("purchase_m0") and vid != "purchase_m07":
            ban_mongol = True

        armours.append(
            {
                "id": vid,
                "name": entry.get("style_family", vid),
                "modScope": "shaosong_yuanmo",
                "pool": entry.get("source", entry.get("pool", "")),
                "armourClass": entry.get("armour_class", ""),
                "weight": entry.get("weight", "medium"),
                "helmet": entry.get("helmet", ""),
                "colours": entry.get("colours", ""),
                "channelMaskNote": "织物内袍/战裙/布缘套阵营通道色；铁札甲片、护心镜、金属盔与皮革保持原材质",
                "hasHuanbi": has_hb,
                "banMongolHanStyle": ban_mongol,
                "note": entry.get("note", ""),
                "images": [],
            }
        )

    print(f"armours seeded: total={len(armours)}")
    write_json("armours.json", {"version": "v1", "armours": armours})


def seed_units() -> None:
    # --- 1. JIASHEN (T1-T5, no 乡勇, Shun/Xi Ming-reskin + robe + hat) ---
    jiashen = {
        "modId": "jiashen",
        "modName": "甲申 1644",
        "maxTier": 5,
        "rulesSummary": "明军去掉乡勇，T1从卫所兵起步；大顺=明甲换皮+蓝色袍子+范阳笠；大西=明甲换皮+赭黄/朱碧袍+包头巾；绿营/降军=明甲+清暖帽；通用线通过阵营通道色区分势力。",
        "lines": [
            {"id": "ming_core", "name": "明军线（含区域南北军）", "camp": "大明", "shared": True, "note": "T1卫所 → T2营兵 → T3区域南军/北军 → T4标营/家丁 → T5各势力专属"},
            {"id": "qing_banner", "name": "八旗线（满洲/蒙古）", "camp": "大清", "shared": True, "note": "高甲高冲锋路线，棉甲布面直套八旗旗色通道"},
            {"id": "qing_green", "name": "绿营 / 汉军线（含三藩）", "camp": "大清/汉军", "shared": True, "note": "降军与绿营大量复用明甲+清暖帽/白背补，极省甲模"},
            {"id": "shun_core", "name": "闯军线（大顺）", "camp": "大顺", "shared": False, "note": "全线复用明军身甲底模 + 外罩蓝色/缥蓝袍子 + 换范阳笠/白毡帽"},
            {"id": "xi_core", "name": "西军线（大西）", "camp": "大西", "shared": False, "note": "全线复用明军身甲底模 + 外罩赭黄/朱碧袍子 + 换包头巾"},
        ],
        "units": [
            # 明军 T1 卫所兵 (无乡勇!)
            {"id": "js_m_t1_qiang", "name": "卫所长枪手", "lineId": "ming_core", "tier": 1, "role": "长枪反骑", "factions": "明方全势力", "armourId": "HRT-M18", "overrideLook": "红胖袄+旧铁背心+旧铁笠盔（通道色染胖袄）", "cap": 0, "note": "替代原乡勇枪，T1 基础反骑战线", "cardImage": ""},
            {"id": "js_m_t1_dao", "name": "卫所刀牌手", "lineId": "ming_core", "tier": 1, "role": "刀盾步兵", "factions": "明方全势力", "armourId": "HRT-M18", "overrideLook": "胖袄+虎头圆牌（通道色染胖袄）", "cap": 0, "note": "替代原乡勇刀，廉价守城填线", "cardImage": ""},
            {"id": "js_m_t1_gong", "name": "卫所弓手", "lineId": "ming_core", "tier": 1, "role": "步弓手", "factions": "明方全势力", "armourId": "HRT-M18", "overrideLook": "胖袄+无甲布帽（通道色染胖袄）", "cap": 0, "note": "替代原乡勇弓，前期守城曲射", "cardImage": ""},
            {"id": "js_m_t1_chong", "name": "卫所鸟铳手", "lineId": "ming_core", "tier": 1, "role": "初期火器", "factions": "明方全势力", "armourId": "HRT-M18", "overrideLook": "胖袄+火绳鸟铳", "cap": 0, "note": "廉价初期齐射火铳", "cardImage": ""},
            {"id": "js_m_t1_tangma", "name": "卫所塘马", "lineId": "ming_core", "tier": 1, "role": "轻骑斥候", "factions": "明方全势力", "armourId": "AS-M03", "overrideLook": "青/蓝布袍轻骑（通道色）", "cap": 0, "note": "侦察与追击轻骑", "cardImage": ""},
            # 明军 T2 营兵
            {"id": "js_m_t2_qiang", "name": "营兵长枪手", "lineId": "ming_core", "tier": 2, "role": "长枪主力", "factions": "明方全势力", "armourId": "HRT-M13", "overrideLook": "晚明制式铜钉布面甲+红缨帽儿盔（通道色）", "cap": 0, "note": "明军常备步卒中坚", "cardImage": ""},
            {"id": "js_m_t2_dao", "name": "营兵刀牌手", "lineId": "ming_core", "tier": 2, "role": "刀盾主力", "factions": "明方全势力", "armourId": "HRT-M13", "overrideLook": "制式布面甲+长牌（通道色）", "cap": 0, "note": "抗箭接线主力", "cardImage": ""},
            {"id": "js_m_t2_gong", "name": "营兵步弓手", "lineId": "ming_core", "tier": 2, "role": "常备步弓", "factions": "明方全势力", "armourId": "HRT-M13", "overrideLook": "制式布面甲+复合弓", "cap": 0, "note": "常规曲射压制", "cardImage": ""},
            {"id": "js_m_t2_chong", "name": "营兵鸟铳手", "lineId": "ming_core", "tier": 2, "role": "常备鸟铳", "factions": "明方全势力", "armourId": "HRT-M13", "overrideLook": "制式布面甲+鸟铳", "cap": 0, "note": "中距破甲齐射", "cardImage": ""},
            {"id": "js_m_t2_qi", "name": "营骑马兵", "lineId": "ming_core", "tier": 2, "role": "常备刀骑", "factions": "明方全势力", "armourId": "AS-M02", "overrideLook": "齐腰骑兵布面甲+明盔（通道色）", "cap": 0, "note": "营兵级骑兵主力", "cardImage": ""},
            # 明军 T3 区域南军 / 北军
            {"id": "js_m_t3_nan_zhe", "name": "南军·浙兵鸳鸯阵", "lineId": "ming_core", "tier": 3, "role": "南军精步", "factions": "江南/闽粤/湖广/川蜀明军", "armourId": "AS-M05", "overrideLook": "戚家军号衣钉甲+尖顶盔（通道色）", "cap": 0, "note": "区域南军主力，纪律高、抗骑强", "cardImage": ""},
            {"id": "js_m_t3_nan_chong", "name": "南军·浙兵鸟铳", "lineId": "ming_core", "tier": 3, "role": "南军火器", "factions": "江南/闽粤/湖广/川蜀明军", "armourId": "AS-M05", "overrideLook": "戚家军号衣短甲+精良鸟铳", "cap": 0, "note": "高装填精锐南兵火器", "cardImage": ""},
            {"id": "js_m_t3_nan_teng", "name": "南军·藤牌水卒", "lineId": "ming_core", "tier": 3, "role": "藤牌近战", "factions": "江南/闽粤/湖广/川蜀明军", "armourId": "AS-M04", "overrideLook": "明水军齐腰甲/藤牌短褂+斗笠", "cap": 0, "note": "高远防抗箭、耐热、林水地形强", "cardImage": ""},
            {"id": "js_m_t3_bei_qi", "name": "北军·边镇马兵", "lineId": "ming_core", "tier": 3, "role": "北军精骑", "factions": "华北/江北/西北/辽东明军", "armourId": "HRT-M11", "overrideLook": "边镇重布面甲+臂缚+明盔（通道色）", "cap": 0, "note": "区域北军主力，对抗八旗骑兵", "cardImage": ""},
            {"id": "js_m_t3_bei_sanyan", "name": "北军·三眼铳骑", "lineId": "ming_core", "tier": 3, "role": "北军火骑", "factions": "华北/江北/西北/辽东明军", "armourId": "HRT-M11", "overrideLook": "边镇布面甲+三眼铳/铁鞭", "cap": 0, "note": "近距齐射震撼+反手砸甲", "cardImage": ""},
            {"id": "js_m_t3_bei_che", "name": "北军·车营火器队", "lineId": "ming_core", "tier": 3, "role": "车营火器", "factions": "华北/江北/西北/辽东明军", "armourId": "AS-M06", "overrideLook": "神机车营短布面甲+佛郎机/鸟铳", "cap": 0, "note": "野战拒骑火力阵", "cardImage": ""},
            # 明军 T4 标营 / 家丁
            {"id": "js_m_t4_biaobu", "name": "镇标亲兵", "lineId": "ming_core", "tier": 4, "role": "重装长枪/刀盾", "factions": "明方全势力", "armourId": "HRT-M14", "overrideLook": "长身布面甲到小腿+护心镜+顿项明盔（通道色）", "cap": 0, "note": "明军常备最高战线中军", "cardImage": ""},
            {"id": "js_m_t4_biaoqi", "name": "镇标骑兵", "lineId": "ming_core", "tier": 4, "role": "冲击骑兵", "factions": "明方全势力", "armourId": "HRT-M14", "overrideLook": "长身布面甲骑兵版（通道色）", "cap": 0, "note": "标营冲击骑兵", "cardImage": ""},
            {"id": "js_m_t4_jiading_qi", "name": "家丁铁骑", "lineId": "ming_core", "tier": 4, "role": "重装冲击骑", "factions": "明方全势力", "armourId": "HRT-M07", "overrideLook": "晚明重二片甲+全铁臂缚+三角护喉+护心镜（通道色）", "cap": 0, "note": "将领私兵精锐，正面硬撼八旗", "cardImage": ""},
            {"id": "js_m_t4_pao", "name": "红夷大炮营", "lineId": "ming_core", "tier": 4, "role": "重型火炮", "factions": "明方全势力", "armourId": "AS-M06", "overrideLook": "神机炮营短甲+红夷重炮", "cap": 4, "note": "攻城与远程撕裂重骑阵", "cardImage": ""},
            # 明军 T5 势力专属
            {"id": "js_m_t5_prince", "name": "东宫侍卫 / 中兴重营", "lineId": "ming_core", "tier": 5, "role": "太子王牌", "factions": "大明太子", "armourId": "AS-M07", "overrideLook": "明御林金漆重明甲（太子专属）", "cap": 2, "note": "太子专属王牌", "cardImage": ""},
            {"id": "js_m_t5_jinyi", "name": "锦衣卫缇骑", "lineId": "ming_core", "tier": 5, "role": "天子亲骑", "factions": "弘光/称帝明势力", "armourId": "HRT-M08", "overrideLook": "飞鱼服罩甲+金饰盔", "cap": 2, "note": "称帝/弘光专属禁卫", "cardImage": ""},
            {"id": "js_m_t5_dubiao", "name": "史公督标赤心军", "lineId": "ming_core", "tier": 5, "role": "死战重步", "factions": "史可法", "armourId": "HRT-M19", "overrideLook": "青甲重步+督标旗饰", "cap": 2, "note": "扬州督标王牌，高士气不溃", "cardImage": ""},
            {"id": "js_m_t5_heihu", "name": "黑虎头军", "lineId": "ming_core", "tier": 5, "role": "铁鞭骁骑", "factions": "黄得功", "armourId": "HRT-M22", "overrideLook": "黄得功专属重甲+铁鞭", "cap": 2, "note": "黄得功王牌冲骑", "cardImage": ""},
            {"id": "js_m_t5_zheng", "name": "郑家铁人军", "lineId": "ming_core", "tier": 5, "role": "重甲斩马步", "factions": "郑芝龙/郑成功", "armourId": "AS-M04", "overrideLook": "郑氏重铁面甲+长柄斩马刀", "cap": 2, "note": "南安伯王牌重步", "cardImage": ""},
            {"id": "js_m_t5_baigan", "name": "白杆兵", "lineId": "ming_core", "tier": 5, "role": "不溃长枪", "factions": "秦良玉", "armourId": "HRT-M23", "overrideLook": "白杆兵重明甲+白蜡杆钩环枪", "cap": 2, "note": "秦良玉王牌，不溃反骑", "cardImage": ""},
            {"id": "js_m_t5_xiang", "name": "沐府战象队", "lineId": "ming_core", "tier": 5, "role": "战象冲阵", "factions": "沐天波", "armourId": "HRT-M20", "overrideLook": "滇南土兵重甲+战象", "cap": 2, "note": "黔国公王牌", "cardImage": ""},
            # 八旗线 T1-T5
            {"id": "js_q_t1_baoyi", "name": "包衣阿哈", "lineId": "qing_banner", "tier": 1, "role": "辅兵刀盾", "factions": "清廷/多尔衮", "armourId": "AS-Q01", "overrideLook": "箭衣+旗色坎肩+红缨暖帽", "cap": 0, "note": "廉价旗丁辅兵", "cardImage": ""},
            {"id": "js_q_t2_mg_qishe", "name": "蒙古八旗骑射", "lineId": "qing_banner", "tier": 2, "role": "草原骑射", "factions": "清廷/多尔衮", "armourId": "V1-mongol", "overrideLook": "蒙古袍+毛皮帽（通道色）", "cap": 0, "note": "高机动风筝游射", "cardImage": ""},
            {"id": "js_q_t2_mg_lue", "name": "蒙古八旗掠骑", "lineId": "qing_banner", "tier": 2, "role": "轻骑刀骑", "factions": "清廷/多尔衮", "armourId": "V1-mongol", "overrideLook": "蒙古袍+弯刀皮帽", "cap": 0, "note": "先锋部署侧翼袭扰", "cardImage": ""},
            {"id": "js_q_t3_bujia", "name": "八旗步甲", "lineId": "qing_banner", "tier": 3, "role": "重装枪步", "factions": "清廷/多尔衮", "armourId": "AS-Q02", "overrideLook": "标准泡钉棉甲+尖顶盔（旗色通道）", "cap": 0, "note": "八旗常备重步", "cardImage": ""},
            {"id": "js_q_t3_bushe", "name": "八旗步射", "lineId": "qing_banner", "tier": 3, "role": "披甲强弓", "factions": "清廷/多尔衮", "armourId": "AS-Q03", "overrideLook": "泡钉棉甲+清弓+高枪盔", "cap": 0, "note": "重弓近战兼备", "cardImage": ""},
            {"id": "js_q_t3_majia", "name": "八旗马甲", "lineId": "qing_banner", "tier": 3, "role": "主力冲击骑", "factions": "清廷/多尔衮", "armourId": "AS-Q02", "overrideLook": "长裙泡钉棉甲+长枪（旗色通道）", "cap": 0, "note": "满洲八旗核心主力骑", "cardImage": ""},
            {"id": "js_q_t3_qishe", "name": "骑射马甲", "lineId": "qing_banner", "tier": 3, "role": "披甲骑射", "factions": "清廷/多尔衮", "armourId": "AS-Q02", "overrideLook": "泡钉棉甲+硬弓撒袋", "cap": 0, "note": "能射能冲", "cardImage": ""},
            {"id": "js_q_t4_qianfeng", "name": "八旗前锋营", "lineId": "qing_banner", "tier": 4, "role": "精锐突骑", "factions": "清廷/多尔衮", "armourId": "AS-Q05", "overrideLook": "双层铁护肩棉甲+前锋盔", "cap": 0, "note": "高速穿插精锐", "cardImage": ""},
            {"id": "js_q_t4_baijia", "name": "白甲兵（重步）", "lineId": "qing_banner", "tier": 4, "role": "无盾重刀步", "factions": "清廷/多尔衮", "armourId": "AS-Q06", "overrideLook": "棉甲内衬铁札双层重甲", "cap": 0, "note": "正面绞肉重步王牌", "cardImage": ""},
            {"id": "js_q_t5_bayala", "name": "巴牙喇护军", "lineId": "qing_banner", "tier": 5, "role": "顶阶冲击骑", "factions": "清廷/多尔衮", "armourId": "AS-Q06", "overrideLook": "护军金饰双层重甲+貂尾长缨盔", "cap": 2, "note": "八旗最高可募王牌（另有开局老满洲专有）", "cardImage": ""},
            # 绿营/汉军线 T1-T5
            {"id": "js_g_t1_xiang", "name": "投诚降军步骑", "lineId": "qing_green", "tier": 1, "role": "降军刀/枪/弓", "factions": "清廷/吴三桂/三顺王/姜瓖", "armourId": "HRT-M13", "overrideLook": "复用明营兵甲 + 清红缨暖帽 + 白色背补", "cap": 0, "note": "明甲换帽复用，零新模成本", "cardImage": ""},
            {"id": "js_g_t2_lvying", "name": "绿营常备步骑", "lineId": "qing_green", "tier": 2, "role": "常备刀枪/鸟铳/马兵", "factions": "清廷/吴三桂/三顺王/姜瓖", "armourId": "HRT-M13", "overrideLook": "复用明营兵甲 + 清铁盔（绿营/藩镇通道色）", "cap": 0, "note": "清朝汉人常备主力", "cardImage": ""},
            {"id": "js_g_t3_hanjun", "name": "汉军八旗（乌真超哈）", "lineId": "qing_green", "tier": 3, "role": "汉军刀牌/鸟铳/红衣炮", "factions": "清廷/吴三桂/三顺王", "armourId": "AS-Q04", "overrideLook": "汉军无袖裲裆短甲+圆顶铁盔", "cap": 0, "note": "火器与重炮骨干", "cardImage": ""},
            {"id": "js_g_t4_tianyou", "name": "天佑兵 / 藩下精骑", "lineId": "qing_green", "tier": 4, "role": "精锐火铳/马兵", "factions": "三顺王/吴三桂/清廷", "armourId": "HRT-M14", "overrideLook": "复用明镇标长甲 + 清汉军盔（三顺王白底镶黑）", "cap": 0, "note": "藩下精锐中坚", "cardImage": ""},
            {"id": "js_g_t5_guanning", "name": "关宁铁骑", "lineId": "qing_green", "tier": 5, "role": "重甲冲击骑", "factions": "吴三桂", "armourId": "HRT-M05", "overrideLook": "关宁复合二片重甲+白布系肩标识", "cap": 2, "note": "平西王王牌", "cardImage": ""},
            {"id": "js_g_t5_datong", "name": "大同边骑", "lineId": "qing_green", "tier": 5, "role": "边镇骁骑", "factions": "姜瓖", "armourId": "HRT-M11", "overrideLook": "大同重布面甲+清帽", "cap": 2, "note": "大同总兵专属", "cardImage": ""},
            # 闯军线 T1-T5 (明军换皮 + 蓝色袍子 + 范阳笠)
            {"id": "js_s_t1_liumin", "name": "大顺流民步弓", "lineId": "shun_core", "tier": 1, "role": "流民枪/刀/弓", "factions": "大顺", "armourId": "V1-liumin", "overrideLook": "破短褐 + 旧蓝粗布袍 + 破毡帽", "cap": 0, "note": "低价起兵填线", "cardImage": ""},
            {"id": "js_s_t2_ying", "name": "闯营正兵（步/铳/游骑）", "lineId": "shun_core", "tier": 2, "role": "刀枪/鸟铳/游骑", "factions": "大顺", "armourId": "HRT-M13", "overrideLook": "【明甲换皮】复用明营兵甲 + 外罩蓝色/缥蓝袍子 + 范阳笠(H-SHUN-FY)", "cap": 0, "note": "大顺主力正兵，统一蓝袍+范阳笠辨识", "cardImage": ""},
            {"id": "js_s_t3_biao", "name": "大顺标营兵 / 攻城炮", "lineId": "shun_core", "tier": 3, "role": "精锐步骑/砲车", "factions": "大顺", "armourId": "HRT-M16", "overrideLook": "【明甲换皮】缴获明布面甲 + 蓝色长袍/五营腰带 + 铁盔范阳帽", "cap": 0, "note": "百战闯营骨干", "cardImage": ""},
            {"id": "js_s_t4_laoying", "name": "老营精骑", "lineId": "shun_core", "tier": 4, "role": "主力冲击骑", "factions": "大顺", "armourId": "HRT-M14", "overrideLook": "【明甲换皮】复用明镇标/家丁重甲 + 深蓝战袍披罩 + 铁范阳盔", "cap": 0, "note": "闯营铁骑核心", "cardImage": ""},
            {"id": "js_s_t5_sandu", "name": "三堵墙 / 中权亲军", "lineId": "shun_core", "tier": 5, "role": "王牌重骑/亲步", "factions": "大顺", "armourId": "HRT-M23", "overrideLook": "【明甲换皮】最齐整明重甲 + 蓝/三堵墙红白黑袍 + 精铁范阳盔", "cap": 2, "note": "大顺最高王牌", "cardImage": ""},
            # 西军线 T1-T5 (明军换皮 + 赭黄/朱碧袍子 + 包头巾)
            {"id": "js_x_t1_liumin", "name": "大西流民部众", "lineId": "xi_core", "tier": 1, "role": "流民枪/弓", "factions": "大西", "armourId": "V1-liumin", "overrideLook": "破短褐 + 包头巾", "cap": 0, "note": "与大顺共享流民底模", "cardImage": ""},
            {"id": "js_x_t2_ying", "name": "西营正兵（步/铳/马兵）", "lineId": "xi_core", "tier": 2, "role": "刀枪/鸟铳/马兵", "factions": "大西", "armourId": "HRT-M18", "overrideLook": "【明甲换皮】复用明营兵/卫所甲 + 赭黄/朱碧袍子 + 包头巾", "cap": 0, "note": "以朱碧袍+包头巾与大顺清晰区分", "cardImage": ""},
            {"id": "js_x_t3_haier", "name": "孩儿兵 / 川西步骑", "lineId": "xi_core", "tier": 3, "role": "突击步骑", "factions": "大西", "armourId": "HRT-M20", "overrideLook": "【明甲换皮】明轻中甲 + 锦绣朱碧战袍 + 包头巾", "cap": 0, "note": "凶悍突击力量", "cardImage": ""},
            {"id": "js_x_t4_laoying", "name": "西营老营 / 宿卫军", "lineId": "xi_core", "tier": 4, "role": "重步/重骑", "factions": "大西", "armourId": "HRT-M14", "overrideLook": "【明甲换皮】缴获明重甲 + 赭黄镶边战袍 + 铁盔包巾", "cap": 0, "note": "原豹韬/龙韬/鹰扬合并精简", "cardImage": ""},
            {"id": "js_x_t5_yidu", "name": "一堵墙 / 虎威宿卫", "lineId": "xi_core", "tier": 5, "role": "王牌重骑/御营", "factions": "大西", "armourId": "AS-M07", "overrideLook": "【明甲换皮】重明甲 + 赭黄蟒纹半臂战袍", "cap": 2, "note": "大西最高王牌", "cardImage": ""},
        ],
    }

    # --- 2. SHAOSONG (T1-T5, no T6, strict no-huanbi for Song) ---
    shaosong = {
        "modId": "shaosong",
        "modName": "绍宋 1127",
        "maxTier": 5,
        "rulesSummary": "统一取消 T6（原 12 支 T6 合入 T5 势力专属并限募 2 队）；宋朝全员严格禁用环臂铠；通用 T1–T4 靠阵营通道色区分势力。",
        "lines": [
            {"id": "ss_song", "name": "大宋线（严禁环臂铠）", "camp": "大宋", "shared": True, "note": "sy_s01~s06 宋制正统甲为骨干，原 T6 背嵬/驻队矢/直属甲骑并入 T5"},
            {"id": "ss_jin", "name": "大金线（签军/汉儿/女真）", "camp": "大金", "shared": True, "note": "签军→汉儿→契丹/女真轻骑→猛安谋克/拐子马→三路王牌(铁浮屠/合扎)"},
            {"id": "ss_xia", "name": "西夏线", "camp": "西夏", "shared": False, "note": "撞令郎→河西汉军/蕃骑→十二监军司/步跋→宗室冷锻→铁鹞子"},
            {"id": "ss_rebel", "name": "草莽义军线", "camp": "草莽", "shared": True, "note": "梁山泊、洞庭湖、五岭虔贼共用简化线"},
        ],
        "units": [
            # 大宋 T1-T5
            {"id": "ss_s_t1_xiang", "name": "乡兵刀/枪/县弓手", "lineId": "ss_song", "tier": 1, "role": "民兵填线", "factions": "大宋全势力", "armourId": "V06", "overrideLook": "皮围甲/粗布衣+毡兜帽（通道色）", "cap": 0, "note": "含南方土兵(V07)/峒丁(V46)/东京溃兵(V04)", "cardImage": ""},
            {"id": "ss_s_t2_xiangjun", "name": "厢军（刀盾/枪/弓/弩/游骑）", "lineId": "ss_song", "tier": 2, "role": "州郡常备", "factions": "大宋全势力", "armourId": "sy_s01", "overrideLook": "宋式半身札甲·米色软毡帽（内袖通道色）", "cap": 0, "note": "大宋基础正规军", "cardImage": ""},
            {"id": "ss_s_t3_jinjun", "name": "制式禁军步卒与甲骑", "lineId": "ss_song", "tier": 3, "role": "禁军步骑主力", "factions": "大宋全势力", "armourId": "sy_s03", "overrideLook": "宋乌锤甲·红缨铁盔（无环臂铠，袍袖通道色）", "cap": 0, "note": "步骑共享正宗乌锤甲", "cardImage": ""},
            {"id": "ss_s_t3_she", "name": "制式弓弩火器营", "lineId": "ss_song", "tier": 3, "role": "宋弩/霹雳火球", "factions": "大宋全势力", "armourId": "sy_s04", "overrideLook": "宋金漆札甲·蓝袍·宽檐铁盔（通道色）", "cap": 0, "note": "宋军远程与早期火器", "cardImage": ""},
            {"id": "ss_s_t3_shuishi", "name": "区域特色（江南水师/西北蕃骑/山地义军）", "lineId": "ss_song", "tier": 3, "role": "战区特色兵", "factions": "按东南/关西/两河陕洛开放", "armourId": "purchase_m04", "overrideLook": "水师(purchase_m04) / 西北蕃骑(sy_y05) / 太行陕洛(ym_cw_wuh_048)", "cap": 0, "note": "每战区 1 支特色，不扩新大线", "cardImage": ""},
            {"id": "ss_s_t4_buren", "name": "御营步人重甲（枪/刀盾/长斧）", "lineId": "ss_song", "tier": 4, "role": "重甲步兵", "factions": "大宋核心与主力", "armourId": "sy_s02", "overrideLook": "宋步人甲·红缨护面盔（通道色）", "cap": 0, "note": "宋军硬抗铁浮屠的重步铁壁", "cardImage": ""},
            {"id": "ss_s_t4_shenbi", "name": "御营神臂强弩 / 军器监重器", "lineId": "ss_song", "tier": 4, "role": "破甲强弩/配重炮", "factions": "大宋核心与主力", "armourId": "sy_s05", "overrideLook": "宋背嵬山字甲·羽缘宽翅尖盔（器械用 ym_wh_tgr_031）", "cap": 0, "note": "三百步洞穿重札", "cardImage": ""},
            {"id": "ss_s_t5_banzhi", "name": "御前班直 / 铜面背嵬 / 摧偏军 / 背嵬长斧", "lineId": "ss_song", "tier": 5, "role": "行在王牌（原T6合入）", "factions": "行在（赵玖）", "armourId": "sy_s06", "overrideLook": "班直 sy_s06；韩家 ym_cw_ue_154；张家 ym_cw_wuh_030；赤心骑 purchase_m07", "cap": 2, "note": "限募 2 队，全部无环臂铠", "cardImage": ""},
            {"id": "ss_s_t5_yue", "name": "岳家背嵬甲骑 / 麻扎刀死士", "lineId": "ss_song", "tier": 5, "role": "东京王牌（原T6合入）", "factions": "东京留守司（宗泽/岳飞）", "armourId": "ym_cw_ue_084", "overrideLook": "甲骑 ym_cw_ue_084；麻扎死士 sy_s02", "cap": 2, "note": "郾城破铁浮屠王牌", "cardImage": ""},
            {"id": "ss_s_t5_guanxi", "name": "老西军驻队矢 / 骑军直属甲骑", "lineId": "ss_song", "tier": 5, "role": "关西王牌（原T6合入）", "factions": "关西（曲端/吴玠）", "armourId": "purchase_m08", "overrideLook": "曲端 purchase_m08；驻队矢 sy_s02；刘錡 ym_wh_tgr_021", "cap": 2, "note": "关西最高精锐", "cardImage": ""},
            {"id": "ss_s_t5_bazi", "name": "王彦八字军 / 陕洛砥柱死士 / 江宁精兵", "lineId": "ss_song", "tier": 5, "role": "主力势力王牌", "factions": "两河 / 陕洛 / 东南", "armourId": "ym_cw_ue_055", "overrideLook": "八字军 ym_cw_ue_055；砥柱 sy_s02；东南 ym_cw_ue_116", "cap": 2, "note": "主力可玩宋势力各 1 支招牌", "cardImage": ""},
            # 大金 T1-T5
            {"id": "ss_j_t1_qian", "name": "签军枪弓 / 阿里喜", "lineId": "ss_jin", "tier": 1, "role": "炮灰辅兵", "factions": "大金全势力", "armourId": "V03", "overrideLook": "灰褐粗布衣/皮甲", "cap": 0, "note": "填壕耗箭", "cardImage": ""},
            {"id": "ss_j_t2_haner", "name": "汉儿军 / 渤海猛安 / 齐军", "lineId": "ss_jin", "tier": 2, "role": "常备步弩", "factions": "大金全势力/伪齐", "armourId": "purchase_m05", "overrideLook": "汉儿 purchase_m05；渤海/齐 ym_cw_wuh_025（通道色）", "cap": 0, "note": "金军承压步兵底座", "cardImage": ""},
            {"id": "ss_j_t3_qi", "name": "契丹乣军 / 女真轻骑与弓骑", "lineId": "ss_jin", "tier": 3, "role": "机动骑射", "factions": "大金全势力", "armourId": "sy_l07", "overrideLook": "契丹 sy_l07；女真轻/弓骑 sy_y01（通道色）", "cap": 0, "note": "反复冲击与车轮射骑", "cardImage": ""},
            {"id": "ss_j_t4_mouke", "name": "谋克步战甲士 / 猛安重箭 / 拐子马", "lineId": "ss_jin", "tier": 4, "role": "女真主力精锐", "factions": "大金核心三路", "armourId": "ym_cw_ue_033", "overrideLook": "谋克 ym_cw_ue_033；拐子马 ym_cw_wuh_028；炮营 ym_cw_ue_162", "cap": 0, "note": "金军决战中坚", "cardImage": ""},
            {"id": "ss_j_t5_tiefutu", "name": "铁浮屠", "lineId": "ss_jin", "tier": 5, "role": "东路王牌（原T6合入）", "factions": "金·东路军（完颜兀术）", "armourId": "sy_j08", "overrideLook": "铁浮图塑形胸甲·尖顶锁子护面", "cap": 2, "note": "全游戏最高护甲冲击重骑", "cardImage": ""},
            {"id": "ss_j_t5_hezha", "name": "合扎猛安铁骑 / 国主重弓 / 西朝廷合扎", "lineId": "ss_jin", "tier": 5, "role": "国主/西路王牌（原T6合入）", "factions": "大金国主 / 金·西路军", "armourId": "ym_cw_wuh_052", "overrideLook": "国主合扎 ym_cw_wuh_052 / 重弓 ym_cw_wuh_027；西路 ym_wh_tgr_072 / 娄室 ym_cw_wuh_060", "cap": 2, "note": "金廷与粘罕专属王牌", "cardImage": ""},
            # 西夏 T1-T5
            {"id": "ss_x_t1_bu", "name": "撞令郎 / 步跋杂兵", "lineId": "ss_xia", "tier": 1, "role": "先行炮灰", "factions": "西夏/横山", "armourId": "V54", "overrideLook": "方格皮甲·毛边披肩·高皮帽", "cap": 0, "note": "西夏炮灰", "cardImage": ""},
            {"id": "ss_x_t2_han", "name": "河西汉军 / 蕃部轻骑", "lineId": "ss_xia", "tier": 2, "role": "常备步骑", "factions": "西夏/横山", "armourId": "ym_cw_ue_166", "overrideLook": "河西步 ym_cw_ue_166；蕃骑 sy_y02", "cap": 0, "note": "守城与机动", "cardImage": ""},
            {"id": "ss_x_t3_jian", "name": "十二监军司正兵 / 步跋精锐", "lineId": "ss_xia", "tier": 3, "role": "党项正兵/山地", "factions": "西夏/横山", "armourId": "sy_x09", "overrideLook": "步跋 sy_x09 西夏瘊子甲；监军司 ym_wh_extra_045", "cap": 0, "note": "西夏中坚主力", "cardImage": ""},
            {"id": "ss_x_t4_cold", "name": "嵬名宗室冷锻军 / 金牌御卫", "lineId": "ss_xia", "tier": 4, "role": "精锐步骑", "factions": "西夏", "armourId": "ym_cw_ue_091", "overrideLook": "ym_cw_ue_091 / ym_cw_ue_181", "cap": 0, "note": "高阶精锐", "cardImage": ""},
            {"id": "ss_x_t5_tieyao", "name": "铁鹞子", "lineId": "ss_xia", "tier": 5, "role": "西夏王牌（原T6合入）", "factions": "西夏（李乾顺）", "armourId": "sy_y03", "overrideLook": "冷锻铁网重甲·面具盔锁子护颈", "cap": 2, "note": "西夏镇国重骑", "cardImage": ""},
            # 草莽 T1-T5
            {"id": "ss_r_t1_min", "name": "梁山渔民 / 洞庭乡社兵", "lineId": "ss_rebel", "tier": 1, "role": "草莽民兵", "factions": "梁山泊/洞庭湖/五岭", "armourId": "V02", "overrideLook": "破袍包巾/山民装", "cap": 0, "note": "水泊山寨基础兵", "cardImage": ""},
            {"id": "ss_r_t2_hao", "name": "水泊好汉 / 天大圣信众", "lineId": "ss_rebel", "tier": 2, "role": "近战搏杀", "factions": "梁山泊/洞庭湖", "armourId": "V05", "overrideLook": "皮围裙/双斧好汉", "cap": 0, "note": "近战凶悍", "cardImage": ""},
            {"id": "ss_r_t3_shui", "name": "水寨大矛手 / 楼船水手", "lineId": "ss_rebel", "tier": 3, "role": "水战中坚", "factions": "梁山泊/洞庭湖", "armourId": "purchase_m04", "overrideLook": "水军齐腰甲/铆钉皮胸甲", "cap": 0, "note": "水陆两栖骨干", "cardImage": ""},
            {"id": "ss_r_t4_zan", "name": "簪花亲兵 / 水寨死士", "lineId": "ss_rebel", "tier": 5, "role": "草莽王牌", "factions": "梁山泊/洞庭湖", "armourId": "ym_cw_ue_128", "overrideLook": "灰黑短札精甲（不溃）", "cap": 2, "note": "头领亲卫", "cardImage": ""},
        ],
    }

    # --- 3. YUANMO (T1-T5, no T6, strict anti-Han-armour for Mongol units!) ---
    yuanmo = {
        "modId": "yuanmo",
        "modName": "元末 1360",
        "maxTier": 5,
        "rulesSummary": "统一取消 T6（原 12 支 T6 合入 T5 势力专属并限募）；【硬红线】元军蒙古部队严禁使用中国味道浓的甲（明光甲/山文甲/汉风龙肩凤翅盔），全部改用纯草原/锁甲/铁网面具甲。",
        "lines": [
            {"id": "ym_han_south", "name": "南方汉人 / 红巾起义线", "camp": "南方汉人/红巾", "shared": True, "note": "朱、陈、张、韩、明、方、何共用 T1–T4（通道色区分），T5 各家专属"},
            {"id": "ym_yuan_han", "name": "蒙元·北方汉军线", "camp": "大元/汉军", "shared": True, "note": "汉军军户、城守、北方义兵、关陕边军（穿元制汉甲）"},
            {"id": "ym_yuan_mongol", "name": "蒙元·蒙古与色目线（严禁汉风甲）", "camp": "大元/蒙古", "shared": True, "note": "仅限 sy_y01~y05、sy_j08、purchase_m07、ym_cw_ue_006、ym_cw_wuh_025/028 等草原/锁甲"},
            {"id": "ym_sw", "name": "西南大理 / 土司线", "camp": "西南", "shared": True, "note": "大理段氏与云南土军"},
        ],
        "units": [
            # 南方汉人/红巾 T1-T5
            {"id": "ym_s_t1_lev", "name": "乡兵 / 红巾营军（刀/枪/弓）", "lineId": "ym_han_south", "tier": 1, "role": "起义填线", "factions": "南方全势力", "armourId": "ym_cw_ue_014", "overrideLook": "乡兵 ym_cw_ue_014；红巾 V16 红包巾皮甲（通道色）", "cap": 0, "note": "前期廉价人海", "cardImage": ""},
            {"id": "ym_s_t2_gar", "name": "城守军 / 汉地制式步弩与红巾旧卒", "lineId": "ym_han_south", "tier": 2, "role": "常备步弩", "factions": "南方全势力", "armourId": "sy_s01", "overrideLook": "城守 sy_s01；汉地步 sy_s03；旧卒 ym_cw_ue_162（通道色）", "cap": 0, "note": "南方常备战线骨干", "cardImage": ""},
            {"id": "ym_s_t3_reg", "name": "区域战兵 / 楼船水师 / 元末初火器", "lineId": "ym_han_south", "tier": 3, "role": "水师/火器/回回砲", "factions": "按江淮/江海/巴蜀/岭南开放", "armourId": "purchase_m04", "overrideLook": "水师 purchase_m04；火器 V08；器械 ym_wh_tgr_031；江淮 ym_cw_ue_048", "cap": 0, "note": "区域特色与早期火药", "cardImage": ""},
            {"id": "ym_s_t4_heavy", "name": "中原步人重甲 / 江南神臂强弩 / 淮西骑营", "lineId": "ym_han_south", "tier": 4, "role": "精锐重步/强弩/重骑", "factions": "南方核心与主力", "armourId": "sy_s02", "overrideLook": "重步 sy_s02；强弩 sy_s05；骑营 purchase_m02 / ym_cw_ue_040", "cap": 0, "note": "汉人政权高级精锐", "cardImage": ""},
            {"id": "ym_s_t5_zhu", "name": "帐前虎士 / 淮西骁骑", "lineId": "ym_han_south", "tier": 5, "role": "朱元璋王牌（原T6合入）", "factions": "朱元璋", "armourId": "ym_cw_ue_181", "overrideLook": "金鳞红边甲·双翅红缨盔（汉风华甲）", "cap": 2, "note": "大明御前双王牌", "cardImage": ""},
            {"id": "ym_s_t5_chen", "name": "陈氏铁卫 / 楼船强弩卫", "lineId": "ym_han_south", "tier": 5, "role": "陈友谅王牌（原T6合入）", "factions": "陈友谅", "armourId": "ym_cw_wuh_030", "overrideLook": "铁卫 ym_cw_ue_179；楼船强弩 ym_cw_wuh_030", "cap": 2, "note": "大汉水陆双王牌", "cardImage": ""},
            {"id": "ym_s_t5_zhang", "name": "平江铁卫 / 平江劲弩", "lineId": "ym_han_south", "tier": 5, "role": "张士诚王牌（原T6合入）", "factions": "张士诚", "armourId": "ym_cw_ue_091", "overrideLook": "白银鱼鳞长身甲·金龙肩", "cap": 2, "note": "吴王守城点杀双王牌", "cardImage": ""},
            {"id": "ym_s_t5_other", "name": "龙凤护军 / 青山卫 / 浙东跳荡 / 岭海藤盾", "lineId": "ym_han_south", "tier": 5, "role": "南方主力王牌", "factions": "韩林儿/明玉珍/方国珍/何真", "armourId": "sy_s06", "overrideLook": "韩 sy_s06；明 ym_cw_wuh_008；方 ym_cw_ue_033；何 V47", "cap": 2, "note": "南方主力各 1 支招牌", "cardImage": ""},
            # 蒙元·北方汉军 T1-T4
            {"id": "ym_yh_t1_lev", "name": "北方乡兵", "lineId": "ym_yuan_han", "tier": 1, "role": "民兵填线", "factions": "元廷/察罕/孛罗/李/张/陈友定", "armourId": "ym_cw_ue_014", "overrideLook": "灰衣毛领布衣（通道色）", "cap": 0, "note": "州县基础兵", "cardImage": ""},
            {"id": "ym_yh_t2_junhu", "name": "汉军军户（刀牌/长枪/弩/汉骑）", "lineId": "ym_yuan_han", "tier": 2, "role": "军户常备", "factions": "元廷/北方军阀", "armourId": "purchase_m05", "overrideLook": "蓝袖褐垂帘尖盔札甲（通道色）", "cap": 0, "note": "元朝北方常备汉军", "cardImage": ""},
            {"id": "ym_yh_t3_bian", "name": "北方义兵弓弩 / 关陕边军", "lineId": "ym_yuan_han", "tier": 3, "role": "中原/关陇主力", "factions": "察罕/李思齐/张良弼/元廷", "armourId": "sy_s04", "overrideLook": "北方义兵 sy_s04；关陕 ym_wh_extra_045（通道色）", "cap": 0, "note": "北方步弩支柱", "cardImage": ""},
            {"id": "ym_yh_t5_shaan", "name": "凤翔骁骑 / 关中铁壁 / 亦思巴奚锁甲卫", "lineId": "ym_yuan_han", "tier": 5, "role": "北方/港市军阀专属", "factions": "李思齐/张良弼/泉州亦思巴奚", "armourId": "sy_x09", "overrideLook": "李 sy_x09；张 ym_cw_ue_055；泉州 purchase_m07 锁子甲", "cap": 2, "note": "军阀专属王牌", "cardImage": ""},
            # 蒙元·蒙古与色目线 T1-T5 (严格 0 汉风明光/山文/龙肩!)
            {"id": "ym_mg_t1_mumin", "name": "蒙古牧民骑射", "lineId": "ym_yuan_mongol", "tier": 1, "role": "轻装弓骑", "factions": "元廷/察罕/孛罗/梁王", "armourId": "sy_y04", "overrideLook": "纯蒙古羊皮袄 + 毛皮风帽（0 汉风）", "cap": 0, "note": "廉价草原骑射", "cardImage": ""},
            {"id": "ym_mg_t2_youqi", "name": "蒙古游骑 / 草原弓骑", "lineId": "ym_yuan_mongol", "tier": 2, "role": "主力游射骑", "factions": "元廷/察罕/孛罗/梁王", "armourId": "sy_y01", "overrideLook": "蒙古镶铁皮甲 + 毛边皮帽（0 汉风，通道色）", "cap": 0, "note": "风筝控场主力", "cardImage": ""},
            {"id": "ym_mg_t3_tamma", "name": "探马赤重骑（弓骑/枪骑）", "lineId": "ym_yuan_mongol", "tier": 3, "role": "披甲草原骑", "factions": "元廷/察罕/孛罗/梁王", "armourId": "sy_y02", "overrideLook": "蒙古镶钉皮甲·护心镜·尖顶红缨盔（0 汉风）", "cap": 0, "note": "探马赤主力，云南梁王蒙骑亦限用 sy_y01/y02/y05", "cardImage": ""},
            {"id": "ym_mg_t4_semu", "name": "色目锁甲诸军 / 北廷重骑", "lineId": "ym_yuan_mongol", "tier": 4, "role": "色目锁甲/具装骑", "factions": "元廷/察罕/孛罗", "armourId": "purchase_m07", "overrideLook": "色目 purchase_m07 锁子甲；北廷重骑 sy_j08 / ym_cw_wuh_028 锁子兜鍪（0 汉风）", "cap": 0, "note": "阿速/钦察锁甲军与草原重甲", "cardImage": ""},
            {"id": "ym_mg_t5_keshig", "name": "怯薛宿卫（弓骑/亲骑/枪骑）", "lineId": "ym_yuan_mongol", "tier": 5, "role": "元廷王牌（原T6合入）", "factions": "元廷", "armourId": "sy_y03", "overrideLook": "【去汉风修正】纯蒙古铁网重甲·面具盔锁子护颈（禁用原汉风金冠紫缨）", "cap": 2, "note": "大元怯薛三骑，纯草原帝王重甲", "cardImage": ""},
            {"id": "ym_mg_t5_shiwei", "name": "大元侍卫亲军", "lineId": "ym_yuan_mongol", "tier": 5, "role": "元廷中军禁卫", "factions": "元廷", "armourId": "ym_cw_ue_006", "overrideLook": "黑甲白皮毛领（草原寒地侍卫风，禁用汉风龙肩）", "cap": 2, "note": "元廷精锐步弩卫队", "cardImage": ""},
            {"id": "ym_mg_t5_chahan", "name": "河南铁骑 / 扩廓亲军铁骑", "lineId": "ym_yuan_mongol", "tier": 5, "role": "察罕王牌（原T6合入）", "factions": "察罕帖木儿", "armourId": "sy_j08", "overrideLook": "【去汉风修正】尖顶锁子护面重甲 sy_j08 / 锁子兜帽分片札甲 ym_cw_wuh_025", "cap": 2, "note": "中原铁骑双绝", "cardImage": ""},
            {"id": "ym_mg_t5_boluo", "name": "大同铁骑", "lineId": "ym_yuan_mongol", "tier": 5, "role": "孛罗王牌（原T6合入）", "factions": "孛罗帖木儿", "armourId": "ym_cw_wuh_028", "overrideLook": "【去汉风修正】银灰锁子兜鍪长身重甲（硬撞碾压型）", "cap": 2, "note": "塞外重甲铁骑", "cardImage": ""},
            # 西南
            {"id": "ym_sw_t2_tu", "name": "西南土军 / 寸白军", "lineId": "ym_sw", "tier": 2, "role": "山地藤甲步弓", "factions": "大理段氏/云南梁王", "armourId": "V49", "overrideLook": "全身藤甲/竹片甲", "cap": 0, "note": "山地不减速", "cardImage": ""},
            {"id": "ym_sw_t5_duan", "name": "段氏苍山亲兵 / 白蛮战象", "lineId": "ym_sw", "tier": 5, "role": "大理专属王牌", "factions": "大理段氏", "armourId": "ym_cw_ue_154", "overrideLook": "大理褐金鳞甲凤翅盔 / 战象队", "cap": 2, "note": "段氏南诏传统华甲", "cardImage": ""},
        ],
    }

    # --- 4. FRONTIER (Shared T1-T3 for all 3 mods) ---
    frontier = {
        "modId": "frontier",
        "modName": "外藩四文化（三作通用 T1–T3）",
        "maxTier": 3,
        "rulesSummary": "蒙古游牧、朝鲜/高丽、日本、东南亚四文化圈统一仅做 T1–T3 三档极简线，通道染色区分具体外藩小国，不设 T4/T5。",
        "lines": [
            {"id": "fr_mongol", "name": "蒙古游牧线（T1–T3）", "camp": "蒙古", "shared": True, "note": "全草原甲，严禁汉风"},
            {"id": "fr_korea", "name": "朝鲜 / 高丽线（T1–T3）", "camp": "朝鲜", "shared": True, "note": "10城体量配套"},
            {"id": "fr_japan", "name": "日本列岛线（T1–T3）", "camp": "日本", "shared": True, "note": "20城体量配套"},
            {"id": "fr_seasia", "name": "东南亚诸国线（T1–T3）", "camp": "东南亚", "shared": True, "note": "20城越/占/真腊/暹/缅共用"},
        ],
        "units": [
            {"id": "fr_mg_t1", "name": "牧民弓骑 / 部落轻骑", "lineId": "fr_mongol", "tier": 1, "role": "草原征发骑", "factions": "漠北/漠南诸部", "armourId": "sy_y04", "overrideLook": "蒙古羊皮袄", "cap": 0, "note": "T1 游射", "cardImage": ""},
            {"id": "fr_mg_t2", "name": "常备蒙古骑射 / 草原刀骑", "lineId": "fr_mongol", "tier": 2, "role": "草原常备骑", "factions": "漠北/漠南诸部", "armourId": "sy_y01", "overrideLook": "蒙古镶铁皮甲+皮帽", "cap": 0, "note": "T2 主力", "cardImage": ""},
            {"id": "fr_mg_t3", "name": "那可儿披甲重骑", "lineId": "fr_mongol", "tier": 3, "role": "汗庭重骑上限", "factions": "漠北/漠南诸部", "armourId": "sy_y02", "overrideLook": "镶钉皮甲/铁网甲(sy_y03)", "cap": 2, "note": "T3 精锐上限", "cardImage": ""},
            {"id": "fr_kr_t1", "name": "州县枪兵 / 乡弓手", "lineId": "fr_korea", "tier": 1, "role": "地方征发", "factions": "高丽/朝鲜", "armourId": "V06", "overrideLook": "朝鲜外藩轻甲（M2TW池）", "cap": 0, "note": "T1 守城", "cardImage": ""},
            {"id": "fr_kr_t2", "name": "朝鲜刀盾 / 劲弩（甲申为火绳枪）", "lineId": "fr_korea", "tier": 2, "role": "常备步射", "factions": "高丽/朝鲜", "armourId": "sy_s01", "overrideLook": "朝鲜外藩中札甲（M2TW池）", "cap": 0, "note": "T2 主力", "cardImage": ""},
            {"id": "fr_kr_t3", "name": "东北面甲骑 / 忠勇卫", "lineId": "fr_korea", "tier": 3, "role": "王京精锐", "factions": "高丽/朝鲜", "armourId": "sy_l07", "overrideLook": "朝鲜重札甲（M2TW池）", "cap": 2, "note": "T3 精锐上限", "cardImage": ""},
            {"id": "fr_jp_t1", "name": "足轻长枪 / 足轻弓手", "lineId": "fr_japan", "tier": 1, "role": "足轻征发", "factions": "日本诸势力", "armourId": "V07", "overrideLook": "日本足轻具足+阵笠（M2TW池）", "cap": 0, "note": "T1 主力填线", "cardImage": ""},
            {"id": "fr_jp_t2", "name": "徒武者 / 铁炮足轻（甲申）或野伏弓", "lineId": "fr_japan", "tier": 2, "role": "常备武士/火器", "factions": "日本诸势力", "armourId": "V21", "overrideLook": "胴丸武士甲（M2TW池）", "cap": 0, "note": "T2 核心", "cardImage": ""},
            {"id": "fr_jp_t3", "name": "骑马武士 / 藩士精锐", "lineId": "fr_japan", "tier": 3, "role": "大铠武士", "factions": "日本诸势力", "armourId": "purchase_m02", "overrideLook": "大铠武士（M2TW池）", "cap": 2, "note": "T3 精锐上限", "cardImage": ""},
            {"id": "fr_sa_t1", "name": "南洋乡兵矛手 / 山林弓手", "lineId": "fr_seasia", "tier": 1, "role": "部民征发", "factions": "越/占/真腊/暹/缅", "armourId": "V50", "overrideLook": "东南亚短褂轻装（M2TW池）", "cap": 0, "note": "T1 填线", "cardImage": ""},
            {"id": "fr_sa_t2", "name": "王军刀盾 / 劲弩（甲申为火绳枪）/ 水兵", "lineId": "fr_seasia", "tier": 2, "role": "常备主力", "factions": "越/占/真腊/暹/缅", "armourId": "V46", "overrideLook": "藤甲/王军皮甲（M2TW池）", "cap": 0, "note": "T2 主力", "cardImage": ""},
            {"id": "fr_sa_t3", "name": "王家近卫步兵 / 战象队", "lineId": "fr_seasia", "tier": 3, "role": "精锐近卫/战象", "factions": "越/占/真腊/暹/缅", "armourId": "V49", "overrideLook": "王家华甲 + 战象模板（限募）", "cap": 2, "note": "T3 精锐上限", "cardImage": ""},
        ],
    }

    write_json("units_jiashen.json", jiashen)
    write_json("units_shaosong.json", shaosong)
    write_json("units_yuanmo.json", yuanmo)
    write_json("units_frontier.json", frontier)
    write_json("gallery.json", {"version": "v1", "items": []})


if __name__ == "__main__":
    seed_config_and_permissions()
    seed_plan()
    seed_map_regions()
    seed_armours()
    seed_units()
    print("ALL SEED DATA GENERATED SUCCESSFULLY.")
