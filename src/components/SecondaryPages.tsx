import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  Gamepad2,
  Globe,
  GraduationCap,
  Info,
  PlaneTakeoff,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { ACHIEVEMENTS, ACADEMY_LESSONS, FLIGHT_CHALLENGES } from '../data/academyAndChallenges';
import { AIRCRAFT_CATALOG, AIRCRAFT_COUNTRIES } from '../data/aircraftCatalog';
import { WORLD_ENVIRONMENTS } from '../data/environments';
import { inputManager, KeyAction } from '../engine/inputManager';
import { useSimStore } from '../state/useSimStore';
import { AcademyLesson, StartMode } from '../types/simulator';
import { BrandingBadge } from './BrandingAssets';

function PageShell({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  const setScreen = useSimStore((s) => s.setScreen);
  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-gradient-to-br from-[#060911] via-[#0a1220] to-[#071620] p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 glass-panel rounded-2xl px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setScreen('menu')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" /> Menu
            </button>
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-base sm:text-lg font-bold text-white">{title}</h1>
                <p className="text-xs text-slate-400">{subtitle}</p>
              </div>
            </div>
          </div>
          <BrandingBadge variant="compact" className="hidden sm:flex" />
        </div>
        {children}
      </div>
    </div>
  );
}

// ==================== WORLD EXPLORER ====================
export function WorldExplorerUI() {
  const selectedEnvId = useSimStore((s) => s.selectedEnvironmentId);
  const selectEnvironment = useSimStore((s) => s.selectEnvironment);
  const launchFlight = useSimStore((s) => s.launchFlight);
  const [mode, setMode] = useState<StartMode>('airborne');

  return (
    <PageShell
      title="World Explorer"
      subtitle="Select from 15 procedurally generated geographic environments for free non-combat exploration."
      icon={Globe}
    >
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-slate-300">Departure Mode:</span>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['runway-ready', 'Runway Takeoff'],
              ['airborne', 'Airborne'],
              ['above-clouds', 'Above Clouds'],
              ['mountain-explore', 'Mountain Explore'],
            ] as Array<[StartMode, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-xl ${
                mode === m ? 'bg-cyan-500/30 border border-cyan-400 text-white' : 'bg-slate-900 text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {WORLD_ENVIRONMENTS.map((env) => {
          const active = env.id === selectedEnvId;
          return (
            <div
              key={env.id}
              className={`glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                active ? 'border-cyan-400/70' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-bold text-white">{env.name}</h2>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300">
                    {env.defaultWeather}
                  </span>
                </div>
                <div className="text-[11px] text-emerald-300/90 mt-1">{env.inspiration}</div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">{env.description}</p>
                <p className="text-[10px] text-slate-500 mt-2 italic">{env.fictionalNote}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <span className="text-[10px] font-mono-tech text-slate-400">
                  Base {env.baseElevation}m · POIs {env.pois.length}
                </span>
                <button
                  onClick={() => {
                    selectEnvironment(env.id, true);
                    launchFlight({ environmentId: env.id, startMode: mode, weather: env.defaultWeather, timeOfDay: env.defaultTimeOfDay });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1"
                >
                  <PlaneTakeoff className="w-3.5 h-3.5" /> Explore
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </PageShell>
  );
}

// ==================== AIRCRAFT ENCYCLOPEDIA ====================
export function EncyclopediaUI() {
  const selectAircraft = useSimStore((s) => s.selectAircraft);
  const setScreen = useSimStore((s) => s.setScreen);
  const [country, setCountry] = useState<string>('All');
  const [status, setStatus] = useState<string>('All');
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    return AIRCRAFT_CATALOG.filter((a) => {
      if (country !== 'All' && a.country !== country) return false;
      if (status !== 'All' && a.status !== status) return false;
      if (query.trim() && !a.name.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [country, status, query]);

  return (
    <PageShell
      title="Aircraft Encyclopedia"
      subtitle={`Comprehensive public aviation reference across ${AIRCRAFT_CATALOG.length} global fighter & trainer programs.`}
      icon={BookOpen}
    >
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search aircraft..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white outline-none"
          />
        </div>
        <select value={country} onChange={(e) => setCountry(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-200">
          <option value="All">All Countries</option>
          {AIRCRAFT_COUNTRIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-slate-200">
          <option value="All">All Statuses</option>
          <option value="Operational">Operational</option>
          <option value="Retired">Retired</option>
          <option value="Prototype / Demonstrator">Prototype / Demonstrator</option>
          <option value="Under Development">Under Development</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {items.map((a) => (
          <div key={a.id} className="glass-panel rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-cyan-300">
                  {a.country} · {a.generation} · {a.role}
                </div>
                <h3 className="font-display text-base font-bold text-white">{a.name}</h3>
                <div className="text-[11px] text-slate-400">{a.manufacturer} · First flight: {a.firstFlight}</div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] text-emerald-300">
                {a.status}
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed">{a.historicalBackground}</p>
            <div className="text-[11px] text-slate-400">{a.dimensions} · {a.speedInfo}</div>
            <div className="flex justify-end pt-1">
              <button
                onClick={() => {
                  selectAircraft(a.id);
                  setScreen('hangar');
                }}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30"
              >
                Inspect in Hangar →
              </button>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  );
}

// ==================== FLIGHT ACADEMY ====================
function AcademyDiagram({ type }: { type: AcademyLesson['diagramType'] }) {
  return (
    <svg viewBox="0 0 360 150" className="w-full h-36 bg-slate-950/80 rounded-xl border border-slate-800 p-2">
      <rect x="0" y="0" width="360" height="150" fill="transparent" />
      {type === 'four-forces' && (
        <>
          <polygon points="130,75 210,65 235,75 210,85" fill="#38bdf8" />
          <line x1="180" y1="68" x2="180" y2="18" stroke="#22c55e" strokeWidth="3" />
          <text x="188" y="28" fill="#22c55e" fontSize="12" fontFamily="monospace">LIFT ↑</text>
          <line x1="180" y1="84" x2="180" y2="136" stroke="#f59e0b" strokeWidth="3" />
          <text x="188" y="134" fill="#f59e0b" fontSize="12" fontFamily="monospace">WEIGHT ↓</text>
          <line x1="235" y1="75" x2="315" y2="75" stroke="#22d3ee" strokeWidth="3" />
          <text x="255" y="64" fill="#22d3ee" fontSize="12" fontFamily="monospace">THRUST →</text>
          <line x1="130" y1="75" x2="55" y2="75" stroke="#ef4444" strokeWidth="3" />
          <text x="45" y="64" fill="#ef4444" fontSize="12" fontFamily="monospace">← DRAG</text>
        </>
      )}
      {type !== 'four-forces' && (
        <>
          <path d="M 40 90 Q 180 25 320 90" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="5 4" />
          <polygon points="150,72 215,58 232,68 205,82" fill="#22d3ee" />
          <text x="22" y="28" fill="#94a3b8" fontSize="11" fontFamily="monospace">
            INTERACTIVE AERODYNAMIC PROFILE · {type.toUpperCase()}
          </text>
          <text x="22" y="134" fill="#34d399" fontSize="11" fontFamily="monospace">
            Launch guided demo sortie below to experiment in real time
          </text>
        </>
      )}
    </svg>
  );
}

export function AcademyUI() {
  const journal = useSimStore((s) => s.journal);
  const completeLesson = useSimStore((s) => s.completeLesson);
  const launchFlight = useSimStore((s) => s.launchFlight);
  const [activeLesson, setActiveLesson] = useState(ACADEMY_LESSONS[0]);

  return (
    <PageShell
      title="Flight Academy"
      subtitle="Learn aerodynamics, flight instruments, stalls, navigation & supersonic concepts through interactive experimentation."
      icon={GraduationCap}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-3 space-y-1.5 max-h-[72vh] overflow-y-auto">
          {ACADEMY_LESSONS.map((l) => {
            const done = journal.completedLessons.includes(l.id);
            const selected = activeLesson.id === l.id;
            return (
              <button
                key={l.id}
                onClick={() => setActiveLesson(l)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs flex items-center justify-between ${
                  selected ? 'bg-cyan-500/20 border border-cyan-400/60 text-white' : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div>
                  <div className="font-semibold">{l.title}</div>
                  <div className="text-[10px] text-slate-400">{l.category} · {l.durationMin} min</div>
                </div>
                {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-2 glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <div className="text-xs text-cyan-300 uppercase tracking-widest">{activeLesson.category}</div>
            <h2 className="font-display text-xl font-bold text-white mt-0.5">{activeLesson.title}</h2>
            <p className="text-sm text-slate-300 mt-2">{activeLesson.summary}</p>
          </div>

          <AcademyDiagram type={activeLesson.diagramType} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeLesson.concepts.map((c) => (
              <div key={c.heading} className="bg-slate-900/70 border border-slate-800 rounded-xl p-3">
                <div className="font-semibold text-cyan-300 text-xs">{c.heading}</div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{c.explanation}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              onClick={() => {
                completeLesson(activeLesson.id);
                launchFlight({
                  environmentId: activeLesson.demoRegionId,
                  startMode: activeLesson.demoStartMode,
                });
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <PlaneTakeoff className="w-4 h-4" /> Launch Guided Demo Sortie
            </button>
            <button
              onClick={() => completeLesson(activeLesson.id)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" /> Mark Lesson Completed
            </button>
          </div>
        </div>
      </div>
    </PageShell>
  );
}

// ==================== FLIGHT CHALLENGES ====================
export function ChallengesUI() {
  const journal = useSimStore((s) => s.journal);
  const launchFlight = useSimStore((s) => s.launchFlight);

  return (
    <PageShell
      title="Peaceful Flight Challenges"
      subtitle="Skill-based non-combat aviation challenges graded on smoothness, stability & completion."
      icon={Trophy}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {FLIGHT_CHALLENGES.map((ch) => {
          const best = journal.completedChallenges[ch.id];
          return (
            <div key={ch.id} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-wider text-cyan-300">{ch.regionId}</span>
                  {best !== undefined && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono-tech">
                      BEST {best}/100
                    </span>
                  )}
                </div>
                <h3 className="font-display text-sm font-bold text-white mt-1">{ch.title}</h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{ch.subtitle}</p>
                <div className="mt-2 bg-slate-900/80 rounded-xl p-2 text-[11px] text-amber-200 border border-slate-800">
                  Goal: {ch.goalDescription}
                </div>
              </div>
              <button
                onClick={() =>
                  launchFlight({
                    aircraftId: ch.recommendedAircraftId,
                    environmentId: ch.regionId,
                    startMode: ch.startMode,
                    weather: ch.weather,
                    timeOfDay: ch.timeOfDay,
                    challengeId: ch.id,
                  })
                }
                className="w-full py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" /> Start Challenge
              </button>
            </div>
          );
        })}
      </div>
    </PageShell>
  );
}

// ==================== CONTROLLER CALIBRATION ====================
export function ControllerCalibrationUI() {
  const [pads, setPads] = useState<Gamepad[]>([]);
  const [cfg, setCfg] = useState({ ...inputManager.config });
  const [rebinding, setRebinding] = useState<KeyAction | null>(null);
  const [bindings, setBindings] = useState({ ...inputManager.bindings });

  useEffect(() => {
    const id = setInterval(() => {
      setPads(inputManager.getConnectedGamepads().map((p) => p));
    }, 60);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!rebinding) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      inputManager.bindings[rebinding] = e.code;
      setBindings({ ...inputManager.bindings });
      setRebinding(null);
    };
    window.addEventListener('keydown', onKey, { once: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [rebinding]);

  const updateCfg = <K extends keyof typeof cfg>(k: K, v: (typeof cfg)[K]) => {
    inputManager.config[k] = v;
    setCfg({ ...inputManager.config });
  };

  return (
    <PageShell
      title="Hardware Controllers & Key Bindings"
      subtitle="Live Gamepad API calibration for HOTAS, USB joysticks, rudder pedals, mouse flight & keyboard."
      icon={Gamepad2}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="glass-panel rounded-2xl p-4 space-y-4">
          <h2 className="font-display text-sm font-bold text-cyan-300">Live Gamepad / HOTAS Monitor</h2>
          {pads.length === 0 ? (
            <div className="bg-slate-900/70 rounded-xl p-4 text-slate-400">
              No external USB controller detected yet. Plug in a joystick, HOTAS, or gamepad and move any axis or button to wake it up. Keyboard & mouse always work seamlessly!
            </div>
          ) : (
            pads.map((p) => (
              <div key={p.index} className="bg-slate-900/70 rounded-xl p-3 space-y-2">
                <div className="font-semibold text-emerald-300">{p.id}</div>
                <div className="space-y-1">
                  {p.axes.map((ax, i) => (
                    <div key={i} className="flex items-center gap-2 font-mono-tech text-[11px]">
                      <span className="w-14 text-slate-400">AXIS {i}</span>
                      <div className="flex-1 h-2 bg-slate-800 rounded overflow-hidden relative">
                        <div
                          className="h-full bg-cyan-400"
                          style={{ width: `${Math.round(((ax + 1) / 2) * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right">{ax.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {p.buttons.map((b, i) => (
                    <span
                      key={i}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tech ${
                        b.pressed ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      B{i}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <label>
              <span className="text-slate-400">Deadzone ({cfg.deadzone.toFixed(2)})</span>
              <input type="range" min={0} max={0.3} step={0.01} value={cfg.deadzone} onChange={(e) => updateCfg('deadzone', parseFloat(e.target.value))} className="w-full accent-cyan-400" />
            </label>
            <label>
              <span className="text-slate-400">Sensitivity ({cfg.sensitivity.toFixed(2)}x)</span>
              <input type="range" min={0.4} max={2.0} step={0.05} value={cfg.sensitivity} onChange={(e) => updateCfg('sensitivity', parseFloat(e.target.value))} className="w-full accent-cyan-400" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['invertPitch', 'Invert Pitch Axis'],
                ['invertRoll', 'Invert Roll Axis'],
                ['invertYaw', 'Invert Yaw Axis'],
                ['invertThrottle', 'Invert Throttle Axis'],
                ['mouseFlightEnabled', 'Enable Mouse Yoke Flight'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 bg-slate-900/70 px-2.5 py-2 rounded-lg cursor-pointer">
                <input type="checkbox" checked={cfg[k]} onChange={(e) => updateCfg(k, e.target.checked)} className="accent-cyan-400" />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-cyan-300">Keyboard Bindings</h2>
            <button
              onClick={() => {
                Object.assign(inputManager.bindings, {
                  pitchDown: 'KeyW',
                  pitchUp: 'KeyS',
                  rollLeft: 'KeyA',
                  rollRight: 'KeyD',
                  yawLeft: 'KeyQ',
                  yawRight: 'KeyE',
                  throttleUp: 'ShiftLeft',
                  throttleDown: 'ControlLeft',
                  toggleGear: 'KeyG',
                  toggleAirbrake: 'KeyB',
                  toggleFlaps: 'KeyF',
                  toggleLights: 'KeyL',
                  cycleCamera: 'KeyC',
                  resetView: 'KeyV',
                  toggleHud: 'KeyH',
                  toggleMap: 'KeyM',
                  togglePause: 'KeyP',
                  openSettings: 'Escape',
                });
                setBindings({ ...inputManager.bindings });
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[54vh] overflow-y-auto pr-1">
            {(Object.keys(bindings) as KeyAction[]).map((action) => (
              <button
                key={action}
                onClick={() => setRebinding(action)}
                className="flex items-center justify-between bg-slate-900/70 hover:bg-slate-800 px-3 py-2 rounded-xl border border-slate-800"
              >
                <span className="capitalize text-slate-300">{action.replace(/([A-Z])/g, ' $1')}</span>
                <span className="font-mono-tech text-cyan-300">
                  {rebinding === action ? 'PRESS KEY...' : bindings[action]}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}

// ==================== FLIGHT JOURNAL ====================
export function JournalUI() {
  const journal = useSimStore((s) => s.journal);
  const resetJournal = useSimStore((s) => s.resetJournal);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(journal, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pd-aeroverse-flight-journal.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PageShell
      title="Personal Flight Journal & Achievements"
      subtitle="Stored locally in your browser without requiring an account."
      icon={Award}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {[
          ['Total Sorties', String(journal.totalFlights)],
          ['Flight Duration', `${Math.floor(journal.totalDurationSec / 60)}m ${journal.totalDurationSec % 60}s`],
          ['Distance Flown', `${journal.totalDistanceKm.toFixed(1)} km`],
          ['Max Speed / Alt', `M ${journal.maxMach} · ${journal.maxAltitudeM} m`],
          ['Aircraft Flown', `${journal.aircraftFlown.length} / ${AIRCRAFT_CATALOG.length}`],
          ['Countries Explored', `${journal.countriesExplored.length} / ${AIRCRAFT_COUNTRIES.length}`],
          ['Regions Visited', `${journal.environmentsVisited.length} / ${WORLD_ENVIRONMENTS.length}`],
          ['Smooth Landings', String(journal.successfulLandings)],
        ].map(([label, val]) => (
          <div key={label} className="glass-panel rounded-2xl p-3.5">
            <div className="text-[10px] uppercase text-slate-400">{label}</div>
            <div className="font-display text-lg font-bold text-cyan-300 mt-1">{val}</div>
          </div>
        ))}
      </div>

      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-white">Aviation Achievements</h2>
          <div className="flex gap-2 text-xs">
            <button onClick={exportJson} className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <button onClick={resetJournal} className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 flex items-center gap-1.5">
              <Trash2 className="w-3.5 h-3.5" /> Reset Log
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = journal.unlockedAchievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-xl p-3 border ${
                  unlocked ? 'bg-emerald-500/15 border-emerald-400/50 text-white' : 'bg-slate-900/50 border-slate-800 text-slate-500'
                }`}
              >
                <div className="font-semibold flex items-center justify-between">
                  <span>{ach.title}</span>
                  {unlocked && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                </div>
                <p className="text-[11px] mt-1 opacity-85">{ach.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </PageShell>
  );
}

// ==================== ABOUT ====================
export function AboutUI() {
  return (
    <PageShell
      title="About PD AeroVerse"
      subtitle="Experience the skies. Command the cockpit. Explore the world."
      icon={Info}
    >
      <div className="glass-panel rounded-2xl p-6 space-y-4 text-sm text-slate-300">
        <BrandingBadge variant="full" />
        <p className="leading-relaxed">
          <strong>PD AeroVerse – Fighter Jet Simulator</strong> is an educational, non-combat, interactive 3D browser flight simulator built with React, TypeScript, Three.js, React Three Fiber, Zustand, Web Audio API, and the Gamepad API.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-1.5">
            <div className="font-display font-bold text-cyan-300">Educational Scope & Accuracy</div>
            <p className="text-slate-300 leading-relaxed">
              This simulator is designed strictly for aviation education, aerodynamics exploration, aerobatics, and scenic world flight. It uses simplified educational flight models and conceptual cockpit/airframe representations derived from publicly available information rather than certified military training data.
            </p>
          </div>
          <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-1.5">
            <div className="font-display font-bold text-emerald-300">Personal Branding Assets</div>
            <p className="text-slate-300 leading-relaxed">
              To display your custom logo and signature image files natively across the loading screen, main menu, hangar, settings, about page, and Photo Mode watermark, place them at <code className="text-cyan-300">public/branding/logo.png</code> and <code className="text-cyan-300">public/branding/signature.png</code> (or upload them in chat so they can be bundled directly).
            </p>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
