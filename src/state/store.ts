import { create } from 'zustand'
import type { Vector3 } from 'three'
import type { MissionId } from '../data/missions'
import { REDUCED_MOTION } from '../lib/device'

export type Phase = 'intro' | 'landing'
export type Tier = 'high' | 'mid' | 'low'
/** The crew-rebuild show (src/build): off, flying in, touring, paused by the visitor, finished */
export type BuildStatus = 'off' | 'scanning' | 'touring' | 'paused' | 'done'

interface HudState {
  phase: Phase
  /** 0..1 during the intro → landing handoff, 1 once the landing is fully in */
  landingIn: number
  /** the visitor has scrolled past the portrait: the dissolve into Mars runs */
  launched: boolean
  /** launch at an accelerated pace (Skip intro) */
  launchFast: boolean
  /** running the launch backwards: Mars and the HUD dissolve back into the portrait */
  returning: boolean
  /** AR View overlay (implementasi.md §6.3) */
  arOpen: boolean
  terminalOpen: boolean
  /** Lite mode: the 3D scene draws a single still frame and probes stop spinning */
  lite: boolean
  hoverMission: MissionId | null
  activeMission: MissionId | null
  /** surface mode: index into SURFACE_SITES the camera has landed at, null while in orbit */
  surface: number | null
  /** the descent has finished: the visitor is on foot on the walkable terrain (SurfaceWalk) */
  walking: boolean
  gyroEnabled: boolean
  /** device orientation in degrees, throttled for display */
  orientation: { a: number; b: number; g: number } | null
  /** pointer position −1..1, throttled for display */
  pointer: { x: number; y: number }
  fps: number
  tier: Tier
  toast: string | null
  build: BuildStatus
  /** bumps on every start so Replay remounts the show */
  buildRun: number
  startBuild: () => void
  setBuild: (b: BuildStatus) => void
  setPhase: (p: Phase) => void
  setLandingIn: (v: number) => void
  launch: (fast?: boolean) => void
  /** back from the landing to the portrait (implementasi.md §2.1) */
  returnToPilot: () => void
  finishReturn: () => void
  setArOpen: (open: boolean) => void
  setTerminal: (open: boolean) => void
  setLite: (on: boolean) => void
  setHover: (id: MissionId | null) => void
  setActive: (id: MissionId | null) => void
  /** fly down to a surface site */
  land: (site: number) => void
  /** back up to orbit */
  takeOff: () => void
  setWalking: (on: boolean) => void
  setGyro: (on: boolean) => void
  setOrientation: (o: { a: number; b: number; g: number } | null) => void
  setPointer: (p: { x: number; y: number }) => void
  setFps: (f: number) => void
  setTier: (t: Tier) => void
  showToast: (msg: string) => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

const LITE_KEY = 'rafli.lite'
function readLite(): boolean {
  try {
    return localStorage.getItem(LITE_KEY) === '1'
  } catch {
    return false
  }
}

export const useHud = create<HudState>((set, get) => ({
  phase: 'intro',
  landingIn: 0,
  launched: false,
  launchFast: false,
  returning: false,
  arOpen: false,
  terminalOpen: false,
  lite: readLite(),
  hoverMission: null,
  activeMission: null,
  surface: null,
  walking: false,
  gyroEnabled: false,
  orientation: null,
  pointer: { x: 0, y: 0 },
  fps: 60,
  tier: 'high',
  toast: null,
  build: 'off',
  buildRun: 0,
  startBuild: () => {
    const s = get()
    if (s.phase !== 'landing' || s.surface != null || s.arOpen) return
    if (s.lite || REDUCED_MOTION || document.documentElement.classList.contains('no-webgl')) return s.showToast('Rebuild is off in Lite and reduced-motion modes.')
    scrollTo({ top: 0, behavior: 'instant' })
    set({ build: 'scanning', buildRun: s.buildRun + 1, activeMission: null, terminalOpen: false, hoverMission: null })
  },
  setBuild: (build) => set({ build }),
  setPhase: (phase) => set({ phase }),
  setLandingIn: (landingIn) => set({ landingIn }),
  launch: (fast = false) => set((s) => ({ launched: true, launchFast: s.launchFast || fast })),
  returnToPilot: () =>
    set((s) => {
      if (s.phase !== 'landing') return s
      scrollTo({ top: 0, behavior: 'instant' })
      return { phase: 'intro', launched: true, launchFast: false, returning: true, activeMission: null, hoverMission: null, surface: null, walking: false }
    }),
  finishReturn: () => set({ launched: false, returning: false }),
  setArOpen: (arOpen) => set({ arOpen, activeMission: null, terminalOpen: false, surface: null, walking: false }),
  setTerminal: (terminalOpen) => set({ terminalOpen }),
  setLite: (lite) => {
    try {
      localStorage.setItem(LITE_KEY, lite ? '1' : '0')
    } catch {
      // storage blocked: the choice lasts for this visit only
    }
    set({ lite })
  },
  setHover: (hoverMission) => set({ hoverMission }),
  // in orbit a brief has its own camera move, so opening one mid-descent cancels the landing; on foot it opens over the walk
  setActive: (activeMission) => set((s) => (activeMission && !s.walking ? { activeMission, surface: null } : { activeMission })),
  land: (surface) =>
    set((s) => {
      if (s.phase !== 'landing') return s
      scrollTo({ top: 0, behavior: 'instant' })
      return { surface, activeMission: null, hoverMission: null, terminalOpen: false }
    }),
  takeOff: () => set({ surface: null, walking: false, activeMission: null }),
  setWalking: (walking) => set({ walking }),
  setGyro: (gyroEnabled) => set({ gyroEnabled }),
  setOrientation: (orientation) => set({ orientation }),
  setPointer: (pointer) => set({ pointer }),
  setFps: (fps) => set({ fps }),
  setTier: (tier) => set({ tier }),
  showToast: (toast) => {
    clearTimeout(toastTimer)
    set({ toast })
    toastTimer = setTimeout(() => set({ toast: null }), 3600)
  },
}))

/**
 * Per-frame values shared between the scene parts, kept out of React state on purpose
 * (written every frame, read in useFrame).
 */
export const live = {
  /** Mars spin angle (rad) — the intro's particle sphere and the Mars mesh read the same value */
  marsSpin: 0,
  /** 0..1 while the intro hands over to the landing (Mars mesh, stars and HUD fade in) */
  landingIn: 0,
  /** smoothed parallax input −1..1 from mouse or gyro */
  parallax: { x: 0, y: 0 },
  /** raw target the parallax eases toward */
  parallaxTarget: { x: 0, y: 0 },
  /** pointer in normalized device coords, for the intro's strand repulsion */
  ndc: { x: 9, y: 9 },
  /** world position of every mission beacon, written by Orbits each frame (camera fly-to reads it) */
  beacons: {} as Partial<Record<MissionId, Vector3>>,
  /** 0..1 eased camera focus on the active mission's beacon */
  focus: 0,
  /** 0..1 eased descent to the surface site (surface mode) */
  surfaceIn: 0,
}
