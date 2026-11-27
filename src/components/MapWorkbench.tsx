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
import type {
  AuthState,
  MapRegion,
  MapRegionsData,
  SiteConfig,
  TeamMember,
  TeamTask,
  UploadedImage,
} from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';
import { normalizeTaskCategory } from '../lib/taskHelpers';
import { SectionOwnersBanner } from './SectionOwnersBanner';

interface Props {
  data: MapRegionsData;
  cfg: SiteConfig;
  auth: AuthState | null;
  canEdit: boolean;
  tasks: TeamTask[];
  members: TeamMember[];
  onJumpToTasks: () => void;
  onSave: (next: MapRegionsData, summary: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

export const MapWorkbench: React.FC<Props> = ({
  data,
  cfg,
  auth,
  canEdit,
  tasks,
  members,
  onJumpToTasks,
  onSave,
  onToast,
}) => {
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

  const mapTasks = useMemo(
    () => tasks.filter((t) => normalizeTaskCategory(t.category) === 'map'),
    [tasks]
  );

  return (
    <div className="space-y-5">
      <SectionOwnersBanner
        title="大地图板块负责人与参与成员"
        subtitle="大地图色彩优化、地形山脉与 AI 寻址问题对接人如下；欢迎在分工页点击「加入协作」一起参与"
        tasks={mapTasks}
        members={members}
        onJumpToTasks={onJumpToTasks}
      />
      {/* Top metrics bar */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">可玩陆地城池（目标 ~300）</div>
          <div className={`mt-1 text-2xl font-bold tabular-nums ${overBudget ? 'text-rose-600' : 'text-emerald-700'}`}>
            {stats.landKept}
            <span className="ml-1.5 text-xs font-normal text-slate-500">/ 上限 {data.targetMax}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">原生 ESF 区域总数</div>
          <div className="mt-1 text-2xl font-bold text-blue-700 tabular-nums">
            {stats.kept}
            <span className="ml-1.5 text-xs font-normal text-slate-500">/ 原 {stats.total}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">保留战略关隘</div>
          <div className="mt-1 text-2xl font-bold text-sky-700 tabular-nums">{stats.passesKept}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="text-xs text-slate-500">已删减冗余城池</div>
          <div className="mt-1 text-2xl font-bold text-slate-700 tabular-nums">{stats.total - stats.kept}</div>
        </div>
      </div>

      {/* Map screenshot gallery */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">地图规划截图与战区标注图（{mapImages.length}）</h3>
          {dirty && canEdit && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
              ● 有未保存修改，请点击下方保存按钮提交到仓库
            </span>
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
              <div key={img.id} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img
                  src={resolveImageSrc(img)}
                  alt={img.caption}
                  onClick={() => setLightbox(img)}
                  className="h-32 w-full cursor-pointer object-cover transition group-hover:scale-105"
                />
                <div className="flex items-center justify-between px-2.5 py-1.5 text-xs">
                  <span className="truncate text-slate-700">{img.caption}</span>
                  {canEdit && (
                    <button
                      onClick={() => {
                        setMapImages((prev) => prev.filter((x) => x.id !== img.id));
                        setDirty(true);
                      }}
                      className="text-slate-500 hover:text-rose-600"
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
              ? 'bg-slate-900 text-white shadow-2xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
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
                ? 'bg-slate-900 text-white shadow-2xs'
                : c.kept === 0
                ? 'border border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300'
            }`}
          >
            {th} ({c.kept}/{c.total})
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索城名 / 郡名 / key..."
              className="h-9 w-56 rounded-lg border border-slate-200/90 bg-white pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/12 focus:outline-none"
            />
          </div>
          {(['all', 'keep', 'delete', 'pass'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {st === 'all' ? '全部' : st === 'keep' ? '仅保留' : st === 'delete' ? '仅删除' : '仅关隘'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportTsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100"
          >
            <Download className="h-3.5 w-3.5" />
            导出 TSV
          </button>
          {canEdit && (
            <button
              disabled={!dirty || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {dirty ? '保存大地图改动' : '已同步'}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
        <div className="max-h-[58vh] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-white text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="px-3 py-2.5">状态</th>
                <th className="px-3 py-2.5">城池名称</th>
                <th className="px-3 py-2.5">所属战区 / 郡</th>
                <th className="px-3 py-2.5">来源</th>
                <th className="px-3 py-2.5">处置说明</th>
                <th className="px-3 py-2.5">协作备注</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map((r) => (
                <tr
                  key={r.key}
                  className={r.status === 'delete' ? 'bg-slate-50 text-slate-500' : 'hover:bg-slate-50'}
                >
                  <td className="px-3 py-2">
                    <button
                      disabled={!canEdit}
                      onClick={() => toggleStatus(r.key)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                        r.status === 'keep'
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      } disabled:cursor-default`}
                      title={canEdit ? '点击切换保留/删除' : '登录后可切换'}
                    >
                      {r.status === 'keep' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                      {r.status === 'keep' ? '保留' : '删除'}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-1.5 font-medium text-slate-800">
                      {r.isPass ? (
                        <Shield className="h-3.5 w-3.5 text-sky-600" />
                      ) : (
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      <span className={r.status === 'delete' ? 'line-through text-slate-500' : ''}>{r.name}</span>
                      {r.isPass && (
                        <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] text-sky-700">关隘</span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">{r.key}</div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="text-slate-700">{r.theater}</div>
                    <div className="text-[11px] text-slate-500">{r.province}</div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                      {r.source}
                    </span>
                  </td>
                  <td className="max-w-xs px-3 py-2 text-slate-500">{r.reason}</td>
                  <td className="px-3 py-2">
                    {canEdit ? (
                      <input
                        value={r.note}
                        onChange={(e) => updateNote(r.key, e.target.value)}
                        placeholder="添加评审备注..."
                        className="w-40 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    ) : (
                      <span className="text-slate-500">{r.note || '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
          显示 {filtered.length} / {regions.length} 个区域
        </div>
      </div>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-6 backdrop-blur-sm"
        >
          <div
            className="animate-modal-pop max-h-[90vh] max-w-5xl space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolveImageSrc(lightbox)}
              alt={lightbox.caption}
              className="max-h-[78vh] rounded-xl border border-slate-200 object-contain"
            />
            <div className="flex items-center justify-between px-1 text-xs text-slate-600">
              <span>
                {lightbox.caption} · 上传者 @{lightbox.uploadedBy} ({lightbox.uploadedAt})
              </span>
              <button
                onClick={() => setLightbox(null)}
                className="rounded-lg bg-slate-100 px-3 py-1 font-medium text-slate-700 hover:bg-slate-200"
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
