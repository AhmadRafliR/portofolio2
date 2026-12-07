import { useEffect, useRef, useState } from 'react'
import { useHud } from '../state/store'
import { clearLayers, revealLayer, scanLayers, type Layer } from './layers'
import { COLORS, ringAgent, spawnAgent, tickAgent, type Agent } from './swarm'
import { draw } from './overlay'

/** [agents at the start, agents at the end] per quality tier */
const CREW = { high: [18, 30], mid: [12, 20], low: [8, 12] } as const
const SPEEDS = [1, 2, 4]
const SCAN_S = 1.2
const HERO_S = 3
const SCROLL_S = 20
const RING_S = 2.8

function blip(ac: AudioContext) {
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.frequency.value = 500 + Math.random() * 600
  g.gain.setValueAtTime(0.025, ac.currentTime)
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.05)
  o.connect(g).connect(ac.destination)
  o.start()
  o.stop(ac.currentTime + 0.06)
}

/** "Crew rebuild": a swarm of cursors reassembles the HUD layer by layer while the page tours itself (plan.md). */
export default function BuildTour() {
  const status = useHud((s) => s.build)
  const canvas = useRef<HTMLCanvasElement>(null)
  const speed = useRef(1)
  const audio = useRef<AudioContext | null>(null)
  const [ui, setUi] = useState({ agents: 0, done: 0, total: 0, seconds: 0 })
  const [rate, setRate] = useState(1)
  const [sound, setSound] = useState(false)

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    const dpr = Math.min(2, devicePixelRatio || 1)
    const resize = () => {
      el.width = innerWidth * dpr
      el.height = innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const [first, most] = CREW[useHud.getState().tier]
    const layers = scanLayers(document.querySelector<HTMLElement>('.page')!)
    // every layer is a blueprint now, so the page may show
    delete document.documentElement.dataset.holo
    const agents: Agent[] = Array.from({ length: first }, (_, i) => spawnAgent(i, innerWidth, innerHeight))
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight)
    let scroll = 0
    let time = 0
    let clock = 0
    let ring = 0
    let finished = 0
    let blueprint = 0
    let count = 0
    let painted = 0
    let frame = 0
    let last = performance.now()

    const inView = (l: Layer) => l.fixed || l.y - scrollY < innerHeight * 0.92
    const next = () => {
      const l = layers.find((c) => !c.done && !c.taken && inView(c)) ?? null
      if (l) {
        l.taken = true
        if (audio.current) blip(audio.current)
      }
      return l
    }

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const real = Math.min(0.05, (now - last) / 1000)
      last = now
      const state = useHud.getState().build
      const dt = real * speed.current
      time += dt

      if (state !== 'done') blueprint = Math.min(1, blueprint + real * 3)
      if (state === 'scanning' && time > SCAN_S) useHud.getState().setBuild('touring')

      if (state === 'paused') {
        // the visitor took the wheel: whatever they look at is finished straight away
        for (const l of layers) if (!l.done && inView(l)) revealLayer(l, 200)
      }

      const remaining = layers.reduce((n, l) => n + (l.done ? 0 : 1), 0)
      if (state === 'touring' || state === 'paused') clock += real

      if (state === 'touring') {
        // layers scrolled past before an agent reached them complete on their own
        for (const l of layers) if (!l.done && !l.fixed && l.y + 40 < scrollY) revealLayer(l, 200)
        const backlog = layers.reduce((n, l) => n + (!l.done && !l.taken && inView(l) ? 1 : 0), 0)
        if (time > SCAN_S + HERO_S && backlog < agents.length) {
          scroll = Math.min(maxScroll, Math.max(scroll, scrollY) + (maxScroll / SCROLL_S) * dt)
          scrollTo({ top: scroll, behavior: 'instant' })
        }
        const want = Math.round(first + (most - first) * (1 - remaining / layers.length))
        while (agents.length < want) agents.push(spawnAgent(agents.length, innerWidth, innerHeight))
      }

      if (remaining === 0 && state !== 'done') ring += dt

      agents.forEach((a, i) => {
        if (ring > 0 && a.mode === 'idle') ringAgent(a, i, agents.length, innerWidth / 2, innerHeight / 2, time, dt)
        else if (state === 'scanning' || state === 'paused') tickAgent(a, i, agents.length, time, dt, () => null)
        else if (state === 'touring') tickAgent(a, i, agents.length, time, dt, next)
      })

      if (ring > RING_S && state !== 'done') {
        useHud.getState().setBuild('done')
        setUi({ agents: agents.length, done: layers.length, total: layers.length, seconds: clock })
      }
      if (state === 'done') finished += real

      draw(ctx, layers, state === 'done' && finished > 1 ? [] : agents, state === 'done' ? 0 : blueprint, state === 'done' ? Math.max(0, 1 - finished) : 1)

      count += real
      if (state !== 'done' && count - painted > 0.15) {
        painted = count
        setUi({ agents: agents.length, done: layers.length - remaining, total: layers.length, seconds: clock })
      }
    }
    frame = requestAnimationFrame(loop)

    const pause = () => {
      const s = useHud.getState()
      if (s.build === 'touring' || s.build === 'scanning') s.setBuild('paused')
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useHud.getState().setBuild('off')
      else if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'].includes(e.key)) {
        if (!(e.target as HTMLElement).closest?.('.build-bar')) pause()
      }
    }
    const onPointer = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.('.build-bar')) pause()
    }
    addEventListener('resize', resize)
    addEventListener('keydown', onKey)
    addEventListener('wheel', pause, { passive: true })
    addEventListener('touchstart', onPointer, { passive: true })
    addEventListener('pointerdown', onPointer)
    // anything that takes over the screen ends the show
    const unsubscribe = useHud.subscribe((s) => {
      if (s.build !== 'off' && (s.phase !== 'landing' || s.activeMission || s.surface != null || s.arOpen || s.terminalOpen || s.lite)) s.setBuild('off')
    })
    return () => {
      cancelAnimationFrame(frame)
      unsubscribe()
      removeEventListener('resize', resize)
      removeEventListener('keydown', onKey)
      removeEventListener('wheel', pause)
      removeEventListener('touchstart', onPointer)
      removeEventListener('pointerdown', onPointer)
      clearLayers(layers)
      audio.current?.close()
      audio.current = null
    }
  }, [])

  const toggleSound = () => {
    if (audio.current) {
      audio.current.close()
      audio.current = null
    } else audio.current = new AudioContext()
    setSound(audio.current != null)
  }
  const cycleSpeed = () => {
    speed.current = SPEEDS[(SPEEDS.indexOf(speed.current) + 1) % SPEEDS.length]
    setRate(speed.current)
  }
  const { setBuild, startBuild } = useHud.getState()

  return (
    <>
      <canvas ref={canvas} className="build-canvas" aria-hidden />
      <div className="build-bar panel" role="toolbar" aria-label="Crew rebuild">
        {status === 'done' ? (
          <>
            <span aria-live="polite">
              Rebuilt by <b>{ui.agents}</b> agents in <b>{ui.seconds.toFixed(1)}s</b>
            </span>
            <button type="button" className="primary" onClick={() => setBuild('off')}>
              Go live
            </button>
            <button type="button" onClick={startBuild}>
              Replay
            </button>
          </>
        ) : (
          <>
            <span className="build-dots" aria-hidden>
              {COLORS.slice(0, 5).map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            <span className="build-status">{status === 'scanning' ? 'Scanning page…' : `${ui.agents} agents · ${ui.done} / ${ui.total} layers`}</span>
            <progress value={ui.done} max={ui.total || 1} aria-label="Layers built" />
            <button type="button" className={status === 'paused' ? '' : 'primary'} aria-pressed={status !== 'paused'} onClick={() => setBuild(status === 'paused' ? 'touring' : 'paused')}>
              {status === 'paused' ? 'Tour' : 'Touring'}
            </button>
            <button type="button" onClick={cycleSpeed} aria-label="Playback speed">
              {rate}x
            </button>
          </>
        )}
        <button type="button" onClick={toggleSound} aria-pressed={sound} aria-label="Sound">
          {sound ? '🔊' : '🔇'}
        </button>
        <button type="button" onClick={() => setBuild('off')} aria-label="Close the rebuild">
          ✕
        </button>
      </div>
    </>
  )
}
