import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  Bug,
  CheckCircle2,
  ClipboardList,
  Compass,
  Map as MapIcon,
  Rocket,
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

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const jump = (tab: string) => {
    onClose();
    onNavigate(tab);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                TotalWarMod 团队协作站 · 新手上手教程
              </h2>
              <p className="text-xs text-slate-500">
                不会用 GitHub 也能轻松协作 · 选择你的分工角色查看 3 步实操指南
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            title="关闭 (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role Switch Tabs (Clean monochrome icons, no raw emojis) */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 bg-slate-50/80 px-6 py-3">
          {[
            { id: 'quick' as const, label: '10 秒快速上手', icon: <Rocket className="h-3.5 w-3.5" /> },
            { id: 'modeler' as const, label: '建模师传模与配模', icon: <Box className="h-3.5 w-3.5" /> },
            { id: 'unit_designer' as const, label: '兵种策划与数值', icon: <Swords className="h-3.5 w-3.5" /> },
            { id: 'map_dev' as const, label: '地图 / 剧本 / 测试', icon: <MapIcon className="h-3.5 w-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setRoleTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                roleTab === t.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-6 text-[13px] leading-[1.65] text-slate-700">
          {roleTab === 'quick' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-blue-200/70 bg-blue-50/40 p-4">
                <div className="font-bold text-slate-900">
                  第一步：免 GitHub 注册并上传头像（10 秒搞定）
                </div>
                <p className="mt-1 text-slate-600">
                  点击右上角或左侧<strong>「团队成员」</strong>，填你的群昵称、分工角色、设置 4 位个人口令，并选一张喜欢的头像。之后你加入的任务、提交的 Bug 和上传的建模都会自动展示你的头像与昵称。
                </p>
                <button
                  onClick={() => jump('members')}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  立刻去注册 / 换头像
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="font-bold text-slate-900">
                  第二步：去「团队分工」加入协作（支持多人同做一项任务）
                </div>
                <p className="mt-1 text-slate-600">
                  分工页已拆分为<strong>地图、剧本、兵种设计与平衡、兵种建模、动作移植、机制脚本、测试、整合</strong> 8 大板块。同一项任务支持多名队友一起点<strong>「加入协作」</strong>，并在各方案页顶部自动公示负责人，随时知道找谁对接。
                </p>
                <button
                  onClick={() => jump('tasks')}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ClipboardList className="h-3.5 w-3.5 text-blue-600" />
                  前往团队分工板块
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="font-bold text-slate-900">第三步：云端同步与本地快照说明</div>
                <p className="mt-1 text-slate-600">
                  打开主策划发在群里的<strong>「免配置邀请链接」</strong>后，顶栏会亮起绿色<strong>「云端实时同步」</strong>，所有改动全队即时可见；若处于「本地保存模式」，可随时在「团队成员」页导出快照 JSON 发群合并。
                </p>
              </div>
            </div>
          )}

          {roleTab === 'modeler' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="font-bold text-slate-900">
                  建模资产库三大分区：兵模 · 武器模 · 特殊名将头模
                </div>
                <ol className="mt-2 list-decimal space-y-2 pl-4 text-slate-600">
                  <li>
                    打开<strong>「建模资产库」</strong>顶部标签即可按<strong>「兵模（甲胄身模）」「武器模（盾牌/火炮/火枪/弓弩）」「特殊名将头模」</strong>分类检索，点击图片可大图多角度浏览。
                  </li>
                  <li>
                    <strong>上传新模型</strong>：点击「新增建模资产」，选好所属分区、拖拽或 Ctrl+V 粘贴预览图；未入 pack 时直接选<strong>「外部网盘 URL」</strong>填网盘链接和提取码，无需碰 GitHub；已有资产也支持直接点编辑修改信息或切换为已入包。
                  </li>
                  <li>
                    <strong>绑定兵种小线</strong>：模型入库后，前往对应 Mod 兵种页，点进目标小线点击「从资产库选择建模」即可绑定。特殊名将 3D 头模已在 pack 内盘点完毕，重点排查并修复头身拼接与穿模问题。
                  </li>
                </ol>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => jump('assets')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Box className="h-3.5 w-3.5" />
                    去建模资产库
                  </button>
                  <button
                    onClick={() => jump('jiashen')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    去甲申兵种线配模
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
                <div className="font-bold text-amber-950">美术写实与时代红线</div>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                  <li>坚持历史写实审美，拒绝魔幻浮夸战锤甲与低质中二兽面甲。</li>
                  <li><strong>甲申 1644（明末）</strong>：严禁混用宋步人甲；淘汰锁子甲；标注「暂未入包·找大猷要」的 5 套新甲请找大猷取源文件入包。</li>
                  <li><strong>绍宋 1127</strong>：大宋全线严禁环臂铠。</li>
                  <li><strong>元末 1360</strong>：蒙古与色目线严禁穿汉风甲。</li>
                </ul>
              </div>
            </div>
          )}

          {roleTab === 'unit_designer' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="font-bold text-slate-900">
                  兵种设计与数值平衡（独立于 3D 建模）
                </div>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-600">
                  <li>
                    <strong>甲申 1644</strong> 由主策划 <strong>WhileBug</strong> 牵头维护，欢迎数值策划同学一起加入调优。
                  </li>
                  <li>
                    <strong>绍宋 1127 与 元末 1360</strong> 已清空旧草案并留好完整《设计规范》，等待专职负责同学在分工页认领 TASK-13 / TASK-14 后独立规划。
                  </li>
                  <li>
                    <strong>核心红线</strong>：核心可玩势力 <strong>35–40 兵种</strong>、普通可玩势力 <strong>30–35 兵种</strong>；火炮火器多样化；名将个人专属小线独立成线，绝不混放。
                  </li>
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => jump('shaosong')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    查看绍宋设计规范
                  </button>
                  <button
                    onClick={() => jump('yuanmo')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    查看元末设计规范
                  </button>
                </div>
              </div>
            </div>
          )}

          {roleTab === 'map_dev' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                <div className="font-bold text-slate-900">地图、剧本、机制脚本与测试协作</div>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-600">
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
                    内置大地图制作、3D 人物拼接、技能树与 Lua 避坑教程，直接配合 AI Agent 可大幅提效。
                  </li>
                  <li>
                    <strong>测试提 Bug</strong>：进「Bug 追踪」填标题、Mod 与截图，相关同学可一键认领修复并写解决记录。
                  </li>
                </ul>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => jump('map')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <MapIcon className="h-3.5 w-3.5 text-teal-600" />
                    大地图 300 城
                  </button>
                  <button
                    onClick={() => jump('bugs')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Bug className="h-3.5 w-3.5 text-rose-600" />
                    Bug 追踪
                  </button>
                  <button
                    onClick={() => jump('plan')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                    总设计文档
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-6 py-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            按 Esc 或点击右上角「使用教程」可随时开关本指南
          </span>
          <button
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            开始协作
          </button>
        </div>
      </div>
    </div>
  );
};
