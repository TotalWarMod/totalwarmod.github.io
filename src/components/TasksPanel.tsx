import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cog,
  Film,
  FlaskConical,
  Map as MapIcon,
  Package,
  Plus,
  ScrollText,
  Search,
  Swords,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import type { ModScopeId, TaskCategory, TasksData, TeamMember, TeamTask, WorkStatus } from '../types';
import { getTaskAssignees, isMemberOnTask, normalizeTaskCategory } from '../lib/taskHelpers';
import { ProgressBarCard, StatusBadge } from './StatusBadge';
import { MemberAvatar } from './MembersPanel';

interface Props {
  data: TasksData;
  members: TeamMember[];
  currentMember: TeamMember | null;
  onSave: (next: TasksData, msg: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onRequireLogin: () => void;
}

export const TASK_CATEGORY_META: Record<
  TaskCategory,
  {
    label: string;
    short: string;
    desc: string;
    badge: string;
    headerBg: string;
    accentBar: string;
  }
> = {
  map: {
    label: '地图优化板块',
    short: '地图',
    desc: '大地图地表颜色、地形山脉、海域港口与 AI 寻址/寻路优化',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    headerBg: 'bg-teal-50/70 border-teal-200/80',
    accentBar: 'bg-teal-500',
  },
  scenario: {
    label: '剧本与事件板块',
    short: '剧本',
    desc: '历史剧情事件链、双轨剧本分支、时代志与开局外交文案',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    headerBg: 'bg-amber-50/70 border-amber-200/80',
    accentBar: 'bg-amber-500',
  },
  unit_design: {
    label: '兵种设计与数值平衡板块',
    short: '兵种设计',
    desc: '甲申/绍宋/元末兵种线规划（核心35-40 / 普通30-35）、词条阵型与 T1–T5 战斗数值平衡（与 3D 建模分离）',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    headerBg: 'bg-rose-50/70 border-rose-200/80',
    accentBar: 'bg-rose-500',
  },
  model: {
    label: '兵种建模与验收板块',
    short: '建模',
    desc: '三作 3D 兵模重做、特殊名将 3D 人物、缺模小线补齐与验收迭代（纯美术建模工作）',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    headerBg: 'bg-orange-50/70 border-orange-200/80',
    accentBar: 'bg-orange-500',
  },
  animation: {
    label: '动作移植板块',
    short: '动作',
    desc: '火枪齐射、火炮装填开火与特殊兵器动作移植优化',
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
    headerBg: 'bg-purple-50/70 border-purple-200/80',
    accentBar: 'bg-purple-500',
  },
  mechanics: {
    label: '新机制与脚本修复板块',
    short: '机制',
    desc: '朝廷、国策、天命、技能树与玩家群反馈热修',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    headerBg: 'bg-blue-50/70 border-blue-200/80',
    accentBar: 'bg-blue-600',
  },
  qa: {
    label: '前期测试 QA 板块',
    short: '测试',
    desc: '发布前抽检开局技能点、招募、多回合战役与自定义战斗稳定性',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    headerBg: 'bg-sky-50/70 border-sky-200/80',
    accentBar: 'bg-sky-500',
  },
  integration: {
    label: '版本整合与发布板块',
    short: '整合',
    desc: '按 3.1 等小版本汇总各板块成果、打包校验并发布创意工坊',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    headerBg: 'bg-indigo-50/70 border-indigo-200/80',
    accentBar: 'bg-indigo-600',
  },
};

export const CATEGORY_ORDER: TaskCategory[] = [
  'map',
  'scenario',
  'unit_design',
  'model',
  'animation',
  'mechanics',
  'qa',
  'integration',
];

const CATEGORY_ICON: Record<TaskCategory, React.ReactNode> = {
  map: <MapIcon className="h-4 w-4 text-teal-700" />,
  scenario: <ScrollText className="h-4 w-4 text-amber-700" />,
  unit_design: <Swords className="h-4 w-4 text-rose-700" />,
  model: <Box className="h-4 w-4 text-orange-700" />,
  animation: <Film className="h-4 w-4 text-purple-700" />,
  mechanics: <Cog className="h-4 w-4 text-blue-700" />,
  qa: <FlaskConical className="h-4 w-4 text-sky-700" />,
  integration: <Package className="h-4 w-4 text-indigo-700" />,
};

const MOD_LABELS: Record<ModScopeId, string> = {
  all: '三作通用',
  jiashen: '甲申 1644',
  shaosong: '绍宋 1127',
  yuanmo: '元末 1360',
};

export const TasksPanel: React.FC<Props> = ({
  data,
  members,
  currentMember,
  onSave,
  onToast,
  onRequireLogin,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | TaskCategory>('all');
  const [modFilter, setModFilter] = useState<'all_mods' | ModScopeId>('all_mods');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkStatus>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [modId, setModId] = useState<ModScopeId>('all');
  const [category, setCategory] = useState<TaskCategory>('unit_design');
  const [lineTag, setLineTag] = useState('');
  const [priority, setPriority] = useState<'P0' | 'P1' | 'P2'>('P1');
  const [description, setDescription] = useState('');
  const [skillDocHint, setSkillDocHint] = useState('');

  const memberByName = useMemo(() => {
    const m = new Map<string, TeamMember>();
    for (const mem of members) m.set(mem.nickname, mem);
    return m;
  }, [members]);

  const normalizedTasks = useMemo(
    () =>
      data.tasks.map((t) => ({
        ...t,
        category: normalizeTaskCategory(t.category),
      })),
    [data.tasks]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return normalizedTasks.filter((t) => {
      const owners = getTaskAssignees(t);
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      if (modFilter !== 'all_mods' && t.modId !== modFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (assigneeFilter === '__unclaimed__' && owners.length > 0) return false;
      if (assigneeFilter === '__mine__' && !isMemberOnTask(t, currentMember?.nickname))
        return false;
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== '__unclaimed__' &&
        assigneeFilter !== '__mine__' &&
        !owners.includes(assigneeFilter)
      )
        return false;
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.lineTag.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          owners.join(' ').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [normalizedTasks, catFilter, modFilter, statusFilter, assigneeFilter, search, currentMember]);

  const doneCnt = filtered.filter((t) => t.status === 'done').length;
  const ipCnt = filtered.filter((t) => t.status === 'in_progress').length;

  const ensureAuth = () => {
    if (!currentMember) {
      onToast('请先注册或登录团队成员账号后再加入或编辑任务', 'err');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const openAddForCategory = (cat: TaskCategory) => {
    if (!ensureAuth()) return;
    setCategory(cat);
    setAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateTask = async (id: string, patch: Partial<TeamTask>, msg: string) => {
    if (!ensureAuth()) return;
    const today = new Date().toISOString().slice(0, 10);
    await onSave(
      {
        ...data,
        tasks: data.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                category: normalizeTaskCategory(t.category),
                ...patch,
                updatedAt: today,
              }
            : t
        ),
      },
      msg
    );
  };

  const handleToggleJoin = async (task: TeamTask) => {
    if (!ensureAuth() || !currentMember) return;
    const me = currentMember.nickname;
    const cur = getTaskAssignees(task);
    const alreadyIn = cur.includes(me);
    const nextOwners = alreadyIn ? cur.filter((x) => x !== me) : [...cur, me];
    const nextStatus: WorkStatus = alreadyIn
      ? nextOwners.length === 0 && task.status === 'in_progress'
        ? 'todo'
        : task.status
      : task.status === 'todo'
      ? 'in_progress'
      : task.status;

    await updateTask(
      task.id,
      {
        assignees: nextOwners,
        assignee: nextOwners[0] || '',
        status: nextStatus,
      },
      `tasks: ${me} ${alreadyIn ? 'left' : 'joined'} ${task.id}`
    );
    onToast(
      alreadyIn
        ? `已退出任务「${task.title}」`
        : `已加入任务「${task.title}」！多人可共同协作完成此项任务。`
    );
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth() || !currentMember) return;
    if (!title.trim()) {
      onToast('请填写任务标题', 'err');
      return;
    }
    const maxNum = data.tasks.reduce((acc, t) => {
      const n = parseInt(t.id.replace(/\D/g, ''), 10);
      return Number.isFinite(n) ? Math.max(acc, n) : acc;
    }, 0);
    const today = new Date().toISOString().slice(0, 10);
    const nextTask: TeamTask = {
      id: `TASK-${String(maxNum + 1).padStart(2, '0')}`,
      title: title.trim(),
      modId,
      lineTag: lineTag.trim() || TASK_CATEGORY_META[category].short,
      category,
      status: 'todo',
      priority,
      assignee: '',
      assignees: [],
      description: description.trim(),
      skillDocHint: skillDocHint.trim(),
      createdBy: currentMember.nickname,
      updatedAt: today,
    };
    await onSave(
      { ...data, tasks: [nextTask, ...data.tasks] },
      `tasks: add ${nextTask.id} ${nextTask.title}`
    );
    setTitle('');
    setLineTag('');
    setDescription('');
    setSkillDocHint('');
    setAdding(false);
  };

  const deleteTask = async (id: string) => {
    if (!ensureAuth()) return;
    if (!window.confirm(`确定删除任务 ${id} 吗？`)) return;
    await onSave({ ...data, tasks: data.tasks.filter((t) => t.id !== id) }, `tasks: delete ${id}`);
  };

  const visibleCategories = CATEGORY_ORDER.filter((cat) => {
    if (catFilter !== 'all' && cat !== catFilter) return false;
    return filtered.some((t) => t.category === cat) || catFilter === cat;
  });

  return (
    <div className="space-y-5">
      <ProgressBarCard
        title="团队分工总进度（支持多人共同参与同一项任务）"
        subtitle="已将「兵种设计与数值平衡」与「兵种建模与验收」独立分板块管理；每项任务允许多个队友同时点击「加入协作」，并在对应方案页顶部自动公示负责人！"
        done={doneCnt}
        inProgress={ipCnt}
        total={filtered.length}
      />

      {/* Quick Module Switcher Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-9">
        <button
          onClick={() => setCatFilter('all')}
          className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition ${
            catFilter === 'all'
              ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
          }`}
        >
          <span className="text-xs font-bold">全部板块</span>
          <span
            className={`mt-0.5 text-[11px] ${catFilter === 'all' ? 'text-blue-100' : 'text-slate-500'}`}
          >
            {normalizedTasks.length} 项
          </span>
        </button>

        {CATEGORY_ORDER.map((cat) => {
          const meta = TASK_CATEGORY_META[cat];
          const allCat = normalizedTasks.filter((t) => t.category === cat);
          const doneCat = allCat.filter((t) => t.status === 'done').length;
          const active = catFilter === cat;
          return (
            <button
              key={cat}
              onClick={() => setCatFilter(active ? 'all' : cat)}
              className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition ${
                active
                  ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200'
                  : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <div className="flex items-center gap-1">
                {CATEGORY_ICON[cat]}
                <span className="text-xs font-bold text-slate-900">{meta.short}</span>
              </div>
              <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                {doneCat}/{allCat.length} 完成
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter & Add Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索任务、线路、参与人..."
              className="w-52 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={modFilter}
            onChange={(e) => setModFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all_mods">全部 Mod</option>
            <option value="jiashen">甲申 1644</option>
            <option value="shaosong">绍宋 1127</option>
            <option value="yuanmo">元末 1360</option>
            <option value="all">三作通用</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部状态</option>
            <option value="todo">待开始 / 待认领</option>
            <option value="in_progress">进行中</option>
            <option value="done">已完成</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部成员</option>
            <option value="__unclaimed__">待认领任务</option>
            {currentMember && <option value="__mine__">只看我参与的</option>}
            {members.map((m) => (
              <option key={m.id} value={m.nickname}>
                {m.nickname}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => {
            if (!ensureAuth()) return;
            setAdding((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
        >
          {adding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {adding ? '收起表单' : '发布新分工任务'}
        </button>
      </div>

      {/* Add Task Form */}
      {adding && (
        <form
          onSubmit={handleAddTask}
          className="space-y-3 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ClipboardList className="h-4 w-4 text-blue-600" />
            发布新分工任务（支持多人共同加入协作）
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="任务名称 *"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 md:col-span-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
            >
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  所属板块：{TASK_CATEGORY_META[c].label}
                </option>
              ))}
            </select>
            <select
              value={modId}
              onChange={(e) => setModId(e.target.value as ModScopeId)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="all">三作通用</option>
              <option value="jiashen">甲申 1644</option>
              <option value="shaosong">绍宋 1127</option>
              <option value="yuanmo">元末 1360</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              value={lineTag}
              onChange={(e) => setLineTag(e.target.value)}
              placeholder="对应细分模块（如：绍宋兵种设计、东南亚山脉）"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <input
              value={skillDocHint}
              onChange={(e) => setSkillDocHint(e.target.value)}
              placeholder="参考 TotalWarModSkill 文档路径（选填）"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="P0">P0 · 最高优先级</option>
              <option value="P1">P1 · 重要任务</option>
              <option value="P2">P2 · 常规优化</option>
            </select>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="具体要求、交付标准、是否推荐用 AI Agent 辅助..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs text-slate-600"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              发布任务
            </button>
          </div>
        </form>
      )}

      {/* Grouped Modular Task Sections */}
      <div className="space-y-6">
        {visibleCategories.map((cat) => {
          const meta = TASK_CATEGORY_META[cat];
          const secTasks = filtered.filter((t) => t.category === cat);
          const secDone = secTasks.filter((t) => t.status === 'done').length;
          const secPct = secTasks.length ? Math.round((secDone / secTasks.length) * 100) : 0;

          return (
            <section
              key={cat}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
            >
              {/* Section Header */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 ${meta.headerBg}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    {CATEGORY_ICON[cat]}
                    <h3 className="text-base font-bold text-slate-900">{meta.label}</h3>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                    >
                      {secTasks.length} 项任务
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{meta.desc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">本区进度</span>
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-white/90 ring-1 ring-slate-200">
                      <div className={`h-full ${meta.accentBar}`} style={{ width: `${secPct}%` }} />
                    </div>
                    <span className="font-mono font-bold text-slate-800">{secPct}%</span>
                  </div>
                  <button
                    onClick={() => openAddForCategory(cat)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-3 w-3" />
                    在本区加任务
                  </button>
                </div>
              </div>

              {/* Tasks Grid inside this Module */}
              {secTasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  当前筛选条件下本板块暂无任务，点击右上角「在本区加任务」即可添加
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
                  {secTasks.map((task) => {
                    const owners = getTaskAssignees(task);
                    const isMine = isMemberOnTask(task, currentMember?.nickname);
                    return (
                      <div
                        key={task.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                          task.status === 'done'
                            ? 'border-emerald-200 bg-emerald-50/25'
                            : 'border-slate-200 bg-slate-50/40 hover:border-blue-300 hover:bg-white'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-semibold text-slate-400">
                                {task.id}
                              </span>
                              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                                {MOD_LABELS[task.modId]}
                              </span>
                              {task.priority === 'P0' && (
                                <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                                  P0 核心
                                </span>
                              )}
                            </div>
                            <StatusBadge status={task.status} compact />
                          </div>

                          <h4 className="mt-2 text-sm font-bold text-slate-900">{task.title}</h4>
                          <div className="mt-1 text-[11px] text-slate-500">模块：{task.lineTag}</div>
                          {task.description && (
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                              {task.description}
                            </p>
                          )}
                          {task.skillDocHint && (
                            <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600">
                              <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                              AI Skill 参考：{task.skillDocHint}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                            {owners.length > 0 ? (
                              <>
                                <span className="text-[11px] text-slate-400">
                                  参与（{owners.length}人）：
                                </span>
                                {owners.map((name) => (
                                  <span
                                    key={name}
                                    className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-800 shadow-2xs"
                                  >
                                    <MemberAvatar
                                      member={memberByName.get(name)}
                                      nameFallback={name}
                                      size="xs"
                                    />
                                    {name}
                                  </span>
                                ))}
                              </>
                            ) : (
                              <span className="font-medium text-amber-700">
                                待认领（支持多人共同加入）
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {!isMine ? (
                              <button
                                onClick={() => handleToggleJoin(task)}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                {owners.length > 0 ? '加入协作' : '领取任务'}
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleJoin(task)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                退出协作
                              </button>
                            )}

                            {task.status !== 'done' ? (
                              <button
                                onClick={() =>
                                  updateTask(task.id, { status: 'done' }, `tasks: complete ${task.id}`)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                完成
                              </button>
                            ) : (
                              <button
                                onClick={() =>
                                  updateTask(
                                    task.id,
                                    { status: 'in_progress' },
                                    `tasks: reopen ${task.id}`
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100"
                              >
                                <Clock className="h-3.5 w-3.5" />
                                重开
                              </button>
                            )}

                            <button
                              onClick={() => deleteTask(task.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="删除任务"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
