import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FolderArchive,
  Image as ImageIcon,
  Link as LinkIcon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Swords,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import type {
  AssetLocationType,
  AuthState,
  ModelAsset,
  ModelAssetsData,
  ModelAssetType,
  ModUnitsData,
  SiteConfig,
  TeamMember,
  TeamTask,
  UploadedImage,
  WorkStatus,
} from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';
import { inferAssetType, normalizeTaskCategory } from '../lib/taskHelpers';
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
  onJumpToSubLine?: (modId: 'jiashen' | 'shaosong' | 'yuanmo', subLineId: string) => void;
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

const ASSET_TYPE_META: Record<
  ModelAssetType,
  { label: string; short: string; desc: string; idHint: string; nameHint: string; catHint: string }
> = {
  troop: {
    label: '兵模（甲胄 / 身模）',
    short: '兵模',
    desc: '各时代写实甲胄与兵种身模，可直接绑定到兵种小线路',
    idHint: 'JS-DG-01',
    nameHint: '例如：东宫侍卫新山文重甲',
    catHint: '如：明重甲、清棉甲、宋步人甲',
  },
  weapon: {
    label: '武器模（盾牌 / 火炮 / 火器）',
    short: '武器模',
    desc: '华夏实体盾牌、明清火炮、鸟铳火枪与弓弩冷兵器 3D 模型',
    idHint: 'WP-01',
    nameHint: '例如：明末三眼铳 3D 武器模',
    catHint: '如：火器枪械、明清火炮、华夏盾牌、弓弩',
  },
  hero_head: {
    label: '特殊名将头模',
    short: '名将头模',
    desc: '甲申 / 绍宋 / 元末 pack 内已有 3D 专属名将头模，便于逐个核查头身拼接与验收修复',
    idHint: 'HEAD-01',
    nameHint: '例如：史可法 3D 专属头模',
    catHint: '如：特殊名将 3D 头模（待修复拼接）',
  },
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
  onJumpToSubLine,
  onSave,
  onToast,
  onRequireLogin,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | ModelAssetType>('troop');
  const [scopeFilter, setScopeFilter] = useState<string>('all');
  const [locFilter, setLocFilter] = useState<'all' | AssetLocationType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkStatus>('all');
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(48);

  // Multi-screenshot Lightbox
  const [lightbox, setLightbox] = useState<{ title: string; images: UploadedImage[]; index: number } | null>(
    null
  );

  // Create or Edit Asset form
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newAssetType, setNewAssetType] = useState<ModelAssetType>('troop');
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newScope, setNewScope] = useState('jiashen');
  const [newCategory, setNewCategory] = useState('');
  const [newRealism, setNewRealism] = useState<'historical' | 'wh_usable'>('historical');
  const [newLocType, setNewLocType] = useState<AssetLocationType>('external_url');
  const [newPackLoc, setNewPackLoc] = useState('jiashen_v3_models.pack（包内部）');
  const [newExtUrl, setNewExtUrl] = useState('');
  const [newExtractCode, setNewExtractCode] = useState('');
  const [newFormat, setNewFormat] = useState('RMV2 + DDS');
  const [newStatus, setNewStatus] = useState<WorkStatus>('in_progress');
  const [newNote, setNewNote] = useState('');
  const [newScreens, setNewScreens] = useState<UploadedImage[]>([]);
  const [extImgUrl, setExtImgUrl] = useState('');

  useEffect(() => {
    setVisibleLimit(48);
  }, [typeFilter, scopeFilter, locFilter, statusFilter, search]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowLeft') {
        setLightbox((cur) =>
          cur ? { ...cur, index: (cur.index - 1 + cur.images.length) % cur.images.length } : null
        );
      }
      if (e.key === 'ArrowRight') {
        setLightbox((cur) => (cur ? { ...cur, index: (cur.index + 1) % cur.images.length } : null));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox]);

  const usageMap = useMemo(() => {
    const m = new Map<string, { modId: 'jiashen' | 'shaosong' | 'yuanmo'; subLineId: string; label: string }[]>();
    for (const mod of allModUnits) {
      for (const sl of mod.subLines) {
        if (sl.modelAssetId) {
          const list = m.get(sl.modelAssetId) || [];
          list.push({ modId: mod.modId, subLineId: sl.id, label: `${mod.modName} · ${sl.name}` });
          m.set(sl.modelAssetId, list);
        }
      }
    }
    return m;
  }, [allModUnits]);

  const countsByType = useMemo(() => {
    const c = { all: data.assets.length, troop: 0, weapon: 0, hero_head: 0 };
    for (const a of data.assets) {
      c[inferAssetType(a)] += 1;
    }
    return c;
  }, [data.assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.assets.filter((a) => {
      const aType = inferAssetType(a);
      if (typeFilter !== 'all' && aType !== typeFilter) return false;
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
          (a.id || '').toLowerCase().includes(q) ||
          (a.name || '').toLowerCase().includes(q) ||
          (a.category || '').toLowerCase().includes(q) ||
          (a.note || '').toLowerCase().includes(q) ||
          (a.packLocation || '').toLowerCase().includes(q) ||
          (a.uploadedBy || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data.assets, typeFilter, scopeFilter, locFilter, statusFilter, search]);

  const doneCnt = filtered.filter((a) => a.status === 'done').length;
  const ipCnt = filtered.filter((a) => a.status === 'in_progress').length;
  const hasActiveFilters =
    scopeFilter !== 'all' || locFilter !== 'all' || statusFilter !== 'all' || search.trim() !== '';

  const ensureAuth = () => {
    if (!currentMember) {
      onToast('请先注册或登录团队成员账号后再管理建模资产', 'err');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const openCreateForm = () => {
    if (!ensureAuth()) return;
    setEditingId(null);
    setNewAssetType(typeFilter === 'all' ? 'troop' : typeFilter);
    setNewId('');
    setNewName('');
    setNewScope(scopeFilter === 'all' ? 'jiashen' : scopeFilter);
    setNewCategory('');
    setNewRealism('historical');
    setNewLocType('external_url');
    setNewPackLoc('jiashen_v3_models.pack（包内部）');
    setNewExtUrl('');
    setNewExtractCode('');
    setNewFormat('RMV2 + DDS');
    setNewStatus('in_progress');
    setNewNote('');
    setNewScreens([]);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditForm = (asset: ModelAsset) => {
    if (!ensureAuth()) return;
    setEditingId(asset.id);
    setNewAssetType(inferAssetType(asset));
    setNewId(asset.id);
    setNewName(asset.name);
    setNewScope(asset.modScope);
    setNewCategory(asset.category);
    setNewRealism(asset.realism === 'wh_usable' ? 'wh_usable' : 'historical');
    setNewLocType(asset.locationType);
    setNewPackLoc(asset.packLocation || '');
    setNewExtUrl(asset.externalUrl || '');
    setNewExtractCode(asset.extractCode || '');
    setNewFormat(asset.fileFormat || 'RMV2 + DDS');
    setNewStatus(asset.status);
    setNewNote(asset.note || '');
    setNewScreens(asset.screenshots || []);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuth() || !currentMember) return;
    if (!newName.trim()) {
      onToast('请填写建模资产名称', 'err');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const meta = ASSET_TYPE_META[newAssetType];

    if (editingId) {
      const nextAssets = data.assets.map((a) =>
        a.id === editingId
          ? {
              ...a,
              name: newName.trim(),
              assetType: newAssetType,
              modScope: newScope,
              category: newCategory.trim() || meta.short,
              realism: newRealism,
              locationType: newLocType,
              packLocation: newLocType === 'in_pack' ? newPackLoc.trim() || '包内部' : newPackLoc.trim(),
              externalUrl: newLocType === 'external_url' ? newExtUrl.trim() : '',
              extractCode: newLocType === 'external_url' ? newExtractCode.trim() : '',
              fileFormat: newFormat.trim() || 'RMV2 + DDS',
              status: newStatus,
              note: newNote.trim(),
              screenshots: newScreens,
              updatedAt: today,
            }
          : a
      );
      await onSave({ ...data, assets: nextAssets }, `assets: edit ${editingId} ${newName.trim()}`);
      setFormOpen(false);
      setEditingId(null);
      onToast(`已更新资产「${newName.trim()}」`);
      return;
    }

    const prefix = newAssetType === 'weapon' ? 'WP' : newAssetType === 'hero_head' ? 'HEAD' : 'ASSET';
    const id = newId.trim() || `${prefix}-${Date.now().toString(36).toUpperCase()}`;
    if (data.assets.some((a) => a.id.toLowerCase() === id.toLowerCase())) {
      onToast(`编号 ${id} 已存在，请换一个编号`, 'err');
      return;
    }
    const nextAsset: ModelAsset = {
      id,
      name: newName.trim(),
      assetType: newAssetType,
      modScope: newScope,
      category: newCategory.trim() || meta.short,
      realism: newRealism,
      armourClass: newCategory.trim() || meta.short,
      weight: 'medium',
      helmet: '',
      colours: '支持阵营通道色',
      channelMaskNote: '',
      hasHuanbi: false,
      banMongolHanStyle: false,
      locationType: newLocType,
      packLocation:
        newLocType === 'in_pack'
          ? newPackLoc.trim() || '包内部'
          : newExtUrl.trim()
          ? ''
          : newPackLoc.trim() || '暂未入包 · 联系上传人获取',
      externalUrl: newLocType === 'external_url' ? newExtUrl.trim() : '',
      extractCode: newLocType === 'external_url' ? newExtractCode.trim() : '',
      fileFormat: newFormat.trim() || 'RMV2 + DDS',
      status: newStatus,
      note: newNote.trim(),
      screenshots: newScreens,
      uploadedBy: currentMember.nickname,
      updatedAt: today,
    };
    await onSave(
      { ...data, assets: [nextAsset, ...data.assets] },
      `assets: add ${nextAsset.id} ${nextAsset.name}`
    );
    setFormOpen(false);
    setTypeFilter(newAssetType);
    onToast(`已将「${nextAsset.name}」录入${meta.short}分区！`);
  };

  const handleDeleteAsset = async (asset: ModelAsset) => {
    if (!ensureAuth()) return;
    const usedBy = usageMap.get(asset.id) || [];
    const warn = usedBy.length
      ? `\n注意：当前有 ${usedBy.length} 条兵种小线路正在引用该资产（${usedBy
          .slice(0, 3)
          .map((u) => u.label)
          .join('、')}）。`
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
          a.id === assetId ? { ...a, screenshots: [...a.screenshots, img], updatedAt: today } : a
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

  const visibleItems = filtered.slice(0, visibleLimit);

  return (
    <div className="space-y-4">
      <SectionOwnersBanner
        title="兵种建模 & 动作移植板块负责人"
        subtitle="建模资产验收、3D 名将头身拼接修复与火器动作移植均由下方同学负责（与兵种数值设计分开）"
        tasks={modelTasks}
        members={members}
        onJumpToTasks={onJumpToTasks}
      />

      {/* 3-Way Asset Category Segmented Tabs: 兵模 / 武器模 / 特殊名将头模 */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          {
            id: 'troop' as const,
            label: '兵模 · 甲胄身模',
            sub: '含10新甲+写实历史甲',
            icon: <Shield className="h-4 w-4" />,
            count: countsByType.troop,
            accent: 'text-blue-600 bg-blue-50',
          },
          {
            id: 'weapon' as const,
            label: '武器模 · 盾炮火器',
            sub: '4盾牌+8火炮+火枪弓弩',
            icon: <Swords className="h-4 w-4" />,
            count: countsByType.weapon,
            accent: 'text-orange-600 bg-orange-50',
          },
          {
            id: 'hero_head' as const,
            label: '特殊名将头模',
            sub: '三作 pack 已有·待核拼接',
            icon: <UserCircle2 className="h-4 w-4" />,
            count: countsByType.hero_head,
            accent: 'text-violet-600 bg-violet-50',
          },
          {
            id: 'all' as const,
            label: '全部建模资产',
            sub: '全库统一检索',
            icon: <Box className="h-4 w-4" />,
            count: countsByType.all,
            accent: 'text-slate-700 bg-slate-100',
          },
        ].map((tabItem) => {
          const active = typeFilter === tabItem.id;
          return (
            <button
              key={tabItem.id}
              onClick={() => setTypeFilter(tabItem.id)}
              className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                  : 'border-slate-200/80 bg-white text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  active ? 'bg-white/15 text-white' : tabItem.accent
                }`}
              >
                {tabItem.icon}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-[13px] font-bold">{tabItem.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tabItem.count}
                  </span>
                </div>
                <div className={`mt-0.5 truncate text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {tabItem.sub}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/90 via-orange-50/60 to-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
            <Shield className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold text-slate-900">
              华夏全量铠甲图鉴（含新获取 6 个唐宋元明清装备 Pack）
            </div>
            <div className="text-[12px] text-slate-600">
              整合 98 套新增原生 Pack 整套甲胄 + 532 件散件 + 287 套既有库/战锤3授权/购买正版/10模型包全实模高清（640×860）正反双面图鉴，支持按朝代/来源/Pack 筛选与一键复制路径。
            </div>
          </div>
        </div>
        <a
          href="./armours/"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-2xs transition hover:bg-amber-700"
        >
          打开全量铠甲图鉴
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <ProgressBarCard
        compact
        title={
          typeFilter === 'all'
            ? '全库建模资产盘点与验收进度'
            : `${ASSET_TYPE_META[typeFilter].label} · 盘点与验收进度`
        }
        subtitle={
          typeFilter === 'hero_head'
            ? '三作特殊名将 3D 头模在 pack 内均已具备，当前标记「进行中」表示需逐个检查头身拼接、脖颈接缝与冠盔穿模，验收通过后可点「标已完成」。'
            : typeFilter === 'all'
            ? `已按兵模（${countsByType.troop}）、武器模（${countsByType.weapon}）、特殊名将头模（${countsByType.hero_head}）分库管理，支持自由新增、编辑、补图与删改。`
            : ASSET_TYPE_META[typeFilter].desc
        }
        done={doneCnt}
        inProgress={ipCnt}
        total={filtered.length}
      />

      {/* Unified Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                typeFilter === 'hero_head'
                  ? '搜名将姓名（如 岳飞、多尔衮、朱元璋）...'
                  : '搜资产编号、名称、分类、上传人...'
              }
              className="h-9 w-60 rounded-lg border border-slate-200/90 bg-white pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 transition focus:border-blue-500 focus:ring-3 focus:ring-blue-500/12 focus:outline-none"
            />
          </div>

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">全部适用 Mod</option>
            <option value="jiashen">甲申 1644</option>
            <option value="shaosong">绍宋 1127</option>
            <option value="yuanmo">元末 1360</option>
          </select>

          <select
            value={locFilter}
            onChange={(e) => setLocFilter(e.target.value as any)}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">全部位置</option>
            <option value="in_pack">仅看包内部资产</option>
            <option value="external_url">仅看外部网盘 / 暂未入包</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="h-9 rounded-lg border border-slate-200/90 bg-white px-3 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">全部状态</option>
            <option value="done">已完成 / 已验收</option>
            <option value="in_progress">进行中 / 待拼接验收</option>
            <option value="todo">待开始</option>
          </select>

          {hasActiveFilters && (
            <button
              onClick={() => {
                setScopeFilter('all');
                setLocFilter('all');
                setStatusFilter('all');
                setSearch('');
              }}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-3 w-3" />
              重置筛选
            </button>
          )}
        </div>

        <button
          onClick={() => {
            if (formOpen) {
              setFormOpen(false);
              setEditingId(null);
            } else {
              openCreateForm();
            }
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700"
        >
          {formOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {formOpen ? '收起表单' : '新增建模资产'}
        </button>
      </div>

      {/* Create / Edit Asset Form */}
      {formOpen && (
        <form
          onSubmit={handleSaveAsset}
          className="animate-fade-up space-y-4 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Box className="h-4 w-4 text-blue-600" />
              {editingId
                ? `编辑建模资产 · ${editingId}`
                : `上传 / 登记新建模资产（上传人：${currentMember?.nickname}）`}
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3-way Asset Type selector */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(['troop', 'weapon', 'hero_head'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setNewAssetType(tp)}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                  newAssetType === tp
                    ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-900">{ASSET_TYPE_META[tp].label}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">{ASSET_TYPE_META[tp].catHint}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">建模名称 *</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={ASSET_TYPE_META[newAssetType].nameHint}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                资产编号{editingId ? '（不可改）' : '（选填自动生成）'}
              </label>
              <input
                value={newId}
                disabled={Boolean(editingId)}
                onChange={(e) => setNewId(e.target.value)}
                placeholder={`例如：${ASSET_TYPE_META[newAssetType].idHint}`}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">适用 Mod</label>
              <select
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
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
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
              >
                <option value="historical">历史写实自制 / 购置</option>
                <option value="wh_usable">战锤写实可用部件</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-800">建模文件位置 *</div>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800">
                <input
                  type="radio"
                  checked={newLocType === 'external_url'}
                  onChange={() => setNewLocType('external_url')}
                />
                外部网盘 / 暂未入包（建模师新传或找大猷要）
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
                  placeholder="网盘下载 URL（如暂无链接可留空，下方填备注）"
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 md:col-span-2"
                />
                <input
                  value={newExtractCode}
                  onChange={(e) => setNewExtractCode(e.target.value)}
                  placeholder="提取码（如无留空）"
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
                />
              </div>
            ) : (
              <input
                value={newPackLoc}
                onChange={(e) => setNewPackLoc(e.target.value)}
                placeholder="例如：jiashen_v3_models.pack（包内部）"
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder={`细分标签（${ASSET_TYPE_META[newAssetType].catHint}）`}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
            />
            <input
              value={newFormat}
              onChange={(e) => setNewFormat(e.target.value)}
              placeholder="格式（如：RMV2 + DDS / Blender .blend）"
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900"
            />
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as WorkStatus)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800"
            >
              <option value="in_progress">状态：进行中 / 待拼接验收</option>
              <option value="done">状态：已完成 / 验收通过</option>
              <option value="todo">状态：待开始</option>
            </select>
          </div>

          <textarea
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            rows={2}
            placeholder="建模说明、拼接问题记录、染色通道或审核要点..."
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs text-slate-800"
          />

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              建模截图（支持拖拽 / Ctrl+V 粘贴 / 多图上传）
            </div>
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
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddExternalImg();
                  }
                }}
                placeholder="或者直接粘贴在线截图链接后按回车（https://...）"
                className="h-9 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleAddExternalImg}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
                      className="h-16 w-20 rounded-lg border border-slate-200 bg-slate-50 object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setNewScreens((prev) => prev.filter((x) => x.id !== img.id))}
                      className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 p-0.5 text-white shadow-xs"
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
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs text-slate-600 hover:bg-slate-50"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {editingId ? '保存修改' : '保存至建模资产库'}
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white py-14 text-center">
          <Box className="mb-2.5 h-8 w-8 text-slate-300" />
          <div className="text-sm font-semibold text-slate-700">当前筛选条件下没有匹配的建模资产</div>
          <p className="mt-1 text-xs text-slate-500">你可以清空筛选条件，或直接新增一套建模资产</p>
          <div className="mt-3 flex gap-2">
            {hasActiveFilters && (
              <button
                onClick={() => {
                  setScopeFilter('all');
                  setLocFilter('all');
                  setStatusFilter('all');
                  setSearch('');
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                重置全部筛选
              </button>
            )}
            <button
              onClick={openCreateForm}
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              新增建模资产
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Studio Gallery Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleItems.map((a) => {
              const usedBy = usageMap.get(a.id) || [];
              const cover = a.screenshots?.[0];
              const aType = inferAssetType(a);
              return (
                <div
                  key={a.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div>
                    {/* Studio Preview Surface (clean, decluttered corners) */}
                    <div className="studio-grid-bg relative aspect-[4/3] w-full overflow-hidden border-b border-slate-100">
                      {cover ? (
                        <img
                          loading="lazy"
                          src={resolveImageSrc(cover)}
                          alt={a.name}
                          onClick={() =>
                            setLightbox({
                              title: `${a.id} · ${a.name}`,
                              images: a.screenshots,
                              index: 0,
                            })
                          }
                          className="h-full w-full cursor-zoom-in object-contain p-2 transition-transform duration-300 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center text-slate-400">
                          <ImageIcon className="mb-1 h-7 w-7 opacity-40" />
                          <span className="text-[11px]">暂无截图 · 可下方补图</span>
                        </div>
                      )}

                      <div className="absolute right-2.5 top-2.5 rounded-full bg-white/90 shadow-2xs backdrop-blur-xs">
                        <StatusBadge status={a.status} compact dot />
                      </div>

                      {a.screenshots.length > 1 && (
                        <button
                          onClick={() =>
                            setLightbox({
                              title: `${a.id} · ${a.name}`,
                              images: a.screenshots,
                              index: 0,
                            })
                          }
                          className="absolute bottom-2 right-2 rounded-md bg-slate-900/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-xs hover:bg-slate-900"
                        >
                          1 / {a.screenshots.length} 张
                        </button>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="space-y-2 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                              {a.id}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                aType === 'hero_head'
                                  ? 'bg-violet-50 text-violet-700'
                                  : aType === 'weapon'
                                  ? 'bg-orange-50 text-orange-700'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {ASSET_TYPE_META[aType].short}
                            </span>
                          </div>
                          <h4 className="mt-1.5 line-clamp-1 text-[13.5px] font-bold text-slate-900" title={a.name}>
                            {a.name}
                          </h4>
                          <div className="mt-0.5 truncate text-[11px] text-slate-500">
                            {SCOPE_LABELS[a.modScope] || a.modScope} · {a.category}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5 opacity-80 transition group-hover:opacity-100">
                          <button
                            onClick={() => openEditForm(a)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                            title="编辑资产信息"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteAsset(a)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="删除资产"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Location Block */}
                      {a.locationType === 'in_pack' ? (
                        <div
                          className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1.5 text-[11px] text-slate-600"
                          title={a.packLocation}
                        >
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
                            <span className="rounded border border-amber-200 bg-white px-1.5 py-0.5 font-mono text-[10px]">
                              码：{a.extractCode}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div
                          className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900"
                          title={a.packLocation}
                        >
                          <FolderArchive className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span className="truncate">{a.packLocation || '暂未入包 · 找大猷要'}</span>
                        </div>
                      )}

                      {a.note && (
                        <p className="line-clamp-2 text-[11.5px] leading-relaxed text-slate-600">{a.note}</p>
                      )}

                      {/* Clickable bound sub-line chips */}
                      {usedBy.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {usedBy.slice(0, 2).map((u) => (
                            <button
                              key={`${u.modId}_${u.subLineId}`}
                              onClick={() => onJumpToSubLine?.(u.modId, u.subLineId)}
                              className="max-w-full truncate rounded-md border border-blue-200/80 bg-blue-50/70 px-2 py-0.5 text-[10.5px] font-medium text-blue-700 hover:bg-blue-100"
                              title={`直达 ${u.label}`}
                            >
                              {u.label}
                            </button>
                          ))}
                          {usedBy.length > 2 && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                              +{usedBy.length - 2} 线
                            </span>
                          )}
                        </div>
                      )}

                      <div className="pt-0.5 text-[10.5px] text-slate-400">
                        登记：{a.uploadedBy || '团队'} · {a.updatedAt}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-3.5 py-2">
                    {currentMember ? (
                      <ImageUploader
                        compact
                        category="model_assets"
                        cfg={cfg}
                        auth={syncAuth}
                        uploaderName={currentMember.nickname}
                        placeholder={a.screenshots.length > 1 ? `补图 (${a.screenshots.length})` : '补图'}
                        onUploaded={(img) => handleUploadMoreScreen(a.id, img)}
                        onError={(m) => onToast(m, 'err')}
                      />
                    ) : (
                      <button
                        onClick={onRequireLogin}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                      >
                        登录后补图
                      </button>
                    )}

                    {a.status !== 'done' ? (
                      <button
                        onClick={() => handleToggleStatus(a, 'done')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        验收完成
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
              );
            })}
          </div>

          {filtered.length > visibleLimit && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setVisibleLimit((v) => v + 48)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:text-blue-700"
              >
                加载更多（当前显示 {visibleItems.length} / {filtered.length}）
              </button>
            </div>
          )}
        </>
      )}

      {/* Multi-Screenshot Keyboard-Enabled Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="truncate text-sm font-bold text-slate-900">{lightbox.title}</div>
              <div className="flex items-center gap-2">
                {lightbox.images.length > 1 && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600 tabular-nums">
                    {lightbox.index + 1} / {lightbox.images.length}
                  </span>
                )}
                <button
                  onClick={() => setLightbox(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="studio-grid-bg relative flex h-[62vh] items-center justify-center p-4">
              <img
                src={resolveImageSrc(lightbox.images[lightbox.index])}
                alt={lightbox.images[lightbox.index]?.caption || lightbox.title}
                className="max-h-full max-w-full rounded-xl object-contain"
              />
              {lightbox.images.length > 1 && (
                <>
                  <button
                    onClick={() =>
                      setLightbox((cur) =>
                        cur
                          ? { ...cur, index: (cur.index - 1 + cur.images.length) % cur.images.length }
                          : null
                      )
                    }
                    className="absolute left-3 rounded-full border border-slate-200 bg-white/90 p-2 text-slate-700 shadow-sm hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() =>
                      setLightbox((cur) =>
                        cur ? { ...cur, index: (cur.index + 1) % cur.images.length } : null
                      )
                    }
                    className="absolute right-3 rounded-full border border-slate-200 bg-white/90 p-2 text-slate-700 shadow-sm hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 bg-white px-4 py-3">
              <div className="text-xs text-slate-600">
                {lightbox.images[lightbox.index]?.caption}
              </div>
              {lightbox.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {lightbox.images.map((im, idx) => (
                    <button
                      key={im.id}
                      onClick={() => setLightbox((cur) => (cur ? { ...cur, index: idx } : null))}
                      className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 ${
                        idx === lightbox.index ? 'border-blue-600' : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={resolveImageSrc(im)} alt="" className="h-full w-full object-contain bg-slate-50" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
