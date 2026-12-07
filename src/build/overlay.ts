import type { Layer } from './layers'
import type { Agent } from './swarm'

const BLUE = 'rgba(95, 165, 255, 0.55)'
const FILL = 'rgba(95, 165, 255, 0.07)'

function cursor(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + 15, y + 6)
  ctx.lineTo(x + 8, y + 8.5)
  ctx.lineTo(x + 5.5, y + 15)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#040408'
  ctx.lineWidth = 1
  ctx.stroke()
}

/** Selection frame with corner handles and a size badge. */
function selection(ctx: CanvasRenderingContext2D, r: DOMRect, color: string) {
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.strokeRect(r.left - 2, r.top - 2, r.width + 4, r.height + 4)
  ctx.fillStyle = '#fff'
  for (const x of [r.left - 2, r.right + 2]) for (const y of [r.top - 2, r.bottom + 2]) ctx.fillRect(x - 2.5, y - 2.5, 5, 5)
  const label = `${Math.round(r.width)} × ${Math.round(r.height)}`
  const w = ctx.measureText(label).width + 10
  const x = r.left + r.width / 2 - w / 2
  ctx.fillStyle = color
  ctx.fillRect(x, r.bottom + 6, w, 15)
  ctx.fillStyle = '#040408'
  ctx.fillText(label, x + 5, r.bottom + 17)
}

function ibeam(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(x - 3, y - 7)
  ctx.lineTo(x + 3, y - 7)
  ctx.moveTo(x, y - 7)
  ctx.lineTo(x, y + 7)
  ctx.moveTo(x - 3, y + 7)
  ctx.lineTo(x + 3, y + 7)
  ctx.stroke()
}

/** Everything drawn over the page for one frame: blueprint, guides, selections and cursors. */
export function draw(ctx: CanvasRenderingContext2D, layers: Layer[], agents: Agent[], blueprint: number, alpha: number) {
  const w = innerWidth
  const h = innerHeight
  ctx.clearRect(0, 0, w, h)
  ctx.globalAlpha = alpha
  ctx.font = "10px 'Share Tech Mono', monospace"

  if (blueprint > 0) {
    ctx.globalAlpha = alpha * blueprint
    ctx.lineWidth = 1
    for (const l of layers) {
      if (l.done) continue
      if (!l.fixed && (l.y - scrollY > h || l.y - scrollY < -400)) continue
      const r = l.el.getBoundingClientRect()
      ctx.strokeStyle = BLUE
      ctx.strokeRect(r.left, r.top, r.width, r.height)
      if (l.kind === 'media') {
        ctx.fillStyle = FILL
        ctx.fillRect(r.left, r.top, r.width, r.height)
        ctx.beginPath()
        ctx.moveTo(r.left, r.top)
        ctx.lineTo(r.right, r.bottom)
        ctx.moveTo(r.right, r.top)
        ctx.lineTo(r.left, r.bottom)
        ctx.stroke()
      }
    }
    // layout guide and top ruler
    ctx.fillStyle = 'rgba(193, 68, 14, 0.8)'
    ctx.fillRect(Math.max(12, w * 0.025), 0, 1, h)
    ctx.fillStyle = BLUE
    for (let x = 0; x < w; x += 10) ctx.fillRect(x, 0, 1, x % 100 === 0 ? 9 : 4)
    ctx.globalAlpha = alpha
  }

  for (const a of agents) {
    if (a.mode === 'act' && a.layer) {
      const r = a.layer.el.getBoundingClientRect()
      selection(ctx, r, a.color)
      if (a.layer.kind === 'text') ibeam(ctx, r.left + r.width * Math.min(1, a.t / a.dur), r.top + r.height / 2)
      if (a.layer.kind === 'control') {
        ctx.strokeStyle = a.color
        ctx.beginPath()
        ctx.arc(a.x, a.y, 4 + (a.t / a.dur) * 16, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    cursor(ctx, a.x, a.y, a.color)
  }
  ctx.globalAlpha = 1
}
