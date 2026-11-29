import { Camera, Download, Eye, EyeOff, X } from 'lucide-react';
import { useSimStore } from '../state/useSimStore';
import { PhotoModeSettings } from '../types/simulator';
import { BrandingBadge } from './BrandingAssets';

export function PhotoModeUI() {
  const photoMode = useSimStore((s) => s.photoMode);
  const setPhotoMode = useSimStore((s) => s.setPhotoMode);

  if (!photoMode.active) return null;

  const captureScreenshot = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = `pd-aeroverse-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
  };

  const filterCss =
    photoMode.colorGrade === 'cinematic'
      ? 'contrast(1.12) saturate(1.18)'
      : photoMode.colorGrade === 'golden'
      ? 'sepia(0.22) saturate(1.3) brightness(1.04)'
      : photoMode.colorGrade === 'noir'
      ? 'grayscale(1) contrast(1.25)'
      : photoMode.colorGrade === 'cool-cobalt'
      ? 'hue-rotate(-8deg) saturate(1.15) contrast(1.06)'
      : 'none';

  return (
    <>
      {/* Subtle Live Color Grade & Vignette Overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          backdropFilter: `${filterCss} blur(${photoMode.depthBlur}px) brightness(${photoMode.exposure})`,
          boxShadow: `inset 0 0 ${Math.round(photoMode.vignette * 180)}px rgba(0,0,0,0.85)`,
        }}
      />

      {photoMode.showWatermark && (
        <div className="pointer-events-none fixed bottom-5 right-6 z-20">
          <BrandingBadge variant="watermark" />
        </div>
      )}

      {photoMode.hideUI ? (
        <button
          onClick={() => setPhotoMode({ hideUI: false })}
          className="fixed bottom-4 left-4 z-30 glass-panel px-3 py-1.5 rounded-xl text-xs text-slate-300 flex items-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5" /> Show Photo Controls
        </button>
      ) : (
        <div className="fixed bottom-4 left-4 z-30 glass-panel rounded-2xl p-4 w-80 text-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-display font-bold text-emerald-300 flex items-center gap-1.5">
              <Camera className="w-4 h-4" /> PHOTO MODE (PAUSED)
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setPhotoMode({ hideUI: true })}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
                title="Hide UI"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setPhotoMode({ active: false })}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">Drag anywhere on screen to orbit around the aircraft.</p>

          <label className="block">
            <span className="text-slate-300">Focal FOV ({photoMode.fov}°)</span>
            <input type="range" min={25} max={105} value={photoMode.fov} onChange={(e) => setPhotoMode({ fov: Number(e.target.value) })} className="w-full accent-emerald-400" />
          </label>
          <label className="block">
            <span className="text-slate-300">Exposure ({photoMode.exposure.toFixed(2)})</span>
            <input type="range" min={0.6} max={1.5} step={0.02} value={photoMode.exposure} onChange={(e) => setPhotoMode({ exposure: Number(e.target.value) })} className="w-full accent-emerald-400" />
          </label>
          <label className="block">
            <span className="text-slate-300">Camera Roll ({photoMode.rollDeg}°)</span>
            <input type="range" min={-35} max={35} step={1} value={photoMode.rollDeg} onChange={(e) => setPhotoMode({ rollDeg: Number(e.target.value) })} className="w-full accent-emerald-400" />
          </label>
          <label className="block">
            <span className="text-slate-300">Depth Blur ({photoMode.depthBlur}px)</span>
            <input type="range" min={0} max={4} step={0.5} value={photoMode.depthBlur} onChange={(e) => setPhotoMode({ depthBlur: Number(e.target.value) })} className="w-full accent-emerald-400" />
          </label>

          <label className="block">
            <span className="text-slate-300">Color Grade</span>
            <select
              value={photoMode.colorGrade}
              onChange={(e) => setPhotoMode({ colorGrade: e.target.value as PhotoModeSettings['colorGrade'] })}
              className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-white"
            >
              <option value="natural">Natural Daylight</option>
              <option value="cinematic">Cinematic Contrast</option>
              <option value="golden">Golden Aviation Film</option>
              <option value="cool-cobalt">Cool High-Altitude Cobalt</option>
              <option value="noir">Monochrome Documentary</option>
            </select>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={photoMode.showWatermark}
              onChange={(e) => setPhotoMode({ showWatermark: e.target.checked })}
              className="accent-emerald-400"
            />
            <span>Include PD AeroVerse Watermark</span>
          </label>

          <button
            onClick={captureScreenshot}
            className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Capture PNG Screenshot
          </button>
        </div>
      )}
    </>
  );
}
