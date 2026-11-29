import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AircraftLivery, AircraftSpec } from '../types/simulator';

export interface AircraftVisualState {
  aileron: number;
  elevator: number;
  rudder: number;
  flaps: number;
  airbrake: number;
  gearTransition: number;
  canopyOpen: number;
  throttle: number;
  afterburner: boolean;
  lightsOn: boolean;
  airspeedKt: number;
  gForce: number;
  altitudeM: number;
  onGround: boolean;
}

interface Props {
  aircraft: AircraftSpec;
  livery: AircraftLivery;
  visualStateRef: React.MutableRefObject<AircraftVisualState>;
  hideCockpitInterior?: boolean;
}

function makeWingGeometry(points: Array<[number, number]>, thickness = 0.14): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.25,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function AircraftExterior({ aircraft, livery, visualStateRef, hideCockpitInterior = false }: Props) {
  const { archetype, aero } = aircraft;

  const leftAileronRef = useRef<THREE.Mesh>(null);
  const rightAileronRef = useRef<THREE.Mesh>(null);
  const leftFlapRef = useRef<THREE.Mesh>(null);
  const rightFlapRef = useRef<THREE.Mesh>(null);
  const leftElevRef = useRef<THREE.Mesh>(null);
  const rightElevRef = useRef<THREE.Mesh>(null);
  const rudderRef = useRef<THREE.Group>(null);
  const rudder2Ref = useRef<THREE.Group>(null);
  const leftCanardRef = useRef<THREE.Mesh>(null);
  const rightCanardRef = useRef<THREE.Mesh>(null);
  const leftWingPivotRef = useRef<THREE.Group>(null);
  const rightWingPivotRef = useRef<THREE.Group>(null);
  const airbrakeRef = useRef<THREE.Mesh>(null);
  const canopyGroupRef = useRef<THREE.Group>(null);

  const noseGearRef = useRef<THREE.Group>(null);
  const leftGearRef = useRef<THREE.Group>(null);
  const rightGearRef = useRef<THREE.Group>(null);
  const wheelRefs = useRef<Array<THREE.Mesh | null>>([]);

  const afterburnerRef = useRef<THREE.Group>(null);
  const contrailLeftRef = useRef<THREE.Mesh>(null);
  const contrailRightRef = useRef<THREE.Mesh>(null);
  const navLightsRef = useRef<THREE.Group>(null);

  const isDelta = archetype === 'delta-canard' || archetype === 'delta-tail';
  const isStealth = archetype === 'stealth-twin' || archetype === 'stealth-single';
  const isTwinTail = archetype === 'twin-tail-swept' || archetype === 'stealth-twin' || archetype === 'twin-boom-early';
  const isNeedle = archetype === 'needle-interceptor';

  // Procedural Wing, Canard, Tail geometries tailored per archetype
  const geos = useMemo(() => {
    const span = isNeedle ? 3.5 : isDelta ? 4.8 : 5.6;
    const rootChord = isDelta ? 6.2 : isStealth ? 5.2 : 3.9;
    const tipChord = isDelta ? 1.1 : isStealth ? 1.4 : 1.1;
    const sweepBack = isNeedle ? 1.8 : isDelta ? 4.4 : 2.9;

    const rightWingGeo = makeWingGeometry([
      [0.65, -rootChord * 0.45],
      [span, sweepBack - tipChord * 0.4],
      [span, sweepBack + tipChord * 0.6],
      [0.65, rootChord * 0.55],
    ]);

    const leftWingGeo = makeWingGeometry([
      [-0.65, -rootChord * 0.45],
      [-span, sweepBack - tipChord * 0.4],
      [-span, sweepBack + tipChord * 0.6],
      [-0.65, rootChord * 0.55],
    ]);

    const tailFinGeo = makeWingGeometry(
      [
        [0, 0],
        [0, 2.35],
        [1.55, 2.35],
        [2.5, 0],
      ],
      0.1
    );
    // Stand vertical stabilizer upright
    tailFinGeo.rotateZ(Math.PI / 2);

    const hTailGeo = makeWingGeometry([
      [0.45, -1.0],
      [2.6, 0.45],
      [2.6, 1.35],
      [0.45, 0.85],
    ]);
    const hTailLeftGeo = makeWingGeometry([
      [-0.45, -1.0],
      [-2.6, 0.45],
      [-2.6, 1.35],
      [-0.45, 0.85],
    ]);

    const canardGeo = makeWingGeometry([
      [0.55, -0.55],
      [2.05, 0.25],
      [2.05, 0.85],
      [0.55, 0.65],
    ], 0.09);
    const canardLeftGeo = makeWingGeometry([
      [-0.55, -0.55],
      [-2.05, 0.25],
      [-2.05, 0.85],
      [-0.55, 0.65],
    ], 0.09);

    return { rightWingGeo, leftWingGeo, tailFinGeo, hTailGeo, hTailLeftGeo, canardGeo, canardLeftGeo, span };
  }, [isDelta, isNeedle, isStealth]);

  useFrame(({ clock }, dt) => {
    const v = visualStateRef.current;

    // Ailerons / Elevons
    const aileronAngle = v.aileron * 0.38;
    const elevAngle = v.elevator * 0.35;
    if (leftAileronRef.current) leftAileronRef.current.rotation.x = isDelta ? -aileronAngle + elevAngle : -aileronAngle;
    if (rightAileronRef.current) rightAileronRef.current.rotation.x = isDelta ? aileronAngle + elevAngle : aileronAngle;

    // Flaps
    if (leftFlapRef.current) leftFlapRef.current.rotation.x = v.flaps * 0.52;
    if (rightFlapRef.current) rightFlapRef.current.rotation.x = v.flaps * 0.52;

    // Elevators & Canards
    if (leftElevRef.current) leftElevRef.current.rotation.x = elevAngle;
    if (rightElevRef.current) rightElevRef.current.rotation.x = elevAngle;
    if (leftCanardRef.current) leftCanardRef.current.rotation.x = -elevAngle * 0.7;
    if (rightCanardRef.current) rightCanardRef.current.rotation.x = -elevAngle * 0.7;

    // Rudders
    if (rudderRef.current) rudderRef.current.rotation.y = -v.rudder * 0.42;
    if (rudder2Ref.current) rudder2Ref.current.rotation.y = -v.rudder * 0.42;

    // Swing-wing sweep with Mach/airspeed
    if (aero.swingWing && leftWingPivotRef.current && rightWingPivotRef.current) {
      const sweepFactor = THREE.MathUtils.clamp((v.airspeedKt - 180) / 420, 0, 1);
      leftWingPivotRef.current.rotation.y = sweepFactor * 0.52;
      rightWingPivotRef.current.rotation.y = -sweepFactor * 0.52;
    }

    // Airbrake
    if (airbrakeRef.current) {
      airbrakeRef.current.rotation.x = v.airbrake * 0.65;
    }

    // Canopy animation
    if (canopyGroupRef.current) {
      canopyGroupRef.current.rotation.x = -v.canopyOpen * 0.58;
    }

    // Landing gear retraction
    const g = v.gearTransition;
    if (noseGearRef.current) {
      noseGearRef.current.rotation.x = (1 - g) * -1.48;
      noseGearRef.current.visible = g > 0.04;
    }
    if (leftGearRef.current) {
      leftGearRef.current.rotation.z = (1 - g) * 1.48;
      leftGearRef.current.visible = g > 0.04;
    }
    if (rightGearRef.current) {
      rightGearRef.current.rotation.z = (1 - g) * -1.48;
      rightGearRef.current.visible = g > 0.04;
    }

    // Wheel spin on ground
    if (v.onGround && g > 0.7) {
      const spin = (v.airspeedKt * 0.514 * dt) / 0.35;
      wheelRefs.current.forEach((w) => {
        if (w) w.rotation.x -= spin;
      });
    }

    // Afterburner & Exhaust glow
    if (afterburnerRef.current) {
      afterburnerRef.current.visible = v.throttle > 0.1;
      const flicker = 0.88 + Math.sin(clock.getElapsedTime() * 48) * 0.12;
      const len = v.afterburner ? (1.2 + v.throttle * 1.4) * flicker : 0.25 + v.throttle * 0.35;
      afterburnerRef.current.scale.set(v.afterburner ? 1.0 : 0.65, v.afterburner ? 1.0 : 0.65, len);
    }

    // Wingtip vortices / high-altitude contrails
    const showVortex = (Math.abs(v.gForce) > 3.2 && v.airspeedKt > 180) || v.altitudeM > 6200;
    if (contrailLeftRef.current && contrailRightRef.current) {
      contrailLeftRef.current.visible = showVortex;
      contrailRightRef.current.visible = showVortex;
    }

    if (navLightsRef.current) {
      navLightsRef.current.visible = v.lightsOn;
    }
  });

  const engineOffsets = aero.twinEngine ? [-0.58, 0.58] : [0];
  const noseLen = isStealth ? 4.4 : 4.1;
  const wingZ = isDelta ? 1.3 : 0.6;
  const cantAngle = isStealth ? 0.38 : isTwinTail ? 0.16 : 0;

  return (
    <group>
      {/* Main Fuselage */}
      <mesh castShadow receiveShadow rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.6]}>
        <cylinderGeometry args={[isStealth ? 0.88 : 0.76, isStealth ? 0.96 : 0.82, 9.2, isStealth ? 6 : 16]} />
        <meshStandardMaterial color={livery.primary} metalness={0.55} roughness={0.38} />
      </mesh>

      {/* Nose Radome */}
      <mesh castShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -noseLen - 1.6]}>
        <coneGeometry args={[isStealth ? 0.85 : 0.74, noseLen, isStealth ? 6 : 16]} />
        <meshStandardMaterial color={livery.secondary} metalness={0.45} roughness={0.42} />
      </mesh>

      {/* Pitot / Nose Tip */}
      {!isStealth && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -noseLen - 3.9]}>
          <cylinderGeometry args={[0.02, 0.04, 0.9, 6]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
        </mesh>
      )}

      {/* Side Air Intakes */}
      {[-1, 1].map((side) => (
        <mesh key={side} castShadow position={[side * 0.78, -0.18, -1.1]}>
          <boxGeometry args={[0.52, 0.64, 3.6]} />
          <meshStandardMaterial color={livery.secondary} metalness={0.5} roughness={0.45} />
        </mesh>
      ))}

      {/* Cockpit Tub & Animated Canopy */}
      {!hideCockpitInterior && (
        <group position={[0, 0.68, -2.15]}>
          {/* Ejection seat silhouette */}
          <mesh position={[0, 0.18, 0.25]}>
            <boxGeometry args={[0.48, 0.85, 0.45]} />
            <meshStandardMaterial color="#1e293b" roughness={0.8} />
          </mesh>
          <group ref={canopyGroupRef} position={[0, 0.1, 0.95]}>
            <mesh position={[0, 0.18, -0.95]} scale={[0.58, 0.52, 1.85]}>
              <sphereGeometry args={[0.85, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshPhysicalMaterial
                color={isStealth ? '#d4a359' : '#7dd3fc'}
                transparent
                opacity={0.42}
                roughness={0.08}
                metalness={0.25}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* Dorsal Spine & Airbrake */}
      <mesh castShadow position={[0, 0.78, 1.5]}>
        <boxGeometry args={[0.75, 0.45, 5.2]} />
        <meshStandardMaterial color={livery.secondary} metalness={0.45} roughness={0.45} />
      </mesh>
      <mesh ref={airbrakeRef} position={[0, 1.02, 1.9]} castShadow>
        <boxGeometry args={[0.68, 0.08, 1.4]} />
        <meshStandardMaterial color={livery.accent} metalness={0.6} roughness={0.35} />
      </mesh>

      {/* Main Wings & Control Surfaces */}
      <group position={[0, 0, wingZ]}>
        <group ref={rightWingPivotRef}>
          <mesh geometry={geos.rightWingGeo} castShadow receiveShadow>
            <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh ref={rightFlapRef} position={[1.9, -0.04, isDelta ? 2.8 : 1.7]}>
            <boxGeometry args={[1.6, 0.08, 0.55]} />
            <meshStandardMaterial color={livery.secondary} />
          </mesh>
          <mesh ref={rightAileronRef} position={[3.6, -0.04, isDelta ? 3.2 : 2.1]}>
            <boxGeometry args={[1.5, 0.07, 0.48]} />
            <meshStandardMaterial color={livery.accent} />
          </mesh>
        </group>

        <group ref={leftWingPivotRef}>
          <mesh geometry={geos.leftWingGeo} castShadow receiveShadow>
            <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh ref={leftFlapRef} position={[-1.9, -0.04, isDelta ? 2.8 : 1.7]}>
            <boxGeometry args={[1.6, 0.08, 0.55]} />
            <meshStandardMaterial color={livery.secondary} />
          </mesh>
          <mesh ref={leftAileronRef} position={[-3.6, -0.04, isDelta ? 3.2 : 2.1]}>
            <boxGeometry args={[1.5, 0.07, 0.48]} />
            <meshStandardMaterial color={livery.accent} />
          </mesh>
        </group>
      </group>

      {/* Foreplane Canards (Rafale, Typhoon, Gripen, Su-30, J-20, Tejas Mk2, etc.) */}
      {aero.hasCanards && (
        <group position={[0, 0.25, -1.9]}>
          <mesh ref={rightCanardRef} geometry={geos.canardGeo} castShadow>
            <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh ref={leftCanardRef} geometry={geos.canardLeftGeo} castShadow>
            <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Horizontal Tailplanes (for non-tailless-delta designs) */}
      {!isDelta && (
        <group position={[0, 0.05, 4.65]}>
          <mesh ref={rightElevRef} geometry={geos.hTailGeo} castShadow>
            <meshStandardMaterial color={livery.secondary} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh ref={leftElevRef} geometry={geos.hTailLeftGeo} castShadow>
            <meshStandardMaterial color={livery.secondary} metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Vertical Stabilizer(s) & Rudders */}
      {isTwinTail ? (
        <>
          <group position={[-0.95, 0.72, 3.8]} rotation={[0, 0, cantAngle]}>
            <mesh geometry={geos.tailFinGeo} castShadow>
              <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
            </mesh>
            <group ref={rudderRef} position={[0, 1.1, 1.95]}>
              <mesh>
                <boxGeometry args={[0.08, 1.85, 0.45]} />
                <meshStandardMaterial color={livery.accent} />
              </mesh>
            </group>
          </group>
          <group position={[0.95, 0.72, 3.8]} rotation={[0, 0, -cantAngle]}>
            <mesh geometry={geos.tailFinGeo} castShadow>
              <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
            </mesh>
            <group ref={rudder2Ref} position={[0, 1.1, 1.95]}>
              <mesh>
                <boxGeometry args={[0.08, 1.85, 0.45]} />
                <meshStandardMaterial color={livery.accent} />
              </mesh>
            </group>
          </group>
        </>
      ) : (
        <group position={[0, 0.72, 3.65]}>
          <mesh geometry={geos.tailFinGeo} castShadow>
            <meshStandardMaterial color={livery.primary} metalness={0.5} roughness={0.4} />
          </mesh>
          <group ref={rudderRef} position={[0, 1.15, 2.05]}>
            <mesh>
              <boxGeometry args={[0.08, 1.95, 0.5]} />
              <meshStandardMaterial color={livery.accent} />
            </mesh>
          </group>
        </group>
      )}

      {/* Engine Nozzles & Dynamic Afterburner Plume */}
      {engineOffsets.map((ox, idx) => (
        <mesh key={idx} rotation={[Math.PI / 2, 0, 0]} position={[ox, -0.05, 5.45]}>
          <cylinderGeometry args={[0.42, 0.5, 0.85, 12]} />
          <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}

      <group ref={afterburnerRef} position={[0, -0.05, 5.9]}>
        {engineOffsets.map((ox, idx) => (
          <group key={idx} position={[ox, 0, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 1.1]}>
              <coneGeometry args={[0.38, 2.2, 12]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.78} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.7]}>
              <coneGeometry args={[0.22, 1.4, 10]} />
              <meshBasicMaterial color="#fb923c" transparent opacity={0.9} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Retractable Tricycle Landing Gear */}
      <group ref={noseGearRef} position={[0, -0.65, -3.5]}>
        <mesh position={[0, -0.58, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 1.15, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
        <mesh
          ref={(el) => { wheelRefs.current[0] = el; }}
          rotation={[0, 0, Math.PI / 2]}
          position={[0, -1.15, 0]}
        >
          <cylinderGeometry args={[0.25, 0.25, 0.18, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.9} />
        </mesh>
      </group>

      <group ref={leftGearRef} position={[-1.35, -0.5, 1.1]}>
        <mesh position={[0, -0.65, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 1.3, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
        <mesh
          ref={(el) => { wheelRefs.current[1] = el; }}
          rotation={[0, 0, Math.PI / 2]}
          position={[-0.12, -1.28, 0]}
        >
          <cylinderGeometry args={[0.35, 0.35, 0.22, 14]} />
          <meshStandardMaterial color="#111827" roughness={0.9} />
        </mesh>
      </group>

      <group ref={rightGearRef} position={[1.35, -0.5, 1.1]}>
        <mesh position={[0, -0.65, 0]}>
          <cylinderGeometry args={[0.08, 0.08, 1.3, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
        </mesh>
        <mesh
          ref={(el) => { wheelRefs.current[2] = el; }}
          rotation={[0, 0, Math.PI / 2]}
          position={[0.12, -1.28, 0]}
        >
          <cylinderGeometry args={[0.35, 0.35, 0.22, 14]} />
          <meshStandardMaterial color="#111827" roughness={0.9} />
        </mesh>
      </group>

      {/* Wingtip Vapor / Contrails */}
      <mesh ref={contrailLeftRef} position={[-geos.span, 0, 12]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <cylinderGeometry args={[0.03, 0.35, 18, 8]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.35} />
      </mesh>
      <mesh ref={contrailRightRef} position={[geos.span, 0, 12]} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <cylinderGeometry args={[0.03, 0.35, 18, 8]} />
        <meshBasicMaterial color="#f8fafc" transparent opacity={0.35} />
      </mesh>

      {/* Navigation & Landing Lights */}
      <group ref={navLightsRef}>
        <mesh position={[-geos.span, 0.04, 3.2]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
        <mesh position={[geos.span, 0.04, 3.2]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshBasicMaterial color="#22c55e" />
        </mesh>
        <mesh position={[0, 2.9, 5.2]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      </group>
    </group>
  );
}
