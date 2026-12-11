// Boot and wiring only: the scene, HUD and screens, the frame loop, input and sound.
import './style.css'
import { createAudio, slotsForStep } from './audio.ts'
import { CONTENT } from './content.ts'
import { createEndless, endlessConfig } from './game/endless.ts'
import { CAMPAIGN_MATCHES, LEVELS, levelByNumber, nextLevel } from './game/levels.ts'
import type { Level } from './game/levels.ts'
import { createRng, randomSeed } from './game/rng.ts'
import { createGame, step } from './game/sim.ts'
import type { GameEvent, GameState, MatchConfig } from './game/types.ts'
import { bindGestures } from './input/gestures.ts'
import { bindKeyboard } from './input/keyboard.ts'
import { createLoop } from './loop.ts'
import type { LoopStatus } from './loop.ts'
import {
  isEndlessUnlocked,
  latestUnlocked,
  loadOldYellows,
  loadProgress,
  resetProgress,
  saveProgress,
  withEndlessTime,
  withStars,
} from './progress.ts'
import type { Progress } from './progress.ts'
import { cardView, drawCardFile, loadCardPhoto } from './share-card.ts'
import { isTouchDevice, share, shareLabel, shareNote, shareText, siteUrl } from './share.ts'
import type { ShareContent, ShareResult } from './share.ts'
import { defaultStorage } from './storage.ts'
import { photoUrl } from './ui/hagy-view.ts'
import { createHud } from './ui/hud.ts'
import { createScene, pickNicknames } from './ui/scene.ts'
import {
  RESULT_DELAY,
  campaignView,
  createScreens,
  endlessIntroView,
  endlessResultView,
  introView,
  menuView,
  pickQuote,
  resultView,
} from './ui/screens.ts'
import { createTutorial, finishedTutorial, wantsTutorial } from './ui/tutorial.ts'

const app = document.querySelector<HTMLDivElement>('#app')!
const rng = createRng(randomSeed())
/** Quotes and nicknames have their own generator, so picking one doesn't change the match. */
const quoteRng = createRng(randomSeed())
const audio = createAudio()
audio.start()
const storage = defaultStorage()
/** Kept for the visit too, so a missing storage still keeps stars and the tutorial flag until reload. */
let progress: Progress = loadProgress(storage)
/** The old game's yellows, for the menu's callback line. Read once; the old key is never written. */
const oldYellows = loadOldYellows(storage)

/** The match being played or about to be; the campaign screen picks it. */
let level: Level = latestUnlocked(progress, LEVELS)!
/** An endless "extra time" run instead of `level`. */
let endless = false
let state: GameState = createGame(level.config, rng)
let resultTimer: ReturnType<typeof setTimeout> | undefined

/** Phones share the card image; with a mouse or trackpad the share button copies the text line. */
const touch = isTouchDevice()
const url = siteUrl(location.origin, import.meta.env.BASE_URL)
/** Hagy's photo for the card, loaded the first time a card is drawn. */
let cardPhoto: Promise<HTMLImageElement | null> | undefined
/** What the share button sends for the result on screen. */
let shareContent: ShareContent | null = null
/** One share at a time: a second navigator.share() while the sheet is open would reject. */
let sharing = false

const scene = createScene()
const hud = createHud({ onPause: () => loop.pause(), onMute: toggleMute })
const tutorial = createTutorial()
const screens = createScreens({
  onPlay: showCampaign,
  onPickMatch: (number) => {
    const picked = levelByNumber(number)
    if (!picked) return
    level = picked
    showIntro()
  },
  onEndless: showEndlessIntro,
  onBack: showMenu,
  onKickOff: kickOff,
  onResume: () => loop.resume(),
  onQuit: () => {
    loop.stop()
    showMenu()
  },
  onRetry: kickOff,
  onNext: () => {
    const next = nextLevel(level)
    if (next) {
      level = next
      showIntro()
    } else if (isEndlessUnlocked(progress, CAMPAIGN_MATCHES)) {
      showEndlessIntro()
    }
  },
  onMenu: showMenu,
  onShare: shareResult,
  onMute: toggleMute,
  onReset: () => {
    progress = resetProgress(storage)
    level = LEVELS[0]
    endless = false
    showMenu()
  },
})
screens.setShareLabel(shareLabel(touch))
app.append(scene.el, hud.el, tutorial.el, screens.el)

const loop = createLoop(
  (dt, input) => {
    const before = state
    const result = step(state, rules(), input, dt, rng)
    state = result.state
    for (const slot of slotsForStep(before, state, result.events)) audio.play(slot)
    if (finishedTutorial(before, state)) {
      progress = { ...progress, tutorialSeen: true }
      saveProgress(storage, progress)
    }
    render(result.events)
    if (state.result !== null) {
      loop.stop()
      resultTimer = setTimeout(showResult, RESULT_DELAY)
    }
  },
  { onStatus },
)

bindGestures({
  surface: scene.swipeArea,
  button: scene.shoutButton,
  opponentAt: scene.opponentAt,
  teammateAt: scene.teammateAt,
  send: loop.input,
})
bindKeyboard(loop.input)

function onStatus(status: LoopStatus): void {
  switch (status.kind) {
    case 'paused':
      screens.showPause()
      break
    case 'countdown':
      screens.showCountdown(status.count)
      break
    case 'running':
      screens.hide()
      break
    case 'stopped':
      // Whoever stopped the loop shows the next screen.
      break
  }
}

/** The rules now: the match's, or extra time's at the run's current speed. */
function rules(): MatchConfig {
  return endless ? endlessConfig(state.elapsed) : level.config
}

function render(events?: readonly GameEvent[]): void {
  scene.render(state, events)
  hud.render(state, rules(), events)
  tutorial.render(state)
}

/**
 * The current match (or extra time) at kick-off, still, behind a screen. Match 1 runs the
 * tutorial until it is seen.
 */
function resetPitch(): void {
  clearTimeout(resultTimer)
  state = endless
    ? createEndless(rng)
    : createGame(level.config, rng, { tutorial: wantsTutorial(level.number, progress.tutorialSeen) })
  scene.setSunglasses(rules().referee.sunglasses !== undefined)
  render()
}

function toggleMute(): void {
  audio.setMuted(!audio.isMuted())
  syncMute()
}

/** The menu and HUD mute buttons show the same setting. */
function syncMute(): void {
  hud.setMuted(audio.isMuted())
  screens.setMuted(audio.isMuted())
}

function showMenu(): void {
  endless = false
  resetPitch()
  syncMute()
  screens.showMenu(menuView(progress, oldYellows))
}

function showCampaign(): void {
  screens.showCampaign(campaignView(progress, LEVELS, CONTENT.venues))
}

/** New names for the match's opponents; kept for retries of the same match. */
function nameOpponents(): void {
  scene.setNicknames(pickNicknames(CONTENT.nicknames, rules().opponents ?? 0, quoteRng))
}

function showIntro(): void {
  endless = false
  nameOpponents()
  resetPitch()
  screens.showIntro(introView(level, CONTENT, pickQuote(CONTENT.quotes, quoteRng)))
}

function showEndlessIntro(): void {
  endless = true
  nameOpponents()
  resetPitch()
  screens.showIntro(endlessIntroView(progress.bestEndless, pickQuote(CONTENT.quotes, quoteRng)))
}

function kickOff(): void {
  resetPitch()
  syncMute()
  audio.loadVoices(CONTENT.voices)
  screens.hide()
  loop.start()
}

function showResult(): void {
  if (state.result === null) return
  if (endless) {
    const best = progress.bestEndless
    const updated = withEndlessTime(progress, state.elapsed)
    if (updated !== progress) {
      progress = updated
      saveProgress(storage, progress)
    }
    screens.showResult(endlessResultView(state.elapsed, state.score, best, pickQuote(CONTENT.quotes, quoteRng)))
    prepareShare({
      kind: 'endless',
      time: state.elapsed,
      score: state.score,
      record: best === null || state.elapsed > best,
    })
    return
  }
  // After the cup final, surviving opens extra time: that is its next.
  const nextIsEndless = nextLevel(level) === undefined && level.number >= CAMPAIGN_MATCHES
  const view = resultView(
    level,
    state.result,
    state.score,
    nextLevel(level) !== undefined || nextIsEndless,
    pickQuote(CONTENT.quotes, quoteRng),
    nextIsEndless,
  )
  const updated = withStars(progress, level.number, view.stars)
  if (updated !== progress) {
    progress = updated
    saveProgress(storage, progress)
  }
  screens.showResult(view)
  prepareShare({
    kind: 'match',
    number: level.number,
    title: level.title,
    result: state.result,
    score: state.score,
    stars: view.stars,
  })
}

/**
 * The text line now, and on a touch device the card image, drawn in the background so it is
 * ready by the time the share button is tapped (until then the tap copies the text line).
 */
function prepareShare(result: ShareResult): void {
  const content: ShareContent = { text: shareText(result, url), file: null }
  shareContent = content
  if (!touch) return
  cardPhoto ??= loadCardPhoto(photoUrl(CONTENT.hagyPhoto, import.meta.env.BASE_URL))
  // A card finished after the next result only fills its own, stale, content.
  void cardPhoto
    .then((photo) => drawCardFile(cardView(result, url), photo))
    .then((file) => {
      content.file = file
    })
}

async function shareResult(): Promise<void> {
  if (sharing || shareContent === null) return
  sharing = true
  try {
    screens.showShareNote(shareNote(await share(shareContent, touch)))
  } finally {
    sharing = false
  }
}

showMenu()
