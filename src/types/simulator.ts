export type AppScreen =
  | 'intro'
  | 'menu'
  | 'hangar'
  | 'flight'
  | 'world'
  | 'academy'
  | 'encyclopedia'
  | 'challenges'
  | 'journal'
  | 'calibration'
  | 'about';

export type CountryId =
  | 'India'
  | 'United States of America'
  | 'Russia and former Soviet Union'
  | 'France'
  | 'China'
  | 'United Kingdom and European collaborations'
  | 'Sweden'
  | 'Japan'
  | 'South Korea'
  | 'Pakistan and China collaboration'
  | 'Türkiye'
  | 'Israel'
  | 'Taiwan';

export type AircraftGeneration =
  | '1st Gen'
  | '2nd Gen'
  | '3rd Gen'
  | '4th Gen'
  | '4.5 Gen'
  | '5th Gen'
  | '6th Gen Concept';

export type DevelopmentStatus =
  | 'Operational'
  | 'Retired'
  | 'Prototype / Demonstrator'
  | 'Under Development'
  | 'Cancelled';

export type AircraftRole =
  | 'Multirole Fighter'
  | 'Air Superiority Fighter'
  | 'Interceptor'
  | 'Strike / Attack Aircraft'
  | 'Carrier-Based Fighter'
  | 'Light Combat Aircraft'
  | 'Trainer / Light Fighter'
  | 'V/STOL Fighter';

export type AirframeArchetype =
  | 'delta-canard'
  | 'delta-tail'
  | 'stealth-twin'
  | 'stealth-single'
  | 'twin-tail-swept'
  | 'swing-wing'
  | 'classic-swept'
  | 'needle-interceptor'
  | 'vtol-shoulder'
  | 'twin-boom-early';

export type CockpitLayoutEra =
  | 'analog-classic'
  | 'hybrid-4gen'
  | 'glass-45gen'
  | 'panoramic-5gen';

export interface AircraftLivery {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  belly: string;
  marking: string;
}

export interface AerodynamicProfile {
  maxSpeedMach: number;
  cruiseSpeedKt: number;
  stallSpeedKt: number;
  serviceCeilingM: number;
  thrustToWeight: number;
  rollRateDegSec: number;
  pitchRateDegSec: number;
  wingAreaM2: number;
  emptyWeightKg: number;
  hasAfterburner: boolean;
  hasVectorThrust: boolean;
  hasCanards: boolean;
  twinEngine: boolean;
  swingWing?: boolean;
  vtolCapable?: boolean;
}

export interface AircraftSpec {
  id: string;
  name: string;
  pronunciation: string;
  country: CountryId;
  manufacturer: string;
  generation: AircraftGeneration;
  status: DevelopmentStatus;
  role: AircraftRole;
  firstFlight: string;
  dimensions: string;
  speedInfo: string;
  altitudeInfo: string;
  engineType: string;
  archetype: AirframeArchetype;
  cockpitEra: CockpitLayoutEra;
  cockpitNote: string;
  aero: AerodynamicProfile;
  liveries: AircraftLivery[];
  historicalBackground: string;
  facts: string[];
  sources: string[];
  featuredModel?: boolean;
}

export type DifficultyMode = 'beginner' | 'intermediate' | 'advanced';

export type GraphicsPreset = 'performance' | 'balanced' | 'high' | 'ultra';

export type WeatherPreset =
  | 'clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'morning-mist'
  | 'dense-fog'
  | 'light-rain'
  | 'heavy-rain'
  | 'thunderstorm'
  | 'snowfall'
  | 'dust-haze'
  | 'strong-winds'
  | 'high-altitude-clouds';

export type CameraMode =
  | 'cockpit-pilot'
  | 'cockpit-wide'
  | 'cockpit-instruments'
  | 'chase'
  | 'rear'
  | 'wing'
  | 'nose'
  | 'orbit'
  | 'ground'
  | 'free'
  | 'passenger';

export type StartMode =
  | 'hangar'
  | 'runway-parked'
  | 'runway-ready'
  | 'airborne'
  | 'above-clouds'
  | 'mountain-explore'
  | 'free-flight';

export interface EnvironmentRegion {
  id: string;
  name: string;
  inspiration: string;
  description: string;
  fictionalNote: string;
  seed: number;
  baseElevation: number;
  mountainScale: number;
  roughness: number;
  waterLevel: number;
  snowLine: number;
  treeDensity: number;
  palette: {
    lowland: string;
    forest: string;
    rock: string;
    snow: string;
    water: string;
    sand: string;
  };
  defaultWeather: WeatherPreset;
  defaultTimeOfDay: number; // 0..24
  pois: Array<{
    name: string;
    x: number;
    z: number;
    kind: 'airport' | 'peak' | 'city' | 'carrier' | 'landmark';
  }>;
}

export interface FlightPhysicsState {
  // Position in world meters (Y = altitude above sea level)
  x: number;
  y: number;
  z: number;
  // Euler orientation (radians): pitch, yaw, roll in aircraft body convention
  pitch: number;
  yaw: number;
  roll: number;
  // Velocities
  vx: number;
  vy: number;
  vz: number;
  airspeedMs: number;
  airspeedKt: number;
  mach: number;
  verticalSpeedMs: number;
  verticalSpeedFpm: number;
  altitudeM: number;
  altitudeFt: number;
  aglM: number;
  headingDeg: number;
  aoaDeg: number;
  gForce: number;
  // Angular velocities (rad/s)
  pitchRate: number;
  yawRate: number;
  rollRate: number;
  // Controls & systems
  throttle: number; // 0..1
  afterburner: boolean;
  engineRunning: boolean;
  engineRpm: number; // 0..105
  fuelPct: number; // 0..100
  gearDown: boolean;
  gearTransition: number; // 0..1
  flaps: number; // 0..1
  airbrake: number; // 0..1
  canopyOpen: number; // 0..1
  lightsOn: boolean;
  onGround: boolean;
  stalling: boolean;
  overspeed: boolean;
  lowAltitudeWarn: boolean;
  // Surface deflections (-1..1)
  aileronInput: number;
  elevatorInput: number;
  rudderInput: number;
  // Telemetry
  flightTimeSec: number;
  distanceKm: number;
  smoothnessScore: number;
}

export interface PhotoModeSettings {
  active: boolean;
  fov: number;
  exposure: number;
  rollDeg: number;
  vignette: number;
  colorGrade: 'natural' | 'cinematic' | 'golden' | 'noir' | 'cool-cobalt';
  depthBlur: number;
  hideUI: boolean;
  showWatermark: boolean;
}

export interface ReplayFrame {
  t: number;
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  throttle: number;
  gearTransition: number;
  flaps: number;
  airbrake: number;
  aileron: number;
  elevator: number;
  rudder: number;
  airspeedKt: number;
  altitudeM: number;
}

export interface FlightChallenge {
  id: string;
  title: string;
  subtitle: string;
  regionId: string;
  weather: WeatherPreset;
  timeOfDay: number;
  startMode: StartMode;
  recommendedAircraftId: string;
  goalDescription: string;
  targetAltitudeMinM?: number;
  targetAltitudeMaxM?: number;
  targetDistanceKm?: number;
  targetDurationSec?: number;
  requireLanding?: boolean;
  requireSunsetOrNight?: boolean;
}

export interface AcademyLesson {
  id: string;
  title: string;
  category: 'Aerodynamics' | 'Controls' | 'Instruments' | 'Navigation' | 'Weather & High Speed';
  durationMin: number;
  summary: string;
  concepts: Array<{ heading: string; explanation: string }>;
  diagramType:
    | 'four-forces'
    | 'lift-aoa'
    | 'axes'
    | 'surfaces'
    | 'turn-bank'
    | 'stall'
    | 'supersonic'
    | 'instruments';
  demoRegionId: string;
  demoStartMode: StartMode;
}

export interface FlightJournalData {
  totalFlights: number;
  totalDurationSec: number;
  totalDistanceKm: number;
  aircraftFlown: string[];
  countriesExplored: string[];
  environmentsVisited: string[];
  successfulLandings: number;
  completedLessons: string[];
  completedChallenges: Record<string, number>; // id -> best score
  unlockedAchievements: string[];
  maxAltitudeM: number;
  maxMach: number;
}
