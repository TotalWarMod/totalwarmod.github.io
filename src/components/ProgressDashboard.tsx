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
  RotateCcw,
  Swords,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import type {
  BugItem,
  ModelAsset,
  ModScopeId,
  ModUnitsData,
  ReleaseRecord,
  TeamMember,
  TeamTask,
  WorkStatus,
} from '../types';
import { getTaskAssignees, inferAssetType, normalizeTaskCategory } from '../lib/taskHelpers';
import { ProgressBarCard, StatusBadge } from './StatusBadge';
import { TASK_CATEGORY_META } from './TasksPanel';
import { ReleaseStatusCard } from './ReleaseStatusCard';

interface Props {
  jiashen: ModUnitsData;
  shaosong: ModUnitsData;
  yuanmo: ModUnitsData;
  tasks: TeamTask[];
  bugs: BugItem[];
  assets: ModelAsset[];
  members: TeamMember[];
  currentMember: TeamMember | null;
  release?: ReleaseRecord | null;
  onNavigate: (tab: string) => void;
  onJumpToSubLine: (modId: 'jiashen' | 'shaosong' | 'yuanmo', subLineId: string) => void;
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
  subLineId?: string;
}

const MOD_LABELS: Record<ModScopeId, string> = {
  all: '三作通用',
  jiashen: '甲申 1644',
  shaosong: '绍宋 1127',
  yuanmo: '元末 1360',
};

const ASSET_TYPE_LABELS = {
  troop: '兵模 · 甲胄',
  weapon: '武器模 · 盾炮火器',
  hero_head: '特殊名将头模',
};

export const ProgressDashboard: React.FC<Props> = ({
  jiashen,
  shaosong,
  yuanmo,
  tasks,
  bugs,
  assets,
  members,
  currentMember,
  release,
  onNavigate,
  onJumpToSubLine,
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
          kindLabel: '兵种小线',
          title: `${sl.name}${sl.modelAssetId ? `（${sl.modelAssetId}）` : '（暂缺建模）'}`,
          modId: mod.modId,
          lineName: majorMap.get(sl.majorLineId) || sl.majorLineId,
          status: sl.status,
          assignees: sl.assignee ? [sl.assignee] : [],
          targetTab: mod.modId,
          subLineId: sl.id,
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
        lineName: ASSET_TYPE_LABELS[inferAssetType(a)],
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
  const hasFilters =
    modFilter !== 'all_mods' ||
    kindFilter !== 'all' ||
    lineFilter !== 'all' ||
    statusFilter !== 'all' ||
    assigneeFilter !== 'all';

  const resetAll = () => {
    setModFilter('all_mods');
    setKindFilter('all');
    setLineFilter('all');
    setStatusFilter('all');
    setAssigneeFilter('all');
  };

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
    <div className="space-y-5">
      {/* Current V2.7 Release Status & Changelog */}
      {release && (
        <ReleaseStatusCard
          release={release}
          onJumpToBugs={() => onNavigate('bugs')}
          onJumpToPlan={() => onNavigate('plan')}
        />
      )}

      {/* Friendly Collapsible Onboarding Card (the ONLY blue-tinted onboarding surface) */}
      <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/75 via-white to-indigo-50/50 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <span className="text-[13.5px] font-bold text-slate-900">
                新手 4 步上手指南（免 GitHub · 建模师 / 策划 / 程序一看就会）
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenGuide}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              分角色详细教程
            </button>
            <button
              onClick={toggleOnboarding}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {showOnboarding ? (
                <>
                  收起
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  展开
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
                step: '01',
                title: '10 秒注册 + 上传头像',
                desc: '免 GitHub！登记昵称、角色与头像，全站自动显示你的身份。',
                btn: '去注册 / 登录',
                tab: 'members',
              },
              {
                step: '02',
                title: '按板块多人加入协作',
                desc: '8 大分工专区清晰明了，同一项任务支持多名队友一起加入。',
                btn: '去分工页',
                tab: 'tasks',
              },
              {
                step: '03',
                title: '三大分区管理建模资产',
                desc: '兵模、武器模、名将头模分库盘点；新模型入库后即可去兵种线绑定。',
                btn: '去建模资产库',
                tab: 'assets',
              },
              {
                step: '04',
                title: '看页面顶部找对接人',
                desc: '兵种页、建模库、大地图顶部均列出当前任务参与人，随时找对人。',
                btn: '看甲申 1644',
                tab: 'jiashen',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                      STEP {item.step}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{item.title}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">{item.desc}</p>
                </div>
                <button
                  onClick={() => onNavigate(item.tab)}
                  className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  {item.btn}
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Global Multi-Dimensional Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-slate-900">
            <Filter className="h-4 w-4 text-blue-600" />
            多维进度筛选（按 Mod / 兵种线 / 资产 / 任务实时计算完成度）
          </div>
          <div className="flex items-center gap-2">
            {currentMember && (
              <button
                onClick={() =>
                  setAssigneeFilter((cur) =>
                    cur === currentMember.nickname ? 'all' : currentMember.nickname
                  )
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  assigneeFilter === currentMember.nickname
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                只看我参与的
              </button>
            )}
            {hasFilters && (
              <button
                onClick={resetAll}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                重置筛选
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={modFilter}
            onChange={(e) => {
              setModFilter(e.target.value as any);
              setLineFilter('all');
            }}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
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
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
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
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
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
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">状态：全部</option>
            <option value="done">已完成</option>
            <option value="in_progress">进行中</option>
            <option value="todo">待开始 / 待认领</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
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
        subtitle={`已动态统计 ${filtered.length} 项工作（含兵种小线、团队分工、三大类建模资产与 Bug 修复），每推进一项进度条都会实时上涨`}
        done={doneCnt}
        inProgress={ipCnt}
        total={filtered.length}
      />

      {/* 4 Pillar Mini Progress Cards (with dual done + in_progress bar & tinted squircle icons!) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: '兵种小线路配模',
            icon: <Swords className="h-4 w-4 text-blue-600" />,
            iconBg: 'bg-blue-50',
            stat: statSub,
            tab: modFilter === 'shaosong' ? 'shaosong' : modFilter === 'yuanmo' ? 'yuanmo' : 'jiashen',
          },
          {
            title: '团队分工任务',
            icon: <ClipboardList className="h-4 w-4 text-indigo-600" />,
            iconBg: 'bg-indigo-50',
            stat: statTask,
            tab: 'tasks',
          },
          {
            title: '建模资产库',
            icon: <Box className="h-4 w-4 text-orange-600" />,
            iconBg: 'bg-orange-50',
            stat: statAsset,
            tab: 'assets',
          },
          {
            title: 'Bug 修复进度',
            icon: <Bug className="h-4 w-4 text-rose-600" />,
            iconBg: 'bg-rose-50',
            stat: statBug,
            tab: 'bugs',
          },
        ].map((card) => {
          const pct = card.stat.total > 0 ? Math.round((card.stat.done / card.stat.total) * 100) : 0;
          const ipPct = card.stat.total > 0 ? Math.round((card.stat.ip / card.stat.total) * 100) : 0;
          return (
            <button
              key={card.title}
              onClick={() => onNavigate(card.tab)}
              className="group rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.iconBg}`}>
                    {card.icon}
                  </span>
                  {card.title}
                </span>
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">{pct}%</span>
              </div>
              <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${Math.min(100 - pct, ipPct)}%` }}
                />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-slate-500 tabular-nums">
                <span>
                  完成 <strong className="text-slate-700">{card.stat.done}</strong>/{card.stat.total} · 进行中{' '}
                  {card.stat.ip}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Grid-Aligned Linear-Style Filtered Work Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 tabular-nums">
            <TrendingUp className="h-4 w-4 text-blue-600" />
            筛选明细（共 {filtered.length} 项）
          </h3>
          <span className="text-xs text-slate-500">点击条目直达对应工作页或小线路</span>
        </div>

        <div className="hidden border-b border-slate-100 bg-slate-50/90 px-5 py-2 text-[11px] font-semibold text-slate-500 md:grid md:grid-cols-[80px_84px_1fr_140px_90px] md:gap-3">
          <span>类型</span>
          <span>Mod</span>
          <span>工作项 / 所属线路</span>
          <span>参与人</span>
          <span className="text-right">状态</span>
        </div>

        <div className="max-h-[460px] divide-y divide-slate-100 overflow-y-auto">
          {filtered.slice(0, 120).map((it) => (
            <div
              key={`${it.kind}_${it.id}`}
              onClick={() => {
                if (
                  it.kind === 'subline' &&
                  it.subLineId &&
                  (it.modId === 'jiashen' || it.modId === 'shaosong' || it.modId === 'yuanmo')
                ) {
                  onJumpToSubLine(it.modId, it.subLineId);
                } else {
                  onNavigate(it.targetTab);
                }
              }}
              className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs transition hover:bg-slate-50/90 md:grid md:grid-cols-[80px_84px_1fr_140px_90px] md:gap-3"
            >
              <span className="w-fit rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {it.kindLabel}
              </span>
              <span className="w-fit rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                {MOD_LABELS[it.modId]}
              </span>
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900">{it.title}</div>
                <div className="truncate text-[11px] text-slate-400">{it.lineName}</div>
              </div>
              <span className="truncate text-[11.5px] text-slate-500">
                {it.assignees.length > 0 ? it.assignees.join('、') : '待认领'}
              </span>
              <div className="flex justify-end">
                <StatusBadge status={it.status} compact dot />
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              当前筛选条件下没有工作项，点击右上角「重置筛选」查看全部
            </div>
          )}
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
