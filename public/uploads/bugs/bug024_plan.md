# BUG-024 解决方案：旧版沿用兵种按档位补齐数值（防御 + 攻击 + 士气造价，全兵类）

- 对应 Bug：BUG-024「绍宋所有骑兵数据异常（主要是防御力）」，含并入的 BUG-019；同根因顺带覆盖步兵、器械、战象（可关联 BUG-005）
- 核对对象：工坊 `shaosong.pack`（3846533247，2026-11-29 版）、`Mod-Shaosong/v4_pipeline/shaosong_roster_v4.json`、原版 `database.pack`
- 状态：**生成器已改（方案一），附本地热修补丁（方案二）；尚未重跑完整生成器、未重出正式包、未进游戏实测**
- 整理：2026-11-29（第二版：加入攻击、士气造价、T6 护甲、全兵类）
- 配套明细：同目录 `bug024_plan.tsv`（每行一个兵种一个字段，共 577 行，便于直接落地与核对）
- 修复 PR：https://github.com/TotalWarMod/Mod-Shaosong/pull/1（文中的代码与脚本路径都在 Mod-Shaosong 仓库）

## 一、问题出在哪

1. **包里的数值就是名册里的设计值。** 用 rpfm 导出包内 `land_units`，567 个兵种的护甲、近防与名册逐个比对，0 处不一致，不是打包出错。
2. **旧版沿用的兵种没有按档位重定数值。** `gen_shaosong_v4.py` 里新建兵种走 `make_unit()`：护甲、近防、士气、造价、维护套档位基准表 `TIER_DEFAULTS`，骑兵冲锋还有按档位的下限。旧版兵种走 `upgrade_existing_unit()`，这些数值从旧数据 `merged_shaosong.json` 原样照抄，只取整、不比档位。旧数据大多直接是原版三国底版的数值。
3. **结果：招牌兵种反而比同档的普通兵种弱。** 255 个旧版兵种中 204 个至少有一项低于本档基准，64 个的护甲或近防差 8 点以上。骑兵里最典型：

| 对比 | 档位 | 护甲 | 近防 | 冲锋 | 远程 |
|---|---|---|---|---|---|
| 拐子马（旧版） | 金 T5 冲击骑 | 45 | **12** | 226 | — |
| 东路军冲锋长枪骑（v4 新建，同势力） | 金 T5 冲击骑 | 53 | 30 | 320 | — |
| 铁浮屠（旧版） | 金 T6 冲击骑 | 62 | **20** | 287 | — |
| 合扎猛安铁骑（v4 新建） | 金 T6 冲击骑 | 62 | 38 | 380 | — |
| 猛安重箭骑（旧版） | 金 T4 弓骑 | 45 | **6** | — | **25+8** |
| 同档 v4 新建弓骑（中位数） | T4 弓骑 | 32 | 28 | — | 46+16 |

## 二、攻击这块怎么看

三国全战的单位没有「近战攻击」数值：`land_units.melee_attack` 原版全是 0，生成器也强制写 0。攻击力由三部分决定：

1. **冲锋 `charge_bonus`**：生成器给新建骑兵定了按档位的下限（冲击骑 T5 320、T6 380 等），旧版骑兵没走这一步。这是攻击上和防御同一个根因的问题，**按下限补齐**：30 个。
2. **近战兵器伤害 `melee_weapons`**：原版本身就不按档位分，同一把长枪从 T3 到 T6 都是 9+36，v4 新建兵种也一样，所以没有档位基准可对，**不整体拉档**。只做「同款兵器升级」：同档同类的新建兵种用的是同一兵器的精锐款（如 `_militia`→标准款、标准款→`_elite`），旧版就跟着换：3 个。弓弩手的佩刀不动。
3. **远程弹丸**：v4 新建远程兵种大量用了自建弹丸（硬弓、神臂弓等），旧版仍用原版普通弓弩，差距明显（T4 弓骑旧版 33 对新建 62）。**换成同档同类新建兵种在用的远程兵器**：14 个。规则：只换同类（弓换弓、弩换弩），射程缩短超过 20 的不换；神臂弓、克敌弓是宋军专属，不给别家；弹药数不动。

## 三、调整原则

- **只抬不降**：每一项低于本档基准的抬到基准；本来就高的保留（如骑军直属甲骑近防 48）。
- **基准就是生成器里现行的 `TIER_DEFAULTS` 与冲锋下限**，不另立新标准。
- **名册写明「甲薄」「无甲」「不披甲」「甲不重」的，护甲不动**，其他项照抬。
- **T6 护甲统一 62**：铜面背嵬骑、背嵬甲骑、铁鹞子、骑军直属甲骑由 53 抬到 62，与合扎猛安铁骑同档；抬完后五支 T6 重骑的护甲、近防、冲锋同档，铁浮屠的区别留在全力击退、免疫惊吓等专属词条上。
- **士气、造价、维护一并拉到档位**：防御抬了不抬造价，这批兵会变得过于划算。

档位基准（格式：护甲 / 近防 / 士气 / 造价 / 维护，骑兵另列冲锋下限）：

| 兵类 | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|
| 近战步 `inf_mel` | 16 / 14 / 22 / 360 / 95 | 24 / 24 / 29 / 540 / 140 | 32 / 32 / 36 / 740 / 190 | 45 / 42 / 44 / 960 / 245 | 53 / 52 / 54 / 1250 / 315 | 60 / 60 / 66 / 1750 / 440 |
| 枪兵 `inf_spr` | 16 / 12 / 22 / 360 / 95 | 24 / 20 / 29 / 540 / 140 | 32 / 26 / 36 / 740 / 190 | 45 / 36 / 44 / 960 / 245 | 53 / 46 / 54 / 1250 / 315 | 60 / 56 / 66 / 1700 / 430 |
| 长枪 `inf_pik` | 16 / 10 / 22 / 350 / 90 | 24 / 16 / 28 / 520 / 135 | 32 / 24 / 35 / 720 / 185 | 45 / 32 / 43 / 940 / 240 | 53 / 42 / 52 / 1220 / 310 | 60 / 52 / 64 / 1680 / 425 |
| 远程步 `inf_mis` | 7 / 8 / 20 / 300 / 80 | 20 / 12 / 26 / 480 / 125 | 26 / 16 / 33 / 680 / 175 | 32 / 24 / 41 / 900 / 230 | 45 / 34 / 50 / 1180 / 300 | 53 / 44 / 62 / 1620 / 410 |
| 近战骑 `cav_mel` | 16 / 14 / 24 / 560 / 145 / 冲100 | 24 / 18 / 30 / 760 / 195 / 冲140 | 32 / 26 / 38 / 980 / 250 / 冲170 | 45 / 34 / 46 / 1260 / 320 / 冲195 | 53 / 42 / 54 / 1600 / 405 / 冲220 | 62 / 50 / 66 / 2150 / 540 / 冲250 |
| 冲击骑 `cav_shk` | 16 / 10 / 24 / 580 / 150 / 冲150 | 24 / 12 / 30 / 780 / 200 / 冲200 | 32 / 18 / 38 / 1020 / 260 / 冲240 | 45 / 24 / 46 / 1320 / 335 / 冲280 | 53 / 30 / 54 / 1680 / 425 / 冲320 | 62 / 38 / 68 / 2300 / 580 / 冲380 |
| 弓骑 `cav_mis` | 12 / 10 / 22 / 480 / 125 / 冲50 | 20 / 14 / 28 / 700 / 180 / 冲65 | 26 / 20 / 36 / 940 / 240 / 冲85 | 32 / 28 / 44 / 1220 / 310 / 冲105 | 45 / 36 / 52 / 1560 / 395 / 冲120 | 53 / 42 / 64 / 2050 / 515 / 冲135 |
| 器械 `art_siege` | — | — | 20 / 10 / 28 / 820 / 210 | 26 / 12 / 34 / 1180 / 300 | — | — |
| 战象 `elph` | — | — | 20 / 10 / 36 / 1250 / 320 | 32 / 14 / 44 / 1580 / 400 | — | — |

## 四、影响面

| 项目 | 涉及兵种数 |
|---|---|
| 护甲 | 111 |
| 近防 | 147 |
| 冲锋 | 30 |
| 士气 | 86 |
| 造价 | 104 |
| 维护 | 82 |
| 近战兵器 | 3 |
| 远程兵器 | 14 |

按兵类：骑兵 57 个、近战步兵 86 个、远程步兵 53 个、器械与战象 8 个，共 204 个。

## 五、调整清单

格式「现值→建议值」，空格表示该项不动。每组内按 金 → 宋 → 西夏 → 周边、档位从高到低排列。


### 骑兵（57 个）

**主要偏差**（护甲或近防差 8 点以上，23 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 铁浮屠 | `shaosong_tiefutu` | T6 冲击骑 |  | 20→38 | 287→380 | 54→68 | 1875→2300 | 500→580 |  |  |
| 金 | 拐子马 | `shaosong_guaizima` | T5 冲击骑 | 45→53 | 12→30 | 226→320 | 46→54 | 1350→1680 | 360→425 |  |  |
| 金 | 猛安重箭骑 | `shaosong_mengan_zhongjian` | T4 弓骑 |  | 6→28 | 84→105 | 38→44 | 1050→1220 | 281→310 | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → ud3_mw_yinggong（46+16，射程180） | 同类的长梢大弓射程只有 160，改用同档射程相近的 ud3_mw_yinggong |
| 金 | 奚骑 | `shaosong_xiqi` | T2 弓骑 |  | 6→14 | 56→65 | 26→28 |  |  |  |  |
| 宋 | 背嵬甲骑 | `shaosong_yue_beiwei` | T6 冲击骑 | 53→62 | 28→38 | 260→380 | 54→68 | 1800→2300 | 480→580 |  |  |
| 宋 | 铜面背嵬骑 | `shaosong_tongmian` | T6 冲击骑 | 53→62 | 30→38 | 281→380 | 54→68 | 1700→2300 | 453→580 |  |  |
| 宋 | 骑军直属甲骑 | `shaosong_qijun_zhishu` | T6 冲击骑 | 53→62 |  |  | 54→68 | 1950→2300 | 520→580 |  |  |
| 宋 | 赤心骑 | `shaosong_chixin` | T5 近战骑 | 45→53 | 28→42 | 200→220 | 46→54 | 1350→1600 | 294→405 |  |  |
| 宋 | 亲兵第二指挥 | `shaosong_liuqi_qinbing` | T5 冲击骑 |  | 12→30 | 256→320 | 49→54 | 1350→1680 | 360→425 |  | 护甲按设计不动（名册：甲薄） |
| 宋 | 御营甲骑 | `shaosong_yuying_jiaqi` | T5 冲击骑 |  | 12→30 | 250→320 | 46→54 | 1350→1680 | 297→425 |  |  |
| 宋 | 选锋突骑 | `shaosong_yuying_tuqi` | T4 近战骑 | 32→45 | 22→34 | 165→195 | 38→46 | 1050→1260 | 297→320 |  |  |
| 宋 | 西军马军 | `shaosong_xijun_maqi` | T3 冲击骑 |  | 8→18 | 215→240 | 32→38 | 800→1020 | 231→260 |  |  |
| 宋 | 厢军游骑 | `shaosong_xiangjun_youqi` | T2 近战骑 |  | 9→18 |  |  |  |  |  |  |
| 西夏 | 铁鹞子 | `shaosong_tieyaozi` | T6 冲击骑 | 53→62 | 20→38 | 262→380 | 54→68 | 1800→2300 | 480→580 |  |  |
| 西夏 | 铁鹞护军 | `shaosong_xia_hujun` | T4 近战骑 | 32→45 | 19→34 | 156→195 | 38→46 | 1200→1260 |  |  |  |
| 西夏 | 嵬名重弓骑 | `shaosong_xia_zhonggongqi` | T4 弓骑 |  | 6→28 | 84→105 | 38→44 | 1050→1220 | 281→310 | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → 3k_main_unit_bow_long_siyah_horn（40+10，射程200） |  |
| 西夏 | 捉生军 | `shaosong_xia_zhuosheng` | T3 冲击骑 |  | 10→18 |  | 32→38 |  |  |  | 护甲按设计不动（名册：甲不重） |
| 周边 | 大铠骑射武者 | `ssf_wa_dayoroi` | T4 弓骑 |  | 20→28 | 84→105 |  | 1200→1220 |  |  |  |
| 周边 | 蒙古弓骑 | `shaosong_wai_menggu` | T3 弓骑 |  | 6→20 | 56→85 | 32→36 | 800→940 | 211→240 | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → 3k_main_unit_bow_long_siyah_horn（40+10，射程200） |  |
| 周边 | 重弓骑 | `ssf_pijia_zhonggong` | T3 弓骑 |  | 12→20 | 84→85 |  |  |  | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → 3k_main_unit_bow_long_siyah_horn（40+10，射程200） |  |
| 周边 | 蕃部弓骑 | `ssf_tubo_gongqi` | T2 弓骑 |  | 6→14 | 56→65 |  |  |  |  |  |
| 周边 | 部众斥候 | `ssf_mumin_chihou` | T2 弓骑 |  | 6→14 | 56→65 |  |  |  |  |  |
| 周边 | 骑马郎党 | `ssf_wa_qima_langdang` | T2 弓骑 |  | 6→14 | 56→65 |  |  |  |  |  |


**其余**（34 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 契丹亲骑 | `shaosong_jin_qidan_guard` | T3 近战骑 | 26→32 | 19→26 | 156→170 | 32→38 |  |  |  |  |
| 金 | 女真轻骑 | `shaosong_nvzhen_qingqi` | T2 冲击骑 |  | 8→12 |  |  |  |  |  |  |
| 宋 | 党项弓骑 | `shaosong_dangxiang_gongqi` | T3 弓骑 |  | 15→20 |  |  | 923→940 | 203→240 | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → 3k_main_unit_bow_long_siyah_horn（40+10，射程200） |  |
| 宋 | 五马山骑 | `shaosong_wumashan_qi` | T2 近战骑 | 20→24 | 12→18 | 120→140 |  | 750→760 |  |  |  |
| 西夏 | 党项弓骑 | `shaosong_xia_gongqi` | T3 弓骑 |  |  |  | 32→36 | 900→940 |  |  |  |
| 周边 | 斡鲁朵宫卫骑 | `ssf_pishi_woluduo` | T4 近战骑 | 42→45 | 32→34 |  | 44→46 | 1250→1260 |  |  |  |
| 周边 | 鹰扬甲骑 | `ssf_gl_yingyang` | T4 近战骑 | 42→45 | 30→34 |  | 44→46 | 1250→1260 |  |  |  |
| 周边 | 古拉姆甲骑 | `ssf_tujue_ghulam` | T4 冲击骑 | 42→45 |  | 226→280 | 44→46 | 1300→1320 |  |  |  |
| 周边 | 王军精骑 | `ssf_pagan_jingqi` | T4 冲击骑 | 38→45 |  |  | 44→46 | 1200→1320 | 320→335 |  |  |
| 周边 | 皮室甲骑 | `ssf_pishi_jiaqi` | T4 冲击骑 |  | 18→24 | 230→280 | 44→46 | 1300→1320 |  |  |  |
| 周边 | 亦都护亲骑 | `ssf_huihu_qinqi` | T3 近战骑 | 30→32 | 24→26 | 156→170 |  |  |  |  |  |
| 周边 | 蒙兀拔都骑 | `ssf_mengwu_baatar` | T3 近战骑 | 30→32 | 24→26 | 165→170 |  | 950→980 |  |  |  |
| 周边 | 蒲甘骑 | `ssf_pagan_qi` | T3 近战骑 | 28→32 | 22→26 | 156→170 | 36→38 | 940→980 |  |  |  |
| 周边 | 契丹弓骑 | `ssf_qidan_gongqi` | T3 弓骑 |  |  |  |  |  |  | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → 3k_main_unit_bow_long_siyah_horn（40+10，射程200） |  |
| 周边 | 贵族弓骑 | `ssf_tubo_guigong` | T3 弓骑 |  |  |  |  |  |  | 远程 3k_main_unit_bow_wooden_composite（25+8，射程200） → 3k_main_unit_bow_long_siyah_horn（40+10，射程200） |  |
| 周边 | 伴当那可儿 | `ssf_pijia_naker` | T3 冲击骑 | 30→32 |  |  |  |  |  |  |  |
| 周边 | 塔塔儿刀骑 | `ssf_tatar_daoqi` | T3 冲击骑 | 30→32 | 16→18 |  | 36→38 | 1000→1020 |  |  |  |
| 周边 | 契丹枪骑 | `ssf_qidan_qiangqi` | T3 冲击骑 | 30→32 | 14→18 |  | 36→38 | 980→1020 |  |  |  |
| 周边 | 契丹轻骑 | `shaosong_wai_qidan` | T3 冲击骑 |  |  |  | 34→38 |  |  |  |  |
| 周边 | 康里枪骑 | `ssf_tujue_kangli` | T3 冲击骑 | 30→32 |  |  | 36→38 | 1000→1020 |  |  |  |
| 周边 | 神骑军 | `ssf_gl_shenqi` | T3 冲击骑 |  | 16→18 |  |  | 1000→1020 |  |  |  |
| 周边 | 金山甲骑 | `ssf_naiman_jiaqi` | T3 冲击骑 |  |  | 232→240 |  |  |  |  |  |
| 周边 | 长刀骑兵 | `shaosong_changdao_qi` | T3 冲击骑 |  |  |  | 34→38 |  |  |  |  |
| 周边 | 套马杆骑 | `ssf_mumin_taoma` | T2 近战骑 | 20→24 | 17→18 |  |  | 700→760 | 185→195 |  |  |
| 周边 | 皮甲刀骑 | `ssf_pijia_daoqi` | T2 近战骑 |  | 14→18 |  |  |  |  |  |  |
| 周边 | 回鹘弓骑 | `ssf_huihu_gongqi` | T2 弓骑 |  | 10→14 | 56→65 |  |  |  |  |  |
| 周边 | 高丽弓骑 | `ssf_gl_gongqi` | T2 弓骑 |  | 10→14 | 56→65 |  |  |  |  |  |
| 周边 | 回鹘枪骑 | `ssf_huihu_qiangqi` | T2 冲击骑 |  | 8→12 |  |  |  |  |  |  |
| 周边 | 皮甲枪骑 | `ssf_pijia_qiangqi` | T2 冲击骑 |  | 8→12 |  |  |  |  |  |  |
| 周边 | 蕃骑 | `ssf_tubo_fanqi` | T2 冲击骑 | 22→24 | 8→12 |  |  | 760→780 |  |  |  |
| 周边 | 长矛骑 | `ssf_tubo_maoqi` | T2 冲击骑 | 22→24 | 10→12 |  |  | 720→780 | 190→200 |  |  |
| 周边 | 牧民游骑 | `ssf_tubo_muqi` | T1 近战骑 |  |  |  |  | 520→560 | 140→145 |  |  |
| 周边 | 牧民弓骑 | `ssf_mumin_gongqi` | T1 弓骑 |  |  |  | 20→22 | 450→480 | 120→125 |  |  |
| 周边 | 牧民游骑 | `ssf_mumin_youqi` | T1 冲击骑 |  |  |  |  | 560→580 |  |  | 护甲按设计不动（名册：不披甲） |


### 近战步兵（86 个）

**主要偏差**（护甲或近防差 8 点以上，23 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 合扎枪卫 | `shaosong_jin_guard_spear` | T5 枪兵 | 45→53 | 35→46 |  |  | 1000→1250 | 265→315 |  |  |
| 金 | 汉儿重盾枪军 | `shaosong_jin_dunqiang` | T3 枪兵 |  | 18→26 |  |  |  |  |  |  |
| 金 | 签军枪手 | `shaosong_qianjun_qiang` | T1 枪兵 | 7→16 | 6→12 |  | 18→22 |  |  |  |  |
| 宋 | 背嵬长斧 | `shaosong_zhang_beiwei` | T6 近战步 | 53→60 | 38→60 |  | 54→66 | 1350→1750 | 358→440 |  |  |
| 宋 | 夜叉背嵬 | `shaosong_yecha` | T5 近战步 | 45→53 | 21→52 |  | 44→54 | 1000→1250 | 260→315 |  |  |
| 宋 | 御前班直 | `shaosong_banzhi` | T5 近战步 |  | 39→52 |  |  | 1150→1250 | 305→315 |  |  |
| 宋 | 长枪硬弩 | `shaosong_yue_qiangnu` | T5 枪兵 | 45→53 | 35→46 |  | 44→54 |  | 260→315 |  |  |
| 宋 | 八字军 | `shaosong_bazijun` | T4 近战步 | 32→45 |  |  |  | 800→960 |  |  |  |
| 宋 | 御营长斧手 | `shaosong_yuying_changfu` | T4 近战步 |  | 30→42 |  | 40→44 |  |  |  |  |
| 宋 | 御营长枪手 | `shaosong_yuying_qiang` | T4 枪兵 |  | 12→36 |  | 36→44 | 800→960 | 213→245 |  |  |
| 宋 | 西军步人甲 | `shaosong_xijun_buren` | T4 枪兵 |  | 26→36 |  | 38→44 | 842→960 | 200→245 |  |  |
| 宋 | 水寨选锋 | `shaosong_shuijun_xuanfeng` | T3 近战步 | 26→32 | 24→32 |  | 30→36 | 650→740 | 175→190 |  |  |
| 宋 | 蕃部枪手 | `shaosong_fan_qiang` | T2 长枪 | 20→24 | 6→16 |  | 24→28 | 450→520 | 120→135 |  |  |
| 宋 | 厢军枪手 | `shaosong_xiangjun_qiang` | T2 枪兵 |  | 6→20 |  |  |  |  |  |  |
| 宋 | 州军盾枪手 | `shaosong_song_zhou_dunqiang` | T2 枪兵 | 20→24 | 12→20 |  |  |  |  | 近战 3k_main_unit_1h175_spear_militia（5+20） → 3k_main_unit_1h175_spear（7+24） |  |
| 宋 | 水寨盾枪手 | `shaosong_shuijun_dunqiang` | T2 枪兵 | 20→24 | 12→20 |  | 28→29 |  |  |  |  |
| 西夏 | 步跋子亲军 | `shaosong_xia_bubazi_guard` | T4 近战步 | 32→45 | 19→42 |  | 36→44 | 800→960 | 213→245 |  |  |
| 西夏 | 党项长枪卫 | `shaosong_xia_qiangwei` | T3 长枪 |  | 6→24 |  | 30→35 | 600→720 | 160→185 |  |  |
| 周边 | 王卫 | `ssf_khmer_wangwei` | T4 近战步 | 40→45 | 32→42 |  | 42→44 | 900→960 | 240→245 |  |  |
| 周边 | 日本武士 | `shaosong_wai_riben` | T3 近战步 | 26→32 | 20→32 |  | 34→36 |  | 185→190 |  |  |
| 周边 | 降魔军 | `ssf_gl_xiangmo` | T3 近战步 | 26→32 | 24→32 |  |  |  |  |  |  |
| 周边 | 加齐志愿兵 | `ssf_lvzhou_ghazi` | T2 近战步 | 20→24 | 16→24 |  |  | 520→540 |  |  |  |
| 周边 | 齐军戟手 | `shaosong_qi_ji` | T2 长枪 |  | 6→16 |  | 24→28 | 479→520 |  |  |  |


**其余**（63 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 谋克甲士 | `shaosong_mouke_jiashi` | T4 近战步 |  |  |  |  | 900→960 | 240→245 |  |  |
| 金 | 女真步战刀军 | `shaosong_jin_zhongdao` | T3 近战步 | 26→32 |  |  |  | 700→740 | 185→190 |  |  |
| 金 | 汉儿戟手 | `shaosong_haner_ji` | T2 长枪 |  |  |  | 26→28 | 488→520 |  |  |  |
| 宋 | 御营刀盾手 | `shaosong_yuying_daodun` | T4 近战步 |  |  |  | 40→44 | 800→960 | 200→245 | 近战 3k_main_unit_1h095_sword_single_edge（25+8） → 3k_main_unit_1h095_sword_single_edge_elite（30+10） |  |
| 宋 | 簪花亲兵 | `shaosong_zanhua` | T4 近战步 |  |  |  |  | 800→960 | 213→245 |  |  |
| 宋 | 寨主亲卫 | `shaosong_shuijun_huwei` | T3 近战步 | 26→32 |  |  |  | 700→740 | 185→190 |  |  |
| 宋 | 西军刀盾 | `shaosong_xijun_daodun` | T3 近战步 |  |  |  | 34→36 | 600→740 | 179→190 |  |  |
| 宋 | 陕洛义军 | `shaosong_shanluo_dao` | T3 近战步 | 26→32 | 30→32 |  | 34→36 | 650→740 | 175→190 |  |  |
| 宋 | 水寨大矛手 | `shaosong_dt_damao` | T3 枪兵 |  |  |  | 30→36 | 700→740 | 185→190 |  |  |
| 宋 | 太行山民 | `shaosong_taihang_shanmin` | T2 枪兵 | 20→24 |  |  | 28→29 |  |  |  |  |
| 宋 | 乡兵枪手 | `shaosong_xiangbing_qiang` | T1 长枪 |  | 6→10 |  | 20→22 |  |  |  |  |
| 宋 | 叛军戟手 | `shaosong_pan_ji` | T1 长枪 |  | 6→10 |  | 20→22 |  |  |  |  |
| 宋 | 土兵枪手 | `shaosong_tubing_qiang` | T1 枪兵 |  | 6→12 |  |  |  |  |  |  |
| 宋 | 梁山渔民 | `shaosong_ls_yumin` | T1 枪兵 |  | 6→12 |  | 20→22 |  |  |  |  |
| 宋 | 河北流民军 | `shaosong_liumin_qiang` | T1 枪兵 |  | 6→12 |  |  |  |  |  |  |
| 西夏 | 金牌御卫 | `shaosong_jinpai` | T5 近战步 |  |  |  |  | 1200→1250 |  | 近战 3k_main_unit_1h095_sword_double_edge（20+15） → 3k_main_unit_1h095_sword_double_edge_elite（28+21） |  |
| 西夏 | 步跋子 | `shaosong_xia_bubazi` | T2 近战步 |  | 19→24 |  |  |  |  |  |  |
| 西夏 | 撞令郎 | `shaosong_xia_zhuangling` | T1 长枪 |  | 6→10 |  |  |  |  |  | 护甲按设计不动（名册：无甲） |
| 周边 | 家子郎等 | `ssf_wa_ienoko` | T4 近战步 | 40→45 | 38→42 |  |  |  |  |  |  |
| 周边 | 鹰扬龙虎亲卫 | `ssf_gl_qinwei` | T4 近战步 | 42→45 | 40→42 |  |  |  |  |  |  |
| 周边 | 北面武士 | `ssf_wa_beimian` | T3 近战步 | 30→32 | 30→32 |  |  |  |  |  |  |
| 周边 | 占城甲士 | `ssf_champa_jiashi` | T3 近战步 | 28→32 | 28→32 |  | 34→36 | 700→740 | 187→190 |  |  |
| 周边 | 山寨勇士 | `ssf_tai_shanzhai` | T3 近战步 | 28→32 | 26→32 |  | 34→36 | 680→740 | 180→190 |  |  |
| 周边 | 徒步武者 | `ssf_wa_tubu_wuzhe` | T3 近战步 | 30→32 |  |  |  |  |  |  |  |
| 周边 | 海上勇士 | `ssf_malay_haishang` | T3 近战步 | 26→32 | 28→32 |  |  |  |  |  |  |
| 周边 | 港主卫士 | `ssf_malay_gangzhu` | T3 近战步 | 30→32 | 30→32 |  |  |  |  |  |  |
| 周边 | 熟练水手 | `ssf_wa_shuijun_jing` | T3 近战步 | 26→32 | 26→32 |  |  |  |  |  |  |
| 周边 | 王军刀盾 | `ssf_khmer_wangjun_dao` | T3 近战步 | 30→32 | 30→32 |  |  |  |  |  |  |
| 周边 | 王宫卫队 | `ssf_pagan_gongwei` | T3 近战步 | 28→32 | 28→32 |  |  |  |  |  |  |
| 周边 | 精勇甲士 | `ssf_gl_jingyong_jia` | T3 近战步 |  | 30→32 |  |  |  |  |  |  |
| 周边 | 舟师勇士 | `ssf_shuibing_yongshi` | T3 近战步 | 28→32 | 26→32 |  | 34→36 | 680→740 | 180→190 |  |  |
| 周边 | 恶僧 | `ssf_wa_eseng` | T3 长枪 | 26→32 |  |  |  |  |  |  |  |
| 周边 | 勐卫 | `ssf_tai_mengwei` | T3 枪兵 | 30→32 | 24→26 |  |  |  |  |  |  |
| 周边 | 吐蕃甲士长矛 | `ssf_tubo_jiashi` | T3 枪兵 |  | 24→26 |  |  |  |  |  |  |
| 周边 | 衣川守兵 | `ssf_wa_koromogawa` | T3 枪兵 | 30→32 | 22→26 |  |  |  |  |  |  |
| 周边 | 俘囚山兵 | `ssf_wa_fuqiu_shan` | T2 近战步 | 20→24 | 20→24 |  |  |  |  |  |  |
| 周边 | 勐兵刀盾 | `ssf_tai_daodun` | T2 近战步 | 22→24 | 20→24 |  |  |  |  |  |  |
| 周边 | 占城刀盾 | `ssf_champa_daodun` | T2 近战步 | 22→24 |  |  |  |  |  |  |  |
| 周边 | 大众 | `ssf_wa_dazhong` | T2 近战步 | 20→24 | 18→24 |  |  | 520→540 |  |  |  |
| 周边 | 峒丁刀牌 | `shaosong_dongding_dao` | T2 近战步 | 23→24 |  |  |  |  |  |  |  |
| 周边 | 峒刀手 | `shaosong_miao_dao` | T2 近战步 |  |  |  |  | 520→540 | 139→140 |  |  |
| 周边 | 濑户内海贼众 | `ssf_wa_haizei` | T2 近战步 | 20→24 | 22→24 |  |  |  |  |  |  |
| 周边 | 牦牛皮盾刀手 | `ssf_tubo_daodun` | T2 近战步 | 22→24 | 22→24 |  |  | 520→540 |  |  |  |
| 周边 | 真腊斧盾手 | `ssf_khmer_fudun` | T2 近战步 | 22→24 | 18→24 |  |  |  |  |  |  |
| 周边 | 舟师刀牌 | `ssf_shuibing_daopai` | T2 近战步 | 22→24 | 22→24 |  | 28→29 |  |  |  |  |
| 周边 | 蒲甘刀盾 | `ssf_pagan_daodun` | T2 近战步 | 22→24 |  |  |  |  |  |  |  |
| 周边 | 郎党薙刀 | `ssf_wa_langdang` | T2 近战步 |  | 20→24 |  |  |  |  |  |  |
| 周边 | 部落刀斧手 | `ssf_buzhong_daofu` | T2 近战步 |  | 19→24 |  |  |  |  |  |  |
| 周边 | 随院僧徒 | `ssf_gl_sengtu` | T2 近战步 | 20→24 | 20→24 |  |  | 500→540 | 130→140 |  |  |
| 周边 | 马来剑士 | `ssf_malay_jian` | T2 近战步 | 22→24 |  |  |  |  |  |  |  |
| 周边 | 保胜长枪 | `ssf_gl_baosheng_qiang` | T2 枪兵 |  | 18→20 |  |  |  |  |  |  |
| 周边 | 苗兵 | `shaosong_miao_qiang` | T2 枪兵 | 23→24 | 16→20 |  | 28→29 |  |  |  |  |
| 周边 | 蒲甘枪盾 | `ssf_pagan_qiangdun` | T2 枪兵 | 22→24 |  |  |  |  |  |  |  |
| 周边 | 金山铁矛卒 | `ssf_naiman_tiechang` | T2 枪兵 |  | 16→20 |  |  |  |  |  |  |
| 周边 | 下人刀手 | `ssf_wa_xiaren` | T1 近战步 |  |  |  |  | 340→360 | 90→95 |  |  |
| 周边 | 部族刀手 | `ssf_tubo_dao` | T1 近战步 | 14→16 |  |  |  | 320→360 | 85→95 |  |  |
| 周边 | 勐兵长矛 | `ssf_tai_maoqiang` | T1 枪兵 |  | 10→12 |  |  |  |  |  |  |
| 周边 | 戍堡乡丁 | `ssf_liao_xiangding` | T1 枪兵 |  | 10→12 |  |  |  |  |  |  |
| 周边 | 所从长柄 | `ssf_wa_suocong_qiang` | T1 枪兵 |  | 10→12 |  |  |  |  |  |  |
| 周边 | 神人·寄人 | `ssf_wa_shenren` | T1 枪兵 | 12→16 | 11→12 |  |  | 300→360 | 80→95 |  |  |
| 周边 | 竹枪伏兵 | `ssf_tai_zhuqiang` | T1 枪兵 | 12→16 |  |  |  |  |  |  |  |
| 周边 | 营帐枪手 | `ssf_buzhong_qiang` | T1 枪兵 | 14→16 | 10→12 |  | 20→22 | 300→360 | 80→95 |  |  |
| 周边 | 部族长矛 | `ssf_tubo_mao` | T1 枪兵 |  |  |  |  | 340→360 | 90→95 |  |  |


### 远程步兵（53 个）

**主要偏差**（护甲或近防差 8 点以上，10 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 汉儿强弩军 | `shaosong_jin_jingnu` | T3 远程步 |  | 7→16 |  |  | 540→680 | 145→175 |  |  |
| 宋 | 驻队矢 | `shaosong_zhuduishi` | T6 远程步 | 45→53 | 25→44 |  | 50→62 | 1300→1620 | 349→410 |  |  |
| 宋 | 神臂弓手 | `shaosong_yuying_shenbi` | T4 远程步 |  | 7→24 |  |  | 760→900 | 201→230 | 远程 3k_main_unit_crossbow（18+42，射程220） → ud3_mw_shenbi（22+60，射程280） |  |
| 宋 | 西军神臂弓 | `shaosong_xijun_shenbi` | T3 远程步 |  | 7→16 |  |  | 540→680 | 145→175 |  |  |
| 宋 | 太行猎户 | `shaosong_taihang_lie` | T2 远程步 | 7→20 |  |  |  |  |  |  |  |
| 西夏 | 监军司强弩军 | `shaosong_xia_zhongnu` | T3 远程步 |  | 7→16 |  |  | 540→680 | 145→175 |  |  |
| 周边 | 勐兵猎手 | `ssf_tai_liehu` | T2 远程步 | 12→20 | 10→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 港口弓手 | `ssf_malay_gong` | T2 远程步 | 12→20 | 5→12 |  |  | 420→480 | 110→125 | 远程 3k_main_unit_bow_wooden_composite_militia（22+6，射程180） → 3k_main_unit_bow_wooden_composite（25+8，射程200） |  |
| 周边 | 舟师弓手 | `ssf_shuibing_gong` | T2 远程步 | 12→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 部族猎手 | `ssf_buzu_lie` | T2 远程步 | 12→20 |  |  |  | 460→480 | 120→125 |  |  |


**其余**（43 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 女真重箭步军 | `shaosong_jin_heavy_bow` | T5 远程步 |  | 30→34 |  | 49→50 | 1080→1180 | 290→300 |  | 同档新兵种同类远程是 ud3_mw_changshao（52+18），但射程 160 比现行 250 短，未换 |
| 金 | 女真重弓手 | `shaosong_zhonggong` | T4 远程步 |  |  |  |  |  |  | 远程 3k_main_unit_bow_long_siyah_horn（40+10，射程200） → ud3_mw_yinggong（46+16，射程180） | 同类的长梢大弓射程只有 160，改用同档射程相近的 ud3_mw_yinggong |
| 金 | 汉儿弩手 | `shaosong_haner_nu` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 金 | 签军弓手 | `shaosong_qianjun_gong` | T1 远程步 |  |  |  | 13→20 | 220→300 | 60→80 | 远程 3k_main_unit_bow_wooden_composite_militia（22+6，射程180） → 3k_main_unit_bow_wooden_composite（25+8，射程200） |  |
| 宋 | 摧偏军 | `shaosong_cuipian` | T6 远程步 |  |  |  | 50→62 | 1440→1620 | 385→410 |  |  |
| 宋 | 重箭硬弓手 | `shaosong_yuying_yinggong` | T4 远程步 |  |  |  | 32→41 | 760→900 | 201→230 |  |  |
| 宋 | 中条山弓手 | `shaosong_zhongtiao_gong` | T3 远程步 | 25→26 |  |  | 30→33 |  | 172→175 |  |  |
| 宋 | 关西弓箭手 | `shaosong_fan_gong` | T2 远程步 |  | 11→12 |  | 23→26 |  |  |  |  |
| 宋 | 厢军弩手 | `shaosong_xiangjun_nu` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 宋 | 州军劲弓手 | `shaosong_song_jinggong` | T2 远程步 |  | 6→12 |  | 25→26 | 390→480 | 105→125 |  |  |
| 宋 | 水寨弩手 | `shaosong_shuijun_nu` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 宋 | 县弓手 | `shaosong_xiangbing_gong` | T1 远程步 |  | 5→8 |  | 19→20 | 270→300 | 70→80 | 远程 3k_main_unit_bow_wooden_composite_militia（22+6，射程180） → 3k_main_unit_bow_wooden_composite（25+8，射程200） |  |
| 宋 | 社中弓手 | `shaosong_dt_gong` | T1 远程步 |  |  |  | 18→20 |  |  |  |  |
| 西夏 | 汉军弓手 | `shaosong_xia_hangong` | T2 远程步 |  | 11→12 |  | 23→26 | 390→480 | 105→125 |  |  |
| 西夏 | 西夏汉儿弩军 | `shaosong_xia_nujun` | T2 远程步 |  | 6→12 |  | 25→26 | 420→480 | 110→125 |  |  |
| 周边 | 发弩手 | `ssf_gl_fanu` | T3 远程步 |  | 12→16 |  | 32→33 |  |  |  |  |
| 周边 | 武者弓众 | `ssf_wa_wuzhe_gong` | T3 远程步 | 24→26 |  |  |  |  |  |  |  |
| 周边 | 王军弩手 | `ssf_khmer_wangjun_nu` | T3 远程步 | 24→26 |  |  |  |  |  |  |  |
| 周边 | 下马弓手 | `ssf_buzhong_xiamagong` | T2 远程步 | 18→20 | 11→12 |  |  |  |  |  |  |
| 周边 | 俘囚弓手 | `ssf_wa_fuqiu_gong` | T2 远程步 | 18→20 |  |  |  |  |  |  |  |
| 周边 | 占城弓手 | `ssf_champa_gong` | T2 远程步 | 14→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 占城弩手 | `ssf_champa_nu` | T2 远程步 | 16→20 | 8→12 |  |  |  |  |  |  |
| 周边 | 吹箭手 | `ssf_malay_chuijian` | T2 远程步 | 18→20 |  |  |  |  |  |  |  |
| 周边 | 山地弩手 | `ssf_tai_nu` | T2 远程步 | 16→20 | 8→12 |  |  |  |  |  |  |
| 周边 | 山地猎手 | `ssf_tubo_lie` | T2 远程步 | 16→20 |  |  |  |  |  |  |  |
| 周边 | 山城猎手 | `ssf_gl_shancheng` | T2 远程步 | 18→20 |  |  |  |  |  |  |  |
| 周边 | 山民吹箭 | `ssf_buzu_chuijian` | T2 远程步 | 16→20 |  |  |  |  |  |  |  |
| 周边 | 恶僧弓 | `ssf_wa_eseng_gong` | T2 远程步 | 16→20 | 10→12 |  |  | 460→480 | 120→125 |  |  |
| 周边 | 投枪手 | `ssf_malay_biaoqiang` | T2 远程步 | 18→20 |  |  |  |  |  |  |  |
| 周边 | 步射 | `ssf_wa_bushe` | T2 远程步 | 18→20 | 8→12 |  |  | 460→480 | 120→125 |  |  |
| 周边 | 毒箭猎手 | `ssf_tai_dujian` | T2 远程步 | 14→20 | 8→12 |  |  |  |  |  |  |
| 周边 | 水军弓手 | `ssf_wa_shuijun_gong` | T2 远程步 | 16→20 | 11→12 |  |  | 460→480 | 120→125 |  |  |
| 周边 | 渤海弩手 | `ssf_liao_nushou` | T2 远程步 |  | 8→12 |  |  |  |  |  |  |
| 周边 | 真腊弓手 | `ssf_khmer_gong` | T2 远程步 | 14→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 绿洲弓手 | `ssf_lvzhou_gong` | T2 远程步 | 18→20 | 7→12 |  |  |  |  |  |  |
| 周边 | 绿洲弩手 | `ssf_lvzhou_nu` | T2 远程步 |  | 10→12 |  |  |  |  |  |  |
| 周边 | 蒲甘弓手 | `ssf_pagan_gong` | T2 远程步 | 14→20 |  |  |  |  |  |  |  |
| 周边 | 部族弓手 | `ssf_tubo_gong` | T2 远程步 | 16→20 | 11→12 |  |  | 440→480 | 115→125 |  |  |
| 周边 | 州县弓手 | `ssf_gl_zhouxian_gong` | T1 远程步 |  | 5→8 |  |  | 280→300 | 75→80 | 远程 3k_main_unit_bow_wooden_composite_militia（22+6，射程180） → 3k_main_unit_bow_wooden_composite（25+8，射程200） |  |
| 周边 | 牧民投石 | `ssf_tubo_shi` | T1 远程步 |  |  |  |  | 260→300 | 70→80 |  |  |
| 周边 | 牧民步射 | `ssf_mumin_bushe` | T1 远程步 |  | 7→8 |  |  |  |  |  |  |
| 周边 | 苗寨投石 | `shaosong_miao_shi` | T1 远程步 |  |  |  | 18→20 | 250→300 | 67→80 |  |  |
| 周边 | 部族弓手 | `ssf_buzu_gong` | T1 远程步 |  |  |  | 18→20 | 240→300 | 65→80 | 远程 3k_main_unit_bow_wooden_composite_militia（22+6，射程180） → 3k_main_unit_bow_wooden_composite（25+8，射程200） |  |


### 器械与战象（8 个）

**主要偏差**（护甲或近防差 8 点以上，8 个）

| 阵营 | 兵种 | key | 档位 | 护甲 | 近防 | 冲锋 | 士气 | 造价 | 维护 | 兵器 | 说明 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 金 | 炮车营 | `shaosong_jin_paoying` | T3 器械 | 7→20 | 5→10 |  | 18→28 |  |  |  |  |
| 宋 | 八牛弩 | `shaosong_bayinu` | T4 器械 | 7→26 | 5→12 |  | 18→34 |  |  |  |  |
| 宋 | 配重炮车 | `shaosong_paoche` | T4 器械 | 7→26 | 5→12 |  | 18→34 |  |  |  |  |
| 宋 | 床子弩 | `shaosong_chuangzinu` | T3 器械 | 7→20 | 5→10 |  | 18→28 |  |  |  |  |
| 西夏 | 泼喜军 | `shaosong_poxijun` | T3 器械 | 7→20 | 5→10 |  | 18→28 |  |  |  |  |
| 周边 | 披甲王象 | `ssf_xiang_wang` | T4 战象 | 7→32 | 12→14 |  | 40→44 | 1500→1580 |  |  |  |
| 周边 | 战象 | `ssf_xiang_zhan` | T3 战象 | 7→20 | 9→10 |  | 34→36 | 1200→1250 |  |  |  |
| 周边 | 驯象队 | `ssf_xiang_xun` | T3 战象 | 7→20 | 2→10 |  |  |  |  |  |  |


## 六、需要注意的地方

1. **造价普遍上涨。** 例如铁浮屠 1875→2300、御营甲骑 1350→1680。玩家会感觉招牌兵变贵，但同档新建兵种早就是这个价，这次只是拉齐。
2. **AI 招募权重不变**（`ai_weight` 按档位算，旧版兵种已经是档位值），不会因此改变 AI 的兵种偏好。
3. **只修旧版兵种。** v4 新建兵种本来就在基准上，不受影响。
4. **兵器名都是数据表 key**，括号里是「伤害+破甲」。新兵器全部是包里已有的行，不需要新建兵器。

## 七、生成器改法（已在本 PR 实现）

改动全部在 `v4_pipeline/gen_shaosong_v4.py` 的 `upgrade_existing_unit()` 里，新建兵种的 `make_unit()` 不动。思路是让旧版兵种在照抄旧数值之后，再按本档基准补一次下限。

**已做的离线校验**：完整生成器依赖整合机器上的基线和旧数据，本机跑不起来；改为把现行名册里的 255 个旧版兵种喂给 `upgrade_existing_unit()`。改前输出与名册 0 差异（证明这种喂法能复现现状），改后输出与本方案 TSV 的 577 项逐项一致、0 处不符，弹药数不变。

### 7.1 新增常量（放在 `TIER_DEFAULTS` 之后）

文件头现在没有 `import re`，需要补上。

```python
# BUG-024：旧版沿用兵种按档位补齐。冲锋下限与 make_unit() 里新建骑兵的下限一致。
CAV_CHARGE_FLOOR = {
    "cav_shk": {1: 150, 2: 200, 3: 240, 4: 280, 5: 320, 6: 380},
    "cav_mel": {1: 100, 2: 140, 3: 170, 4: 195, 5: 220, 6: 250},
    "cav_mis": {1: 50, 2: 65, 3: 85, 4: 105, 5: 120, 6: 135},
}
# 名册写明甲薄、无甲的，护甲不补（其余项照补）
THIN_ARMOUR_RE = re.compile(r"甲薄|不披甲|无甲|甲不重|轻甲|布衣|赤膊|不着甲|没甲")
KEEP_ARMOUR_IDS = {"shaosong_liuqi_qinbing"}  # 名册：比御营甲骑甲薄（45）但带骑牌

# 兵器替换：同档同类新建兵种在用的兵器（见第五节「兵器」列）
LEGACY_WEAPON_OVERRIDES: dict[str, dict] = {
    "shaosong_xiangbing_gong": {"missile": ("弓", "3k_main_unit_bow_wooden_composite")},  # 县弓手
    "shaosong_yuying_daodun": {"melee_key": "3k_main_unit_1h095_sword_single_edge_elite"},  # 御营刀盾手
    "shaosong_yuying_shenbi": {"missile": ("神臂弓", "new:神臂弓")},  # 神臂弓手
    "shaosong_dangxiang_gongqi": {"missile": ("弓", "3k_main_unit_bow_long_siyah_horn")},  # 党项弓骑
    "shaosong_qianjun_gong": {"missile": ("弓", "3k_main_unit_bow_wooden_composite")},  # 签军弓手
    "shaosong_zhonggong": {"missile": ("重箭硬弓", "new:重箭硬弓")},  # 女真重弓手
    "shaosong_mengan_zhongjian": {"missile": ("重箭硬弓", "new:重箭硬弓")},  # 猛安重箭骑
    "shaosong_jinpai": {"melee_key": "3k_main_unit_1h095_sword_double_edge_elite"},  # 金牌御卫
    "shaosong_wai_menggu": {"missile": ("弓", "3k_main_unit_bow_long_siyah_horn")},  # 蒙古弓骑
    "shaosong_xia_zhonggongqi": {"missile": ("弓", "3k_main_unit_bow_long_siyah_horn")},  # 嵬名重弓骑
    "shaosong_song_zhou_dunqiang": {"melee_key": "3k_main_unit_1h175_spear"},  # 州军盾枪手
    "ssf_pijia_zhonggong": {"missile": ("弓", "3k_main_unit_bow_long_siyah_horn")},  # 重弓骑
    "ssf_qidan_gongqi": {"missile": ("弓", "3k_main_unit_bow_long_siyah_horn")},  # 契丹弓骑
    "ssf_tubo_guigong": {"missile": ("弓", "3k_main_unit_bow_long_siyah_horn")},  # 贵族弓骑
    "ssf_gl_zhouxian_gong": {"missile": ("弓", "3k_main_unit_bow_wooden_composite")},  # 州县弓手
    "ssf_buzu_gong": {"missile": ("弓", "3k_main_unit_bow_wooden_composite")},  # 部族弓手
    "ssf_malay_gong": {"missile": ("弓", "3k_main_unit_bow_wooden_composite")},  # 港口弓手
}
```

### 7.2 在 `upgrade_existing_unit()` 里补下限

插在「Clean stats」取整之后、`compute_changes()` 之前：

```python
    # --- BUG-024: floor legacy stats to the tier band (raise only, never lower) ---
    b_arm, b_md, b_mor, b_cost, b_upk, _ = TIER_DEFAULTS[cls][tier]
    flavour = " ".join([u.get("note") or "", u.get("tier_why") or "", *(u.get("tags") or [])])
    thin_armour = uid in KEEP_ARMOUR_IDS or bool(THIN_ARMOUR_RE.search(flavour))
    if not thin_armour:
        st["armour"] = max(st["armour"], b_arm)
    st["melee_defence"] = max(st["melee_defence"], b_md)
    st["morale"] = max(st["morale"], b_mor)
    st["cost"] = max(st["cost"], b_cost)
    st["upkeep"] = max(st["upkeep"], b_upk)
    if cls in CAV_CHARGE_FLOOR:
        st["charge_bonus"] = max(st["charge_bonus"], CAV_CHARGE_FLOOR[cls][tier])
```

兵器替换插在 `mw` / `rw` 拷贝之后：

```python
    ov = LEGACY_WEAPON_OVERRIDES.get(uid)
    if ov:
        if "melee_key" in ov:
            mw["vanilla_key"] = ov["melee_key"]
        if "missile" in ov and rw is not None:
            rw["type"], rw["vanilla_key"] = ov["missile"]
```

`new:重箭硬弓`、`new:神臂弓` 会由 `pack_v4/compile_units_and_vmds.py` 的 `MISSILE_WEAPON_MAP` 映射到包里已有的 `ud3_mw_yinggong`、`ud3_mw_shenbi`，不需要新建兵器行。

### 7.3 T6 护甲

T6 冲击骑基准护甲本来就是 62，7.2 的下限会把铜面背嵬骑、背嵬甲骑、铁鹞子、骑军直属甲骑从 53 补到 62，不需要单独处理。

## 八、验证步骤

1. 改完重跑 `gen_shaosong_v4.py`，用名册对本方案 TSV 逐项核对：TSV 里每一行的「建议值」都应等于新名册的值，且新名册里没有任何旧版兵种低于本档基准（护甲例外名单除外）。
2. v4 新建兵种的数值应与改前完全一致（只动旧版兵种）。
3. 重出包后跑 `pack_v4/verify_v4.py` 与 `audit_historical_pitfalls.py`，确认 `melee_attack == 0`、护甲外键有效等引擎约束仍然成立。
4. 进游戏自定义战斗实测：拐子马对东路军冲锋长枪骑、铁浮屠对合扎猛安铁骑、猛安重箭骑对同档弓骑，确认招牌兵不再弱于同档新建兵种；再开金方战役跑几个回合看造价变化是否可接受。
5. 生成器依赖整合机器上的基线包，第 1～3 步需由整合负责人执行。

## 九、本地热修补丁（过渡用）

在正式重出包之前，可以用 `hotfixes/bug024_legacy_unit_stats/build_hotfix.py` 先打一个独立补丁包进游戏试手感：

- 从工坊 `shaosong.pack` 导出 `land_units`、`main_units`，按本方案 TSV 改字段，打成 `!shaosong_bug024_hotfix.pack`。
- 不改剧情主包。包名以 `!` 开头、表文件名以 `!!!!` 开头，加载优先于剧情主包，只覆盖 196 行 `land_units`、107 行 `main_units`；不需要新增护甲类型。
- 构建脚本会把补丁包回读核对：577 项全部等于方案值，没有改到方案以外的字段。
- 拷到游戏 `data` 目录，在启动器里勾选，排在剧情主包之前加载。
- **正式包按第七节重出以后必须删掉这个补丁**，否则它会继续覆盖新包的数值。

用法见脚本开头的说明。

## 十、延伸：骑兵远程减伤按档位 + 神臂弓克敌弓对骑兵加成

设计见同目录 `bug024_cav_missile_design.md`（仓库内路径 `docs/superpowers/specs/2026-11-29-cavalry-missile-resist-design.md`）。

- **骑兵远程减伤**（`land_units.damage_mod_missile`）不再照搬底版，按档位定：T1 20%、T2 25%、T3 30%、T4 35%、T5 40%、T6 50%，全部 154 个骑兵（含弓骑）适用。112 个上调；原来 50% 的 42 个降到所在档位的值。
- **神臂弓、克敌弓**：四种弹丸（`ud3_proj_shenbi`、`ud3_proj_shenbi_r110`、`ud3_proj_kedi`、`ud3_proj_kedi_bl30`）的对骑兵加成由 52 提到 150。加成只跟着这一箭走，普通弓手不沾光：估算神臂弓对 T6 重骑每箭约 76（有减伤、加成 52 时约 50），普通弓对 T6 重骑由约 21 减到约 11。
- 早先的「破甲命中效果」方案已删除：命中后挂的状态会让同期其他弓手的箭也按清零后的减伤算伤害。
- **代码**：规则只定义在 `v4_pipeline/pack_v4/cav_missile_resist.py`；生成器写 `stats.missile_resist`，编译器写 `damage_mod_missile` 并改弹丸加成（只在编译绍宋时生效，元末共用编译器但不受影响），热修脚本同步带上。
- **已验证**：`tests/test_cav_missile_resist.py` 6 项通过；热修补丁回读：154 个骑兵远程减伤等于档位值，非骑兵不变，四种弹丸只改了对骑兵加成。
- **待实测**：骑兵面板远程减伤是否显示为档位值；神臂弓对重骑的每箭伤害是否明显高于普通弓，加成 150 是否合适。编译器接入部分本机跑不起来，只做了语法检查。
