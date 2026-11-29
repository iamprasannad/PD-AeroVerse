import { useEffect, useRef, useState } from 'react';
import { Compass, Plus, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getEnvironmentById } from '../data/environments';
import { sampleTerrainHeight } from '../engine/terrainGenerator';
import { useSimStore } from '../state/useSimStore';

export function FlightMap({ compact = false }: { compact?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const envId = useSimStore((s) => s.selectedEnvironmentId);
  const telemetry = useSimStore((s) => s.telemetry);
  const waypoints = useSimStore((s) => s.waypoints);
  const addWaypoint = useSimStore((s) => s.addWaypoint);
  const clearWaypoints = useSimStore((s) => s.clearWaypoints);
  const setSetting = useSimStore((s) => s.setSetting);

  const env = getEnvironmentById(envId);
  const [zoom, setZoom] = useState(compact ? 0.014 : 0.022);
  const [pan, setPan] = useState({ x: 0, z: 0 });
  const trailRef = useRef<Array<{ x: number; z: number }>>([]);

  useEffect(() => {
    const last = trailRef.current[trailRef.current.length - 1];
    if (!last || Math.hypot(telemetry.x - last.x, telemetry.z - last.z) > 120) {
      trailRef.current.push({ x: telemetry.x, z: telemetry.z });
      if (trailRef.current.length > 200) trailRef.current.shift();
    }
  }, [telemetry.x, telemetry.z]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = compact ? telemetry.x : pan.x + telemetry.x;
    const cz = compact ? telemetry.z : pan.z + telemetry.z;

    ctx.fillStyle = '#060c14';
    ctx.fillRect(0, 0, w, h);

    // Terrain elevation shading grid
    const step = compact ? 10 : 8;
    for (let py = 0; py < h; py += step) {
      for (let px = 0; px < w; px += step) {
        const wx = cx + (px - w / 2) / zoom;
        const wz = cz + (py - h / 2) / zoom;
        const elev = sampleTerrainHeight(wx, wz, env);
        if (elev <= env.waterLevel) {
          ctx.fillStyle = '#0d3b59';
        } else if (elev >= env.snowLine) {
          ctx.fillStyle = '#94a3b8';
        } else {
          const t = Math.max(0, Math.min(1, (elev - env.waterLevel) / 2600));
          const shade = Math.round(35 + t * 90);
          ctx.fillStyle = `rgb(${Math.round(shade * 0.65)}, ${shade}, ${Math.round(shade * 0.72)})`;
        }
        ctx.fillRect(px, py, step, step);
      }
    }

    const toScreen = (wx: number, wz: number) => ({
      sx: w / 2 + (wx - cx) * zoom,
      sy: h / 2 + (wz - cz) * zoom,
    });

    // Travelled route breadcrumb
    if (trailRef.current.length > 1) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      trailRef.current.forEach((pt, idx) => {
        const { sx, sy } = toScreen(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    }

    // POIs (Airports, Peaks, Cities, Carriers)
    env.pois.forEach((poi) => {
      const { sx, sy } = toScreen(poi.x, poi.z);
      ctx.fillStyle = poi.kind === 'airport' ? '#22c55e' : poi.kind === 'carrier' ? '#38bdf8' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(sx, sy, compact ? 3 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (!compact) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '10px monospace';
        ctx.fillText(poi.name, sx + 7, sy + 3);
      }
    });

    // User Waypoints
    waypoints.forEach((wp, idx) => {
      const { sx, sy } = toScreen(wp.x, wp.z);
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.stroke();
      if (!compact) {
        ctx.fillStyle = '#fbcfe8';
        ctx.font = '10px monospace';
        ctx.fillText(`WP${idx + 1}`, sx + 7, sy + 3);
      }
    });

    // Aircraft Arrow
    const ac = toScreen(telemetry.x, telemetry.z);
    ctx.save();
    ctx.translate(ac.sx, ac.sy);
    ctx.rotate((telemetry.headingDeg * Math.PI) / 180);
    ctx.fillStyle = '#22ff88';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [telemetry.x, telemetry.z, telemetry.headingDeg, env, zoom, pan, waypoints, compact]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (compact) {
      setSetting('mapOpen', true);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cx = pan.x + telemetry.x;
    const cz = pan.z + telemetry.z;
    const wx = cx + (px - rect.width / 2) / zoom;
    const wz = cz + (py - rect.height / 2) / zoom;
    addWaypoint({
      id: `wp-${Date.now()}`,
      name: `Waypoint ${waypoints.length + 1}`,
      x: Math.round(wx),
      z: Math.round(wz),
    });
  };

  if (compact) {
    return (
      <div
        onClick={() => setSetting('mapOpen', true)}
        className="glass-panel rounded-xl p-1.5 cursor-pointer border border-cyan-400/30 hover:border-cyan-400/70 transition"
        title="Click to expand Flight Map (M)"
      >
        <canvas ref={canvasRef} width={168} height={132} className="rounded-lg block" />
        <div className="text-[10px] font-mono-tech text-cyan-300 text-center mt-1">NAV RADAR · M</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4">
      <div className="glass-panel rounded-2xl w-full max-w-4xl p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="font-display text-sm font-bold text-white tracking-wider">INTERACTIVE FLIGHT MAP — {env.name}</h3>
              <p className="text-xs text-slate-400">Click anywhere on the map to place a navigation waypoint.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setZoom((z) => Math.min(0.08, z * 1.35))} className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700">
              <ZoomIn className="w-4 h-4" />
            </button>
            <button onClick={() => setZoom((z) => Math.max(0.005, z / 1.35))} className="p-1.5 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700">
              <ZoomOut className="w-4 h-4" />
            </button>
            <button onClick={() => setPan({ x: 0, z: 0 })} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-cyan-300">
              Center Jet
            </button>
            <button onClick={clearWaypoints} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-rose-300 flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Clear WPs
            </button>
            <button onClick={() => setSetting('mapOpen', false)} className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative flex justify-center bg-slate-950 rounded-xl overflow-hidden border border-slate-800">
          <canvas
            ref={canvasRef}
            width={760}
            height={440}
            onClick={handleCanvasClick}
            className="w-full h-auto cursor-crosshair"
          />
          <div className="absolute bottom-2 left-2 bg-slate-950/80 rounded-lg px-2.5 py-1 text-[11px] font-mono-tech text-slate-300 flex gap-3">
            <span className="text-emerald-400">● Airport</span>
            <span className="text-amber-400">● Peak / Landmark</span>
            <span className="text-sky-400">● Carrier</span>
            <span className="text-pink-400 flex items-center gap-1"><Plus className="w-3 h-3" /> Waypoints ({waypoints.length})</span>
          </div>
        </div>
      </div>
    </div>
  );
}
