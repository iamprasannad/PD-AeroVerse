import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { liveFlightRef, useSimStore } from '../state/useSimStore';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  uniform vec3 uSunDir;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform float uNightFactor;
  uniform float uStarVisibility;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    float horizonBlend = pow(1.0 - clamp(abs(y), 0.0, 1.0), 2.8);
    vec3 sky = y >= 0.0
      ? mix(uZenithColor, uHorizonColor, horizonBlend)
      : mix(uHorizonColor, uGroundColor, clamp(-y * 3.5, 0.0, 1.0));

    // Sun glow and disk
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunHalo = pow(sunDot, 12.0) * 0.45 * (1.0 - uNightFactor * 0.8);
    float sunCore = smoothstep(0.9992, 0.9997, sunDot) * (1.0 - uNightFactor * 0.9);
    vec3 sunTint = mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.52, 0.22), clamp(1.0 - abs(uSunDir.y) * 2.5, 0.0, 1.0));
    sky += sunTint * (sunHalo + sunCore * 2.2);

    // Moon opposite sun at night
    vec3 moonDir = -normalize(uSunDir);
    float moonDot = max(dot(dir, moonDir), 0.0);
    float moonDisk = smoothstep(0.9994, 0.99975, moonDot) * uNightFactor;
    float moonGlow = pow(moonDot, 42.0) * 0.22 * uNightFactor;
    sky += vec3(0.78, 0.86, 1.0) * (moonDisk * 1.4 + moonGlow);

    // Crisp starfield in upper hemisphere at night
    if (y > 0.03 && uStarVisibility > 0.01) {
      vec3 starGrid = floor(dir * 260.0);
      float starNoise = hash(starGrid);
      if (starNoise > 0.9965) {
        float brightness = (starNoise - 0.9965) / 0.0035;
        sky += vec3(0.85, 0.92, 1.0) * brightness * uStarVisibility * smoothstep(0.03, 0.25, y);
      }
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export function computeSkyAtmosphere(timeOfDay: number, weather: string) {
  // Sun elevation angle: 6:00 = 0 rad, 12:00 = +pi/2, 18:00 = pi, 24:00 = -pi/2
  const dayAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
  const sunY = Math.sin(dayAngle);
  const sunX = Math.cos(dayAngle) * 0.82;
  const sunZ = -0.57;
  const sunDir = new THREE.Vector3(sunX, sunY, sunZ).normalize();

  const daylight = THREE.MathUtils.clamp((sunY + 0.14) / 0.45, 0, 1);
  const golden = THREE.MathUtils.clamp(1 - Math.abs(sunY - 0.04) / 0.22, 0, 1);
  const night = 1 - daylight;

  const isStorm = weather === 'thunderstorm' || weather === 'heavy-rain' || weather === 'overcast';
  const isDust = weather === 'dust-haze';

  const dayZenith = new THREE.Color('#1358a8');
  const duskZenith = new THREE.Color('#1e2952');
  const nightZenith = new THREE.Color('#040814');

  const dayHorizon = new THREE.Color('#9bd1f5');
  const duskHorizon = new THREE.Color('#f47c48');
  const nightHorizon = new THREE.Color('#0c172b');

  const zenith = nightZenith.clone().lerp(dayZenith, daylight).lerp(duskZenith, golden * 0.65);
  const horizon = nightHorizon.clone().lerp(dayHorizon, daylight).lerp(duskHorizon, golden * 0.82);

  if (isStorm) {
    zenith.lerp(new THREE.Color('#334155'), 0.65);
    horizon.lerp(new THREE.Color('#475569'), 0.68);
  } else if (isDust) {
    horizon.lerp(new THREE.Color('#c89c68'), 0.6);
  }

  const sunColor = new THREE.Color('#fff7e6').lerp(new THREE.Color('#ff8844'), golden * 0.85);
  if (night > 0.75) {
    sunColor.set('#6f93c7'); // Cool moonlight directional fill
  }

  return {
    sunDir,
    zenith,
    horizon,
    ground: horizon.clone().multiplyScalar(0.35),
    sunColor,
    sunIntensity: Math.max(0.28, daylight * (isStorm ? 0.6 : 1.75)),
    ambientIntensity: 0.28 + daylight * 0.65,
    nightFactor: night,
    starVisibility: THREE.MathUtils.clamp((night - 0.45) * 1.8, 0, 1) * (isStorm ? 0.15 : 1),
  };
}

export function SkyAndAtmosphere() {
  const skyRef = useRef<THREE.Mesh>(null);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);

  const timeOfDay = useSimStore((s) => s.timeOfDay);
  const timePaused = useSimStore((s) => s.timePaused);
  const timeScale = useSimStore((s) => s.timeScale);
  const weather = useSimStore((s) => s.weather);
  const visibilityKm = useSimStore((s) => s.visibilityKm);
  const graphicsPreset = useSimStore((s) => s.graphicsPreset);
  const setSetting = useSimStore((s) => s.setSetting);

  const uniforms = useMemo(
    () => ({
      uSunDir: { value: new THREE.Vector3(0.5, 0.5, -0.5) },
      uZenithColor: { value: new THREE.Color('#1358a8') },
      uHorizonColor: { value: new THREE.Color('#9bd1f5') },
      uGroundColor: { value: new THREE.Color('#1e293b') },
      uNightFactor: { value: 0 },
      uStarVisibility: { value: 0 },
    }),
    []
  );

  useFrame(({ scene }, dt) => {
    // Advance day-night cycle smoothly when unpaused
    if (!timePaused && dt < 0.2) {
      const nextTime = (timeOfDay + (dt * timeScale) / 3600) % 24;
      if (Math.abs(nextTime - timeOfDay) > 0.0005) {
        setSetting('timeOfDay', nextTime);
      }
    }

    const atmo = computeSkyAtmosphere(timeOfDay, weather);
    uniforms.uSunDir.value.copy(atmo.sunDir);
    uniforms.uZenithColor.value.copy(atmo.zenith);
    uniforms.uHorizonColor.value.copy(atmo.horizon);
    uniforms.uGroundColor.value.copy(atmo.ground);
    uniforms.uNightFactor.value = atmo.nightFactor;
    uniforms.uStarVisibility.value = atmo.starVisibility;

    const f = liveFlightRef.current;
    if (skyRef.current) {
      skyRef.current.position.set(f.x, f.y, f.z);
    }

    if (sunLightRef.current) {
      const lightDir = atmo.nightFactor > 0.75 ? atmo.sunDir.clone().negate() : atmo.sunDir;
      sunLightRef.current.position.set(
        f.x + lightDir.x * 3500,
        f.y + Math.max(250, lightDir.y * 3500),
        f.z + lightDir.z * 3500
      );
      sunLightRef.current.target.position.set(f.x, f.y - 100, f.z);
      sunLightRef.current.target.updateMatrixWorld();
      sunLightRef.current.color.copy(atmo.sunColor);
      sunLightRef.current.intensity = atmo.sunIntensity;
    }

    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(atmo.horizon);
      hemiLightRef.current.groundColor.copy(atmo.ground);
      hemiLightRef.current.intensity = atmo.ambientIntensity;
    }

    // Dynamic atmospheric fog matched to weather & visibility
    const weatherFogMult =
      weather === 'dense-fog'
        ? 0.09
        : weather === 'morning-mist'
        ? 0.26
        : weather === 'heavy-rain' || weather === 'thunderstorm'
        ? 0.35
        : weather === 'dust-haze'
        ? 0.42
        : 1.0;

    const fogFar = Math.max(950, visibilityKm * 850 * weatherFogMult);
    if (scene.fog && scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(atmo.horizon);
      scene.fog.near = fogFar * 0.14;
      scene.fog.far = fogFar;
    } else {
      scene.fog = new THREE.Fog(atmo.horizon.clone(), fogFar * 0.14, fogFar);
    }
  });

  const shadowSize = graphicsPreset === 'ultra' ? 2048 : graphicsPreset === 'high' ? 1024 : 512;

  return (
    <>
      <mesh ref={skyRef} frustumCulled={false}>
        <sphereGeometry args={[28000, 32, 24]} />
        <shaderMaterial
          vertexShader={SKY_VERTEX_SHADER}
          fragmentShader={SKY_FRAGMENT_SHADER}
          uniforms={uniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
      <hemisphereLight ref={hemiLightRef} intensity={0.75} />
      <directionalLight
        ref={sunLightRef}
        castShadow={graphicsPreset !== 'performance'}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={100}
        shadow-camera-far={7000}
        shadow-camera-left={-900}
        shadow-camera-right={900}
        shadow-camera-top={900}
        shadow-camera-bottom={-900}
        intensity={1.5}
      />
    </>
  );
}
