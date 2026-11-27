import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Box,
  Bug,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Compass,
  Filter,
  Swords,
  TrendingUp,
} from 'lucide-react';
import type {
  BugItem,
  ModelAsset,
  ModScopeId,
  ModUnitsData,
  TeamMember,
  TeamTask,
  WorkStatus,
} from '../types';
import { getTaskAssignees, normalizeTaskCategory } from '../lib/taskHelpers';
import { ProgressBarCard, StatusBadge } from './StatusBadge';
import { TASK_CATEGORY_META } from './TasksPanel';

interface Props {
  jiashen: ModUnitsData;
  shaosong: ModUnitsData;
  yuanmo: ModUnitsData;
  tasks: TeamTask[];
  bugs: BugItem[];
  assets: ModelAsset[];
  members: TeamMember[];
  onNavigate: (tab: string) => void;
  onOpenGuide: () => void;
}

interface UnifiedWorkItem {
  id: string;
  kind: 'subline' | 'task' | 'asset' | 'bug';
  kindLabel: string;
  title: string;
  modId: ModScopeId;
  lineName: string;
  status: WorkStatus;
  assignees: string[];
  targetTab: string;
}

const MOD_LABELS: Record<ModScopeId, string> = {
  all: '三作通用',
  jiashen: '甲申 1644',
  shaosong: '绍宋 1127',
  yuanmo: '元末 1360',
};

export const ProgressDashboard: React.FC<Props> = ({
  jiashen,
  shaosong,
  yuanmo,
  tasks,
  bugs,
  assets,
  members,
  onNavigate,
  onOpenGuide,
}) => {
  const [modFilter, setModFilter] = useState<'all_mods' | ModScopeId>('all_mods');
  const [kindFilter, setKindFilter] = useState<'all' | 'subline' | 'task' | 'asset' | 'bug'>('all');
  const [lineFilter, setLineFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkStatus>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem('twm_hide_onboarding') !== '1';
    } catch {
      return true;
    }
  });

  const toggleOnboarding = () => {
    setShowOnboarding((v) => {
      const next = !v;
      try {
        localStorage.setItem('twm_hide_onboarding', next ? '0' : '1');
      } catch {}
      return next;
    });
  };

  const allItems = useMemo<UnifiedWorkItem[]>(() => {
    const list: UnifiedWorkItem[] = [];
    for (const mod of [jiashen, shaosong, yuanmo]) {
      const majorMap = new Map(mod.majorLines.map((m) => [m.id, m.name]));
      for (const sl of mod.subLines) {
        list.push({
          id: sl.id,
          kind: 'subline',
          kindLabel: '兵种小线路',
          title: `${sl.name}${sl.modelAssetId ? `（${sl.modelAssetId}）` : '（暂缺建模）'}`,
          modId: mod.modId,
          lineName: majorMap.get(sl.majorLineId) || sl.majorLineId,
          status: sl.status,
          assignees: sl.assignee ? [sl.assignee] : [],
          targetTab: mod.modId,
        });
      }
    }
    for (const t of tasks) {
      const cat = normalizeTaskCategory(t.category);
      list.push({
        id: t.id,
        kind: 'task',
        kindLabel: '团队分工',
        title: `${t.id} · ${t.title}`,
        modId: t.modId,
        lineName: TASK_CATEGORY_META[cat]?.label || t.lineTag,
        status: t.status,
        assignees: getTaskAssignees(t),
        targetTab: 'tasks',
      });
    }
    for (const a of assets) {
      const m: ModScopeId =
        a.modScope === 'jiashen'
          ? 'jiashen'
          : a.modScope === 'shaosong'
          ? 'shaosong'
          : a.modScope === 'yuanmo'
          ? 'yuanmo'
          : 'all';
      list.push({
        id: a.id,
        kind: 'asset',
        kindLabel: '建模资产',
        title: `${a.id} · ${a.name}`,
        modId: m,
        lineName: a.locationType === 'external_url' ? '外部网盘 / 待入包' : a.category,
        status: a.status,
        assignees: a.uploadedBy ? [a.uploadedBy] : [],
        targetTab: 'assets',
      });
    }
    for (const b of bugs) {
      const st: WorkStatus =
        b.status === 'resolved' || b.status === 'wontfix'
          ? 'done'
          : b.status === 'in_progress'
          ? 'in_progress'
          : 'todo';
      list.push({
        id: b.id,
        kind: 'bug',
        kindLabel: 'Bug 修复',
        title: `${b.id} · ${b.title}`,
        modId: b.modId,
        lineName: b.category,
        status: st,
        assignees: b.assignee ? [b.assignee] : [],
        targetTab: 'bugs',
      });
    }
    return list;
  }, [jiashen, shaosong, yuanmo, tasks, assets, bugs]);

  const lineOptions = useMemo(() => {
    const s = new Set<string>();
    for (const it of allItems) {
      if (modFilter !== 'all_mods' && it.modId !== modFilter) continue;
      if (kindFilter !== 'all' && it.kind !== kindFilter) continue;
      s.add(it.lineName);
    }
    return Array.from(s).sort();
  }, [allItems, modFilter, kindFilter]);

  const filtered = useMemo(() => {
    return allItems.filter((it) => {
      if (modFilter !== 'all_mods' && it.modId !== modFilter) return false;
      if (kindFilter !== 'all' && it.kind !== kindFilter) return false;
      if (lineFilter !== 'all' && it.lineName !== lineFilter) return false;
      if (statusFilter !== 'all' && it.status !== statusFilter) return false;
      if (assigneeFilter === '__unassigned__' && it.assignees.length > 0) return false;
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== '__unassigned__' &&
        !it.assignees.includes(assigneeFilter)
      )
        return false;
      return true;
    });
  }, [allItems, modFilter, kindFilter, lineFilter, statusFilter, assigneeFilter]);

  const doneCnt = filtered.filter((i) => i.status === 'done').length;
  const ipCnt = filtered.filter((i) => i.status === 'in_progress').length;

  const byKind = (k: UnifiedWorkItem['kind']) => {
    const sub = filtered.filter((i) => i.kind === k);
    return {
      total: sub.length,
      done: sub.filter((i) => i.status === 'done').length,
      ip: sub.filter((i) => i.status === 'in_progress').length,
    };
  };

  const statSub = byKind('subline');
  const statTask = byKind('task');
  const statAsset = byKind('asset');
  const statBug = byKind('bug');

  return (
    <div className="space-y-6">
      {/* Friendly Quick-Start Onboarding Banner */}
      <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/80 via-white to-indigo-50/70 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-blue-600" />
            <span className="text-sm font-bold text-slate-900">
              新手协作 4 步快速指南（免 GitHub · 建模师 / 策划 / 程序一看就会）
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenGuide}
              className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
            >
              打开完整角色教程
            </button>
            <button
              onClick={toggleOnboarding}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              {showOnboarding ? (
                <>
                  收起
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  展开步骤
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {showOnboarding && (
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: 'STEP 1',
                title: '10 秒注册 + 上传头像',
                desc: '免 GitHub！填昵称、角色和头像，之后所有任务与方案页都会显示你的身份。',
                btn: '去注册 / 登录',
                tab: 'members',
              },
              {
                step: 'STEP 2',
                title: '按板块加入多人协作',
                desc: '地图/剧本/兵种设计/建模/动作分板块清晰列出，同一任务支持多人一起点「加入协作」。',
                btn: '去分工页领任务',
                tab: 'tasks',
              },
              {
                step: 'STEP 3',
                title: '先传资产库，再绑小线',
                desc: '建模师先在「建模资产库」贴截图+网盘/包内路径，再去甲申/绍宋/元末小线一键绑定。',
                btn: '去建模资产库',
                tab: 'assets',
              },
              {
                step: 'STEP 4',
                title: '看页面顶部找对接人',
                desc: '兵种页、建模库、大地图顶部均列出当前任务参与者头像，有疑问立刻知道该找谁。',
                btn: '看甲申 1644 兵种',
                tab: 'jiashen',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3.5"
              >
                <div>
                  <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                    {item.step}
                  </span>
                  <div className="mt-1.5 text-xs font-bold text-slate-900">{item.title}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.desc}</p>
                </div>
                <button
                  onClick={() => onNavigate(item.tab)}
                  className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                >
                  {item.btn}
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Global Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Filter className="h-4 w-4 text-blue-600" />
            全局多维进度筛选（按 Mod / 兵种线 / 任务类型 / 状态 / 成员实时计算完成度）
          </div>
          <button
            onClick={() => {
              setModFilter('all_mods');
              setKindFilter('all');
              setLineFilter('all');
              setStatusFilter('all');
              setAssigneeFilter('all');
            }}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            重置全部筛选
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={modFilter}
            onChange={(e) => {
              setModFilter(e.target.value as any);
              setLineFilter('all');
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all_mods">Mod：全部三大作 + 通用</option>
            <option value="jiashen">甲申 1644</option>
            <option value="shaosong">绍宋 1127</option>
            <option value="yuanmo">元末 1360</option>
            <option value="all">三作通用</option>
          </select>

          <select
            value={kindFilter}
            onChange={(e) => {
              setKindFilter(e.target.value as any);
              setLineFilter('all');
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="all">维度：全部工作项</option>
            <option value="subline">兵种小线路配模</option>
            <option value="task">团队分工任务</option>
            <option value="asset">建模资产库</option>
            <option value="bug">Bug 修复</option>
          </select>

          <select
            value={lineFilter}
            onChange={(e) => setLineFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          >
            <option value="all">线路 / 分类：全部 ({lineOptions.length})</option>
            {lineOptions.map((ln) => (
              <option key={ln} value={ln}>
                {ln}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          >
            <option value="all">状态：全部</option>
            <option value="done">已完成</option>
            <option value="in_progress">进行中</option>
            <option value="todo">待开始 / 待认领</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          >
            <option value="all">参与人：全部成员</option>
            <option value="__unassigned__">未认领 / 暂无参与人</option>
            {members.map((m) => (
              <option key={m.id} value={m.nickname}>
                {m.nickname}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Hero Progress Bar */}
      <ProgressBarCard
        title="当前筛选范围总完成度"
        subtitle={`已动态统计 ${filtered.length} 项工作（涵盖所选 Mod、线路与任务类型），每推进一项都会实时上涨！`}
        done={doneCnt}
        inProgress={ipCnt}
        total={filtered.length}
      />

      {/* 4 Pillar Mini Progress Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: '兵种小线路配模',
            icon: <Swords className="h-4 w-4 text-blue-600" />,
            stat: statSub,
            tab: modFilter === 'shaosong' ? 'shaosong' : modFilter === 'yuanmo' ? 'yuanmo' : 'jiashen',
          },
          {
            title: '团队分工任务',
            icon: <ClipboardList className="h-4 w-4 text-indigo-600" />,
            stat: statTask,
            tab: 'tasks',
          },
          {
            title: '建模资产库',
            icon: <Box className="h-4 w-4 text-amber-600" />,
            stat: statAsset,
            tab: 'assets',
          },
          {
            title: 'Bug 修复进度',
            icon: <Bug className="h-4 w-4 text-rose-600" />,
            stat: statBug,
            tab: 'bugs',
          },
        ].map((card) => {
          const pct = card.stat.total > 0 ? Math.round((card.stat.done / card.stat.total) * 100) : 0;
          return (
            <button
              key={card.title}
              onClick={() => onNavigate(card.tab)}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  {card.icon}
                  {card.title}
                </span>
                <span className="font-mono text-sm font-bold text-blue-600">{pct}%</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  完成 {card.stat.done}/{card.stat.total} · 进行中 {card.stat.ip}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Filtered Items Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <TrendingUp className="h-4 w-4 text-blue-600" />
            筛选明细（共 {filtered.length} 项）
          </h3>
          <span className="text-xs text-slate-500">点击条目直达对应工作页</span>
        </div>
        <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100">
          {filtered.slice(0, 120).map((it) => (
            <div
              key={`${it.kind}_${it.id}`}
              onClick={() => onNavigate(it.targetTab)}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs transition hover:bg-slate-50"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {it.kindLabel}
                </span>
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                  {MOD_LABELS[it.modId]}
                </span>
                <span className="text-[11px] text-slate-400">{it.lineName}</span>
                <span className="truncate font-semibold text-slate-900">{it.title}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-slate-500">
                  {it.assignees.length > 0 ? `参与：${it.assignees.join('、')}` : '待认领'}
                </span>
                <StatusBadge status={it.status} compact />
              </div>
            </div>
          ))}
          {filtered.length > 120 && (
            <div className="px-5 py-3 text-center text-xs text-slate-400">
              仅展示前 120 条，请使用上方筛选器缩小范围
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
