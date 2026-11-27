import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { ArmourItem, ArmoursData, AuthState, SiteConfig } from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';

interface Props {
  data: ArmoursData;
  cfg: SiteConfig;
  auth: AuthState | null;
  canEdit: boolean;
  onSave: (next: ArmoursData, summary: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const ArmourCatalog: React.FC<Props> = ({ data, cfg, auth, canEdit, onSave, onToast }) => {
  const [armours, setArmours] = useState<ArmourItem[]>(data.armours);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [scope, setScope] = useState<'all' | 'jiashen' | 'shaosong_yuanmo'>('all');
  const [weight, setWeight] = useState<'all' | 'light' | 'medium' | 'heavy'>('all');
  const [onlySongSafe, setOnlySongSafe] = useState(false);
  const [onlyMongolSafe, setOnlyMongolSafe] = useState(false);
  const [onlyWithImg, setOnlyWithImg] = useState(false);
  const [search, setSearch] = useState('');

  const [active, setActive] = useState<ArmourItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return armours.filter((a) => {
      if (scope !== 'all' && a.modScope !== scope) return false;
      if (weight !== 'all' && a.weight !== weight) return false;
      if (onlySongSafe && a.hasHuanbi) return false;
      if (onlyMongolSafe && a.banMongolHanStyle) return false;
      if (onlyWithImg && a.images.length === 0) return false;
      if (q) {
        return (
          a.id.toLowerCase().includes(q) ||
          a.name.toLowerCase().includes(q) ||
          a.pool.toLowerCase().includes(q) ||
          a.channelMaskNote.toLowerCase().includes(q) ||
          a.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [armours, scope, weight, onlySongSafe, onlyMongolSafe, onlyWithImg, search]);

  const updateItem = (nextItem: ArmourItem) => {
    setArmours((prev) => {
      const exists = prev.some((x) => x.id === nextItem.id);
      return exists ? prev.map((x) => (x.id === nextItem.id ? nextItem : x)) : [nextItem, ...prev];
    });
    setActive(nextItem);
    setDirty(true);
  };

  const addNewArmour = () => {
    const id = `custom_${Date.now().toString(36)}`;
    const item: ArmourItem = {
      id,
      name: '新建甲胄套件',
      modScope: scope === 'all' ? 'jiashen' : scope,
      pool: '新增资产',
      armourClass: '札甲/布面甲',
      weight: 'medium',
      helmet: '',
      colours: '支持通道色',
      channelMaskNote: '织物部分套阵营通道色',
      hasHuanbi: false,
      banMongolHanStyle: false,
      note: '',
      images: [],
    };
    setArmours((prev) => [item, ...prev]);
    setActive(item);
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ ...data, armours }, `armours: update catalog (${armours.length} sets)`);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索甲 ID / 名称 / 通道说明..."
              className="w-56 rounded-xl border border-stone-700 bg-stone-950 py-1.5 pl-9 pr-3 text-sm text-stone-200 placeholder-stone-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as any)}
            className="rounded-xl border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-200"
          >
            <option value="all">全部库 ({armours.length})</option>
            <option value="jiashen">甲申明清库 ({armours.filter((a) => a.modScope === 'jiashen').length})</option>
            <option value="shaosong_yuanmo">
              绍宋 / 元末库 ({armours.filter((a) => a.modScope === 'shaosong_yuanmo').length})
            </option>
          </select>

          <select
            value={weight}
            onChange={(e) => setWeight(e.target.value as any)}
            className="rounded-xl border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-200"
          >
            <option value="all">全部轻重</option>
            <option value="light">轻甲</option>
            <option value="medium">中甲</option>
            <option value="heavy">重甲</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-300">
            <input
              type="checkbox"
              checked={onlySongSafe}
              onChange={(e) => setOnlySongSafe(e.target.checked)}
              className="accent-amber-500"
            />
            宋可用(无环臂铠)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-300">
            <input
              type="checkbox"
              checked={onlyMongolSafe}
              onChange={(e) => setOnlyMongolSafe(e.target.checked)}
              className="accent-amber-500"
            />
            蒙古可用(非汉风)
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-300">
            <input
              type="checkbox"
              checked={onlyWithImg}
              onChange={(e) => setOnlyWithImg(e.target.checked)}
              className="accent-amber-500"
            />
            仅看有图
          </label>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <>
              <button
                onClick={addNewArmour}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                新增甲胄
              </button>
              <button
                disabled={!dirty || saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {dirty ? '保存甲胄库改动' : '已同步'}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="text-xs text-stone-400">
        当前筛选出 <strong className="text-stone-200">{filtered.length}</strong> 套独立甲胄（点击任意卡片可查看详情、上传多张游戏实拍图/参考图或编辑通道染色说明）
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((a) => {
          const cover = a.images[0];
          return (
            <div
              key={a.id}
              onClick={() => setActive(a)}
              className="group cursor-pointer overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/60 transition hover:border-amber-500/50 hover:bg-stone-900"
            >
              <div className="relative flex h-40 items-center justify-center bg-stone-950">
                {cover ? (
                  <img
                    src={resolveImageSrc(cover)}
                    alt={a.name}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-stone-600">
                    <ImageIcon className="h-8 w-8" />
                    <span className="text-[11px]">{canEdit ? '点击上传预览图' : '暂无预览图'}</span>
                  </div>
                )}
                <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                  <span className="rounded-md bg-black/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
                    {a.id}
                  </span>
                  <span className="rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] text-stone-300">
                    {a.weight === 'heavy' ? '重甲' : a.weight === 'medium' ? '中甲' : '轻甲'}
                  </span>
                </div>
                {a.images.length > 0 && (
                  <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-stone-200">
                    {a.images.length} 张图
                  </span>
                )}
              </div>

              <div className="space-y-2 p-3.5">
                <div className="line-clamp-1 text-sm font-semibold text-stone-100">{a.name}</div>
                <div className="flex flex-wrap gap-1">
                  <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] text-stone-300">
                    {a.modScope === 'jiashen' ? '甲申' : '绍宋/元末'} · {a.pool}
                  </span>
                  {a.hasHuanbi && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] text-red-300">
                      <AlertTriangle className="h-2.5 w-2.5" />
                      环臂铠(禁宋)
                    </span>
                  )}
                  {!a.banMongolHanStyle && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      <ShieldCheck className="h-2.5 w-2.5" />
                      草原/蒙可用
                    </span>
                  )}
                </div>
                <p className="line-clamp-2 text-xs text-stone-400">{a.channelMaskNote || a.note || '暂无说明'}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Detail / Edit modal */}
      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setActive(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-stone-800 bg-stone-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-800 bg-stone-900 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                    {active.id}
                  </span>
                  <h3 className="text-base font-semibold text-stone-100">{active.name}</h3>
                </div>
                <p className="mt-0.5 text-xs text-stone-400">
                  {active.pool} · {active.armourClass}
                </p>
              </div>
              <button
                onClick={() => setActive(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              {/* Images gallery */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-amber-200">甲胄预览图 / 实拍图（{active.images.length}）</div>
                <ImageUploader
                  category={`armours/${active.id}`}
                  cfg={cfg}
                  auth={auth}
                  disabled={!canEdit}
                  placeholder={canEdit ? `为 ${active.id} 上传实拍图、正背面图或参考图（支持 Ctrl+V）` : '登录后可上传图片'}
                  onUploaded={(img, localOnly) => {
                    updateItem({ ...active, images: [img, ...active.images] });
                    onToast(localOnly ? '图片已加入本地预览' : '图片已上传到 GitHub，点击顶部“保存甲胄库改动”写入索引');
                  }}
                  onError={(m) => onToast(m, 'err')}
                />
                {active.images.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {active.images.map((img) => (
                      <div key={img.id} className="overflow-hidden rounded-xl border border-stone-800 bg-stone-950">
                        <a href={resolveImageSrc(img)} target="_blank" rel="noreferrer">
                          <img src={resolveImageSrc(img)} alt={img.caption} className="h-36 w-full object-cover" />
                        </a>
                        <div className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                          <span className="truncate text-stone-300">{img.caption}</span>
                          {canEdit && (
                            <button
                              onClick={() =>
                                updateItem({
                                  ...active,
                                  images: active.images.filter((x) => x.id !== img.id),
                                })
                              }
                              className="text-stone-500 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Editable metadata */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-stone-400">甲胄名称</label>
                  <input
                    disabled={!canEdit}
                    value={active.name}
                    onChange={(e) => updateItem({ ...active, name: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-stone-400">配套盔帽</label>
                  <input
                    disabled={!canEdit}
                    value={active.helmet}
                    onChange={(e) => updateItem({ ...active, helmet: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-stone-400">通道染色部位与换皮说明</label>
                  <textarea
                    disabled={!canEdit}
                    rows={2}
                    value={active.channelMaskNote}
                    onChange={(e) => updateItem({ ...active, channelMaskNote: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs text-stone-400">备注 / 史实考据</label>
                  <textarea
                    disabled={!canEdit}
                    rows={2}
                    value={active.note}
                    onChange={(e) => updateItem({ ...active, note: e.target.value })}
                    className="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-stone-800 pt-4 text-xs">
                <label className="inline-flex items-center gap-2 text-stone-300">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={active.hasHuanbi}
                    onChange={(e) => updateItem({ ...active, hasHuanbi: e.target.checked })}
                    className="accent-red-500"
                  />
                  含环臂铠（绍宋宋军严禁使用）
                </label>
                <label className="inline-flex items-center gap-2 text-stone-300">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={active.banMongolHanStyle}
                    onChange={(e) => updateItem({ ...active, banMongolHanStyle: e.target.checked })}
                    className="accent-red-500"
                  />
                  浓汉风/明光/山文甲（元末蒙古部队严禁使用）
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
