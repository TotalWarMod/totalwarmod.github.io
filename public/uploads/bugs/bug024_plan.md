# BUG-024 解决方案：全兵种按档位重定 + 骑兵远防

- 对应 Bug：BUG-024「绍宋所有骑兵数据异常（主要是防御力）」，含并入的 BUG-019；同根因覆盖步兵、器械、战象（可关联 BUG-005、TASK-13）
- 修复 PR：https://github.com/TotalWarMod/Mod-Shaosong/pull/1（文中的代码与脚本路径都在 Mod-Shaosong 仓库）
- 核对对象：工坊 `shaosong.pack`（3846533247，2026-11-29 版）、`v4_pipeline/shaosong_roster_v4.json`、原版 `database.pack`
- 状态：生成器已改；附本地热修补丁；**尚未重跑完整生成器、未重出正式包**
- 配套明细：同目录 `bug024_plan.tsv`（357 个兵种、1218 项改动，由 `hotfixes/bug024_legacy_unit_stats/make_plan_tsv.py` 从生成器离线输出生成）

## 一、问题出在哪

1. **包里的数值就是名册里的设计值。** 567 个兵种的护甲、近防与名册逐个比对，0 处不一致，不是打包出错。
2. **旧版沿用的兵种没有按档位定数值。** `gen_shaosong_v4.py` 里新建兵种走 `make_unit()`，全部等于档位基准 `TIER_DEFAULTS`；旧版兵种走 `upgrade_existing_unit()`，数值从旧数据原样照抄，大多是原版三国底版的值。结果有的远低于档位（拐子马 T5 近防 12、铁浮屠 T6 近防 20），有的远高于档位（中条山弓手 T3 近防 30）。
3. **档位基准表让弓手比同档冲击骑更会格挡。** 三国全战的「近战防御」是格挡近战攻击的概率。原表里 T5 弓手 34% 对冲击骑 30%，T6 44% 对 38%。实测背嵬甲骑被中条山弓手围住后打不过，就是这两点叠加。
4. **骑兵远程减伤照搬底版。** 原版只给「土」系马刀骑设了 50%，于是 42 个轻骑 50%，铁浮屠等重骑反而 0%。

## 二、规则

- **双向按档位重定**：护甲、近防、士气、造价、维护一律等于本档 `TIER_DEFAULTS`，高的压下来，低的抬上去（第一步曾是「只抬不降」，已被取代）。名册写明「甲薄」「无甲」「不披甲」「甲不重」等的兵种，护甲低于档位时保持原值。
- **远程兵近防取同档近战兵的一半**：远程步兵 T1～T6 为 7/12/16/21/26/30（原 8/12/16/24/34/44），弓骑为 7/9/13/17/21/25（原 10/14/20/28/36/42）。改后同档弓手的近防不超过冲击骑。
- **T5、T6 冲击骑近防上调**：T6 38→48（向原版最强冲击骑羽林枪骑的 48 看齐），T5 30→36（保留档位梯度）。
- **骑兵冲锋**：与新建骑兵同一规则，近战骑上限 240、弓骑上限 140，再补到档位下限；冲击骑只有下限。
- **骑兵远程减伤按档位**：T1 20%、T2 25%、T3 30%、T4 35%、T5 40%、T6 50%，全部骑兵（含弓骑）适用。
- **神臂弓、克敌弓**：四种弹丸的对骑兵加成 52→150，只有这一箭打得重，普通弓手不沾光。
- **换兵器（19 个旧版兵种）**：换成同档同类新建兵种已在用的兵器（14 个远程、3 个近战同款升级），弹药数不动；背嵬甲骑、铁鹞子带骑牌，单手枪换精锐款（8+30，原 7+24）。
- **T4 以上换精锐款兵器**：T4 及以上的近战兵种（弓弩手、器械营的佩刀除外），同款兵器有精锐款就换精锐款，例如单刃刀 25+8→30+10、单手枪 7+24→8+30、戟 25+25→28+28、斧 →精锐斧；共 51 个兵种（`ELITE_MELEE`）。
- **冲击骑冲撞伤害**：原版普通兵器的冲撞伤害都是 0，冲锋时一个骑手只能砍到一个人。T3～T6 冲击骑换成兵器副本（`ud3_chg<人数>_<原兵器>`），冲锋撞进人群时每匹马对沿途撞到的 1/2/3/4 人各造成一次伤害，冷却 10 秒；副本只改冲撞两项，其余不变。共 51 个兵种、12 种兵器副本，由编译器与热修脚本按规则生成（不进明细）。
- **不动**：兵器本身的伤害数值、人数、技能、属性。

档位基准（护甲 / 近防 / 士气 / 造价 / 维护，骑兵另列冲锋下限）：

| 兵类 | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|
| 近战步 `inf_mel` | 16 / 14 / 22 / 360 / 95 | 24 / 24 / 29 / 540 / 140 | 32 / 32 / 36 / 740 / 190 | 45 / 42 / 44 / 960 / 245 | 53 / 52 / 54 / 1250 / 315 | 60 / 60 / 66 / 1750 / 440 |
| 枪兵 `inf_spr` | 16 / 12 / 22 / 360 / 95 | 24 / 20 / 29 / 540 / 140 | 32 / 26 / 36 / 740 / 190 | 45 / 36 / 44 / 960 / 245 | 53 / 46 / 54 / 1250 / 315 | 60 / 56 / 66 / 1700 / 430 |
| 长枪 `inf_pik` | 16 / 10 / 22 / 350 / 90 | 24 / 16 / 28 / 520 / 135 | 32 / 24 / 35 / 720 / 185 | 45 / 32 / 43 / 940 / 240 | 53 / 42 / 52 / 1220 / 310 | 60 / 52 / 64 / 1680 / 425 |
| 远程步 `inf_mis` | 7 / 7 / 20 / 300 / 80 | 20 / 12 / 26 / 480 / 125 | 26 / 16 / 33 / 680 / 175 | 32 / 21 / 41 / 900 / 230 | 45 / 26 / 50 / 1180 / 300 | 53 / 30 / 62 / 1620 / 410 |
| 近战骑 `cav_mel` | 16 / 14 / 24 / 560 / 145 / 冲100 | 24 / 18 / 30 / 760 / 195 / 冲140 | 32 / 26 / 38 / 980 / 250 / 冲170 | 45 / 34 / 46 / 1260 / 320 / 冲195 | 53 / 42 / 54 / 1600 / 405 / 冲220 | 62 / 50 / 66 / 2150 / 540 / 冲250 |
| 冲击骑 `cav_shk` | 16 / 10 / 24 / 580 / 150 / 冲150 | 24 / 12 / 30 / 780 / 200 / 冲200 | 32 / 18 / 38 / 1020 / 260 / 冲240 | 45 / 24 / 46 / 1320 / 335 / 冲280 | 53 / 36 / 54 / 1680 / 425 / 冲320 | 62 / 48 / 68 / 2300 / 580 / 冲380 |
| 弓骑 `cav_mis` | 12 / 7 / 22 / 480 / 125 / 冲50 | 20 / 9 / 28 / 700 / 180 / 冲65 | 26 / 13 / 36 / 940 / 240 / 冲85 | 32 / 17 / 44 / 1220 / 310 / 冲105 | 45 / 21 / 52 / 1560 / 395 / 冲120 | 53 / 25 / 64 / 2050 / 515 / 冲135 |
| 器械 `art_siege` | — | — | 20 / 10 / 28 / 820 / 210 | 26 / 12 / 34 / 1180 / 300 | — | — |
| 战象 `elph` | — | — | 20 / 10 / 36 / 1250 / 320 | 32 / 14 / 44 / 1580 / 400 | — | — |

## 三、影响面

357 个兵种有改动：骑兵 119 个、近战步兵 139 个、远程步兵 91 个、器械与战象 8 个。护甲或近防变化 8 以上的有 117 个。

| 项目 | 上调 | 下调 |
|---|---|---|
| 护甲 | 111 | 68 |
| 近防 | 153 | 145 |
| 冲锋 | 30 | 0 |
| 士气 | 86 | 98 |
| 造价 | 104 | 123 |
| 维护 | 82 | 148 |
| 近战兵器 | 换 56 | |
| 远程兵器 | 换 14 | |

骑兵远程减伤（154 个）、神臂克敌加成（4 种弹丸）与冲击骑冲撞兵器（51 个兵种）不在上表与明细里，由热修脚本与编译器按规则直接处理。

## 四、调整清单

格式「现值→建议值」（现值是工坊包的值），空格表示不动。每组内按 金 → 宋 → 西夏 → 周边、档位从高到低排列。


### 骑兵（119 个）

**护甲或近防变化 8 以上**（48 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 合扎猛安铁骑 | `shaosong_jin_hezha_tieqi` | T6 冲击骑 |  | 38→48 |  |  |  |  |  |  |
| 金 | 西朝廷合扎铁骑 | `shaosong_xilu_tieqi` | T6 冲击骑 |  | 38→48 |  |  |  |  |  |  |
| 金 | 铁浮屠 | `shaosong_tiefutu` | T6 冲击骑 |  | 20→48 | 287→380 | 54→68 | 1875→2300 | 500→580 |  |  |
| 金 | 女真射雕手 | `shaosong_gz_shediao` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 金 | 娄室重箭游骑 | `shaosong_xilu_youqi` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 金 | 拐子马轻翼骑 | `shaosong_guaizi_qingyi` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 金 | 铁浮屠护翼弓骑 | `shaosong_dl_tft_gongqi` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 金 | 拐子马 | `shaosong_guaizima` | T5 冲击骑 | 45→53 | 12→36 | 226→320 | 46→54 | 1350→1680 | 360→425 | 近战 3k_main_unit_2h250_polearm_ji → 3k_main_unit_2h250_polearm_ji_elite |  |
| 金 | 东路军披甲弓骑 | `shaosong_dl_gongqi` | T4 弓骑 |  | 28→17 |  |  |  |  |  |  |
| 金 | 娄室重甲弓骑 | `shaosong_xl_ls_gongqi` | T4 弓骑 |  | 28→17 |  |  |  |  |  |  |
| 金 | 猛安重箭骑 | `shaosong_mengan_zhongjian` | T4 弓骑 | 45→32 | 6→17 | 84→105 | 38→44 | 1050→1220 | 281→310 | 远程 3k_main_unit_bow_wooden_composite → ud3_mw_yinggong |  |
| 金 | 女真弓骑 | `shaosong_nvzhen_gongqi` | T2 弓骑 | 26→20 | 18→9 |  | 34→28 | 850→700 | 185→180 |  |  |
| 金 | 契丹骑 | `shaosong_qidanqi` | T2 冲击骑 | 26→24 | 25→12 |  | 34→30 | 850→780 | 227→200 |  |  |
| 宋 | 背嵬甲骑 | `shaosong_yue_beiwei` | T6 冲击骑 | 53→62 | 28→48 | 260→380 | 54→68 | 1800→2300 | 480→580 | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 铜面背嵬骑 | `shaosong_tongmian` | T6 冲击骑 | 53→62 | 30→48 | 281→380 | 54→68 | 1700→2300 | 453→580 |  |  |
| 宋 | 骑军直属甲骑 | `shaosong_qijun_zhishu` | T6 冲击骑 | 53→62 |  |  | 54→68 | 1950→2300 | 520→580 |  |  |
| 宋 | 赤心骑 | `shaosong_chixin` | T5 近战骑 | 45→53 | 28→42 | 200→220 | 46→54 | 1350→1600 | 294→405 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 岳家背嵬弓骑 | `shaosong_yue_gongqi` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 宋 | 曲端直属弓骑 | `shaosong_quduan_gongqi` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 宋 | 赤心游射骑 | `shaosong_chixin_gongqi` | T5 弓骑 |  | 36→21 |  |  |  |  |  |  |
| 宋 | 亲兵第二指挥 | `shaosong_liuqi_qinbing` | T5 冲击骑 |  | 12→36 | 256→320 | 49→54 | 1350→1680 | 360→425 | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite | 护甲按设计低于档位（名册：甲薄） |
| 宋 | 御营甲骑 | `shaosong_yuying_jiaqi` | T5 冲击骑 |  | 12→36 | 250→320 | 46→54 | 1350→1680 | 297→425 |  |  |
| 宋 | 选锋突骑 | `shaosong_yuying_tuqi` | T4 近战骑 | 32→45 | 22→34 | 165→195 | 38→46 | 1050→1260 | 297→320 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 八字军弓骑 | `shaosong_bazi_gongqi` | T4 弓骑 |  | 28→17 |  |  |  |  |  |  |
| 宋 | 西军铁甲弓骑 | `shaosong_xijun_gongqi` | T4 弓骑 |  | 28→17 |  |  |  |  |  |  |
| 宋 | 辽东赤心探马 | `shaosong_chixin_tanma` | T4 弓骑 |  | 28→17 |  |  |  |  |  |  |
| 宋 | 西军马军 | `shaosong_xijun_maqi` | T3 冲击骑 |  | 8→18 | 215→240 | 32→38 | 800→1020 | 231→260 |  |  |
| 宋 | 厢军游骑 | `shaosong_xiangjun_youqi` | T2 近战骑 | 25→24 | 9→18 |  | 34→30 | 850→760 | 227→195 |  |  |
| 宋 | 蕃骑 | `shaosong_fan_qi` | T2 近战骑 | 25→24 | 32→18 |  | 34→30 | 850→760 | 227→195 |  |  |
| 宋 | 蕃部弓骑 | `shaosong_fan_gongqi` | T2 弓骑 | 26→20 | 32→9 |  | 31→28 | 850→700 | 227→180 |  |  |
| 西夏 | 铁鹞子 | `shaosong_tieyaozi` | T6 冲击骑 | 53→62 | 20→48 | 262→380 | 54→68 | 1800→2300 | 480→580 | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 西夏 | 铁鹞护军 | `shaosong_xia_hujun` | T4 近战骑 | 32→45 | 19→34 | 156→195 | 38→46 | 1200→1260 |  | 近战 3k_main_unit_1h095_sword_double_edge → 3k_main_unit_1h095_sword_double_edge_elite |  |
| 西夏 | 嵬名重弓骑 | `shaosong_xia_zhonggongqi` | T4 弓骑 | 45→32 | 6→17 | 84→105 | 38→44 | 1050→1220 | 281→310 | 远程 3k_main_unit_bow_wooden_composite → 3k_main_unit_bow_long_siyah_horn |  |
| 西夏 | 擒生军重弓骑 | `shaosong_xia_qs_gongqi` | T4 弓骑 |  | 28→17 |  |  |  |  |  |  |
| 西夏 | 党项弓骑 | `shaosong_xia_gongqi` | T3 弓骑 |  | 32→13 |  | 32→36 | 900→940 |  |  |  |
| 西夏 | 捉生军 | `shaosong_xia_zhuosheng` | T3 冲击骑 |  | 10→18 |  | 32→38 | 1100→1020 | 293→260 |  | 护甲按设计低于档位（名册：甲不重） |
| 西夏 | 蕃部骑兵 | `shaosong_xia_fanqi` | T2 近战骑 | 25→24 | 32→18 |  | 34→30 | 850→760 | 227→195 |  |  |
| 周边 | 坂东精骑 | `ssf_wa_bando_jingqi` | T4 弓骑 | 40→32 | 32→17 |  | 46→44 | 1250→1220 | 330→310 |  |  |
| 周边 | 大铠骑射武者 | `ssf_wa_dayoroi` | T4 弓骑 | 42→32 | 20→17 | 84→105 |  | 1200→1220 | 320→310 |  |  |
| 周边 | 乞颜神射手 | `ssf_mengwu_shenshe` | T3 弓骑 | 28→26 | 24→13 |  |  | 1000→940 | 265→240 |  |  |
| 周边 | 古拉姆弓骑 | `ssf_tujue_ghulam_gong` | T3 弓骑 | 30→26 | 30→13 |  | 38→36 | 1080→940 | 285→240 |  |  |
| 周边 | 坂东骑射 | `ssf_wa_bando_qishe` | T3 弓骑 | 30→26 | 24→13 |  | 38→36 | 1000→940 | 265→240 |  |  |
| 周边 | 骑马武者 | `ssf_wa_qima_wuzhe` | T3 弓骑 | 30→26 | 26→13 |  | 38→36 | 1000→940 | 265→240 |  |  |
| 周边 | 金山甲骑 | `ssf_naiman_jiaqi` | T3 冲击骑 |  | 26→18 | 232→240 |  | 1080→1020 | 285→260 |  |  |
| 周边 | 长刀骑兵 | `shaosong_changdao_qi` | T3 冲击骑 |  | 32→18 |  | 34→38 | 1100→1020 | 293→260 |  |  |
| 周边 | 突厥弓骑 | `ssf_tujue_gongqi` | T2 弓骑 | 22→20 | 24→9 |  | 32→28 | 840→700 | 225→180 |  |  |
| 周边 | 突厥游骑 | `ssf_tujue_youqi` | T2 冲击骑 |  | 20→12 |  | 32→30 | 820→780 | 215→200 |  |  |
| 周边 | 牧民弓骑 | `ssf_mumin_gongqi` | T1 弓骑 | 20→12 | 12→7 |  | 20→22 | 450→480 | 120→125 |  |  |


**其余**（71 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 东路军冲锋长枪骑 | `shaosong_dl_chongfengqi` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 金 | 兀术拐子精骑 | `shaosong_dl_guaizijing` | T5 冲击骑 |  | 30→36 |  |  |  |  | 近战 3k_main_unit_2h250_polearm_ji → 3k_main_unit_2h250_polearm_ji_elite |  |
| 金 | 合扎先锋轻骑 | `shaosong_gz_hz_qingqi` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 金 | 河东铁骑先锋 | `shaosong_xilu_hedongqi` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 金 | 西朝廷铁骑副队 | `shaosong_xl_hz_fudui` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 金 | 铁浮屠预备铁骑 | `shaosong_dl_tft_yubei` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 金 | 上京合扎马军 | `shaosong_gz_hz_maqi` | T4 近战骑 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 金 | 上京宗室轻骑 | `shaosong_gz_zongshiqi` | T4 冲击骑 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 金 | 契丹亲骑 | `shaosong_jin_qidan_guard` | T3 近战骑 | 26→32 | 19→26 | 156→170 | 32→38 | 1100→980 | 293→250 |  |  |
| 金 | 奚骑 | `shaosong_xiqi` | T2 弓骑 | 26→20 | 6→9 | 56→65 | 26→28 | 720→700 | 190→180 |  |  |
| 金 | 娄室前哨轻骑 | `shaosong_xl_ls_qingqi` | T2 弓骑 |  | 14→9 |  |  |  |  |  |  |
| 金 | 白山完颜猎骑 | `shaosong_gz_lieqi` | T2 弓骑 |  | 14→9 |  |  |  |  |  |  |
| 金 | 女真轻骑 | `shaosong_nvzhen_qingqi` | T2 冲击骑 | 26→24 | 8→12 |  | 34→30 | 850→780 | 227→200 |  |  |
| 宋 | 制置司亲卫马军 | `shaosong_dn_maqi` | T5 近战骑 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 岳家游奕轻骑 | `shaosong_yue_youyi` | T5 近战骑 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 韩家背嵬轻骑 | `shaosong_hanjia_qingqi` | T5 近战骑 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 岳家背嵬枪骑 | `shaosong_yue_qiangqi` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 宋 | 楚王铁骑卫队 | `shaosong_dt_tieqi` | T5 冲击骑 |  | 30→36 |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 陕州死战甲骑 | `shaosong_sl_jiaqi` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 宋 | 绿林精锐突骑 | `shaosong_cm_jingqi` | T4 冲击骑 |  |  |  |  |  |  | 近战 3k_main_unit_2h250_polearm_ji → 3k_main_unit_2h250_polearm_ji_elite |  |
| 宋 | 党项轻骑 | `shaosong_dangxiang_qing` | T3 近战骑 |  | 32→26 |  | 40→38 | 1100→980 | 293→250 |  |  |
| 宋 | 党项弓骑 | `shaosong_dangxiang_gongqi` | T3 弓骑 | 32→26 | 15→13 |  | 40→36 | 923→940 | 203→240 | 远程 3k_main_unit_bow_wooden_composite → 3k_main_unit_bow_long_siyah_horn |  |
| 宋 | 禁军马军弓骑 | `shaosong_jinjun_gongqi` | T3 弓骑 |  | 20→13 |  |  |  |  |  |  |
| 宋 | 五马山骑 | `shaosong_wumashan_qi` | T2 近战骑 | 20→24 | 12→18 | 120→140 |  | 750→760 | 200→195 |  |  |
| 宋 | 绿林弓骑 | `shaosong_cm_gongqi` | T2 弓骑 |  | 14→9 |  |  |  |  |  |  |
| 西夏 | 嵬名宗室枪骑 | `shaosong_xia_wm_qiangqi` | T5 冲击骑 |  | 30→36 |  |  |  |  |  |  |
| 西夏 | 瓜州回鹘弓骑 | `shaosong_xia_guazhou_gongqi` | T3 弓骑 |  | 20→13 |  |  |  |  |  |  |
| 西夏 | 监军司轻弓骑 | `shaosong_xia_jj_gongqi` | T3 弓骑 |  | 20→13 |  |  |  |  |  |  |
| 西夏 | 河西驼队游骑 | `shaosong_xia_tuodui` | T2 弓骑 |  | 14→9 |  |  |  |  |  |  |
| 周边 | 斡鲁朵宫卫骑 | `ssf_pishi_woluduo` | T4 近战骑 | 42→45 | 32→34 |  | 44→46 | 1250→1260 | 330→320 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 周边 | 鹰扬甲骑 | `ssf_gl_yingyang` | T4 近战骑 | 42→45 | 30→34 |  | 44→46 | 1250→1260 | 330→320 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 周边 | 古拉姆甲骑 | `ssf_tujue_ghulam` | T4 冲击骑 | 42→45 | 26→24 | 226→280 | 44→46 | 1300→1320 | 345→335 | 近战 3k_main_unit_2h250_polearm_ji → 3k_main_unit_2h250_polearm_ji_elite |  |
| 周边 | 王军精骑 | `ssf_pagan_jingqi` | T4 冲击骑 | 38→45 | 30→24 |  | 44→46 | 1200→1320 | 320→335 | 近战 3k_main_unit_2h250_polearm_ji → 3k_main_unit_2h250_polearm_ji_elite |  |
| 周边 | 皮室甲骑 | `ssf_pishi_jiaqi` | T4 冲击骑 |  | 18→24 | 230→280 | 44→46 | 1300→1320 | 345→335 |  |  |
| 周边 | 亦都护亲骑 | `ssf_huihu_qinqi` | T3 近战骑 | 30→32 | 24→26 | 156→170 |  | 1000→980 | 265→250 |  |  |
| 周边 | 蒙兀拔都骑 | `ssf_mengwu_baatar` | T3 近战骑 | 30→32 | 24→26 | 165→170 |  | 950→980 |  |  |  |
| 周边 | 蒲甘骑 | `ssf_pagan_qi` | T3 近战骑 | 28→32 | 22→26 | 156→170 | 36→38 | 940→980 |  |  |  |
| 周边 | 别武班重弓骑 | `ssf_gl_zhonggongqi` | T3 弓骑 |  | 20→13 |  |  |  |  |  |  |
| 周边 | 塔塔儿重弓骑 | `ssf_tatar_zhonggongqi` | T3 弓骑 |  | 20→13 |  |  |  |  |  |  |
| 周边 | 契丹弓骑 | `ssf_qidan_gongqi` | T3 弓骑 | 30→26 | 20→13 |  | 38→36 | 1000→940 | 265→240 | 远程 3k_main_unit_bow_wooden_composite → 3k_main_unit_bow_long_siyah_horn |  |
| 周边 | 奥州骑马猎手 | `ssf_wa_ou_lieqi` | T3 弓骑 |  | 20→13 |  |  |  |  |  |  |
| 周边 | 蒙古弓骑 | `shaosong_wai_menggu` | T3 弓骑 | 32→26 | 6→13 | 56→85 | 32→36 | 800→940 | 211→240 | 远程 3k_main_unit_bow_wooden_composite → 3k_main_unit_bow_long_siyah_horn |  |
| 周边 | 贵族弓骑 | `ssf_tubo_guigong` | T3 弓骑 | 30→26 | 20→13 |  | 38→36 | 1000→940 | 265→240 | 远程 3k_main_unit_bow_wooden_composite → 3k_main_unit_bow_long_siyah_horn |  |
| 周边 | 重弓骑 | `ssf_pijia_zhonggong` | T3 弓骑 | 32→26 | 12→13 | 84→85 |  | 980→940 | 260→240 | 远程 3k_main_unit_bow_wooden_composite → 3k_main_unit_bow_long_siyah_horn |  |
| 周边 | 伴当那可儿 | `ssf_pijia_naker` | T3 冲击骑 | 30→32 |  |  |  | 1050→1020 | 280→260 |  |  |
| 周边 | 塔塔儿刀骑 | `ssf_tatar_daoqi` | T3 冲击骑 | 30→32 | 16→18 |  | 36→38 | 1000→1020 | 265→260 |  |  |
| 周边 | 契丹枪骑 | `ssf_qidan_qiangqi` | T3 冲击骑 | 30→32 | 14→18 |  | 36→38 | 980→1020 |  |  |  |
| 周边 | 契丹轻骑 | `shaosong_wai_qidan` | T3 冲击骑 |  | 25→18 |  | 34→38 | 1100→1020 | 293→260 |  |  |
| 周边 | 康里枪骑 | `ssf_tujue_kangli` | T3 冲击骑 | 30→32 | 22→18 |  | 36→38 | 1000→1020 | 265→260 |  |  |
| 周边 | 神骑军 | `ssf_gl_shenqi` | T3 冲击骑 |  | 16→18 |  |  | 1000→1020 | 265→260 |  |  |
| 周边 | 贵族甲骑 | `ssf_tubo_guijia` | T3 冲击骑 |  | 22→18 |  |  | 1080→1020 | 285→260 |  |  |
| 周边 | 东国郎党骑 | `ssf_wa_bando_langdang` | T2 近战骑 |  |  |  |  |  | 200→195 |  |  |
| 周边 | 套马杆骑 | `ssf_mumin_taoma` | T2 近战骑 | 20→24 | 17→18 |  |  | 700→760 | 185→195 |  |  |
| 周边 | 皮甲刀骑 | `ssf_pijia_daoqi` | T2 近战骑 | 25→24 | 14→18 |  | 32→30 |  | 200→195 |  |  |
| 周边 | 回鹘弓骑 | `ssf_huihu_gongqi` | T2 弓骑 | 22→20 | 10→9 | 56→65 | 30→28 | 720→700 | 190→180 |  |  |
| 周边 | 捕鱼儿海弓骑 | `ssf_tatar_gongqi` | T2 弓骑 | 24→20 | 14→9 |  | 32→28 | 800→700 | 210→180 |  |  |
| 周边 | 皮甲骑射 | `ssf_pijia_gongqi` | T2 弓骑 | 26→20 | 15→9 |  | 32→28 | 800→700 | 210→180 |  |  |
| 周边 | 草原皮甲猎骑 | `ssf_pijia_lieqi` | T2 弓骑 |  | 14→9 |  |  |  |  |  |  |
| 周边 | 蕃部弓骑 | `ssf_tubo_gongqi` | T2 弓骑 | 22→20 | 6→9 | 56→65 |  |  | 185→180 |  |  |
| 周边 | 远探拦子马 | `ssf_qidan_lanzi` | T2 弓骑 | 24→20 | 15→9 |  | 32→28 | 760→700 | 200→180 |  |  |
| 周边 | 部众斥候 | `ssf_mumin_chihou` | T2 弓骑 | 22→20 | 6→9 | 56→65 |  |  | 185→180 |  |  |
| 周边 | 骑马郎党 | `ssf_wa_qima_langdang` | T2 弓骑 | 24→20 | 6→9 | 56→65 | 30→28 | 760→700 | 200→180 |  |  |
| 周边 | 高丽弓骑 | `ssf_gl_gongqi` | T2 弓骑 | 24→20 | 10→9 | 56→65 | 30→28 | 740→700 | 195→180 |  |  |
| 周边 | 高原斥候骑 | `ssf_tubo_chihou` | T2 弓骑 |  | 14→9 |  |  |  |  |  |  |
| 周边 | 回鹘枪骑 | `ssf_huihu_qiangqi` | T2 冲击骑 |  | 8→12 |  | 32→30 | 800→780 | 210→200 |  |  |
| 周边 | 皮甲枪骑 | `ssf_pijia_qiangqi` | T2 冲击骑 | 26→24 | 8→12 |  | 32→30 | 820→780 | 215→200 |  |  |
| 周边 | 蕃骑 | `ssf_tubo_fanqi` | T2 冲击骑 | 22→24 | 8→12 |  |  | 760→780 |  |  |  |
| 周边 | 长矛骑 | `ssf_tubo_maoqi` | T2 冲击骑 | 22→24 | 10→12 |  |  | 720→780 | 190→200 |  |  |
| 周边 | 牧民游骑 | `ssf_tubo_muqi` | T1 近战骑 |  | 20→14 |  |  | 520→560 | 140→145 |  |  |
| 周边 | 牧民标枪骑 | `ssf_mumin_biaoqiangqi` | T1 弓骑 |  | 10→7 |  |  |  |  |  |  |
| 周边 | 牧民游骑 | `ssf_mumin_youqi` | T1 冲击骑 |  | 12→10 |  |  | 560→580 |  |  | 护甲按设计低于档位（名册：不披甲） |


### 近战步兵（139 个）

**护甲或近防变化 8 以上**（36 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 合扎枪卫 | `shaosong_jin_guard_spear` | T5 枪兵 | 45→53 | 35→46 |  |  | 1000→1250 | 265→315 | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 金 | 汉儿重盾枪军 | `shaosong_jin_dunqiang` | T3 枪兵 |  | 18→26 |  | 38→36 | 820→740 | 210→190 |  |  |
| 金 | 汉儿刀盾 | `shaosong_haner_dao` | T2 近战步 | 26→24 | 38→24 |  | 30→29 | 563→540 | 160→140 |  |  |
| 金 | 阿里喜 | `shaosong_alixi` | T1 近战步 | 20→16 | 32→14 |  | 24→22 | 420→360 | 110→95 |  |  |
| 金 | 签军枪手 | `shaosong_qianjun_qiang` | T1 枪兵 | 7→16 | 6→12 |  | 18→22 | 380→360 | 100→95 |  |  |
| 宋 | 背嵬长斧 | `shaosong_zhang_beiwei` | T6 近战步 | 53→60 | 38→60 |  | 54→66 | 1350→1750 | 358→440 |  |  |
| 宋 | 夜叉背嵬 | `shaosong_yecha` | T5 近战步 | 45→53 | 21→52 |  | 44→54 | 1000→1250 | 260→315 |  |  |
| 宋 | 御前班直 | `shaosong_banzhi` | T5 近战步 |  | 39→52 |  | 56→54 | 1150→1250 | 305→315 |  |  |
| 宋 | 长枪硬弩 | `shaosong_yue_qiangnu` | T5 枪兵 | 45→53 | 35→46 |  | 44→54 | 1350→1250 | 260→315 | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 八字军 | `shaosong_bazijun` | T4 近战步 | 32→45 | 45→42 |  | 45→44 | 800→960 | 270→245 |  |  |
| 宋 | 御营长斧手 | `shaosong_yuying_changfu` | T4 近战步 |  | 30→42 |  | 40→44 | 1000→960 | 265→245 |  |  |
| 宋 | 御营长枪手 | `shaosong_yuying_qiang` | T4 枪兵 |  | 12→36 |  | 36→44 | 800→960 | 213→245 |  |  |
| 宋 | 西军步人甲 | `shaosong_xijun_buren` | T4 枪兵 |  | 26→36 |  | 38→44 | 842→960 | 200→245 | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 水寨选锋 | `shaosong_shuijun_xuanfeng` | T3 近战步 | 26→32 | 24→32 |  | 30→36 | 650→740 | 175→190 |  |  |
| 宋 | 水寨大矛手 | `shaosong_dt_damao` | T3 枪兵 |  | 34→26 |  | 30→36 | 700→740 | 185→190 |  |  |
| 宋 | 厢军刀盾手 | `shaosong_xiangjun_daodun` | T2 近战步 | 26→24 | 40→24 |  | 32→29 | 600→540 | 160→140 |  |  |
| 宋 | 蕃部枪手 | `shaosong_fan_qiang` | T2 长枪 | 20→24 | 6→16 |  | 24→28 | 450→520 | 120→135 |  |  |
| 宋 | 厢军枪手 | `shaosong_xiangjun_qiang` | T2 枪兵 | 26→24 | 6→20 |  | 30→29 | 550→540 | 145→140 |  |  |
| 宋 | 太行山民 | `shaosong_taihang_shanmin` | T2 枪兵 | 20→24 | 28→20 |  | 28→29 | 620→540 | 160→140 |  |  |
| 宋 | 州军盾枪手 | `shaosong_song_zhou_dunqiang` | T2 枪兵 | 20→24 | 12→20 |  | 30→29 | 600→540 | 160→140 | 近战 3k_main_unit_1h175_spear_militia → 3k_main_unit_1h175_spear |  |
| 宋 | 水寨盾枪手 | `shaosong_shuijun_dunqiang` | T2 枪兵 | 20→24 | 12→20 |  | 28→29 | 600→540 | 160→140 |  |  |
| 宋 | 乡兵刀手 | `shaosong_xiangbing_dao` | T1 近战步 | 20→16 | 32→14 |  | 24→22 | 420→360 | 110→95 |  |  |
| 宋 | 叛军刀手 | `shaosong_pan_dao` | T1 近战步 | 20→16 | 32→14 |  |  | 420→360 | 110→95 |  |  |
| 宋 | 天大圣信众 | `shaosong_dt_xinzhong` | T1 近战步 | 20→16 | 29→14 |  | 24→22 | 400→360 | 105→95 |  |  |
| 宋 | 收编溃兵 | `shaosong_kuibing` | T1 近战步 | 20→16 | 30→14 |  | 24→22 | 420→360 | 110→95 |  |  |
| 西夏 | 步跋子亲军 | `shaosong_xia_bubazi_guard` | T4 近战步 | 32→45 | 19→42 |  | 36→44 | 800→960 | 213→245 |  |  |
| 西夏 | 党项长枪卫 | `shaosong_xia_qiangwei` | T3 长枪 |  | 6→24 |  | 30→35 | 600→720 | 160→185 |  |  |
| 周边 | 王卫 | `ssf_khmer_wangwei` | T4 近战步 | 40→45 | 32→42 |  | 42→44 | 900→960 | 240→245 | 近战 3k_ytr_unit_dw095_sword_single_edge → 3k_ytr_unit_dw095_sword_single_edge_elite |  |
| 周边 | 日本武士 | `shaosong_wai_riben` | T3 近战步 | 26→32 | 20→32 |  | 34→36 | 800→740 | 185→190 |  |  |
| 周边 | 降魔军 | `ssf_gl_xiangmo` | T3 近战步 | 26→32 | 24→32 |  | 38→36 |  | 195→190 |  |  |
| 周边 | 加齐志愿兵 | `ssf_lvzhou_ghazi` | T2 近战步 | 20→24 | 16→24 |  | 32→29 | 520→540 |  |  |  |
| 周边 | 峒丁刀牌 | `shaosong_dongding_dao` | T2 近战步 | 23→24 | 37→24 |  | 32→29 | 600→540 | 160→140 |  |  |
| 周边 | 峒刀手 | `shaosong_miao_dao` | T2 近战步 | 26→24 | 38→24 |  | 30→29 | 520→540 | 139→140 |  |  |
| 周边 | 高丽健儿 | `shaosong_wai_gaoli` | T2 近战步 | 26→24 | 40→24 |  | 32→29 | 600→540 | 160→140 |  |  |
| 周边 | 齐军刀盾 | `shaosong_qi_dao` | T2 近战步 | 26→24 | 40→24 |  | 30→29 | 600→540 | 160→140 |  |  |
| 周边 | 齐军戟手 | `shaosong_qi_ji` | T2 长枪 | 25→24 | 6→16 |  | 24→28 | 479→520 | 144→135 |  |  |


**其余**（103 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 合扎铁甲步卫 | `shaosong_gz_hz_bu` | T5 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 金 | 燕京渡河死士 | `shaosong_dl_duhe` | T5 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_axe → 3k_main_unit_1h095_axe_elite |  |
| 金 | 铁浮屠下马重步 | `shaosong_dl_tft_xiama` | T5 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 金 | 护驾重盾卫 | `shaosong_gz_hg_dun` | T5 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 金 | 西朝廷亲卫枪阵 | `shaosong_xl_hz_qiang` | T5 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 金 | 兀术破栅斧盾 | `shaosong_dl_yan_fudun` | T4 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_axe → 3k_main_unit_1h095_axe_elite |  |
| 金 | 渤海重甲步卒 | `shaosong_bohai_zhongjia` | T4 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_axe → 3k_main_unit_1h095_axe_elite |  |
| 金 | 谋克甲士 | `shaosong_mouke_jiashi` | T4 近战步 |  | 45→42 |  | 46→44 | 900→960 | 240→245 |  |  |
| 金 | 会宁府步甲卫 | `shaosong_gz_huining` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 金 | 女真步战刀军 | `shaosong_jin_zhongdao` | T3 近战步 | 26→32 | 38→32 |  | 38→36 | 700→740 | 185→190 |  |  |
| 金 | 汉儿戟手 | `shaosong_haner_ji` | T2 长枪 | 26→24 |  |  | 26→28 | 488→520 | 150→135 |  |  |
| 宋 | 八字军重甲刀盾 | `shaosong_bazi_zhongdao` | T5 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 张家背嵬刀盾 | `shaosong_zhang_daodun` | T5 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 韩家背嵬步卒 | `shaosong_hanjia_bu` | T5 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 尧山叠阵重盾 | `shaosong_xijun_diezhen` | T5 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 御营步人甲重枪 | `shaosong_yy_zhongqiang` | T5 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 砥柱铁壁枪卫 | `shaosong_sl_tiebi` | T5 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 御营刀盾手 | `shaosong_yuying_daodun` | T4 近战步 |  | 45→42 |  | 40→44 | 800→960 | 200→245 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 留守司铁甲刀盾 | `shaosong_dj_daodun` | T4 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 簪花亲兵 | `shaosong_zanhua` | T4 近战步 |  | 45→42 |  | 46→44 | 800→960 | 213→245 |  |  |
| 宋 | 车船铁甲登船卒 | `shaosong_dt_dengchuan` | T4 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_axe → 3k_main_unit_1h095_axe_elite |  |
| 宋 | 顺昌步甲卫 | `shaosong_liuqi_bu` | T4 近战步 |  |  |  |  |  |  | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 宋 | 黄佐破阵大矛手 | `shaosong_dt_huangzuo` | T4 长枪 |  |  |  |  |  |  | 近战 3k_main_unit_2h250_polearm_ji → 3k_main_unit_2h250_polearm_ji_elite |  |
| 宋 | 八字军盾枪卫 | `shaosong_bazi_dunqiang` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 岳家踏白枪手 | `shaosong_yue_tabai` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 建康重盾枪卫 | `shaosong_dn_mz_qiang` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 张家步军枪卫 | `shaosong_zhang_qiang` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 御前班直长枪卫 | `shaosong_banzhi_qiang` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 江宁步人甲卫 | `shaosong_dn_buren` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 留守司铁甲枪手 | `shaosong_dj_tiejia` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 宋 | 寨主亲卫 | `shaosong_shuijun_huwei` | T3 近战步 | 26→32 | 38→32 |  | 38→36 | 700→740 | 185→190 |  |  |
| 宋 | 西军刀盾 | `shaosong_xijun_daodun` | T3 近战步 |  | 38→32 |  | 34→36 | 600→740 | 179→190 |  |  |
| 宋 | 陕洛义军 | `shaosong_shanluo_dao` | T3 近战步 | 26→32 | 30→32 |  | 34→36 | 650→740 | 175→190 |  |  |
| 宋 | 水泊好汉 | `shaosong_ls_haohan` | T1 近战步 | 20→16 |  |  | 24→22 | 420→360 | 110→95 |  |  |
| 宋 | 乡兵枪手 | `shaosong_xiangbing_qiang` | T1 长枪 | 20→16 | 6→10 |  | 20→22 | 420→350 | 110→90 |  |  |
| 宋 | 叛军戟手 | `shaosong_pan_ji` | T1 长枪 | 20→16 | 6→10 |  | 20→22 | 420→350 | 110→90 |  |  |
| 宋 | 乡社兵 | `shaosong_dt_xiangshe` | T1 枪兵 | 20→16 | 14→12 |  |  | 420→360 | 110→95 |  |  |
| 宋 | 土兵枪手 | `shaosong_tubing_qiang` | T1 枪兵 | 20→16 | 6→12 |  | 24→22 | 420→360 | 110→95 |  |  |
| 宋 | 梁山渔民 | `shaosong_ls_yumin` | T1 枪兵 | 20→16 | 6→12 |  | 20→22 | 420→360 | 110→95 |  |  |
| 宋 | 河北流民军 | `shaosong_liumin_qiang` | T1 枪兵 | 20→16 | 6→12 |  | 24→22 | 420→360 | 110→95 |  |  |
| 西夏 | 金牌御卫 | `shaosong_jinpai` | T5 近战步 |  | 55→52 |  |  | 1200→1250 | 320→315 | 近战 3k_main_unit_1h095_sword_double_edge → 3k_main_unit_1h095_sword_double_edge_elite |  |
| 西夏 | 瘊子甲长枪卫 | `shaosong_xia_houzi_qiang` | T5 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 西夏 | 步跋子 | `shaosong_xia_bubazi` | T2 近战步 | 25→24 | 19→24 |  |  | 600→540 | 160→140 |  |  |
| 西夏 | 撞令郎 | `shaosong_xia_zhuangling` | T1 长枪 |  | 6→10 |  |  | 420→350 | 110→90 |  | 护甲按设计低于档位（名册：无甲） |
| 周边 | 家子郎等 | `ssf_wa_ienoko` | T4 近战步 | 40→45 | 38→42 |  |  |  | 255→245 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 周边 | 鹰扬龙虎亲卫 | `ssf_gl_qinwei` | T4 近战步 | 42→45 | 40→42 |  |  | 980→960 | 260→245 | 近战 3k_main_unit_1h095_sword_single_edge → 3k_main_unit_1h095_sword_single_edge_elite |  |
| 周边 | 大理铁甲枪卫 | `shaosong_dl_tiejiaqiang` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 周边 | 川峡步人甲士 | `shaosong_chuan_jiashi` | T4 枪兵 |  |  |  |  |  |  | 近战 3k_main_unit_1h175_spear → 3k_ytr_unit_1h175_spear_elite |  |
| 周边 | 北面武士 | `ssf_wa_beimian` | T3 近战步 | 30→32 | 30→32 |  |  | 760→740 | 200→190 |  |  |
| 周边 | 占城甲士 | `ssf_champa_jiashi` | T3 近战步 | 28→32 | 28→32 |  | 34→36 | 700→740 | 187→190 |  |  |
| 周边 | 山寨勇士 | `ssf_tai_shanzhai` | T3 近战步 | 28→32 | 26→32 |  | 34→36 | 680→740 | 180→190 |  |  |
| 周边 | 徒步武者 | `ssf_wa_tubu_wuzhe` | T3 近战步 | 30→32 |  |  |  | 760→740 | 200→190 |  |  |
| 周边 | 海上勇士 | `ssf_malay_haishang` | T3 近战步 | 26→32 | 28→32 |  |  |  | 195→190 |  |  |
| 周边 | 港主卫士 | `ssf_malay_gangzhu` | T3 近战步 | 30→32 | 30→32 |  |  | 760→740 | 200→190 |  |  |
| 周边 | 熟练水手 | `ssf_wa_shuijun_jing` | T3 近战步 | 26→32 | 26→32 |  |  | 760→740 | 200→190 |  |  |
| 周边 | 王军刀盾 | `ssf_khmer_wangjun_dao` | T3 近战步 | 30→32 | 30→32 |  |  |  | 195→190 |  |  |
| 周边 | 王宫卫队 | `ssf_pagan_gongwei` | T3 近战步 | 28→32 | 28→32 |  |  |  | 195→190 |  |  |
| 周边 | 精勇甲士 | `ssf_gl_jingyong_jia` | T3 近战步 |  | 30→32 |  |  | 760→740 | 200→190 |  |  |
| 周边 | 舟师勇士 | `ssf_shuibing_yongshi` | T3 近战步 | 28→32 | 26→32 |  | 34→36 | 680→740 | 180→190 |  |  |
| 周边 | 恶僧 | `ssf_wa_eseng` | T3 长枪 | 26→32 | 26→24 |  | 38→35 |  | 190→185 |  |  |
| 周边 | 勐卫 | `ssf_tai_mengwei` | T3 枪兵 | 30→32 | 24→26 |  |  | 760→740 | 200→190 |  |  |
| 周边 | 吐蕃甲士长矛 | `ssf_tubo_jiashi` | T3 枪兵 |  | 24→26 |  |  | 780→740 | 205→190 |  |  |
| 周边 | 衣川守兵 | `ssf_wa_koromogawa` | T3 枪兵 | 30→32 | 22→26 |  |  |  | 195→190 |  |  |
| 周边 | 俘囚山兵 | `ssf_wa_fuqiu_shan` | T2 近战步 | 20→24 | 20→24 |  | 32→29 | 560→540 | 150→140 |  |  |
| 周边 | 保胜刀盾 | `ssf_gl_baosheng_dun` | T2 近战步 | 26→24 | 26→24 |  | 30→29 | 580→540 | 155→140 |  |  |
| 周边 | 勐兵刀盾 | `ssf_tai_daodun` | T2 近战步 | 22→24 | 20→24 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 占城刀盾 | `ssf_champa_daodun` | T2 近战步 | 22→24 |  |  | 30→29 |  | 145→140 |  |  |
| 周边 | 城郭刀盾 | `ssf_lvzhou_daodun` | T2 近战步 |  |  |  | 30→29 | 580→540 | 155→140 |  |  |
| 周边 | 大众 | `ssf_wa_dazhong` | T2 近战步 | 20→24 | 18→24 |  | 32→29 | 520→540 |  |  |  |
| 周边 | 札甲刀盾 | `ssf_tubo_jiadun` | T2 近战步 | 26→24 | 26→24 |  | 32→29 | 600→540 | 160→140 |  |  |
| 周边 | 汉儿戍卒 | `ssf_liao_shuzu` | T2 近战步 | 26→24 | 26→24 |  | 30→29 | 600→540 | 160→140 |  |  |
| 周边 | 濑户内海贼众 | `ssf_wa_haizei` | T2 近战步 | 20→24 | 22→24 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 牦牛皮盾刀手 | `ssf_tubo_daodun` | T2 近战步 | 22→24 | 22→24 |  | 30→29 | 520→540 |  |  |  |
| 周边 | 真腊斧盾手 | `ssf_khmer_fudun` | T2 近战步 | 22→24 | 18→24 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 舟师刀牌 | `ssf_shuibing_daopai` | T2 近战步 | 22→24 | 22→24 |  | 28→29 |  | 145→140 |  |  |
| 周边 | 蒲甘刀盾 | `ssf_pagan_daodun` | T2 近战步 | 22→24 |  |  | 30→29 |  | 145→140 |  |  |
| 周边 | 郎党薙刀 | `ssf_wa_langdang` | T2 近战步 |  | 20→24 |  | 30→29 | 600→540 | 160→140 |  |  |
| 周边 | 部落刀斧手 | `ssf_buzhong_daofu` | T2 近战步 |  | 19→24 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 随院僧徒 | `ssf_gl_sengtu` | T2 近战步 | 20→24 | 20→24 |  | 32→29 | 500→540 | 130→140 |  |  |
| 周边 | 马来剑士 | `ssf_malay_jian` | T2 近战步 | 22→24 |  |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 楯持（搔楯） | `ssf_wa_dunchi` | T2 长枪 |  | 20→16 |  | 32→28 | 560→520 | 150→135 |  |  |
| 周边 | 保胜长枪 | `ssf_gl_baosheng_qiang` | T2 枪兵 | 26→24 | 18→20 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 山口守卒 | `ssf_tubo_shoukou` | T2 枪兵 | 26→24 |  |  | 32→29 | 600→540 | 160→140 |  |  |
| 周边 | 真腊枪盾 | `ssf_khmer_qiangdun` | T2 枪兵 |  |  |  | 30→29 | 580→540 | 155→140 |  |  |
| 周边 | 苗兵 | `shaosong_miao_qiang` | T2 枪兵 | 23→24 | 16→20 |  | 28→29 | 620→540 | 160→140 |  |  |
| 周边 | 蒲甘枪盾 | `ssf_pagan_qiangdun` | T2 枪兵 | 22→24 | 22→20 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 金山铁矛卒 | `ssf_naiman_tiechang` | T2 枪兵 | 26→24 | 16→20 |  | 30→29 | 560→540 | 150→140 |  |  |
| 周边 | 一品军 | `ssf_gl_yipin` | T1 近战步 | 18→16 | 16→14 |  |  | 380→360 | 100→95 |  |  |
| 周边 | 下人刀手 | `ssf_wa_xiaren` | T1 近战步 |  |  |  |  | 340→360 | 90→95 |  |  |
| 周边 | 部族刀手 | `ssf_tubo_dao` | T1 近战步 | 14→16 |  |  |  | 320→360 | 85→95 |  |  |
| 周边 | 部族刀盾 | `ssf_buzu_daodun` | T1 近战步 | 18→16 |  |  |  |  |  |  |  |
| 周边 | 占城枪兵 | `ssf_champa_qiang` | T1 长枪 |  | 12→10 |  |  | 360→350 | 95→90 |  |  |
| 周边 | 州县军枪手 | `ssf_gl_zhouxian_qiang` | T1 长枪 | 18→16 |  |  |  | 360→350 | 95→90 |  |  |
| 周边 | 勐兵长矛 | `ssf_tai_maoqiang` | T1 枪兵 | 18→16 | 10→12 |  |  |  |  |  |  |
| 周边 | 城郭枪兵 | `ssf_lvzhou_qiang` | T1 枪兵 | 18→16 | 14→12 |  |  |  |  |  |  |
| 周边 | 戍堡乡丁 | `ssf_liao_xiangding` | T1 枪兵 | 18→16 | 10→12 |  |  |  |  |  |  |
| 周边 | 所从长柄 | `ssf_wa_suocong_qiang` | T1 枪兵 | 18→16 | 10→12 |  |  |  |  |  |  |
| 周边 | 真腊征兵枪 | `ssf_khmer_zhengqiang` | T1 枪兵 | 18→16 |  |  |  | 380→360 | 100→95 |  |  |
| 周边 | 神人·寄人 | `ssf_wa_shenren` | T1 枪兵 | 12→16 | 11→12 |  |  | 300→360 | 80→95 |  |  |
| 周边 | 竹枪伏兵 | `ssf_tai_zhuqiang` | T1 枪兵 | 12→16 |  |  | 24→22 | 380→360 | 100→95 |  |  |
| 周边 | 营帐枪手 | `ssf_buzhong_qiang` | T1 枪兵 | 14→16 | 10→12 |  | 20→22 | 300→360 | 80→95 |  |  |
| 周边 | 部族投枪 | `ssf_buzu_toqiang` | T1 枪兵 |  | 14→12 |  |  | 400→360 | 105→95 |  |  |
| 周边 | 部族长矛 | `ssf_tubo_mao` | T1 枪兵 |  |  |  |  | 340→360 | 90→95 |  |  |


### 远程步兵（91 个）

**护甲或近防变化 8 以上**（25 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 国主护驾重弓卫 | `shaosong_jin_yulin_zhonggong` | T6 远程步 |  | 44→30 |  |  |  |  |  |  |
| 金 | 护驾铁弓手 | `shaosong_gz_hg_tie` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 金 | 西朝廷护帅弓卫 | `shaosong_xl_hz_gong` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 金 | 西路军重弓步卫 | `shaosong_xilu_zhonggong` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 金 | 女真重弓手 | `shaosong_zhonggong` | T4 远程步 |  | 40→21 |  | 42→41 | 960→900 | 255→230 | 远程 3k_main_unit_bow_long_siyah_horn → ud3_mw_yinggong |  |
| 金 | 汉儿强弩军 | `shaosong_jin_jingnu` | T3 远程步 |  | 7→16 |  | 34→33 | 540→680 | 145→175 |  |  |
| 宋 | 摧偏军 | `shaosong_cuipian` | T6 远程步 |  | 48→30 |  | 50→62 | 1440→1620 | 385→410 |  |  |
| 宋 | 驻队矢 | `shaosong_zhuduishi` | T6 远程步 | 45→53 | 25→30 |  | 50→62 | 1300→1620 | 349→410 |  |  |
| 宋 | 八字军神臂亲卫 | `shaosong_bazi_shenbiwei` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 宋 | 御前班直神臂卫 | `shaosong_banzhi_nu` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 宋 | 御营克敌弩手 | `shaosong_yy_kedi` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 宋 | 摧偏神臂手 | `shaosong_cuipian_shenbi` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 宋 | 簪花神臂弩卫 | `shaosong_zh_shenbi` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 宋 | 神臂弓手 | `shaosong_yuying_shenbi` | T4 远程步 |  | 7→21 |  | 42→41 | 760→900 | 201→230 | 远程 3k_main_unit_crossbow → ud3_mw_shenbi |  |
| 宋 | 中条山弓手 | `shaosong_zhongtiao_gong` | T3 远程步 | 25→26 | 30→16 |  | 30→33 | 738→680 | 172→175 |  |  |
| 宋 | 西军神臂弓 | `shaosong_xijun_shenbi` | T3 远程步 |  | 7→16 |  | 34→33 | 540→680 | 145→175 |  |  |
| 宋 | 太行猎户 | `shaosong_taihang_lie` | T2 远程步 | 7→20 | 20→12 |  | 30→26 | 560→480 | 149→125 |  |  |
| 西夏 | 御帐金甲弩卫 | `shaosong_xia_jp_nu` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 西夏 | 瘊子甲强弩卫 | `shaosong_xia_houzi_nu` | T5 远程步 |  | 34→26 |  |  |  |  |  |  |
| 西夏 | 监军司强弩军 | `shaosong_xia_zhongnu` | T3 远程步 |  | 7→16 |  | 34→33 | 540→680 | 145→175 |  |  |
| 周边 | 武者弓众 | `ssf_wa_wuzhe_gong` | T3 远程步 | 24→26 | 24→16 |  | 36→33 | 760→680 | 200→175 |  |  |
| 周边 | 勐兵猎手 | `ssf_tai_liehu` | T2 远程步 | 12→20 | 10→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 港口弓手 | `ssf_malay_gong` | T2 远程步 | 12→20 | 5→12 |  |  | 420→480 | 110→125 | 远程 3k_main_unit_bow_wooden_composite_militia → 3k_main_unit_bow_wooden_composite |  |
| 周边 | 舟师弓手 | `ssf_shuibing_gong` | T2 远程步 | 12→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 部族猎手 | `ssf_buzu_lie` | T2 远程步 | 12→20 | 14→12 |  |  | 460→480 | 120→125 |  |  |


**其余**（66 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 女真重箭步军 | `shaosong_jin_heavy_bow` | T5 远程步 |  | 30→26 |  | 49→50 | 1080→1180 | 290→300 |  |  |
| 金 | 会宁虎卫弓手 | `shaosong_gz_hugong` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 金 | 护驾硬弓手 | `shaosong_gz_hg_gong` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 金 | 汉儿弩手 | `shaosong_haner_nu` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 金 | 签军弓手 | `shaosong_qianjun_gong` | T1 远程步 |  | 10→7 |  | 13→20 | 220→300 | 60→80 | 远程 3k_main_unit_bow_wooden_composite_militia → 3k_main_unit_bow_wooden_composite |  |
| 宋 | 东京守城神臂弩 | `shaosong_dj_shenbi` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 宋 | 八字军山寨强弩 | `shaosong_bazi_nu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 宋 | 浙东强弩军 | `shaosong_dn_zhedongnu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 宋 | 砥柱重弩营 | `shaosong_sl_zhongnu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 宋 | 重箭硬弓手 | `shaosong_yuying_yinggong` | T4 远程步 |  | 27→21 |  | 32→41 | 760→900 | 201→230 |  |  |
| 宋 | 陕州神臂死士 | `shaosong_sl_shenbi` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 宋 | 顺昌神臂弩 | `shaosong_liuqi_nu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 宋 | 关西弓箭手 | `shaosong_fan_gong` | T2 远程步 |  | 11→12 |  | 23→26 | 540→480 | 145→125 |  |  |
| 宋 | 厢军弩手 | `shaosong_xiangjun_nu` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 宋 | 州军劲弓手 | `shaosong_song_jinggong` | T2 远程步 |  | 6→12 |  | 25→26 | 390→480 | 105→125 |  |  |
| 宋 | 水寨弩手 | `shaosong_shuijun_nu` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 宋 | 县弓手 | `shaosong_xiangbing_gong` | T1 远程步 |  | 5→7 |  | 19→20 | 270→300 | 70→80 | 远程 3k_main_unit_bow_wooden_composite_militia → 3k_main_unit_bow_wooden_composite |  |
| 宋 | 叛军弓手 | `shaosong_pan_gong` | T1 远程步 |  | 11→7 |  | 23→20 | 360→300 | 95→80 |  |  |
| 宋 | 土兵弓手 | `shaosong_tubing_gong` | T1 远程步 |  | 11→7 |  | 23→20 | 380→300 | 102→80 |  |  |
| 宋 | 河阴义勇弓手 | `shaosong_liumin_gong` | T1 远程步 |  | 8→7 |  |  |  |  |  |  |
| 宋 | 渔家弓手 | `shaosong_ls_gong` | T1 远程步 |  | 11→7 |  |  | 380→300 | 103→80 |  |  |
| 宋 | 社中弓手 | `shaosong_dt_gong` | T1 远程步 |  | 11→7 |  | 18→20 | 360→300 | 95→80 |  |  |
| 宋 | 绿林猎弓手 | `shaosong_ll_gong` | T1 远程步 |  | 8→7 |  |  |  |  |  |  |
| 西夏 | 监军司神臂弩 | `shaosong_xia_jj_shenbi` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 西夏 | 监军司重弓手 | `shaosong_xia_jj_zhonggong` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 西夏 | 汉军弓手 | `shaosong_xia_hangong` | T2 远程步 |  | 11→12 |  | 23→26 | 390→480 | 105→125 |  |  |
| 西夏 | 西夏汉儿弩军 | `shaosong_xia_nujun` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 西夏 | 贺兰山投石手 | `shaosong_xia_toushi` | T1 远程步 |  | 8→7 |  |  |  |  |  |  |
| 周边 | 大理重弩手 | `shaosong_dl_zhongnu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 周边 | 川峡神臂弩手 | `shaosong_chuan_nu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 周边 | 开京重弩手 | `ssf_gl_zhongnu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 周边 | 李朝禁军重弩 | `shaosong_jz_zhongnu` | T4 远程步 |  | 24→21 |  |  |  |  |  |  |
| 周边 | 发弩手 | `ssf_gl_fanu` | T3 远程步 |  | 12→16 |  | 32→33 | 700→680 | 185→175 |  |  |
| 周边 | 王军弩手 | `ssf_khmer_wangjun_nu` | T3 远程步 | 24→26 |  |  | 34→33 | 700→680 | 185→175 |  |  |
| 周边 | 下马弓手 | `ssf_buzhong_xiamagong` | T2 远程步 | 18→20 | 11→12 |  |  |  |  |  |  |
| 周边 | 俘囚弓手 | `ssf_wa_fuqiu_gong` | T2 远程步 | 18→20 | 16→12 |  | 30→26 | 520→480 | 140→125 |  |  |
| 周边 | 占城弓手 | `ssf_champa_gong` | T2 远程步 | 14→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 占城弩手 | `ssf_champa_nu` | T2 远程步 | 16→20 | 8→12 |  |  |  |  |  |  |
| 周边 | 吹箭手 | `ssf_malay_chuijian` | T2 远程步 | 18→20 | 18→12 |  | 30→26 | 540→480 | 145→125 |  |  |
| 周边 | 山地弩手 | `ssf_tai_nu` | T2 远程步 | 16→20 | 8→12 |  |  |  |  |  |  |
| 周边 | 山地猎手 | `ssf_tubo_lie` | T2 远程步 | 16→20 |  |  |  | 520→480 | 140→125 |  |  |
| 周边 | 山城猎手 | `ssf_gl_shancheng` | T2 远程步 | 18→20 | 18→12 |  | 28→26 | 520→480 | 140→125 |  |  |
| 周边 | 山民吹箭 | `ssf_buzu_chuijian` | T2 远程步 | 16→20 |  |  |  | 520→480 | 140→125 |  |  |
| 周边 | 恶僧弓 | `ssf_wa_eseng_gong` | T2 远程步 | 16→20 | 10→12 |  | 30→26 | 460→480 | 120→125 |  |  |
| 周边 | 投枪手 | `ssf_malay_biaoqiang` | T2 远程步 | 18→20 |  |  | 28→26 |  |  |  |  |
| 周边 | 步射 | `ssf_wa_bushe` | T2 远程步 | 18→20 | 8→12 |  | 28→26 | 460→480 | 120→125 |  |  |
| 周边 | 毒箭猎手 | `ssf_tai_dujian` | T2 远程步 | 14→20 | 8→12 |  |  | 540→480 | 145→125 |  |  |
| 周边 | 水军弓手 | `ssf_wa_shuijun_gong` | T2 远程步 | 16→20 | 11→12 |  |  | 460→480 | 120→125 |  |  |
| 周边 | 渤海弩手 | `ssf_liao_nushou` | T2 远程步 |  | 8→12 |  |  |  |  |  |  |
| 周边 | 真腊弓手 | `ssf_khmer_gong` | T2 远程步 | 14→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 真腊标枪手 | `ssf_khmer_biaoqiang` | T2 远程步 |  |  |  | 28→26 | 500→480 | 130→125 |  |  |
| 周边 | 精勇弓手 | `ssf_gl_jingyong_gong` | T2 远程步 |  | 16→12 |  | 30→26 | 540→480 | 145→125 |  |  |
| 周边 | 绿洲弓手 | `ssf_lvzhou_gong` | T2 远程步 | 18→20 | 7→12 |  |  | 500→480 | 130→125 |  |  |
| 周边 | 绿洲弩手 | `ssf_lvzhou_nu` | T2 远程步 |  | 10→12 |  | 28→26 | 540→480 | 145→125 |  |  |
| 周边 | 蒲甘弓手 | `ssf_pagan_gong` | T2 远程步 | 14→20 | 16→12 |  | 28→26 | 500→480 | 130→125 |  |  |
| 周边 | 部族弓手 | `ssf_tubo_gong` | T2 远程步 | 16→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 吐蕃牦牛投矛手 | `ssf_tubo_toumao` | T1 远程步 |  | 8→7 |  |  |  |  |  |  |
| 周边 | 峒丁投石 | `shaosong_dongding_shi` | T1 远程步 |  | 11→7 |  | 24→20 |  |  |  |  |
| 周边 | 州县弓手 | `ssf_gl_zhouxian_gong` | T1 远程步 |  | 5→7 |  |  | 280→300 | 75→80 | 远程 3k_main_unit_bow_wooden_composite_militia → 3k_main_unit_bow_wooden_composite |  |
| 周边 | 所从步弓 | `ssf_wa_suocong_gong` | T1 远程步 |  | 11→7 |  | 22→20 |  |  |  |  |
| 周边 | 杂兵投石手 | `ssf_wa_toushi` | T1 远程步 |  | 8→7 |  |  |  |  |  |  |
| 周边 | 牧民投石 | `ssf_tubo_shi` | T1 远程步 |  | 10→7 |  |  | 260→300 | 70→80 |  |  |
| 周边 | 牧民步射 | `ssf_mumin_bushe` | T1 远程步 |  |  |  | 21→20 | 330→300 | 85→80 |  |  |
| 周边 | 苗寨投石 | `shaosong_miao_shi` | T1 远程步 |  | 10→7 |  | 18→20 | 250→300 | 67→80 |  |  |
| 周边 | 西南山弓手 | `shaosong_xn_shangong` | T1 远程步 |  | 8→7 |  |  |  |  |  |  |
| 周边 | 部族弓手 | `ssf_buzu_gong` | T1 远程步 |  | 10→7 |  | 18→20 | 240→300 | 65→80 | 远程 3k_main_unit_bow_wooden_composite_militia → 3k_main_unit_bow_wooden_composite |  |


### 器械与战象（8 个）

**护甲或近防变化 8 以上**（8 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 炮车营 | `shaosong_jin_paoying` | T3 器械 | 7→20 | 5→10 |  | 18→28 | 1200→820 | 320→210 |  |  |
| 宋 | 八牛弩 | `shaosong_bayinu` | T4 器械 | 7→26 | 5→12 |  | 18→34 | 1200→1180 | 320→300 |  |  |
| 宋 | 配重炮车 | `shaosong_paoche` | T4 器械 | 7→26 | 5→12 |  | 18→34 | 1200→1180 | 320→300 |  |  |
| 宋 | 床子弩 | `shaosong_chuangzinu` | T3 器械 | 7→20 | 5→10 |  | 18→28 | 1200→820 | 320→210 |  |  |
| 西夏 | 泼喜军 | `shaosong_poxijun` | T3 器械 | 7→20 | 5→10 |  | 18→28 | 1200→820 | 320→210 |  |  |
| 周边 | 披甲王象 | `ssf_xiang_wang` | T4 战象 | 7→32 | 12→14 |  | 40→44 | 1500→1580 |  |  |  |
| 周边 | 战象 | `ssf_xiang_zhan` | T3 战象 | 7→20 | 9→10 |  | 34→36 | 1200→1250 |  |  |  |
| 周边 | 驯象队 | `ssf_xiang_xun` | T3 战象 | 7→20 | 2→10 |  | 38→36 |  | 330→320 |  |  |


## 五、需要注意的地方

1. **造价有升有降。** 招牌兵大多变贵（如铁浮屠 1875→2300），一批原本高于档位的旧版兵种变便宜；同档兵种从此同价。
2. **冲击骑仍怕久战。** 30 骑对 120 人被围着打，弓手出手次数是骑兵的四倍。重定只消除了弓手格挡过高这个放大因素，冲锋、撤出、再冲锋的用法不变。
3. **下马步战的骑兵仍保留远程减伤。** 三国全战的下马是引擎功能（`composed_entities.can_be_dismounted`），下马后沿用同一行 `land_units`，数据表里没有下马远程减伤，数据层面改不了。
4. **只改了数值。** AI 招募权重按档位算，不变。
5. **兵种说明不再写死数字。** 兵种描述由名册的 `tier_why` + `note` 拼成；21 个旧版兵种的说明里写着「甲按 T2 给 26」「近防提到 25」这类数字，已随重定过时，改写为不带数字的版本（`LEGACY_NOTE_OVERRIDES`）。这 21 个兵种目前在游戏里显示的是 `!!!shaosong.loc` 里的旧版简短描述（如背嵬「张宪统领的背嵬骑。」），玩家原本就看不到这些数字，热修补丁因此不改文本。

## 六、代码改在哪

- `v4_pipeline/gen_shaosong_v4.py`：`TIER_DEFAULTS`（远程近防）、`CAV_CHARGE_FLOOR` / `CAV_CHARGE_CAP`、`THIN_ARMOUR_RE`（「战马不披甲」不算甲薄）/ `KEEP_ARMOUR_IDS`、`LEGACY_WEAPON_OVERRIDES`、`ELITE_MELEE` / `elite_melee()`、`LEGACY_NOTE_OVERRIDES`；`upgrade_existing_unit()` 里的双向重定与换兵器；`make_unit()` 与 `upgrade_existing_unit()` 写骑兵 `missile_resist`；`compute_changes()` 记录远程减伤。
- `v4_pipeline/pack_v4/cav_missile_resist.py`：远程减伤档位、神臂克敌加成、冲击骑冲撞兵器的唯一定义。
- `v4_pipeline/pack_v4/compile_units_and_vmds.py`：写 `damage_mod_missile`、改弹丸加成、给冲击骑换冲撞兵器副本并生成副本行（只在编译绍宋时生效，元末共用编译器但不受影响）。

## 七、验证

- `tests/test_cav_missile_resist.py` 20 项通过：全部兵种等于档位（含护甲例外）、远程近防新表、骑兵冲锋上下限、换兵器与弹药不变、远程减伤取值与记录、弹丸加成与缺弹丸报错、提交的明细等于生成器当前输出、兵种说明不写死属性数字、「战马不披甲」不误判为甲薄、T5/T6 冲击骑近防新值、背嵬与铁鹞子的精锐单手枪、T4 以上近战兵种换精锐款兵器、冲击骑冲撞兵器的命名与生成。完整生成器与编译器本机跑不起来，测试离线调用生成器函数；编译器改动只做了语法检查。
- 热修补丁回读：明细 1218 项全部对上，没有改到明细以外的字段，弹药不变，154 个骑兵远程减伤等于档位值，四种弹丸只改了对骑兵加成，51 个冲击骑的冲撞兵器副本只改了冲撞两项。
- **待实测**：背嵬冲锋弓手的杀伤是否明显提高、冲撞人数 1～4 是否合适；背嵬甲骑对中条山弓手、各档弓手对同档冲击骑的近战；骑兵面板远程减伤；神臂弓对重骑每箭伤害与加成 150 是否合适；造价变化是否可接受。

## 八、本地热修补丁（过渡用）

- `python hotfixes/bug024_legacy_unit_stats/make_plan_tsv.py`：从生成器离线输出重新生成明细 TSV。
- `python hotfixes/bug024_legacy_unit_stats/build_hotfix.py --pack ... --vanilla ... --rpfm ... --schema ... --out ...`：从工坊包导出相关表，按明细与远防规则打成 `!shaosong_bug024_hotfix.pack`，回读核对。拷到游戏 `data` 目录、在启动器里勾选并排在剧情主包之前。
- **正式包重出后必须删掉这个补丁**；工坊 `shaosong.pack` 一旦更新，补丁也必须重建，否则会把兵种与弹丸退回旧数据。

## 九、变更记录

- 第一步（只抬不降）：旧版兵种低于档位的补齐，高于档位的保留。已被第二步取代。
- 冲锋：实测背嵬冲进弓兵阵杀伤太低，查明普通兵器冲撞伤害为 0，给 T3～T6 冲击骑开冲撞（每匹马 1～4 人）。
- 攻击：兵器伤害几乎不随档位提升，T4 以上近战兵种换同款精锐兵器（51 个）。
- T6 骑兵加强：实测后认为顶级骑兵偏弱，T6 冲击骑近防 38→48、T5 30→36，背嵬甲骑与铁鹞子换精锐单手枪。
- 骑兵远防：先做过「神臂克敌命中后挂破甲状态」，因为状态期间其他弓手的箭也沾光、且加法会把无减伤目标减成负数，改为每一箭自带对骑兵加成。
- 第二步（双向重定）：实测背嵬打不过弓手后，全部兵种按档位双向重定，远程近防改为同档近战的一半。
