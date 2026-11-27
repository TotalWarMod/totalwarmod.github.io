import type { AuthState, SiteConfig } from '../types';
import { fetchDataJson, fetchDataText, saveDataJson, saveDataText, verifyGitHubToken } from './github';

const LS_PREFIX = 'twm_v2_cache_';
const LS_SYNC_TOKEN = 'twm_team_sync_token';
const LS_MEMBER_ID = 'twm_current_member_id';

/**
 * Consume one-click team invite hash `#team_sync=<base64_token>` sent by admin in WeChat/QQ.
 * Immediately strips the hash from address bar so teammates never need to touch GitHub settings.
 */
export function consumeInviteHashFromUrl(): string | null {
  try {
    const hash = window.location.hash || '';
    const match = hash.match(/team_sync=([A-Za-z0-9+/_=-]+)/);
    if (!match) return null;
    const raw = atob(decodeURIComponent(match[1]));
    if (raw && raw.trim().length >= 10) {
      localStorage.setItem(LS_SYNC_TOKEN, raw.trim());
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      return raw.trim();
    }
  } catch {
    // ignore malformed hash
  }
  return null;
}

export function buildTeamInviteUrl(token: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#team_sync=${encodeURIComponent(btoa(token.trim()))}`;
}

export function getSavedSyncToken(): string {
  return localStorage.getItem(LS_SYNC_TOKEN) || localStorage.getItem('twm_gh_token') || '';
}

export function setSavedSyncToken(token: string) {
  if (token.trim()) {
    localStorage.setItem(LS_SYNC_TOKEN, token.trim());
  } else {
    localStorage.removeItem(LS_SYNC_TOKEN);
    localStorage.removeItem('twm_gh_token');
  }
}

export function getSavedMemberId(): string {
  return localStorage.getItem(LS_MEMBER_ID) || '';
}

export function setSavedMemberId(id: string) {
  if (id) localStorage.setItem(LS_MEMBER_ID, id);
  else localStorage.removeItem(LS_MEMBER_ID);
}

export async function initSyncAuth(cfg: SiteConfig): Promise<AuthState | null> {
  const token = consumeInviteHashFromUrl() || getSavedSyncToken();
  if (!token) return null;
  try {
    return await verifyGitHubToken(token, cfg, 'direct');
  } catch {
    return null;
  }
}

export async function loadJsonWithLocalFallback<T>(
  fileName: string,
  cfg: SiteConfig,
  syncAuth: AuthState | null
): Promise<T> {
  // When cloud sync is connected, always prefer latest remote repo data
  if (syncAuth?.token && syncAuth.repoExists) {
    const remote = await fetchDataJson<T>(fileName, cfg, syncAuth);
    return remote;
  }
  // Otherwise check localStorage edits first, falling back to static JSON shipped with site
  const cached = localStorage.getItem(LS_PREFIX + fileName);
  if (cached) {
    try {
      return JSON.parse(cached) as T;
    } catch {
      localStorage.removeItem(LS_PREFIX + fileName);
    }
  }
  return fetchDataJson<T>(fileName, cfg, null);
}

export async function loadTextWithLocalFallback(
  fileName: string,
  cfg: SiteConfig,
  syncAuth: AuthState | null
): Promise<string> {
  if (syncAuth?.token && syncAuth.repoExists) {
    return fetchDataText(fileName, cfg, syncAuth);
  }
  const cached = localStorage.getItem(LS_PREFIX + fileName);
  if (cached !== null) return cached;
  return fetchDataText(fileName, cfg, null);
}

export async function persistJson<T>(
  fileName: string,
  data: T,
  commitMessage: string,
  actorNickname: string,
  cfg: SiteConfig,
  syncAuth: AuthState | null
): Promise<{ synced: boolean; mode: 'cloud' | 'local'; link?: string }> {
  // Always cache locally for instant UX
  try {
    localStorage.setItem(LS_PREFIX + fileName, JSON.stringify(data));
  } catch {
    // ignore quota error
  }

  if (syncAuth?.token && syncAuth.repoExists) {
    const res = await saveDataJson(
      fileName,
      data,
      `${commitMessage} [by ${actorNickname}]`,
      cfg,
      syncAuth
    );
    return {
      synced: true,
      mode: 'cloud',
      link: res.mode === 'pr' ? res.prUrl : res.commitUrl,
    };
  }
  return { synced: false, mode: 'local' };
}

export async function persistText(
  fileName: string,
  content: string,
  commitMessage: string,
  actorNickname: string,
  cfg: SiteConfig,
  syncAuth: AuthState | null
): Promise<{ synced: boolean; mode: 'cloud' | 'local'; link?: string }> {
  try {
    localStorage.setItem(LS_PREFIX + fileName, content);
  } catch {
    // ignore
  }
  if (syncAuth?.token && syncAuth.repoExists) {
    const res = await saveDataText(
      fileName,
      content,
      `${commitMessage} [by ${actorNickname}]`,
      cfg,
      syncAuth
    );
    return {
      synced: true,
      mode: 'cloud',
      link: res.mode === 'pr' ? res.prUrl : res.commitUrl,
    };
  }
  return { synced: false, mode: 'local' };
}

export function clearLocalDraftCache() {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
  }
}
