import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import type { AuthState, SiteConfig, UploadedImage } from '../types';
import { uploadImageAsset } from '../lib/github';

interface Props {
  category: string;
  cfg: SiteConfig;
  auth: AuthState | null;
  disabled?: boolean;
  compact?: boolean;
  placeholder?: string;
  onUploaded: (img: UploadedImage, localOnly: boolean) => void;
  onError?: (msg: string) => void;
}

export const ImageUploader: React.FC<Props> = ({
  category,
  cfg,
  auth,
  disabled,
  compact,
  placeholder,
  onUploaded,
  onError,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [caption, setCaption] = useState('');

  const handleFiles = async (files: FileList | File[]) => {
    if (disabled || busy) return;
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      onError?.('请选择图片文件（PNG / JPG / WebP）');
      return;
    }
    setBusy(true);
    try {
      for (const file of list) {
        const res = await uploadImageAsset(category, file, caption.trim() || file.name, cfg, auth);
        onUploaded(res.image, res.localOnly);
      }
      setCaption('');
    } catch (err: any) {
      onError?.(err?.message || '上传图片失败');
    } finally {
      setBusy(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const imgs: File[] = [];
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) imgs.push(f);
      }
    }
    if (imgs.length) {
      e.preventDefault();
      handleFiles(imgs);
    }
  };

  if (compact) {
    return (
      <div className="inline-flex items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
          {busy ? '压缩上传中...' : placeholder || '上传图片'}
        </button>
      </div>
    );
  }

  return (
    <div
      onPaste={handlePaste}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed p-4 transition ${
        disabled
          ? 'border-stone-800 bg-stone-900/40 opacity-50'
          : dragOver
          ? 'border-amber-400 bg-amber-500/10'
          : 'border-stone-700 bg-stone-900/60 hover:border-stone-600'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          </div>
          <div>
            <div className="text-sm font-medium text-stone-200">
              {busy ? '正在压缩为 WebP 并上传到仓库...' : placeholder || '拖拽图片到这里，或点击这里按 Ctrl+V 粘贴截图'}
            </div>
            <div className="text-xs text-stone-400">
              自动压缩至 1600px 以内 WebP（约 100–250KB），直传 GitHub 仓库并秒级预览
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={caption}
            disabled={disabled || busy}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="图片备注（可选）"
            className="w-40 rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-1.5 text-xs text-stone-200 placeholder-stone-500 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
            className="shrink-0 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-stone-950 hover:bg-amber-400 disabled:opacity-40"
          >
            选择图片
          </button>
        </div>
      </div>
    </div>
  );
};
