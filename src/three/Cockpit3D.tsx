import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { audioEngine } from '../engine/audioEngine';
import { liveFlightRef, useSimStore } from '../state/useSimStore';
import { AircraftSpec } from '../types/simulator';

interface TooltipInfo {
  label: string;
  desc: string;
  pos: [number, number, number];
}

export function Cockpit3D({ aircraft }: { aircraft: AircraftSpec }) {
  const era = aircraft.cockpitEra;
  const isAnalog = era === 'analog-classic';
  const isPanoramic = era === 'panoramic-5gen';
  const isSideStick =
    aircraft.id.includes('f16') ||
    aircraft.id.includes('rafale') ||
    aircraft.id.includes('f22') ||
    aircraft.id.includes('f35') ||
    aircraft.id.includes('fck1') ||
    isPanoramic;

  const hudVisible = useSimStore((s) => s.hudVisible);
  const cockpitBrightness = useSimStore((s) => s.cockpitBrightness);
  const showTooltips = useSimStore((s) => s.showTooltips);
  const weather = useSimStore((s) => s.weather);
  const toggleGear = useSimStore((s) => s.toggleGear);
  const toggleFlaps = useSimStore((s) => s.toggleFlaps);
  const toggleAirbrake = useSimStore((s) => s.toggleAirbrake);
  const toggleLights = useSimStore((s) => s.toggleLights);
  const toggleCanopy = useSimStore((s) => s.toggleCanopy);
  const toggleEngine = useSimStore((s) => s.toggleEngine);
  const setSetting = useSimStore((s) => s.setSetting);

  const [hoveredTip, setHoveredTip] = useState<TooltipInfo | null>(null);

  const stickRef = useRef<THREE.Group>(null);
  const throttleRef = useRef<THREE.Group>(null);
  const leftPedalRef = useRef<THREE.Mesh>(null);
  const rightPedalRef = useRef<THREE.Mesh>(null);
  const canopyArchRef = useRef<THREE.Group>(null);
  const gearLeverRef = useRef<THREE.Group>(null);

  // Offscreen canvases for crisp live 3D cockpit displays & collimated HUD
  const { mfdCanvas, mfdTex, hudCanvas, hudTex } = useMemo(() => {
    const mc = document.createElement('canvas');
    mc.width = 512;
    mc.height = 256;
    const mt = new THREE.CanvasTexture(mc);
    mt.colorSpace = THREE.SRGBColorSpace;

    const hc = document.createElement('canvas');
    hc.width = 256;
    hc.height = 256;
    const ht = new THREE.CanvasTexture(hc);
    ht.colorSpace = THREE.SRGBColorSpace;

    return { mfdCanvas: mc, mfdTex: mt, hudCanvas: hc, hudTex: ht };
  }, []);

  const lastDrawRef = useRef(0);

  useFrame(({ clock }) => {
    const f = liveFlightRef.current;

    // Animate flight stick, throttle, rudder pedals, canopy, gear lever
    if (stickRef.current) {
      stickRef.current.rotation.x = -f.elevatorInput * 0.28;
      stickRef.current.rotation.z = -f.aileronInput * 0.32;
    }
    if (throttleRef.current) {
      throttleRef.current.position.z = -0.34 - f.throttle * 0.14;
      throttleRef.current.rotation.x = (f.throttle - 0.5) * 0.45;
    }
    if (leftPedalRef.current && rightPedalRef.current) {
      leftPedalRef.current.position.z = -0.62 - f.rudderInput * 0.05;
      rightPedalRef.current.position.z = -0.62 + f.rudderInput * 0.05;
    }
    if (canopyArchRef.current) {
      canopyArchRef.current.rotation.x = -f.canopyOpen * 0.55;
    }
    if (gearLeverRef.current) {
      gearLeverRef.current.rotation.x = f.gearDown ? 0.35 : -0.35;
    }

    // Throttle texture redraws to ~20 Hz for strong performance
    const now = clock.getElapsedTime();
    if (now - lastDrawRef.current < 0.05) return;
    lastDrawRef.current = now;

    // Draw Live Cockpit Instrumentation Canvas (Analog Dials OR Modern Glass MFDs)
    const ctx = mfdCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = isAnalog ? '#10181b' : '#050b12';
      ctx.fillRect(0, 0, 512, 256);

      if (isAnalog) {
        // Draw 4 classic round dials: Airspeed, Attitude Ball, Altimeter, RPM/Fuel
        const drawDial = (cx: number, cy: number, r: number, title: string, valText: string, needleAngle: number) => {
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#0f172a';
          ctx.fill();

          for (let a = 0; a < 12; a++) {
            const ang = (a / 12) * Math.PI * 2;
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * (r - 8), cy + Math.sin(ang) * (r - 8));
            ctx.lineTo(cx + Math.cos(ang) * (r - 2), cy + Math.sin(ang) * (r - 2));
            ctx.stroke();
          }

          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(needleAngle) * (r - 10), cy + Math.sin(needleAngle) * (r - 10));
          ctx.stroke();

          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(title, cx, cy - r * 0.35);
          ctx.fillStyle = '#38bdf8';
          ctx.fillText(valText, cx, cy + r * 0.52);
        };

        drawDial(72, 128, 54, 'IAS KT', `${Math.round(f.airspeedKt)}`, -Math.PI / 2 + (f.airspeedKt / 900) * Math.PI * 1.8);
        // Artificial horizon center dial
        ctx.save();
        ctx.beginPath();
        ctx.arc(204, 128, 62, 0, Math.PI * 2);
        ctx.clip();
        ctx.translate(204, 128);
        ctx.rotate(-f.roll);
        const pitchPx = (f.pitch * 180) / Math.PI * 1.6;
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-80, -80 + pitchPx, 160, 80);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-80, pitchPx, 160, 80);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-70, pitchPx);
        ctx.lineTo(70, pitchPx);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(204, 128, 62, 0, Math.PI * 2);
        ctx.stroke();

        drawDial(336, 128, 54, 'ALT M', `${Math.round(f.altitudeM)}`, -Math.PI / 2 + ((f.altitudeM % 1000) / 1000) * Math.PI * 2);
        drawDial(450, 128, 46, 'RPM %', `${Math.round(f.engineRpm)}`, -Math.PI / 2 + (f.engineRpm / 110) * Math.PI * 1.8);
      } else {
        // Modern Digital Glass MFDs (PFD Center + Engine Left + Nav Compass Right)
        // Left Panel: Engine & Systems
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 12, 152, 232);
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('ENG / SYS', 20, 34);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '12px monospace';
        ctx.fillText(`RPM  ${Math.round(f.engineRpm)}%`, 20, 62);
        ctx.fillText(`THR  ${Math.round(f.throttle * 100)}% ${f.afterburner ? 'AB' : ''}`, 20, 84);
        ctx.fillText(`FUEL ${f.fuelPct.toFixed(1)}%`, 20, 106);
        ctx.fillText(`GEAR ${f.gearDown ? 'DOWN' : 'UP'}`, 20, 134);
        ctx.fillText(`FLAP ${Math.round(f.flaps * 100)}%`, 20, 156);
        ctx.fillText(`BRK  ${f.airbrake > 0.5 ? 'OUT' : 'IN'}`, 20, 178);
        ctx.fillStyle = f.stalling ? '#ef4444' : '#10b981';
        ctx.fillText(f.stalling ? 'WARN: STALL' : 'FCS NORMAL', 20, 214);

        // Center PFD: Artificial Horizon
        ctx.save();
        ctx.beginPath();
        ctx.rect(172, 12, 168, 232);
        ctx.clip();
        ctx.translate(256, 128);
        ctx.rotate(-f.roll);
        const pitchOff = ((f.pitch * 180) / Math.PI) * 2.2;
        ctx.fillStyle = '#0c4a6e';
        ctx.fillRect(-140, -160 + pitchOff, 280, 160);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-140, pitchOff, 280, 160);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-110, pitchOff);
        ctx.lineTo(110, pitchOff);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(172, 12, 168, 232);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`SPD ${Math.round(f.airspeedKt)}KT`, 180, 34);
        ctx.fillText(`ALT ${Math.round(f.altitudeM)}M`, 262, 34);
        ctx.fillText(`M ${f.mach.toFixed(2)}  G ${f.gForce.toFixed(1)}`, 196, 230);

        // Right Panel: Compass & Nav
        ctx.strokeStyle = '#10b981';
        ctx.strokeRect(352, 12, 152, 232);
        ctx.fillStyle = '#34d399';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(`HDG ${Math.round(f.headingDeg).toString().padStart(3, '0')}°`, 388, 34);
        ctx.beginPath();
        ctx.arc(428, 128, 52, 0, Math.PI * 2);
        ctx.stroke();
        const hRad = ((-f.headingDeg + 90) * Math.PI) / 180;
        ctx.strokeStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(428, 128);
        ctx.lineTo(428 + Math.cos(hRad) * 44, 128 - Math.sin(hRad) * 44);
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '11px monospace';
        ctx.fillText(`VSI ${Math.round(f.verticalSpeedFpm)} FPM`, 366, 214);
      }

      mfdTex.needsUpdate = true;
    }

    // Draw Collimated 3D HUD Combiner Glass
    const hctx = hudCanvas.getContext('2d');
    if (hctx) {
      hctx.clearRect(0, 0, 256, 256);
      if (hudVisible) {
        hctx.strokeStyle = '#22ff88';
        hctx.fillStyle = '#22ff88';
        hctx.lineWidth = 2;

        // Waterline symbol
        hctx.beginPath();
        hctx.moveTo(114, 128);
        hctx.lineTo(122, 128);
        hctx.lineTo(128, 134);
        hctx.lineTo(134, 128);
        hctx.lineTo(142, 128);
        hctx.stroke();

        // Artificial horizon & pitch bars
        hctx.save();
        hctx.translate(128, 128);
        hctx.rotate(-f.roll);
        const pOff = ((f.pitch * 180) / Math.PI) * 2.1;
        hctx.beginPath();
        hctx.moveTo(-64, pOff);
        hctx.lineTo(-18, pOff);
        hctx.moveTo(18, pOff);
        hctx.lineTo(64, pOff);
        hctx.stroke();
        hctx.restore();

        // Digital readouts
        hctx.font = 'bold 16px monospace';
        hctx.fillText(`${Math.round(f.airspeedKt)}`, 14, 132);
        hctx.fillText(`${Math.round(f.altitudeM)}m`, 192, 132);
        hctx.font = 'bold 13px monospace';
        hctx.fillText(`HDG ${Math.round(f.headingDeg).toString().padStart(3, '0')}`, 92, 26);
        hctx.fillText(`M${f.mach.toFixed(2)}`, 14, 232);
        hctx.fillText(`${f.gForce.toFixed(1)}G`, 204, 232);
      }
      hudTex.needsUpdate = true;
    }
  });

  const panelColor = isAnalog && aircraft.country === 'Russia and former Soviet Union' ? '#2c666e' : '#18202c';
  const isRaining = weather === 'light-rain' || weather === 'heavy-rain' || weather === 'thunderstorm';

  const tipProps = (label: string, desc: string, pos: [number, number, number]) => ({
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHoveredTip({ label, desc, pos });
    },
    onPointerOut: () => setHoveredTip(null),
  });

  return (
    <group position={[0, 0.72, -2.15]}>
      {/* Cockpit Tub & Side Consoles */}
      <mesh position={[0, -0.35, 0.05]}>
        <boxGeometry args={[1.15, 0.25, 1.55]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>
      <mesh position={[-0.48, -0.1, -0.05]}>
        <boxGeometry args={[0.24, 0.42, 1.35]} />
        <meshStandardMaterial color={panelColor} roughness={0.65} metalness={0.3} />
      </mesh>
      <mesh position={[0.48, -0.1, -0.05]}>
        <boxGeometry args={[0.24, 0.42, 1.35]} />
        <meshStandardMaterial color={panelColor} roughness={0.65} metalness={0.3} />
      </mesh>

      {/* Pilot Ejection Seat & Headrest */}
      <group position={[0, -0.1, 0.38]}>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.46, 0.72, 0.14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.56, 0.02]}>
          <boxGeometry args={[0.26, 0.24, 0.16]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
      </group>

      {/* Main Instrument Dash & Live Canvas Screen */}
      <group position={[0, 0.06, -0.58]}>
        <mesh rotation={[-0.18, 0, 0]}>
          <boxGeometry args={[0.92, 0.44, 0.24]} />
          <meshStandardMaterial color={panelColor} roughness={0.6} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.01, 0.125]} rotation={[-0.18, 0, 0]}>
          <planeGeometry args={[isPanoramic ? 0.84 : 0.78, 0.36]} />
          <meshBasicMaterial map={mfdTex} toneMapped={false} color={new THREE.Color().setScalar(0.4 + cockpitBrightness * 0.75)} />
        </mesh>
      </group>

      {/* Collimated HUD Glass Combiner */}
      {!isPanoramic && (
        <group position={[0, 0.36, -0.54]}>
          <mesh position={[-0.13, 0, 0]}>
            <boxGeometry args={[0.015, 0.22, 0.04]} />
            <meshStandardMaterial color="#334155" metalness={0.8} />
          </mesh>
          <mesh position={[0.13, 0, 0]}>
            <boxGeometry args={[0.015, 0.22, 0.04]} />
            <meshStandardMaterial color="#334155" metalness={0.8} />
          </mesh>
          <mesh rotation={[-0.35, 0, 0]}>
            <planeGeometry args={[0.24, 0.22]} />
            <meshBasicMaterial map={hudTex} transparent opacity={0.92} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Animated Flight Control Stick (Center or Sidestick) */}
      <group
        ref={stickRef}
        position={[isSideStick ? 0.36 : 0, -0.18, isSideStick ? -0.22 : -0.3]}
        {...tipProps('Flight Control Stick', 'Moves with pitch (W/S) and roll (A/D) inputs.', [isSideStick ? 0.36 : 0, 0.06, -0.25])}
      >
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.022, 0.03, 0.28, 10]} />
          <meshStandardMaterial color="#111827" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.28, 0.01]}>
          <boxGeometry args={[0.05, 0.09, 0.06]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
      </group>

      {/* Interactive Throttle Lever (Left Console) */}
      <group
        ref={throttleRef}
        position={[-0.42, 0.12, -0.36]}
        onClick={(e) => {
          e.stopPropagation();
          const cur = liveFlightRef.current.throttle;
          liveFlightRef.current.throttle = cur > 0.8 ? 0.35 : cur > 0.4 ? 0.95 : 0.72;
          audioEngine.playSwitchClick(880);
        }}
        {...tipProps('Throttle Lever', 'Controls jet engine power. Click to step thrust or use Shift / Ctrl.', [-0.42, 0.22, -0.38])}
      >
        <mesh position={[0, 0.06, 0]}>
          <boxGeometry args={[0.06, 0.11, 0.05]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 0.1, 10]} />
          <meshStandardMaterial color="#0ea5e9" />
        </mesh>
      </group>

      {/* Rudder Pedals */}
      <mesh ref={leftPedalRef} position={[-0.14, -0.25, -0.62]} rotation={[-0.4, 0, 0]}>
        <boxGeometry args={[0.09, 0.14, 0.03]} />
        <meshStandardMaterial color="#475569" metalness={0.7} />
      </mesh>
      <mesh ref={rightPedalRef} position={[0.14, -0.25, -0.62]} rotation={[-0.4, 0, 0]}>
        <boxGeometry args={[0.09, 0.14, 0.03]} />
        <meshStandardMaterial color="#475569" metalness={0.7} />
      </mesh>

      {/* Interactive Cockpit Switches */}
      {/* Landing Gear Lever */}
      <group
        ref={gearLeverRef}
        position={[-0.36, 0.06, -0.45]}
        onClick={(e) => {
          e.stopPropagation();
          toggleGear();
        }}
        {...tipProps('Landing Gear Lever (G)', 'Extends or retracts the tricycle landing gear.', [-0.36, 0.16, -0.45])}
      >
        <mesh>
          <cylinderGeometry args={[0.01, 0.01, 0.09, 8]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0, 0.05, 0.02]}>
          <sphereGeometry args={[0.024, 10, 10]} />
          <meshStandardMaterial
            color={liveFlightRef.current.gearDown ? '#22c55e' : '#ef4444'}
            emissive={liveFlightRef.current.gearDown ? '#16a34a' : '#dc2626'}
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>

      {/* Master Engine Switch */}
      <mesh
        position={[-0.45, 0.13, -0.18]}
        onClick={(e) => {
          e.stopPropagation();
          toggleEngine();
        }}
        {...tipProps('Master Engine Ignition', 'Starts or shuts down the jet turbine engine.', [-0.45, 0.22, -0.18])}
      >
        <boxGeometry args={[0.045, 0.03, 0.055]} />
        <meshStandardMaterial
          color={liveFlightRef.current.engineRunning ? '#10b981' : '#f59e0b'}
          emissive={liveFlightRef.current.engineRunning ? '#059669' : '#d97706'}
          emissiveIntensity={0.8}
        />
      </mesh>

      {/* Flaps Switch */}
      <mesh
        position={[-0.45, 0.13, -0.06]}
        onClick={(e) => {
          e.stopPropagation();
          toggleFlaps();
        }}
        {...tipProps('Flaps Control (F)', 'Cycles wing flaps (0% / 50% / 100%) for slow takeoff and landing lift.', [-0.45, 0.22, -0.06])}
      >
        <boxGeometry args={[0.045, 0.03, 0.05]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} />
      </mesh>

      {/* Airbrake Switch */}
      <mesh
        position={[0.45, 0.13, -0.34]}
        onClick={(e) => {
          e.stopPropagation();
          toggleAirbrake();
        }}
        {...tipProps('Airbrake Switch (B)', 'Deploys dorsal speedbrake to slow down rapidly.', [0.45, 0.22, -0.34])}
      >
        <boxGeometry args={[0.045, 0.03, 0.05]} />
        <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={0.7} />
      </mesh>

      {/* Exterior Lights Switch */}
      <mesh
        position={[0.45, 0.13, -0.2]}
        onClick={(e) => {
          e.stopPropagation();
          toggleLights();
        }}
        {...tipProps('Aircraft Lights (L)', 'Toggles navigation and strobe lights.', [0.45, 0.22, -0.2])}
      >
        <boxGeometry args={[0.045, 0.03, 0.05]} />
        <meshStandardMaterial color="#e2e8f0" emissive="#38bdf8" emissiveIntensity={0.6} />
      </mesh>

      {/* HUD Power Switch */}
      <mesh
        position={[0.35, 0.12, -0.45]}
        onClick={(e) => {
          e.stopPropagation();
          audioEngine.playSwitchClick(1200);
          setSetting('hudVisible', !hudVisible);
        }}
        {...tipProps('HUD Power Toggle (H)', 'Turns the Head-Up Display projection on or off.', [0.35, 0.2, -0.45])}
      >
        <boxGeometry args={[0.04, 0.03, 0.04]} />
        <meshStandardMaterial color="#22c55e" emissive={hudVisible ? '#22c55e' : '#000000'} emissiveIntensity={0.9} />
      </mesh>

      {/* Cockpit Brightness Dial */}
      <mesh
        position={[0.45, 0.13, -0.06]}
        onClick={(e) => {
          e.stopPropagation();
          audioEngine.playSwitchClick(920);
          setSetting('cockpitBrightness', cockpitBrightness > 0.9 ? 0.35 : Number((cockpitBrightness + 0.3).toFixed(2)));
        }}
        {...tipProps('Instrument Brightness', 'Adjusts backlight intensity of cockpit displays.', [0.45, 0.22, -0.06])}
      >
        <cylinderGeometry args={[0.025, 0.025, 0.025, 12]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} />
      </mesh>

      {/* Canopy Frame & Transparent Glass */}
      <group ref={canopyArchRef} position={[0, 0.24, 0.52]}>
        {/* Canopy bow arch */}
        <mesh
          position={[0, 0.28, -0.82]}
          onClick={(e) => {
            e.stopPropagation();
            toggleCanopy();
          }}
          {...tipProps('Canopy Latch Handle', 'Opens or closes the cockpit canopy when parked or taxiing.', [0, 0.45, -0.82])}
        >
          <torusGeometry args={[0.46, 0.022, 8, 24, Math.PI]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* Tinted Bubble Canopy Glass */}
        <mesh position={[0, 0.1, -0.58]} scale={[0.56, 0.48, 1.55]}>
          <sphereGeometry args={[0.92, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
          <meshPhysicalMaterial
            color={isRaining ? '#93c5fd' : '#bae6fd'}
            transparent
            opacity={isRaining ? 0.2 : 0.12}
            roughness={isRaining ? 0.35 : 0.08}
            metalness={0.15}
            side={THREE.BackSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Beginner-Friendly Hover Tooltip */}
      {showTooltips && hoveredTip && (
        <Html position={hoveredTip.pos} center distanceFactor={2.5} zIndexRange={[20, 0]}>
          <div className="pointer-events-none glass-panel px-3 py-2 rounded-lg text-xs max-w-[220px] shadow-xl border border-cyan-400/40">
            <div className="font-semibold text-cyan-300">{hoveredTip.label}</div>
            <div className="text-slate-300 mt-0.5 leading-snug">{hoveredTip.desc}</div>
          </div>
        </Html>
      )}
    </group>
  );
}
