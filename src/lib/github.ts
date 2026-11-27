import type {
  AuthState,
  CommitEntry,
  EditScope,
  MemberRole,
  PermissionsData,
  SiteConfig,
  UploadedImage,
} from '../types';
import { optimizeImageForGitHub, slugifyFilename } from './image';

const GH_API = 'https://api.github.com';

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function ghHeaders(token?: string): Record<string, string> {
  const h: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function verifyGitHubToken(
  token: string,
  cfg: SiteConfig,
  publishMode: 'direct' | 'pr' = 'direct'
): Promise<AuthState> {
  const cleanToken = token.trim();
  const userRes = await fetch(`${GH_API}/user`, { headers: ghHeaders(cleanToken) });
  if (!userRes.ok) {
    throw new Error(`Token 验证失败（HTTP ${userRes.status}），请确认 Token 未过期且格式正确`);
  }
  const user = await userRes.json();

  let repoExists = false;
  let repoPerms = { admin: false, push: false, pull: true };
  const repoRes = await fetch(`${GH_API}/repos/${cfg.owner}/${cfg.repo}`, {
    headers: ghHeaders(cleanToken),
  });
  if (repoRes.ok) {
    repoExists = true;
    const repo = await repoRes.json();
    if (repo.permissions) {
      repoPerms = {
        admin: Boolean(repo.permissions.admin),
        push: Boolean(repo.permissions.push),
        pull: Boolean(repo.permissions.pull),
      };
    }
  }

  return {
    token: cleanToken,
    login: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatar_url || '',
    repoExists,
    repoPerms,
    publishMode: repoPerms.push ? publishMode : 'pr',
  };
}

/**
 * Resolve effective user role & scopes from GitHub repo permissions + permissions.json
 */
export function resolveEffectiveAccess(
  auth: AuthState | null,
  perms: PermissionsData | null
): {
  role: MemberRole;
  scopes: EditScope[];
  canManagePermissions: boolean;
  canEditScope: (scope: EditScope) => boolean;
} {
  if (!auth) {
    return {
      role: 'viewer',
      scopes: [],
      canManagePermissions: false,
      canEditScope: () => false,
    };
  }

  const loginLower = auth.login.toLowerCase();
  const entry = perms?.members.find((m) => m.username.toLowerCase() === loginLower);

  // GitHub repo admin always has admin power
  if (auth.repoPerms.admin || entry?.role === 'admin') {
    return {
      role: 'admin',
      scopes: ['all'],
      canManagePermissions: true,
      canEditScope: () => true,
    };
  }

  if (entry) {
    const canEdit = entry.role === 'editor';
    return {
      role: entry.role,
      scopes: entry.scopes,
      canManagePermissions: false,
      canEditScope: (scope: EditScope) =>
        canEdit && (entry.scopes.includes('all') || entry.scopes.includes(scope)),
    };
  }

  // Anyone with GitHub Write access not explicitly listed defaults to editor(all)
  if (auth.repoPerms.push) {
    return {
      role: 'editor',
      scopes: ['all'],
      canManagePermissions: false,
      canEditScope: () => true,
    };
  }

  return {
    role: 'viewer',
    scopes: [],
    canManagePermissions: false,
    canEditScope: () => false,
  };
}

export async function fetchDataText(
  relativeDataPath: string,
  cfg: SiteConfig,
  auth: AuthState | null
): Promise<string> {
  // When signed in and repo exists, fetch live from GitHub API to avoid stale Pages cache
  if (auth?.token && auth.repoExists) {
    const repoPath = `public/data/${relativeDataPath}`;
    const res = await fetch(
      `${GH_API}/repos/${cfg.owner}/${cfg.repo}/contents/${repoPath}?ref=${cfg.branch}&_t=${Date.now()}`,
      { headers: ghHeaders(auth.token) }
    );
    if (res.ok) {
      const body = await res.json();
      if (body.content) return base64ToUtf8(body.content);
    }
  }
  const localRes = await fetch(`./data/${relativeDataPath}?_t=${Date.now()}`);
  if (!localRes.ok) {
    throw new Error(`无法加载数据文件 ./data/${relativeDataPath}`);
  }
  return localRes.text();
}

export async function fetchDataJson<T>(
  relativeDataPath: string,
  cfg: SiteConfig,
  auth: AuthState | null
): Promise<T> {
  const txt = await fetchDataText(relativeDataPath, cfg, auth);
  return JSON.parse(txt) as T;
}

async function getFileSha(
  repoPath: string,
  branch: string,
  cfg: SiteConfig,
  token: string
): Promise<string | undefined> {
  const res = await fetch(
    `${GH_API}/repos/${cfg.owner}/${cfg.repo}/contents/${repoPath}?ref=${branch}`,
    { headers: ghHeaders(token) }
  );
  if (!res.ok) return undefined;
  const data = await res.json();
  return data.sha;
}

async function createTempBranch(cfg: SiteConfig, auth: AuthState): Promise<string> {
  const refRes = await fetch(
    `${GH_API}/repos/${cfg.owner}/${cfg.repo}/git/ref/heads/${cfg.branch}`,
    { headers: ghHeaders(auth.token) }
  );
  if (!refRes.ok) throw new Error('获取主分支 HEAD 失败');
  const refData = await refRes.json();
  const baseSha = refData.object.sha;

  const branchName = `edit/${auth.login.toLowerCase()}-${Date.now().toString(36)}`;
  const createRes = await fetch(`${GH_API}/repos/${cfg.owner}/${cfg.repo}/git/refs`, {
    method: 'POST',
    headers: { ...ghHeaders(auth.token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ ref: `refs/heads/${branchName}`, sha: baseSha }),
  });
  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    throw new Error(`创建 PR 分支失败：${err.message || createRes.status}`);
  }
  return branchName;
}

async function openPullRequest(
  branchName: string,
  title: string,
  body: string,
  cfg: SiteConfig,
  auth: AuthState
): Promise<string> {
  const res = await fetch(`${GH_API}/repos/${cfg.owner}/${cfg.repo}/pulls`, {
    method: 'POST',
    headers: { ...ghHeaders(auth.token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      body,
      head: branchName,
      base: cfg.branch,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(`创建 PR 失败：${err.message || res.status}`);
  }
  const pr = await res.json();
  return pr.html_url;
}

export interface SaveResult {
  mode: 'direct' | 'pr';
  commitUrl?: string;
  prUrl?: string;
}

export async function commitRepoFileBase64(
  repoPath: string,
  base64Content: string,
  commitMessage: string,
  cfg: SiteConfig,
  auth: AuthState
): Promise<SaveResult> {
  if (!auth.repoExists) {
    throw new Error(
      `远程仓库 ${cfg.owner}/${cfg.repo} 尚未创建，请先将本项目推送到 GitHub 后再在线提交`
    );
  }

  const usePr = auth.publishMode === 'pr' || !auth.repoPerms.push;
  const targetBranch = usePr ? await createTempBranch(cfg, auth) : cfg.branch;
  const existingSha = await getFileSha(repoPath, targetBranch, cfg, auth.token);

  const putRes = await fetch(`${GH_API}/repos/${cfg.owner}/${cfg.repo}/contents/${repoPath}`, {
    method: 'PUT',
    headers: { ...ghHeaders(auth.token), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: commitMessage,
      content: base64Content,
      branch: targetBranch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}));
    throw new Error(`GitHub 写入失败（HTTP ${putRes.status}）：${err.message || '权限不足或分支受保护'}`);
  }

  const putJson = await putRes.json();
  if (usePr) {
    const prUrl = await openPullRequest(
      targetBranch,
      commitMessage,
      `由 **@${auth.login}** 通过 TotalWarMod 协作网站提交审核。\n\n变更文件：\`${repoPath}\``,
      cfg,
      auth
    );
    return { mode: 'pr', prUrl };
  }

  return { mode: 'direct', commitUrl: putJson.commit?.html_url };
}

export async function saveDataText(
  relativeDataPath: string,
  textContent: string,
  commitMessage: string,
  cfg: SiteConfig,
  auth: AuthState
): Promise<SaveResult> {
  return commitRepoFileBase64(
    `public/data/${relativeDataPath}`,
    utf8ToBase64(textContent),
    commitMessage,
    cfg,
    auth
  );
}

export async function saveDataJson(
  relativeDataPath: string,
  data: unknown,
  commitMessage: string,
  cfg: SiteConfig,
  auth: AuthState
): Promise<SaveResult> {
  const formatted = JSON.stringify(data, null, 2) + '\n';
  return saveDataText(relativeDataPath, formatted, commitMessage, cfg, auth);
}

export async function uploadImageAsset(
  category: string,
  file: File,
  caption: string,
  cfg: SiteConfig,
  auth: AuthState | null
): Promise<{ image: UploadedImage; saveResult?: SaveResult; localOnly: boolean }> {
  const processed = await optimizeImageForGitHub(file);
  const stamp = Date.now().toString(36);
  const slug = slugifyFilename(file.name);
  const fileName = `${slug}-${stamp}.${processed.ext}`;
  const repoPath = `public/uploads/${category}/${fileName}`;
  const publicUrl = `./uploads/${category}/${fileName}`;
  const rawUrl = `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/${repoPath}`;

  // If not signed in or repo not yet created on GitHub, allow local preview with dataUrl
  if (!auth || !auth.repoExists) {
    return {
      localOnly: true,
      image: {
        id: `img_${stamp}`,
        url: processed.dataUrl,
        rawUrl: processed.dataUrl,
        repoPath,
        caption: caption || file.name,
        category,
        uploadedBy: auth?.login || 'local-preview',
        uploadedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        width: processed.width,
        height: processed.height,
        sizeKB: processed.sizeKB,
      },
    };
  }

  const saveResult = await commitRepoFileBase64(
    repoPath,
    processed.base64,
    `upload(${category}): ${caption || file.name} by @${auth.login}`,
    cfg,
    auth
  );

  return {
    localOnly: false,
    saveResult,
    image: {
      id: `img_${stamp}`,
      url: publicUrl,
      rawUrl,
      repoPath,
      caption: caption || file.name,
      category,
      uploadedBy: auth.login,
      uploadedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      width: processed.width,
      height: processed.height,
      sizeKB: processed.sizeKB,
    },
  };
}

export async function fetchRecentCommits(
  cfg: SiteConfig,
  token?: string
): Promise<CommitEntry[]> {
  const res = await fetch(
    `${GH_API}/repos/${cfg.owner}/${cfg.repo}/commits?sha=${cfg.branch}&per_page=30`,
    { headers: ghHeaders(token) }
  );
  if (!res.ok) return [];
  const rows = await res.json();
  if (!Array.isArray(rows)) return [];
  return rows.map((c: any) => ({
    sha: (c.sha || '').slice(0, 7),
    message: c.commit?.message || '',
    authorName: c.commit?.author?.name || 'unknown',
    authorLogin: c.author?.login || c.commit?.author?.name || 'unknown',
    avatarUrl: c.author?.avatar_url || '',
    date: (c.commit?.author?.date || '').slice(0, 16).replace('T', ' '),
    htmlUrl: c.html_url || '',
  }));
}

export function resolveImageSrc(img: { url: string; rawUrl?: string }): string {
  // Prefer rawUrl for freshly uploaded images so users don't wait 30s for Pages rebuild
  if (img.url.startsWith('data:') || img.url.startsWith('http')) return img.url;
  return img.rawUrl || img.url;
}
