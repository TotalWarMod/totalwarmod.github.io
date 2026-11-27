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

# 10 armours + 4 shields from `10个模型 4个盾牌.rar` (verified against live packs!) + 8 real 3D cannon models in jiashen_v3_models.pack
PACK_NEW_MODELS = [
    # --- 5 Armours ALREADY IN jiashen_v3_models.pack ---
    {
        "id": "dyzz_jy", "name": "东宫鎏金山文龙甲（10模型包·已入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（已入包）", "realism": "historical", "armourClass": "明式鎏金山文鳞甲",
        "weight": "heavy", "helmet": "明式红缨金翅凤盔",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack → dyzz/jy/dyzz_jy.wsmodel（包内部）",
        "note": "来源：10个模型 4个盾牌.rar（已入甲申模型包）。赤红锦袍衬全身鎏金山文鳞甲配金翅盔，专配东宫太子亲军与朱慈烺。",
        "imgFile": "dyzz_jy.webp",
    },
    {
        "id": "dyzz_drj", "name": "明末亮银板胸铁人甲（10模型包·已入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（已入包）", "realism": "historical", "armourClass": "明式亮银板胸札甲",
        "weight": "heavy", "helmet": "明式亮银高顶尖盔",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack → dyzz/drj/dyzz_drj.wsmodel（包内部）",
        "note": "来源：10个模型 4个盾牌.rar（已入甲申模型包）。亮银板胸甲配白铁札裙与银顶尖盔，专配郑芝龙/郑成功铁人军与海卒精锐。",
        "imgFile": "dyzz_drj.webp",
    },
    {
        "id": "dyzz_gnj", "name": "关宁军明黄布面重甲（10模型包·已入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（已入包）", "realism": "historical", "armourClass": "明式明黄布面甲",
        "weight": "heavy", "helmet": "明式红缨铁尖盔",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack → dyzz/gnj/dyzz_gnj.wsmodel（包内部）",
        "note": "来源：10个模型 4个盾牌.rar（已入甲申模型包）。明黄布面钉甲配护心镜与红缨盔，专配关宁铁骑、关宁车营与吴三桂部。",
        "imgFile": "dyzz_gnj.webp",
    },
    {
        "id": "dyzz_jd", "name": "家丁素黑布面长甲（10模型包·已入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（已入包）", "realism": "historical", "armourClass": "明式素黑布面罩甲",
        "weight": "medium", "helmet": "明式红缨银尖盔",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack → dyzz/jd/jd.wsmodel（包内部）",
        "note": "来源：10个模型 4个盾牌.rar（已入甲申模型包）。素黑布面长甲配五彩织边与红缨明盔，适配明镇标家丁、刘泽清、左良玉精锐。",
        "imgFile": "dyzz_jd.webp",
    },
    {
        "id": "dyzz_gj", "name": "明式白银全身札甲（10模型包·已入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（已入包）", "realism": "historical", "armourClass": "明式白银全札甲",
        "weight": "heavy", "helmet": "明式白银高顶尖盔",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack → dyzz/mx1/dyzz_gj.wsmodel（包内部）",
        "note": "来源：10个模型 4个盾牌.rar（已入甲申模型包）。全身写实白银札甲配银尖盔，适配高杰老营、史可法督标等核心明将亲军。",
        "imgFile": "dyzz_gj.webp",
    },
    # --- 5 Armours NOT YET IN PACK (暂未入包 · 找大猷要!) ---
    {
        "id": "dyzz_jyw", "name": "锦衣卫红蟒飞鱼罩甲（10模型包·暂未入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（暂未入包·找大猷要）", "realism": "historical", "armourClass": "明式黑铁罩甲/飞鱼服",
        "weight": "medium", "helmet": "锦衣卫乌纱帽",
        "locationType": "external_url", "status": "in_progress",
        "packLocation": "暂未入包 · 找大猷要（10个模型 4个盾牌.rar → dyzz/jyw/dyzz_jyw.wsmodel）",
        "note": "来源：10个模型 4个盾牌.rar · 经核查尚未打入游戏 pack，源文件请找大猷要！黑铁罩甲配赤红鎏金飞鱼曳撒，专配大明锦衣卫与天子御营。",
        "imgFile": "dyzz_jyw.webp",
    },
    {
        "id": "dyzz_jyw_jj", "name": "锦衣卫将领双翅金盔飞鱼重甲（10模型包·暂未入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（暂未入包·找大猷要）", "realism": "historical", "armourClass": "明式将官飞鱼重甲",
        "weight": "heavy", "helmet": "明式双翅鎏金将官盔",
        "locationType": "external_url", "status": "in_progress",
        "packLocation": "暂未入包 · 找大猷要（10个模型 4个盾牌.rar → dyzz/jyw/dyzz_jyw_jj.wsmodel）",
        "note": "来源：10个模型 4个盾牌.rar · 经核查尚未打入游戏 pack，源文件请找大猷要！双翅金盔配黑甲龙肩红蟒裙，专配锦衣卫指挥使/大明将官。",
        "imgFile": "dyzz_jyw_jj.webp",
    },
    {
        "id": "dyzz_ly", "name": "清军绿营白袍棉布甲（10模型包·暂未入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（暂未入包·找大猷要）", "realism": "historical", "armourClass": "清式白袍棉甲",
        "weight": "light", "helmet": "清式红顶毡帽",
        "locationType": "external_url", "status": "in_progress",
        "packLocation": "暂未入包 · 找大猷要（10个模型 4个盾牌.rar → dyzz/qing/ly/dyzz_ly.wsmodel）",
        "note": "来源：10个模型 4个盾牌.rar · 经核查尚未打入游戏 pack，源文件请找大猷要！白袍布面甲配红顶毡帽，专配清军绿营常备步兵。",
        "imgFile": "dyzz_ly.webp",
    },
    {
        "id": "dyzz_dsly", "name": "大顺老营黑白罩甲圆笠（10模型包·暂未入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（暂未入包·找大猷要）", "realism": "historical", "armourClass": "明末义军罩甲",
        "weight": "medium", "helmet": "大顺大檐黑笠红缨",
        "locationType": "external_url", "status": "in_progress",
        "packLocation": "暂未入包 · 找大猷要（10个模型 4个盾牌.rar → dyzz/shu/dsly/dyzz_dsly.wsmodel）",
        "note": "来源：10个模型 4个盾牌.rar · 经核查尚未打入游戏 pack，源文件请找大猷要！白袍黑布罩甲配黑笠红缨，专配李自成大顺老营与三堵墙亲军。",
        "imgFile": "dyzz_dsly.webp",
    },
    {
        "id": "dyzz_dxly", "name": "大西老营白巾蓝钉罩甲（10模型包·暂未入包）", "modScope": "jiashen",
        "category": "10模型4盾牌包（暂未入包·找大猷要）", "realism": "historical", "armourClass": "明末西营罩甲铁臂",
        "weight": "medium", "helmet": "大西白包头巾",
        "locationType": "external_url", "status": "in_progress",
        "packLocation": "暂未入包 · 找大猷要（10个模型 4个盾牌.rar → dyzz/xi/dxly/dyzz_dxly.wsmodel）",
        "note": "来源：10个模型 4个盾牌.rar · 经核查尚未打入游戏 pack，源文件请找大猷要！白头巾配蓝布铁钉罩甲与单侧铁护臂，专配张献忠大西老营与宿卫。",
        "imgFile": "dyzz_dxly.webp",
    },
    # --- 4 Shields ALREADY IN ALL THREE PACKS ---
    {
        "id": "dyzz_dp", "name": "华夏盾牌·玄黑虎头长盾（4盾牌包·三作已入包）", "modScope": "shared",
        "category": "10模型4盾牌包（华夏盾牌·已入包）", "realism": "historical", "armourClass": "华夏步骑长盾",
        "weight": "medium", "helmet": "实体盾牌（weapon_3）",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack / shaosong_models.pack / yuanmo_models.pack → dyzz/wq/dp/dyzz_dp.wsmodel",
        "note": "来源：10个模型 4个盾牌.rar（已转 3K 原生材质并全部入包甲申/绍宋/元末）。玄黑木纹虎头长盾。",
        "imgFile": "dyzz_dp.webp",
    },
    {
        "id": "dyzz_dp1", "name": "华夏盾牌·赤白王字虎纹盾（4盾牌包·三作已入包）", "modScope": "shared",
        "category": "10模型4盾牌包（华夏盾牌·已入包）", "realism": "historical", "armourClass": "华夏步骑长盾",
        "weight": "medium", "helmet": "实体盾牌（weapon_3）",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack / shaosong_models.pack / yuanmo_models.pack → dyzz/wq/dp/dyzz_dp1.wsmodel",
        "note": "来源：10个模型 4个盾牌.rar（已转 3K 原生材质并全部入包甲申/绍宋/元末）。赤白祥云王字猛虎长盾。",
        "imgFile": "dyzz_dp1.webp",
    },
    {
        "id": "dyzz_dp2", "name": "华夏盾牌·青金狻猊长方盾（4盾牌包·三作已入包）", "modScope": "shared",
        "category": "10模型4盾牌包（华夏盾牌·已入包）", "realism": "historical", "armourClass": "华夏步骑长盾",
        "weight": "medium", "helmet": "实体盾牌（weapon_3）",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack / shaosong_models.pack / yuanmo_models.pack → dyzz/wq/dp/dyzz_dp2.wsmodel",
        "note": "来源：10个模型 4个盾牌.rar（已转 3K 原生材质并全部入包甲申/绍宋/元末）。深褐底青金狻猊纹长方盾。",
        "imgFile": "dyzz_dp2.webp",
    },
    {
        "id": "dyzz_dp3", "name": "华夏盾牌·朱焰青狮长方盾（4盾牌包·三作已入包）", "modScope": "shared",
        "category": "10模型4盾牌包（华夏盾牌·已入包）", "realism": "historical", "armourClass": "华夏步骑长盾",
        "weight": "medium", "helmet": "实体盾牌（weapon_3）",
        "locationType": "in_pack", "status": "done",
        "packLocation": "jiashen_v3_models.pack / shaosong_models.pack / yuanmo_models.pack → dyzz/wq/dp/dyzz_dp3.wsmodel",
        "note": "来源：10个模型 4个盾牌.rar（已转 3K 原生材质并全部入包甲申/绍宋/元末）。朱红烈焰青狮纹长方盾。",
        "imgFile": "dyzz_dp3.webp",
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
    wh_man_path = HUB / "scripts/weapons_and_heads_manifest.json"
    wh_man = json.loads(wh_man_path.read_text("utf-8")) if wh_man_path.exists() else {"weapons": [], "hero_heads": []}
    preserve = (
        {m["imgFile"] for m in PACK_NEW_MODELS}
        | {w["imgFile"] for w in wh_man.get("weapons", [])}
        | {h["imgFile"] for h in wh_man.get("hero_heads", [])}
    )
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
        m_type = "weapon" if (m["id"].startswith("cannon_") or m["id"].startswith("dyzz_dp")) else "troop"
        assets.append({
            "id": m["id"],
            "name": m["name"],
            "assetType": m_type,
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
            "locationType": m.get("locationType", "in_pack"),
            "packLocation": m["packLocation"],
            "externalUrl": m.get("externalUrl", ""),
            "extractCode": m.get("extractCode", ""),
            "fileFormat": "RMV2 + DDS + WSMODEL",
            "status": m.get("status", "done"),
            "note": m["note"],
            "screenshots": [
                {
                    "id": f"scr_{m['id']}",
                    "url": f"./uploads/assets/{m['imgFile']}",
                    "rawUrl": "",
                    "repoPath": f"public/uploads/assets/{m['imgFile']}",
                    "caption": f"{m['name']}（3D RMV2/DDS 精确贴图渲染）",
                    "category": "armour_preview",
                    "uploadedBy": "WhileBug",
                    "uploadedAt": "2026-11-27",
                    "width": 200,
                    "height": 260,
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
            "assetType": "troop",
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

    # Append pack 3D weapons (firearms + bows)
    for w_item in wh_man.get("weapons", []):
        if w_item["id"] in seen:
            continue
        img_path = ASSET_IMG_DIR / w_item["imgFile"]
        size_kb = max(1, round(img_path.stat().st_size / 1024)) if img_path.exists() else 2
        seen.add(w_item["id"])
        assets.append({
            "id": w_item["id"],
            "name": w_item["name"],
            "assetType": "weapon",
            "modScope": w_item["modScope"],
            "category": w_item["category"],
            "realism": "historical",
            "armourClass": "武器模",
            "weight": "medium",
            "helmet": "",
            "colours": "实机贴图原色",
            "channelMaskNote": "",
            "hasHuanbi": False,
            "banMongolHanStyle": False,
            "locationType": "in_pack",
            "packLocation": w_item["packLocation"],
            "externalUrl": "",
            "extractCode": "",
            "fileFormat": "RMV2 + DDS + WSMODEL",
            "status": "done",
            "note": w_item["note"],
            "screenshots": [{
                "id": f"scr_{w_item['id']}",
                "url": f"./uploads/assets/{w_item['imgFile']}",
                "rawUrl": "",
                "repoPath": f"public/uploads/assets/{w_item['imgFile']}",
                "caption": f"{w_item['name']}（包内 3D 武器实机渲染）",
                "category": "weapon_preview",
                "uploadedBy": "WhileBug",
                "uploadedAt": "2026-11-27",
                "width": 160,
                "height": 160,
                "sizeKB": size_kb,
            }],
            "uploadedBy": "WhileBug",
            "updatedAt": "2026-11-27",
        })

    # Append pack 3D special hero heads (185 named heads across Jiashen/Shaosong/Yuanmo; status in_progress for head-body stitching QA)
    for h_item in wh_man.get("hero_heads", []):
        if h_item["id"] in seen:
            continue
        img_path = ASSET_IMG_DIR / h_item["imgFile"]
        size_kb = max(1, round(img_path.stat().st_size / 1024)) if img_path.exists() else 2
        seen.add(h_item["id"])
        assets.append({
            "id": h_item["id"],
            "name": h_item["name"],
            "assetType": "hero_head",
            "modScope": h_item["modScope"],
            "category": h_item["category"],
            "realism": "historical",
            "armourClass": "特殊名将头模",
            "weight": "light",
            "helmet": "专属头盔/冠帽",
            "colours": "实机贴图原色",
            "channelMaskNote": "",
            "hasHuanbi": False,
            "banMongolHanStyle": False,
            "locationType": "in_pack",
            "packLocation": h_item["packLocation"],
            "externalUrl": "",
            "extractCode": "",
            "fileFormat": "RMV2 + DDS + WSMODEL",
            "status": "in_progress",
            "note": h_item["note"],
            "screenshots": [{
                "id": f"scr_{h_item['id']}",
                "url": f"./uploads/assets/{h_item['imgFile']}",
                "rawUrl": "",
                "repoPath": f"public/uploads/assets/{h_item['imgFile']}",
                "caption": f"{h_item['name']}（pack 内已有 3D 头模，待核查头身拼接）",
                "category": "hero_head_preview",
                "uploadedBy": "WhileBug",
                "uploadedAt": "2026-11-27",
                "width": 144,
                "height": 168,
                "sizeKB": size_kb,
            }],
            "uploadedBy": "WhileBug",
            "updatedAt": "2026-11-27",
        })

    out = {"version": "2.3", "assets": assets}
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
    add_sub("js_sl_ming_yuying", "js_ming_core", "大明天子御营与锦衣卫（称帝公用 T4–T5）", "弘光 / 东宫太子（称帝解锁）", "dyzz_jyw", "in_progress", "采用 10模型4盾牌包·锦衣卫红蟒飞鱼罩甲（dyzz_jyw，暂未入包需找大猷要；待接入 pack 后标完成）", [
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
    add_sub("js_sl_green_std", "js_qing_green", "投诚降军与绿营常备小线（T1–T2）", "清廷 / 多尔衮 / 吴三桂 / 三顺王 / 姜瓖", "dyzz_ly", "in_progress", "采用 10模型4盾牌包·清军绿营白袍棉布甲（dyzz_ly，暂未入包需找大猷要）", [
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
    add_sub("js_sl_p_lizicheng", "js_shun", "李自成（大顺老营与中权亲军）个人小线（T3–T5）", "大顺（李自成）", "dyzz_dsly", "in_progress", "采用 10模型4盾牌包·大顺老营黑白罩甲圆笠（dyzz_dsly，暂未入包需找大猷要）", [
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
    add_sub("js_sl_p_zhangxianzhong", "js_xi", "张献忠（西营老营与一堵墙宿卫）个人小线（T3–T5）", "大西（张献忠）", "dyzz_dxly", "in_progress", "采用 10模型4盾牌包·大西老营白巾蓝钉罩甲（dyzz_dxly，暂未入包需找大猷要）", [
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


# ==================== 2. SHAOSONG 1127 (CLEARED — DESIGN RULES & HANDOFF SPEC) ====================

def build_shaosong(asset_ids: set[str]):
    out = {
        "modId": "shaosong",
        "modName": "绍宋 1127",
        "maxTier": 5,
        "rulesSummary": "绍宋 1127 兵种表已清空，等待专职兵种设计同学认领并按下方规范从头规划；主策划 WhileBug 专注负责甲申 1644 兵种线。",
        "majorLines": [],
        "subLines": [],
        "units": [],
        "playableFactions": [],
        "designGuide": {
            "title": "绍宋 1127 · 兵种线设计规范与专人接管指南",
            "statusBadge": "待专人接管设计 · TASK-13",
            "ownerNote": "分工说明：WhileBug 专注负责「甲申 1644」兵种线；「绍宋 1127」将由专职团队成员在分工页认领 TASK-13 后独立主导兵种设计与数值平衡（支持多人组队协作）。兵种 3D 建模由建模组配合推进，与数值/兵种设计分开管理。",
            "summary": "为避免沿用旧草案束缚后续设计，本页已清空全部旧兵种表，保留完整的兵种线设计硬性规则、势力体量红线与史实甲胄规范，方便负责同学直接按高标准重做。",
            "relatedTaskId": "TASK-13",
            "rules": [
                {
                    "heading": "一、可玩势力兵种总数红线（强制核对）",
                    "points": [
                        "核心可玩势力（如行在赵玖、东京留守司岳飞/宗泽、大金国主/东路/西路、西夏等）：实际可招募兵种总数必须控制在 35–40 种。",
                        "普通可玩势力（如关西老西军、韩世忠、张俊、刘锜、王彦八字军、梁山泊、洞庭湖等）：实际可招募兵种总数必须控制在 30–35 种。",
                        "兵种按 T1（填线/乡兵）→ T2（厢军/常备）→ T3（禁军/精锐）→ T4（御营/名将主力）→ T5（限募王牌/亲卫）五档阶梯清晰拉齐，避免同质化凑数。"
                    ]
                },
                {
                    "heading": "二、大线 → 小线 → 个人专属小线层级结构",
                    "points": [
                        "按「大线路（如大宋常备、大宋火器抛石、大宋诸帅个人线、大金线、西夏线、外藩四文化线）」→「小线路」→「具体兵种」三级组织，不在首页一次性堆砌全表。",
                        "重要历史名将与割据势力的个人专属小线必须「一人一线独立成线」，绝不与其他将领混放在同一条小线里（如岳家军、韩世忠、刘锜、吴玠老西军、王彦八字军、梁山、洞庭各自独立）。",
                        "每个阵营需包含常备主干线 + 地域/战区特色线 + 器械/早期火器专精线 + 个人专属小线。"
                    ]
                },
                {
                    "heading": "三、宋金夏特色器械与早期火器多样性要求",
                    "points": [
                        "两宋与金夏是冷热兵器交替高峰期，远程器械与早期火器不可单一化，需清晰区分战术定位。",
                        "参考类型：大宋旋风轻炮、七梢配重重炮、床子弩/八牛弩、霹雳炮、突火枪/梨花枪、震天雷/猛火油柜；大金抛石炮车、女真重床弩、铁火炮；西夏泼喜军（骆驼旋风炮）等。",
                        "强弩体系（如神臂弓、克敌弓、老西军驻队矢）需通过射程、破甲与装填节奏拉开梯度，突出步弩克骑的宋军特色。"
                    ]
                },
                {
                    "heading": "四、兵种必填字段与数值/词条规范",
                    "points": [
                        "每个兵种必须明确填写：T1–T5 等级、兵种定位、可招募势力、限募数量（cap）、11 项核心战斗数值（人数、招募费、维护费、护甲、近攻、近防、冲锋、士气、盾挡%、远伤、射程）。",
                        "必须为每个兵种配置清晰的中文战术词条（如：高破甲强弩、反制大型冲锋、盾墙抗箭、撼山难、重骑全力击退等）与可用阵型（枪墙、盾墙、楔形冲锋阵等）。",
                        "切忌直接套用原版三国兵种数值微调，需围绕「宋重步强弩 vs 金重骑铁浮屠/拐子马 vs 夏冷锻铁鹞子」构建真实克制闭环。"
                    ]
                },
                {
                    "heading": "五、史实写实甲胄红线（与建模组对齐）",
                    "points": [
                        "大宋全线严禁出现环臂铠！宋式步人甲（sy_s02）、乌锤甲等写实宋甲仅用于绍宋时代，绝不混用明末甲胄或魔幻战锤浮夸甲。",
                        "金军、西夏与辽/契丹/漠北外藩需保持鲜明民族服饰与甲胄特征，资产库中已收录 14 套宋元金辽夏写实历史甲胄及 4 面华夏盾牌可供直接选用。",
                        "如现有资产库缺少某条小线的写实甲胄，小线先留空并在「建模与验收板块」提出需求，由建模师先上传至「建模资产库」再回来绑定。"
                    ]
                },
                {
                    "heading": "六、团队协作与提交流程",
                    "points": [
                        "第 1 步：前往「团队分工」→「兵种设计与数值平衡板块」，找到 TASK-13 点击「加入协作」（支持多位策划一起讨论设计）。",
                        "第 2 步：在本页规范指导下拟定大线、小线、势力编成核对表与全兵种数值/词条清单。",
                        "第 3 步：需要新增或替换 3D 兵模时，在「兵种建模板块」协同建模师，先将模型截图与位置录入「建模资产库」，最后统一导入进本页并在 3.1 版本整合测试。"
                    ]
                }
            ]
        }
    }
    (DATA / "units_shaosong.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return 0, 0, 0


# ==================== 3. YUANMO 1360 (CLEARED — DESIGN RULES & HANDOFF SPEC) ====================

def build_yuanmo(asset_ids: set[str]):
    out = {
        "modId": "yuanmo",
        "modName": "元末 1360",
        "maxTier": 5,
        "rulesSummary": "元末 1360 兵种表已清空，等待专职兵种设计同学认领并按下方规范从头规划；主策划 WhileBug 专注负责甲申 1644 兵种线。",
        "majorLines": [],
        "subLines": [],
        "units": [],
        "playableFactions": [],
        "designGuide": {
            "title": "元末 1360 · 兵种线设计规范与专人接管指南",
            "statusBadge": "待专人接管设计 · TASK-14",
            "ownerNote": "分工说明：WhileBug 专注负责「甲申 1644」兵种线；「元末 1360」将由专职团队成员在分工页认领 TASK-14 后独立主导兵种设计与数值平衡（支持多人组队协作）。兵种 3D 建模由建模组配合推进，与数值/兵种设计分开管理。",
            "summary": "为避免沿用旧草案束缚后续设计，本页已清空全部旧兵种表，保留完整的元末兵种线设计规则、群雄配额红线与蒙元/红巾史实甲胄规范，方便负责同学按高标准重新构建。",
            "relatedTaskId": "TASK-14",
            "rules": [
                {
                    "heading": "一、可玩势力兵种总数红线（强制核对）",
                    "points": [
                        "核心可玩势力（如朱元璋吴国公、陈友谅大汉、张士诚大周、元廷大都、察罕帖木儿/王保保）：实际可招募兵种总数必须控制在 35–40 种。",
                        "普通可玩势力（如韩林儿安丰宋、明玉珍大夏、方国珍、陈友定、何真、孛罗帖木儿、李思齐、张良弼、泉州亦思巴奚、云南梁王、大理段氏等）：实际可招募兵种总数必须控制在 30–35 种。",
                        "严格按 T1（乡勇/民兵）→ T2（红巾/汉军常备）→ T3（战区精锐/水师/边骑）→ T4（亲军/精甲）→ T5（限募王牌）五档梯次拉开差距。"
                    ]
                },
                {
                    "heading": "二、大线 → 小线 → 个人专属小线层级结构",
                    "points": [
                        "按「大线路（南方红巾常备、江淮水师、元末早期火器火炮、南方群雄个人线、蒙元与色目线、北方汉军军阀线、西南与外藩四文化线）」→「小线路」→「具体兵种」三级分层展示。",
                        "元末群雄林立，每一家主要势力的特色亲军都必须「独立个人小线」，严禁把朱元璋、陈友谅、张士诚、方国珍、王保保、李思齐等混在一条线里。",
                        "兼顾江南水战（鄱阳湖楼船/水手刀牌）与中原/漠北骑战（探马赤/怯薛/河南铁骑）的战区差异化体验。"
                    ]
                },
                {
                    "heading": "三、元末早期火器与多样火炮规范",
                    "points": [
                        "1360 元末正是中国火铳由早期手铳向明初制式铜炮爆发演进的关键时代，火器与火炮必须多样且贴合史实。",
                        "参考类型：手把铜火铳、多管火筒、火箭/火球掷弹、碗口铳（近防霰弹）、洪武早期铜炮、攻城大将军铜铳；蒙元侧保留回回配重重砲、色目火器工匠营与草原轻炮。",
                        "早期火铳射程与装填需区别于晚明鸟铳（射程偏近但近距破甲与士气震慑极强），避免照搬 1644 明末火绳枪数值。"
                    ]
                },
                {
                    "heading": "四、兵种必填字段与数值/词条规范",
                    "points": [
                        "每个兵种必须填写完整 11 项核心战斗数值（人数、招募费、维护费、护甲、近攻、近防、冲锋、士气、盾挡%、远伤、射程）、限募上限（cap）与 T1–T5 分级。",
                        "为每个兵种设计辨识度高的中文词条（如：水战适应、早期火药惊骇、红巾狂热、铁骑穿插、反骑拒马等）和阵型组合。",
                        "重构「南方重步+早期火铳+水师 vs 蒙元高机动骑射+怯薛重骑+回回砲」的阵营对称/非对称平衡，不再直接沿用原版三国模板。"
                    ]
                },
                {
                    "heading": "五、史实写实甲胄红线（蒙古色目严禁汉风甲！）",
                    "points": [
                        "铁律：蒙元蒙古线与色目线（怯薛、阿速卫、钦察卫、探马赤、亦思巴奚等）严禁穿戴汉风明光甲、山文甲或晚明罩甲！",
                        "南方红巾群雄（朱元璋/陈友谅/张士诚等）以元末明初写实札甲、布面甲、红巾短甲为主，严禁魔幻浮夸战锤甲或低质中二兽面甲。",
                        "「建模资产库」已盘点 14 套宋元金辽夏写实历史甲胄、外藩草原/色目甲胄及 4 面华夏盾牌，缺模小线可先留空并交建模组按需补制。"
                    ]
                },
                {
                    "heading": "六、团队协作与提交流程",
                    "points": [
                        "第 1 步：前往「团队分工」→「兵种设计与数值平衡板块」，找到 TASK-14 点击「加入协作」（支持多人组队共同设计）。",
                        "第 2 步：按本规范设计各势力大线、小线、个人专属小线及 T1–T5 数值词条表。",
                        "第 3 步：将需新建的 3D 兵模需求同步给「建模与验收板块」，建模师先在「建模资产库」上传截图与模型路径，最后统一导入本页并纳入 3.1 版本测试。"
                    ]
                }
            ]
        }
    }
    (DATA / "units_yuanmo.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return 0, 0, 0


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
