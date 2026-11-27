import React, { useMemo, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Clock,
  ExternalLink,
  FolderArchive,
  Image as ImageIcon,
  Link as LinkIcon,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AssetLocationType,
  AuthState,
  ModelAsset,
  ModelAssetsData,
  ModUnitsData,
  SiteConfig,
  TeamMember,
  TeamTask,
  UploadedImage,
  WorkStatus,
} from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';
import { normalizeTaskCategory } from '../lib/taskHelpers';
import { ProgressBarCard, StatusBadge } from './StatusBadge';
import { SectionOwnersBanner } from './SectionOwnersBanner';

interface Props {
  data: ModelAssetsData;
  allModUnits: ModUnitsData[];
  tasks: TeamTask[];
  members: TeamMember[];
  currentMember: TeamMember | null;
  cfg: SiteConfig;
  syncAuth: AuthState | null;
  onJumpToTasks: () => void;
  onSave: (next: ModelAssetsData, msg: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onRequireLogin: () => void;
}

const SCOPE_LABELS: Record<string, string> = {
  jiashen: '甲申 1644',
  shaosong: '绍宋 1127',
  yuanmo: '元末 1360',
  shaosong_yuanmo: '绍宋 / 元末共用',
  shared: '三作通用',
};

export const ModelAssetsPanel: React.FC<Props> = ({
  data,
  allModUnits,
  tasks,
  members,
  currentMember,
  cfg,
  syncAuth,
  onJumpToTasks,
  onSave,
  onToast,
  onRequireLogin,
}) => {
  const [scopeFilter, setScopeFilter] = useState<string>('all');
  const [locFilter, setLocFilter] = useState<'all' | AssetLocationType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkStatus>('all');
  const [search, setSearch] = useState('');
  const [lightbox, setLightbox] = useState<UploadedImage | null>(null);

  // Add new asset form
  const [adding, setAdding] = useState(false);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newScope, setNewScope] = useState('jiashen');
  const [newCategory, setNewCategory] = useState('新建模资产');
  const [newRealism, setNewRealism] = useState<'historical' | 'wh_usable'>('historical');
  const [newLocType, setNewLocType] = useState<AssetLocationType>('external_url');
  const [newPackLoc, setNewPackLoc] = useState('jiashen_v3_models.pack（包内部）');
  const [newExtUrl, setNewExtUrl] = useState('');
  const [newExtractCode, setNewExtractCode] = useState('');
  const [newFormat, setNewFormat] = useState('RMV2 / GLB / FBX');
  const [newStatus, setNewStatus] = useState<WorkStatus>('in_progress');
  const [newNote, setNewNote] = useState('');
  const [newScreens, setNewScreens] = useState<UploadedImage[]>([]);
  const [extImgUrl, setExtImgUrl] = useState('');

  // Track which sub-lines reference each asset
  const usageMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const mod of allModUnits) {
      for (const sl of mod.subLines) {
        if (sl.modelAssetId) {
          const list = m.get(sl.modelAssetId) || [];
          list.push(`${mod.modName} · ${sl.name}`);
          m.set(sl.modelAssetId, list);
        }
      }
    }
    return m;
  }, [allModUnits]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assets.filter((a) => {
      if (scopeFilter !== 'all') {
        if (scopeFilter === 'shaosong' && a.modScope !== 'shaosong' && a.modScope !== 'shaosong_yuanmo' && a.modScope !== 'shared')
          return false;
        if (scopeFilter === 'yuanmo' && a.modScope !== 'yuanmo' && a.modScope !== 'shaosong_yuanmo' && a.modScope !== 'shared')
          return false;
        if (scopeFilter === 'jiashen' && a.modScope !== 'jiashen' && a.modScope !== 'shared')
          return false;
      }
      if (locFilter !== 'all' && a.locationType !== locFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (q) {
        return (
          a.id.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.note.toLowerCase().includes(q) ||
          a.uploadedBy.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.assets, scopeFilter, locFilter, statusFilter, search]);

  const doneCnt = filtered.filter((a) => a.status === 'done').length;
  const ipCnt = filtered.filter((a) => a.status === 'in_progress').length;
  const externalCnt = data.assets.filter((a) => a.locationType === 'external_url').length;

  const ensureAuth = () => {
    if (!currentMember) {
      onToast('请先注册或登录团队成员账号后再管理建模资产', 'err');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const handleAddExternalImg = () => {
    const u = extImgUrl.trim();
    if (!u) return;
    setNewScreens((prev) => [
      ...prev,
      {
        id: `ext_${Date.now().toString(36)}`,
        url: u,
        rawUrl: u,
        caption: newName || '建模预览图',
        category: 'model_assets',
        uploadedBy: currentMember?.nickname || '成员',
        uploadedAt: new Date().toISOString().slice(0, 10),
      },
    ]);
    setExtImgUrl('');
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth() || !currentMember) return;
    if (!newName.trim()) {
      onToast('请填写建模资产名称', 'err');
      return;
    }
    if (newLocType === 'external_url' && !newExtUrl.trim()) {
      onToast('选择「外部网盘」时请填写网盘下载 URL', 'err');
      return;
    }
    const id = newId.trim() || `ASSET-${Date.now().toString(36).toUpperCase()}`;
    if (data.assets.some((a) => a.id.toLowerCase() === id.toLowerCase())) {
      onToast(`编号 ${id} 已存在，请换一个编号`, 'err');
      return;
    }
    const nextAsset: ModelAsset = {
      id,
      name: newName.trim(),
      modScope: newScope,
      category: newCategory.trim() || '新建模资产',
      realism: newRealism,
      armourClass: newCategory.trim(),
      weight: 'medium',
      helmet: '',
      colours: '支持阵营通道色',
      channelMaskNote: '',
      hasHuanbi: false,
      banMongolHanStyle: false,
      locationType: newLocType,
      packLocation: newLocType === 'in_pack' ? newPackLoc.trim() || '包内部' : '',
      externalUrl: newLocType === 'external_url' ? newExtUrl.trim() : '',
      extractCode: newLocType === 'external_url' ? newExtractCode.trim() : '',
      fileFormat: newFormat.trim() || 'RMV2 / GLB',
      status: newStatus,
      note: newNote.trim(),
      screenshots: newScreens,
      uploadedBy: currentMember.nickname,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    await onSave(
      { ...data, assets: [nextAsset, ...data.assets] },
      `assets: add ${nextAsset.id} ${nextAsset.name}`
    );
    setNewId('');
    setNewName('');
    setNewExtUrl('');
    setNewExtractCode('');
    setNewNote('');
    setNewScreens([]);
    setAdding(false);
    onToast(`已将「${nextAsset.name}」录入建模资产库！现在可以去对应 Mod 的兵种小线路中选择绑定它。`);
  };

  const handleDeleteAsset = async (asset: ModelAsset) => {
    if (!ensureAuth()) return;
    const usedBy = usageMap.get(asset.id) || [];
    const warn = usedBy.length
      ? `\n注意：当前有 ${usedBy.length} 条兵种小线路正在引用该资产（${usedBy.slice(0, 3).join('、')}）。`
      : '';
    if (!window.confirm(`确定删除建模资产「${asset.id} · ${asset.name}」吗？${warn}`)) return;
    await onSave(
      { ...data, assets: data.assets.filter((a) => a.id !== asset.id) },
      `assets: delete ${asset.id}`
    );
  };

  const handleUploadMoreScreen = async (assetId: string, img: UploadedImage) => {
    if (!ensureAuth()) return;
    const today = new Date().toISOString().slice(0, 10);
    await onSave(
      {
        ...data,
        assets: data.assets.map((a) =>
          a.id === assetId
            ? { ...a, screenshots: [...a.screenshots, img], updatedAt: today }
            : a
        ),
      },
      `assets: add screenshot to ${assetId}`
    );
  };

  const handleToggleStatus = async (asset: ModelAsset, nextStatus: WorkStatus) => {
    if (!ensureAuth()) return;
    const today = new Date().toISOString().slice(0, 10);
    await onSave(
      {
        ...data,
        assets: data.assets.map((a) =>
          a.id === asset.id ? { ...a, status: nextStatus, updatedAt: today } : a
        ),
      },
      `assets: set ${asset.id} status=${nextStatus}`
    );
  };

  const modelTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const c = normalizeTaskCategory(t.category);
        return c === 'model' || c === 'animation';
      }),
    [tasks]
  );

  return (
    <div className="space-y-5">
      <SectionOwnersBanner
        title="兵种建模 & 动作移植板块负责人与参与成员"
        subtitle="建模资产验收、3D 人物制作与火器动作移植均由下方同学负责（与兵种数值设计分开协作）"
        tasks={modelTasks}
        members={members}
        onJumpToTasks={onJumpToTasks}
      />

      <ProgressBarCard
        title="建模资产库盘点与入库进度"
        subtitle={`共 ${data.assets.length} 套写实可用建模（含《10个模型 4个盾牌.rar》全部 14 件实机贴图预览；包内部 ${data.assets.length - externalCnt} 套 · 外部网盘/待入包 ${externalCnt} 套）。新建模先在此登记，再到兵种小线路绑定。`}
        done={doneCnt}
        inProgress={ipCnt}
        total={filtered.length}
      />

      {/* Filter + Add Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜资产编号、名称、分类、上传人..."
              className="w-56 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部适用 Mod</option>
            <option value="jiashen">甲申 1644</option>
            <option value="shaosong">绍宋 1127</option>
            <option value="yuanmo">元末 1360</option>
          </select>

          <select
            value={locFilter}
            onChange={(e) => setLocFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部位置</option>
            <option value="in_pack">仅看包内部资产</option>
            <option value="external_url">仅看外部网盘 / 暂未入包（找大猷要）</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部状态</option>
            <option value="done">已完成</option>
            <option value="in_progress">进行中</option>
            <option value="todo">待开始</option>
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
          {adding ? '收起新增表单' : '新增建模资产（截图 + 包内/网盘）'}
        </button>
      </div>

      {/* Add Asset Form */}
      {adding && (
        <form
          onSubmit={handleCreateAsset}
          className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Box className="h-4 w-4 text-blue-600" />
            上传 / 登记新建模资产（上传人：{currentMember?.nickname}）
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">建模名称 *</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：东宫侍卫新山文重甲"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">资产编号（选填自动生成）</label>
              <input
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                placeholder="例如：JS-DG-01"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">适用 Mod</label>
              <select
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="jiashen">甲申 1644</option>
                <option value="shaosong">绍宋 1127</option>
                <option value="yuanmo">元末 1360</option>
                <option value="shaosong_yuanmo">绍宋 / 元末共用</option>
                <option value="shared">三作通用</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">风格分类</label>
              <select
                value={newRealism}
                onChange={(e) => setNewRealism(e.target.value as any)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
              >
                <option value="historical">历史写实自制 / 购置</option>
                <option value="wh_usable">战锤写实可用部件</option>
              </select>
            </div>
          </div>

          {/* Location Type Toggle */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">建模文件位置 *</div>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800">
                <input
                  type="radio"
                  checked={newLocType === 'external_url'}
                  onChange={() => setNewLocType('external_url')}
                />
                外部网盘 URL（建模师新传，暂未合入包内）
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800">
                <input
                  type="radio"
                  checked={newLocType === 'in_pack'}
                  onChange={() => setNewLocType('in_pack')}
                />
                包内部（已打包进 *_models.pack）
              </label>
            </div>

            {newLocType === 'external_url' ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <input
                  value={newExtUrl}
                  onChange={(e) => setNewExtUrl(e.target.value)}
                  placeholder="粘贴网盘下载链接（百度网盘 / 夸克 / 阿里云盘 / Google Drive）*"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 md:col-span-2"
                />
                <input
                  value={newExtractCode}
                  onChange={(e) => setNewExtractCode(e.target.value)}
                  placeholder="提取码（如无留空）"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
            ) : (
              <input
                value={newPackLoc}
                onChange={(e) => setNewPackLoc(e.target.value)}
                placeholder="例如：jiashen_v3_models.pack（包内部）"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="资产分组（如：明重甲、特殊名将、头盔配件）"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <input
              value={newFormat}
              onChange={(e) => setNewFormat(e.target.value)}
              placeholder="格式（如：RMV2 + DDS / Blender .blend / .glb）"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as WorkStatus)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="in_progress">状态：进行中 / 待验收</option>
              <option value="done">状态：已完成 / 可入包</option>
              <option value="todo">状态：待开始</option>
            </select>
          </div>

          <textarea
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            rows={2}
            placeholder="建模说明、面数/LOD情况、染色通道或审核要点..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800"
          />

          {/* Screenshots upload + optional image URL */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">建模截图（拖拽 / Ctrl+V 粘贴 / 或填图片 URL）</div>
            <ImageUploader
              category="model_assets"
              cfg={cfg}
              auth={syncAuth}
              uploaderName={currentMember?.nickname}
              placeholder="拖拽或粘贴 Blender / 游戏内建模预览图"
              onUploaded={(img) => setNewScreens((prev) => [...prev, img])}
              onError={(m) => onToast(m, 'err')}
            />
            <div className="flex gap-2">
              <input
                value={extImgUrl}
                onChange={(e) => setExtImgUrl(e.target.value)}
                placeholder="或者直接粘贴在线截图链接（https://...）"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleAddExternalImg}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                添加图片 URL
              </button>
            </div>
            {newScreens.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {newScreens.map((img) => (
                  <div key={img.id} className="relative">
                    <img
                      src={resolveImageSrc(img)}
                      alt=""
                      className="h-16 w-24 rounded-lg border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNewScreens((prev) => prev.filter((x) => x.id !== img.id))}
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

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
              保存至建模资产库
            </button>
          </div>
        </form>
      )}

      {/* Asset Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((a) => {
          const usedBy = usageMap.get(a.id) || [];
          const cover = a.screenshots?.[0];
          return (
            <div
              key={a.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-blue-300"
            >
              <div>
                {/* Screenshot Header */}
                <div className="relative h-56 w-full bg-slate-100 border-b border-slate-100">
                  {cover ? (
                    <img
                      src={resolveImageSrc(cover)}
                      alt={a.name}
                      onClick={() => setLightbox(cover)}
                      className="h-full w-full cursor-zoom-in object-contain p-1.5"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center text-slate-400">
                      <ImageIcon className="mb-1 h-7 w-7 opacity-40" />
                      <span className="text-[11px]">暂无建模截图 · 可下方补充上传</span>
                    </div>
                  )}
                  <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                    <span className="rounded-md bg-white/95 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 shadow-xs">
                      {a.id}
                    </span>
                    {a.realism === 'wh_usable' ? (
                      <span className="rounded-md bg-indigo-600/90 px-2 py-0.5 text-[10px] font-medium text-white">
                        战锤写实可用
                      </span>
                    ) : (
                      <span className="rounded-md bg-emerald-600/90 px-2 py-0.5 text-[10px] font-medium text-white">
                        历史写实
                      </span>
                    )}
                  </div>
                  <div className="absolute right-2.5 top-2.5">
                    <StatusBadge status={a.status} compact />
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">{a.name}</h4>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {SCOPE_LABELS[a.modScope] || a.modScope} · {a.category}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteAsset(a)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="删除资产"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Location Block: In-Pack vs External Netdisk URL / Pending Pack */}
                  {a.locationType === 'in_pack' ? (
                    <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700">
                      <FolderArchive className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                      <span className="truncate font-medium">{a.packLocation || '包内部'}</span>
                    </div>
                  ) : a.externalUrl ? (
                    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                      <a
                        href={a.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                      >
                        <LinkIcon className="h-3.5 w-3.5" />
                        打开网盘链接
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      {a.extractCode && (
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] border border-amber-200">
                          提取码：{a.extractCode}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900">
                      <FolderArchive className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span className="truncate">{a.packLocation || '暂未入包 · 源文件找大猷要'}</span>
                    </div>
                  )}

                  {a.note && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{a.note}</p>
                  )}

                  {/* Referenced sub-lines */}
                  {usedBy.length > 0 && (
                    <div className="rounded-lg bg-blue-50/70 px-2.5 py-1.5 text-[11px] text-blue-800 border border-blue-100">
                      已绑定至 {usedBy.length} 条小线路：{usedBy.slice(0, 2).join('、')}
                      {usedBy.length > 2 ? ` 等` : ''}
                    </div>
                  )}
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                <ImageUploader
                  compact
                  category="model_assets"
                  cfg={cfg}
                  auth={syncAuth}
                  uploaderName={currentMember?.nickname}
                  disabled={!currentMember}
                  placeholder={a.screenshots.length ? `补图 (${a.screenshots.length})` : '传截图'}
                  onUploaded={(img) => handleUploadMoreScreen(a.id, img)}
                  onError={(m) => onToast(m, 'err')}
                />

                <div className="flex items-center gap-1.5">
                  {a.status !== 'done' ? (
                    <button
                      onClick={() => handleToggleStatus(a, 'done')}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      标已完成
                    </button>
                  ) : (
                    <button
                      onClick={() => handleToggleStatus(a, 'in_progress')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-white px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50"
                    >
                      <Clock className="h-3 w-3" />
                      标进行中
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <div className="max-w-4xl rounded-2xl bg-white p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <img src={resolveImageSrc(lightbox)} alt={lightbox.caption} className="max-h-[80vh] rounded-xl object-contain" />
            <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
              <span>{lightbox.caption}</span>
              <button onClick={() => setLightbox(null)} className="rounded-lg bg-slate-100 px-3 py-1 font-medium">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
