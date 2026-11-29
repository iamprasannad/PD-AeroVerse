export type KeyAction =
  | 'pitchDown'
  | 'pitchUp'
  | 'rollLeft'
  | 'rollRight'
  | 'yawLeft'
  | 'yawRight'
  | 'throttleUp'
  | 'throttleDown'
  | 'toggleGear'
  | 'toggleAirbrake'
  | 'toggleFlaps'
  | 'toggleLights'
  | 'cycleCamera'
  | 'resetView'
  | 'toggleHud'
  | 'toggleMap'
  | 'togglePause'
  | 'openSettings';

export type KeyBindings = Record<KeyAction, string>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  pitchDown: 'KeyW',
  pitchUp: 'KeyS',
  rollLeft: 'KeyA',
  rollRight: 'KeyD',
  yawLeft: 'KeyQ',
  yawRight: 'KeyE',
  throttleUp: 'ShiftLeft',
  throttleDown: 'ControlLeft',
  toggleGear: 'KeyG',
  toggleAirbrake: 'KeyB',
  toggleFlaps: 'KeyF',
  toggleLights: 'KeyL',
  cycleCamera: 'KeyC',
  resetView: 'KeyV',
  toggleHud: 'KeyH',
  toggleMap: 'KeyM',
  togglePause: 'KeyP',
  openSettings: 'Escape',
};

export interface ControllerConfig {
  deadzone: number;
  sensitivity: number;
  invertPitch: boolean;
  invertRoll: boolean;
  invertYaw: boolean;
  invertThrottle: boolean;
  mouseFlightEnabled: boolean;
  pitchAxisIndex: number;
  rollAxisIndex: number;
  yawAxisIndex: number;
  throttleAxisIndex: number;
}

export const DEFAULT_CONTROLLER_CONFIG: ControllerConfig = {
  deadzone: 0.08,
  sensitivity: 1.0,
  invertPitch: false,
  invertRoll: false,
  invertYaw: false,
  invertThrottle: false,
  mouseFlightEnabled: false,
  pitchAxisIndex: 1,
  rollAxisIndex: 0,
  yawAxisIndex: 2,
  throttleAxisIndex: 3,
};

export interface TouchInputState {
  pitch: number;
  roll: number;
  yaw: number;
  throttle: number | null;
}

class InputManager {
  private pressed = new Set<string>();
  public bindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  public config: ControllerConfig = { ...DEFAULT_CONTROLLER_CONFIG };
  public touch: TouchInputState = { pitch: 0, roll: 0, yaw: 0, throttle: null };
  public mouseFlight: { pitch: number; roll: number } = { pitch: 0, roll: 0 };
  private actionHandlers = new Map<KeyAction, () => void>();
  private initialized = false;

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    window.addEventListener('keydown', (e) => {
      // Avoid intercepting typing inside inputs
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      this.pressed.add(e.code);
      if (e.code === 'ShiftRight') this.pressed.add('ShiftLeft');
      if (e.code === 'ControlRight') this.pressed.add('ControlLeft');

      if (!e.repeat) {
        (Object.keys(this.bindings) as KeyAction[]).forEach((action) => {
          if (this.bindings[action] === e.code) {
            const handler = this.actionHandlers.get(action);
            if (handler) handler();
          }
        });
      }
    });

    window.addEventListener('keyup', (e) => {
      this.pressed.delete(e.code);
      if (e.code === 'ShiftRight') this.pressed.delete('ShiftLeft');
      if (e.code === 'ControlRight') this.pressed.delete('ControlLeft');
    });

    window.addEventListener('blur', () => {
      this.pressed.clear();
    });
  }

  onAction(action: KeyAction, cb: () => void): () => void {
    this.actionHandlers.set(action, cb);
    return () => {
      if (this.actionHandlers.get(action) === cb) {
        this.actionHandlers.delete(action);
      }
    };
  }

  private applyDeadzone(val: number, deadzone: number, sens: number): number {
    if (Math.abs(val) < deadzone) return 0;
    const norm = (Math.abs(val) - deadzone) / (1 - deadzone);
    return Math.sign(val) * Math.min(1, Math.pow(norm, 1.15) * sens);
  }

  getConnectedGamepads(): Gamepad[] {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    const pads = navigator.getGamepads();
    const list: Gamepad[] = [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) list.push(p);
    }
    return list;
  }

  sampleControls(): {
    pitch: number;
    roll: number;
    yaw: number;
    throttleDelta: number;
    directThrottle?: number;
  } {
    let pitch = 0;
    let roll = 0;
    let yaw = 0;
    let throttleDelta = 0;
    let directThrottle: number | undefined;

    if (this.pressed.has(this.bindings.pitchUp)) pitch += 1;
    if (this.pressed.has(this.bindings.pitchDown)) pitch -= 1;
    if (this.pressed.has(this.bindings.rollRight)) roll += 1;
    if (this.pressed.has(this.bindings.rollLeft)) roll -= 1;
    if (this.pressed.has(this.bindings.yawRight)) yaw += 1;
    if (this.pressed.has(this.bindings.yawLeft)) yaw -= 1;
    if (this.pressed.has(this.bindings.throttleUp)) throttleDelta += 1;
    if (this.pressed.has(this.bindings.throttleDown)) throttleDelta -= 1;

    // Optional Mouse Flight
    if (this.config.mouseFlightEnabled) {
      pitch += this.mouseFlight.pitch;
      roll += this.mouseFlight.roll;
    }

    // Touch controls
    pitch += this.touch.pitch;
    roll += this.touch.roll;
    yaw += this.touch.yaw;
    if (this.touch.throttle !== null) {
      directThrottle = this.touch.throttle;
    }

    // Gamepad / HOTAS API
    const pads = this.getConnectedGamepads();
    if (pads.length > 0) {
      const pad = pads[0];
      const dz = this.config.deadzone;
      const sens = this.config.sensitivity;

      const rawRoll = pad.axes[this.config.rollAxisIndex] ?? 0;
      const rawPitch = pad.axes[this.config.pitchAxisIndex] ?? 0;
      const rawYaw = pad.axes[this.config.yawAxisIndex] ?? 0;

      const gpRoll = this.applyDeadzone(rawRoll, dz, sens) * (this.config.invertRoll ? -1 : 1);
      const gpPitch = this.applyDeadzone(rawPitch, dz, sens) * (this.config.invertPitch ? 1 : -1);
      const gpYaw = this.applyDeadzone(rawYaw, dz, sens) * (this.config.invertYaw ? -1 : 1);

      if (Math.abs(gpRoll) > 0) roll = gpRoll;
      if (Math.abs(gpPitch) > 0) pitch = gpPitch;
      if (Math.abs(gpYaw) > 0) yaw = gpYaw;

      if (pad.axes.length > this.config.throttleAxisIndex) {
        const rawThr = pad.axes[this.config.throttleAxisIndex];
        // Many HOTAS throttles run -1 (full) to +1 (idle)
        const mapped = this.config.invertThrottle ? (rawThr + 1) * 0.5 : (1 - rawThr) * 0.5;
        if (Math.abs(rawThr) > 0.02) {
          directThrottle = Math.max(0, Math.min(1, mapped));
        }
      }
      // Standard gamepad shoulder triggers for throttle if no dedicated throttle axis
      if (pad.buttons[7]?.pressed) throttleDelta += 0.8;
      if (pad.buttons[6]?.pressed) throttleDelta -= 0.8;
    }

    const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
    return {
      pitch: clamp1(pitch * this.config.sensitivity),
      roll: clamp1(roll * this.config.sensitivity),
      yaw: clamp1(yaw * this.config.sensitivity),
      throttleDelta: clamp1(throttleDelta),
      directThrottle,
    };
  }
}

export const inputManager = new InputManager();
