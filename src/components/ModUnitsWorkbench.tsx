import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FolderArchive,
  Image as ImageIcon,
  Link as LinkIcon,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import type {
  ModelAsset,
  ModUnitsData,
  SubLine,
  TeamMember,
  TeamTask,
  UnitItem,
  WorkStatus,
} from '../types';
import { resolveImageSrc } from '../lib/github';
import { normalizeTaskCategory } from '../lib/taskHelpers';
import { ProgressBarCard, StatusBadge } from './StatusBadge';
import { SectionOwnersBanner } from './SectionOwnersBanner';

interface Props {
  data: ModUnitsData;
  assets: ModelAsset[];
  tasks: TeamTask[];
  members: TeamMember[];
  currentMember: TeamMember | null;
  onSave: (next: ModUnitsData, msg: string) => Promise<void>;
  onJumpToAssets: () => void;
  onJumpToTasks: () => void;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
  onRequireLogin: () => void;
}

const TIER_COLORS: Record<number, string> = {
  1: 'bg-slate-100 text-slate-700 border-slate-200',
  2: 'bg-sky-50 text-sky-700 border-sky-200',
  3: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  4: 'bg-purple-50 text-purple-700 border-purple-200',
  5: 'bg-amber-50 text-amber-800 border-amber-300',
};

export const ModUnitsWorkbench: React.FC<Props> = ({
  data,
  assets,
  tasks,
  members,
  currentMember,
  onSave,
  onJumpToAssets,
  onJumpToTasks,
  onToast,
  onRequireLogin,
}) => {
  const [selectedSubLineId, setSelectedSubLineId] = useState<string | null>(null);
  const [selectedFactionId, setSelectedFactionId] = useState<string>('all');
  const [majorFilter, setMajorFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkStatus>('all');
  const [modelFilter, setModelFilter] = useState<'all' | 'bound' | 'empty'>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'personal' | 'gunpowder' | 'core'>('all');
  const [subSearch, setSubSearch] = useState('');
  const [showAllFactions, setShowAllFactions] = useState(true);

  // Asset picker modal state (can bind either a whole sub-line or override a single unit)
  const [pickerTarget, setPickerTarget] = useState<
    | { kind: 'subline'; subLineId: string; title: string; currentId: string }
    | { kind: 'unit'; unitId: string; title: string; currentId: string }
    | null
  >(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerLoc, setPickerLoc] = useState<'all' | 'in_pack' | 'external_url'>('all');

  // Unit inline stat/trait editor
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [newTraitText, setNewTraitText] = useState('');

  const assetMap = useMemo(() => {
    const m = new Map<string, ModelAsset>();
    for (const a of assets) m.set(a.id, a);
    return m;
  }, [assets]);

  const unitCountBySubLine = useMemo(() => {
    const m = new Map<string, number>();
    for (const u of data.units) {
      m.set(u.subLineId, (m.get(u.subLineId) || 0) + 1);
    }
    return m;
  }, [data.units]);

  const activeFaction = useMemo(
    () => (data.playableFactions || []).find((f) => f.id === selectedFactionId) || null,
    [data.playableFactions, selectedFactionId]
  );

  const filteredSubLines = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    const facSet = activeFaction ? new Set(activeFaction.subLineIds) : null;
    return data.subLines.filter((sl) => {
      if (facSet && !facSet.has(sl.id)) return false;
      if (majorFilter !== 'all' && sl.majorLineId !== majorFilter) return false;
      if (statusFilter !== 'all' && sl.status !== statusFilter) return false;
      if (modelFilter === 'bound' && !sl.modelAssetId) return false;
      if (modelFilter === 'empty' && sl.modelAssetId) return false;
      if (kindFilter === 'personal' && !sl.isPersonal) return false;
      if (kindFilter === 'gunpowder' && sl.lineKind !== 'gunpowder') return false;
      if (kindFilter === 'core' && (sl.isPersonal || sl.lineKind === 'gunpowder')) return false;
      if (q) {
        const hay = `${sl.name} ${sl.factions} ${sl.note} ${sl.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.subLines, activeFaction, majorFilter, statusFilter, modelFilter, kindFilter, subSearch]);

  const doneCnt = filteredSubLines.filter((s) => s.status === 'done').length;
  const ipCnt = filteredSubLines.filter((s) => s.status === 'in_progress').length;

  const pickerAssets = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return assets.filter((a) => {
      if (pickerLoc !== 'all' && a.locationType !== pickerLoc) return false;
      if (q) {
        return (
          a.id.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [assets, pickerSearch, pickerLoc]);

  const ensureAuth = () => {
    if (!currentMember) {
      onToast('请先注册或登录团队成员账号后再修改建模绑定或数值', 'err');
      onRequireLogin();
      return false;
    }
    return true;
  };

  const updateSubLine = async (subLineId: string, patch: Partial<SubLine>, msg: string) => {
    if (!ensureAuth()) return;
    await onSave(
      {
        ...data,
        subLines: data.subLines.map((sl) => (sl.id === subLineId ? { ...sl, ...patch } : sl)),
      },
      msg
    );
  };

  const updateUnit = async (unitId: string, patch: Partial<UnitItem>, msg: string) => {
    if (!ensureAuth()) return;
    await onSave(
      {
        ...data,
        units: data.units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)),
      },
      msg
    );
  };

  const handleSelectAssetFromPicker = async (assetId: string) => {
    if (!pickerTarget) return;
    if (pickerTarget.kind === 'subline') {
      const target = data.subLines.find((s) => s.id === pickerTarget.subLineId);
      const nextStatus: WorkStatus = assetId
        ? target?.status === 'todo'
          ? 'in_progress'
          : target?.status || 'in_progress'
        : 'todo';
      await updateSubLine(
        pickerTarget.subLineId,
        { modelAssetId: assetId, status: nextStatus },
        `${data.modId}: bind subline ${pickerTarget.subLineId} -> ${assetId || 'empty'}`
      );
      onToast(assetId ? `已将该小线路建模更新为 ${assetId}` : '已清空该小线路建模绑定');
    } else {
      await updateUnit(
        pickerTarget.unitId,
        { armourId: assetId },
        `${data.modId}: override unit ${pickerTarget.unitId} model -> ${assetId || 'inherit'}`
      );
      onToast(assetId ? `已为该兵种单独指定建模 ${assetId}` : '已恢复继承小线路默认建模');
    }
    setPickerTarget(null);
  };

  const relatedTasks = useMemo(
    () =>
      tasks.filter((t) => {
        const c = normalizeTaskCategory(t.category);
        if (c !== 'unit_design' && c !== 'model') return false;
        return t.modId === data.modId || t.modId === 'all';
      }),
    [tasks, data.modId]
  );

  // ==================== EMPTY / DESIGN GUIDE MODE (Shaosong & Yuanmo) ====================
  if (data.subLines.length === 0) {
    const guide = data.designGuide;
    return (
      <div className="space-y-5">
        <SectionOwnersBanner
          title={`${data.modName} 兵种设计与建模负责人`}
          subtitle="兵种线设计与数值平衡由专职负责同学独立主导；兵种 3D 建模由建模组配合跟进"
          tasks={relatedTasks}
          members={members}
          onJumpToTasks={onJumpToTasks}
        />

        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/70 via-white to-indigo-50/50 p-6 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-100/70 px-3 py-0.5 text-xs font-bold text-blue-800">
                  <BookOpen className="h-3.5 w-3.5" />
                  {guide?.statusBadge || '等待专人接管 · 兵种线设计规范'}
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {data.modName}
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {guide?.title || `${data.modName} 兵种线设计规范与接管说明`}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                {guide?.summary || data.rulesSummary}
              </p>
              {guide?.ownerNote && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                  {guide.ownerNote}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={onJumpToTasks}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-700"
              >
                <ClipboardList className="h-4 w-4" />
                去分工页认领本 Mod 兵种设计
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={onJumpToAssets}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Box className="h-4 w-4 text-blue-600" />
                查看建模资产库现有甲胄
              </button>
            </div>
          </div>
        </div>

        {/* Structured Design Spec Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(guide?.rules || []).map((sec, idx) => (
            <div
              key={sec.heading}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-50 font-mono text-xs font-bold text-blue-700">
                  {idx + 1}
                </span>
                <h3 className="text-sm font-bold text-slate-900">{sec.heading}</h3>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600">
                {sec.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== LEVEL 2: SUB-LINE DETAIL VIEW ====================
  const activeSubLine = selectedSubLineId
    ? data.subLines.find((s) => s.id === selectedSubLineId) || null
    : null;

  if (activeSubLine) {
    const parentMajor = data.majorLines.find((m) => m.id === activeSubLine.majorLineId);
    const boundAsset = activeSubLine.modelAssetId ? assetMap.get(activeSubLine.modelAssetId) : undefined;
    const subUnits = data.units
      .filter((u) => u.subLineId === activeSubLine.id)
      .sort((a, b) => a.tier - b.tier);

    return (
      <div className="space-y-5">
        {/* Breadcrumb Back Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => setSelectedSubLineId(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            返回 {data.modName} 全部大线路总览
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeSubLine.assignee}
              onChange={(e) =>
                updateSubLine(
                  activeSubLine.id,
                  { assignee: e.target.value },
                  `${data.modId}: assign subline ${activeSubLine.id} -> ${e.target.value}`
                )
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
            >
              <option value="">小线负责人：未指定</option>
              {members.map((m) => (
                <option key={m.id} value={m.nickname}>
                  负责：{m.nickname}
                </option>
              ))}
            </select>

            <select
              value={activeSubLine.status}
              onChange={(e) =>
                updateSubLine(
                  activeSubLine.id,
                  { status: e.target.value as WorkStatus },
                  `${data.modId}: set subline ${activeSubLine.id} status=${e.target.value}`
                )
              }
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="todo">状态：待开始 / 待配模</option>
              <option value="in_progress">状态：进行中</option>
              <option value="done">状态：已完成</option>
            </select>
          </div>
        </div>

        {/* Sub-line Header + Bound Model Asset Card */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:grid-cols-3">
          <div className="space-y-2 lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                {parentMajor?.name}
              </span>
              <StatusBadge status={activeSubLine.status} />
            </div>
            <h2 className="text-xl font-bold text-slate-900">{activeSubLine.name}</h2>
            <p className="text-xs text-slate-600">
              适用势力：<strong>{activeSubLine.factions}</strong> · 共 <strong>{subUnits.length}</strong> 个兵种
            </p>
            {activeSubLine.note && (
              <p className="text-xs leading-relaxed text-slate-500">{activeSubLine.note}</p>
            )}
          </div>

          {/* Model Asset Binding Box */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Box className="h-3.5 w-3.5 text-blue-600" />
                  本小线路对应建模资产
                </span>
                {boundAsset && (
                  <span className="font-mono text-[11px] text-slate-500">{boundAsset.id}</span>
                )}
              </div>

              {boundAsset ? (
                <div className="mt-2.5 flex items-start gap-3">
                  {boundAsset.screenshots?.[0] ? (
                    <img
                      src={resolveImageSrc(boundAsset.screenshots[0])}
                      alt={boundAsset.name}
                      className="h-24 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
                    />
                  ) : (
                    <div className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-300">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="truncate text-xs font-bold text-slate-900">{boundAsset.name}</div>
                    {boundAsset.locationType === 'in_pack' ? (
                      <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                        <FolderArchive className="h-3 w-3" />
                        {boundAsset.packLocation || '包内部'}
                      </div>
                    ) : boundAsset.externalUrl ? (
                      <a
                        href={boundAsset.externalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                      >
                        <LinkIcon className="h-3 w-3" />
                        外部网盘{boundAsset.extractCode ? `（码：${boundAsset.extractCode}）` : ''}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                        <FolderArchive className="h-3 w-3" />
                        {boundAsset.packLocation || '暂未入包 · 找大猷要'}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-2.5 rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
                  当前暂未匹配写实历史建模（空置待配模）。建模师可先到「建模资产库」上传新建模，再点下方按钮选择绑定。
                </div>
              )}
            </div>

            <div className="mt-3 flex gap-2">
              <button
                onClick={() => {
                  if (!ensureAuth()) return;
                  setPickerSearch('');
                  setPickerLoc('all');
                  setPickerTarget({
                    kind: 'subline',
                    subLineId: activeSubLine.id,
                    title: activeSubLine.name,
                    currentId: activeSubLine.modelAssetId,
                  });
                }}
                className="flex-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {boundAsset ? '更换小线路建模' : '从资产库选择建模'}
              </button>
              <button
                onClick={onJumpToAssets}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                title="去建模资产库上传新建模"
              >
                去传新模
              </button>
            </div>
          </div>
        </div>

        {/* Units List inside this Sub-Line (Full Stats + Traits!) */}
        <div className="space-y-4">
          {subUnits.map((unit) => {
            const effectiveAssetId = unit.armourId || activeSubLine.modelAssetId;
            const unitAsset = effectiveAssetId ? assetMap.get(effectiveAssetId) : undefined;
            const isEditing = editingUnitId === unit.id;
            return (
              <div
                key={unit.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                          TIER_COLORS[unit.tier] || TIER_COLORS[2]
                        }`}
                      >
                        T{unit.tier}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{unit.name}</h3>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {unit.role}
                      </span>
                      {unit.cap > 0 && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">
                          限募 {unit.cap} 队
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      招募势力：{unit.factions} · 兵种键 <code className="font-mono text-slate-600">{unit.id}</code>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => {
                        if (!ensureAuth()) return;
                        setPickerSearch('');
                        setPickerLoc('all');
                        setPickerTarget({
                          kind: 'unit',
                          unitId: unit.id,
                          title: `单兵覆写：${unit.name}`,
                          currentId: unit.armourId || '',
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Box className="h-3.5 w-3.5 text-blue-600" />
                      {unitAsset ? `建模：${unitAsset.id}` : '待配模（选资产）'}
                    </button>
                    <button
                      onClick={() => {
                        if (!ensureAuth()) return;
                        setEditingUnitId(isEditing ? null : unit.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                        isEditing
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      {isEditing ? '完成调参' : '调整数值/词条'}
                    </button>
                  </div>
                </div>

                {/* Traits & Formations Badges */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    兵种词条：
                  </span>
                  {(unit.traits || []).map((tr) => (
                    <span
                      key={tr}
                      className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-800"
                    >
                      {tr}
                      {isEditing && (
                        <button
                          onClick={() =>
                            updateUnit(
                              unit.id,
                              { traits: unit.traits.filter((x) => x !== tr) },
                              `${data.modId}: remove trait ${tr} from ${unit.id}`
                            )
                          }
                          className="text-blue-500 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  {(unit.formations || []).map((fm) => (
                    <span
                      key={fm}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                    >
                      阵型：{fm}
                    </span>
                  ))}
                </div>

                {/* Core Combat Stats Grid */}
                {unit.stats && (
                  <div className="mt-3.5 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11">
                    {[
                      { k: 'men', label: '人数', val: unit.stats.men },
                      { k: 'cost', label: '招募费', val: unit.stats.cost },
                      { k: 'upkeep', label: '维护费', val: unit.stats.upkeep },
                      { k: 'armour', label: '护甲', val: unit.stats.armour },
                      { k: 'meleeAttack', label: '近攻', val: unit.stats.meleeAttack },
                      { k: 'meleeDefence', label: '近防', val: unit.stats.meleeDefence },
                      { k: 'chargeBonus', label: '冲锋', val: unit.stats.chargeBonus },
                      { k: 'morale', label: '士气', val: unit.stats.morale },
                      { k: 'shieldBlock', label: '盾挡%', val: unit.stats.shieldBlock },
                      { k: 'missileDamage', label: '远伤', val: unit.stats.missileDamage },
                      { k: 'range', label: '射程', val: unit.stats.range },
                    ].map((st) => (
                      <div
                        key={st.k}
                        className="rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 text-center"
                      >
                        <div className="text-[10px] text-slate-500">{st.label}</div>
                        {isEditing ? (
                          <input
                            type="number"
                            value={(unit.stats as any)[st.k]}
                            onChange={(e) => {
                              const v = Number(e.target.value) || 0;
                              updateUnit(
                                unit.id,
                                { stats: { ...unit.stats, [st.k]: v } },
                                `${data.modId}: tune ${unit.id}.${st.k}=${v}`
                              );
                            }}
                            className="mt-0.5 w-full rounded border border-blue-300 bg-white px-1 py-0.5 text-center text-xs font-bold text-slate-900"
                          />
                        ) : (
                          <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                            {st.val || '—'}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Add trait inline when editing */}
                {isEditing && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                    <input
                      value={newTraitText}
                      onChange={(e) => setNewTraitText(e.target.value)}
                      placeholder="新增兵种词条（如：死战不退、火箭齐射、反大型）"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                    <button
                      onClick={() => {
                        const t = newTraitText.trim();
                        if (!t) return;
                        if (!unit.traits.includes(t)) {
                          updateUnit(
                            unit.id,
                            { traits: [...unit.traits, t] },
                            `${data.modId}: add trait ${t} to ${unit.id}`
                          );
                        }
                        setNewTraitText('');
                      }}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      添加词条
                    </button>
                  </div>
                )}

                {/* Appearance & Design Note */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                  <div>
                    <span className="font-medium text-slate-700">外观规划：</span>
                    {unit.overrideLook || '按小线路统一建模'}
                  </div>
                  {unit.note && <div className="text-slate-500">备注：{unit.note}</div>}
                </div>
              </div>
            );
          })}
        </div>

        {/* Reusable Model Asset Picker Modal */}
        {pickerTarget && (
          <div
            onClick={() => setPickerTarget(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    从建模资产库选择建模 · {pickerTarget.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    只展示写实可用资产（含包内部与建模师外部网盘上传）；如需新资产请先到「建模资产库」添加。
                  </p>
                </div>
                <button
                  onClick={() => setPickerTarget(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="搜编号、名称、分类..."
                      className="w-60 rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <select
                    value={pickerLoc}
                    onChange={(e) => setPickerLoc(e.target.value as any)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="all">全部位置</option>
                    <option value="external_url">建模师网盘新建模</option>
                    <option value="in_pack">包内部现有甲</option>
                  </select>
                </div>

                <button
                  onClick={() => handleSelectAssetFromPicker('')}
                  className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                >
                  暂时置空（待配模）
                </button>
              </div>

              <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
                {pickerAssets.map((a) => {
                  const selected = pickerTarget.currentId === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => handleSelectAssetFromPicker(a.id)}
                      className={`flex flex-col overflow-hidden rounded-xl border text-left transition ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-200'
                          : 'border-slate-200 bg-white hover:border-blue-400'
                      }`}
                    >
                      <div className="h-40 w-full bg-slate-100 border-b border-slate-100">
                        {a.screenshots?.[0] ? (
                          <img
                            src={resolveImageSrc(a.screenshots[0])}
                            alt={a.name}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[11px] text-slate-400">
                            暂无截图
                          </div>
                        )}
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-bold text-blue-700">{a.id}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              a.locationType === 'external_url'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {a.locationType === 'external_url'
                              ? a.externalUrl
                                ? '外部网盘'
                                : '暂未入包·找大猷要'
                              : '包内部'}
                          </span>
                        </div>
                        <div className="truncate text-xs font-bold text-slate-900">{a.name}</div>
                        <div className="truncate text-[11px] text-slate-500">{a.category}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== LEVEL 1: MAJOR LINES -> SUB-LINES OVERVIEW ====================
  return (
    <div className="space-y-5">
      <SectionOwnersBanner
        title={`${data.modName} 兵种设计与建模负责人`}
        subtitle="兵种线规划/数值平衡与 3D 建模分开协作，点击右侧可随时去分工页加入小组"
        tasks={relatedTasks}
        members={members}
        onJumpToTasks={onJumpToTasks}
      />

      <ProgressBarCard
        title={`${data.modName} 兵种小线路配模与设计进度`}
        subtitle={`${data.rulesSummary}（本体按大线路 → 小线路折叠展示，点击任意小线路进入查看具体兵种数值、词条与配模）`}
        done={doneCnt}
        inProgress={ipCnt}
        total={filteredSubLines.length}
      />

      {/* Playable Factions Roster Quota Panel (Core 35-40 / Normal 30-35) */}
      {(data.playableFactions?.length || 0) > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                可玩势力兵种编成核对（核心可玩 35–40 兵种 · 普通可玩 30–35 兵种）
              </h3>
              <p className="text-[11px] text-slate-500">
                点击任意势力，即可筛选查看该势力实际可招募的全部小线（含独立个人专属小线）与精确兵种总数。
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedFactionId !== 'all' && (
                <button
                  onClick={() => setSelectedFactionId('all')}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  取消势力筛选（查看全部）
                </button>
              )}
              <button
                onClick={() => setShowAllFactions((v) => !v)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
              >
                {showAllFactions ? '收起势力表' : `展开全部势力 (${data.playableFactions?.length})`}
              </button>
            </div>
          </div>

          {showAllFactions && (
            <div className="space-y-2.5">
              {(['core', 'normal'] as const).map((grp) => {
                const list = (data.playableFactions || []).filter((f) => f.tierGroup === grp);
                if (!list.length) return null;
                return (
                  <div key={grp}>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-600">
                      {grp === 'core'
                        ? `核心可玩势力（${list.length} 家 · 目标 35–40 兵种）`
                        : `普通可玩势力（${list.length} 家 · 目标 30–35 兵种）`}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((fac) => {
                        const cnt = fac.subLineIds.reduce(
                          (acc, sid) => acc + (unitCountBySubLine.get(sid) || 0),
                          0
                        );
                        const ok = cnt >= fac.targetMin && cnt <= fac.targetMax;
                        const active = selectedFactionId === fac.id;
                        return (
                          <button
                            key={fac.id}
                            onClick={() => setSelectedFactionId(active ? 'all' : fac.id)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs transition ${
                              active
                                ? 'border-blue-600 bg-blue-600 font-semibold text-white shadow-xs'
                                : ok
                                ? 'border-slate-200 bg-slate-50 text-slate-800 hover:border-blue-400 hover:bg-white'
                                : 'border-amber-300 bg-amber-50 text-amber-900 hover:border-amber-400'
                            }`}
                            title={`${fac.name}（${fac.camp}）：${cnt} 兵种 / 目标 ${fac.targetMin}-${fac.targetMax} · ${fac.note}`}
                          >
                            <span>{fac.name}</span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : ok
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-200 text-amber-900'
                              }`}
                            >
                              {cnt}种
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeFaction && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs text-blue-900">
              <span>
                正在查看 <strong>{activeFaction.name}</strong>（
                {activeFaction.tierGroup === 'core' ? '核心可玩势力' : '普通可玩势力'} · 可招募{' '}
                <strong>{activeFaction.subLineIds.length}</strong> 条小线，合计{' '}
                <strong>
                  {activeFaction.subLineIds.reduce(
                    (acc, sid) => acc + (unitCountBySubLine.get(sid) || 0),
                    0
                  )}
                </strong>{' '}
                兵种 / 目标 {activeFaction.targetMin}–{activeFaction.targetMax}）
              </span>
              <span className="text-[11px] text-blue-700">{activeFaction.note}</span>
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={subSearch}
              onChange={(e) => setSubSearch(e.target.value)}
              placeholder="搜将领/小线（如 高杰、火炮、鸟铳）..."
              className="w-56 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={majorFilter}
            onChange={(e) => setMajorFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="all">全部大线路 ({data.majorLines.length})</option>
            {data.majorLines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部类型小线</option>
            <option value="personal">仅看个人专属小线</option>
            <option value="gunpowder">仅看多样火炮 / 火器小线</option>
            <option value="core">仅看常备 / 外藩小线</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部进度状态</option>
            <option value="done">已完成</option>
            <option value="in_progress">进行中</option>
            <option value="todo">待开始 / 待配模</option>
          </select>

          <select
            value={modelFilter}
            onChange={(e) => setModelFilter(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">全部配模情况</option>
            <option value="bound">已配置写实建模</option>
            <option value="empty">暂缺建模（空着待补）</option>
          </select>
        </div>

        <button
          onClick={onJumpToAssets}
          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
        >
          <Box className="h-3.5 w-3.5" />
          前往建模资产库上传新模型
        </button>
      </div>

      {/* Major Lines Accordion / Sections */}
      <div className="space-y-6">
        {data.majorLines
          .filter((ml) => majorFilter === 'all' || ml.id === majorFilter)
          .map((ml) => {
            const subList = filteredSubLines.filter((sl) => sl.majorLineId === ml.id);
            if (!subList.length) return null;
            const mlDone = subList.filter((s) => s.status === 'done').length;
            const mlPct = Math.round((mlDone / subList.length) * 100);
            return (
              <section
                key={ml.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Swords className="h-4 w-4 text-blue-600" />
                      <h3 className="text-base font-bold text-slate-900">{ml.name}</h3>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {subList.length} 条小线路
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{ml.note}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">本大线完成度</span>
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-emerald-500" style={{ width: `${mlPct}%` }} />
                    </div>
                    <span className="font-mono font-bold text-slate-800">{mlPct}%</span>
                  </div>
                </div>

                {/* Sub-Line Cards Grid */}
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {subList.map((sl) => {
                    const unitCount = data.units.filter((u) => u.subLineId === sl.id).length;
                    const asset = sl.modelAssetId ? assetMap.get(sl.modelAssetId) : undefined;
                    return (
                      <div
                        key={sl.id}
                        onClick={() => setSelectedSubLineId(sl.id)}
                        className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-blue-400 hover:bg-white hover:shadow-sm"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {sl.isPersonal && (
                                  <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-800">
                                    个人专属小线
                                  </span>
                                )}
                                {sl.lineKind === 'gunpowder' && (
                                  <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-800">
                                    火炮 / 火器专精
                                  </span>
                                )}
                              </div>
                              <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-700">
                                {sl.name}
                              </h4>
                            </div>
                            <StatusBadge status={sl.status} compact />
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            势力：{sl.factions} · 含 <strong>{unitCount}</strong> 个兵种
                          </div>

                          {/* Current Bound Model Asset Preview */}
                          <div className="mt-3">
                            {asset ? (
                              <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2">
                                {asset.screenshots?.[0] ? (
                                  <img
                                    src={resolveImageSrc(asset.screenshots[0])}
                                    alt={asset.name}
                                    className="h-16 w-14 shrink-0 rounded border border-slate-100 bg-slate-50 object-contain p-0.5"
                                  />
                                ) : (
                                  <div className="flex h-16 w-14 shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400">
                                    <Shield className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-semibold text-slate-800">
                                    {asset.name}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                                    <span className="font-mono">{asset.id}</span>
                                    <span>·</span>
                                    <span
                                      className={
                                        asset.locationType === 'external_url'
                                          ? 'text-amber-700 font-medium'
                                          : 'text-emerald-700'
                                      }
                                    >
                                      {asset.locationType === 'external_url'
                                        ? asset.externalUrl
                                          ? '外部网盘'
                                          : '暂未入包·找大猷要'
                                        : '包内部'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-[11px] font-medium text-amber-800">
                                暂未配模（缺少合适写实甲，点击进入配置）
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs">
                          <span className="text-[11px] text-slate-500">
                            {sl.assignee ? `负责：${sl.assignee}` : '点击查看兵种数值/词条'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-blue-600 group-hover:translate-x-0.5 transition">
                            进入小线
                            <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
      </div>
    </div>
  );
};
