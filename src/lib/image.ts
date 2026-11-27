export interface ProcessedImage {
  base64: string;
  mimeType: string;
  ext: string;
  width: number;
  height: number;
  sizeKB: number;
  originalKB: number;
  dataUrl: string;
}

/**
 * Compress and resize an image in the browser to WebP (max 1600px edge)
 * so GitHub Pages stays fast and lightweight while keeping armour/map details crisp.
 */
export async function optimizeImageForGitHub(
  file: File,
  maxEdge = 1600,
  quality = 0.86
): Promise<ProcessedImage> {
  const originalKB = Math.max(1, Math.round(file.size / 1024));
  const bitmapUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法解析该图片文件'));
      el.src = bitmapUrl;
    });

    let { naturalWidth: width, naturalHeight: height } = img;
    if (width > maxEdge || height > maxEdge) {
      const ratio = Math.min(maxEdge / width, maxEdge / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('浏览器不支持 Canvas 图像处理');
    ctx.drawImage(img, 0, 0, width, height);

    let mimeType = 'image/webp';
    let ext = 'webp';
    let dataUrl = canvas.toDataURL(mimeType, quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      mimeType = 'image/jpeg';
      ext = 'jpg';
      dataUrl = canvas.toDataURL(mimeType, quality);
    }

    const base64 = dataUrl.split(',')[1] || '';
    const sizeKB = Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
    return { base64, mimeType, ext, width, height, sizeKB, originalKB, dataUrl };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function slugifyFilename(name: string): string {
  const base = name.replace(/\.[^/.]+$/, '');
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return clean || 'img';
}
