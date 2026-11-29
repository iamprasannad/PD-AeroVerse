import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAircraftById } from '../data/aircraftCatalog';
import { getEnvironmentById } from '../data/environments';
import { sampleTerrainHeight } from '../engine/terrainGenerator';
import { AircraftExterior, AircraftVisualState } from './AircraftExterior';

export function IntroCinematic({ elapsed }: { elapsed: number }) {
  const jetRef = useRef<THREE.Group>(null);
  const aircraft = useMemo(() => getAircraftById('hal-tejas-mk1'), []);
  const env = useMemo(() => getEnvironmentById('himalayas'), []);

  const visualRef = useRef<AircraftVisualState>({
    aileron: 0,
    elevator: 0,
    rudder: 0,
    flaps: 0,
    airbrake: 0,
    gearTransition: 0,
    canopyOpen: 0,
    throttle: 0.92,
    afterburner: true,
    lightsOn: true,
    airspeedKt: 480,
    gForce: 1.4,
    altitudeM: 3600,
    onGround: false,
  });

  // Morning misty mountain ridge mesh
  const mountainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(14000, 14000, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = sampleTerrainHeight(x + 1800, z - 2200, env) - 2400;
      pos.setY(i, h);
      const snow = THREE.MathUtils.clamp((h - 450) / 700, 0, 1);
      colors[i * 3] = THREE.MathUtils.lerp(0.18, 0.9, snow);
      colors[i * 3 + 1] = THREE.MathUtils.lerp(0.24, 0.94, snow);
      colors[i * 3 + 2] = THREE.MathUtils.lerp(0.3, 0.98, snow);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [env]);

  useFrame(({ camera }) => {
    const t = elapsed;
    const progress = THREE.MathUtils.clamp(t / 7.5, 0, 1);

    // Camera gradually rises above misty morning mountains as jet sweeps across clouds
    camera.position.set(
      -26 + progress * 18,
      260 + progress * 540,
      900 - progress * 480
    );

    if (jetRef.current) {
      const jx = -80 + progress * 120;
      const jy = 520 + Math.sin(progress * Math.PI) * 160;
      const jz = 760 - progress * 520;
      jetRef.current.position.set(jx, jy, jz);
      jetRef.current.rotation.set(0.12, -0.35, -0.25 + progress * 0.45);
      camera.lookAt(jx, jy, jz - 25);
    }
  });

  return (
    <>
      <color attach="background" args={['#1b2a47']} />
      <fog attach="fog" args={['#c8a28c', 450, 5200]} />
      <hemisphereLight args={['#ffd7b5', '#1e293b', 0.95]} />
      <directionalLight position={[1200, 900, -1400]} intensity={2.2} color="#ffbe88" />

      <mesh geometry={mountainGeo}>
        <meshStandardMaterial vertexColors roughness={0.92} />
      </mesh>

      {/* Morning mist cloud banks */}
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[i * 420, 410 + i * 35, 380 - i * 160]} scale={[260, 42, 220]}>
          <dodecahedronGeometry args={[1, 1]} />
          <meshLambertMaterial color="#fde8d7" transparent opacity={0.55} />
        </mesh>
      ))}

      <group ref={jetRef}>
        <AircraftExterior aircraft={aircraft} livery={aircraft.liveries[0]} visualStateRef={visualRef} />
      </group>
    </>
  );
}
