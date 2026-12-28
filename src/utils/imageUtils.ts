export const MAX_MEDIA_BYTES = 15_000_000;

/** Allowed raster image MIME types for uploads (explicitly excludes image/svg+xml). */
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/bmp',
  'image/avif',
]);

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i;
const SAFE_PDF_DATA_URL_RE = /^data:application\/pdf;base64,[A-Za-z0-9+/=\s]+$/i;

/** Returns true if a File has an allowed raster image MIME type (never SVG). */
export function isAllowedImageFile(file: File | Blob): boolean {
  const type = file.type.toLowerCase();
  return ALLOWED_IMAGE_MIMES.has(type);
}

/**
 * Verifies both the MIME type and the `%PDF-` magic header bytes so a spoofed
 * non-PDF file (e.g. HTML/script renamed to .pdf) cannot be stored as a PDF.
 */
export async function isValidPdfFile(file: File): Promise<boolean> {
  if (file.type.toLowerCase() !== 'application/pdf') return false;
  if (file.size < 5 || file.size > MAX_MEDIA_BYTES) return false;
  try {
    const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    // ASCII "%PDF-" => [0x25, 0x50, 0x44, 0x46, 0x2d]
    return (
      header.length === 5 &&
      header[0] === 0x25 &&
      header[1] === 0x50 &&
      header[2] === 0x44 &&
      header[3] === 0x46 &&
      header[4] === 0x2d
    );
  } catch {
    return false;
  }
}

/** True only for base64-encoded raster images (blocks SVG, HTML, remote URLs, javascript:). */
export function isSafeImageDataUrl(url: string | undefined | null): url is string {
  return typeof url === 'string' && SAFE_IMAGE_DATA_URL_RE.test(url);
}

/** True only for base64-encoded PDF data URLs. */
export function isSafePdfDataUrl(url: string | undefined | null): url is string {
  return typeof url === 'string' && SAFE_PDF_DATA_URL_RE.test(url);
}

/** True for safe stored receipt/document data URLs (raster image or PDF). */
export function isSafeMediaDataUrl(url: string | undefined | null): url is string {
  return isSafeImageDataUrl(url) || isSafePdfDataUrl(url);
}

/** Extract jsPDF-compatible raster format from a validated image data URL. */
export function getImageFormatFromDataUrl(
  url: string,
): 'JPEG' | 'PNG' | 'WEBP' | 'GIF' | null {
  const match = url.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i);
  if (!match) return null;
  const fmt = match[1].toUpperCase();
  if (fmt === 'JPG' || fmt === 'JPEG') return 'JPEG';
  if (fmt === 'PNG' || fmt === 'WEBP' || fmt === 'GIF') return fmt;
  return null;
}

/**
 * Sanitize user/backup-supplied filenames for safe downloads and Web Share API.
 * Strips path separators, traversal sequences, control characters, and forces
 * an expected extension when provided.
 */
export function sanitizeFileName(
  name: string | undefined | null,
  fallback: string,
  expectedExt?: string,
): string {
  const raw = (name ?? '').trim();
  // Strip any directory prefix and control / OS-unsafe characters
  const base = raw
    .replace(/^.*[\\/]/, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .trim();

  let clean = (base || fallback).slice(0, 120);
  if (expectedExt) {
    const ext = expectedExt.startsWith('.') ? expectedExt.toLowerCase() : `.${expectedExt.toLowerCase()}`;
    if (!clean.toLowerCase().endsWith(ext)) {
      // Strip any existing misleading extension (e.g. .html, .svg) before appending expected ext
      const stem = clean.replace(/\.[^.]+$/, '') || fallback.replace(/\.[^.]+$/, '');
      clean = `${stem.slice(0, 120 - ext.length)}${ext}`;
    }
  }
  return clean;
}

export async function compressImage(
  file: File,
  maxDimension = 1920,
  quality = 0.82,
): Promise<string> {
  if (!isAllowedImageFile(file)) {
    throw new Error('Unsupported image format');
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      const { width, height } = img;
      if (width <= 0 || height <= 0) {
        reject(new Error('Invalid image dimensions'));
        return;
      }
      const ratio = Math.min(maxDimension / width, maxDimension / height, 1);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Canvas not supported')); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
    img.src = objectUrl;
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  if (!isSafeMediaDataUrl(dataUrl)) {
    throw new Error('Unsupported or unsafe media data URL');
  }
  const commaIdx = dataUrl.indexOf(',');
  const header = dataUrl.slice(0, commaIdx);
  const data = dataUrl.slice(commaIdx + 1).replace(/\s+/g, '');
  const mimeMatch = header.match(/^data:([^;]+);base64$/i);
  const mime = mimeMatch ? mimeMatch[1].toLowerCase() : 'application/octet-stream';
  const binary = atob(data);
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
  return new Blob([array], { type: mime });
}

export function approxSizeKB(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? dataUrl;
  return Math.round((base64.length * 3) / 4 / 1024);
}
