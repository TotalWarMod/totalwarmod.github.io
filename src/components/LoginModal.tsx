import React, { useState } from 'react';
import { ExternalLink, KeyRound, ShieldCheck, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { AuthState, SiteConfig } from '../types';
import { verifyGitHubToken } from '../lib/github';

interface Props {
  open: boolean;
  onClose: () => void;
  cfg: SiteConfig;
  auth: AuthState | null;
  onAuthChange: (next: AuthState | null) => void;
}

export const LoginModal: React.FC<Props> = ({ open, onClose, cfg, auth, onAuthChange }) => {
  const [token, setToken] = useState(auth?.token || '');
  const [publishMode, setPublishMode] = useState<'direct' | 'pr'>(auth?.publishMode || 'direct');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) {
      setError('请输入 GitHub Personal Access Token');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const next = await verifyGitHubToken(token, cfg, publishMode);
      localStorage.setItem('twm_gh_token', next.token);
      localStorage.setItem('twm_publish_mode', next.publishMode);
      onAuthChange(next);
      onClose();
    } catch (err: any) {
      setError(err?.message || '验证失败');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('twm_gh_token');
    onAuthChange(null);
    setToken('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-stone-800 bg-stone-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-amber-400" />
            <h2 className="text-lg font-semibold text-stone-100">GitHub 协作者登录与权限认证</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {auth && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-800/60 bg-emerald-950/30 p-3.5">
              <div className="flex items-center gap-3">
                {auth.avatarUrl && (
                  <img src={auth.avatarUrl} alt={auth.login} className="h-10 w-10 rounded-full border border-emerald-700" />
                )}
                <div>
                  <div className="flex items-center gap-2 font-medium text-emerald-200">
                    <span>@{auth.login}</span>
                    <span className="rounded bg-emerald-900/70 px-2 py-0.5 text-xs">
                      {auth.repoPerms.admin ? '仓库管理员' : auth.repoPerms.push ? '可写入协作者' : '只读 / PR模式'}
                    </span>
                  </div>
                  <div className="text-xs text-stone-400">
                    目标仓库：{cfg.owner}/{cfg.repo}（{auth.repoExists ? '已连通' : '尚未创建远程仓库'}）
                  </div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border border-stone-700 px-3 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
              >
                退出登录
              </button>
            </div>
          )}

          <div className="rounded-xl border border-stone-800 bg-stone-950/70 p-4 text-xs leading-relaxed text-stone-300">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-semibold text-amber-300">30 秒获取安全 Token 指引（仅限本仓库）</span>
              <a
                href="https://github.com/settings/personal-access-tokens/new"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2.5 py-1 font-medium text-amber-300 hover:bg-amber-500/25"
              >
                打开 GitHub 生成页
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <ol className="list-decimal space-y-1 pl-4 text-stone-400">
              <li>Resource owner 选择组织 <code className="text-amber-300">{cfg.owner}</code>。</li>
              <li>Repository access 选 <strong>Only select repositories</strong> → 勾选 <code className="text-amber-300">{cfg.repo}</code>。</li>
              <li>Repository permissions 勾选 <strong>Contents: Read and write</strong>（如需 PR 审核再勾选 <strong>Pull requests: Read and write</strong>）。</li>
              <li>点击生成并粘贴到下方（Token 仅保存在你自己的浏览器本地，绝不上传第三方服务器）。</li>
            </ol>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-300">
                GitHub Fine-grained Token
              </label>
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="github_pat_..."
                className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-stone-100 placeholder-stone-600 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-stone-300">
                保存与提交方式
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPublishMode('direct')}
                  className={`rounded-xl border p-3 text-left transition ${
                    publishMode === 'direct'
                      ? 'border-amber-500/70 bg-amber-500/10 text-amber-100'
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <CheckCircle2 className="h-4 w-4 text-amber-400" />
                    直接提交到 main
                  </div>
                  <div className="mt-1 text-xs text-stone-400">适合管理员与核心编辑，保存即生效</div>
                </button>
                <button
                  type="button"
                  onClick={() => setPublishMode('pr')}
                  className={`rounded-xl border p-3 text-left transition ${
                    publishMode === 'pr'
                      ? 'border-amber-500/70 bg-amber-500/10 text-amber-100'
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <ShieldCheck className="h-4 w-4 text-sky-400" />
                    提交 PR 等待审核
                  </div>
                  <div className="mt-1 text-xs text-stone-400">自动开分支并提 PR，主策划审核合并</div>
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-800/70 bg-red-950/40 p-3 text-xs text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-stone-700 px-4 py-2 text-sm text-stone-300 hover:bg-stone-800"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-amber-500 px-5 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {loading ? '正在验证...' : '验证并登录'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
