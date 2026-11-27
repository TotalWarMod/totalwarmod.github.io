import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import type { AuthState, SiteConfig, UploadedImage } from '../types';
import { uploadImageAsset } from '../lib/github';

interface Props {
  category: string;
  cfg: SiteConfig;
  auth: AuthState | null;
  uploaderName?: string;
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
  uploaderName,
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
        const res = await uploadImageAsset(
          category,
          file,
          caption.trim() || file.name,
          cfg,
          auth,
          uploaderName
        );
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
          multiple={!compact}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImagePlus className="h-3 w-3" />}
          {busy ? '处理中...' : placeholder || '上传图片'}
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
          ? 'border-slate-200 bg-slate-50 opacity-60'
          : dragOver
          ? 'border-blue-500 bg-blue-50'
          : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-white'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          </div>
          <div>
            <div className="text-xs font-medium text-slate-800">
              {placeholder || '点击选择、拖拽图片，或在此区域 Ctrl+V 粘贴截图'}
            </div>
            <div className="text-[11px] text-slate-500">
              自动压缩为轻量 WebP，建模师无需手动压图
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={caption}
            disabled={disabled || busy}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="截图说明（选填）"
            className="w-36 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
          >
            选择图片
          </button>
        </div>
      </div>
    </div>
  );
};
