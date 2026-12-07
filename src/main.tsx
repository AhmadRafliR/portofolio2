import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/share-tech-mono/400.css'
import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/700.css'
import './styles.css'
import { App } from './App'
import { live, useHud } from './state/store'
import { IS_TOUCH, REDUCED_MOTION } from './lib/device'
import { shouldPlayIntro } from './intro/timeline'

// Pick a starting quality tier from the device; CameraRig steps it down further if frames drop.
const cores = navigator.hardwareConcurrency ?? 4
useHud.getState().setTier(cores <= 4 ? 'low' : IS_TOUCH ? 'mid' : 'high')

// No WebGL (very old devices, blocked GPU): CSS planet, no intro.
const webgl = (() => {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
})()
if (!webgl) document.documentElement.classList.add('no-webgl')

// Returning visitors (same session), reduced-motion users and no-WebGL devices go straight to the landing.
if (!webgl || !shouldPlayIntro(REDUCED_MOTION) || new URLSearchParams(location.search).has('build')) {
  live.landingIn = 1
  document.documentElement.style.setProperty('--landing', '1')
  document.documentElement.style.setProperty('--launch', '1')
  useHud.getState().setPhase('landing')
}

// The page arrives as a hologram and the crew builds it (src/build): keep the finished HUD hidden until then.
const params = new URLSearchParams(location.search)
if (webgl && !REDUCED_MOTION && !useHud.getState().lite && !params.has('nobuild')) document.documentElement.dataset.holo = 'wait'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
