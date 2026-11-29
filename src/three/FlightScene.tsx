import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getAircraftById } from '../data/aircraftCatalog';
import { getEnvironmentById } from '../data/environments';
import { audioEngine } from '../engine/audioEngine';
import { stepFlightPhysics } from '../engine/flightPhysics';
import { inputManager } from '../engine/inputManager';
import { replayTimeline } from '../engine/replayRecorder';
import { liveFlightRef, useSimStore } from '../state/useSimStore';
import { AircraftExterior, AircraftVisualState } from './AircraftExterior';
import { Cockpit3D } from './Cockpit3D';
import { SkyAndAtmosphere } from './SkyAndAtmosphere';
import { WeatherSystem } from './WeatherSystem';
import { WorldTerrain } from './WorldTerrain';

export function FlightScene() {
  const aircraftId = useSimStore((s) => s.selectedAircraftId);
  const liveryIdx = useSimStore((s) => s.selectedLiveryIndex);
  const envId = useSimStore((s) => s.selectedEnvironmentId);
  const difficulty = useSimStore((s) => s.difficulty);
  const weather = useSimStore((s) => s.weather);
  const windIntensity = useSimStore((s) => s.windIntensity);
  const fuelSimulation = useSimStore((s) => s.fuelSimulation);
  const flightAssistance = useSimStore((s) => s.flightAssistance);
  const simSpeed = useSimStore((s) => s.simSpeed);
  const paused = useSimStore((s) => s.paused);
  const cameraMode = useSimStore((s) => s.cameraMode);
  const fov = useSimStore((s) => s.fov);
  const cameraResetNonce = useSimStore((s) => s.cameraResetNonce);
  const photoMode = useSimStore((s) => s.photoMode);
  const replayMode = useSimStore((s) => s.replayMode);
  const replayPlaying = useSimStore((s) => s.replayPlaying);
  const replayProgress = useSimStore((s) => s.replayProgress);
  const setSetting = useSimStore((s) => s.setSetting);
  const updateTelemetrySnapshot = useSimStore((s) => s.updateTelemetrySnapshot);

  const aircraft = useMemo(() => getAircraftById(aircraftId), [aircraftId]);
  const livery = aircraft.liveries[liveryIdx] ?? aircraft.liveries[0];
  const env = useMemo(() => getEnvironmentById(envId), [envId]);

  const aircraftGroupRef = useRef<THREE.Group>(null);
  const visualStateRef = useRef<AircraftVisualState>({
    aileron: 0,
    elevator: 0,
    rudder: 0,
    flaps: 0,
    airbrake: 0,
    gearTransition: 1,
    canopyOpen: 0,
    throttle: 0.5,
    afterburner: false,
    lightsOn: true,
    airspeedKt: 300,
    gForce: 1,
    altitudeM: 1500,
    onGround: false,
  });

  // Mouse look state (yaw/pitch offset inside cockpit or orbit/free cam)
  const lookRef = useRef({ yaw: 0, pitch: 0, dragging: false, freeOffset: new THREE.Vector3(0, 4, 18) });
  const accumRef = useRef(0);
  const telemetryTimerRef = useRef(0);
  const fpsCounterRef = useRef({ frames: 0, time: 0 });
  const groundCamAnchorRef = useRef(new THREE.Vector3(0, 500, 0));

  const { camera, gl } = useThree();

  // Reset look offset when user presses V or clicks Recenter
  useEffect(() => {
    lookRef.current.yaw = 0;
    lookRef.current.pitch = 0;
    lookRef.current.freeOffset.set(0, 4, 18);
  }, [cameraResetNonce, cameraMode]);

  // Update ground camera anchor whenever entering ground camera
  useEffect(() => {
    if (cameraMode === 'ground') {
      const f = liveFlightRef.current;
      groundCamAnchorRef.current.set(f.x + 120, Math.max(f.y - 30, f.y - f.aglM + 14), f.z - 280);
    }
  }, [cameraMode]);

  // Mouse drag look around cockpit / orbit / free camera
  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e: PointerEvent) => {
      if (e.button === 0 || e.button === 2) {
        lookRef.current.dragging = true;
      }
    };
    const onUp = () => {
      lookRef.current.dragging = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!lookRef.current.dragging) return;
      lookRef.current.yaw -= e.movementX * 0.0042;
      lookRef.current.pitch = THREE.MathUtils.clamp(lookRef.current.pitch - e.movementY * 0.0036, -1.25, 1.25);

      if (inputManager.config.mouseFlightEnabled) {
        inputManager.mouseFlight.roll = THREE.MathUtils.clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
        inputManager.mouseFlight.pitch = THREE.MathUtils.clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
      }
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointermove', onMove);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointermove', onMove);
    };
  }, [gl]);

  const isCockpitCam =
    cameraMode === 'cockpit-pilot' || cameraMode === 'cockpit-wide' || cameraMode === 'cockpit-instruments';

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const f = liveFlightRef.current;

    // FPS telemetry
    fpsCounterRef.current.frames += 1;
    fpsCounterRef.current.time += dt;
    if (fpsCounterRef.current.time >= 1.0) {
      setSetting('fps', Math.round(fpsCounterRef.current.frames / fpsCounterRef.current.time));
      fpsCounterRef.current.frames = 0;
      fpsCounterRef.current.time = 0;
    }

    // Fixed-timestep physics OR Replay playback
    if (replayMode) {
      const dur = Math.max(0.5, replayTimeline.getDuration());
      let prog = replayProgress;
      if (replayPlaying) {
        prog = (prog + dt / dur) % 1;
        setSetting('replayProgress', prog);
      }
      const frame = replayTimeline.sampleAtProgress(prog);
      if (frame) {
        f.x = frame.x;
        f.y = frame.y;
        f.z = frame.z;
        f.pitch = frame.pitch;
        f.yaw = frame.yaw;
        f.roll = frame.roll;
        f.throttle = frame.throttle;
        f.gearTransition = frame.gearTransition;
        f.flaps = frame.flaps;
        f.airbrake = frame.airbrake;
        f.aileronInput = frame.aileron;
        f.elevatorInput = frame.elevator;
        f.rudderInput = frame.rudder;
        f.airspeedKt = frame.airspeedKt;
        f.altitudeM = frame.altitudeM;
      }
    } else if (!paused && !photoMode.active) {
      const fixedStep = 1 / 60;
      accumRef.current += dt * simSpeed;
      const controls = inputManager.sampleControls();
      let substeps = 0;
      while (accumRef.current >= fixedStep && substeps < 5) {
        stepFlightPhysics(
          f,
          fixedStep,
          controls,
          aircraft,
          env,
          difficulty,
          weather,
          windIntensity,
          fuelSimulation,
          flightAssistance
        );
        accumRef.current -= fixedStep;
        substeps++;
      }

      replayTimeline.push({
        t: f.flightTimeSec,
        x: f.x,
        y: f.y,
        z: f.z,
        pitch: f.pitch,
        yaw: f.yaw,
        roll: f.roll,
        throttle: f.throttle,
        gearTransition: f.gearTransition,
        flaps: f.flaps,
        airbrake: f.airbrake,
        aileron: f.aileronInput,
        elevator: f.elevatorInput,
        rudder: f.rudderInput,
        airspeedKt: f.airspeedKt,
        altitudeM: f.altitudeM,
      });
    }

    // Sync aircraft 3D group transform
    if (aircraftGroupRef.current) {
      aircraftGroupRef.current.position.set(f.x, f.y, f.z);
      aircraftGroupRef.current.rotation.order = 'YXZ';
      aircraftGroupRef.current.rotation.set(f.pitch, f.yaw, -f.roll);
    }

    // Sync aircraft visual animations ref
    visualStateRef.current.aileron = f.aileronInput;
    visualStateRef.current.elevator = f.elevatorInput;
    visualStateRef.current.rudder = f.rudderInput;
    visualStateRef.current.flaps = f.flaps;
    visualStateRef.current.airbrake = f.airbrake;
    visualStateRef.current.gearTransition = f.gearTransition;
    visualStateRef.current.canopyOpen = f.canopyOpen;
    visualStateRef.current.throttle = f.throttle;
    visualStateRef.current.afterburner = f.afterburner;
    visualStateRef.current.lightsOn = f.lightsOn;
    visualStateRef.current.airspeedKt = f.airspeedKt;
    visualStateRef.current.gForce = f.gForce;
    visualStateRef.current.altitudeM = f.altitudeM;
    visualStateRef.current.onGround = f.onGround;

    // Update audio engine
    audioEngine.updateFlightAudio({
      active: !replayMode,
      engineRunning: f.engineRunning,
      rpm: f.engineRpm,
      afterburner: f.afterburner,
      airspeedKt: f.airspeedKt,
      isCockpit: isCockpitCam && !photoMode.active,
      canopyOpen: f.canopyOpen,
      weather,
      paused: paused || photoMode.active,
    });

    // Update UI telemetry ~15 Hz
    telemetryTimerRef.current += dt;
    if (telemetryTimerRef.current >= 0.066) {
      telemetryTimerRef.current = 0;
      updateTelemetrySnapshot();
    }

    // Camera positioning & FOV across all 11 modes + Photo Mode
    const perspCam = camera as THREE.PerspectiveCamera;
    const targetFov = photoMode.active
      ? photoMode.fov
      : cameraMode === 'cockpit-wide'
      ? Math.min(105, fov + 18)
      : cameraMode === 'cockpit-instruments'
      ? Math.max(42, fov - 18)
      : fov;
    if (Math.abs(perspCam.fov - targetFov) > 0.1) {
      perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, targetFov, 0.2);
      perspCam.updateProjectionMatrix();
    }

    const acQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.pitch, f.yaw, -f.roll, 'YXZ'));
    const acPos = new THREE.Vector3(f.x, f.y, f.z);

    if (photoMode.active) {
      // Photo orbit around aircraft
      const r = 18;
      const yaw = lookRef.current.yaw + 0.6;
      const pitch = THREE.MathUtils.clamp(lookRef.current.pitch + 0.18, -0.8, 0.8);
      const offset = new THREE.Vector3(
        Math.sin(yaw) * Math.cos(pitch) * r,
        Math.sin(pitch) * r + 1.5,
        Math.cos(yaw) * Math.cos(pitch) * r
      );
      camera.position.copy(acPos).add(offset);
      camera.lookAt(acPos);
      if (Math.abs(photoMode.rollDeg) > 0.1) {
        camera.rotateZ((photoMode.rollDeg * Math.PI) / 180);
      }
      return;
    }

    if (isCockpitCam) {
      // Subtle head inertia & high-speed vibration
      const vibe = f.afterburner || f.stalling ? Math.sin(clock.getElapsedTime() * 45) * 0.004 : 0;
      const localEye =
        cameraMode === 'cockpit-instruments'
          ? new THREE.Vector3(0, 0.86, -2.28)
          : new THREE.Vector3(
              -f.aileronInput * 0.015 + vibe,
              1.04 - f.gForce * 0.004 + vibe,
              -2.06
            );
      const worldEye = localEye.applyQuaternion(acQuat).add(acPos);
      camera.position.copy(worldEye);

      const lookEuler = new THREE.Euler(
        (cameraMode === 'cockpit-instruments' ? -0.32 : -0.04) + lookRef.current.pitch,
        lookRef.current.yaw,
        0,
        'YXZ'
      );
      const lookQuat = new THREE.Quaternion().setFromEuler(lookEuler);
      camera.quaternion.copy(acQuat).multiply(lookQuat);
    } else if (cameraMode === 'chase') {
      const offset = new THREE.Vector3(0, 4.2, 18.5).applyQuaternion(acQuat);
      camera.position.lerp(acPos.clone().add(offset), Math.min(1, dt * 8));
      const ahead = new THREE.Vector3(0, 1.2, -16).applyQuaternion(acQuat).add(acPos);
      camera.lookAt(ahead);
    } else if (cameraMode === 'rear') {
      const offset = new THREE.Vector3(0, 2.5, -14).applyQuaternion(acQuat);
      camera.position.copy(acPos).add(offset);
      camera.lookAt(acPos);
    } else if (cameraMode === 'wing') {
      const offset = new THREE.Vector3(-5.8, 0.85, 2.8).applyQuaternion(acQuat);
      camera.position.copy(acPos).add(offset);
      const nose = new THREE.Vector3(0, 0.2, -5.5).applyQuaternion(acQuat).add(acPos);
      camera.lookAt(nose);
    } else if (cameraMode === 'nose') {
      const offset = new THREE.Vector3(0, -0.3, -6.2).applyQuaternion(acQuat);
      camera.position.copy(acPos).add(offset);
      const forward = new THREE.Vector3(0, -0.3, -60).applyQuaternion(acQuat).add(acPos);
      camera.lookAt(forward);
    } else if (cameraMode === 'orbit') {
      const ang = clock.getElapsedTime() * 0.35 + lookRef.current.yaw;
      const offset = new THREE.Vector3(Math.sin(ang) * 19, 5 + lookRef.current.pitch * 8, Math.cos(ang) * 19);
      camera.position.copy(acPos).add(offset);
      camera.lookAt(acPos);
    } else if (cameraMode === 'ground') {
      camera.position.copy(groundCamAnchorRef.current);
      camera.lookAt(acPos);
    } else if (cameraMode === 'free') {
      const yaw = lookRef.current.yaw;
      const pitch = lookRef.current.pitch;
      const offset = new THREE.Vector3(Math.sin(yaw) * 24, 6 + pitch * 14, Math.cos(yaw) * 24);
      camera.position.copy(acPos).add(offset);
      camera.lookAt(acPos);
    } else if (cameraMode === 'passenger') {
      // Side over-wing canopy/passenger perspective looking diagonally across wing
      const offset = new THREE.Vector3(1.15, 0.98, -1.05).applyQuaternion(acQuat);
      camera.position.copy(acPos).add(offset);
      const lookTarget = new THREE.Vector3(8, -0.4, -2).applyQuaternion(acQuat).add(acPos);
      camera.lookAt(lookTarget);
    }
  });

  return (
    <>
      <SkyAndAtmosphere />
      <WorldTerrain />
      <WeatherSystem />

      <group ref={aircraftGroupRef}>
        <AircraftExterior
          aircraft={aircraft}
          livery={livery}
          visualStateRef={visualStateRef}
          hideCockpitInterior={isCockpitCam && !photoMode.active}
        />
        {isCockpitCam && !photoMode.active && <Cockpit3D aircraft={aircraft} />}
      </group>
    </>
  );
}
