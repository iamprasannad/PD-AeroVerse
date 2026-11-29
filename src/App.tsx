import { Component, ReactNode, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { SkipForward } from 'lucide-react';
import { audioEngine } from './engine/audioEngine';
import { inputManager } from './engine/inputManager';
import { useSimStore } from './state/useSimStore';
import { FlightScene } from './three/FlightScene';
import { HangarScene } from './three/HangarScene';
import { IntroCinematic } from './three/IntroCinematic';
import { BrandingBadge } from './components/BrandingAssets';
import { FlightMap } from './components/FlightMap';
import { HangarUI } from './components/HangarUI';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { PhotoModeUI } from './components/PhotoModeUI';
import {
  AboutUI,
  AcademyUI,
  ChallengesUI,
  ControllerCalibrationUI,
  EncyclopediaUI,
  JournalUI,
  WorldExplorerUI,
} from './components/SecondaryPages';
import { SettingsPanel } from './components/SettingsPanel';

class WebGLErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-slate-950 p-6 text-center">
          <div className="glass-panel rounded-2xl p-6 max-w-md space-y-3">
            <h2 className="font-display text-lg font-bold text-amber-300">3D Graphics Context Unavailable</h2>
            <p className="text-xs text-slate-300">
              PD AeroVerse requires WebGL 2 support to render the 3D cockpit and open world. Please enable hardware acceleration or reload the page.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
            >
              Reload Simulator
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const screen = useSimStore((s) => s.screen);
  const graphicsPreset = useSimStore((s) => s.graphicsPreset);
  const mapOpen = useSimStore((s) => s.mapOpen);
  const settingsOpen = useSimStore((s) => s.settingsOpen);
  const paused = useSimStore((s) => s.paused);
  const hudVisible = useSimStore((s) => s.hudVisible);

  const setScreen = useSimStore((s) => s.setScreen);
  const setSetting = useSimStore((s) => s.setSetting);
  const toggleGear = useSimStore((s) => s.toggleGear);
  const toggleFlaps = useSimStore((s) => s.toggleFlaps);
  const toggleAirbrake = useSimStore((s) => s.toggleAirbrake);
  const toggleLights = useSimStore((s) => s.toggleLights);
  const cycleCamera = useSimStore((s) => s.cycleCamera);
  const resetCameraView = useSimStore((s) => s.resetCameraView);

  const [introElapsed, setIntroElapsed] = useState(0);
  const [contextLost, setContextLost] = useState(false);

  // Initialize keyboard/gamepad input listeners & global flight shortcuts
  useEffect(() => {
    inputManager.init();
    const unsubs = [
      inputManager.onAction('toggleGear', () => useSimStore.getState().screen === 'flight' && toggleGear()),
      inputManager.onAction('toggleFlaps', () => useSimStore.getState().screen === 'flight' && toggleFlaps()),
      inputManager.onAction('toggleAirbrake', () => useSimStore.getState().screen === 'flight' && toggleAirbrake()),
      inputManager.onAction('toggleLights', () => useSimStore.getState().screen === 'flight' && toggleLights()),
      inputManager.onAction('cycleCamera', () => useSimStore.getState().screen === 'flight' && cycleCamera()),
      inputManager.onAction('resetView', () => useSimStore.getState().screen === 'flight' && resetCameraView()),
      inputManager.onAction('toggleHud', () => setSetting('hudVisible', !useSimStore.getState().hudVisible)),
      inputManager.onAction('toggleMap', () => setSetting('mapOpen', !useSimStore.getState().mapOpen)),
      inputManager.onAction('togglePause', () => setSetting('paused', !useSimStore.getState().paused)),
      inputManager.onAction('openSettings', () => setSetting('settingsOpen', !useSimStore.getState().settingsOpen)),
    ];
    return () => unsubs.forEach((u) => u());
  }, [toggleGear, toggleFlaps, toggleAirbrake, toggleLights, cycleCamera, resetCameraView, setSetting, hudVisible, mapOpen, paused, settingsOpen]);

  // Pause rendering/audio cleanly when browser tab is minimized/hidden
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && useSimStore.getState().screen === 'flight') {
        setSetting('paused', true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [setSetting]);

  // Skippable 7.5s Intro Cinematic timer
  useEffect(() => {
    if (screen !== 'intro') return;
    const start = performance.now();
    const timer = setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      setIntroElapsed(elapsed);
      if (elapsed >= 7.5) {
        clearInterval(timer);
        setScreen('menu');
      }
    }, 33);
    return () => clearInterval(timer);
  }, [screen, setScreen]);

  const dpr: [number, number] =
    graphicsPreset === 'performance' ? [0.75, 1] : graphicsPreset === 'balanced' ? [1, 1.35] : [1, 2];

  const show3DScene = screen === 'intro' || screen === 'menu' || screen === 'hangar' || screen === 'flight';

  return (
    <WebGLErrorBoundary>
      <div
        className="relative w-screen h-screen overflow-hidden bg-[#05080d]"
        onPointerDown={() => audioEngine.ensureStarted()}
      >
        {show3DScene && !contextLost && (
          <Canvas
            shadows={graphicsPreset !== 'performance'}
            dpr={dpr}
            gl={{ antialias: graphicsPreset !== 'performance', preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
            camera={{ fov: 68, near: 0.12, far: 35000, position: [0, 3, 14] }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
              gl.domElement.addEventListener('webglcontextrestored', () => {
                setContextLost(false);
              });
            }}
          >
            {screen === 'intro' && <IntroCinematic elapsed={introElapsed} />}
            {(screen === 'menu' || screen === 'hangar') && <HangarScene />}
            {screen === 'flight' && <FlightScene />}
          </Canvas>
        )}

        {contextLost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90">
            <div className="glass-panel rounded-2xl p-6 text-center space-y-2">
              <div className="font-display text-amber-300 font-bold">WebGL Context Paused</div>
              <p className="text-xs text-slate-300">Restoring GPU rendering context...</p>
            </div>
          </div>
        )}

        {/* Intro Overlay */}
        {screen === 'intro' && (
          <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 sm:p-10 bg-gradient-to-t from-slate-950/80 via-transparent to-slate-950/40">
            <BrandingBadge variant="full" />
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-wide">
                  PD AeroVerse
                </h1>
                <p className="text-cyan-200 text-sm sm:text-base mt-1">
                  Experience the skies. Command the cockpit. Explore the world.
                </p>
              </div>
              <button
                onClick={() => setScreen('menu')}
                className="pointer-events-auto glass-panel px-4 py-2 rounded-xl text-xs font-semibold text-cyan-200 hover:border-cyan-400 flex items-center gap-1.5"
              >
                Skip Intro <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {screen === 'menu' && <MainMenu />}
        {screen === 'hangar' && <HangarUI />}
        {screen === 'flight' && (
          <>
            <HUD />
            <PhotoModeUI />
            {mapOpen && <FlightMap />}
          </>
        )}
        {screen === 'world' && <WorldExplorerUI />}
        {screen === 'encyclopedia' && <EncyclopediaUI />}
        {screen === 'academy' && <AcademyUI />}
        {screen === 'challenges' && <ChallengesUI />}
        {screen === 'calibration' && <ControllerCalibrationUI />}
        {screen === 'journal' && <JournalUI />}
        {screen === 'about' && <AboutUI />}

        <SettingsPanel />
      </div>
    </WebGLErrorBoundary>
  );
}

export default App;
