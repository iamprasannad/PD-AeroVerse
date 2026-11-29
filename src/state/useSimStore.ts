import { create } from 'zustand';
import { getAircraftById } from '../data/aircraftCatalog';
import { FLIGHT_CHALLENGES } from '../data/academyAndChallenges';
import { getEnvironmentById } from '../data/environments';
import { audioEngine, SoundVolumeSettings } from '../engine/audioEngine';
import { createInitialFlightState } from '../engine/flightPhysics';
import { loadJournal, replayTimeline, resetJournalStorage, saveJournal } from '../engine/replayRecorder';
import {
  AppScreen,
  CameraMode,
  DifficultyMode,
  FlightJournalData,
  FlightPhysicsState,
  GraphicsPreset,
  PhotoModeSettings,
  StartMode,
  WeatherPreset,
} from '../types/simulator';

// High-frequency mutable physics state read directly by Three.js useFrame
export const liveFlightRef: { current: FlightPhysicsState } = {
  current: createInitialFlightState(
    getAircraftById('hal-tejas-mk1'),
    getEnvironmentById('himalayas'),
    'airborne'
  ),
};

export interface NavWaypoint {
  id: string;
  name: string;
  x: number;
  z: number;
}

interface SimStoreState {
  screen: AppScreen;
  selectedAircraftId: string;
  selectedLiveryIndex: number;
  compareAircraftId: string | null;
  selectedEnvironmentId: string;
  startMode: StartMode;

  // Environmental & weather
  timeOfDay: number; // 0..24
  timePaused: boolean;
  timeScale: number; // 1 = real-time, 60 = 1 min/sec, etc.
  weather: WeatherPreset;
  cloudDensity: number; // 0..1
  windIntensity: number; // 0..2
  visibilityKm: number; // 1..40
  temperatureC: number;

  // Flight & simulation settings
  difficulty: DifficultyMode;
  simSpeed: number; // 0.5, 1, 2
  fuelSimulation: boolean;
  flightAssistance: boolean;
  paused: boolean;

  // Camera & HUD
  cameraMode: CameraMode;
  fov: number;
  cockpitBrightness: number;
  hudVisible: boolean;
  showTooltips: boolean;
  showWatermark: boolean;
  mapOpen: boolean;
  minimapVisible: boolean;
  settingsOpen: boolean;
  cameraResetNonce: number;

  // Graphics & Audio
  graphicsPreset: GraphicsPreset;
  fps: number;
  volumes: SoundVolumeSettings;

  // Hangar inspection states
  hangarCanopyOpen: boolean;
  hangarGearDown: boolean;
  hangarFlapsDown: boolean;
  hangarEngineTest: boolean;
  hangarDoorOpen: boolean;
  hangarWalkMode: boolean;

  // Photo & Replay mode
  photoMode: PhotoModeSettings;
  replayMode: boolean;
  replayPlaying: boolean;
  replayProgress: number; // 0..1

  // Navigation & Challenges
  waypoints: NavWaypoint[];
  activeChallengeId: string | null;
  challengeCompletedPopup: { title: string; score: number } | null;

  // UI-synced telemetry snapshot (~15 Hz)
  telemetry: FlightPhysicsState;

  // Journal & Achievements
  journal: FlightJournalData;
  achievementToast: string | null;

  // Actions
  setScreen: (screen: AppScreen) => void;
  selectAircraft: (id: string, liveryIdx?: number) => void;
  setCompareAircraft: (id: string | null) => void;
  selectEnvironment: (id: string, applyEnvDefaults?: boolean) => void;
  launchFlight: (opts?: {
    aircraftId?: string;
    environmentId?: string;
    startMode?: StartMode;
    weather?: WeatherPreset;
    timeOfDay?: number;
    challengeId?: string | null;
  }) => void;
  updateTelemetrySnapshot: () => void;

  // Cockpit / flight toggles
  toggleGear: () => void;
  toggleFlaps: () => void;
  toggleAirbrake: () => void;
  toggleLights: () => void;
  toggleCanopy: () => void;
  toggleEngine: () => void;
  setThrottleDirect: (val: number) => void;
  cycleCamera: () => void;
  setCameraMode: (mode: CameraMode) => void;
  resetCameraView: () => void;

  // Settings setters
  setSetting: <K extends keyof SimStoreState>(key: K, val: SimStoreState[K]) => void;
  setVolume: (channel: keyof SoundVolumeSettings, val: number) => void;
  setPhotoMode: (patch: Partial<PhotoModeSettings>) => void;
  addWaypoint: (wp: NavWaypoint) => void;
  clearWaypoints: () => void;

  // Journal & Academy
  completeLesson: (lessonId: string) => void;
  recordFlightSession: (landed: boolean) => void;
  completeChallenge: (challengeId: string, score: number) => void;
  dismissChallengePopup: () => void;
  dismissAchievementToast: () => void;
  resetJournal: () => void;
}

const CAMERA_CYCLE: CameraMode[] = [
  'cockpit-pilot',
  'cockpit-wide',
  'cockpit-instruments',
  'chase',
  'rear',
  'wing',
  'nose',
  'orbit',
  'ground',
  'free',
  'passenger',
];

function detectDefaultGraphics(): GraphicsPreset {
  if (typeof navigator === 'undefined') return 'balanced';
  const cores = navigator.hardwareConcurrency ?? 4;
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMobile || cores <= 2) return 'performance';
  if (cores >= 8) return 'high';
  return 'balanced';
}

export const useSimStore = create<SimStoreState>((set, get) => ({
  screen: 'intro',
  selectedAircraftId: 'hal-tejas-mk1',
  selectedLiveryIndex: 0,
  compareAircraftId: null,
  selectedEnvironmentId: 'himalayas',
  startMode: 'airborne',

  timeOfDay: 7.4,
  timePaused: false,
  timeScale: 12,
  weather: 'partly-cloudy',
  cloudDensity: 0.6,
  windIntensity: 0.8,
  visibilityKm: 28,
  temperatureC: 12,

  difficulty: 'beginner',
  simSpeed: 1,
  fuelSimulation: true,
  flightAssistance: true,
  paused: false,

  cameraMode: 'cockpit-pilot',
  fov: 68,
  cockpitBrightness: 0.85,
  hudVisible: true,
  showTooltips: true,
  showWatermark: true,
  mapOpen: false,
  minimapVisible: true,
  settingsOpen: false,
  cameraResetNonce: 0,

  graphicsPreset: detectDefaultGraphics(),
  fps: 60,
  volumes: {
    master: 0.7,
    engine: 0.8,
    environment: 0.7,
    cockpit: 0.8,
    ui: 0.6,
    music: 0.25,
  },

  hangarCanopyOpen: true,
  hangarGearDown: true,
  hangarFlapsDown: false,
  hangarEngineTest: false,
  hangarDoorOpen: true,
  hangarWalkMode: false,

  photoMode: {
    active: false,
    fov: 52,
    exposure: 1.05,
    rollDeg: 0,
    vignette: 0.25,
    colorGrade: 'natural',
    depthBlur: 0,
    hideUI: false,
    showWatermark: true,
  },
  replayMode: false,
  replayPlaying: false,
  replayProgress: 0,

  waypoints: [],
  activeChallengeId: null,
  challengeCompletedPopup: null,

  telemetry: { ...liveFlightRef.current },
  journal: loadJournal(),
  achievementToast: null,

  setScreen: (screen) => {
    audioEngine.playSwitchClick(1100);
    set({ screen, settingsOpen: false });
  },

  selectAircraft: (id, liveryIdx = 0) => {
    audioEngine.playSwitchClick(980);
    set({ selectedAircraftId: id, selectedLiveryIndex: liveryIdx });
  },

  setCompareAircraft: (id) => set({ compareAircraftId: id }),

  selectEnvironment: (id, applyEnvDefaults = true) => {
    const env = getEnvironmentById(id);
    if (applyEnvDefaults) {
      set({
        selectedEnvironmentId: id,
        weather: env.defaultWeather,
        timeOfDay: env.defaultTimeOfDay,
      });
    } else {
      set({ selectedEnvironmentId: id });
    }
  },

  launchFlight: (opts) => {
    audioEngine.ensureStarted();
    audioEngine.playSwitchClick(1250);
    const state = get();
    const aircraftId = opts?.aircraftId ?? state.selectedAircraftId;
    const environmentId = opts?.environmentId ?? state.selectedEnvironmentId;
    const startMode = opts?.startMode ?? state.startMode;
    const env = getEnvironmentById(environmentId);
    const aircraft = getAircraftById(aircraftId);

    const weather = opts?.weather ?? state.weather;
    const timeOfDay = opts?.timeOfDay ?? state.timeOfDay;
    const challengeId = opts?.challengeId !== undefined ? opts.challengeId : null;

    if (startMode === 'hangar') {
      set({
        selectedAircraftId: aircraftId,
        selectedEnvironmentId: environmentId,
        screen: 'hangar',
        activeChallengeId: null,
      });
      return;
    }

    const initial = createInitialFlightState(aircraft, env, startMode);
    liveFlightRef.current = initial;
    replayTimeline.clear();

    // Update journal visits & achievements
    const j = { ...state.journal };
    j.totalFlights += 1;
    if (!j.aircraftFlown.includes(aircraftId)) j.aircraftFlown = [...j.aircraftFlown, aircraftId];
    if (!j.countriesExplored.includes(aircraft.country)) j.countriesExplored = [...j.countriesExplored, aircraft.country];
    if (!j.environmentsVisited.includes(environmentId)) j.environmentsVisited = [...j.environmentsVisited, environmentId];

    const newlyUnlocked: string[] = [];
    const unlock = (achId: string) => {
      if (!j.unlockedAchievements.includes(achId)) {
        j.unlockedAchievements = [...j.unlockedAchievements, achId];
        newlyUnlocked.push(achId);
      }
    };
    unlock('first-flight');
    if (['himalayas', 'ladakh', 'swiss-alps', 'rocky-mountains'].includes(environmentId)) unlock('mountain-voyager');
    if (j.aircraftFlown.length >= 3) unlock('aviation-enthusiast');
    if (j.environmentsVisited.length >= 4) unlock('global-explorer');
    if (timeOfDay >= 20 || timeOfDay < 5) unlock('night-pilot');
    if (timeOfDay >= 17 && timeOfDay <= 19.5) unlock('sunset-chaser');
    saveJournal(j);

    set({
      screen: 'flight',
      selectedAircraftId: aircraftId,
      selectedEnvironmentId: environmentId,
      startMode,
      weather,
      timeOfDay,
      activeChallengeId: challengeId,
      challengeCompletedPopup: null,
      paused: false,
      replayMode: false,
      replayPlaying: false,
      photoMode: { ...state.photoMode, active: false },
      cameraMode: 'cockpit-pilot',
      telemetry: { ...initial },
      journal: j,
      achievementToast: newlyUnlocked[0] ?? null,
    });
  },

  updateTelemetrySnapshot: () => {
    const t = liveFlightRef.current;
    const state = get();
    const j = state.journal;
    let journalDirty = false;
    const updatedJ = { ...j };

    if (t.altitudeM > updatedJ.maxAltitudeM) {
      updatedJ.maxAltitudeM = Math.round(t.altitudeM);
      journalDirty = true;
    }
    if (t.mach > updatedJ.maxMach) {
      updatedJ.maxMach = Number(t.mach.toFixed(2));
      journalDirty = true;
    }

    let toast = state.achievementToast;
    const unlock = (id: string) => {
      if (!updatedJ.unlockedAchievements.includes(id)) {
        updatedJ.unlockedAchievements = [...updatedJ.unlockedAchievements, id];
        toast = id;
        journalDirty = true;
      }
    };
    if (t.altitudeM >= 5000) unlock('cloud-traveller');
    if (t.mach >= 1.0) unlock('mach-breaker');
    if (updatedJ.totalDistanceKm + t.distanceKm >= 25) unlock('sky-explorer');

    // Active challenge completion check
    let popup = state.challengeCompletedPopup;
    if (state.activeChallengeId && !popup) {
      const ch = FLIGHT_CHALLENGES.find((c) => c.id === state.activeChallengeId);
      if (ch) {
        const altOk =
          (ch.targetAltitudeMinM === undefined || t.altitudeM >= ch.targetAltitudeMinM) &&
          (ch.targetAltitudeMaxM === undefined || t.altitudeM <= ch.targetAltitudeMaxM);
        const distOk = ch.targetDistanceKm === undefined || t.distanceKm >= ch.targetDistanceKm;
        const durOk = ch.targetDurationSec === undefined || t.flightTimeSec >= ch.targetDurationSec;
        const landOk = !ch.requireLanding || (t.flightTimeSec > 12 && t.onGround && t.gearDown && t.airspeedKt < 45);
        if (altOk && distOk && durOk && landOk) {
          const score = Math.round(t.smoothnessScore);
          popup = { title: ch.title, score };
          const prev = updatedJ.completedChallenges[ch.id] ?? 0;
          if (score > prev) {
            updatedJ.completedChallenges = { ...updatedJ.completedChallenges, [ch.id]: score };
          }
          if (ch.requireLanding) {
            updatedJ.successfulLandings += 1;
            unlock('smooth-touchdown');
          }
          journalDirty = true;
        }
      }
    }

    if (journalDirty) saveJournal(updatedJ);

    set({
      telemetry: { ...t },
      journal: journalDirty ? updatedJ : j,
      achievementToast: toast,
      challengeCompletedPopup: popup,
    });
  },

  toggleGear: () => {
    liveFlightRef.current.gearDown = !liveFlightRef.current.gearDown;
    audioEngine.playGearActuator();
    set({ telemetry: { ...liveFlightRef.current } });
  },

  toggleFlaps: () => {
    const cur = liveFlightRef.current.flaps;
    liveFlightRef.current.flaps = cur < 0.2 ? 0.5 : cur < 0.8 ? 1 : 0;
    audioEngine.playSwitchClick(840);
    set({ telemetry: { ...liveFlightRef.current } });
  },

  toggleAirbrake: () => {
    liveFlightRef.current.airbrake = liveFlightRef.current.airbrake > 0.5 ? 0 : 1;
    audioEngine.playSwitchClick(760);
    set({ telemetry: { ...liveFlightRef.current } });
  },

  toggleLights: () => {
    liveFlightRef.current.lightsOn = !liveFlightRef.current.lightsOn;
    audioEngine.playSwitchClick(1150);
    set({ telemetry: { ...liveFlightRef.current } });
  },

  toggleCanopy: () => {
    const f = liveFlightRef.current;
    if (!f.onGround && f.airspeedKt > 60) return; // safety lock in high-speed flight
    f.canopyOpen = f.canopyOpen > 0.5 ? 0 : 1;
    audioEngine.playGearActuator();
    set({ telemetry: { ...f } });
  },

  toggleEngine: () => {
    const f = liveFlightRef.current;
    f.engineRunning = !f.engineRunning;
    if (f.engineRunning && f.throttle < 0.08) f.throttle = 0.1;
    audioEngine.playSwitchClick(680);
    set({ telemetry: { ...f } });
  },

  setThrottleDirect: (val) => {
    liveFlightRef.current.throttle = Math.max(0, Math.min(1, val));
    set({ telemetry: { ...liveFlightRef.current } });
  },

  cycleCamera: () => {
    const cur = get().cameraMode;
    const idx = CAMERA_CYCLE.indexOf(cur);
    const next = CAMERA_CYCLE[(idx + 1) % CAMERA_CYCLE.length];
    audioEngine.playSwitchClick(1300);
    set({ cameraMode: next });
  },

  setCameraMode: (mode) => {
    audioEngine.playSwitchClick(1250);
    set({ cameraMode: mode });
  },

  resetCameraView: () => {
    audioEngine.playSwitchClick(1050);
    set((s) => ({ cameraResetNonce: s.cameraResetNonce + 1 }));
  },

  setSetting: (key, val) => set({ [key]: val } as Partial<SimStoreState>),

  setVolume: (channel, val) => {
    const next = { ...get().volumes, [channel]: val };
    audioEngine.setVolumes(next);
    set({ volumes: next });
  },

  setPhotoMode: (patch) => {
    set((s) => ({ photoMode: { ...s.photoMode, ...patch } }));
  },

  addWaypoint: (wp) => set((s) => ({ waypoints: [...s.waypoints, wp] })),
  clearWaypoints: () => set({ waypoints: [] }),

  completeLesson: (lessonId) => {
    const j = { ...get().journal };
    if (!j.completedLessons.includes(lessonId)) {
      j.completedLessons = [...j.completedLessons, lessonId];
      saveJournal(j);
      set({ journal: j });
    }
  },

  recordFlightSession: (landed) => {
    const t = liveFlightRef.current;
    const j = { ...get().journal };
    j.totalDurationSec += Math.round(t.flightTimeSec);
    j.totalDistanceKm += Number(t.distanceKm.toFixed(2));
    if (landed) {
      j.successfulLandings += 1;
      if (!j.unlockedAchievements.includes('smooth-touchdown')) {
        j.unlockedAchievements = [...j.unlockedAchievements, 'smooth-touchdown'];
      }
    }
    saveJournal(j);
    set({ journal: j });
  },

  completeChallenge: (challengeId, score) => {
    const j = { ...get().journal };
    j.completedChallenges = {
      ...j.completedChallenges,
      [challengeId]: Math.max(j.completedChallenges[challengeId] ?? 0, score),
    };
    saveJournal(j);
    set({ journal: j });
  },

  dismissChallengePopup: () => set({ challengeCompletedPopup: null }),
  dismissAchievementToast: () => set({ achievementToast: null }),
  resetJournal: () => set({ journal: resetJournalStorage() }),
}));
