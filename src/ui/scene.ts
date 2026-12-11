// The pitch scene: stands and crowd, the pitch, Hagy as a bobblehead (his face is
// ui/hagy-view.ts), the player, and the swipe area holding the shout button. DOM, CSS and SVG only.
// `sceneView` is pure (state in, what to show out) so tests run in plain Node. `createScene`
// draws the scene once and `render` only sets data attributes, which style.css turns into
// Hagy's facing, his warning signs and the player's pose.

import { shoutMultiplier } from '../game/player.ts'
import { isLooking } from '../game/sim.ts'
import { SHOUT_MULTIPLIER_MAX, SHOUT_MULTIPLIER_START } from '../game/tuning.ts'
import type { GameEvent, GameState, InnocentPose, RefereePhase } from '../game/types.ts'
import { createHagyView } from './hagy-view.ts'

/** Which way Hagy faces: back to the pitch, mid-turn, or watching it. */
export type Facing = 'away' | 'turning' | 'pitch'

/**
 * Hagy's warning signs. Each has a drawn form that doesn't move (a badge, the hushed crowd's
 * bubble, his hand on his pocket), so they read with reduced motion and with the sound off.
 */
export type WarningSign = 'twitch' | 'hush' | 'pocket'

/** The signs shown during the warning phase. Match 1 shows them all, so they are obvious. */
export const WARNING_SIGNS: readonly WarningSign[] = ['twitch', 'hush', 'pocket']

/** The player's drawing: idle, shouting, or one of the innocent poses. */
export type PlayerLook = 'idle' | 'shouting' | InnocentPose

/** What the scene shows for one game state. */
export interface SceneView {
  facing: Facing
  /** Hagy's gaze is on the pitch (the catch rule's "looking"). */
  looking: boolean
  warning: readonly WarningSign[]
  player: PlayerLook
  /** Shout strength from 0 (just started, or not shouting) to 1 (multiplier at its cap). */
  shout: number
}

export function facingFor(phase: RefereePhase): Facing {
  switch (phase) {
    case 'notLooking':
    case 'warning':
      return 'away'
    case 'turning':
    case 'turningBack':
      return 'turning'
    case 'watching':
      return 'pitch'
  }
}

export function sceneView(state: GameState): SceneView {
  const { phase } = state.referee
  const { player } = state
  const range = SHOUT_MULTIPLIER_MAX - SHOUT_MULTIPLIER_START
  const shout =
    player.kind === 'shouting' && range > 0
      ? Math.min(1, Math.max(0, (shoutMultiplier(player.held) - SHOUT_MULTIPLIER_START) / range))
      : 0
  return {
    facing: facingFor(phase),
    looking: isLooking(phase),
    warning: phase === 'warning' ? WARNING_SIGNS : [],
    player: player.kind === 'innocent' ? player.pose : player.kind,
    shout,
  }
}

// ---------- DOM ----------

export interface Scene {
  /** The whole scene, to mount once. */
  el: HTMLElement
  /** The surface for `bindGestures` (styled `.swipe-area`, inset from the screen edges). */
  swipeArea: HTMLElement
  /** The shout button, inside `swipeArea`. */
  shoutButton: HTMLElement
  /** Show a state. `events` from the same step drive one-off effects (the shake on a catch). */
  render(state: GameState, events?: readonly GameEvent[]): void
}

const CROWD_COLOURS = ['#e94f37', '#f6c445', '#3f88c5', '#f4f4f4', '#44bba4', '#ff8c42', '#8e6cbe']
const CROWD_SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac']

/** Crowd width in drawing units. Wide enough that a laptop crops it by height, like a phone. */
const CROWD_WIDTH = 600

/**
 * Three rows of fans, placed by a fixed pattern so the crowd looks the same every visit.
 * Whole rows bob (not each fan), to keep cheap phones smooth.
 */
function crowdSvg(): string {
  const rows = [
    { y: 26, r: 5.2, offset: 0 },
    { y: 40, r: 5.8, offset: 7 },
    { y: 55, r: 6.4, offset: 0 },
  ]
  const gap = 15.4
  let i = 0
  const groups = rows.map((row, n) => {
    const fans: string[] = []
    for (let x = row.offset + gap / 2; x < CROWD_WIDTH; x += gap, i++) {
      const shirt = CROWD_COLOURS[(i * 3) % CROWD_COLOURS.length]
      const skin = CROWD_SKIN[(i * 2) % CROWD_SKIN.length]
      fans.push(
        `<rect x="${(x - row.r * 1.3).toFixed(1)}" y="${row.y + row.r * 0.6}" width="${(row.r * 2.6).toFixed(1)}" height="${row.r * 2}" rx="${row.r}" fill="${shirt}"/>` +
          `<circle cx="${x.toFixed(1)}" cy="${row.y}" r="${row.r}" fill="${skin}"/>`,
      )
    }
    return `<g class="fan-row" style="--i:${n}">${fans.join('')}</g>`
  })
  return `<svg class="crowd" viewBox="0 0 ${CROWD_WIDTH} 70" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${groups.join('')}</svg>`
}

const PITCH_LINES = `
<svg class="pitch-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <rect x="4" y="2" width="92" height="96" />
  <line x1="4" y1="50" x2="96" y2="50" />
  <ellipse cx="50" cy="50" rx="16" ry="10" />
</svg>`

/** Referee kit. The right hand drops to the pocket (a yellow card peeking out) as a warning sign. */
const HAGY_BODY = `
<svg class="hagy-body" viewBox="0 0 100 110" aria-hidden="true">
  <rect class="skin" x="42" y="0" width="16" height="10" />
  <rect class="leg" x="29" y="78" width="13" height="24" />
  <rect class="leg" x="58" y="78" width="13" height="24" />
  <rect class="boot" x="25" y="100" width="19" height="9" rx="4" />
  <rect class="boot" x="56" y="100" width="19" height="9" rx="4" />
  <path class="shirt" d="M24 8 Q50 0 76 8 L96 40 L84 47 L77 34 L77 66 L23 66 L23 34 L16 47 L4 40Z" />
  <rect class="shorts" x="23" y="64" width="54" height="18" rx="3" />
  <text class="shirt-name" x="50" y="40">חאגאי</text>
  <circle class="skin" cx="10" cy="46" r="6" />
  <circle class="skin hand-rest" cx="90" cy="46" r="6" />
  <g class="hand-pocket">
    <path class="shirt" d="M77 36 L84 34 L80 66 L74 66Z" />
    <rect class="card-peek" x="64" y="56" width="11" height="15" rx="1.5" />
    <circle class="skin" cx="75" cy="68" r="6" />
  </g>
</svg>`

/** Above his head: "!" during the warning, an eye while he watches. Static shapes. */
const HAGY_BADGE = `
<svg class="badge badge-warning" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="badge-bg" cx="20" cy="20" r="18" />
  <rect class="badge-mark" x="17" y="8" width="6" height="16" rx="3" />
  <circle class="badge-mark" cx="20" cy="31" r="3.4" />
</svg>
<svg class="badge badge-looking" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="badge-bg" cx="20" cy="20" r="18" />
  <path class="eye-white" d="M5 20 Q20 6 35 20 Q20 34 5 20Z" />
  <circle class="eye-pupil" cx="20" cy="20" r="6" />
</svg>`

/** The player in team kit, one drawing per pose; style.css shows the one matching `data-player`. */
const PLAYER = `
<svg class="player-figure" viewBox="0 0 100 140" aria-hidden="true">
  <g class="pose pose-idle">
    <path class="limb" d="M38 46 L28 82 M62 46 L72 82 M42 92 L40 132 M58 92 L60 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <path class="line" d="M44 29 Q50 32 56 29" />
  </g>
  <g class="pose pose-shouting">
    <path class="limb" d="M38 46 L18 18 M62 46 L82 18 M42 92 L34 132 M58 92 L66 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <ellipse class="mouth" cx="50" cy="30" rx="5" ry="6" />
  </g>
  <g class="pose pose-stretch">
    <path class="limb" d="M40 44 L40 2 M60 44 L60 2 M42 92 L42 132 M58 92 L58 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <path class="line" d="M41 22 L47 22 M53 22 L59 22 M46 30 L54 30" />
  </g>
  <g class="pose pose-shoe">
    <path class="limb" d="M40 80 L30 108 M62 84 L70 112 M44 104 L22 116 L22 134 M58 104 L76 116 L80 134" />
    <rect class="kit" x="34" y="66" width="32" height="40" rx="8" transform="rotate(14 50 86)" />
    <rect class="kit-shorts" x="36" y="100" width="30" height="14" rx="3" />
    <circle class="skin" cx="58" cy="58" r="15" />
    <path class="line" d="M53 66 Q58 68 63 66" />
  </g>
  <g class="pose pose-whistle">
    <path class="limb" d="M38 46 L34 76 M62 46 L66 76 M42 92 L40 132 M58 92 L60 132" />
    <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
    <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
    <circle class="skin" cx="50" cy="24" r="15" />
    <circle class="mouth" cx="55" cy="30" r="2.6" />
    <path class="note" d="M74 6 L74 20 M74 6 L84 4 L84 17" />
    <circle class="note-head" cx="71" cy="21" r="3.4" />
    <circle class="note-head" cx="81" cy="18" r="3.4" />
  </g>
</svg>`

const TEMPLATE = `
<div class="stands">
  ${crowdSvg()}
  <div class="hush-bubble" dir="rtl">ששש…</div>
</div>
<div class="pitch">${PITCH_LINES}</div>
<div class="stage">
  <div class="hagy">
    <div class="hagy-badge">${HAGY_BADGE}</div>
    <div class="hagy-head"></div>
    ${HAGY_BODY}
  </div>
  <div class="player">
    <div class="shout-bubble">חאגאי!</div>
    ${PLAYER}
  </div>
</div>
<div class="watch-frame" aria-hidden="true"></div>
<div class="swipe-area">
  <button type="button" class="shout-button" tabindex="-1" aria-label="החזיקו כדי לצעוק">
    <span class="shout-word">חאגאי!</span>
    <span class="shout-hint">החזיקו</span>
  </button>
</div>`

export function createScene(): Scene {
  const el = document.createElement('div')
  el.className = 'scene'
  el.innerHTML = TEMPLATE
  const swipeArea = el.querySelector<HTMLElement>('.swipe-area')!
  const shoutButton = el.querySelector<HTMLElement>('.shout-button')!
  const hagy = createHagyView(el.querySelector<HTMLElement>('.hagy-head')!)

  el.addEventListener('animationend', (e) => {
    if (e.animationName === 'scene-shake' || e.animationName === 'scene-flash') el.classList.remove('is-caught')
  })

  const shown: Record<string, string> = {}
  const set = (key: string, value: string) => {
    if (shown[key] === value) return
    shown[key] = value
    if (key.startsWith('--')) el.style.setProperty(key, value)
    else el.dataset[key] = value
  }

  return {
    el,
    swipeArea,
    shoutButton,
    render(state, events = []) {
      const view = sceneView(state)
      set('facing', view.facing)
      set('looking', String(view.looking))
      set('warning', view.warning.join(' '))
      set('player', view.player)
      set('--shout', view.shout.toFixed(3))
      hagy.render(state, events)
      if (events.some((e) => e.type === 'caught')) {
        // Restart the effect even if the last one is still running.
        el.classList.remove('is-caught')
        void el.offsetWidth
        el.classList.add('is-caught')
      }
    },
  }
}
