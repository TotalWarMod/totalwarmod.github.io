import React, { useMemo, useState } from 'react';
import { Copy, ExternalLink, Loader2, Save, Search, Trash2 } from 'lucide-react';
import type { AuthState, GalleryData, SiteConfig, UploadedImage } from '../types';
import { ImageUploader } from './ImageUploader';
import { resolveImageSrc } from '../lib/github';

interface Props {
  data: GalleryData;
  cfg: SiteConfig;
  auth: AuthState | null;
  canEdit: boolean;
  onSave: (next: GalleryData, summary: string) => Promise<void>;
  onToast: (msg: string, type?: 'ok' | 'err') => void;
}

const CATEGORIES = [
  { id: 'all', label: '全部图片' },
  { id: 'armour_ref', label: '甲胄考据 / 实拍' },
  { id: 'unit_card', label: '兵牌 / 立绘' },
  { id: 'map_ref', label: '地图草图 / 战区' },
  { id: 'ingame', label: '游戏内实测截图' },
  { id: 'other', label: '其他素材' },
];

export const MediaGallery: React.FC<Props> = ({ data, cfg, auth, canEdit, onSave, onToast }) => {
  const [items, setItems] = useState<UploadedImage[]>(data.items || []);
  const [uploadCat, setUploadCat] = useState('armour_ref');
  const [filterCat, setFilterCat] = useState('all');
  const [search, setSearch] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((img) => {
      if (filterCat !== 'all' && img.category !== filterCat) return false;
      if (q) {
        return (
          img.caption.toLowerCase().includes(q) ||
          img.uploadedBy.toLowerCase().includes(q) ||
          img.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, filterCat, search]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ ...data, items }, `gallery: update ${items.length} media assets`);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const copyMarkdown = (img: UploadedImage) => {
    const md = `![${img.caption}](${resolveImageSrc(img)})`;
    navigator.clipboard.writeText(md);
    onToast('已复制 Markdown 图片链接');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-stone-800 bg-stone-900/70 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-amber-200">团队共享图库与参考图床</h2>
            <p className="text-xs text-stone-400">
              所有上传图片直存仓库 <code className="text-stone-300">public/uploads/</code>，支持一键复制 Markdown 链接嵌入文档
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={uploadCat}
              onChange={(e) => setUploadCat(e.target.value)}
              className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-1.5 text-xs text-stone-200"
            >
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  上传至：{c.label}
                </option>
              ))}
            </select>
            {canEdit && (
              <button
                disabled={!dirty || saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {dirty ? '保存图库索引' : '已同步'}
              </button>
            )}
          </div>
        </div>

        <ImageUploader
          category={uploadCat}
          cfg={cfg}
          auth={auth}
          disabled={!canEdit}
          placeholder={canEdit ? '支持批量拖拽或 Ctrl+V 粘贴任意参考图、兵牌、实机截图' : '请先登录后上传图片'}
          onUploaded={(img, localOnly) => {
            setItems((prev) => [img, ...prev]);
            setDirty(true);
            onToast(localOnly ? '图片已加入本地预览' : '图片已提交到 GitHub，点击“保存图库索引”同步列表');
          }}
          onError={(m) => onToast(m, 'err')}
        />
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilterCat(c.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                filterCat === c.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'border border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-stone-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索备注 / 上传者..."
            className="w-48 rounded-xl border border-stone-700 bg-stone-950 py-1 pl-8 pr-3 text-xs text-stone-200 focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-800 py-16 text-center text-sm text-stone-500">
          暂无上传图片，协作者登录后可直接拖拽或 Ctrl+V 上传
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((img) => (
            <div key={img.id} className="overflow-hidden rounded-2xl border border-stone-800 bg-stone-900/60">
              <a href={resolveImageSrc(img)} target="_blank" rel="noreferrer" className="block bg-stone-950">
                <img src={resolveImageSrc(img)} alt={img.caption} className="h-44 w-full object-cover" />
              </a>
              <div className="space-y-2 p-3">
                <div className="truncate text-sm font-medium text-stone-100">{img.caption}</div>
                <div className="flex items-center justify-between text-[11px] text-stone-400">
                  <span>@{img.uploadedBy}</span>
                  <span>
                    {img.width && img.height ? `${img.width}×${img.height}` : ''}
                    {img.sizeKB ? ` · ${img.sizeKB}KB` : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-800 pt-2">
                  <button
                    onClick={() => copyMarkdown(img)}
                    className="inline-flex items-center gap-1 text-xs text-amber-300 hover:text-amber-200"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    复制 MD
                  </button>
                  <div className="flex items-center gap-2">
                    <a
                      href={resolveImageSrc(img)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-stone-400 hover:text-stone-200"
                      title="新窗口打开原图"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {canEdit && (
                      <button
                        onClick={() => {
                          setItems((prev) => prev.filter((x) => x.id !== img.id));
                          setDirty(true);
                        }}
                        className="text-stone-500 hover:text-red-400"
                        title="移出列表"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
