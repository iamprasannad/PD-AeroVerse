import { X } from 'lucide-react';
import { AIRCRAFT_CATALOG } from '../data/aircraftCatalog';
import { WORLD_ENVIRONMENTS } from '../data/environments';
import { useSimStore } from '../state/useSimStore';
import { DifficultyMode, GraphicsPreset, StartMode, WeatherPreset } from '../types/simulator';
import { BrandingBadge } from './BrandingAssets';

const WEATHERS: Array<{ id: WeatherPreset; label: string }> = [
  { id: 'clear', label: 'Clear Blue Skies' },
  { id: 'partly-cloudy', label: 'Partly Cloudy' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'morning-mist', label: 'Morning Mist' },
  { id: 'dense-fog', label: 'Dense Fog' },
  { id: 'light-rain', label: 'Light Rain' },
  { id: 'heavy-rain', label: 'Heavy Rain' },
  { id: 'thunderstorm', label: 'Thunderstorms' },
  { id: 'snowfall', label: 'Snowfall' },
  { id: 'dust-haze', label: 'Dust Haze' },
  { id: 'strong-winds', label: 'Strong Winds' },
  { id: 'high-altitude-clouds', label: 'High-Altitude Clouds' },
];

export function SettingsPanel() {
  const open = useSimStore((s) => s.settingsOpen);
  const screen = useSimStore((s) => s.screen);
  const selectedAircraftId = useSimStore((s) => s.selectedAircraftId);
  const selectedEnvironmentId = useSimStore((s) => s.selectedEnvironmentId);
  const startMode = useSimStore((s) => s.startMode);
  const timeOfDay = useSimStore((s) => s.timeOfDay);
  const timePaused = useSimStore((s) => s.timePaused);
  const timeScale = useSimStore((s) => s.timeScale);
  const weather = useSimStore((s) => s.weather);
  const cloudDensity = useSimStore((s) => s.cloudDensity);
  const windIntensity = useSimStore((s) => s.windIntensity);
  const visibilityKm = useSimStore((s) => s.visibilityKm);
  const temperatureC = useSimStore((s) => s.temperatureC);
  const difficulty = useSimStore((s) => s.difficulty);
  const simSpeed = useSimStore((s) => s.simSpeed);
  const fov = useSimStore((s) => s.fov);
  const cockpitBrightness = useSimStore((s) => s.cockpitBrightness);
  const hudVisible = useSimStore((s) => s.hudVisible);
  const showTooltips = useSimStore((s) => s.showTooltips);
  const showWatermark = useSimStore((s) => s.showWatermark);
  const fuelSimulation = useSimStore((s) => s.fuelSimulation);
  const flightAssistance = useSimStore((s) => s.flightAssistance);
  const graphicsPreset = useSimStore((s) => s.graphicsPreset);
  const volumes = useSimStore((s) => s.volumes);

  const setSetting = useSimStore((s) => s.setSetting);
  const setVolume = useSimStore((s) => s.setVolume);
  const selectAircraft = useSimStore((s) => s.selectAircraft);
  const selectEnvironment = useSimStore((s) => s.selectEnvironment);
  const launchFlight = useSimStore((s) => s.launchFlight);

  if (!open) return null;

  const formatClock = (h: number) => {
    const hrs = Math.floor(h) % 24;
    const mins = Math.floor((h - Math.floor(h)) * 60);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="glass-panel w-full max-w-md h-full p-5 overflow-y-auto flex flex-col gap-5 text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <BrandingBadge variant="compact" />
          <button
            onClick={() => setSetting('settingsOpen', false)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Aircraft & Environment */}
        <section className="space-y-2.5">
          <h3 className="font-display text-[11px] uppercase tracking-widest text-cyan-300">Aircraft & World</h3>
          <label className="block">
            <span className="text-slate-400">Active Aircraft</span>
            <select
              value={selectedAircraftId}
              onChange={(e) => selectAircraft(e.target.value)}
              className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {AIRCRAFT_CATALOG.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.country})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-slate-400">World Environment</span>
            <select
              value={selectedEnvironmentId}
              onChange={(e) => selectEnvironment(e.target.value, false)}
              className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {WORLD_ENVIRONMENTS.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-slate-400">Starting Mode</span>
            <select
              value={startMode}
              onChange={(e) => setSetting('startMode', e.target.value as StartMode)}
              className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              <option value="hangar">Inside Hangar</option>
              <option value="runway-parked">Parked on Runway (Cold & Dark)</option>
              <option value="runway-ready">Ready for Simulated Takeoff</option>
              <option value="airborne">Already Airborne</option>
              <option value="above-clouds">Above the Clouds</option>
              <option value="mountain-explore">Mountain Exploration</option>
              <option value="free-flight">Free-Flight Environment</option>
            </select>
          </label>
          {screen === 'flight' && (
            <button
              onClick={() => {
                setSetting('settingsOpen', false);
                launchFlight();
              }}
              className="w-full py-2 rounded-xl bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-semibold hover:bg-cyan-500/35"
            >
              Respawn with Selected Start Mode
            </button>
          )}
        </section>

        {/* Time & Weather */}
        <section className="space-y-2.5 border-t border-slate-800 pt-4">
          <h3 className="font-display text-[11px] uppercase tracking-widest text-cyan-300">Sky, Time & Weather</h3>
          <div>
            <div className="flex justify-between text-slate-300 mb-1">
              <span>24-Hour Time of Day</span>
              <span className="font-mono-tech text-cyan-300">{formatClock(timeOfDay)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={23.95}
              step={0.05}
              value={timeOfDay}
              onChange={(e) => setSetting('timeOfDay', parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <div className="flex gap-2 mt-1.5">
              <button
                onClick={() => setSetting('timePaused', !timePaused)}
                className="flex-1 py-1 rounded-lg bg-slate-800 text-slate-200"
              >
                {timePaused ? 'Resume Day Cycle' : 'Pause Time'}
              </button>
              <select
                value={timeScale}
                onChange={(e) => setSetting('timeScale', Number(e.target.value))}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-slate-200"
              >
                <option value={1}>1x Real-time</option>
                <option value={12}>12x Cycle</option>
                <option value={60}>60x Fast</option>
                <option value={240}>240x Timelapse</option>
              </select>
            </div>
          </div>

          <label className="block">
            <span className="text-slate-400">Weather Preset</span>
            <select
              value={weather}
              onChange={(e) => setSetting('weather', e.target.value as WeatherPreset)}
              className="mt-1 w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white"
            >
              {WEATHERS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-slate-400">Clouds ({Math.round(cloudDensity * 100)}%)</span>
              <input type="range" min={0} max={1} step={0.05} value={cloudDensity} onChange={(e) => setSetting('cloudDensity', parseFloat(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="block">
              <span className="text-slate-400">Wind ({windIntensity.toFixed(1)}x)</span>
              <input type="range" min={0} max={2} step={0.1} value={windIntensity} onChange={(e) => setSetting('windIntensity', parseFloat(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label className="block">
              <span className="text-slate-400">Visibility ({visibilityKm} km)</span>
              <input type="range" min={2} max={40} step={1} value={visibilityKm} onChange={(e) => setSetting('visibilityKm', parseInt(e.target.value, 10))} className="w-full accent-cyan-400" />
            </label>
            <label className="block">
              <span className="text-slate-400">OAT ({temperatureC}°C)</span>
              <input type="range" min={-25} max={45} step={1} value={temperatureC} onChange={(e) => setSetting('temperatureC', parseInt(e.target.value, 10))} className="w-full accent-cyan-400" />
            </label>
          </div>
        </section>

        {/* Flight Realism & Cockpit */}
        <section className="space-y-2.5 border-t border-slate-800 pt-4">
          <h3 className="font-display text-[11px] uppercase tracking-widest text-cyan-300">Flight Physics & Cockpit</h3>
          <div className="grid grid-cols-3 gap-1.5">
            {(['beginner', 'intermediate', 'advanced'] as DifficultyMode[]).map((d) => (
              <button
                key={d}
                onClick={() => setSetting('difficulty', d)}
                className={`py-1.5 rounded-lg capitalize font-medium ${
                  difficulty === d ? 'bg-cyan-500/30 border border-cyan-400 text-white' : 'bg-slate-900 text-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-slate-400">Camera FOV ({fov}°)</span>
              <input type="range" min={50} max={100} step={1} value={fov} onChange={(e) => setSetting('fov', parseInt(e.target.value, 10))} className="w-full accent-cyan-400" />
            </label>
            <label className="block">
              <span className="text-slate-400">Cockpit Brightness</span>
              <input type="range" min={0.25} max={1.2} step={0.05} value={cockpitBrightness} onChange={(e) => setSetting('cockpitBrightness', parseFloat(e.target.value))} className="w-full accent-cyan-400" />
            </label>
          </div>

          <label className="block">
            <span className="text-slate-400">Simulation Speed ({simSpeed}x)</span>
            <input type="range" min={0.5} max={2} step={0.25} value={simSpeed} onChange={(e) => setSetting('simSpeed', parseFloat(e.target.value))} className="w-full accent-cyan-400" />
          </label>

          <div className="grid grid-cols-2 gap-2 pt-1">
            {[
              ['hudVisible', 'HUD Visible', hudVisible],
              ['showTooltips', 'Cockpit Tooltips', showTooltips],
              ['fuelSimulation', 'Fuel Burn', fuelSimulation],
              ['flightAssistance', 'Auto-Stabilize', flightAssistance],
              ['showWatermark', 'Logo Watermark', showWatermark],
            ].map(([key, label, val]) => (
              <label key={String(key)} className="flex items-center gap-2 bg-slate-900/70 px-2.5 py-1.5 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => setSetting(key as 'hudVisible', e.target.checked)}
                  className="accent-cyan-400"
                />
                <span className="text-slate-200">{String(label)}</span>
              </label>
            ))}
          </div>
        </section>

        {/* Graphics & Audio */}
        <section className="space-y-2.5 border-t border-slate-800 pt-4">
          <h3 className="font-display text-[11px] uppercase tracking-widest text-cyan-300">Graphics & Audio</h3>
          <div className="grid grid-cols-4 gap-1.5">
            {(['performance', 'balanced', 'high', 'ultra'] as GraphicsPreset[]).map((g) => (
              <button
                key={g}
                onClick={() => setSetting('graphicsPreset', g)}
                className={`py-1.5 rounded-lg capitalize ${
                  graphicsPreset === g ? 'bg-emerald-500/30 border border-emerald-400 text-white' : 'bg-slate-900 text-slate-400'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          {(['master', 'engine', 'environment', 'cockpit', 'ui'] as const).map((ch) => (
            <label key={ch} className="block">
              <div className="flex justify-between text-slate-400 capitalize">
                <span>{ch} Volume</span>
                <span>{Math.round(volumes[ch] * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volumes[ch]}
                onChange={(e) => setVolume(ch, parseFloat(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>
          ))}
        </section>
      </div>
    </div>
  );
}
