import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  Hand,
  Plus,
  Search,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react';
import type { ModScopeId, TaskCategory, TasksData, TeamMember, TeamTask, WorkStatus } from '../types';
import { ProgressBarCard, StatusBadge } from './StatusBadge';

interface Props {
  data: TasksData;
  members: TeamMember[];
  currentMember: TeamMember | null;
  onSave: (next: TasksData, msg: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onRequireLogin: () => void;
}

export const TASK_CATEGORY_META: Record<TaskCategory, { label: string; badge: string }> = {
  map: { label: '1. 地图优化', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
  animation: { label: '2. 动作移植', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  model: { label: '3. 模型与验收', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  mechanics: { label: '4. 新机制修复', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  balance: { label: '5. 数值平衡', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  qa: { label: '6. 前期测试', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  integration: { label: '7. 版本整合', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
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
  const [category, setCategory] = useState<TaskCategory>('model');
  const [lineTag, setLineTag] = useState('');
  const [priority, setPriority] = useState<'P0' | 'P1' | 'P2'>('P1');
  const [description, setDescription] = useState('');
  const [skillDocHint, setSkillDocHint] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tasks.filter((t) => {
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      if (modFilter !== 'all_mods' && t.modId !== modFilter) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (assigneeFilter === '__unclaimed__' && t.assignee) return false;
      if (assigneeFilter === '__mine__' && (!currentMember || t.assignee !== currentMember.nickname))
        return false;
      if (
        assigneeFilter !== 'all' &&
        assigneeFilter !== '__unclaimed__' &&
        assigneeFilter !== '__mine__' &&
        t.assignee !== assigneeFilter
      )
        return false;
      if (q) {
        return (
          t.title.toLowerCase().includes(q) ||
          t.lineTag.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.assignee.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.tasks, catFilter, modFilter, statusFilter, assigneeFilter, search, currentMember]);

  const doneCnt = filtered.filter((t) => t.status === 'done').length;
  const ipCnt = filtered.filter((t) => t.status === 'in_progress').length;

  const ensureAuth = () => {
    if (!currentMember) {
      onToast('请先注册或登录团队成员账号后再领取/编辑任务', 'err');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const updateTask = async (id: string, patch: Partial<TeamTask>, msg: string) => {
    if (!ensureAuth()) return;
    const today = new Date().toISOString().slice(0, 10);
    await onSave(
      { ...data, tasks: data.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: today } : t)) },
      msg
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
      lineTag: lineTag.trim() || TASK_CATEGORY_META[category].label,
      category,
      status: 'todo',
      priority,
      assignee: '',
      description: description.trim(),
      skillDocHint: skillDocHint.trim(),
      createdBy: currentMember.nickname,
      updatedAt: today,
    };
    await onSave({ ...data, tasks: [nextTask, ...data.tasks] }, `tasks: add ${nextTask.id} ${nextTask.title}`);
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

  return (
    <div className="space-y-5">
      <ProgressBarCard
        title="团队分工完成度（当前筛选范围）"
        subtitle="七大分工线（地图 / 动作 / 模型验收 / 机制修复 / 数值平衡 / 测试 / 3.1 整合）· 登录后可一键领取任务"
        done={doneCnt}
        inProgress={ipCnt}
        total={filtered.length}
      />

      {/* Category quick pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setCatFilter('all')}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
            catFilter === 'all'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          全部 7 大方向 ({data.tasks.length})
        </button>
        {(Object.keys(TASK_CATEGORY_META) as TaskCategory[]).map((cat) => {
          const cnt = data.tasks.filter((t) => t.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                catFilter === cat
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {TASK_CATEGORY_META[cat].label} ({cnt})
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
              placeholder="搜索任务、线路、负责人..."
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
            <option value="todo">待开始 / 待领取</option>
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
            {currentMember && <option value="__mine__">只看我领取的</option>}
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
          {adding ? '收起' : '新增分工任务'}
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
            发布新分工任务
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
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              {(Object.keys(TASK_CATEGORY_META) as TaskCategory[]).map((c) => (
                <option key={c} value={c}>
                  {TASK_CATEGORY_META[c].label}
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
              placeholder="对应兵种线/模块（如：东宫小线、大宋线）"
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

      {/* Task Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((task) => {
          const catMeta = TASK_CATEGORY_META[task.category];
          const isMine = currentMember && task.assignee === currentMember.nickname;
          return (
            <div
              key={task.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition ${
                task.status === 'done'
                  ? 'border-emerald-200 bg-emerald-50/20'
                  : 'border-slate-200 bg-white hover:border-blue-300'
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-slate-400">{task.id}</span>
                    <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${catMeta.badge}`}>
                      {catMeta.label}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {MOD_LABELS[task.modId]}
                    </span>
                    {task.priority === 'P0' && (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700 border border-red-200">
                        P0 核心
                      </span>
                    )}
                  </div>
                  <StatusBadge status={task.status} compact />
                </div>

                <h4 className="mt-2.5 text-sm font-bold text-slate-900">{task.title}</h4>
                <div className="mt-1 text-[11px] text-slate-500">涉及线路/模块：{task.lineTag}</div>
                {task.description && (
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{task.description}</p>
                )}
                {task.skillDocHint && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 border border-slate-200">
                    <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                    AI Skill 参考：{task.skillDocHint}
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="text-xs text-slate-600">
                  认领人：
                  {task.assignee ? (
                    <strong className="text-blue-700">{task.assignee}</strong>
                  ) : (
                    <span className="text-amber-600 font-medium">虚位以待（点击右侧领取）</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {!isMine ? (
                    <button
                      onClick={() => {
                        if (!ensureAuth() || !currentMember) return;
                        updateTask(
                          task.id,
                          {
                            assignee: currentMember.nickname,
                            status: task.status === 'todo' ? 'in_progress' : task.status,
                          },
                          `tasks: ${currentMember.nickname} claimed ${task.id}`
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <Hand className="h-3.5 w-3.5" />
                      {task.assignee ? '接手任务' : '领取任务'}
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        updateTask(
                          task.id,
                          { assignee: '', status: task.status === 'in_progress' ? 'todo' : task.status },
                          `tasks: ${currentMember?.nickname} released ${task.id}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                      释放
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
                      标记完成
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        updateTask(task.id, { status: 'in_progress' }, `tasks: reopen ${task.id}`)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-100"
                    >
                      <Clock className="h-3.5 w-3.5" />
                      改回进行中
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
    </div>
  );
};
