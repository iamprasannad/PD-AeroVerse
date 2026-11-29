import { useEffect, useRef } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Film,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sliders,
} from 'lucide-react';
import { getAircraftById } from '../data/aircraftCatalog';
import { inputManager } from '../engine/inputManager';
import { replayTimeline } from '../engine/replayRecorder';
import { liveFlightRef, useSimStore } from '../state/useSimStore';
import { CameraMode } from '../types/simulator';
import { BrandingBadge } from './BrandingAssets';
import { FlightMap } from './FlightMap';

const CAMERA_LABELS: Record<CameraMode, string> = {
  'cockpit-pilot': '1. Pilot Cockpit',
  'cockpit-wide': '2. Wide Cockpit',
  'cockpit-instruments': '3. Instruments',
  chase: '4. Chase Cam',
  rear: '5. Rear Cam',
  wing: '6. Wing Cam',
  nose: '7. Nose Cam',
  orbit: '8. Orbit Cam',
  ground: '9. Ground Cam',
  free: '10. Free Cam',
  passenger: '11. Passenger View',
};

export function HUD() {
  const telemetry = useSimStore((s) => s.telemetry);
  const hudVisible = useSimStore((s) => s.hudVisible);
  const paused = useSimStore((s) => s.paused);
  const cameraMode = useSimStore((s) => s.cameraMode);
  const fps = useSimStore((s) => s.fps);
  const mapOpen = useSimStore((s) => s.mapOpen);
  const minimapVisible = useSimStore((s) => s.minimapVisible);
  const photoMode = useSimStore((s) => s.photoMode);
  const replayMode = useSimStore((s) => s.replayMode);
  const replayPlaying = useSimStore((s) => s.replayPlaying);
  const replayProgress = useSimStore((s) => s.replayProgress);
  const showWatermark = useSimStore((s) => s.showWatermark);
  const selectedAircraftId = useSimStore((s) => s.selectedAircraftId);
  const activeChallengeId = useSimStore((s) => s.activeChallengeId);
  const challengeCompletedPopup = useSimStore((s) => s.challengeCompletedPopup);
  const achievementToast = useSimStore((s) => s.achievementToast);

  const setSetting = useSimStore((s) => s.setSetting);
  const setCameraMode = useSimStore((s) => s.setCameraMode);
  const resetCameraView = useSimStore((s) => s.resetCameraView);
  const toggleGear = useSimStore((s) => s.toggleGear);
  const toggleFlaps = useSimStore((s) => s.toggleFlaps);
  const toggleAirbrake = useSimStore((s) => s.toggleAirbrake);
  const toggleLights = useSimStore((s) => s.toggleLights);
  const setPhotoMode = useSimStore((s) => s.setPhotoMode);
  const setScreen = useSimStore((s) => s.setScreen);
  const recordFlightSession = useSimStore((s) => s.recordFlightSession);
  const dismissChallengePopup = useSimStore((s) => s.dismissChallengePopup);
  const dismissAchievementToast = useSimStore((s) => s.dismissAchievementToast);

  const aircraft = getAircraftById(selectedAircraftId);

  // Touch virtual stick drag tracking
  const stickZoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!achievementToast) return;
    const t = setTimeout(dismissAchievementToast, 4500);
    return () => clearTimeout(t);
  }, [achievementToast, dismissAchievementToast]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (photoMode.active && photoMode.hideUI) {
    return null;
  }

  const pitchDeg = Math.round((telemetry.pitch * 180) / Math.PI);
  const bankDeg = Math.round((telemetry.roll * 180) / Math.PI);
  const headingStr = String(Math.round(telemetry.headingDeg) % 360).padStart(3, '0');

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar: Minimal status & quick controls */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 glass-panel-subtle rounded-xl px-2.5 py-1.5 text-xs">
          <button
            onClick={() => {
              recordFlightSession(telemetry.onGround && telemetry.airspeedKt < 30);
              setScreen('menu');
            }}
            className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium"
          >
            Menu
          </button>
          <button
            onClick={() => setSetting('paused', !paused)}
            className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-cyan-300 flex items-center gap-1"
            title="Pause (P)"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <select
            value={cameraMode}
            onChange={(e) => setCameraMode(e.target.value as CameraMode)}
            className="bg-slate-900/90 border border-slate-700/70 rounded-lg px-2 py-1 text-slate-200 text-xs outline-none"
          >
            {(Object.keys(CAMERA_LABELS) as CameraMode[]).map((m) => (
              <option key={m} value={m}>
                {CAMERA_LABELS[m]}
              </option>
            ))}
          </select>
          <button
            onClick={resetCameraView}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
            title="Recenter Cockpit View (V)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setSetting('hudVisible', !hudVisible)}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-emerald-300"
            title="Toggle HUD (H)"
          >
            {hudVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setSetting('mapOpen', !mapOpen)}
            className={`px-2 py-1 rounded-lg flex items-center gap-1 ${
              mapOpen ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50' : 'bg-slate-800/80 text-slate-200'
            }`}
            title="Flight Map (M)"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Map</span>
          </button>
          <button
            onClick={() => setPhotoMode({ active: !photoMode.active })}
            className={`px-2 py-1 rounded-lg flex items-center gap-1 ${
              photoMode.active ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/50' : 'bg-slate-800/80 text-slate-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Photo</span>
          </button>
          <button
            onClick={() => {
              const entering = !replayMode;
              setSetting('replayMode', entering);
              setSetting('replayPlaying', entering);
              if (entering) setSetting('replayProgress', 0);
            }}
            className={`px-2 py-1 rounded-lg flex items-center gap-1 ${
              replayMode ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50' : 'bg-slate-800/80 text-slate-200'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Replay</span>
          </button>
          <button
            onClick={() => setSetting('settingsOpen', true)}
            className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-cyan-300 flex items-center gap-1"
            title="Simulation Settings (Esc)"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>

        {/* Right: Aircraft title, FPS & optional watermark */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="glass-panel-subtle rounded-xl px-3 py-1.5 text-right text-xs flex items-center gap-3">
            <div>
              <div className="font-display text-cyan-300 font-semibold tracking-wider text-[11px]">{aircraft.name}</div>
              <div className="font-mono-tech text-[10px] text-slate-400">
                {fps} FPS · {activeChallengeId ? 'CHALLENGE ACTIVE' : 'EDUCATIONAL SIM'}
              </div>
            </div>
            {showWatermark && <BrandingBadge variant="watermark" className="hidden sm:flex border-l border-slate-700/60 pl-3" />}
          </div>

          {/* Minimap */}
          {minimapVisible && !mapOpen && !photoMode.active && (
            <div className="pointer-events-auto hidden md:block">
              <FlightMap compact />
            </div>
          )}
        </div>
      </div>

      {/* Center Interactive Educational HUD Overlay */}
      {hudVisible && !photoMode.active && (
        <div className="relative flex-1 flex items-center justify-center">
          {/* Heading Tape */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
            <div className="font-mono-tech text-xs px-2.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-400/50 text-emerald-300">
              HDG {headingStr}°
            </div>
          </div>

          {/* Left Airspeed & Mach Tape */}
          <div className="absolute left-4 sm:left-12 top-1/2 -translate-y-1/2 font-mono-tech text-emerald-300 bg-slate-950/35 border-r-2 border-emerald-400/60 px-2.5 py-2 rounded-l-lg text-right">
            <div className="text-[10px] text-emerald-400/80">IAS KT</div>
            <div className="text-xl font-bold leading-tight">{Math.round(telemetry.airspeedKt)}</div>
            <div className="text-[11px] text-cyan-300">M {telemetry.mach.toFixed(2)}</div>
            <div className="text-[10px] text-slate-300 mt-1">G {telemetry.gForce.toFixed(1)}</div>
          </div>

          {/* Center Artificial Horizon & Flight Path Marker */}
          <div className="relative w-56 h-56 flex items-center justify-center opacity-85">
            {/* Rotating horizon line */}
            <div
              className="absolute w-44 h-0.5 flex items-center justify-between transition-transform duration-75"
              style={{
                transform: `rotate(${-bankDeg}deg) translateY(${Math.max(-55, Math.min(55, pitchDeg * 1.8))}px)`,
              }}
            >
              <div className="w-14 h-[2px] bg-emerald-400/85" />
              <div className="w-14 h-[2px] bg-emerald-400/85" />
            </div>

            {/* Fixed aircraft boresight & FPM */}
            <svg viewBox="0 0 64 64" className="w-10 h-10 text-emerald-300">
              <circle cx="32" cy="32" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
              <line x1="12" y1="32" x2="25" y2="32" stroke="currentColor" strokeWidth="2" />
              <line x1="39" y1="32" x2="52" y2="32" stroke="currentColor" strokeWidth="2" />
              <line x1="32" y1="25" x2="32" y2="17" stroke="currentColor" strokeWidth="2" />
            </svg>

            <div className="absolute bottom-2 font-mono-tech text-[10px] text-emerald-300/90 flex gap-3">
              <span>PITCH {pitchDeg}°</span>
              <span>BANK {bankDeg}°</span>
              <span>AoA {telemetry.aoaDeg.toFixed(1)}°</span>
            </div>
          </div>

          {/* Right Altitude & VSI Tape */}
          <div className="absolute right-4 sm:right-12 top-1/2 -translate-y-1/2 font-mono-tech text-emerald-300 bg-slate-950/35 border-l-2 border-emerald-400/60 px-2.5 py-2 rounded-r-lg">
            <div className="text-[10px] text-emerald-400/80">ALT MSL</div>
            <div className="text-xl font-bold leading-tight">{Math.round(telemetry.altitudeM)}m</div>
            <div className="text-[11px] text-cyan-300">AGL {Math.round(telemetry.aglM)}m</div>
            <div className="text-[10px] text-slate-300 mt-1">
              VS {telemetry.verticalSpeedMs >= 0 ? '+' : ''}
              {Math.round(telemetry.verticalSpeedMs)}m/s
            </div>
          </div>

          {/* Advisory Warnings */}
          <div className="absolute top-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
            {telemetry.stalling && (
              <div className="px-3 py-1 rounded bg-red-600/85 text-white font-mono-tech text-xs font-bold animate-pulse">
                STALL WARNING — LOWER NOSE / ADD THROTTLE
              </div>
            )}
            {telemetry.lowAltitudeWarn && (
              <div className="px-3 py-1 rounded bg-amber-500/90 text-slate-950 font-mono-tech text-xs font-bold animate-pulse">
                TERRAIN PULL UP
              </div>
            )}
            {telemetry.overspeed && (
              <div className="px-3 py-1 rounded bg-orange-500/85 text-white font-mono-tech text-xs font-bold">
                OVERSPEED — REDUCE THROTTLE / AIRBRAKE (B)
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toasts for Achievements / Challenge Completion */}
      {(achievementToast || challengeCompletedPopup) && (
        <div className="pointer-events-auto self-center mb-2 flex flex-col gap-2">
          {challengeCompletedPopup && (
            <div className="glass-panel rounded-2xl px-5 py-3 border border-emerald-400/60 text-center">
              <div className="text-xs text-emerald-300 uppercase tracking-widest font-semibold">Challenge Completed</div>
              <div className="font-display text-base text-white mt-0.5">{challengeCompletedPopup.title}</div>
              <div className="text-xs text-slate-300 mt-1">Smoothness & Control Score: {challengeCompletedPopup.score}/100</div>
              <button
                onClick={dismissChallengePopup}
                className="mt-2 px-3 py-1 rounded-lg bg-emerald-500/25 text-emerald-200 text-xs hover:bg-emerald-500/40"
              >
                Continue Flying
              </button>
            </div>
          )}
          {achievementToast && (
            <div className="glass-panel rounded-xl px-4 py-2 border border-cyan-400/50 text-xs text-cyan-200">
              Achievement Unlocked: <span className="font-semibold text-white">{achievementToast}</span>
            </div>
          )}
        </div>
      )}

      {/* Replay Scrubber Bar */}
      {replayMode && (
        <div className="pointer-events-auto self-center w-full max-w-xl glass-panel rounded-2xl px-4 py-2.5 mb-2 flex items-center gap-3 text-xs">
          <button
            onClick={() => setSetting('replayPlaying', !replayPlaying)}
            className="px-2.5 py-1 rounded-lg bg-amber-500/25 text-amber-200 font-semibold"
          >
            {replayPlaying ? 'Pause' : 'Play'}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={replayProgress}
            onChange={(e) => setSetting('replayProgress', parseFloat(e.target.value))}
            className="flex-1 accent-amber-400"
          />
          <span className="font-mono-tech text-slate-300">{replayTimeline.getDuration().toFixed(1)}s</span>
          <button
            onClick={() => {
              setSetting('replayMode', false);
              setSetting('replayPlaying', false);
            }}
            className="px-2 py-1 rounded bg-slate-800 text-slate-300"
          >
            Exit Replay
          </button>
        </div>
      )}

      {/* Bottom Bar: Compact Telemetry + Systems Toggles + Touch Controls */}
      {!photoMode.active && (
        <div className="flex items-end justify-between gap-2">
          {/* Touchscreen / Pointer Quick Virtual Throttle + Stick (visible on smaller screens) */}
          <div className="pointer-events-auto flex lg:hidden items-end gap-2">
            <div className="glass-panel-subtle rounded-xl p-2 flex flex-col items-center gap-1">
              <span className="text-[10px] font-mono-tech text-cyan-300">THR</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={telemetry.throttle}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  inputManager.touch.throttle = v;
                  liveFlightRef.current.throttle = v;
                }}
                className="w-20 accent-cyan-400"
              />
            </div>
            <div
              ref={stickZoneRef}
              onPointerMove={(e) => {
                if (e.buttons === 0 && e.pointerType === 'mouse') return;
                const rect = stickZoneRef.current?.getBoundingClientRect();
                if (!rect) return;
                const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
                const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
                inputManager.touch.roll = Math.max(-1, Math.min(1, nx));
                inputManager.touch.pitch = Math.max(-1, Math.min(1, ny));
              }}
              onPointerUp={() => {
                inputManager.touch.roll = 0;
                inputManager.touch.pitch = 0;
              }}
              onPointerLeave={() => {
                inputManager.touch.roll = 0;
                inputManager.touch.pitch = 0;
              }}
              className="w-24 h-24 rounded-full glass-panel-subtle border border-cyan-400/40 flex items-center justify-center text-[10px] text-cyan-300 touch-none"
            >
              STICK
            </div>
          </div>

          {/* Compact Aircraft Systems & Telemetry Bar */}
          <div className="pointer-events-auto mx-auto glass-panel-subtle rounded-2xl px-3.5 py-2 flex flex-wrap items-center gap-3 text-xs font-mono-tech">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">THR</span>
              <div className="w-20 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full ${telemetry.afterburner ? 'bg-orange-400' : 'bg-cyan-400'}`}
                  style={{ width: `${Math.round(telemetry.throttle * 100)}%` }}
                />
              </div>
              <span className={telemetry.afterburner ? 'text-orange-300 font-bold' : 'text-cyan-300'}>
                {Math.round(telemetry.throttle * 100)}%{telemetry.afterburner ? ' AB' : ''}
              </span>
            </div>

            <span className="text-slate-500">|</span>
            <span className="text-slate-300">FUEL {telemetry.fuelPct.toFixed(0)}%</span>
            <span className="text-slate-300">TIME {formatTime(telemetry.flightTimeSec)}</span>
            <span className="text-slate-300">DIST {telemetry.distanceKm.toFixed(1)} km</span>

            <span className="text-slate-500">|</span>
            <button
              onClick={toggleGear}
              className={`px-2 py-0.5 rounded ${
                telemetry.gearDown ? 'bg-emerald-500/25 text-emerald-300' : 'bg-slate-800 text-slate-400'
              }`}
              title="Toggle Landing Gear (G)"
            >
              GEAR {telemetry.gearDown ? 'DN' : 'UP'}
            </button>
            <button
              onClick={toggleFlaps}
              className={`px-2 py-0.5 rounded ${
                telemetry.flaps > 0.1 ? 'bg-cyan-500/25 text-cyan-300' : 'bg-slate-800 text-slate-400'
              }`}
              title="Flaps (F)"
            >
              FLAP {Math.round(telemetry.flaps * 100)}%
            </button>
            <button
              onClick={toggleAirbrake}
              className={`px-2 py-0.5 rounded ${
                telemetry.airbrake > 0.5 ? 'bg-amber-500/25 text-amber-300' : 'bg-slate-800 text-slate-400'
              }`}
              title="Airbrake (B)"
            >
              BRK
            </button>
            <button
              onClick={toggleLights}
              className={`px-2 py-0.5 rounded ${
                telemetry.lightsOn ? 'bg-sky-500/25 text-sky-300' : 'bg-slate-800 text-slate-400'
              }`}
              title="Lights (L)"
            >
              LGT
            </button>
          </div>

          <div className="hidden lg:flex pointer-events-auto glass-panel-subtle rounded-xl px-2.5 py-1.5 text-[11px] text-slate-400 items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-cyan-400" />
            <span>W/S Pitch · A/D Roll · Q/E Yaw · Shift/Ctrl Thrust · Drag Look</span>
          </div>
        </div>
      )}
    </div>
  );
}
