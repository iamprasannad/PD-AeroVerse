import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { audioEngine } from '../engine/audioEngine';
import { liveFlightRef, useSimStore } from '../state/useSimStore';

interface CloudCluster {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  speed: number;
}

export function WeatherSystem() {
  const weather = useSimStore((s) => s.weather);
  const cloudDensity = useSimStore((s) => s.cloudDensity);
  const windIntensity = useSimStore((s) => s.windIntensity);
  const timeOfDay = useSimStore((s) => s.timeOfDay);
  const graphicsPreset = useSimStore((s) => s.graphicsPreset);
  const paused = useSimStore((s) => s.paused);

  const cloudMeshRef = useRef<THREE.InstancedMesh>(null);
  const precipRef = useRef<THREE.Points>(null);
  const lightningRef = useRef<THREE.PointLight>(null);
  const lightningTimerRef = useRef(4);

  const cloudCount = useMemo(() => {
    const base =
      weather === 'clear'
        ? 18
        : weather === 'partly-cloudy'
        ? 55
        : weather === 'high-altitude-clouds'
        ? 75
        : 120;
    const gScale =
      graphicsPreset === 'performance'
        ? 0.45
        : graphicsPreset === 'balanced'
        ? 0.75
        : graphicsPreset === 'high'
        ? 1.0
        : 1.3;
    return Math.max(8, Math.round(base * Math.max(0.2, cloudDensity) * gScale));
  }, [weather, cloudDensity, graphicsPreset]);

  const clusters = useMemo<CloudCluster[]>(() => {
    const arr: CloudCluster[] = [];
    const baseAlt = weather === 'high-altitude-clouds' ? 5600 : weather === 'morning-mist' ? 1450 : 2800;
    for (let i = 0; i < 180; i++) {
      const ang = (i * 2.39996) % (Math.PI * 2);
      const rad = 1200 + ((i * 7919) % 14000);
      arr.push({
        x: Math.cos(ang) * rad,
        y: baseAlt + (((i * 3571) % 1200) - 400),
        z: Math.sin(ang) * rad,
        scaleX: 420 + ((i * 97) % 620),
        scaleY: weather === 'high-altitude-clouds' ? 75 : 140 + ((i * 53) % 180),
        scaleZ: 380 + ((i * 131) % 540),
        speed: 8 + (i % 12),
      });
    }
    return arr;
  }, [weather]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Precipitation particles (rain / snow)
  const isPrecip = weather === 'light-rain' || weather === 'heavy-rain' || weather === 'thunderstorm' || weather === 'snowfall';
  const precipCount = graphicsPreset === 'performance' ? 400 : 1200;
  const precipGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(precipCount * 3);
    for (let i = 0; i < precipCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 180;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return geo;
  }, [precipCount]);

  useFrame((_, dt) => {
    const f = liveFlightRef.current;

    // Update drifting volumetric-style cloud puffs wrapped seamlessly around aircraft
    if (cloudMeshRef.current) {
      const wrapSpan = 26000;
      const halfSpan = wrapSpan * 0.5;
      for (let i = 0; i < cloudCount; i++) {
        const c = clusters[i];
        if (!paused) {
          c.x += c.speed * windIntensity * dt;
        }
        // Wrap around aircraft XZ
        const relX = ((((c.x - f.x) % wrapSpan) + wrapSpan + halfSpan) % wrapSpan) - halfSpan;
        const relZ = ((((c.z - f.z) % wrapSpan) + wrapSpan + halfSpan) % wrapSpan) - halfSpan;

        dummy.position.set(f.x + relX, c.y, f.z + relZ);
        dummy.scale.set(c.scaleX, c.scaleY, c.scaleZ);
        dummy.rotation.y = (i * 0.618) % Math.PI;
        dummy.updateMatrix();
        cloudMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      cloudMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update rain/snow around aircraft
    if (precipRef.current && isPrecip && !paused) {
      precipRef.current.position.set(f.x, f.y, f.z);
      const posAttr = precipGeo.getAttribute('position') as THREE.BufferAttribute;
      const fallSpeed = weather === 'snowfall' ? 16 : 65;
      for (let i = 0; i < precipCount; i++) {
        let py = posAttr.getY(i) - fallSpeed * dt;
        let pz = posAttr.getZ(i) + f.airspeedMs * 0.12 * dt;
        if (py < -60) py = 60;
        if (pz > 90) pz = -90;
        posAttr.setY(i, py);
        posAttr.setZ(i, pz);
      }
      posAttr.needsUpdate = true;
    }

    // Thunderstorm lightning flash & thunder
    if (lightningRef.current) {
      if (weather === 'thunderstorm' && !paused) {
        lightningTimerRef.current -= dt;
        if (lightningTimerRef.current <= 0) {
          lightningRef.current.position.set(
            f.x + (Math.random() - 0.5) * 3500,
            f.y + 800,
            f.z + (Math.random() - 0.5) * 3500
          );
          lightningRef.current.intensity = 180;
          audioEngine.playThunder();
          lightningTimerRef.current = 4 + Math.random() * 7;
        } else {
          lightningRef.current.intensity = Math.max(0, lightningRef.current.intensity - 450 * dt);
        }
      } else {
        lightningRef.current.intensity = 0;
      }
    }
  });

  // Cloud color responds dynamically to time of day
  const isNight = timeOfDay < 5.5 || timeOfDay > 19.5;
  const isGolden = (timeOfDay >= 5.5 && timeOfDay <= 7.8) || (timeOfDay >= 17.0 && timeOfDay <= 19.5);
  const cloudColor = isNight
    ? '#1e293b'
    : isGolden
    ? '#f7b48a'
    : weather === 'thunderstorm' || weather === 'heavy-rain'
    ? '#64748b'
    : '#f1f5f9';

  return (
    <group>
      <instancedMesh ref={cloudMeshRef} args={[undefined, undefined, cloudCount]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshLambertMaterial
          color={cloudColor}
          transparent
          opacity={weather === 'overcast' ? 0.85 : 0.62}
          depthWrite={false}
        />
      </instancedMesh>

      {isPrecip && (
        <points ref={precipRef} geometry={precipGeo} frustumCulled={false}>
          <pointsMaterial
            color={weather === 'snowfall' ? '#f8fafc' : '#bae6fd'}
            size={weather === 'snowfall' ? 1.1 : 0.75}
            transparent
            opacity={0.68}
          />
        </points>
      )}

      <pointLight ref={lightningRef} color="#e0f2fe" distance={15000} decay={1} intensity={0} />
    </group>
  );
}
