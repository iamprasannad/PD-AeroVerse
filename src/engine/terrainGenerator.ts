import { EnvironmentRegion } from '../types/simulator';

// Deterministic fast 2D value/gradient noise for real-time terrain streaming & collision
function hash2(ix: number, iz: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const v00 = hash2(ix, iz, seed);
  const v10 = hash2(ix + 1, iz, seed);
  const v01 = hash2(ix, iz + 1, seed);
  const v11 = hash2(ix + 1, iz + 1, seed);

  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fz;
}

export function fbm(x: number, z: number, seed: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq, seed + i * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

export function ridgeFbm(x: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = noise2D(x * freq, z * freq, seed + i * 137);
    const ridge = 1 - Math.abs(n * 2 - 1);
    value += amp * ridge * ridge;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return value / norm;
}

// Runway lies centered at (0, 0) extending along -Z to +Z (length 1800m, width 90m apron)
export function getRunwayElevation(env: EnvironmentRegion): number {
  return Math.max(env.waterLevel + 18, env.baseElevation + 25);
}

export function sampleTerrainHeight(x: number, z: number, env: EnvironmentRegion): number {
  const scale = 0.00022;
  const n1 = fbm(x * scale, z * scale, env.seed, 5);
  const r1 = ridgeFbm(x * scale * 1.4, z * scale * 1.4, env.seed + 777, 4);

  let rawH = env.baseElevation + (n1 - 0.38) * env.mountainScale * 0.75 + Math.pow(r1, 1.35) * env.mountainScale * env.roughness * 0.65;

  // Regional character shaping
  if (env.id === 'grand-canyon') {
    // Terraced stepped canyon mesas + carved river gorge
    const canyonMask = Math.abs(Math.sin(x * 0.00045 + fbm(x * 0.0003, z * 0.0003, env.seed) * 2.2));
    rawH = env.baseElevation + Math.floor(canyonMask * 6) * (env.mountainScale * 0.14);
  } else if (env.id === 'japanese-mountains') {
    // Iconic volcanic cone near (2400, -4500)
    const dx = x - 2400;
    const dz = z + 4500;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 2600) {
      const cone = Math.max(0, 1 - dist / 2600);
      rawH += Math.pow(cone, 1.45) * 2650;
    }
  } else if (env.id === 'pacific-ocean' || env.id === 'tropical-islands') {
    // Archipelago island clusters
    const islandNoise = fbm(x * 0.00028, z * 0.00028, env.seed + 55, 4);
    if (islandNoise < 0.54) {
      rawH = env.waterLevel - 40 * (0.54 - islandNoise) * 10;
    }
  } else if (env.id === 'scandinavian-fjords') {
    // Steep fjord channels carved toward waterLevel
    const fjordChannel = Math.abs(Math.sin(x * 0.00055 + z * 0.00025 + n1 * 2.0));
    if (fjordChannel < 0.22) {
      rawH = env.waterLevel - 15;
    }
  }

  // Smoothly flatten airfield plateau around (0, 0) so runway & taxiway sit naturally
  const runwayElev = getRunwayElevation(env);
  const rx = Math.abs(x);
  const rz = Math.abs(z);
  if (rx < 650 && rz < 1450) {
    const blendX = Math.max(0, Math.min(1, (rx - 220) / 430));
    const blendZ = Math.max(0, Math.min(1, (rz - 950) / 500));
    const t = smoothstep(Math.max(blendX, blendZ));
    rawH = runwayElev + (rawH - runwayElev) * t;
  }

  return rawH;
}

export function getTerrainColor(height: number, slope: number, env: EnvironmentRegion): [number, number, number] {
  const { palette, waterLevel, snowLine } = env;

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  };

  if (height <= waterLevel + 6) {
    return hexToRgb(palette.sand);
  }
  if (height >= snowLine && slope < 0.55) {
    return hexToRgb(palette.snow);
  }
  if (slope > 0.42 || height > snowLine - 180) {
    return hexToRgb(palette.rock);
  }
  if (height > waterLevel + 160 && env.treeDensity > 0.15) {
    return hexToRgb(palette.forest);
  }
  return hexToRgb(palette.lowland);
}
