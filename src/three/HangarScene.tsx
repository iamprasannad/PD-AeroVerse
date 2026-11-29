import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { getAircraftById } from '../data/aircraftCatalog';
import { useSimStore } from '../state/useSimStore';
import { AircraftExterior, AircraftVisualState } from './AircraftExterior';

export function HangarScene() {
  const selectedAircraftId = useSimStore((s) => s.selectedAircraftId);
  const selectedLiveryIndex = useSimStore((s) => s.selectedLiveryIndex);
  const compareAircraftId = useSimStore((s) => s.compareAircraftId);

  const canopyOpen = useSimStore((s) => s.hangarCanopyOpen);
  const gearDown = useSimStore((s) => s.hangarGearDown);
  const flapsDown = useSimStore((s) => s.hangarFlapsDown);
  const engineTest = useSimStore((s) => s.hangarEngineTest);
  const doorOpen = useSimStore((s) => s.hangarDoorOpen);

  const primaryAircraft = useMemo(() => getAircraftById(selectedAircraftId), [selectedAircraftId]);
  const primaryLivery = primaryAircraft.liveries[selectedLiveryIndex] ?? primaryAircraft.liveries[0];
  const compareAircraft = useMemo(
    () => (compareAircraftId ? getAircraftById(compareAircraftId) : null),
    [compareAircraftId]
  );

  const visualRef = useRef<AircraftVisualState>({
    aileron: 0,
    elevator: 0,
    rudder: 0,
    flaps: 0,
    airbrake: 0,
    gearTransition: 1,
    canopyOpen: 1,
    throttle: 0,
    afterburner: false,
    lightsOn: true,
    airspeedKt: 0,
    gForce: 1,
    altitudeM: 0,
    onGround: true,
  });

  const leftDoorRef = useRef<THREE.Mesh>(null);
  const rightDoorRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, dt) => {
    const v = visualRef.current;
    v.canopyOpen = THREE.MathUtils.lerp(v.canopyOpen, canopyOpen ? 1 : 0, Math.min(1, dt * 4));
    v.gearTransition = THREE.MathUtils.lerp(v.gearTransition, gearDown ? 1 : 0, Math.min(1, dt * 3));
    v.flaps = THREE.MathUtils.lerp(v.flaps, flapsDown ? 1 : 0, Math.min(1, dt * 5));
    v.throttle = engineTest ? 0.95 : 0.0;
    v.afterburner = engineTest && primaryAircraft.aero.hasAfterburner;

    // Subtle control surface demonstration wave when engine test is active
    const t = clock.getElapsedTime();
    if (engineTest) {
      v.aileron = Math.sin(t * 1.6) * 0.65;
      v.elevator = Math.cos(t * 1.2) * 0.55;
      v.rudder = Math.sin(t * 1.1) * 0.55;
    } else {
      v.aileron = THREE.MathUtils.lerp(v.aileron, 0, dt * 4);
      v.elevator = THREE.MathUtils.lerp(v.elevator, 0, dt * 4);
      v.rudder = THREE.MathUtils.lerp(v.rudder, 0, dt * 4);
    }

    // Animated Hangar Bay Doors
    const doorOffset = doorOpen ? 18 : 7.5;
    if (leftDoorRef.current) leftDoorRef.current.position.x = THREE.MathUtils.lerp(leftDoorRef.current.position.x, -doorOffset, dt * 2.5);
    if (rightDoorRef.current) rightDoorRef.current.position.x = THREE.MathUtils.lerp(rightDoorRef.current.position.x, doorOffset, dt * 2.5);
  });

  const floorY = -2.1;

  return (
    <>
      <color attach="background" args={['#070b12']} />
      <fog attach="fog" args={['#070b12', 25, 110]} />

      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#bae6fd', '#0f172a', 0.65]} />
      <spotLight position={[0, 18, 8]} angle={0.65} penumbra={0.5} intensity={160} castShadow color="#e0f2fe" />
      <spotLight position={[-14, 14, -10]} angle={0.6} penumbra={0.5} intensity={95} color="#38bdf8" />
      <pointLight position={[12, 8, -8]} intensity={45} color="#34d399" />

      {/* Reflective Hangar Concrete Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#111827" roughness={0.28} metalness={0.65} />
      </mesh>

      {/* Floor Safety Markings & Turntable Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.02, 0]}>
        <ringGeometry args={[8.8, 9.15, 64]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.55} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY + 0.02, 0]}>
        <ringGeometry args={[11.2, 11.35, 64]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.35} />
      </mesh>

      {/* Modern Hangar Walls, Ceiling Trusses & Overhead Light Fixtures */}
      <mesh position={[0, 9, 26]}>
        <boxGeometry args={[64, 24, 1.5]} />
        <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.7} />
      </mesh>
      <mesh position={[-28, 9, 0]}>
        <boxGeometry args={[1.5, 24, 64]} />
        <meshStandardMaterial color="#18202c" metalness={0.5} roughness={0.7} />
      </mesh>
      <mesh position={[28, 9, 0]}>
        <boxGeometry args={[1.5, 24, 64]} />
        <meshStandardMaterial color="#18202c" metalness={0.5} roughness={0.7} />
      </mesh>
      <mesh position={[0, 20.5, 0]}>
        <boxGeometry args={[60, 1, 60]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      {/* Ceiling Light Strips */}
      {[-10, 0, 10].map((z, i) => (
        <mesh key={i} position={[0, 19.8, z]}>
          <boxGeometry args={[24, 0.25, 0.9]} />
          <meshBasicMaterial color="#e0f2fe" />
        </mesh>
      ))}

      {/* Animated Sliding Hangar Bay Doors */}
      <mesh ref={leftDoorRef} position={[-18, 9, -25]}>
        <boxGeometry args={[16, 22, 1.2]} />
        <meshStandardMaterial color="#273244" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh ref={rightDoorRef} position={[18, 9, -25]}>
        <boxGeometry args={[16, 22, 1.2]} />
        <meshStandardMaterial color="#273244" metalness={0.6} roughness={0.5} />
      </mesh>

      {/* Primary Selected Aircraft */}
      <group position={[compareAircraft ? -6.2 : 0, gearDown ? -0.15 : 0.65, 0]}>
        <AircraftExterior aircraft={primaryAircraft} livery={primaryLivery} visualStateRef={visualRef} />
      </group>

      {/* Side-by-Side Comparison Aircraft */}
      {compareAircraft && (
        <group position={[6.5, gearDown ? -0.15 : 0.65, 0]}>
          <AircraftExterior
            aircraft={compareAircraft}
            livery={compareAircraft.liveries[0]}
            visualStateRef={visualRef}
          />
        </group>
      )}

      <OrbitControls
        enablePan={true}
        minDistance={5}
        maxDistance={32}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, 0.5, 0]}
      />
    </>
  );
}
