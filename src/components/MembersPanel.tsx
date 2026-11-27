import React, { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AuthState,
  BugItem,
  MembersData,
  ModelAsset,
  SiteConfig,
  TeamMember,
  TeamTask,
} from '../types';
import { buildTeamInviteUrl, setSavedSyncToken } from '../lib/teamSync';
import { uploadImageAsset, verifyGitHubToken } from '../lib/github';
import { isMemberOnTask } from '../lib/taskHelpers';

interface Props {
  data: MembersData;
  currentMember: TeamMember | null;
  tasks: TeamTask[];
  bugs: BugItem[];
  assets: ModelAsset[];
  cfg: SiteConfig;
  syncAuth: AuthState | null;
  returnTabLabel?: string;
  onSelectMember: (m: TeamMember | null, opts?: { skipRedirect?: boolean }) => void;
  onSaveMembers: (next: MembersData, msg: string) => Promise<void>;
  onSyncAuthChange: (next: AuthState | null) => void;
  onExportAllSnapshot: () => void;
  onImportAllSnapshot: (file: File) => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const ROLE_OPTIONS = [
  '建模师',
  '大地图与地形优化',
  '剧本与历史文案',
  '动作移植',
  '兵种与数值策划',
  '机制与脚本程序',
  '兵牌与立绘美术',
  '测试 / QA',
  '整合管理员 / 主策划',
];

const AVATAR_COLORS = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-indigo-600',
  'bg-rose-600',
  'bg-teal-600',
  'bg-violet-600',
];

function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export const MemberAvatar: React.FC<{
  member?: Pick<TeamMember, 'nickname' | 'avatarUrl'> | null;
  nameFallback?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}> = ({ member, nameFallback, size = 'md' }) => {
  const label = member?.nickname || nameFallback || '?';
  const dim =
    size === 'xs'
      ? 'h-5 w-5 text-[10px]'
      : size === 'sm'
      ? 'h-7 w-7 text-xs'
      : size === 'lg'
      ? 'h-12 w-12 text-base'
      : 'h-10 w-10 text-sm';

  if (member?.avatarUrl) {
    return (
      <img
        src={member.avatarUrl}
        alt={label}
        className={`${dim} shrink-0 rounded-full border border-slate-200 bg-white object-cover shadow-2xs`}
      />
    );
  }
  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center rounded-full font-bold text-white ${colorFor(
        label
      )}`}
    >
      {label.slice(0, 1).toUpperCase()}
    </div>
  );
};

async function cropSquareAvatarDataUrl(file: File, size = 200): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持头像裁剪');
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = Math.floor((bitmap.width - side) / 2);
  const sy = Math.floor((bitmap.height - side) / 2);
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close();
  const webp = canvas.toDataURL('image/webp', 0.82);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/jpeg', 0.82);
}

export const MembersPanel: React.FC<Props> = ({
  data,
  currentMember,
  tasks,
  bugs,
  assets,
  cfg,
  syncAuth,
  returnTabLabel,
  onSelectMember,
  onSaveMembers,
  onSyncAuthChange,
  onExportAllSnapshot,
  onImportAllSnapshot,
  onToast,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [nickname, setNickname] = useState('');
  const [role, setRole] = useState(ROLE_OPTIONS[0]);
  const [pin, setPin] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [contact, setContact] = useState('');
  const [regAvatarUrl, setRegAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Login form
  const [loginName, setLoginName] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const loginPinRef = useRef<HTMLInputElement | null>(null);

  // Admin cloud sync setup
  const [showSyncSetup, setShowSyncSetup] = useState(false);
  const [syncTokenInput, setSyncTokenInput] = useState('');
  const [verifyingSync, setVerifyingSync] = useState(false);

  const processAvatarUpload = async (file: File, actorName: string): Promise<string> => {
    setUploadingAvatar(true);
    try {
      const dataUrl = await cropSquareAvatarDataUrl(file, 200);
      if (syncAuth) {
        try {
          const blob = await (await fetch(dataUrl)).blob();
          const avatarFile = new File([blob], `avatar_${actorName || 'member'}.webp`, {
            type: blob.type || 'image/webp',
          });
          const res = await uploadImageAsset(
            'avatars',
            avatarFile,
            `${actorName || '成员'}头像`,
            cfg,
            syncAuth,
            actorName || '成员'
          );
          return res.image.rawUrl || res.image.url;
        } catch {
          return dataUrl;
        }
      }
      return dataUrl;
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRegisterAvatarFile = async (file: File) => {
    try {
      const url = await processAvatarUpload(file, nickname.trim() || 'new_member');
      setRegAvatarUrl(url);
      onToast('头像已上传预览，完成注册即可生效');
    } catch (err: any) {
      onToast(err?.message || '头像处理失败', 'err');
    }
  };

  const handleChangeMyAvatar = async (member: TeamMember, file: File) => {
    try {
      const url = await processAvatarUpload(file, member.nickname);
      const updated: TeamMember = { ...member, avatarUrl: url };
      const nextData: MembersData = {
        ...data,
        members: data.members.map((m) => (m.id === member.id ? updated : m)),
      };
      if (currentMember?.id === member.id) {
        onSelectMember(updated, { skipRedirect: true });
      }
      await onSaveMembers(nextData, `members: update avatar for ${member.nickname}`);
      onToast(`${member.nickname} 的头像已更新！`);
    } catch (err: any) {
      onToast(err?.message || '更换头像失败', 'err');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = nickname.trim();
    if (!clean) {
      onToast('请填写你的昵称或群名片', 'err');
      return;
    }
    if (pin.trim().length < 4) {
      onToast('请设置至少 4 位个人登录口令（例如 1234）', 'err');
      return;
    }
    const exists = data.members.find((m) => m.nickname.toLowerCase() === clean.toLowerCase());
    if (exists) {
      onToast('该昵称已注册，请直接切换到「成员登录」', 'err');
      setMode('login');
      setLoginName(exists.nickname);
      return;
    }
    const nextMember: TeamMember = {
      id: `mem_${Date.now().toString(36)}`,
      nickname: clean,
      role,
      pinHash: pin.trim(),
      specialty: specialty.trim() || role,
      contact: contact.trim(),
      avatarUrl: regAvatarUrl || undefined,
      isAdmin: false,
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    const nextData: MembersData = {
      ...data,
      members: [...data.members, nextMember],
    };
    await onSaveMembers(nextData, `members: register ${nextMember.nickname} (${nextMember.role})`);
    onSelectMember(nextMember);
    setNickname('');
    setPin('');
    setSpecialty('');
    setContact('');
    setRegAvatarUrl('');
    onToast(`欢迎加入团队，${nextMember.nickname}！你现在可以领取任务、记录 Bug 和管理建模资产了。`);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = loginName.trim();
    const found = data.members.find((m) => m.nickname.toLowerCase() === clean.toLowerCase());
    if (!found) {
      onToast('未找到该成员，请先注册', 'err');
      return;
    }
    if (found.pinHash && loginPin.trim() !== found.pinHash) {
      onToast('登录口令不正确，请重试', 'err');
      return;
    }
    onSelectMember(found);
    setLoginPin('');
    onToast(`欢迎回来，${found.nickname}！`);
  };

  const handleRemoveMember = async (id: string) => {
    const target = data.members.find((m) => m.id === id);
    if (!target || target.isAdmin) return;
    if (!window.confirm(`确定移除成员「${target.nickname}」吗？`)) return;
    const next = { ...data, members: data.members.filter((m) => m.id !== id) };
    if (currentMember?.id === id) onSelectMember(null);
    await onSaveMembers(next, `members: remove ${target.nickname}`);
  };

  const handleBindSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncTokenInput.trim()) return;
    setVerifyingSync(true);
    try {
      const verified = await verifyGitHubToken(syncTokenInput.trim(), cfg, 'direct');
      setSavedSyncToken(verified.token);
      onSyncAuthChange(verified);
      setSyncTokenInput('');
      onToast('全队云端同步通道已打通！现在所有操作都会实时写入组织仓库。');
    } catch (err: any) {
      onToast(err?.message || '绑定失败', 'err');
    } finally {
      setVerifyingSync(false);
    }
  };

  const handleCopyInvite = () => {
    if (!syncAuth?.token) return;
    const url = buildTeamInviteUrl(syncAuth.token);
    navigator.clipboard.writeText(url);
    onToast('已复制「建模师免配置同步链接」，直接发到微信/QQ 群即可，队友点开不用注册 GitHub！');
  };

  return (
    <div className="space-y-6">
      {returnTabLabel && !currentMember && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-xs font-medium text-blue-900">
          完成下方注册或登录后，将自动带你返回「<strong>{returnTabLabel}</strong>」继续操作！
        </div>
      )}
      {/* Top welcome + zero-GitHub explanation (clean elevated white header) */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">团队成员注册与协作大厅</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              <strong>不会用 GitHub 也能直接协作！</strong>只需用你的昵称注册、上传个性化头像并登录，即可在「团队分工」按地图/剧本/建模/动作板块领取任务，或在资产库上传模型。
            </p>
          </div>
          {currentMember ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 shadow-xs">
              <label className="group relative cursor-pointer" title="点击更换我的头像">
                <MemberAvatar member={currentMember} size="md" />
                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-blue-600 text-white shadow-xs group-hover:bg-blue-700">
                  <Camera className="h-2.5 w-2.5" />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleChangeMyAvatar(currentMember, f);
                    e.target.value = '';
                  }}
                />
              </label>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  {currentMember.nickname}
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    已登录
                  </span>
                </div>
                <div className="text-xs text-slate-500">{currentMember.role}</div>
              </div>
              <button
                onClick={() => {
                  onSelectMember(null);
                  onToast('已退出登录');
                }}
                className="ml-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                切换账号
              </button>
            </div>
          ) : (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
              当前未登录 · 请在下方 10 秒完成注册或登录
            </span>
          )}
        </div>
      </div>

      {/* Register / Login Form + Cloud Sync Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3">
          <div className="mb-5 inline-flex rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setMode('register')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              新成员注册（无需 GitHub）
            </button>
            <button
              onClick={() => setMode('login')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              已有成员登录
            </button>
          </div>

          {mode === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-4">
              {/* Avatar upload row */}
              <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <MemberAvatar
                  member={{ nickname: nickname.trim() || '新', avatarUrl: regAvatarUrl || undefined }}
                  size="lg"
                />
                <div className="flex-1">
                  <div className="text-xs font-semibold text-slate-800">上传你的专属头像（选填）</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    支持 PNG / JPG / WebP，自动居中裁剪为正方形头像，显示在分工任务、Bug 与成员页中。
                  </div>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 shadow-2xs hover:bg-blue-50">
                  <Camera className="h-3.5 w-3.5" />
                  {uploadingAvatar ? '处理中...' : regAvatarUrl ? '重新选择' : '选择头像'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleRegisterAvatarFile(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    你的昵称 / 群名片 *
                  </label>
                  <input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="例如：阿明、老张..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">主要分工角色 *</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    个人登录口令（4位以上数字或字母）*
                  </label>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="例如：1234（方便下次换电脑登录）"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    群联系方式（选填）
                  </label>
                  <input
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="例如：QQ / 微信群名片"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  擅长方向 / 可帮忙的内容（选填）
                </label>
                <input
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="例如：Blender 甲胄绑骨 / 地图地形 / 剧本文案 / 有 AI Agent 可跑批量任务"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <UserPlus className="h-4 w-4" />
                立即注册并登录
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">选择或输入成员昵称</label>
                  <input
                    list="twm-member-list"
                    value={loginName}
                    onChange={(e) => setLoginName(e.target.value)}
                    placeholder="输入已注册昵称"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <datalist id="twm-member-list">
                    {data.members.map((m) => (
                      <option key={m.id} value={m.nickname} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">个人口令</label>
                  <input
                    ref={loginPinRef}
                    type="password"
                    value={loginPin}
                    onChange={(e) => setLoginPin(e.target.value)}
                    placeholder="输入注册时设置的口令"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                提示：新成员请直接切到「新成员注册」，10 秒登记昵称、头像和分工角色即可开始协作。
              </p>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <LogIn className="h-4 w-4" />
                登录进入协作
              </button>
            </form>
          )}
        </div>

        {/* Cloud Sync Status & Zero-GitHub Invite Link Generator */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                {syncAuth ? (
                  <Cloud className="h-4 w-4 text-emerald-600" />
                ) : (
                  <CloudOff className="h-4 w-4 text-amber-500" />
                )}
                全队实时同步状态
              </h3>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  syncAuth
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {syncAuth ? '云端实时共享已开启' : '本地保存模式'}
              </span>
            </div>

            {syncAuth ? (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-slate-700">
                <p>
                  已直连组织仓库 <code className="font-mono text-emerald-800">{cfg.owner}/{cfg.repo}</code>。
                  你的每次修改都会自动同步给所有队友！
                </p>
                <button
                  onClick={handleCopyInvite}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  复制「建模师免配置邀请链接」发到群里
                </button>
                <button
                  onClick={() => {
                    setSavedSyncToken('');
                    onSyncAuthChange(null);
                    onToast('已断开云端同步通道');
                  }}
                  className="text-[11px] text-slate-500 underline hover:text-slate-700"
                >
                  断开当前同步通道
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
                <p>
                  <strong>建模师注意：</strong>请向主策划索要群里的「免配置邀请链接」点开即可全队同步；若直接打开网址，你的改动会先安全保存在当前浏览器，也可导出快照发群里合并。
                </p>
                <button
                  onClick={() => setShowSyncSetup((v) => !v)}
                  className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {showSyncSetup ? '收起管理员配置' : '主策划配置全队免 GitHub 同步通道'}
                </button>
              </div>
            )}

            {showSyncSetup && !syncAuth && (
              <form onSubmit={handleBindSync} className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
                <div className="text-[11px] text-slate-600">
                  管理员只需填一次仅限 <code className="font-mono">{cfg.owner}/{cfg.repo}</code> 读写的 Fine-grained Token，绑定后即可一键生成邀请链接发给不会用 GitHub 的建模师（绝不写入仓库源码）：
                </div>
                <input
                  type="password"
                  value={syncTokenInput}
                  onChange={(e) => setSyncTokenInput(e.target.value)}
                  placeholder="github_pat_..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  disabled={verifyingSync}
                  className="w-full rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {verifyingSync ? '正在连通...' : '验证并开启全队云端同步'}
                </button>
              </form>
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            <button
              onClick={onExportAllSnapshot}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              导出协作快照 JSON
            </button>
            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              导入快照合并
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportAllSnapshot(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Member Directory Cards */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="h-4 w-4 text-blue-600" />
            已加入团队成员（{data.members.length} 人）
          </h3>
          <span className="text-xs text-slate-500">已登录成员可点击自己头像随时更换图片</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.members.map((m) => {
            const myTasks = tasks.filter((t) => isMemberOnTask(t, m.nickname));
            const myDoneTasks = myTasks.filter((t) => t.status === 'done').length;
            const myBugs = bugs.filter((b) => b.assignee === m.nickname);
            const myAssets = assets.filter((a) => a.uploadedBy === m.nickname);
            const isMe = currentMember?.id === m.id;
            const canEditAvatar = isMe || Boolean(currentMember?.isAdmin);
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-4 transition ${
                  isMe
                    ? 'border-blue-300 bg-blue-50/40 ring-1 ring-blue-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    {canEditAvatar ? (
                      <label className="group relative cursor-pointer" title="点击上传/更换头像">
                        <MemberAvatar member={m} size="lg" />
                        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-blue-600 text-white shadow-xs group-hover:bg-blue-700">
                          <Camera className="h-2.5 w-2.5" />
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleChangeMyAvatar(m, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    ) : (
                      <MemberAvatar member={m} size="lg" />
                    )}
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{m.nickname}</span>
                        {m.isAdmin && (
                          <span className="inline-flex items-center gap-0.5 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                            <ShieldCheck className="h-3 w-3" />
                            管理员
                          </span>
                        )}
                        {isMe && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            当前
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-blue-700">{m.role}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {!isMe && (
                      <button
                        onClick={() => {
                          setMode('login');
                          setLoginName(m.nickname);
                          window.setTimeout(() => {
                            loginPinRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            loginPinRef.current?.focus();
                          }, 60);
                        }}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                      >
                        登录此号
                      </button>
                    )}
                    {currentMember?.isAdmin && !m.isAdmin && (
                      <button
                        onClick={() => handleRemoveMember(m.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="移除成员"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {m.specialty && (
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{m.specialty}</p>
                )}
                {m.contact && (
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-400">
                    <span>联系：{m.contact}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(m.contact);
                        onToast('已复制联系方式');
                      }}
                      className="hover:text-slate-600"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                )}

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-[11px] tabular-nums">
                  <div className="rounded-lg bg-slate-50 py-1.5">
                    <div className="font-bold text-slate-900">
                      {myDoneTasks}/{myTasks.length}
                    </div>
                    <div className="text-slate-500">分工完成</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-1.5">
                    <div className="font-bold text-slate-900">{myBugs.length}</div>
                    <div className="text-slate-500">负责 Bug</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-1.5">
                    <div className="font-bold text-slate-900">{myAssets.length}</div>
                    <div className="text-slate-500">上传建模</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
