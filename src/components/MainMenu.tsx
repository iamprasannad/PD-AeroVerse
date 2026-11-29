import {
  Award,
  BookOpen,
  Camera,
  Compass,
  Gamepad2,
  Globe,
  GraduationCap,
  Info,
  Plane,
  Settings,
  Sparkles,
  Trophy,
  Warehouse,
} from 'lucide-react';
import { getAircraftById } from '../data/aircraftCatalog';
import { getEnvironmentById } from '../data/environments';
import { useSimStore } from '../state/useSimStore';
import { BrandingBadge } from './BrandingAssets';

export function MainMenu() {
  const selectedAircraftId = useSimStore((s) => s.selectedAircraftId);
  const selectedEnvironmentId = useSimStore((s) => s.selectedEnvironmentId);
  const setScreen = useSimStore((s) => s.setScreen);
  const setSetting = useSimStore((s) => s.setSetting);
  const launchFlight = useSimStore((s) => s.launchFlight);
  const setPhotoMode = useSimStore((s) => s.setPhotoMode);

  const aircraft = getAircraftById(selectedAircraftId);
  const env = getEnvironmentById(selectedEnvironmentId);

  const menuCards = [
    {
      title: 'Start Flight',
      desc: 'Take command of the cockpit on the active runway or airborne.',
      icon: Plane,
      primary: true,
      action: () => launchFlight({ startMode: 'runway-ready' }),
    },
    {
      title: 'Free Flight',
      desc: 'Launch directly into open skies for pure aerobatics & exploration.',
      icon: Sparkles,
      action: () => launchFlight({ startMode: 'airborne' }),
    },
    {
      title: 'Aircraft Hangar',
      desc: 'Inspect 80+ global fighters, open canopies, gear & liveries in 3D.',
      icon: Warehouse,
      action: () => setScreen('hangar'),
    },
    {
      title: 'World Explorer',
      desc: 'Depart from 15 iconic landscapes from the Himalayas to Pacific carriers.',
      icon: Globe,
      action: () => setScreen('world'),
    },
    {
      title: 'Flight Academy',
      desc: 'Interactive aviation science lessons & guided demo sorties.',
      icon: GraduationCap,
      action: () => setScreen('academy'),
    },
    {
      title: 'Aircraft Encyclopedia',
      desc: 'Explore verified public histories, specs & classifications by country.',
      icon: BookOpen,
      action: () => setScreen('encyclopedia'),
    },
    {
      title: 'Flight Challenges',
      desc: 'Peaceful navigation, sunrise climbs, cloud runs & smooth landings.',
      icon: Trophy,
      action: () => setScreen('challenges'),
    },
    {
      title: 'Photo Mode',
      desc: 'Launch airborne with cinematic camera controls, grading & watermark.',
      icon: Camera,
      action: () => {
        launchFlight({ startMode: 'above-clouds' });
        setPhotoMode({ active: true });
      },
    },
    {
      title: 'Flight Journal',
      desc: 'Track hours flown, distance, aircraft explored & achievements.',
      icon: Award,
      action: () => setScreen('journal'),
    },
    {
      title: 'Controller Calibration',
      desc: 'Configure HOTAS, USB joysticks, gamepads, axes & key bindings.',
      icon: Gamepad2,
      action: () => setScreen('calibration'),
    },
    {
      title: 'Settings',
      desc: 'Tune weather, 24h time, graphics presets, audio & simulation realism.',
      icon: Settings,
      action: () => setSetting('settingsOpen', true),
    },
    {
      title: 'About PD AeroVerse',
      desc: 'Project mission, educational scope, branding & technical credits.',
      icon: Info,
      action: () => setScreen('about'),
    },
  ];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 overflow-y-auto bg-gradient-to-br from-slate-950/75 via-slate-900/55 to-cyan-950/45 backdrop-blur-[3px]">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <BrandingBadge variant="full" />
        <div className="glass-panel rounded-2xl px-4 py-2.5 flex items-center gap-4 text-xs">
          <div>
            <div className="text-slate-400 uppercase tracking-wider text-[10px]">Active Aircraft</div>
            <div className="font-semibold text-cyan-300">{aircraft.name}</div>
          </div>
          <div className="h-6 w-px bg-slate-700" />
          <div>
            <div className="text-slate-400 uppercase tracking-wider text-[10px]">Airspace Region</div>
            <div className="font-semibold text-emerald-300">{env.name}</div>
          </div>
        </div>
      </div>

      {/* Center Tagline & Menu Grid */}
      <div className="my-6 max-w-6xl w-full mx-auto">
        <div className="mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs mb-2">
            <Compass className="w-3.5 h-3.5" />
            <span>Educational Non-Combat 3D Aviation Simulator</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            PD AeroVerse
          </h1>
          <p className="text-slate-300 text-sm sm:text-base mt-1.5">
            Experience the skies. Command the cockpit. Explore the world.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {menuCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                onClick={card.action}
                className={`text-left rounded-2xl p-4 transition-all duration-200 group ${
                  card.primary
                    ? 'bg-gradient-to-br from-cyan-500/30 to-emerald-500/20 border border-cyan-400/60 hover:border-cyan-300 shadow-lg shadow-cyan-950/50'
                    : 'glass-panel hover:border-cyan-400/50'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`p-2 rounded-xl ${
                      card.primary ? 'bg-cyan-400/25 text-cyan-200' : 'bg-slate-800/80 text-cyan-400 group-hover:text-cyan-300'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] text-slate-400 group-hover:text-cyan-300 transition">Open →</span>
                </div>
                <div className="font-display text-sm font-bold text-white tracking-wide">{card.title}</div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{card.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>Educational entertainment flight simulator — non-combat, simplified aerodynamics & avionics.</span>
        <span>Press F11 for immersive full-screen mode</span>
      </div>
    </div>
  );
}
