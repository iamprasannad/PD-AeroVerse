import { FlightJournalData, ReplayFrame } from '../types/simulator';

const JOURNAL_STORAGE_KEY = 'pd-aeroverse-journal-v1';
const MAX_REPLAY_FRAMES = 3600; // ~2 minutes at 30 Hz

export class ReplayTimeline {
  private frames: ReplayFrame[] = [];
  private lastCaptureTime = -1;

  clear(): void {
    this.frames = [];
    this.lastCaptureTime = -1;
  }

  push(frame: ReplayFrame): void {
    if (frame.t - this.lastCaptureTime < 0.033) return;
    this.lastCaptureTime = frame.t;
    this.frames.push(frame);
    if (this.frames.length > MAX_REPLAY_FRAMES) {
      this.frames.shift();
    }
  }

  getFrames(): ReplayFrame[] {
    return this.frames;
  }

  getDuration(): number {
    if (this.frames.length < 2) return 0;
    return this.frames[this.frames.length - 1].t - this.frames[0].t;
  }

  sampleAtProgress(progress01: number): ReplayFrame | null {
    if (this.frames.length === 0) return null;
    const idx = Math.min(
      this.frames.length - 1,
      Math.max(0, Math.floor(progress01 * (this.frames.length - 1)))
    );
    return this.frames[idx];
  }
}

export const replayTimeline = new ReplayTimeline();

export function createEmptyJournal(): FlightJournalData {
  return {
    totalFlights: 0,
    totalDurationSec: 0,
    totalDistanceKm: 0,
    aircraftFlown: [],
    countriesExplored: [],
    environmentsVisited: [],
    successfulLandings: 0,
    completedLessons: [],
    completedChallenges: {},
    unlockedAchievements: [],
    maxAltitudeM: 0,
    maxMach: 0,
  };
}

export function loadJournal(): FlightJournalData {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return createEmptyJournal();
    const parsed = JSON.parse(raw) as Partial<FlightJournalData>;
    return { ...createEmptyJournal(), ...parsed };
  } catch {
    return createEmptyJournal();
  }
}

export function saveJournal(data: FlightJournalData): void {
  try {
    localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetJournalStorage(): FlightJournalData {
  const empty = createEmptyJournal();
  saveJournal(empty);
  return empty;
}
