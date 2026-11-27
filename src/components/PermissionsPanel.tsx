import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  GitCommit,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AuthState,
  CommitEntry,
  EditScope,
  MemberRole,
  PermissionMember,
  PermissionsData,
  SiteConfig,
} from '../types';
import { fetchRecentCommits } from '../lib/github';

interface Props {
  data: PermissionsData;
  cfg: SiteConfig;
  auth: AuthState | null;
  canManage: boolean;
  onSave: (next: PermissionsData, summary: string) => Promise<void>;
}

const ALL_SCOPES: EditScope[] = [
  'all',
  'plan',
  'map',
  'armours',
  'jiashen',
  'shaosong',
  'yuanmo',
  'frontier',
  'gallery',
];

export const PermissionsPanel: React.FC<Props> = ({ data, cfg, auth, canManage, onSave }) => {
  const [members, setMembers] = useState<PermissionMember[]>(data.members);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newUsername, setNewUsername] = useState('');
  const [newDisplay, setNewDisplay] = useState('');
  const [newRole, setNewRole] = useState<MemberRole>('editor');
  const [newScopes, setNewScopes] = useState<EditScope[]>(['all']);
  const [newNote, setNewNote] = useState('');

  const [commits, setCommits] = useState<CommitEntry[]>([]);
  const [loadingCommits, setLoadingCommits] = useState(false);

  const loadCommits = async () => {
    setLoadingCommits(true);
    try {
      const list = await fetchRecentCommits(cfg, auth?.token);
      setCommits(list);
    } finally {
      setLoadingCommits(false);
    }
  };

  useEffect(() => {
    loadCommits();
  }, [cfg.owner, cfg.repo, auth?.token]);

  const toggleNewScope = (s: EditScope) => {
    if (s === 'all') {
      setNewScopes(['all']);
      return;
    }
    setNewScopes((prev) => {
      const withoutAll = prev.filter((x) => x !== 'all');
      const next = withoutAll.includes(s) ? withoutAll.filter((x) => x !== s) : [...withoutAll, s];
      return next.length ? next : ['all'];
    });
  };

  const addMember = (e: React.FormEvent) => {
    e.preventDefault();
    const uname = newUsername.trim().replace(/^@/, '');
    if (!uname) return;
    const next: PermissionMember = {
      username: uname,
      displayName: newDisplay.trim() || uname,
      role: newRole,
      scopes: newRole === 'admin' ? ['all'] : newRole === 'viewer' ? [] : newScopes,
      note: newNote.trim(),
    };
    setMembers((prev) => [...prev.filter((m) => m.username.toLowerCase() !== uname.toLowerCase()), next]);
    setNewUsername('');
    setNewDisplay('');
    setNewNote('');
    setDirty(true);
  };

  const removeMember = (username: string) => {
    setMembers((prev) => prev.filter((m) => m.username !== username));
    setDirty(true);
  };

  const updateMemberRole = (username: string, role: MemberRole) => {
    setMembers((prev) =>
      prev.map((m) =>
        m.username === username
          ? { ...m, role, scopes: role === 'admin' ? ['all'] : role === 'viewer' ? [] : m.scopes.length ? m.scopes : ['all'] }
          : m
      )
    );
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(
        {
          ...data,
          updatedAt: new Date().toISOString().slice(0, 10),
          members,
        },
        `permissions: update collaborators (${members.length} members)`
      );
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
      {/* Left: Role & Scope Management */}
      <div className="space-y-4 xl:col-span-3">
        <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-amber-400" />
              <div>
                <h2 className="text-base font-semibold text-stone-100">协作者权限与分工管理</h2>
                <p className="text-xs text-stone-400">
                  底层写入权限由 GitHub 组织 <code className="text-amber-300">{cfg.owner}</code> 强控制，此处进一步分配站内编辑模块
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`https://github.com/${cfg.owner}/${cfg.repo}/settings/access`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
              >
                GitHub 成员设置
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              {canManage && (
                <button
                  disabled={!dirty || saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {dirty ? '保存权限表' : '已同步'}
                </button>
              )}
            </div>
          </div>

          <div className="divide-y divide-stone-800 rounded-xl border border-stone-800 bg-stone-950/60">
            {members.map((m) => (
              <div key={m.username} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-stone-100">{m.displayName}</span>
                    <span className="font-mono text-xs text-stone-400">@{m.username}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        m.role === 'admin'
                          ? 'bg-amber-500/20 text-amber-300'
                          : m.role === 'editor'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {m.role === 'admin' ? '管理员' : m.role === 'editor' ? '编辑者' : '只读'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {m.scopes.map((s) => (
                      <span key={s} className="rounded bg-stone-800/90 px-1.5 py-0.5 text-[10px] text-stone-300">
                        {data.scopeLabels[s] || s}
                      </span>
                    ))}
                  </div>
                  {m.note && <div className="text-xs text-stone-500">{m.note}</div>}
                </div>

                {canManage && (
                  <div className="flex items-center gap-2">
                    <select
                      value={m.role}
                      onChange={(e) => updateMemberRole(m.username, e.target.value as MemberRole)}
                      className="rounded-lg border border-stone-700 bg-stone-900 px-2.5 py-1 text-xs text-stone-200"
                    >
                      <option value="admin">管理员</option>
                      <option value="editor">编辑者</option>
                      <option value="viewer">只读</option>
                    </select>
                    <button
                      onClick={() => removeMember(m.username)}
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-800 hover:text-red-400"
                      title="移除成员"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {canManage ? (
            <form onSubmit={addMember} className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/70 p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                <Plus className="h-3.5 w-3.5" />
                添加 / 更新协作者权限
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="GitHub 用户名 (如 alice)"
                  className="rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-stone-100"
                />
                <input
                  value={newDisplay}
                  onChange={(e) => setNewDisplay(e.target.value)}
                  placeholder="显示昵称 / 分工"
                  className="rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-stone-100"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as MemberRole)}
                  className="rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-stone-100"
                >
                  <option value="editor">编辑者 (Editor)</option>
                  <option value="admin">管理员 (Admin)</option>
                  <option value="viewer">只读 (Viewer)</option>
                </select>
              </div>

              {newRole === 'editor' && (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-stone-400">授权可编辑模块（可多选）：</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_SCOPES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleNewScope(s)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                          newScopes.includes(s)
                            ? 'bg-amber-500 text-stone-950 font-medium'
                            : 'border border-stone-700 bg-stone-900 text-stone-400'
                        }`}
                      >
                        {data.scopeLabels[s] || s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="备注（如：负责甲申兵牌与大地图核对）"
                  className="flex-1 rounded-lg border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs text-stone-100"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400"
                >
                  加入名单
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-950/50 p-3 text-xs text-stone-400">
              <Shield className="h-4 w-4 text-stone-500" />
              仅组织管理员（Admin）可修改协作者权限名单。
            </div>
          )}
        </div>
      </div>

      {/* Right: GitHub Commit Audit Log */}
      <div className="space-y-4 xl:col-span-2">
        <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitCommit className="h-5 w-5 text-sky-400" />
              <h2 className="text-base font-semibold text-stone-100">云端修改记录（Audit Log）</h2>
            </div>
            <button
              onClick={loadCommits}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2.5 py-1 text-xs text-stone-300 hover:bg-stone-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingCommits ? 'animate-spin' : ''}`} />
              刷新
            </button>
          </div>

          {commits.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-800 py-10 text-center text-xs text-stone-500">
              暂未拉取到远程 Commit 记录（将本项目推送到 <code className="text-stone-300">{cfg.owner}/{cfg.repo}</code> 后此处会自动显示全部改动日志）
            </div>
          ) : (
            <div className="max-h-[60vh] space-y-2.5 overflow-y-auto pr-1">
              {commits.map((c) => (
                <a
                  key={c.sha}
                  href={c.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-xl border border-stone-800 bg-stone-950/70 p-3 transition hover:border-stone-700"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      {c.avatarUrl && <img src={c.avatarUrl} alt="" className="h-5 w-5 rounded-full" />}
                      <span className="font-medium text-stone-200">@{c.authorLogin}</span>
                    </div>
                    <span className="font-mono text-[10px] text-stone-500">{c.sha} · {c.date}</span>
                  </div>
                  <div className="mt-1.5 line-clamp-2 text-xs text-stone-300">{c.message}</div>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
