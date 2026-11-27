import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ArmourItem,
  AuthState,
  ModUnitsData,
  SiteConfig,
  UnitItem,
} from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';

interface Props {
  data: ModUnitsData;
  armours: ArmourItem[];
  cfg: SiteConfig;
  auth: AuthState | null;
  canEdit: boolean;
  onSave: (next: ModUnitsData, summary: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const TIER_COLORS: Record<number, string> = {
  1: 'border-stone-700 bg-stone-800/70 text-stone-300',
  2: 'border-emerald-800/70 bg-emerald-950/50 text-emerald-300',
  3: 'border-sky-800/70 bg-sky-950/50 text-sky-300',
  4: 'border-purple-800/70 bg-purple-950/50 text-purple-300',
  5: 'border-amber-600/70 bg-amber-950/50 text-amber-300',
};

export const UnitsWorkbench: React.FC<Props> = ({
  data,
  armours,
  cfg,
  auth,
  canEdit,
  onSave,
  onToast,
}) => {
  const [units, setUnits] = useState<UnitItem[]>(data.units);
  const [lines, setLines] = useState(data.lines);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [selectedLine, setSelectedLine] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [editingUnit, setEditingUnit] = useState<UnitItem | null>(null);

  const armourMap = useMemo(() => {
    const m = new Map<string, ArmourItem>();
    for (const a of armours) m.set(a.id, a);
    return m;
  }, [armours]);

  const checkRedline = (u: UnitItem): string | null => {
    const a = armourMap.get(u.armourId);
    if (!a) return null;
    if (data.modId === 'shaosong' && u.lineId === 'ss_song' && a.hasHuanbi) {
      return '违规：绍宋宋军严禁环臂铠';
    }
    if (
      (data.modId === 'yuanmo' && u.lineId === 'ym_yuan_mongol' && a.banMongolHanStyle) ||
      (data.modId === 'frontier' && u.lineId === 'fr_mongol' && a.banMongolHanStyle)
    ) {
      return '违规：蒙古部队严禁浓汉风甲';
    }
    return null;
  };

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (selectedLine !== 'all' && u.lineId !== selectedLine) return false;
      if (tierFilter !== 'all' && u.tier !== tierFilter) return false;
      if (q) {
        return (
          u.name.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q) ||
          u.factions.toLowerCase().includes(q) ||
          u.armourId.toLowerCase().includes(q) ||
          u.overrideLook.toLowerCase().includes(q) ||
          u.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [units, selectedLine, tierFilter, search]);

  const visibleLines = useMemo(() => {
    if (selectedLine !== 'all') return lines.filter((l) => l.id === selectedLine);
    return lines;
  }, [lines, selectedLine]);

  const updateUnit = (next: UnitItem) => {
    setUnits((prev) => {
      const exists = prev.some((x) => x.id === next.id);
      return exists ? prev.map((x) => (x.id === next.id ? next : x)) : [...prev, next];
    });
    setEditingUnit(next);
    setDirty(true);
  };

  const deleteUnit = (id: string) => {
    setUnits((prev) => prev.filter((x) => x.id !== id));
    setEditingUnit(null);
    setDirty(true);
  };

  const addUnit = (lineId?: string, tier?: number) => {
    const defaultLine = lineId || (selectedLine !== 'all' ? selectedLine : lines[0]?.id || 'default');
    const u: UnitItem = {
      id: `${data.modId}_u_${Date.now().toString(36)}`,
      name: '新建兵种',
      lineId: defaultLine,
      tier: tier || 2,
      role: '步兵主力',
      factions: '',
      armourId: armours[0]?.id || '',
      overrideLook: '',
      cap: 0,
      note: '',
      cardImage: '',
    };
    setUnits((prev) => [...prev, u]);
    setEditingUnit(u);
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(
        { ...data, lines, units },
        `units(${data.modId}): update ${units.length} units across ${lines.length} lines`
      );
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExportTsv = () => {
    const header = ['id', 'lineId', 'tier', 'name', 'role', 'factions', 'armourId', 'overrideLook', 'cap', 'note'];
    const rows = [
      header.join('\t'),
      ...units.map((u) =>
        [u.id, u.lineId, `T${u.tier}`, u.name, u.role, u.factions, u.armourId, u.overrideLook, u.cap, u.note]
          .map((v) => String(v ?? '').replace(/\t|\n/g, ' '))
          .join('\t')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `units_${data.modId}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tiers = Array.from({ length: data.maxTier }, (_, i) => i + 1);

  return (
    <div className="space-y-4">
      {/* Rules Banner */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-950/20 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
            <Layers className="h-4 w-4 text-amber-400" />
            {data.modName} · T1–T{data.maxTier} 兵种线规划（{lines.length} 条线 / {units.length} 条目）
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportTsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-300 hover:bg-stone-800"
            >
              <Download className="h-3.5 w-3.5" />
              导出 TSV
            </button>
            {canEdit && (
              <>
                <button
                  onClick={() => addUnit()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增兵种
                </button>
                <button
                  disabled={!dirty || saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {dirty ? '保存兵种改动' : '已同步'}
                </button>
              </>
            )}
          </div>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-300">{data.rulesSummary}</p>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-900/70 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedLine('all')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              selectedLine === 'all'
                ? 'bg-amber-500 text-stone-950'
                : 'border border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-700'
            }`}
          >
            全部兵种线
          </button>
          {lines.map((l) => (
            <button
              key={l.id}
              onClick={() => setSelectedLine(l.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                selectedLine === l.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'border border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-700'
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-stone-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索兵种 / 甲 ID / 势力..."
              className="w-48 rounded-xl border border-stone-700 bg-stone-950 py-1 pl-8 pr-3 text-xs text-stone-200 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-stone-800 bg-stone-950 p-1 text-xs">
            <button
              onClick={() => setTierFilter('all')}
              className={`rounded-lg px-2 py-0.5 ${tierFilter === 'all' ? 'bg-stone-700 text-amber-200' : 'text-stone-400'}`}
            >
              全档
            </button>
            {tiers.map((t) => (
              <button
                key={t}
                onClick={() => setTierFilter(t)}
                className={`rounded-lg px-2 py-0.5 ${tierFilter === t ? 'bg-stone-700 text-amber-200' : 'text-stone-400'}`}
              >
                T{t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Line sections grouped by Tier */}
      <div className="space-y-6">
        {visibleLines.map((line) => {
          const lineUnits = filteredUnits.filter((u) => u.lineId === line.id);
          return (
            <div key={line.id} className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/50">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 bg-stone-900/90 px-5 py-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-stone-100">{line.name}</h3>
                    <span className="rounded bg-stone-800 px-2 py-0.5 text-[10px] text-stone-300">
                      {line.shared ? '通用通道染色线' : '阵营专属线'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-stone-400">{line.note}</p>
                </div>
                {canEdit && (
                  <button
                    onClick={() => addUnit(line.id, 2)}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-2.5 py-1 text-xs text-stone-300 hover:border-amber-500/60 hover:text-amber-200"
                  >
                    <Plus className="h-3 w-3" />
                    在此线加兵
                  </button>
                )}
              </div>

              <div className="divide-y divide-stone-800/70">
                {tiers
                  .filter((t) => tierFilter === 'all' || tierFilter === t)
                  .map((t) => {
                    const tierUnits = lineUnits.filter((u) => u.tier === t);
                    if (tierUnits.length === 0 && (search || tierFilter !== 'all')) return null;
                    return (
                      <div key={t} className="grid grid-cols-1 gap-3 p-4 md:grid-cols-[80px_1fr]">
                        <div className="flex items-start">
                          <span
                            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              TIER_COLORS[t] || TIER_COLORS[1]
                            }`}
                          >
                            T{t}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {tierUnits.length === 0 ? (
                            <div className="text-xs italic text-stone-600">（本档暂未配置兵种）</div>
                          ) : (
                            tierUnits.map((u) => {
                              const armour = armourMap.get(u.armourId);
                              const warning = checkRedline(u);
                              const previewSrc =
                                u.cardImage || (armour?.images[0] ? resolveImageSrc(armour.images[0]) : '');
                              return (
                                <div
                                  key={u.id}
                                  onClick={() => setEditingUnit(u)}
                                  className={`cursor-pointer rounded-xl border p-3 transition ${
                                    warning
                                      ? 'border-red-600/80 bg-red-950/20 hover:border-red-500'
                                      : 'border-stone-800 bg-stone-950/70 hover:border-amber-500/50'
                                  }`}
                                >
                                  <div className="flex gap-3">
                                    <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-800 bg-stone-900">
                                      {previewSrc ? (
                                        <img src={previewSrc} alt={u.name} className="h-full w-full object-cover" />
                                      ) : (
                                        <ImageIcon className="h-5 w-5 text-stone-600" />
                                      )}
                                    </div>
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex items-center justify-between gap-1">
                                        <div className="truncate text-sm font-semibold text-stone-100">{u.name}</div>
                                        {u.cap > 0 && (
                                          <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                                            限募 {u.cap}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] text-stone-400">
                                        {u.role} · {u.factions}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                                          甲：{u.armourId || '未绑'}
                                        </span>
                                        {armour && (
                                          <span className="truncate text-[10px] text-stone-400">{armour.name}</span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  {u.overrideLook && (
                                    <div className="mt-2 rounded-lg bg-stone-900/90 px-2.5 py-1.5 text-[11px] text-stone-300">
                                      {u.overrideLook}
                                    </div>
                                  )}
                                  {warning && (
                                    <div className="mt-2 flex items-center gap-1 rounded-lg bg-red-950/70 px-2 py-1 text-[11px] text-red-200">
                                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                                      {warning}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Unit Edit Modal */}
      {editingUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setEditingUnit(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stone-800 bg-stone-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-800 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-stone-100">
                  {canEdit ? '编辑兵种配置' : '兵种详情'} · {editingUnit.name}
                </h3>
                <div className="font-mono text-xs text-stone-500">{editingUnit.id}</div>
              </div>
              <button
                onClick={() => setEditingUnit(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              {/* Unit card upload */}
              <div className="flex flex-col gap-3 rounded-xl border border-stone-800 bg-stone-950/60 p-4 sm:flex-row sm:items-center">
                <div className="flex h-24 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-800 bg-stone-900">
                  {editingUnit.cardImage ? (
                    <img src={editingUnit.cardImage} alt={editingUnit.name} className="h-full w-full object-cover" />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-stone-600" />
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="text-xs font-medium text-stone-300">兵牌图 / 实战截图</div>
                  <ImageUploader
                    compact
                    category={`cards/${data.modId}`}
                    cfg={cfg}
                    auth={auth}
                    disabled={!canEdit}
                    placeholder="上传兵牌或实拍图"
                    onUploaded={(img, localOnly) => {
                      updateUnit({ ...editingUnit, cardImage: resolveImageSrc(img) });
                      onToast(localOnly ? '兵牌已加入本地预览' : '兵牌已上传至仓库，记得保存兵种改动');
                    }}
                    onError={(m) => onToast(m, 'err')}
                  />
                  {editingUnit.cardImage && canEdit && (
                    <button
                      onClick={() => updateUnit({ ...editingUnit, cardImage: '' })}
                      className="ml-2 text-xs text-red-400 hover:underline"
                    >
                      清除图片
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-stone-400">兵种名称</label>
                  <input
                    disabled={!canEdit}
                    value={editingUnit.name}
                    onChange={(e) => updateUnit({ ...editingUnit, name: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs text-stone-400">档位 Tier</label>
                    <select
                      disabled={!canEdit}
                      value={editingUnit.tier}
                      onChange={(e) => updateUnit({ ...editingUnit, tier: Number(e.target.value) })}
                      className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                    >
                      {tiers.map((t) => (
                        <option key={t} value={t}>
                          T{t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-stone-400">全派系限募 (0=不限)</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      value={editingUnit.cap}
                      onChange={(e) => updateUnit({ ...editingUnit, cap: Number(e.target.value) || 0 })}
                      className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-stone-400">所属兵种线</label>
                  <select
                    disabled={!canEdit}
                    value={editingUnit.lineId}
                    onChange={(e) => updateUnit({ ...editingUnit, lineId: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  >
                    {lines.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-stone-400">战场定位</label>
                  <input
                    disabled={!canEdit}
                    value={editingUnit.role}
                    onChange={(e) => updateUnit({ ...editingUnit, role: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-stone-400">适用势力</label>
                  <input
                    disabled={!canEdit}
                    value={editingUnit.factions}
                    onChange={(e) => updateUnit({ ...editingUnit, factions: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-stone-400">绑定基础甲胄 ID</label>
                  <select
                    disabled={!canEdit}
                    value={editingUnit.armourId}
                    onChange={(e) => updateUnit({ ...editingUnit, armourId: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  >
                    <option value="">（未指定）</option>
                    {armours.map((a) => (
                      <option key={a.id} value={a.id}>
                        [{a.id}] {a.name} ({a.modScope === 'jiashen' ? '甲申' : '绍宋/元末'}
                        {a.hasHuanbi ? ' · 含环臂铠' : ''}
                        {!a.banMongolHanStyle ? ' · 蒙可用' : ''})
                      </option>
                    ))}
                  </select>
                  {checkRedline(editingUnit) && (
                    <div className="mt-1.5 flex items-center gap-1 text-xs text-red-400">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {checkRedline(editingUnit)}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-stone-400">
                    换皮 / 袍子 / 头盔 / 通道染色详细描述
                  </label>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={editingUnit.overrideLook}
                    onChange={(e) => updateUnit({ ...editingUnit, overrideLook: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-stone-400">设计备注</label>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={editingUnit.note}
                    onChange={(e) => updateUnit({ ...editingUnit, note: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>
              </div>

              {canEdit && (
                <div className="flex items-center justify-between border-t border-stone-800 pt-4">
                  <button
                    onClick={() => deleteUnit(editingUnit.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-800/70 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除该兵种
                  </button>
                  <button
                    onClick={() => setEditingUnit(null)}
                    className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400"
                  >
                    完成（记得点页面顶部保存）
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
