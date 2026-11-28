'use client';

import { useId, useRef, useState } from 'react';
import { ImagePlus, LoaderCircle, Trash2 } from 'lucide-react';
import { AppIcon } from '@/components/icons/AppIcon';
import { ar } from '@/i18n/ar';
import type { IconKey } from '@/components/icons/keys';
import type { ImageRef } from '@/types/menu';
import { FieldError } from './fields';
import { dangerBtn, hintCls, secondaryBtn } from './styles';

const f = ar.admin.form;
const MAX_EDGE = 1600;

/** Downsizes big phone photos in the browser so uploads stay small and fast. */
async function downscale(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 2_000_000) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
    return blob ?? file;
  } catch {
    return file; // Let the server decide (it sniffs the real format).
  }
}

type ImageFieldProps = {
  value: ImageRef | null;
  onChange: (image: ImageRef | null) => void;
  alt: string;
  icon: IconKey;
  error?: string;
};

export function ImageField({ value, onChange, alt, icon, error }: ImageFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setUploadError(null);
    try {
      const body = new FormData();
      body.append('file', await downscale(file), 'photo.webp');
      body.append('alt', alt);
      const res = await fetch('/api/admin/upload', { method: 'POST', body });
      const json = (await res.json().catch(() => ({}))) as { image?: ImageRef; code?: keyof typeof f.photoErrors };
      if (!res.ok || !json.image) {
        setUploadError((json.code && f.photoErrors[json.code]) || ar.admin.unexpected);
        return;
      }
      onChange(json.image);
    } catch {
      setUploadError(ar.admin.unexpected);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative grid aspect-[5/4] w-full max-w-[260px] shrink-0 place-items-center overflow-hidden rounded-[22px] border border-line bg-surface-2">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- live preview of the uploaded photo
          <img src={value.url} alt="" className="size-full object-cover" data-image-preview />
        ) : (
          <AppIcon name={icon} size={56} className="text-accent-hi" />
        )}
        {uploading && (
          <div className="absolute inset-0 grid place-items-center bg-canvas/70">
            <LoaderCircle size={28} strokeWidth={2} className="animate-spin text-accent-hi" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
            disabled={uploading}
            data-image-input
          />
          <label htmlFor={inputId} className={`${secondaryBtn} cursor-pointer ${uploading ? 'pointer-events-none opacity-60' : ''}`}>
            <ImagePlus size={18} strokeWidth={1.75} aria-hidden="true" />
            {uploading ? f.uploading : value ? f.replacePhoto : f.uploadPhoto}
          </label>
          {value && !uploading && (
            <button type="button" className={dangerBtn} onClick={() => onChange(null)}>
              <Trash2 size={16} strokeWidth={2} aria-hidden="true" />
              {f.removePhoto}
            </button>
          )}
        </div>
        <p className={hintCls}>{f.photoHint}</p>
        {(uploadError || error) && <FieldError message={uploadError ?? error ?? ''} />}
      </div>
    </div>
  );
}
