import React, { useRef, useState } from 'react';
import { Camera, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../api';

interface ProfileAvatarButtonProps {
  name: string;
  photoUrl?: string;
  onPhotoUpdated: (newPhotoUrl: string) => void;
}

function getInitials(name: string): string {
  const parts = String(name || 'U')
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function resizeAvatarToDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileAvatarButton: React.FC<ProfileAvatarButtonProps> = ({
  name,
  photoUrl,
  onPhotoUpdated,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    try {
      const resized = await resizeAvatarToDataUrl(file, 160);
      const res = await apiFetch<{ profile_photo_url: string }>('/api/profile/photo', {
        method: 'POST',
        body: JSON.stringify({ photo_data_url: resized }),
      });
      onPhotoUpdated(res.profile_photo_url);
      toast.success('Profile photo updated');
    } catch (err: any) {
      toast.error(err?.message || 'Could not update profile photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        aria-label="Update profile photo"
        title="Tap to update profile photo"
        className="relative w-9 h-9 rounded-full border border-slate-200 bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center overflow-visible hover:border-emerald-500 transition shrink-0"
      >
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={name}
            className="w-full h-full rounded-full object-cover"
          />
        ) : (
          <span>{getInitials(name)}</span>
        )}
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center border border-white">
          {uploading ? (
            <Loader2 className="w-2.5 h-2.5 animate-spin" />
          ) : (
            <Camera className="w-2.5 h-2.5" />
          )}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
    </>
  );
};
