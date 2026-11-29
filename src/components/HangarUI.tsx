import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Columns,
  DoorOpen,
  Flame,
  Info,
  PlaneTakeoff,
  Search,
  Volume2,
  Wrench,
} from 'lucide-react';
import { AIRCRAFT_CATALOG, AIRCRAFT_COUNTRIES, getAircraftById } from '../data/aircraftCatalog';
import { useSimStore } from '../state/useSimStore';
import { AircraftGeneration } from '../types/simulator';
import { BrandingBadge } from './BrandingAssets';

const GENERATIONS: Array<AircraftGeneration | 'All'> = [
  'All',
  '1st Gen',
  '2nd Gen',
  '3rd Gen',
  '4th Gen',
  '4.5 Gen',
  '5th Gen',
  '6th Gen Concept',
];

export function HangarUI() {
  const selectedAircraftId = useSimStore((s) => s.selectedAircraftId);
  const selectedLiveryIndex = useSimStore((s) => s.selectedLiveryIndex);
  const compareAircraftId = useSimStore((s) => s.compareAircraftId);

  const canopyOpen = useSimStore((s) => s.hangarCanopyOpen);
  const gearDown = useSimStore((s) => s.hangarGearDown);
  const flapsDown = useSimStore((s) => s.hangarFlapsDown);
  const engineTest = useSimStore((s) => s.hangarEngineTest);
  const doorOpen = useSimStore((s) => s.hangarDoorOpen);

  const selectAircraft = useSimStore((s) => s.selectAircraft);
  const setCompareAircraft = useSimStore((s) => s.setCompareAircraft);
  const setSetting = useSimStore((s) => s.setSetting);
  const setScreen = useSimStore((s) => s.setScreen);
  const launchFlight = useSimStore((s) => s.launchFlight);

  const [countryFilter, setCountryFilter] = useState<string>('All');
  const [genFilter, setGenFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [showInfo, setShowInfo] = useState(true);

  const aircraft = getAircraftById(selectedAircraftId);
  const compareAircraft = compareAircraftId ? getAircraftById(compareAircraftId) : null;

  const filtered = useMemo(() => {
    return AIRCRAFT_CATALOG.filter((a) => {
      if (countryFilter !== 'All' && a.country !== countryFilter) return false;
      if (genFilter !== 'All' && a.generation !== genFilter) return false;
      if (query.trim() && !a.name.toLowerCase().includes(query.toLowerCase()) && !a.manufacturer.toLowerCase().includes(query.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [countryFilter, genFilter, query]);

  const speakPronunciation = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 glass-panel rounded-2xl px-3 py-2">
          <button
            onClick={() => setScreen('menu')}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Menu
          </button>
          <BrandingBadge variant="compact" />
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 glass-panel rounded-2xl px-3 py-2 text-xs">
          <button
            onClick={() => setSetting('hangarCanopyOpen', !canopyOpen)}
            className={`px-2.5 py-1.5 rounded-xl ${canopyOpen ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40' : 'bg-slate-800 text-slate-300'}`}
          >
            Canopy: {canopyOpen ? 'Open' : 'Closed'}
          </button>
          <button
            onClick={() => setSetting('hangarGearDown', !gearDown)}
            className={`px-2.5 py-1.5 rounded-xl ${gearDown ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40' : 'bg-slate-800 text-slate-300'}`}
          >
            Gear: {gearDown ? 'Down' : 'Retracted'}
          </button>
          <button
            onClick={() => setSetting('hangarFlapsDown', !flapsDown)}
            className={`px-2.5 py-1.5 rounded-xl ${flapsDown ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40' : 'bg-slate-800 text-slate-300'}`}
          >
            Flaps: {flapsDown ? 'Deployed' : 'Clean'}
          </button>
          <button
            onClick={() => setSetting('hangarEngineTest', !engineTest)}
            className={`px-2.5 py-1.5 rounded-xl flex items-center gap-1 ${engineTest ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40' : 'bg-slate-800 text-slate-300'}`}
          >
            <Flame className="w-3.5 h-3.5" /> Engine & Surfaces Test
          </button>
          <button
            onClick={() => setSetting('hangarDoorOpen', !doorOpen)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 flex items-center gap-1"
          >
            <DoorOpen className="w-3.5 h-3.5" /> Doors
          </button>
          <button
            onClick={() => setShowInfo((v) => !v)}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-cyan-300 flex items-center gap-1"
          >
            <Info className="w-3.5 h-3.5" /> {showInfo ? 'Hide Specs' : 'Show Specs'}
          </button>
        </div>
      </div>

      {/* Main Middle Layout: Left Browser + Right Info Panel */}
      <div className="flex-1 my-3 flex flex-col lg:flex-row justify-between gap-3 overflow-hidden">
        {/* Left Aircraft Catalog Browser */}
        <div className="pointer-events-auto glass-panel rounded-2xl w-full lg:w-80 p-3 flex flex-col gap-2.5 max-h-[38vh] lg:max-h-full">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search 80+ global fighters..."
              className="w-full bg-slate-900/80 border border-slate-700/70 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-xs">
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="bg-slate-900/90 border border-slate-700/70 rounded-lg px-2 py-1 text-slate-200 outline-none"
            >
              <option value="All">All Countries ({AIRCRAFT_CATALOG.length})</option>
              {AIRCRAFT_COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={genFilter}
              onChange={(e) => setGenFilter(e.target.value)}
              className="bg-slate-900/90 border border-slate-700/70 rounded-lg px-2 py-1 text-slate-200 outline-none"
            >
              {GENERATIONS.map((g) => (
                <option key={g} value={g}>
                  {g === 'All' ? 'All Generations' : g}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {filtered.map((item) => {
              const active = item.id === selectedAircraftId;
              return (
                <button
                  key={item.id}
                  onClick={() => selectAircraft(item.id, 0)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition flex items-center justify-between ${
                    active
                      ? 'bg-cyan-500/20 border border-cyan-400/60 text-white'
                      : 'bg-slate-900/50 hover:bg-slate-800/80 border border-transparent text-slate-300'
                  }`}
                >
                  <div>
                    <div className="font-semibold">{item.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {item.country} · {item.generation} · {item.status}
                    </div>
                  </div>
                  {item.featuredModel && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">PRIORITY</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Info & Comparison Panel */}
        {showInfo && (
          <div className="pointer-events-auto glass-panel rounded-2xl w-full lg:w-96 p-4 overflow-y-auto max-h-[42vh] lg:max-h-full space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-cyan-300 font-semibold">
                  {aircraft.country} · {aircraft.generation}
                </div>
                <h2 className="font-display text-lg font-bold text-white leading-tight">{aircraft.name}</h2>
                <div className="flex items-center gap-1.5 mt-1 text-slate-400">
                  <span className="italic">{aircraft.pronunciation}</span>
                  <button
                    onClick={() => speakPronunciation(aircraft.name)}
                    className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300"
                    title="Hear pronunciation"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] text-emerald-300 whitespace-nowrap">
                {aircraft.status}
              </span>
            </div>

            {/* Livery Selector */}
            <div>
              <div className="text-[10px] uppercase text-slate-400 mb-1">Liveries</div>
              <div className="flex flex-wrap gap-1.5">
                {aircraft.liveries.map((liv, idx) => (
                  <button
                    key={liv.id}
                    onClick={() => selectAircraft(aircraft.id, idx)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1.5 ${
                      idx === selectedLiveryIndex
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-slate-900/70 text-slate-300'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: liv.primary }} />
                    {liv.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Side-by-Side Hangar Comparison */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                  <Columns className="w-3.5 h-3.5 text-cyan-400" /> Compare Side by Side
                </span>
                {compareAircraftId && (
                  <button onClick={() => setCompareAircraft(null)} className="text-[10px] text-rose-300">
                    Clear
                  </button>
                )}
              </div>
              <select
                value={compareAircraftId ?? ''}
                onChange={(e) => setCompareAircraft(e.target.value || null)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200"
              >
                <option value="">None (Single aircraft display)</option>
                {AIRCRAFT_CATALOG.filter((a) => a.id !== aircraft.id).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.country})
                  </option>
                ))}
              </select>
              {compareAircraft && (
                <div className="mt-2 text-[11px] text-slate-300 grid grid-cols-2 gap-2 border-t border-slate-800 pt-2">
                  <div>
                    <div className="text-cyan-300 font-semibold">{aircraft.name}</div>
                    <div>Mach {aircraft.aero.maxSpeedMach} · {aircraft.role}</div>
                  </div>
                  <div>
                    <div className="text-emerald-300 font-semibold">{compareAircraft.name}</div>
                    <div>Mach {compareAircraft.aero.maxSpeedMach} · {compareAircraft.role}</div>
                  </div>
                </div>
              )}
            </div>

            {/* Specifications */}
            <div className="space-y-1.5 text-[11px]">
              <div><span className="text-slate-400">Manufacturer:</span> <span className="text-slate-200">{aircraft.manufacturer}</span></div>
              <div><span className="text-slate-400">Category:</span> <span className="text-slate-200">{aircraft.role}</span></div>
              <div><span className="text-slate-400">First Flight:</span> <span className="text-slate-200">{aircraft.firstFlight}</span></div>
              <div><span className="text-slate-400">Dimensions:</span> <span className="text-slate-200">{aircraft.dimensions}</span></div>
              <div><span className="text-slate-400">Speed:</span> <span className="text-slate-200">{aircraft.speedInfo}</span></div>
              <div><span className="text-slate-400">Ceiling:</span> <span className="text-slate-200">{aircraft.altitudeInfo}</span></div>
              <div><span className="text-slate-400">Propulsion:</span> <span className="text-slate-200">{aircraft.engineType}</span></div>
            </div>

            <div className="bg-amber-500/10 border border-amber-400/30 rounded-xl p-2 text-[11px] text-amber-200 flex gap-2">
              <Wrench className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Cockpit & Model Representation: </span>
                {aircraft.cockpitNote}
              </div>
            </div>

            <div>
              <div className="text-[10px] uppercase text-slate-400 mb-1">Historical Background</div>
              <p className="text-slate-300 leading-relaxed">{aircraft.historicalBackground}</p>
            </div>

            <div>
              <div className="text-[10px] uppercase text-slate-400 mb-1">Aviation Facts</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-300">
                {aircraft.facts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>

            <div className="text-[10px] text-slate-500">
              Sources: {aircraft.sources.join(' · ')}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Launch Action */}
      <div className="flex items-center justify-between gap-2">
        <div className="hidden sm:block glass-panel-subtle rounded-xl px-3 py-1.5 text-[11px] text-slate-400">
          Drag to orbit · Scroll to zoom · Right-drag to pan walk-around
        </div>
        <div className="pointer-events-auto flex items-center gap-2 ml-auto">
          <button
            onClick={() => launchFlight({ startMode: 'runway-ready' })}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-display font-bold text-xs tracking-wider flex items-center gap-2 shadow-lg shadow-cyan-500/25"
          >
            <PlaneTakeoff className="w-4 h-4" />
            ENTER COCKPIT & FLY
          </button>
        </div>
      </div>
    </div>
  );
}
