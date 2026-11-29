import { AircraftSpec, DifficultyMode, EnvironmentRegion, FlightPhysicsState, WeatherPreset } from '../types/simulator';
import { getRunwayElevation, sampleTerrainHeight } from './terrainGenerator';

export interface ControlInputs {
  pitch: number; // -1..1 (positive = nose up)
  roll: number;  // -1..1 (positive = roll right)
  yaw: number;   // -1..1 (positive = yaw right)
  throttleDelta: number; // -1..1
  directThrottle?: number; // 0..1 (for HOTAS / UI slider)
}

const WEATHER_WIND_MS: Record<WeatherPreset, number> = {
  clear: 3,
  'partly-cloudy': 5,
  overcast: 7,
  'morning-mist': 2,
  'dense-fog': 2,
  'light-rain': 9,
  'heavy-rain': 14,
  thunderstorm: 21,
  snowfall: 10,
  'dust-haze': 11,
  'strong-winds': 25,
  'high-altitude-clouds': 8,
};

export function createInitialFlightState(
  aircraft: AircraftSpec,
  env: EnvironmentRegion,
  startMode: string
): FlightPhysicsState {
  const runwayY = getRunwayElevation(env);
  let x = 0;
  let y = runwayY + 2.3;
  let z = 720;
  let speedMs = 0;
  let throttle = 0.08;
  let gearDown = true;
  let flaps = 0.5;
  let onGround = true;
  let engineRunning = true;
  let canopyOpen = 0;

  if (startMode === 'runway-parked') {
    throttle = 0;
    engineRunning = false;
    canopyOpen = 0.85;
  } else if (startMode === 'airborne' || startMode === 'free-flight') {
    y = Math.max(runwayY + 950, 1400);
    z = 1600;
    speedMs = aircraft.aero.cruiseSpeedKt * 0.514444;
    throttle = 0.72;
    gearDown = false;
    flaps = 0;
    onGround = false;
  } else if (startMode === 'above-clouds') {
    y = Math.max(runwayY + 2800, 4200);
    z = 2200;
    speedMs = aircraft.aero.cruiseSpeedKt * 1.15 * 0.514444;
    throttle = 0.82;
    gearDown = false;
    flaps = 0;
    onGround = false;
  } else if (startMode === 'mountain-explore') {
    y = Math.max(runwayY + 1400, 2900);
    x = -600;
    z = 1800;
    speedMs = aircraft.aero.cruiseSpeedKt * 0.514444;
    throttle = 0.75;
    gearDown = false;
    flaps = 0;
    onGround = false;
  }

  // Aircraft initially faces North (-Z => yaw = 0)
  const vx = 0;
  const vy = 0;
  const vz = -speedMs;

  return {
    x,
    y,
    z,
    pitch: onGround ? 0.01 : 0.02,
    yaw: 0,
    roll: 0,
    vx,
    vy,
    vz,
    airspeedMs: speedMs,
    airspeedKt: speedMs * 1.94384,
    mach: speedMs / 340.3,
    verticalSpeedMs: 0,
    verticalSpeedFpm: 0,
    altitudeM: y,
    altitudeFt: y * 3.28084,
    aglM: Math.max(0, y - runwayY),
    headingDeg: 0,
    aoaDeg: 1.5,
    gForce: 1.0,
    pitchRate: 0,
    yawRate: 0,
    rollRate: 0,
    throttle,
    afterburner: false,
    engineRunning,
    engineRpm: engineRunning ? (onGround ? 62 : 88) : 0,
    fuelPct: 100,
    gearDown,
    gearTransition: gearDown ? 1 : 0,
    flaps,
    airbrake: 0,
    canopyOpen,
    lightsOn: true,
    onGround,
    stalling: false,
    overspeed: false,
    lowAltitudeWarn: false,
    aileronInput: 0,
    elevatorInput: 0,
    rudderInput: 0,
    flightTimeSec: 0,
    distanceKm: 0,
    smoothnessScore: 100,
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function stepFlightPhysics(
  s: FlightPhysicsState,
  dt: number,
  inputs: ControlInputs,
  aircraft: AircraftSpec,
  env: EnvironmentRegion,
  difficulty: DifficultyMode,
  weather: WeatherPreset,
  windIntensity: number,
  fuelSimulation: boolean,
  flightAssist: boolean
): void {
  const safeDt = Math.min(dt, 0.05);
  const { aero } = aircraft;

  // Throttle & Engine Spool
  if (inputs.directThrottle !== undefined) {
    s.throttle = clamp(inputs.directThrottle, 0, 1);
  } else if (Math.abs(inputs.throttleDelta) > 0.001) {
    s.throttle = clamp(s.throttle + inputs.throttleDelta * safeDt * 0.45, 0, 1);
  }

  const targetRpm = s.engineRunning ? 55 + s.throttle * 48 : 0;
  s.engineRpm += (targetRpm - s.engineRpm) * Math.min(1, safeDt * 2.5);
  s.afterburner = s.engineRunning && aero.hasAfterburner && s.throttle > 0.88 && s.fuelPct > 0.1;

  // Fuel consumption
  if (fuelSimulation && s.engineRunning && s.fuelPct > 0) {
    const burnRate = (0.015 + s.throttle * 0.055 + (s.afterburner ? 0.11 : 0)) * safeDt;
    s.fuelPct = Math.max(0, s.fuelPct - burnRate);
    if (s.fuelPct <= 0) {
      s.engineRunning = false;
    }
  }

  // Smooth gear transition
  const gearTarget = s.gearDown ? 1 : 0;
  if (Math.abs(s.gearTransition - gearTarget) > 0.001) {
    const dir = Math.sign(gearTarget - s.gearTransition);
    s.gearTransition = clamp(s.gearTransition + dir * safeDt * 0.45, 0, 1);
  }

  // Atmospheric density (ISA approximation) & speed of sound
  const altKm = clamp(s.y / 1000, 0, 24);
  const airDensity = 1.225 * Math.exp(-altKm / 8.5);
  const tempK = Math.max(216.65, 288.15 - 6.5 * altKm);
  const speedOfSound = 20.05 * Math.sqrt(tempK);

  // Aircraft body forward, up, right vectors from yaw, pitch, roll (YXZ order)
  const cy = Math.cos(s.yaw);
  const sy = Math.sin(s.yaw);
  const cp = Math.cos(s.pitch);
  const sp = Math.sin(s.pitch);
  const cr = Math.cos(s.roll);
  const sr = Math.sin(s.roll);

  // Forward (-Z rotated by yaw/pitch)
  const fx = -sy * cp;
  const fy = sp;
  const fz = -cy * cp;

  // Right (+X rotated by yaw/pitch/roll)
  const rx = cy * cr + sy * sp * sr;
  const ry = cp * sr;
  const rz = -sy * cr + cy * sp * sr;

  // Up (+Y = right x forward)
  const ux = ry * fz - rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy - ry * fx;

  // Relative wind velocity (include weather wind in advanced/intermediate)
  const windFactor = difficulty === 'beginner' ? 0.15 : difficulty === 'intermediate' ? 0.55 : 1.0;
  const baseWind = WEATHER_WIND_MS[weather] * windIntensity * windFactor;
  const windX = Math.sin(s.flightTimeSec * 0.25) * baseWind * 0.6;
  const windZ = Math.cos(s.flightTimeSec * 0.18) * baseWind * 0.4;
  const turbY =
    weather === 'thunderstorm' || weather === 'strong-winds'
      ? Math.sin(s.flightTimeSec * 5.7) * Math.cos(s.flightTimeSec * 3.1) * baseWind * 0.28
      : Math.sin(s.flightTimeSec * 2.1) * baseWind * 0.06;

  const relVx = s.vx - windX;
  const relVy = s.vy - turbY;
  const relVz = s.vz - windZ;

  const forwardSpeed = relVx * fx + relVy * fy + relVz * fz;
  const upSpeed = relVx * ux + relVy * uy + relVz * uz;
  const sideSpeed = relVx * rx + relVy * ry + relVz * rz;
  const speedSq = relVx * relVx + relVy * relVy + relVz * relVz;
  const speed = Math.sqrt(speedSq);

  // Angle of attack (degrees)
  const aoaRad = speed > 5 ? Math.atan2(-upSpeed, Math.max(5, forwardSpeed)) : 0;
  const aoaDeg = (aoaRad * 180) / Math.PI;
  s.aoaDeg = aoaDeg;

  // Stall check
  const stallKt = aero.stallSpeedKt * (1 - s.flaps * 0.16);
  const currentKt = speed * 1.94384;
  const stallAoALimit = aero.hasCanards ? 30 : 23;
  s.stalling = !s.onGround && (currentKt < stallKt || Math.abs(aoaDeg) > stallAoALimit);

  // Control effectiveness scales with dynamic pressure
  const authority = s.onGround
    ? clamp(speed / 45, 0.05, 1)
    : clamp(speed / 70, 0.28, 1.15) * (aero.hasVectorThrust ? 1.18 : 1);

  const deg2rad = Math.PI / 180;
  const maxPitchRate = aero.pitchRateDegSec * deg2rad;
  const maxRollRate = aero.rollRateDegSec * deg2rad;
  const maxYawRate = 28 * deg2rad;

  // Smooth input surfaces for visual animation
  s.elevatorInput += (inputs.pitch - s.elevatorInput) * Math.min(1, safeDt * 12);
  s.aileronInput += (inputs.roll - s.aileronInput) * Math.min(1, safeDt * 12);
  s.rudderInput += (inputs.yaw - s.rudderInput) * Math.min(1, safeDt * 12);

  // Assist / auto-leveling for Beginner mode or enabled Flight Assist
  let assistRoll = 0;
  let assistPitch = 0;
  if ((difficulty === 'beginner' || flightAssist) && !s.onGround) {
    if (Math.abs(inputs.roll) < 0.05) {
      assistRoll = clamp(-s.roll * 1.4, -0.7, 0.7);
    }
    if (Math.abs(inputs.pitch) < 0.05 && Math.abs(s.roll) < 0.35) {
      assistPitch = clamp(-s.pitch * 0.65, -0.35, 0.35);
    }
  }

  // Aerodynamic weathercock stability + pilot commands
  const targetPitchRate = (inputs.pitch + assistPitch) * maxPitchRate * authority - aoaRad * (difficulty === 'advanced' ? 0.35 : 0.6);
  const targetRollRate = (-inputs.roll + assistRoll) * maxRollRate * authority;
  const bankTurnYaw = Math.sin(s.roll) * (difficulty === 'beginner' ? -0.45 : -0.22);
  const targetYawRate = -inputs.yaw * maxYawRate * authority + bankTurnYaw - clamp(sideSpeed * 0.015, -0.4, 0.4);

  const responseRate = difficulty === 'beginner' ? 7.5 : difficulty === 'intermediate' ? 6.0 : 4.8;
  s.pitchRate += (targetPitchRate - s.pitchRate) * Math.min(1, safeDt * responseRate);
  s.rollRate += (targetRollRate - s.rollRate) * Math.min(1, safeDt * responseRate);
  s.yawRate += (targetYawRate - s.yawRate) * Math.min(1, safeDt * responseRate);

  // Integrate orientation cleanly
  if (s.onGround) {
    // Nosewheel steering + takeoff pitch rotation
    s.yaw += -inputs.yaw * clamp(speed / 25, 0, 1.1) * 0.85 * safeDt;
    if (speed > 45 && inputs.pitch > 0) {
      s.pitch = clamp(s.pitch + inputs.pitch * 0.35 * safeDt, -0.02, 0.28);
    } else {
      s.pitch += (0.01 - s.pitch) * Math.min(1, safeDt * 6);
    }
    s.roll += (0 - s.roll) * Math.min(1, safeDt * 8);
  } else {
    // Rotate body rates into world Euler updates
    const bankCos = Math.cos(s.roll);
    const bankSin = Math.sin(s.roll);
    s.pitch += (s.pitchRate * bankCos - s.yawRate * bankSin) * safeDt;
    s.yaw += ((s.pitchRate * bankSin + s.yawRate * bankCos) / Math.max(0.25, Math.cos(s.pitch))) * safeDt;
    s.roll += s.rollRate * safeDt;

    // Stall nose drop in advanced/intermediate
    if (s.stalling && difficulty !== 'beginner') {
      s.pitch -= 0.25 * safeDt;
    }

    // Wrap angles cleanly
    s.pitch = clamp(s.pitch, -1.45, 1.45);
    if (s.roll > Math.PI) s.roll -= Math.PI * 2;
    if (s.roll < -Math.PI) s.roll += Math.PI * 2;
  }

  // Forces Calculation (per unit mass -> accelerations)
  const massKg = aero.emptyWeightKg * 1.25;
  const gravity = 9.81;

  // Thrust
  const engineFactor = s.engineRunning ? (s.engineRpm / 100) : 0;
  const abMult = s.afterburner ? 1.42 : 1.0;
  const altThrustFactor = clamp(airDensity / 1.225, 0.22, 1.0);
  const maxThrustN = massKg * gravity * aero.thrustToWeight;
  const thrustAcc = (maxThrustN * Math.pow(clamp(s.throttle, 0, 1), 1.25) * abMult * engineFactor * altThrustFactor) / massKg;

  // Dynamic pressure q = 0.5 * rho * v^2
  const q = 0.5 * airDensity * speedSq;

  // Lift coefficient Cl
  const stallPenalty = s.stalling ? 0.52 : 1.0;
  const cl = clamp(0.18 + aoaRad * 4.1 + s.flaps * 0.45, -1.3, 1.75) * stallPenalty;
  const liftAcc = (q * aero.wingAreaM2 * cl) / massKg;

  // Drag coefficient Cd (parasitic + induced + gear + airbrake + flaps + transonic wave drag)
  const maxAllowedSpeedMs = aero.maxSpeedMach * speedOfSound;
  const machNow = speed / speedOfSound;
  const waveDrag = machNow > 0.92 ? Math.pow(machNow - 0.92, 2) * 0.09 : 0;
  const cd0 = 0.018 + s.gearTransition * 0.032 + s.flaps * 0.028 + s.airbrake * 0.075 + waveDrag;
  const cdInduced = 0.065 * cl * cl;
  const dragAcc = (q * aero.wingAreaM2 * (cd0 + cdInduced)) / massKg;

  // Soft speed cap near aircraft's published envelope
  const speedCapDrag = speed > maxAllowedSpeedMs ? (speed - maxAllowedSpeedMs) * 0.35 : 0;

  // Total acceleration vector
  let ax = fx * thrustAcc + ux * liftAcc;
  let ay = fy * thrustAcc + uy * liftAcc - gravity;
  let az = fz * thrustAcc + uz * liftAcc;

  if (speed > 0.5) {
    const invS = 1 / speed;
    ax -= relVx * invS * (dragAcc + speedCapDrag);
    ay -= relVy * invS * (dragAcc + speedCapDrag);
    az -= relVz * invS * (dragAcc + speedCapDrag);

    // Side-slip aerodynamic restoring damping (reduces drift)
    ax -= rx * sideSpeed * 0.55;
    ay -= ry * sideSpeed * 0.55;
    az -= rz * sideSpeed * 0.55;
  }

  // Integrate velocity & position
  s.vx += ax * safeDt;
  s.vy += ay * safeDt;
  s.vz += az * safeDt;

  // Ground contact & Runway physics
  const groundH = sampleTerrainHeight(s.x, s.z, env);
  const minClearance = s.gearTransition > 0.5 ? 2.2 : 0.9;
  const groundContactY = groundH + minClearance;

  s.x += s.vx * safeDt;
  s.y += s.vy * safeDt;
  s.z += s.vz * safeDt;

  if (s.y <= groundContactY) {
    s.y = groundContactY;
    if (s.vy < 0) s.vy = 0;
    s.onGround = true;

    // Align velocity along heading when rolling on landing gear
    const groundSpeed = Math.hypot(s.vx, s.vz);
    if (s.gearTransition > 0.5) {
      const braking = s.airbrake > 0.2 || s.throttle < 0.05 ? 5.5 : 0.45;
      const newGS = Math.max(0, groundSpeed - braking * safeDt);
      s.vx = -Math.sin(s.yaw) * newGS;
      s.vz = -Math.cos(s.yaw) * newGS;
    } else {
      // Belly friction slowdown
      s.vx *= Math.max(0, 1 - 1.5 * safeDt);
      s.vz *= Math.max(0, 1 - 1.5 * safeDt);
    }

    // Liftoff condition when lift exceeds gravity and pitch is positive
    if (liftAcc > gravity * 1.02 && s.pitch > 0.06 && s.gearTransition > 0.5) {
      s.onGround = false;
      s.vy = Math.max(s.vy, 3.5);
    }
  } else if (s.y > groundContactY + 0.6) {
    s.onGround = false;
  }

  // Service ceiling gentle lift reduction
  if (s.y > aero.serviceCeilingM) {
    s.vy -= ((s.y - aero.serviceCeilingM) / 1000) * 2.5 * safeDt;
  }

  // Derived telemetry
  const finalSpeed = Math.hypot(s.vx, s.vy, s.vz);
  s.airspeedMs = finalSpeed;
  s.airspeedKt = finalSpeed * 1.94384;
  s.mach = finalSpeed / speedOfSound;
  s.verticalSpeedMs = s.vy;
  s.verticalSpeedFpm = s.vy * 196.85;
  s.altitudeM = s.y;
  s.altitudeFt = s.y * 3.28084;
  s.aglM = Math.max(0, s.y - groundH);

  let hdg = ((-s.yaw * 180) / Math.PI) % 360;
  if (hdg < 0) hdg += 360;
  s.headingDeg = hdg;

  s.gForce = clamp(liftAcc / gravity, -3.5, 9.5);
  s.overspeed = s.mach > aero.maxSpeedMach * 1.03;
  s.lowAltitudeWarn = !s.onGround && s.aglM < 120 && s.vy < -10 && !s.gearDown;

  s.flightTimeSec += safeDt;
  s.distanceKm += (finalSpeed * safeDt) / 1000;

  // Smoothness score decays slightly on extreme G/overspeed/hard oscillation
  if (Math.abs(s.gForce) > 6.5 || s.stalling) {
    s.smoothnessScore = Math.max(20, s.smoothnessScore - 4 * safeDt);
  } else {
    s.smoothnessScore = Math.min(100, s.smoothnessScore + 0.5 * safeDt);
  }
}
