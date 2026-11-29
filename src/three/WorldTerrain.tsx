import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getEnvironmentById } from '../data/environments';
import { getRunwayElevation, getTerrainColor, sampleTerrainHeight } from '../engine/terrainGenerator';
import { liveFlightRef, useSimStore } from '../state/useSimStore';
import { EnvironmentRegion } from '../types/simulator';

const CHUNK_SIZE = 2400;

interface ChunkData {
  cx: number;
  cz: number;
  geometry: THREE.BufferGeometry;
  treeTransforms: THREE.Matrix4[];
}

function buildChunkData(cx: number, cz: number, env: EnvironmentRegion, segments: number, maxTrees: number): ChunkData {
  const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const worldOffsetX = cx * CHUNK_SIZE;
  const worldOffsetZ = cz * CHUNK_SIZE;

  const treeTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const wx = worldOffsetX + lx;
    const wz = worldOffsetZ + lz;
    const h = sampleTerrainHeight(wx, wz, env);
    pos.setY(i, h);

    // Estimate slope via small finite difference
    const hx = sampleTerrainHeight(wx + 24, wz, env);
    const hz = sampleTerrainHeight(wx, wz + 24, env);
    const slope = Math.hypot((hx - h) / 24, (hz - h) / 24);

    const [r, g, b] = getTerrainColor(h, slope, env);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;

    // Place instanced trees on natural mid-elevation vegetated slopes away from runway
    if (
      treeTransforms.length < maxTrees &&
      env.treeDensity > 0.05 &&
      h > env.waterLevel + 28 &&
      h < env.snowLine - 160 &&
      slope < 0.42 &&
      (Math.abs(wx) > 260 || Math.abs(wz) > 1050)
    ) {
      const hash = Math.abs(Math.sin(wx * 12.9898 + wz * 78.233) * 43758.5453) % 1;
      if (hash < env.treeDensity * 0.14) {
        const treeScale = 0.8 + (hash * 11) % 0.9;
        dummy.position.set(wx, h, wz);
        dummy.scale.set(treeScale, treeScale, treeScale);
        dummy.rotation.y = hash * Math.PI * 2;
        dummy.updateMatrix();
        treeTransforms.push(dummy.matrix.clone());
      }
    }
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  return { cx, cz, geometry: geo, treeTransforms };
}

function AirportAndLandmarks({ env, isNight }: { env: EnvironmentRegion; isNight: boolean }) {
  const runwayY = getRunwayElevation(env);
  const cityPoi = env.pois.find((p) => p.kind === 'city');
  const carrierPoi = env.pois.find((p) => p.kind === 'carrier');

  const cityBuildings = useMemo(() => {
    if (!cityPoi) return [];
    const list: Array<{ x: number; z: number; h: number; w: number; d: number; y: number }> = [];
    for (let i = 0; i < 42; i++) {
      const ox = ((i * 193) % 900) - 450;
      const oz = ((i * 317) % 900) - 450;
      const wx = cityPoi.x + ox;
      const wz = cityPoi.z + oz;
      const ground = Math.max(env.waterLevel + 4, sampleTerrainHeight(wx, wz, env));
      const h = 35 + ((i * 71) % 145);
      list.push({ x: wx, y: ground + h * 0.5, z: wz, w: 28 + (i % 4) * 10, d: 28 + ((i + 2) % 4) * 10, h });
    }
    return list;
  }, [cityPoi, env]);

  const runwayLights = useMemo(() => {
    const arr: Array<{ x: number; z: number; color: string }> = [];
    for (let z = -880; z <= 880; z += 110) {
      arr.push({ x: -24, z, color: '#38bdf8' });
      arr.push({ x: 24, z, color: '#38bdf8' });
    }
    for (let x = -20; x <= 20; x += 8) {
      arr.push({ x, z: -900, color: '#ef4444' });
      arr.push({ x, z: 900, color: '#22c55e' });
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Main Airbase Runway & Apron */}
      <group position={[0, runwayY + 0.35, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[54, 0.7, 1850]} />
          <meshStandardMaterial color="#1f2937" roughness={0.85} />
        </mesh>
        {/* Centerline markings */}
        {Array.from({ length: 24 }).map((_, idx) => (
          <mesh key={idx} position={[0, 0.4, -840 + idx * 72]}>
            <boxGeometry args={[1.6, 0.05, 32]} />
            <meshBasicMaterial color="#e2e8f0" />
          </mesh>
        ))}
        {/* Control Tower & Hangar Silhouette */}
        <mesh position={[120, 12, 180]} castShadow>
          <boxGeometry args={[48, 24, 72]} />
          <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.6} />
        </mesh>
        <mesh position={[110, 26, -60]} castShadow>
          <boxGeometry args={[14, 52, 14]} />
          <meshStandardMaterial color="#475569" />
        </mesh>
        <mesh position={[110, 54, -60]}>
          <boxGeometry args={[22, 8, 22]} />
          <meshStandardMaterial color="#0ea5e9" emissive={isNight ? '#38bdf8' : '#0284c7'} emissiveIntensity={isNight ? 1.4 : 0.3} />
        </mesh>

        {/* Runway Edge & Threshold Lights */}
        {runwayLights.map((l, i) => (
          <mesh key={i} position={[l.x, 0.75, l.z]}>
            <sphereGeometry args={[isNight ? 1.3 : 0.7, 6, 6]} />
            <meshBasicMaterial color={l.color} />
          </mesh>
        ))}
      </group>

      {/* Distant City Skyline */}
      {cityBuildings.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} castShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial
            color="#334155"
            emissive={isNight ? (i % 3 === 0 ? '#fbbf24' : '#38bdf8') : '#000000'}
            emissiveIntensity={isNight ? 0.55 : 0}
          />
        </mesh>
      ))}

      {/* Scenic Aircraft Carrier Group on Maritime / Island Maps */}
      {carrierPoi && (
        <group position={[carrierPoi.x, env.waterLevel + 4, carrierPoi.z]} rotation={[0, 0.4, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[48, 18, 290]} />
            <meshStandardMaterial color="#334155" roughness={0.7} />
          </mesh>
          <mesh position={[0, 10, 0]}>
            <boxGeometry args={[62, 3, 285]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
          <mesh position={[20, 22, -25]}>
            <boxGeometry args={[12, 24, 34]} />
            <meshStandardMaterial color="#475569" />
          </mesh>
          <mesh position={[0, 12, 0]}>
            <boxGeometry args={[2, 0.2, 260]} />
            <meshBasicMaterial color="#facc15" />
          </mesh>
        </group>
      )}
    </group>
  );
}

function LivingTrafficAndBirds({ env }: { env: EnvironmentRegion }) {
  const planesRef = useRef<THREE.Group>(null);
  const birdsRef = useRef<THREE.Group>(null);
  const baseAlt = getRunwayElevation(env) + 950;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (planesRef.current) {
      planesRef.current.children.forEach((child, i) => {
        const ang = t * 0.045 + i * 2.1;
        const r = 3800 + i * 900;
        child.position.set(Math.cos(ang) * r, baseAlt + i * 450, Math.sin(ang) * r);
        child.rotation.y = -ang;
      });
    }
    if (birdsRef.current) {
      birdsRef.current.children.forEach((bird, i) => {
        const ang = t * 0.38 + i * 0.7;
        const r = 420 + (i % 5) * 90;
        bird.position.set(Math.cos(ang) * r, getRunwayElevation(env) + 85 + Math.sin(t * 3 + i) * 6, Math.sin(ang) * r);
        bird.rotation.y = -ang;
      });
    }
  });

  return (
    <>
      <group ref={planesRef}>
        {[0, 1, 2].map((i) => (
          <group key={i}>
            <mesh>
              <capsuleGeometry args={[2.5, 26, 4, 8]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <boxGeometry args={[34, 0.8, 6]} />
              <meshStandardMaterial color="#cbd5e1" />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={birdsRef}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i}>
            <boxGeometry args={[2.6, 0.15, 0.7]} />
            <meshBasicMaterial color="#1e293b" />
          </mesh>
        ))}
      </group>
    </>
  );
}

export function WorldTerrain() {
  const envId = useSimStore((s) => s.selectedEnvironmentId);
  const graphicsPreset = useSimStore((s) => s.graphicsPreset);
  const timeOfDay = useSimStore((s) => s.timeOfDay);
  const env = useMemo(() => getEnvironmentById(envId), [envId]);

  const chunkRadius = graphicsPreset === 'performance' ? 2 : graphicsPreset === 'balanced' ? 3 : 4;
  const segments = graphicsPreset === 'performance' ? 26 : graphicsPreset === 'balanced' ? 36 : 48;
  const maxTreesPerChunk = graphicsPreset === 'performance' ? 40 : graphicsPreset === 'balanced' ? 110 : 220;

  const [centerCell, setCenterCell] = useState<[number, number]>([0, 0]);
  const waterRef = useRef<THREE.Mesh>(null);
  const treeInstRef = useRef<THREE.InstancedMesh>(null);

  // Track aircraft cell transitions
  useFrame(({ clock }) => {
    const f = liveFlightRef.current;
    const cx = Math.round(f.x / CHUNK_SIZE);
    const cz = Math.round(f.z / CHUNK_SIZE);
    if (cx !== centerCell[0] || cz !== centerCell[1]) {
      setCenterCell([cx, cz]);
    }
    if (waterRef.current) {
      waterRef.current.position.set(f.x, env.waterLevel + Math.sin(clock.getElapsedTime() * 1.1) * 0.45, f.z);
    }
  });

  // Generate surrounding terrain chunks
  const chunks = useMemo(() => {
    const list: ChunkData[] = [];
    for (let dx = -chunkRadius; dx <= chunkRadius; dx++) {
      for (let dz = -chunkRadius; dz <= chunkRadius; dz++) {
        list.push(buildChunkData(centerCell[0] + dx, centerCell[1] + dz, env, segments, maxTreesPerChunk));
      }
    }
    return list;
  }, [centerCell, env, chunkRadius, segments, maxTreesPerChunk]);

  // Dispose geometries cleanly when chunks shift
  useEffect(() => {
    return () => {
      chunks.forEach((c) => c.geometry.dispose());
    };
  }, [chunks]);

  // Combine tree matrices across active chunks into one instanced draw call
  const allTrees = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    chunks.forEach((c) => {
      c.treeTransforms.forEach((m) => list.push(m));
    });
    return list;
  }, [chunks]);

  useEffect(() => {
    const inst = treeInstRef.current;
    if (!inst) return;
    for (let i = 0; i < allTrees.length; i++) {
      inst.setMatrixAt(i, allTrees[i]);
    }
    inst.count = allTrees.length;
    inst.instanceMatrix.needsUpdate = true;
  }, [allTrees]);

  const isNight = timeOfDay < 5.5 || timeOfDay > 19.5;

  return (
    <group>
      {chunks.map((chunk) => (
        <mesh
          key={`${chunk.cx}_${chunk.cz}_${env.id}`}
          geometry={chunk.geometry}
          position={[chunk.cx * CHUNK_SIZE, 0, chunk.cz * CHUNK_SIZE]}
          receiveShadow
        >
          <meshStandardMaterial vertexColors roughness={0.92} metalness={0.04} />
        </mesh>
      ))}

      {/* Instanced 3D Vegetation */}
      {allTrees.length > 0 && (
        <instancedMesh
          key={`trees_${env.id}_${allTrees.length}`}
          ref={treeInstRef}
          args={[undefined, undefined, allTrees.length]}
          frustumCulled={false}
        >
          <coneGeometry args={[11, 34, 6]} />
          <meshLambertMaterial color={env.palette.forest} />
        </instancedMesh>
      )}

      {/* Animated Reflective Ocean / Lake Plane */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[42000, 42000]} />
        <meshStandardMaterial
          color={env.palette.water}
          roughness={0.18}
          metalness={0.62}
          transparent
          opacity={0.9}
        />
      </mesh>

      <AirportAndLandmarks env={env} isNight={isNight} />
      <LivingTrafficAndBirds env={env} />
    </group>
  );
}
