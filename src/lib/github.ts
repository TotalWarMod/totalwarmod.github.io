import type { AuthState, CommitEntry, SiteConfig, UploadedImage } from '../types';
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
    throw new Error(`同步口令验证失败（HTTP ${userRes.status}），请确认 Token 未过期`);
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

export async function fetchDataText(
  relativeDataPath: string,
  cfg: SiteConfig,
  auth: AuthState | null
): Promise<string> {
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
    throw new Error(`远程仓库 ${cfg.owner}/${cfg.repo} 未连通`);
  }
  const targetBranch = cfg.branch;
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
    throw new Error(`云端写入失败（HTTP ${putRes.status}）：${err.message || '权限不足或冲突，请刷新后重试'}`);
  }

  const putJson = await putRes.json();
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
  auth: AuthState | null,
  uploaderName?: string
): Promise<{ image: UploadedImage; saveResult?: SaveResult; localOnly: boolean }> {
  const processed = await optimizeImageForGitHub(file);
  const stamp = Date.now().toString(36);
  const slug = slugifyFilename(file.name);
  const fileName = `${slug}-${stamp}.${processed.ext}`;
  const repoPath = `public/uploads/${category}/${fileName}`;
  const publicUrl = `./uploads/${category}/${fileName}`;
  const rawUrl = `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${cfg.branch}/${repoPath}`;
  const actor = uploaderName || auth?.login || '成员';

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
        uploadedBy: actor,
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
    `upload(${category}): ${caption || file.name} [by ${actor}]`,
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
      uploadedBy: actor,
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
    `${GH_API}/repos/${cfg.owner}/${cfg.repo}/commits?sha=${cfg.branch}&per_page=20`,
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
  if (img.url.startsWith('data:') || img.url.startsWith('http')) return img.url;
  return img.rawUrl || img.url;
}
