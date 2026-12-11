// The score card: a canvas picture of the result to send through the share sheet, with Hagy's
// face (his photo, or the drawn face when there is none), the result, the stars and the site
// address. `cardView` is pure (result in, text out) so tests run in plain Node; `drawCard` paints
// it on any 2D context, and `drawCardFile` turns it into a PNG file. Drawn when the result screen
// opens, so the share tap doesn't wait for it.

import { MAX_STARS } from './game/scoring.ts'
import type { ShareResult } from './share.ts'
import { formatRunTime } from './ui/hud.ts'
import { loadPhoto } from './ui/hagy-view.ts'

export const CARD_WIDTH = 1080
export const CARD_HEIGHT = 1350
export const CARD_FILE_NAME = 'hagy-result.png'

export interface CardView {
  /** The game's name, at the top. */
  heading: string
  title: string
  /** Which match, or extra time. */
  subtitle: string
  /** The big number: the points, or the run's time. */
  big: string
  /** The words under the big number. */
  bigLabel: string
  /** One entry per star slot, `true` when earned; empty for a red and for extra time. */
  stars: boolean[]
  /** `win`: a calm Hagy and a yellow title; `loss`: an angry one holding up a red card. */
  mood: 'win' | 'loss'
  /** The site address without `https://`, drawn left to right. */
  address: string
}

/** `https://example.site/` → `example.site`; a path is kept (`dinklliks.github.io/hagy-dont-get-caught`). */
export function cardAddress(url: string): string {
  return url.replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '')
}

/**
 * What the card says. Each number has a line of its own or Hebrew words around it, so the
 * right-to-left text can't run two numbers together.
 */
export function cardView(result: ShareResult, url: string): CardView {
  const base = { heading: 'חאגאי: אל תיתפס', address: cardAddress(url) }
  if (result.kind === 'endless') {
    return {
      ...base,
      title: result.record ? 'שיא חדש!' : 'כרטיס אדום!',
      subtitle: 'החזקתי בהארכה',
      big: formatRunTime(result.time),
      bigLabel: `וצברתי ${result.score} נקודות`,
      stars: [],
      mood: result.record ? 'win' : 'loss',
    }
  }
  const survived = result.result === 'survived'
  return {
    ...base,
    title: survived ? 'שרדתי את המשחק!' : 'כרטיס אדום!',
    subtitle: `משחק ${result.number}: ${result.title}`,
    big: String(result.score),
    bigLabel: 'נקודות',
    stars: survived ? Array.from({ length: MAX_STARS }, (_, i) => i < result.stars) : [],
    mood: survived ? 'win' : 'loss',
  }
}

// ---------- Canvas ----------

// The game's colours (style.css :root).
const INK = '#1d1d27'
const YELLOW = '#ffd23f'
const RED = '#e5332a'
const SKIN = '#f0c38e'
const SKIN_RED = '#f0846a'
const HAIR = '#3b2a20'
const STANDS = '#2b2f45'
const GRASS = '#3d9b48'
const GRASS_DARK = '#348a3e'
const FONT = "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif"

// The drawn face and its effects, from ui/hagy-view.ts (a 100 by 100 box).
const FACE = {
  hair: 'M11 48 Q10 8 50 8 Q90 8 89 48 Q80 22 50 22 Q20 22 11 48Z',
  browsCalm: 'M27 41 L42 43 M58 43 L73 41',
  nose: 'M50 57 Q45 67 51 69',
  mouthCalm: 'M37 79 Q50 86 63 79',
  browsAngry: 'M25 35 L44 45 M56 45 L75 35',
  whistleCord: 'M62 83 Q76 92 70 100',
}
const STAR_PATH = 'M12 2.5 L14.9 8.6 L21.5 9.4 L16.6 13.9 L17.9 20.5 L12 17.2 L6.1 20.5 L7.4 13.9 L2.5 9.4 L9.1 8.6Z'

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
}

function stroke(ctx: CanvasRenderingContext2D, path: string, width: number, color = INK): void {
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke(new Path2D(path))
}

/** Hagy's head in a 100 by 100 box at (x, y), `size` pixels wide: the photo in his face's oval, or the drawing. */
function drawHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  photo: HTMLImageElement | null,
  angry: boolean,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  const skin = angry ? SKIN_RED : SKIN
  ctx.fillStyle = skin
  ellipse(ctx, 9, 55, 7, 10)
  ctx.fill()
  ellipse(ctx, 91, 55, 7, 10)
  ctx.fill()

  if (photo) {
    // As in the game: the photo fills the face's oval (cover), with a red wash when angry.
    ctx.save()
    ellipse(ctx, 50, 53, 40, 43)
    ctx.clip()
    const w = photo.naturalWidth
    const h = photo.naturalHeight
    const scale = Math.max(80 / w, 86 / h)
    ctx.drawImage(photo, 50 - (w * scale) / 2, 53 - (h * scale) / 2, w * scale, h * scale)
    if (angry) {
      ctx.globalCompositeOperation = 'multiply'
      ctx.globalAlpha = 0.45
      ctx.fillStyle = RED
      ctx.fillRect(0, 0, 100, 100)
    }
    ctx.restore()
    ellipse(ctx, 50, 53, 40, 43)
    ctx.lineWidth = 1.5
    ctx.strokeStyle = INK
    ctx.stroke()
  } else {
    ellipse(ctx, 50, 53, 40, 43)
    ctx.fill()
    ctx.fillStyle = HAIR
    ctx.fill(new Path2D(FACE.hair))
    ctx.fillStyle = INK
    for (const eyeX of [35, 65]) {
      ellipse(ctx, eyeX, 53, 4.5, 4.5)
      ctx.fill()
    }
    stroke(ctx, FACE.nose, 2.2)
    if (!angry) {
      stroke(ctx, FACE.browsCalm, 3.5)
      stroke(ctx, FACE.mouthCalm, 3.5)
    }
  }

  if (angry) {
    stroke(ctx, FACE.browsAngry, 6)
    // The whistle.
    stroke(ctx, FACE.whistleCord, 2, RED)
    ctx.fillStyle = '#c9ced6'
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.8
    for (const [rx, ry, rw, rh, r] of [
      [45, 76, 22, 11, 5.5],
      [38, 78.5, 10, 6, 1.5],
    ]) {
      ctx.beginPath()
      ctx.roundRect(rx, ry, rw, rh, r)
      ctx.fill()
      ctx.stroke()
    }
    ctx.fillStyle = INK
    ellipse(ctx, 57, 78.5, 2.2, 2.2)
    ctx.fill()
  }
  ctx.restore()
}

/** A card held up beside his head, tilted. */
function drawHeldCard(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(0.22)
  ctx.fillStyle = color
  ctx.strokeStyle = INK
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.roundRect(-70, -100, 140, 200, 14)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawStars(ctx: CanvasRenderingContext2D, slots: readonly boolean[], centerY: number, size: number): void {
  const gap = size * 0.25
  const width = slots.length * size + (slots.length - 1) * gap
  slots.forEach((filled, i) => {
    ctx.save()
    // Left to right, like the result screen's stars.
    ctx.translate(CARD_WIDTH / 2 - width / 2 + i * (size + gap), centerY - size / 2)
    ctx.scale(size / 24, size / 24)
    const star = new Path2D(STAR_PATH)
    ctx.fillStyle = filled ? YELLOW : 'rgba(255, 255, 255, 0.15)'
    ctx.fill(star)
    ctx.lineWidth = 1.2
    ctx.lineJoin = 'round'
    ctx.strokeStyle = filled ? INK : 'rgba(255, 255, 255, 0.6)'
    ctx.stroke(star)
    ctx.restore()
  })
}

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  y: number,
  size: number,
  color: string,
  options: { weight?: number; direction?: CanvasDirection } = {},
): void {
  ctx.font = `${options.weight ?? 800} ${size}px ${FONT}`
  ctx.direction = options.direction ?? 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(value, CARD_WIDTH / 2, y, CARD_WIDTH - 120)
}

/** Paint the card on `ctx` (`CARD_WIDTH` by `CARD_HEIGHT`). `photo` is Hagy's loaded photo, or `null` for the drawn face. */
export function drawCard(ctx: CanvasRenderingContext2D, view: CardView, photo: HTMLImageElement | null): void {
  const loss = view.mood === 'loss'

  // The stands at the top, the striped pitch below.
  ctx.fillStyle = STANDS
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  const grassTop = 470
  for (let y = grassTop, i = 0; y < CARD_HEIGHT; y += 110, i++) {
    ctx.fillStyle = i % 2 === 0 ? GRASS : GRASS_DARK
    ctx.fillRect(0, y, CARD_WIDTH, 110)
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.moveTo(0, grassTop + 4)
  ctx.lineTo(CARD_WIDTH, grassTop + 4)
  ctx.stroke()

  text(ctx, view.heading, 90, 64, YELLOW, { weight: 900 })

  // His head over the touchline, a red card up after a red.
  const head = 420
  drawHead(ctx, (CARD_WIDTH - head) / 2, 150, head, photo, loss)
  if (loss) drawHeldCard(ctx, CARD_WIDTH / 2 + head / 2 + 90, 330, RED)

  // The result on a dark panel, so it reads on the grass.
  ctx.fillStyle = 'rgba(12, 14, 28, 0.78)'
  ctx.beginPath()
  ctx.roundRect(60, 620, CARD_WIDTH - 120, 590, 40)
  ctx.fill()

  let y = 700
  text(ctx, view.title, y, 84, loss ? '#ff5a4f' : YELLOW, { weight: 900 })
  y += 90
  text(ctx, view.subtitle, y, 46, '#fff')
  y += view.stars.length > 0 ? 130 : 160
  // The time reads left to right (1:23); a points total has no direction of its own.
  text(ctx, view.big, y, 170, '#fff', { weight: 900, direction: 'ltr' })
  y += 115
  text(ctx, view.bigLabel, y, 48, '#fff')
  if (view.stars.length > 0) drawStars(ctx, view.stars, y + 105, 100)

  text(ctx, view.address, CARD_HEIGHT - 75, 46, YELLOW, { weight: 800, direction: 'ltr' })
}

/** Draw the card on a new canvas and make it a PNG file for the share sheet; `null` if the browser can't. */
export async function drawCardFile(
  view: CardView,
  photo: HTMLImageElement | null,
  doc: Document = document,
): Promise<File | null> {
  try {
    const canvas = doc.createElement('canvas')
    canvas.width = CARD_WIDTH
    canvas.height = CARD_HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    drawCard(ctx, view, photo)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    return blob ? new File([blob], CARD_FILE_NAME, { type: 'image/png' }) : null
  } catch {
    // An old browser without Path2D or roundRect, or a photo from another site that taints the canvas.
    return null
  }
}

/** Load Hagy's photo for the card (`src` from `photoUrl`); `null` when there is none or it won't load. */
export function loadCardPhoto(src: string | null): Promise<HTMLImageElement | null> {
  if (src === null) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    loadPhoto(img, src, (ok) => resolve(ok ? img : null))
  })
}
