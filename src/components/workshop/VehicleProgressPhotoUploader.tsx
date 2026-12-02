import React, { useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, Expand, Loader2, Trash2, Upload, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatDateShort } from '../../lib/format';

export interface StagePhotoItem {
  id?: string;
  url: string;
  caption?: string;
  uploadedBy?: string;
  uploadedByRole?: string;
  uploadedAt?: string;
}

interface VehicleProgressPhotoUploaderProps {
  projectId: string;
  projectCode: string;
  stageNumber: number;
  stageName: string;
  currentStatus: string;
  photoEntries?: StagePhotoItem[];
  legacyProofPhotos?: string[];
  onUploaded?: (message: string) => void;
}

const MAX_DIMENSION = 1280;

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a PNG, JPEG, or WebP photo of the working vehicle.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Image file is larger than 12 MB. Please select a smaller photo.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Invalid image file contents.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode image. Please try another photo.'));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputType = file.type === 'image/png' && file.size < 400_000 ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(outputType, 0.82);
        if (dataUrl.length > 2_750_000) {
          resolve(canvas.toDataURL('image/jpeg', 0.65));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function normalizeStagePhotos(
  photoEntries?: StagePhotoItem[],
  legacyProofPhotos?: string[]
): StagePhotoItem[] {
  const entries = Array.isArray(photoEntries) ? photoEntries : [];
  const seenUrls = new Set(entries.map((e) => e.url));
  const legacy: StagePhotoItem[] = (Array.isArray(legacyProofPhotos) ? legacyProofPhotos : [])
    .filter((u) => typeof u === 'string' && u.length > 0 && !seenUrls.has(u))
    .map((url, idx) => ({
      id: `legacy-${idx}`,
      url,
      caption: 'Shop-floor stage verification photo',
    }));
  return [...entries, ...legacy].reverse();
}

export function VehicleProgressPhotoUploader({
  projectId,
  projectCode,
  stageNumber,
  stageName,
  currentStatus,
  photoEntries,
  legacyProofPhotos,
  onUploaded,
}: VehicleProgressPhotoUploaderProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [caption, setCaption] = useState<string>('');
  const [nextStatus, setNextStatus] = useState<string>('');
  const [localError, setLocalError] = useState<string>('');
  const [lightboxPhoto, setLightboxPhoto] = useState<StagePhotoItem | null>(null);

  const photos = useMemo(
    () => normalizeStagePhotos(photoEntries, legacyProofPhotos),
    [photoEntries, legacyProofPhotos]
  );

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['workshop-summary'] });
    queryClient.invalidateQueries({ queryKey: ['manufacturer-overview'] });
    queryClient.invalidateQueries({ queryKey: ['customer-overview'] });
  };

  const uploadMutation = useMutation({
    mutationFn: () => {
      if (!previewDataUrl) {
        throw new Error('Please choose a vehicle photo first.');
      }
      return apiFetch<{ ok: boolean; overallProgressPercent: number }>(
        `/api/v1/workshop/projects/${projectId}/stage-photo`,
        {
          method: 'POST',
          body: JSON.stringify({
            stageNumber,
            imageDataUrl: previewDataUrl,
            caption: caption.trim() || `${stageName} progress update`,
            status: nextStatus || undefined,
          }),
        }
      );
    },
    onSuccess: (res) => {
      invalidateAll();
      setPreviewDataUrl('');
      setSelectedFileName('');
      setCaption('');
      setNextStatus('');
      setLocalError('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      onUploaded?.(
        `Working vehicle photo uploaded for ${projectCode} Stage ${stageNumber} (${res.overallProgressPercent}% done) and shared live with the customer.`
      );
    },
    onError: (err: Error) => {
      setLocalError(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (photo: StagePhotoItem) =>
      apiFetch(`/api/v1/workshop/projects/${projectId}/stage-photo`, {
        method: 'DELETE',
        body: JSON.stringify({
          stageNumber,
          photoId: photo.id && !photo.id.startsWith('legacy-') ? photo.id : undefined,
          url: photo.url,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      setLightboxPhoto(null);
      onUploaded?.(`Removed stage photo from ${projectCode} Stage ${stageNumber}.`);
    },
    onError: (err: Error) => {
      setLocalError(err.message);
    },
  });

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setLocalError('');
    try {
      const compressed = await compressImageToDataUrl(file);
      setPreviewDataUrl(compressed);
      setSelectedFileName(file.name);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  return (
    <div className="pt-5 border-t border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-bold text-[#142B45] flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#C25E00]" />
            <span>Working Vehicle Progress Photos — Stage {stageNumber}</span>
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload a live bay photo for {projectCode}. Only this vehicle&apos;s owner sees these images in their portal.
          </p>
        </div>
        <span className="font-mono tabular-nums text-xs text-slate-600">
          {photos.length} {photos.length === 1 ? 'photo' : 'photos'} logged
        </span>
      </div>

      {localError && (
        <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{localError}</span>
          <button
            type="button"
            onClick={() => setLocalError('')}
            className="cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload Form */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div className="md:col-span-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />
          {previewDataUrl ? (
            <div className="relative rounded-lg overflow-hidden border border-slate-300 bg-[#0E2035] aspect-[16/10]">
              <img src={previewDataUrl} alt="Selected working vehicle preview" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => {
                  setPreviewDataUrl('');
                  setSelectedFileName('');
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Remove selected image"
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-[#142B45]/90 text-white hover:bg-[#142B45] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <span className="absolute bottom-2 left-2 right-2 px-2 py-1 rounded bg-[#142B45]/85 text-[11px] text-white truncate">
                {selectedFileName}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0] || null);
              }}
              className="w-full aspect-[16/10] rounded-lg border-2 border-dashed border-slate-300 hover:border-[#F28C28] bg-[#F5F7FA] hover:bg-white transition-colors flex flex-col items-center justify-center gap-2 px-4 text-center cursor-pointer"
            >
              <Upload className="w-5 h-5 text-[#C25E00]" />
              <span className="text-xs font-semibold text-[#142B45]">
                Choose or Drop Vehicle Bay Photo
              </span>
              <span className="text-[11px] text-slate-500">JPG, PNG, or WebP · Auto-optimized</span>
            </button>
          )}
        </div>

        <div className="md:col-span-7 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#142B45] mb-1">
              Work Progress Caption (Visible to Customer)
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={`e.g. ${stageName} — side pillars welded & aligned in Bay 2`}
              maxLength={240}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-[#142B45]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#142B45] mb-1">
                Update Stage Status
              </label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white text-[#142B45]"
              >
                <option value="">Keep current ({currentStatus})</option>
                <option value="In Progress">In Progress</option>
                <option value="QA Passed">QA Passed</option>
                <option value="Awaiting Customer Approval">Awaiting Customer Approval</option>
                <option value="Completed">Completed</option>
                <option value="Delayed">Delayed</option>
              </select>
            </div>

            <button
              type="button"
              disabled={!previewDataUrl || uploadMutation.isPending}
              onClick={() => uploadMutation.mutate()}
              className="px-4 py-2 rounded-lg bg-[#F28C28] hover:bg-[#E07C1B] text-[#142B45] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {uploadMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Upload &amp; Notify Client</span>
            </button>
          </div>
        </div>
      </div>

      {/* Uploaded Photos Grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
          {photos.map((photo, index) => (
            <div
              key={photo.id || `${photo.url.slice(0, 24)}-${index}`}
              className="group relative rounded-lg overflow-hidden border border-slate-200 bg-[#F5F7FA]"
            >
              <button
                type="button"
                onClick={() => setLightboxPhoto(photo)}
                className="block w-full aspect-[16/10] bg-[#0E2035] overflow-hidden cursor-pointer relative"
              >
                <img
                  src={photo.url}
                  alt={photo.caption || `Stage ${stageNumber} vehicle update`}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                />
                <span className="absolute top-1.5 right-1.5 p-1 rounded bg-[#142B45]/80 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <Expand className="w-3 h-3" />
                </span>
              </button>
              <div className="p-2.5 space-y-1">
                <p className="text-[11px] font-medium text-[#142B45] line-clamp-2">
                  {photo.caption || 'Bay progress photo'}
                </p>
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span className="truncate">
                    {photo.uploadedBy || 'Workshop'}
                    {photo.uploadedAt ? ` · ${formatDateShort(photo.uploadedAt)}` : ''}
                  </span>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(photo)}
                    title="Delete photo"
                    aria-label="Delete photo"
                    className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#0E2035]/85 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-mono font-semibold text-[#C25E00]">
                  {projectCode} · Stage {stageNumber}: {stageName}
                </p>
                <p className="text-sm font-bold text-[#142B45] truncate">
                  {lightboxPhoto.caption || 'Working vehicle photo'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-[#0B1A2B] max-h-[70vh] flex items-center justify-center overflow-hidden">
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.caption || 'Vehicle photo'}
                className="max-w-full max-h-[70vh] object-contain"
              />
            </div>
            <div className="px-4 py-3 flex items-center justify-between text-xs text-slate-600 bg-[#F5F7FA]">
              <span>
                Uploaded by <strong className="text-[#142B45]">{lightboxPhoto.uploadedBy || 'Workshop Staff'}</strong>
                {lightboxPhoto.uploadedByRole ? ` (${lightboxPhoto.uploadedByRole})` : ''}
                {lightboxPhoto.uploadedAt ? ` · ${formatDateShort(lightboxPhoto.uploadedAt)}` : ''}
              </span>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(lightboxPhoto)}
                className="inline-flex items-center gap-1 text-red-600 hover:underline font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Photo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
