import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  Bug,
  CheckCircle2,
  ClipboardList,
  Compass,
  Map as MapIcon,
  Swords,
  UserPlus,
  X,
} from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
}

type RoleGuideId = 'quick' | 'modeler' | 'unit_designer' | 'map_dev';

export const QuickGuideModal: React.FC<Props> = ({ open, onClose, onNavigate }) => {
  const [roleTab, setRoleTab] = useState<RoleGuideId>('quick');

  if (!open) return null;

  const jump = (tab: string) => {
    onClose();
    onNavigate(tab);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-blue-50 via-white to-indigo-50 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                TotalWarMod 团队协作站 · 新手上手教程
              </h2>
              <p className="text-xs text-slate-500">
                不会用 GitHub 也能轻松协作！按你的角色看下方 3 步就能立刻开工
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role Switch Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50 px-6 py-3">
          {[
            { id: 'quick' as const, label: '🚀 10 秒快速上手（所有人必看）' },
            { id: 'modeler' as const, label: '🎨 建模师怎么传模型与配模' },
            { id: 'unit_designer' as const, label: '⚔️ 兵种策划 / 数值平衡指南' },
            { id: 'map_dev' as const, label: '🗺️ 地图 / 剧本 / 机制 / 测试' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setRoleTab(t.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                roleTab === t.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-blue-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs leading-relaxed text-slate-700">
          {roleTab === 'quick' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                <div className="font-bold text-blue-900">
                  第一步：免 GitHub 注册并上传头像（10 秒搞定）
                </div>
                <p className="mt-1 text-slate-600">
                  点击右上角或左侧<strong>「团队成员（注册/登录）」</strong>，填你的群昵称、分工角色、设置一个 4 位个人口令，顺手选一张你喜欢的头像即可。之后你参与的任务、提交的 Bug 和上传的建模都会显示你的头像和名字。
                </p>
                <button
                  onClick={() => jump('members')}
                  className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  立刻去注册 / 换头像
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-bold text-slate-900">
                  第二步：去「团队分工」加入协作（支持多人同做一项任务！）
                </div>
                <p className="mt-1 text-slate-600">
                  分工页已按<strong>地图、剧本、兵种设计与平衡、建模验收、动作移植、机制脚本、测试、整合</strong>分成 8 大专区。<strong>同一项任务支持多名队友一起点击「加入协作」</strong>，不会顶掉原来的负责人；而且每个方案页（兵种页、建模库、大地图）顶部都会自动列出本板块的负责人，大家一眼就知道有问题该找谁。
                </p>
                <button
                  onClick={() => jump('tasks')}
                  className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <ClipboardList className="h-3.5 w-3.5" />
                  前往团队分工板块
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-bold text-slate-900">
                  第三步：全队云端同步 vs 本地保存说明
                </div>
                <p className="mt-1 text-slate-600">
                  如果主策划发了<strong>「免配置邀请链接」</strong>，点开后顶部会显示绿色<strong>「云端实时同步」</strong>，你的每次点击都会全员实时同步；若顶部显示「本地保存模式」，你的改动会先安全保存在浏览器里，也可以在「团队成员」页点<strong>「导出协作快照 JSON」</strong>发到群里一键合并。
                </p>
              </div>
            </div>
          )}

          {roleTab === 'modeler' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4">
                <div className="font-bold text-orange-900">
                  建模师标准两步法：先「入资产库」，再「绑兵种小线」
                </div>
                <ol className="mt-2 list-decimal space-y-2 pl-4 text-slate-700">
                  <li>
                    打开左侧<strong>「建模资产库」</strong>，点击<strong>「新增建模资产」</strong>：
                    直接拖拽或 Ctrl+V 粘贴 Blender/游戏内预览截图；如果模型还没打进 pack，勾选<strong>「外部网盘 URL」</strong>并贴上百度/夸克网盘链接与提取码即可（无需碰 GitHub）。
                  </li>
                  <li>
                    入库后，打开对应 Mod 的兵种页（如<strong>「甲申 1644 兵种线」</strong>），点进目标小线（例如「东宫专属小线」），点击右侧<strong>「从资产库选择建模」</strong>，选中刚上传的模型即可完成绑定！
                  </li>
                  <li>
                    注：资产库里标注<strong>「暂未入包 · 找大猷要」</strong>的模型来自 <code>10个模型 4个盾牌.rar</code>，预览图已贴好，需原文件请直接群里联系大猷。
                  </li>
                </ol>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => jump('assets')}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Box className="h-3.5 w-3.5" />
                    去建模资产库
                  </button>
                  <button
                    onClick={() => jump('jiashen')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    去甲申兵种线配模
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="font-bold text-slate-900">美术与史实红线（避免返工）</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                  <li>拒绝魔幻浮夸战锤甲与低质中二兽面甲，保持历史写实审美。</li>
                  <li><strong>甲申 1644（明末）</strong>：禁止混用宋代步人甲；禁止使用已淘汰的锁子甲。</li>
                  <li><strong>绍宋 1127（宋金夏）</strong>：大宋全线严禁环臂铠。</li>
                  <li><strong>元末 1360（元末群雄）</strong>：蒙古与色目线严禁穿汉风明光/山文甲。</li>
                </ul>
              </div>
            </div>
          )}

          {roleTab === 'unit_designer' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                <div className="font-bold text-rose-900">
                  兵种设计与数值平衡是独立板块（与 3D 建模分开协作）
                </div>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-700">
                  <li>
                    <strong>甲申 1644 兵种线</strong>：目前由主策划 <strong>WhileBug</strong> 主导维护，欢迎其他数值同学加入一起打磨 T1–T5 战斗梯度。
                  </li>
                  <li>
                    <strong>绍宋 1127 & 元末 1360 兵种线</strong>：当前已清空旧草案并留好了完整《兵种线设计规范》，等待专职负责同学在分工页认领后从头按高标准规划！
                  </li>
                  <li>
                    <strong>核心量化红线</strong>：核心可玩势力 <strong>35–40 兵种</strong>、普通可玩势力 <strong>30–35 兵种</strong>；火炮与火器要多样化；重要将领<strong>个人专属小线独立成线</strong>，绝不混在一起。
                  </li>
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => jump('shaosong')}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    查看绍宋兵种设计规范
                  </button>
                  <button
                    onClick={() => jump('yuanmo')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    查看元末兵种设计规范
                  </button>
                </div>
              </div>
            </div>
          )}

          {roleTab === 'map_dev' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
                <div className="font-bold text-teal-900">地图、剧本、动作、脚本与测试协作贴士</div>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-700">
                  <li>
                    <strong>善用 AI Skill 文档库</strong>：组织仓库{' '}
                    <a
                      href="https://github.com/TotalWarMod/TotalWarModSkill"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-blue-600 underline"
                    >
                      TotalWarModSkill
                    </a>{' '}
                    内置了大地图制作、人物 3D、技能树、Lua 避坑与火药动作完整文档，直接喂给你的 AI Agent 就能批量干活！
                  </li>
                  <li>
                    <strong>测试发现问题</strong>：直接进「Bug 记录与追踪」提交标题、所属 Mod 和截图，相关同学就能一键认领修复并写解决记录。
                  </li>
                  <li>
                    <strong>随时看总进度条</strong>：首页「总进度与筛选看板」可按 Mod / 线路 / 任务类型 / 成员实时筛出完成百分比，让团队工作成果一目了然。
                  </li>
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => jump('map')}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    大地图 300 城工作台
                  </button>
                  <button
                    onClick={() => jump('bugs')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Bug className="h-3.5 w-3.5" />
                    Bug 记录与追踪
                  </button>
                  <button
                    onClick={() => jump('plan')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    总设计文档
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            随时可点击页面右上角「使用教程」重新打开本指南
          </span>
          <button
            onClick={onClose}
            className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            我知道了，开始协作
          </button>
        </div>
      </div>
    </div>
  );
};
