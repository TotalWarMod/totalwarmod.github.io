import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  MapPin,
  Save,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import type { AuthState, MapRegion, MapRegionsData, SiteConfig, UploadedImage } from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';

interface Props {
  data: MapRegionsData;
  cfg: SiteConfig;
  auth: AuthState | null;
  canEdit: boolean;
  onSave: (next: MapRegionsData, summary: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const MapWorkbench: React.FC<Props> = ({ data, cfg, auth, canEdit, onSave, onToast }) => {
  const [regions, setRegions] = useState<MapRegion[]>(data.regions);
  const [mapImages, setMapImages] = useState<UploadedImage[]>(data.mapImages || []);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [selectedTheater, setSelectedTheater] = useState<string>('全部');
  const [statusFilter, setStatusFilter] = useState<'all' | 'keep' | 'delete' | 'pass'>('all');
  const [search, setSearch] = useState('');
  const [lightbox, setLightbox] = useState<UploadedImage | null>(null);

  const stats = useMemo(() => {
    const total = regions.length;
    const kept = regions.filter((r) => r.status === 'keep').length;
    const landKept = regions.filter(
      (r) => r.status === 'keep' && r.theater !== '海域与水系' && r.theater !== '不可通行区域'
    ).length;
    const passesKept = regions.filter((r) => r.status === 'keep' && r.isPass).length;
    const byTheater = new Map<string, { kept: number; total: number }>();
    for (const r of regions) {
      const cur = byTheater.get(r.theater) || { kept: 0, total: 0 };
      cur.total += 1;
      if (r.status === 'keep') cur.kept += 1;
      byTheater.set(r.theater, cur);
    }
    return { total, kept, landKept, passesKept, byTheater };
  }, [regions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return regions.filter((r) => {
      if (selectedTheater !== '全部' && r.theater !== selectedTheater) return false;
      if (statusFilter === 'keep' && r.status !== 'keep') return false;
      if (statusFilter === 'delete' && r.status !== 'delete') return false;
      if (statusFilter === 'pass' && !r.isPass) return false;
      if (q) {
        return (
          r.name.toLowerCase().includes(q) ||
          r.key.toLowerCase().includes(q) ||
          r.province.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [regions, selectedTheater, statusFilter, search]);

  const toggleStatus = (key: string) => {
    if (!canEdit) return;
    setRegions((prev) =>
      prev.map((r) =>
        r.key === key
          ? {
              ...r,
              status: r.status === 'keep' ? 'delete' : 'keep',
              reason:
                r.status === 'keep'
                  ? `人工调整为删除（@${auth?.login || 'editor'}）`
                  : `人工调整为保留（@${auth?.login || 'editor'}）`,
            }
          : r
      )
    );
    setDirty(true);
  };

  const updateNote = (key: string, note: string) => {
    if (!canEdit) return;
    setRegions((prev) => prev.map((r) => (r.key === key ? { ...r, note } : r)));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(
        { ...data, regions, mapImages },
        `map: update 300-city pruning plan (kept=${stats.kept}, land=${stats.landKept})`
      );
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExportTsv = () => {
    const header = ['key', 'name', 'province', 'theater', 'source', 'isPass', 'status', 'reason', 'note'];
    const lines = [
      header.join('\t'),
      ...regions.map((r) =>
        [r.key, r.name, r.province, r.theater, r.source, r.isPass, r.status, r.reason, r.note]
          .map((v) => String(v ?? '').replace(/\t|\n/g, ' '))
          .join('\t')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `map_regions_${stats.kept}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const overBudget = stats.kept > data.targetMax;

  return (
    <div className="space-y-5">
      {/* Top metrics bar */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
          <div className="text-xs text-stone-400">可玩陆地城池（目标 ~300）</div>
          <div className={`mt-1 text-2xl font-bold ${overBudget ? 'text-red-400' : 'text-emerald-300'}`}>
            {stats.landKept}
            <span className="ml-1.5 text-xs font-normal text-stone-500">/ 上限 {data.targetMax}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
          <div className="text-xs text-stone-400">原生 ESF 区域总数</div>
          <div className="mt-1 text-2xl font-bold text-amber-300">
            {stats.kept}
            <span className="ml-1.5 text-xs font-normal text-stone-500">/ 原 {stats.total}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
          <div className="text-xs text-stone-400">保留战略关隘</div>
          <div className="mt-1 text-2xl font-bold text-sky-300">{stats.passesKept}</div>
        </div>
        <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-4">
          <div className="text-xs text-stone-400">已删减冗余城池</div>
          <div className="mt-1 text-2xl font-bold text-stone-300">{stats.total - stats.kept}</div>
        </div>
      </div>

      {/* Map screenshot gallery */}
      <div className="rounded-2xl border border-stone-800 bg-stone-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-amber-200">地图规划截图与战区标注图（{mapImages.length}）</h3>
          {dirty && canEdit && (
            <span className="text-xs text-amber-400">● 有未保存修改，请点击下方保存按钮提交到仓库</span>
          )}
        </div>
        <ImageUploader
          category="map"
          cfg={cfg}
          auth={auth}
          disabled={!canEdit}
          placeholder={canEdit ? '拖拽或 Ctrl+V 粘贴大地图截图、边界草图上传' : '请先登录后上传地图截图'}
          onUploaded={(img, localOnly) => {
            setMapImages((prev) => [img, ...prev]);
            setDirty(true);
            onToast(localOnly ? '已添加到本地预览，请登录后提交到仓库' : '地图图片已上传至仓库，记得保存表格记录！');
          }}
          onError={(m) => onToast(m, 'err')}
        />
        {mapImages.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {mapImages.map((img) => (
              <div key={img.id} className="group relative overflow-hidden rounded-xl border border-stone-800 bg-stone-950">
                <img
                  src={resolveImageSrc(img)}
                  alt={img.caption}
                  onClick={() => setLightbox(img)}
                  className="h-32 w-full cursor-pointer object-cover transition group-hover:scale-105"
                />
                <div className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                  <span className="truncate text-stone-300">{img.caption}</span>
                  {canEdit && (
                    <button
                      onClick={() => {
                        setMapImages((prev) => prev.filter((x) => x.id !== img.id));
                        setDirty(true);
                      }}
                      className="text-stone-500 hover:text-red-400"
                      title="移除"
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

      {/* Theater chips */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedTheater('全部')}
          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
            selectedTheater === '全部'
              ? 'bg-amber-500 text-stone-950'
              : 'border border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
          }`}
        >
          全部战区 ({stats.kept}/{stats.total})
        </button>
        {Array.from(stats.byTheater.entries()).map(([th, c]) => (
          <button
            key={th}
            onClick={() => setSelectedTheater(th)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedTheater === th
                ? 'bg-amber-500 text-stone-950'
                : c.kept === 0
                ? 'border border-stone-800 bg-stone-950 text-stone-500 hover:border-stone-700'
                : 'border border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
            }`}
          >
            {th} ({c.kept}/{c.total})
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-900/70 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索城名 / 郡名 / key..."
              className="w-56 rounded-xl border border-stone-700 bg-stone-950 py-1.5 pl-9 pr-3 text-sm text-stone-200 placeholder-stone-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          {(['all', 'keep', 'delete', 'pass'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                statusFilter === st
                  ? 'bg-stone-700 text-amber-200'
                  : 'text-stone-400 hover:bg-stone-800 hover:text-stone-200'
              }`}
            >
              {st === 'all' ? '全部' : st === 'keep' ? '仅保留' : st === 'delete' ? '仅删除' : '仅关隘'}
            </button>
          ))}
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
            <button
              disabled={!dirty || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {dirty ? '保存大地图改动' : '已同步'}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/50">
        <div className="max-h-[58vh] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-stone-900 text-stone-400">
              <tr className="border-b border-stone-800">
                <th className="px-3 py-2.5">状态</th>
                <th className="px-3 py-2.5">城池名称</th>
                <th className="px-3 py-2.5">所属战区 / 郡</th>
                <th className="px-3 py-2.5">来源</th>
                <th className="px-3 py-2.5">处置说明</th>
                <th className="px-3 py-2.5">协作备注</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {filtered.map((r) => (
                <tr
                  key={r.key}
                  className={r.status === 'delete' ? 'bg-stone-950/60 text-stone-500' : 'hover:bg-stone-800/30'}
                >
                  <td className="px-3 py-2">
                    <button
                      disabled={!canEdit}
                      onClick={() => toggleStatus(r.key)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                        r.status === 'keep'
                          ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                          : 'bg-red-500/15 text-red-300 hover:bg-red-500/25'
                      } disabled:cursor-default`}
                      title={canEdit ? '点击切换保留/删除' : '登录后可切换'}
                    >
                      {r.status === 'keep' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                      {r.status === 'keep' ? '保留' : '删除'}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5 font-medium text-stone-200">
                      {r.isPass ? (
                        <Shield className="h-3.5 w-3.5 text-sky-400" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5 text-stone-500" />
                      )}
                      <span className={r.status === 'delete' ? 'line-through text-stone-500' : ''}>{r.name}</span>
                      {r.isPass && (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">关隘</span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-stone-500">{r.key}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="text-stone-300">{r.theater}</div>
                    <div className="text-[11px] text-stone-500">{r.province}</div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-stone-300">
                      {r.source}
                    </span>
                  </td>
                  <td className="max-w-xs px-3 py-2 text-stone-400">{r.reason}</td>
                  <td className="px-3 py-2">
                    {canEdit ? (
                      <input
                        value={r.note}
                        onChange={(e) => updateNote(r.key, e.target.value)}
                        placeholder="添加评审备注..."
                        className="w-40 rounded border border-stone-800 bg-stone-950 px-2 py-1 text-xs text-stone-200 focus:border-amber-500 focus:outline-none"
                      />
                    ) : (
                      <span className="text-stone-500">{r.note || '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-stone-800 px-4 py-2 text-xs text-stone-500">
          显示 {filtered.length} / {regions.length} 个区域
        </div>
      </div>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6"
        >
          <div className="max-h-[90vh] max-w-5xl space-y-2" onClick={(e) => e.stopPropagation()}>
            <img
              src={resolveImageSrc(lightbox)}
              alt={lightbox.caption}
              className="max-h-[80vh] rounded-xl border border-stone-700 object-contain"
            />
            <div className="flex items-center justify-between text-xs text-stone-300">
              <span>
                {lightbox.caption} · 上传者 @{lightbox.uploadedBy} ({lightbox.uploadedAt})
              </span>
              <button
                onClick={() => setLightbox(null)}
                className="rounded-lg bg-stone-800 px-3 py-1 text-stone-200 hover:bg-stone-700"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
