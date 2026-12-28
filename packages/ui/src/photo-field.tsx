'use client';

import { ImagePlus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { buttonClass } from './button';
import { compressImage } from './upload';

/** Picks a JPG or PNG, compresses it and shows a preview. */
export function PhotoField({ label, onChange }: { label: string; onChange: (photo: Blob | undefined) => void }) {
  const id = useId();
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<string>();

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    try {
      const photo = await compressImage(file);
      setPreview(URL.createObjectURL(photo));
      onChange(photo);
    } catch {
      setPreview(undefined);
      onChange(undefined);
      setError('Foto tidak bisa dibaca. Pilih foto JPG atau PNG.');
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png"
        className="peer sr-only"
        onChange={(event) => void pick(event.target.files?.[0])}
      />
      <label
        htmlFor={id}
        className={`${buttonClass({ variant: 'secondary', block: true })} peer-focus-visible:outline-2 peer-focus-visible:outline-primary`}
      >
        <ImagePlus aria-hidden className="size-5" />
        {preview ? 'Ganti foto' : label}
      </label>
      {preview && <img src={preview} alt="Pratinjau foto" className="max-h-80 self-center rounded-control border border-line" />}
      {error && <p role="alert" className="text-overdue">{error}</p>}
    </div>
  );
}

export function ProgressBar({ fraction }: { fraction: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Mengunggah"
      aria-valuenow={Math.round(fraction * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      <div
        className="h-full origin-left bg-primary transition-transform duration-200 ease-out"
        style={{ transform: `scaleX(${fraction})` }}
      />
    </div>
  );
}
