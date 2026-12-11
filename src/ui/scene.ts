// The pitch scene: stands and crowd, the pitch, Hagy as a bobblehead (his face is
// ui/hagy-view.ts) with his sunglasses (match 5 on), his mom in the stands (match 4 on), the
// linesman on the sideline (match 6 on), the player, and the swipe area holding the opponents
// (match 2 on), the teammates (match 5 on), the shout button, and the VAR screen (match 8). DOM,
// CSS and SVG only.
// `sceneView` is pure (state in, what to show out) so tests run in plain Node. `createScene`
// draws the scene once and `render` only sets data attributes, which style.css turns into
// Hagy's facing, his warning signs, his sunglasses, mom, the linesman, the player's pose, the
// fouled opponents, the blamed teammates, the blame window and VAR's sign and replay.

import { shoutMultiplier } from '../game/player.ts'
import { isLooking } from '../game/sim.ts'
import type { Rng } from '../game/rng.ts'
import {
  BLAME_WINDOW,
  FOUL_EVIDENCE,
  MAX_OPPONENTS,
  MAX_TEAMMATES,
  SHOUT_MULTIPLIER_MAX,
  SHOUT_MULTIPLIER_START,
} from '../game/tuning.ts'
import type {
  Card,
  GameEvent,
  GameState,
  InnocentPose,
  LinesmanPhase,
  MomPhase,
  RefereePhase,
  VarOffence,
  VarPhase,
} from '../game/types.ts'
import { createHagyView } from './hagy-view.ts'

/**
 * Which way Hagy faces: back to the pitch, mid-turn, watching it, snapping back the other way at
 * the end of a fake turn (his back to the pitch again), or spinning round fast because his mom
 * called him (match 4).
 */
export type Facing = 'away' | 'turning' | 'pitch' | 'snapBack' | 'spinning'

/**
 * The part of a fake turn drawn as a half-turn, the same as the start of a real turn so the
 * two can't be told apart; the rest is the snap back.
 */
export const FAKE_HALF_TURN = 0.5

/**
 * Hagy's warning signs. Each has a drawn form that doesn't move (a badge, the hushed crowd's
 * bubble, his hand on his pocket), so they read with reduced motion and with the sound off.
 */
export type WarningSign = 'twitch' | 'hush' | 'pocket'

/** The signs shown during the warning phase. Match 1 shows them all, so they are obvious. */
export const WARNING_SIGNS: readonly WarningSign[] = ['twitch', 'hush', 'pocket']

/** The player's drawing: idle, shouting, or one of the innocent poses. */
export type PlayerLook = 'idle' | 'shouting' | InnocentPose

/** One opponent as drawn: standing, or down on the grass with the evidence time left. */
export interface OpponentLook {
  down: boolean
  /** Evidence time left, from 1 (just fouled) to 0 (standing). */
  evidence: number
}

/**
 * Mom as drawn: `none` before match 4, else her phase. Each phase has a still form: on her phone
 * (away), phone down with glasses on and a "!" badge (warning), glaring with an eye badge
 * (watching), pointing at the pitch with a speech bubble (snitching).
 */
export type MomLook = 'none' | MomPhase

/**
 * The linesman as drawn: `none` before match 6, else his phase. Each phase has a still form:
 * looking down the line with his flag down (away), head turned to the pitch with a "!" badge
 * (warning), the eye badge and the red frame round the screen (watching, since he cards you
 * like Hagy does), his flag raised high with his mouth open (flagging).
 */
export type LinesmanLook = 'none' | LinesmanPhase

/**
 * Hagy's sunglasses as drawn: `none` before match 5, else worn (`on`), glinting (the warning
 * sign for a look behind: a sparkle on the lenses and a sparkle badge, both still), or `mirror`
 * while he looks behind him in them (the eye badge and red frame of any look, his back still turned).
 */
export type SunglassesLook = 'none' | 'on' | 'glint' | 'mirror'

/**
 * VAR as drawn: `none` before match 8, else its phase. The screen shows only for the sign (the
 * "VAR" title, "checking, get going again!" and a shrinking bar: the time to cancel it) and the
 * replay (a play mark and what it found), all still forms.
 */
export type VarLook = 'none' | VarPhase

/** A teammate as drawn: the last card he took for you, if any. */
export interface TeammateLook {
  card: Card | 'none'
}

/** What the scene shows for one game state. */
export interface SceneView {
  facing: Facing
  /** Hagy's gaze is on the pitch (the catch rule's "looking"). The linesman's look is `linesman`. */
  looking: boolean
  warning: readonly WarningSign[]
  player: PlayerLook
  /** Shout strength from 0 (just started, or not shouting) to 1 (multiplier at its cap). */
  shout: number
  /** One per opponent on the pitch, left to right; empty before match 2. */
  opponents: OpponentLook[]
  mom: MomLook
  linesman: LinesmanLook
  sunglasses: SunglassesLook
  /** One per teammate on the pitch, left to right; empty before match 5. */
  teammates: TeammateLook[]
  /** The blame window is open: tap a teammate to give him the card. */
  blameOpen: boolean
  /** Blame window time left, from 1 (just caught) to 0 (closed). */
  blame: number
  var: VarLook
  /** What VAR's sign and replay are about; `none` while it is off. */
  varFound: VarOffence | 'none'
  /** Time left in VAR's sign or replay, from 1 (just started) to 0; 0 while it is off. */
  varLeft: number
}

/** What the scene needs from the match config: whether Hagy wears sunglasses (match 5 on). */
export interface SceneOptions {
  sunglasses?: boolean
}

/**
 * `progress` is how far through the phase he is, 0 to 1; only the fake turn uses it. The glint
 * and the look behind in his sunglasses happen with his back still turned.
 */
export function facingFor(phase: RefereePhase, progress = 0): Facing {
  switch (phase) {
    case 'notLooking':
    case 'warning':
    case 'glint':
    case 'mirror':
      return 'away'
    case 'turning':
    case 'turningBack':
      return 'turning'
    case 'watching':
      return 'pitch'
    case 'fakeTurn':
      return progress < FAKE_HALF_TURN ? 'turning' : 'snapBack'
    case 'spinning':
      return 'spinning'
  }
}

function sunglassesFor(phase: RefereePhase, worn: boolean): SunglassesLook {
  if (phase === 'glint' || phase === 'mirror') return phase
  return worn ? 'on' : 'none'
}

export function sceneView(state: GameState, options: SceneOptions = {}): SceneView {
  const { phase, elapsed, duration } = state.referee
  const { player } = state
  const range = SHOUT_MULTIPLIER_MAX - SHOUT_MULTIPLIER_START
  const shout =
    player.kind === 'shouting' && range > 0
      ? Math.min(1, Math.max(0, (shoutMultiplier(player.held) - SHOUT_MULTIPLIER_START) / range))
      : 0
  return {
    facing: facingFor(phase, duration > 0 ? elapsed / duration : 1),
    looking: isLooking(phase),
    warning: phase === 'warning' ? WARNING_SIGNS : [],
    player: player.kind === 'innocent' ? player.pose : player.kind,
    shout,
    opponents: state.opponents.map((o) => ({
      down: o.down > 0,
      evidence: Math.min(1, Math.max(0, o.down / FOUL_EVIDENCE)),
    })),
    mom: state.mom?.phase ?? 'none',
    linesman: state.linesman?.phase ?? 'none',
    sunglasses: sunglassesFor(phase, options.sunglasses ?? false),
    teammates: state.teammates.map((t) => ({ card: t.card ?? 'none' })),
    blameOpen: state.blame?.pending != null,
    blame:
      state.blame?.pending != null && BLAME_WINDOW > 0
        ? Math.min(1, Math.max(0, state.blame.window / BLAME_WINDOW))
        : 0,
    ...varView(state),
  }
}

/** VAR's part of the scene. */
function varView(state: GameState): Pick<SceneView, 'var' | 'varFound' | 'varLeft'> {
  const review = state.var
  if (review === null) return { var: 'none', varFound: 'none', varLeft: 0 }
  const { phase, elapsed, duration } = review
  return {
    var: phase,
    varFound: review.found?.offence ?? 'none',
    varLeft: phase !== 'off' && duration > 0 ? Math.min(1, Math.max(0, 1 - elapsed / duration)) : 0,
  }
}

/**
 * Nicknames for a match's `count` opponents, picked at random from the content file: all
 * different while there are enough, repeating only when the list is shorter. `''` for each if
 * the list is empty.
 */
export function pickNicknames(names: readonly string[], count: number, rng: Rng): string[] {
  const usable = names.map((n) => n.trim()).filter((n) => n !== '')
  const picked: string[] = []
  let pool: string[] = []
  for (let i = 0; i < count; i++) {
    if (usable.length === 0) {
      picked.push('')
      continue
    }
    if (pool.length === 0) pool = [...usable]
    picked.push(pool.splice(rng.int(0, pool.length - 1), 1)[0])
  }
  return picked
}

// ---------- DOM ----------

export interface Scene {
  /** The whole scene, to mount once. */
  el: HTMLElement
  /** The surface for `bindGestures` (styled `.swipe-area`, inset from the screen edges). */
  swipeArea: HTMLElement
  /** The shout button, inside `swipeArea`. */
  shoutButton: HTMLElement
  /** For `bindGestures`: the index of the opponent a pressed node belongs to, or `null`. */
  opponentAt(node: unknown): number | null
  /** For `bindGestures`: the index of the teammate a pressed node belongs to, or `null`. */
  teammateAt(node: unknown): number | null
  /** Name the opponents, left to right (from `pickNicknames`). */
  setNicknames(names: readonly string[]): void
  /** Whether Hagy wears his sunglasses this match (the match config has them). */
  setSunglasses(worn: boolean): void
  /**
   * Show a state. `events` from the same step drive one-off effects (the shake on a catch).
   * Shows as many opponents and teammates as the state has, up to `MAX_OPPONENTS` and `MAX_TEAMMATES`.
   */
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

/**
 * Hagy's sunglasses (match 5), laid over his head in its 0–100 box, eyes at about 35%/65% across
 * and 53% down like the drawn face. Front: dark lenses. Back: the arms over his ears and the
 * lens edges peeking out. The glint is a sparkle on the edge of the right lens.
 */
const SHADES = `
<svg class="face shades" viewBox="0 0 100 100" aria-hidden="true">
  <g class="shades-front">
    <path class="shades-arm" d="M4 50 L22 50 M78 50 L96 50" />
    <path class="shades-arm" d="M44 51 Q50 47 56 51" />
    <rect class="shades-lens" x="21" y="44" width="25" height="17" rx="7" />
    <rect class="shades-lens" x="54" y="44" width="25" height="17" rx="7" />
    <path class="shades-shine" d="M26 48 L32 48 M59 48 L65 48" />
  </g>
  <g class="shades-back">
    <path class="shades-arm" d="M2 52 L14 50 M98 52 L86 50" />
    <rect class="shades-lens shades-edge" x="-3" y="44" width="7" height="15" rx="3" />
    <rect class="shades-lens shades-edge" x="96" y="44" width="7" height="15" rx="3" />
  </g>
  <path class="shades-glint" d="M100 34 L103.5 47.5 L117 51 L103.5 54.5 L100 68 L96.5 54.5 L83 51 L96.5 47.5Z" />
</svg>`

/** Beside the other badges over his head: a sparkle for the glint on his sunglasses. */
const GLINT_BADGE = `
<svg class="badge badge-glint" viewBox="0 0 40 40" aria-hidden="true">
  <circle class="badge-bg" cx="20" cy="20" r="18" />
  <path class="badge-mark" d="M20 5 L23 17 L35 20 L23 23 L20 35 L17 23 L5 20 L17 17Z" />
</svg>`

/**
 * Hagy's mom in a pink top, hair in a bun. Layers switched by `data-mom`: phone and lowered eyes
 * (away), glasses and folded arms (warning, watching), a pointing arm and open mouth (snitching).
 */
const MOM = `
<svg class="mom-figure" viewBox="0 0 80 100" aria-hidden="true">
  <circle class="mom-hair" cx="40" cy="12" r="8" />
  <circle class="mom-hair" cx="40" cy="33" r="18" />
  <path class="mom-top" d="M16 100 Q18 60 40 56 Q62 60 64 100Z" />
  <circle class="skin" cx="40" cy="37" r="14" />
  <path class="line thin mom-eyes-down" d="M33 38 L37 38 M43 38 L47 38" />
  <g class="mom-eyes-up"><circle class="eye" cx="34" cy="36" r="2.2" /><circle class="eye" cx="46" cy="36" r="2.2" /></g>
  <g class="mom-glasses">
    <circle cx="34" cy="36" r="5" />
    <circle cx="46" cy="36" r="5" />
    <path d="M39 36 L41 36" />
  </g>
  <path class="line thin mom-mouth-shut" d="M36 44 Q40 46 44 44" />
  <ellipse class="mom-mouth-open" cx="40" cy="45" rx="3.4" ry="4" />
  <g class="mom-phone">
    <path class="mom-arm" d="M24 68 L34 78 M56 68 L46 78" />
    <rect class="mom-phone-body" x="33" y="64" width="14" height="20" rx="2.5" />
    <rect class="mom-phone-screen" x="35" y="66" width="10" height="15" rx="1" />
  </g>
  <path class="mom-arm mom-arms-folded" d="M22 70 Q40 84 58 70" />
  <g class="mom-point">
    <path class="mom-arm" d="M24 68 Q32 80 44 78 M56 64 L76 46" />
    <circle class="skin" cx="77" cy="45" r="4" />
  </g>
</svg>`

/** Mom's badges ("!" for her warning, an eye while she watches) and her shout to Hagy. */
const MOM_EXTRAS = `
<div class="mom-badge">${HAGY_BADGE}</div>
<div class="mom-bubble" dir="rtl">חאגאי, תסתכל!</div>`

/**
 * The linesman in referee black with a red and yellow flag. Layers switched by `data-linesman`:
 * eyes down the line and the flag down at his side (away), eyes on the pitch (warning,
 * watching), the flag raised high and an open mouth (flagging).
 */
const LINESMAN = `
<svg class="linesman-figure" viewBox="0 0 80 100" aria-hidden="true">
  <rect class="linesman-kit" x="30" y="74" width="8" height="21" />
  <rect class="linesman-kit" x="42" y="74" width="8" height="21" />
  <rect class="linesman-boot" x="27" y="93" width="12" height="7" rx="3" />
  <rect class="linesman-boot" x="41" y="93" width="12" height="7" rx="3" />
  <path class="linesman-arm" d="M25 50 L18 72" />
  <circle class="skin" cx="18" cy="73" r="4" />
  <path class="linesman-kit" d="M23 48 Q40 40 57 48 L57 77 L23 77Z" />
  <circle class="skin" cx="40" cy="30" r="13" />
  <path class="hair" d="M27 28 Q28 15 40 15 Q52 15 53 28 Q47 21 40 21 Q33 21 27 28Z" />
  <g class="linesman-eyes-line"><circle class="eye" cx="45" cy="29" r="2" /><circle class="eye" cx="52" cy="29" r="2" /></g>
  <g class="linesman-eyes-pitch"><circle class="eye" cx="35" cy="31" r="2.2" /><circle class="eye" cx="45" cy="31" r="2.2" /></g>
  <path class="line thin linesman-mouth-shut" d="M36 38 L44 38" />
  <ellipse class="linesman-mouth-open" cx="40" cy="38.5" rx="3" ry="3.6" />
  <g class="linesman-flag-down">
    <path class="linesman-arm" d="M55 50 L62 70" />
    <path class="linesman-stick" d="M62 62 L64 97" />
    <rect class="flag-yellow" x="63" y="63" width="10" height="10" />
    <rect class="flag-red" x="63" y="63" width="5" height="5" />
    <rect class="flag-red" x="68" y="68" width="5" height="5" />
    <circle class="skin" cx="62" cy="70" r="4" />
  </g>
  <g class="linesman-flag-up">
    <path class="linesman-arm" d="M55 50 L60 24" />
    <g class="linesman-wave">
      <path class="linesman-stick" d="M60 32 L60 -2" />
      <rect class="flag-yellow" x="60" y="-2" width="20" height="16" />
      <rect class="flag-red" x="60" y="-2" width="10" height="8" />
      <rect class="flag-red" x="70" y="6" width="10" height="8" />
    </g>
    <circle class="skin" cx="60" cy="24" r="4" />
  </g>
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

/**
 * An opponent in the other team's kit. Down, the drawing lies on the grass (style.css turns it)
 * with crossed eyes, a static form that reads without motion.
 */
const OPPONENT = `
<svg class="opponent-figure" viewBox="0 0 100 140" aria-hidden="true">
  <path class="limb" d="M38 46 L28 80 M62 46 L72 80 M42 92 L40 132 M58 92 L60 132" />
  <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
  <rect class="kit-stripe" x="46" y="40" width="8" height="44" />
  <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
  <circle class="skin" cx="50" cy="24" r="15" />
  <g class="opp-eyes-up"><circle class="eye" cx="44" cy="22" r="2.2" /><circle class="eye" cx="56" cy="22" r="2.2" /></g>
  <path class="line thin opp-eyes-down" d="M41 19 L47 25 M47 19 L41 25 M53 19 L59 25 M59 19 L53 25" />
  <path class="line thin" d="M45 30 L55 30" />
</svg>`

/** A teammate in your team's kit, with a shirt number. Blamed, he holds up the card he took. */
const TEAMMATE = `
<svg class="teammate-figure" viewBox="0 0 100 140" aria-hidden="true">
  <path class="limb" d="M38 46 L28 80 M62 46 L72 80 M42 92 L40 132 M58 92 L60 132" />
  <rect class="kit" x="34" y="40" width="32" height="44" rx="8" />
  <text class="kit-number" x="50" y="70">7</text>
  <rect class="kit-shorts" x="35" y="80" width="30" height="16" rx="3" />
  <circle class="skin" cx="50" cy="24" r="15" />
  <g class="eye-dots"><circle class="eye" cx="44" cy="22" r="2.2" /><circle class="eye" cx="56" cy="22" r="2.2" /></g>
  <path class="line thin mate-smile" d="M44 29 Q50 33 56 29" />
  <path class="line thin mate-frown" d="M44 32 Q50 27 56 32" />
</svg>`

/** Keys that blame each teammate on a laptop, left to right (see input/keyboard.ts). */
const TEAMMATE_KEYS = ['Q', 'W']

/**
 * The teammates' tap targets, inside the swipe area like the opponents, and the blame prompt
 * over them (it takes no touches). Hidden until a match has them.
 */
const TEAMMATES =
  Array.from(
    { length: MAX_TEAMMATES },
    (_, i) => `
  <button type="button" class="teammate" data-teammate="${i}" data-card="none" tabindex="-1" aria-label="להאשים את חבר הקבוצה ${i + 1}" hidden>
    ${TEAMMATE}
    <span class="teammate-card" aria-hidden="true"></span>
    <span class="teammate-key" dir="ltr" aria-hidden="true">${TEAMMATE_KEYS[i] ?? ''}</span>
  </button>`,
  ).join('') +
  `
  <div class="blame-prompt" dir="rtl" aria-hidden="true">
    <span class="blame-text">תאשימו חבר!</span>
    <span class="blame-bar"></span>
  </div>`

/** The opponents' tap targets, inside the swipe area so `bindGestures` hears them. Hidden until a match has them. */
const OPPONENTS = Array.from(
  { length: MAX_OPPONENTS },
  (_, i) => `
  <button type="button" class="opponent" data-opponent="${i}" data-down="false" tabindex="-1" hidden>
    <span class="opponent-name" dir="rtl"></span>
    ${OPPONENT}
    <span class="opponent-evidence" aria-hidden="true"></span>
    <span class="opponent-key" dir="ltr" aria-hidden="true">${i + 1}</span>
  </button>`,
).join('')

/**
 * VAR's screen (match 8), shown by `data-var`: during the sign the title, "checking… get going
 * again!" and a bar shrinking with the time left to cancel it; during the replay a play mark and
 * what it found (`data-var-found`). Not a tap target.
 */
const VAR_SCREEN = `
  <div class="var-screen" dir="rtl" aria-hidden="true">
    <span class="var-title" dir="ltr">VAR</span>
    <span class="var-line var-check">בודקים… חזרו לבלגן!</span>
    <span class="var-line var-replay">
      <svg class="var-play" viewBox="0 0 10 10"><path d="M2 1 L9 5 L2 9Z" /></svg>
      <span class="var-found var-found-foul">עבירה!</span>
      <span class="var-found var-found-longShout">צעקה ארוכה!</span>
    </span>
    <span class="var-bar"></span>
  </div>`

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
  <div class="mom" hidden>
    ${MOM}
    ${MOM_EXTRAS}
  </div>
  <div class="linesman" hidden>
    ${LINESMAN}
    <div class="linesman-badge">${HAGY_BADGE}</div>
  </div>
  <div class="player">
    <div class="shout-bubble">חאגאי!</div>
    ${PLAYER}
  </div>
  ${VAR_SCREEN}
</div>
<div class="watch-frame" aria-hidden="true"></div>
<div class="swipe-area">
  <div class="opponents">${OPPONENTS}</div>
  <div class="teammates">${TEAMMATES}</div>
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
  const head = el.querySelector<HTMLElement>('.hagy-head')!
  const hagy = createHagyView(head)
  // Over his face, under the steam.
  head.querySelector('.fx-steam')!.insertAdjacentHTML('beforebegin', SHADES)
  el.querySelector('.hagy-badge')!.insertAdjacentHTML('beforeend', GLINT_BADGE)
  const mom = el.querySelector<HTMLElement>('.mom')!
  const linesman = el.querySelector<HTMLElement>('.linesman')!
  let sunglasses = false
  const opponents = [...el.querySelectorAll<HTMLElement>('.opponent')].map((node) => ({
    node,
    name: node.querySelector<HTMLElement>('.opponent-name')!,
    shown: { hidden: true, down: 'false', evidence: '' },
  }))
  const teammates = [...el.querySelectorAll<HTMLElement>('.teammate')].map((node) => ({
    node,
    shown: { hidden: true, card: 'none' },
  }))

  /** The `attribute` index of the shown `selector` element a pressed node is in, or `null`. */
  const indexAt = (node: unknown, selector: string, attribute: string): number | null => {
    if (!(node instanceof Element)) return null
    const hit = node.closest<HTMLElement>(selector)
    if (hit === null || hit.hidden || !el.contains(hit)) return null
    return Number(hit.dataset[attribute])
  }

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
    opponentAt: (node) => indexAt(node, '.opponent', 'opponent'),
    teammateAt: (node) => indexAt(node, '.teammate', 'teammate'),
    setNicknames(names) {
      opponents.forEach((o, i) => {
        const name = names[i] ?? ''
        o.name.textContent = name
        o.node.setAttribute('aria-label', name ? `עבירה על ${name}` : 'עבירה')
      })
    },
    setSunglasses(worn) {
      sunglasses = worn
    },
    render(state, events = []) {
      const view = sceneView(state, { sunglasses })
      set('facing', view.facing)
      set('looking', String(view.looking))
      set('warning', view.warning.join(' '))
      set('sunglasses', view.sunglasses)
      set('blame', view.blameOpen ? 'open' : 'closed')
      set('--blame', view.blame.toFixed(3))
      set('var', view.var)
      set('varFound', view.varFound)
      set('--var', view.varLeft.toFixed(3))
      set('mom', view.mom)
      if (mom.hidden !== (view.mom === 'none')) mom.hidden = view.mom === 'none'
      set('linesman', view.linesman)
      if (linesman.hidden !== (view.linesman === 'none')) linesman.hidden = view.linesman === 'none'
      set('player', view.player)
      set('--shout', view.shout.toFixed(3))
      opponents.forEach((o, i) => {
        const look = view.opponents[i]
        const hidden = look === undefined
        if (o.shown.hidden !== hidden) o.node.hidden = o.shown.hidden = hidden
        if (look === undefined) return
        const down = String(look.down)
        if (o.shown.down !== down) o.node.dataset.down = o.shown.down = down
        const evidence = look.evidence.toFixed(3)
        if (o.shown.evidence !== evidence) {
          o.shown.evidence = evidence
          o.node.style.setProperty('--evidence', evidence)
        }
      })
      teammates.forEach((t, i) => {
        const look = view.teammates[i]
        const hidden = look === undefined
        if (t.shown.hidden !== hidden) t.node.hidden = t.shown.hidden = hidden
        if (look === undefined) return
        if (t.shown.card !== look.card) t.node.dataset.card = t.shown.card = look.card
      })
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
