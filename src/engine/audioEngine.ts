import { WeatherPreset } from '../types/simulator';

export interface SoundVolumeSettings {
  master: number;
  engine: number;
  environment: number;
  cockpit: number;
  ui: number;
  music: number;
}

class AviationAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private cockpitGain: GainNode | null = null;
  private uiGain: GainNode | null = null;

  private turbineOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private jetFilter: BiquadFilterNode | null = null;
  private jetNoiseGain: GainNode | null = null;
  private abFilter: BiquadFilterNode | null = null;
  private abGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private cockpitFilter: BiquadFilterNode | null = null;

  private initialized = false;
  private volumes: SoundVolumeSettings = {
    master: 0.7,
    engine: 0.8,
    environment: 0.7,
    cockpit: 0.8,
    ui: 0.6,
    music: 0.3,
  };

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.55 + last * 1.2;
    }
    return buffer;
  }

  ensureStarted(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.volumes.master;
      master.connect(ctx.destination);
      this.masterGain = master;

      const cockpitFilter = ctx.createBiquadFilter();
      cockpitFilter.type = 'lowpass';
      cockpitFilter.frequency.value = 3200;
      cockpitFilter.connect(master);
      this.cockpitFilter = cockpitFilter;

      const engineGain = ctx.createGain();
      engineGain.gain.value = this.volumes.engine * 0.35;
      engineGain.connect(cockpitFilter);
      this.engineGain = engineGain;

      const envGain = ctx.createGain();
      envGain.gain.value = this.volumes.environment * 0.3;
      envGain.connect(cockpitFilter);
      this.envGain = envGain;

      const cockpitGain = ctx.createGain();
      cockpitGain.gain.value = this.volumes.cockpit * 0.45;
      cockpitGain.connect(master);
      this.cockpitGain = cockpitGain;

      const uiGain = ctx.createGain();
      uiGain.gain.value = this.volumes.ui * 0.35;
      uiGain.connect(master);
      this.uiGain = uiGain;

      const noiseBuf = this.createNoiseBuffer(ctx);

      // Turbine whine oscillator
      const turbineOsc = ctx.createOscillator();
      turbineOsc.type = 'sawtooth';
      turbineOsc.frequency.value = 180;
      const turbineFilter = ctx.createBiquadFilter();
      turbineFilter.type = 'bandpass';
      turbineFilter.frequency.value = 450;
      turbineFilter.Q.value = 2.0;
      const turbineOscGain = ctx.createGain();
      turbineOscGain.gain.value = 0.06;
      turbineOsc.connect(turbineFilter);
      turbineFilter.connect(turbineOscGain);
      turbineOscGain.connect(engineGain);
      turbineOsc.start();
      this.turbineOsc = turbineOsc;

      // Low-end jet rumble oscillator
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';
      subOsc.frequency.value = 55;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.14;
      subOsc.connect(subGain);
      subGain.connect(engineGain);
      subOsc.start();
      this.subOsc = subOsc;

      // Jet exhaust roar noise
      const jetSrc = ctx.createBufferSource();
      jetSrc.buffer = noiseBuf;
      jetSrc.loop = true;
      const jetFilter = ctx.createBiquadFilter();
      jetFilter.type = 'lowpass';
      jetFilter.frequency.value = 600;
      const jetNoiseGain = ctx.createGain();
      jetNoiseGain.gain.value = 0.0;
      jetSrc.connect(jetFilter);
      jetFilter.connect(jetNoiseGain);
      jetNoiseGain.connect(engineGain);
      jetSrc.start();
      this.jetFilter = jetFilter;
      this.jetNoiseGain = jetNoiseGain;

      // Afterburner roar
      const abSrc = ctx.createBufferSource();
      abSrc.buffer = noiseBuf;
      abSrc.loop = true;
      const abFilter = ctx.createBiquadFilter();
      abFilter.type = 'lowpass';
      abFilter.frequency.value = 280;
      const abGain = ctx.createGain();
      abGain.gain.value = 0.0;
      abSrc.connect(abFilter);
      abFilter.connect(abGain);
      abGain.connect(engineGain);
      abSrc.start();
      this.abFilter = abFilter;
      this.abGain = abGain;

      // Wind airspeed rush
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.8;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(envGain);
      windSrc.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // Rain on canopy
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 2200;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(envGain);
      rainSrc.start();
      this.rainGain = rainGain;

      this.initialized = true;
    } catch {
      // Ignore audio init errors in restricted headless environments
    }
  }

  setVolumes(vols: SoundVolumeSettings): void {
    this.volumes = vols;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(vols.master, t, 0.05);
    this.engineGain?.gain.setTargetAtTime(vols.engine * 0.35, t, 0.05);
    this.envGain?.gain.setTargetAtTime(vols.environment * 0.3, t, 0.05);
    this.cockpitGain?.gain.setTargetAtTime(vols.cockpit * 0.45, t, 0.05);
    this.uiGain?.gain.setTargetAtTime(vols.ui * 0.35, t, 0.05);
  }

  updateFlightAudio(params: {
    active: boolean;
    engineRunning: boolean;
    rpm: number;
    afterburner: boolean;
    airspeedKt: number;
    isCockpit: boolean;
    canopyOpen: number;
    weather: WeatherPreset;
    paused: boolean;
  }): void {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (!params.active || params.paused) {
      this.jetNoiseGain?.gain.setTargetAtTime(0, t, 0.08);
      this.abGain?.gain.setTargetAtTime(0, t, 0.08);
      this.windGain?.gain.setTargetAtTime(0, t, 0.08);
      this.rainGain?.gain.setTargetAtTime(0, t, 0.08);
      this.engineGain?.gain.setTargetAtTime(0, t, 0.08);
      return;
    }

    this.engineGain?.gain.setTargetAtTime(this.volumes.engine * 0.35, t, 0.08);

    // Interior cockpit muffling vs exterior full spectrum
    const cutoff = params.isCockpit ? 1350 + params.canopyOpen * 4500 : 8500;
    this.cockpitFilter?.frequency.setTargetAtTime(cutoff, t, 0.1);

    const normRpm = Math.max(0, Math.min(1.1, params.rpm / 100));
    const engOn = params.engineRunning ? 1 : 0;

    this.turbineOsc?.frequency.setTargetAtTime(140 + normRpm * 420, t, 0.08);
    this.subOsc?.frequency.setTargetAtTime(42 + normRpm * 55, t, 0.08);
    this.jetFilter?.frequency.setTargetAtTime(300 + normRpm * 1400, t, 0.08);
    this.jetNoiseGain?.gain.setTargetAtTime(engOn * (0.08 + normRpm * 0.42), t, 0.08);

    const abLevel = params.afterburner ? 0.55 : 0.0;
    this.abFilter?.frequency.setTargetAtTime(params.afterburner ? 420 : 180, t, 0.08);
    this.abGain?.gain.setTargetAtTime(abLevel, t, 0.08);

    const speedNorm = Math.min(1, params.airspeedKt / 750);
    this.windFilter?.frequency.setTargetAtTime(400 + speedNorm * 1800, t, 0.1);
    this.windGain?.gain.setTargetAtTime(speedNorm * 0.32, t, 0.1);

    const isRain =
      params.weather === 'light-rain'
        ? 0.15
        : params.weather === 'heavy-rain' || params.weather === 'thunderstorm'
        ? 0.32
        : 0;
    this.rainGain?.gain.setTargetAtTime(isRain, t, 0.2);
  }

  playSwitchClick(pitch = 950): void {
    this.ensureStarted();
    if (!this.ctx || !this.cockpitGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.035);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g);
    g.connect(this.cockpitGain);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  playGearActuator(): void {
    this.ensureStarted();
    if (!this.ctx || !this.cockpitGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.linearRampToValueAtTime(155, t + 0.55);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    osc.connect(g);
    g.connect(this.cockpitGain);
    osc.start(t);
    osc.stop(t + 0.7);
  }

  playWarningBeep(): void {
    this.ensureStarted();
    if (!this.ctx || !this.cockpitGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.cockpitGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playThunder(): void {
    this.ensureStarted();
    if (!this.ctx || !this.envGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(68, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 1.4);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    osc.connect(g);
    g.connect(this.envGain);
    osc.start(t);
    osc.stop(t + 1.6);
  }
}

export const audioEngine = new AviationAudioEngine();
