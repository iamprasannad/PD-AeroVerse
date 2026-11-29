import { useState } from 'react';

interface BrandingProps {
  variant?: 'full' | 'compact' | 'watermark';
  className?: string;
}

/**
 * Displays the user's supplied personal logo (/branding/logo.png) and
 * signature (/branding/signature.png) without distortion or modification.
 * Falls back cleanly to a minimal PD AeroVerse typographic badge if custom
 * image files have not yet been placed in public/branding/.
 */
export function BrandingBadge({ variant = 'compact', className = '' }: BrandingProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [sigFailed, setSigFailed] = useState(false);

  const base = import.meta.env.BASE_URL || './';
  const logoSrc = `${base}branding/logo.png`;
  const sigSrc = `${base}branding/signature.png`;

  if (variant === 'watermark') {
    return (
      <div className={`flex items-center gap-2.5 opacity-75 pointer-events-none select-none ${className}`}>
        {!logoFailed && (
          <img
            src={logoSrc}
            alt="PD AeroVerse Logo"
            onError={() => setLogoFailed(true)}
            className="h-7 w-auto object-contain"
          />
        )}
        <div className="text-right">
          <div className="font-display text-[11px] tracking-[0.22em] text-cyan-300/90 uppercase">PD AeroVerse</div>
          {!sigFailed ? (
            <img
              src={sigSrc}
              alt="Creator Signature"
              onError={() => setSigFailed(true)}
              className="h-4 w-auto ml-auto object-contain mt-0.5"
            />
          ) : (
            <div className="text-[9px] font-mono-tech tracking-widest text-slate-400">EDUCATIONAL SIM</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {!logoFailed ? (
        <img
          src={logoSrc}
          alt="PD AeroVerse Logo"
          onError={() => setLogoFailed(true)}
          className={variant === 'full' ? 'h-14 w-auto object-contain' : 'h-9 w-auto object-contain'}
        />
      ) : (
        <div
          className={`${
            variant === 'full' ? 'w-12 h-12 text-lg' : 'w-9 h-9 text-sm'
          } rounded-xl bg-gradient-to-br from-cyan-500/25 to-emerald-500/20 border border-cyan-400/40 flex items-center justify-center font-display font-bold text-cyan-300 shadow-inner`}
        >
          PD
        </div>
      )}

      <div>
        <div className={`font-display tracking-[0.16em] font-bold text-white ${variant === 'full' ? 'text-2xl' : 'text-sm'}`}>
          PD AEROVERSE
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-cyan-300/80 tracking-wider uppercase">Fighter Jet Simulator</span>
          {!sigFailed && (
            <img
              src={sigSrc}
              alt="Personal Signature"
              onError={() => setSigFailed(true)}
              className="h-5 w-auto object-contain opacity-90"
            />
          )}
        </div>
      </div>
    </div>
  );
}
