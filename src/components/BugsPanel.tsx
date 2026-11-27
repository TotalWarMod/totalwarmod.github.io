import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AuthState,
  BugItem,
  BugsData,
  BugSeverity,
  BugStatus,
  ModScopeId,
  SiteConfig,
  TeamMember,
  UploadedImage,
} from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';
import { ProgressBarCard } from './StatusBadge';

interface Props {
  data: BugsData;
  members: TeamMember[];
  currentMember: TeamMember | null;
  cfg: SiteConfig;
  syncAuth: AuthState | null;
  onSave: (next: BugsData, msg: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onRequireLogin: () => void;
}

const MOD_LABELS: Record<ModScopeId, string> = {
  all: '三作通用',
  jiashen: '甲申 1644',
  shaosong: '绍宋 1127',
  yuanmo: '元末 1360',
};

const BUG_STATUS_META: Record<BugStatus, { label: string; cls: string }> = {
  open: { label: '待处理', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  in_progress: { label: '修复中', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  resolved: { label: '已解决', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  wontfix: { label: '暂缓/不修', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const SEV_META: Record<BugSeverity, string> = {
  P0: 'border border-rose-200 bg-rose-50 text-rose-700',
  P1: 'border border-orange-200 bg-orange-50 text-orange-700',
  P2: 'border border-blue-200 bg-blue-50 text-blue-700',
  P3: 'border border-slate-200 bg-slate-100 text-slate-600',
};

const CATEGORIES = [
  '崩溃闪退',
  '模型穿模/缺失',
  '动作与动画',
  '技能树与UI',
  '大地图与寻路',
  '新机制脚本',
  '数值平衡',
  '招募与文本',
];

export const BugsPanel: React.FC<Props> = ({
  data,
  members,
  currentMember,
  cfg,
  syncAuth,
  onSave,
  onToast,
  onRequireLogin,
}) => {
  const [modFilter, setModFilter] = useState<'all_mods' | ModScopeId>('all_mods');
  const [statusFilter, setStatusFilter] = useState<'all' | BugStatus>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [modId, setModId] = useState<ModScopeId>('jiashen');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [severity, setSeverity] = useState<BugSeverity>('P1');
  const [assignee, setAssignee] = useState('');
  const [description, setDescription] = useState('');
  const [screenshots, setScreenshots] = useState<UploadedImage[]>([]);

  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resDraft, setResDraft] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.bugs.filter((b) => {
      if (modFilter !== 'all_mods' && b.modId !== modFilter) return false;
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (assigneeFilter === '__unassigned__' && b.assignee) return false;
      if (assigneeFilter !== 'all' && assigneeFilter !== '__unassigned__' && b.assignee !== assigneeFilter)
        return false;
      if (q) {
        return (
          b.title.toLowerCase().includes(q) ||
          b.id.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.assignee.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.bugs, modFilter, statusFilter, assigneeFilter, search]);

  const resolvedCount = filtered.filter((b) => b.status === 'resolved').length;
  const inProgressCount = filtered.filter((b) => b.status === 'in_progress').length;

  const ensureAuth = () => {
    if (!currentMember) {
      onToast('请先注册或登录团队成员账号后再操作', 'err');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const handleAddBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth() || !currentMember) return;
    if (!title.trim()) {
      onToast('请填写 Bug 标题', 'err');
      return;
    }
    const maxNum = data.bugs.reduce((acc, b) => {
      const n = parseInt(b.id.replace(/\D/g, ''), 10);
      return Number.isFinite(n) ? Math.max(acc, n) : acc;
    }, 0);
    const today = new Date().toISOString().slice(0, 10);
    const nextBug: BugItem = {
      id: `BUG-${String(maxNum + 1).padStart(3, '0')}`,
      title: title.trim(),
      modId,
      category,
      severity,
      status: assignee ? 'in_progress' : 'open',
      assignee,
      reporter: currentMember.nickname,
      description: description.trim(),
      resolution: '',
      screenshots,
      createdAt: today,
      updatedAt: today,
    };
    await onSave({ ...data, bugs: [nextBug, ...data.bugs] }, `bugs: add ${nextBug.id} ${nextBug.title}`);
    setTitle('');
    setDescription('');
    setAssignee('');
    setScreenshots([]);
    setAdding(false);
  };

  const updateBug = async (id: string, patch: Partial<BugItem>, msg: string) => {
    if (!ensureAuth()) return;
    const today = new Date().toISOString().slice(0, 10);
    const next = {
      ...data,
      bugs: data.bugs.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: today } : b)),
    };
    await onSave(next, msg);
  };

  const deleteBug = async (id: string) => {
    if (!ensureAuth()) return;
    if (!window.confirm(`确定删除 ${id} 吗？`)) return;
    await onSave({ ...data, bugs: data.bugs.filter((b) => b.id !== id) }, `bugs: delete ${id}`);
  };

  return (
    <div className="space-y-4">
      <ProgressBarCard
        compact
        title="当前筛选范围 Bug 修复进度"
        subtitle="记录三大 Mod 测试发现的各类 Bug，支持认领负责与状态追踪"
        done={resolvedCount}
        inProgress={inProgressCount}
        total={filtered.length}
      />

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索 Bug 标题、编号、负责人..."
              className="h-9 w-56 rounded-lg border border-slate-200/90 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/12 focus:outline-none"
            />
          </div>

          <select
            value={modFilter}
            onChange={(e) => setModFilter(e.target.value as any)}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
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
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">全部状态</option>
            <option value="open">待处理</option>
            <option value="in_progress">修复中</option>
            <option value="resolved">已解决</option>
            <option value="wontfix">暂缓/不修</option>
          </select>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">全部负责人</option>
            <option value="__unassigned__">无人认领</option>
            {members.map((m) => (
              <option key={m.id} value={m.nickname}>
                负责人：{m.nickname}
              </option>
            ))}
          </select>

          {(modFilter !== 'all_mods' || statusFilter !== 'all' || assigneeFilter !== 'all' || search.trim() !== '') && (
            <button
              onClick={() => {
                setModFilter('all_mods');
                setStatusFilter('all');
                setAssigneeFilter('all');
                setSearch('');
              }}
              className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              重置
            </button>
          )}
        </div>

        <button
          onClick={() => {
            if (!ensureAuth()) return;
            setAdding((v) => !v);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700"
        >
          {adding ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {adding ? '收起表单' : '提交新 Bug'}
        </button>
      </div>

      {/* Add Bug Form */}
      {adding && (
        <form
          onSubmit={handleAddBug}
          className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Bug className="h-4 w-4 text-rose-600" />
            登记新 Bug（提交人：{currentMember?.nickname}）
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="一句话概括 Bug 现象 *"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 md:col-span-2"
            />
            <select
              value={modId}
              onChange={(e) => setModId(e.target.value as ModScopeId)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="jiashen">甲申 1644</option>
              <option value="shaosong">绍宋 1127</option>
              <option value="yuanmo">元末 1360</option>
              <option value="all">三作通用</option>
            </select>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as BugSeverity)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="P0">P0 · 致命阻塞</option>
              <option value="P1">P1 · 高优先级</option>
              <option value="P2">P2 · 一般问题</option>
              <option value="P3">P3 · 体验建议</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  分类：{c}
                </option>
              ))}
            </select>
            <select
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="">暂不指定负责人（待认领）</option>
              {members.map((m) => (
                <option key={m.id} value={m.nickname}>
                  指派负责人：{m.nickname}（{m.role}）
                </option>
              ))}
            </select>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="复现步骤、触发势力/回合、报错日志片段..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800"
          />
          <ImageUploader
            category="bugs"
            cfg={cfg}
            auth={syncAuth}
            uploaderName={currentMember?.nickname}
            placeholder="可选：拖拽或 Ctrl+V 粘贴 Bug 截图"
            onUploaded={(img) => setScreenshots((prev) => [...prev, img])}
            onError={(m) => onToast(m, 'err')}
          />
          {screenshots.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {screenshots.map((img) => (
                <img
                  key={img.id}
                  src={resolveImageSrc(img)}
                  alt=""
                  className="h-16 w-24 rounded-lg border border-slate-200 object-cover"
                />
              ))}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              提交 Bug 记录
            </button>
          </div>
        </form>
      )}

      {/* Bug List */}
      <div className="space-y-3">
        {filtered.map((bug) => {
          const sm = BUG_STATUS_META[bug.status];
          return (
            <div
              key={bug.id}
              className={`group rounded-2xl border border-slate-200/80 border-l-[3px] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-y-slate-300 hover:border-r-slate-300 ${
                bug.severity === 'P0'
                  ? 'border-l-rose-500'
                  : bug.severity === 'P1'
                  ? 'border-l-orange-400'
                  : 'border-l-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${SEV_META[bug.severity]}`}>
                      {bug.severity}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-400">{bug.id}</span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {MOD_LABELS[bug.modId]}
                    </span>
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      {bug.category}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${sm.cls}`}>
                      {sm.label}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{bug.title}</h4>
                  {bug.description && (
                    <p className="text-xs leading-relaxed text-slate-600">{bug.description}</p>
                  )}
                </div>

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={bug.assignee}
                    onChange={(e) =>
                      updateBug(bug.id, { assignee: e.target.value }, `bugs: assign ${bug.id} to ${e.target.value || 'unassigned'}`)
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">负责人：未认领</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.nickname}>
                        负责：{m.nickname}
                      </option>
                    ))}
                  </select>

                  {currentMember && bug.assignee !== currentMember.nickname && (
                    <button
                      onClick={() =>
                        updateBug(
                          bug.id,
                          { assignee: currentMember.nickname, status: bug.status === 'open' ? 'in_progress' : bug.status },
                          `bugs: ${currentMember.nickname} claimed ${bug.id}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      我来解决
                    </button>
                  )}

                  <select
                    value={bug.status}
                    onChange={(e) =>
                      updateBug(bug.id, { status: e.target.value as BugStatus }, `bugs: set ${bug.id} status=${e.target.value}`)
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="open">待处理</option>
                    <option value="in_progress">修复中</option>
                    <option value="resolved">已解决</option>
                    <option value="wontfix">暂缓/不修</option>
                  </select>

                  <button
                    onClick={() => deleteBug(bug.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="删除 Bug"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Screenshots */}
              {bug.screenshots?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {bug.screenshots.map((img) => (
                    <a
                      key={img.id}
                      href={resolveImageSrc(img)}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-lg border border-slate-200"
                    >
                      <img src={resolveImageSrc(img)} alt={img.caption} className="h-20 w-32 object-cover" />
                    </a>
                  ))}
                </div>
              )}

              {/* Resolution note */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                <div className="flex flex-wrap items-center gap-3">
                  <span>提出人：{bug.reporter}</span>
                  <span>
                    负责人：<strong className="text-slate-800">{bug.assignee || '待认领'}</strong>
                  </span>
                  <span>更新：{bug.updatedAt}</span>
                </div>
                {editingResId === bug.id ? (
                  <div className="flex w-full items-center gap-2 mt-2">
                    <input
                      value={resDraft}
                      onChange={(e) => setResDraft(e.target.value)}
                      placeholder="填写解决说明/修复提交号..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
                    />
                    <button
                      onClick={async () => {
                        await updateBug(bug.id, { resolution: resDraft.trim() }, `bugs: update resolution for ${bug.id}`);
                        setEditingResId(null);
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white"
                    >
                      保存说明
                    </button>
                    <button
                      onClick={() => setEditingResId(null)}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600"
                    >
                      取消
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (!ensureAuth()) return;
                      setEditingResId(bug.id);
                      setResDraft(bug.resolution || '');
                    }}
                    className="text-blue-600 hover:underline"
                  >
                    {bug.resolution ? '编辑解决说明' : '+ 添加解决说明'}
                  </button>
                )}
              </div>

              {bug.resolution && editingResId !== bug.id && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>
                    <strong>解决记录：</strong>
                    {bug.resolution}
                  </span>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-12 text-center text-slate-500">
            <AlertTriangle className="mb-2 h-6 w-6 text-slate-300" />
            <div className="text-sm font-medium">当前筛选条件下没有 Bug 记录</div>
          </div>
        )}
      </div>
    </div>
  );
};
