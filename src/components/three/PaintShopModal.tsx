import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Paintbrush,
  Send,
  X,
} from 'lucide-react';
import type { ManufacturerItem, PaintLiveryItem } from '../../types/domain';
import type { LiverySwatch } from '../../three/materials';
import type { CustomLiveryState } from '../../three/liveryCanvas';
import type { StudioVehicleSpec } from '../../three/vehicles';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatDateShort } from '../../lib/format';

interface SubmitPaintShopModalProps {
  open: boolean;
  onClose: () => void;
  spec: StudioVehicleSpec;
  swatch: LiverySwatch;
  customLivery: CustomLiveryState;
  preview3DDataUrl: string;
  manufacturers: ManufacturerItem[];
  onSubmitted: (saved: PaintLiveryItem) => void;
}

export function SubmitPaintShopModal({
  open,
  onClose,
  spec,
  swatch,
  customLivery,
  preview3DDataUrl,
  manufacturers,
  onSubmitted,
}: SubmitPaintShopModalProps) {
  const { user } = useAuth();
  const [title, setTitle] = useState(
    customLivery.loadedTitle || `${spec.shortLabel} Custom PNG Livery`
  );
  const [creatorName, setCreatorName] = useState(user?.fullName || '');
  const [manufacturerId, setManufacturerId] = useState<string>('');
  const [painterNotes, setPainterNotes] = useState(
    customLivery.loadedPainterNotes ||
      'Apply 2K PU gloss clearcoat after graphics masking; match exact base swatch hex.'
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setTitle(customLivery.loadedTitle || `${spec.shortLabel} Custom PNG Livery`);
      if (user?.fullName) setCreatorName(user.fullName);
      setError('');
    }
  }, [open, customLivery.loadedTitle, spec.shortLabel, user?.fullName]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; livery: PaintLiveryItem }>('/api/v1/liveries', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || `${spec.shortLabel} Custom PNG Design`,
          vehicleId: spec.id,
          vehicleName: spec.name,
          creatorName: creatorName.trim() || user?.fullName || 'Fleet Owner (3D Studio)',
          manufacturerId: manufacturerId || null,
          baseSwatch: swatch,
          placement: customLivery.placement,
          transform: customLivery.transform,
          artworkFileName: customLivery.fileName,
          artworkPngDataUrl: customLivery.dataUrl,
          preview3DSnapshotDataUrl: preview3DDataUrl,
          painterNotes: painterNotes.trim(),
        }),
      });
      onSubmitted(res.livery);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish livery to paint shop');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#050C15]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-paint-title"
    >
      <div className="w-full max-w-2xl bg-[#0E2035] border border-white/20 rounded-2xl shadow-2xl overflow-hidden text-white">
        <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between bg-[#142B45]">
          <div className="flex items-center gap-2.5">
            <Paintbrush className="w-4 h-4 text-[#F28C28]" />
            <div>
              <p className="text-[10px] uppercase tracking-wider font-semibold text-[#F28C28]">
                Paint Booth Handover Sheet
              </p>
              <h2 id="submit-paint-title" className="font-display text-base font-bold">
                Send PNG Design to Workshop Painters
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Dual Visual Confirmation: 3D Render + Raw PNG */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-300">3D Applied Bus Preview (Painter View)</p>
              <div className="h-32 rounded-xl overflow-hidden border border-white/15 bg-[#0B1A2B] flex items-center justify-center">
                {preview3DDataUrl ? (
                  <img
                    src={preview3DDataUrl}
                    alt="3D bus preview with custom PNG livery"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-400">3D Snapshot Ready</span>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-300">
                Raw PNG Artwork ({customLivery.fileName})
              </p>
              <div
                className="h-32 rounded-xl overflow-hidden border border-white/15 flex items-center justify-center p-2"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #1E293B 25%, transparent 25%), linear-gradient(-45deg, #1E293B 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1E293B 75%), linear-gradient(-45deg, transparent 75%, #1E293B 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#0F172A',
                }}
              >
                <img
                  src={customLivery.dataUrl}
                  alt="Uploaded PNG livery artwork"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            </div>
          </div>

          {/* Paint Spec Summary Strip */}
          <div className="flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl bg-[#142B45] border border-white/15 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3.5 h-3.5 rounded border border-white/40 inline-block"
                style={{ backgroundColor: swatch.primaryHex }}
              />
              Base: <strong className="font-mono text-[#F28C28]">{swatch.label} ({swatch.primaryHex})</strong>
            </span>
            <span className="text-white/25">|</span>
            <span>
              Zone: <strong className="text-white uppercase">{customLivery.placement.replace('-', ' ')}</strong>
            </span>
            <span className="text-white/25">|</span>
            <span className="font-mono text-slate-300">
              Scale {Math.round(customLivery.transform.scale * 100)}% · Opacity {Math.round(customLivery.transform.opacity * 100)}%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Design Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. KPN Royal Wave 36-Berth Wrap"
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B1A2B] border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F28C28]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Your Name / Fleet Operator
              </label>
              <input
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="e.g. Aravindhan Travels, Coimbatore"
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B1A2B] border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F28C28]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1">
              Target Workshop Paint Booth
            </label>
            <select
              value={manufacturerId}
              onChange={(e) => setManufacturerId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B1A2B] border border-white/20 text-sm text-white focus:outline-none focus:border-[#F28C28]"
            >
              <option value="">All Verified Tamil Nadu Paint Shops (Open Paint Sheet)</option>
              {manufacturers.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.companyName} — {m.district}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1">
              Instructions for Workshop Painters (Finish, Masking, Clearcoat, Reflective Vinyl)
            </label>
            <textarea
              rows={3}
              value={painterNotes}
              onChange={(e) => setPainterNotes(e.target.value)}
              placeholder="Specify paint finish (2K PU gloss/matte), metallic flake, wheel arch masking, or reflective tape strips..."
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B1A2B] border border-white/20 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#F28C28]"
            />
          </div>

          {error && (
            <div className="px-3.5 py-2 rounded-lg bg-red-950/70 border border-red-400/50 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/15">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-white/20 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Publishing to Paint Shop...' : 'Publish to Workshop Painters'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PainterSpecSheetModalProps {
  livery: PaintLiveryItem | null;
  onClose: () => void;
  onApplyTo3D: (livery: PaintLiveryItem) => void;
  onReviewUpdated?: (updated: PaintLiveryItem) => void;
}

export function PainterSpecSheetModal({
  livery,
  onClose,
  onApplyTo3D,
  onReviewUpdated,
}: PainterSpecSheetModalProps) {
  const { user } = useAuth();
  const [status, setStatus] = useState<PaintLiveryItem['status']>('Approved for Spray Booth');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (livery) {
      setStatus(livery.status);
      setFeedback(livery.painterFeedback || '');
      setMsg('');
    }
  }, [livery]);

  if (!livery) return null;

  const canReview = user?.role === 'MANUFACTURER' || user?.role === 'ADMIN';

  const downloadFile = (dataUrl: string, filename: string) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
  };

  const handleSaveReview = async () => {
    setSaving(true);
    setMsg('');
    try {
      const res = await apiFetch<{ ok: boolean; livery: PaintLiveryItem }>(
        `/api/v1/liveries/${livery._id}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status,
            painterFeedback: feedback.trim(),
          }),
        }
      );
      onReviewUpdated?.(res.livery);
      setMsg('Paint booth status saved and customer notified.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save painter status');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-[#050C15]/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="painter-sheet-title"
    >
      <div className="w-full max-w-3xl bg-[#0E2035] border border-white/20 rounded-2xl shadow-2xl overflow-hidden text-white">
        <div className="px-6 py-4 border-b border-white/15 flex items-center justify-between bg-[#142B45]">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#F28C28]">
              {livery.designCode} · {livery.vehicleName} · {livery.status}
            </p>
            <h2 id="painter-sheet-title" className="font-display text-lg font-bold text-white mt-0.5">
              {livery.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close paint sheet"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">3D Bus Applied Reference</span>
                {livery.preview3DSnapshotDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(livery.preview3DSnapshotDataUrl!, `${livery.designCode}-3d-reference.png`)
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F28C28] hover:underline cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    Save 3D Ref
                  </button>
                )}
              </div>
              <div className="h-44 rounded-xl overflow-hidden border border-white/15 bg-[#0B1A2B] flex items-center justify-center">
                {livery.preview3DSnapshotDataUrl ? (
                  <img
                    src={livery.preview3DSnapshotDataUrl}
                    alt={livery.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-xs text-slate-400">Load in 3D Studio to view live 360° render</span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  Raw Customer PNG ({livery.artworkFileName})
                </span>
                <button
                  type="button"
                  onClick={() => downloadFile(livery.artworkPngDataUrl, livery.artworkFileName)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F28C28] hover:underline cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  Download Raw PNG
                </button>
              </div>
              <div
                className="h-44 rounded-xl overflow-hidden border border-white/15 flex items-center justify-center p-3"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #1E293B 25%, transparent 25%), linear-gradient(-45deg, #1E293B 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1E293B 75%), linear-gradient(-45deg, transparent 75%, #1E293B 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                  backgroundColor: '#0F172A',
                }}
              >
                <img
                  src={livery.artworkPngDataUrl}
                  alt={livery.artworkFileName}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#142B45] border border-white/15">
              <p className="text-[10px] uppercase text-slate-400">Base &amp; Accent Paint</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span
                  className="w-4 h-4 rounded border border-white/40"
                  style={{ backgroundColor: livery.baseSwatch.primaryHex }}
                />
                <span className="font-mono font-bold text-white">{livery.baseSwatch.primaryHex}</span>
                <span
                  className="w-4 h-4 rounded border border-white/40 ml-1"
                  style={{ backgroundColor: livery.baseSwatch.accentHex }}
                />
                <span className="font-mono text-slate-300">{livery.baseSwatch.accentHex}</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-1">{livery.baseSwatch.label}</p>
            </div>

            <div className="p-3 rounded-xl bg-[#142B45] border border-white/15">
              <p className="text-[10px] uppercase text-slate-400">Alignment &amp; Zone</p>
              <p className="font-semibold text-[#F28C28] uppercase mt-1">
                {livery.placement.replace('-', ' ')} · {livery.transform.fitMode}
              </p>
              <p className="font-mono text-[11px] text-slate-300 mt-1">
                Scale {Math.round(livery.transform.scale * 100)}% · X {Math.round(livery.transform.offsetX * 100)}% · Y {Math.round(livery.transform.offsetY * 100)}%
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#142B45] border border-white/15">
              <p className="text-[10px] uppercase text-slate-400">Submitted By &amp; Paint Shop</p>
              <p className="font-semibold text-white mt-1">{livery.creatorName}</p>
              <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                {livery.manufacturerName} · {formatDateShort(livery.createdAt)}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0B1A2B] border border-white/15">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F28C28]">
              Customer Instructions for Painters
            </p>
            <p className="text-sm text-slate-200 mt-1 leading-relaxed">
              {livery.painterNotes || 'No extra masking or finish notes provided.'}
            </p>
          </div>

          {canReview && (
            <div className="p-4 rounded-xl bg-[#142B45] border border-[#F28C28]/40 space-y-3">
              <p className="text-xs font-bold text-[#F28C28] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Painter / Workshop Spray-Booth Sign-Off</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PaintLiveryItem['status'])}
                  className="px-3 py-2 rounded-lg bg-[#0B1A2B] border border-white/20 text-xs text-white"
                >
                  <option value="Submitted to Paint Shop">Submitted to Paint Shop</option>
                  <option value="In Review by Painter">In Review by Painter</option>
                  <option value="Approved for Spray Booth">Approved for Spray Booth</option>
                  <option value="Revision Requested">Revision Requested</option>
                </select>
                <input
                  type="text"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Painter note (e.g. Ready for booth bay #2, 2K PU matched)"
                  className="px-3 py-2 rounded-lg bg-[#0B1A2B] border border-white/20 text-xs text-white placeholder:text-slate-400"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-emerald-300">{msg}</span>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveReview}
                  className="px-4 py-1.5 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Update Paint Status'}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
            <button
              type="button"
              onClick={() => downloadFile(livery.artworkPngDataUrl, livery.artworkFileName)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/25 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#F28C28]" />
              <span>Download Original PNG for Printing / Stencil</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyTo3D(livery);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] text-xs font-bold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect Live 360° on 3D Bus</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
