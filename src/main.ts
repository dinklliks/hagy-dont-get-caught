// Boot and wiring only: the scene, HUD and screens, the frame loop, input and sound.
import './style.css'
import { createAudio, slotsForStep } from './audio.ts'
import { CONTENT } from './content.ts'
import { LEVELS, nextLevel } from './game/levels.ts'
import type { Level } from './game/levels.ts'
import { createRng, randomSeed } from './game/rng.ts'
import { createGame, step } from './game/sim.ts'
import type { GameEvent, GameState } from './game/types.ts'
import { bindGestures } from './input/gestures.ts'
import { bindKeyboard } from './input/keyboard.ts'
import { createLoop } from './loop.ts'
import type { LoopStatus } from './loop.ts'
import { latestUnlocked, loadOldYellows, loadProgress, resetProgress, saveProgress, withStars } from './progress.ts'
import type { Progress } from './progress.ts'
import { defaultStorage } from './storage.ts'
import { createHud } from './ui/hud.ts'
import { createScene } from './ui/scene.ts'
import { RESULT_DELAY, createScreens, introView, menuView, pickQuote, resultView } from './ui/screens.ts'
import { createTutorial, finishedTutorial, wantsTutorial } from './ui/tutorial.ts'

const app = document.querySelector<HTMLDivElement>('#app')!
const rng = createRng(randomSeed())
/** Quotes have their own generator, so picking one doesn't change the match. */
const quoteRng = createRng(randomSeed())
const audio = createAudio()
audio.start()
const storage = defaultStorage()
/** Kept for the visit too, so a missing storage still keeps stars and the tutorial flag until reload. */
let progress: Progress = loadProgress(storage)
/** The old game's yellows, for the menu's callback line. Read once; the old key is never written. */
const oldYellows = loadOldYellows(storage)

// Until the campaign screen (task 14), the menu plays the latest open match that is built.
let level: Level = latestUnlocked(progress, LEVELS)!
let state: GameState = createGame(level.config, rng)
let resultTimer: ReturnType<typeof setTimeout> | undefined

const scene = createScene()
const hud = createHud({ onPause: () => loop.pause(), onMute: toggleMute })
const tutorial = createTutorial()
const screens = createScreens({
  onPlay: showIntro,
  onKickOff: kickOff,
  onResume: () => loop.resume(),
  onQuit: () => {
    loop.stop()
    showMenu()
  },
  onRetry: kickOff,
  onNext: () => {
    const next = nextLevel(level)
    if (next) level = next
    showIntro()
  },
  onMenu: showMenu,
  onMute: toggleMute,
  onReset: () => {
    progress = resetProgress(storage)
    level = LEVELS[0]
    showMenu()
  },
})
app.append(scene.el, hud.el, tutorial.el, screens.el)

const loop = createLoop(
  (dt, input) => {
    const before = state
    const result = step(state, level.config, input, dt, rng)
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

bindGestures({ surface: scene.swipeArea, button: scene.shoutButton, send: loop.input })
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

function render(events?: readonly GameEvent[]): void {
  scene.render(state, events)
  hud.render(state, level.config, events)
  tutorial.render(state)
}

/** The current match at kick-off, still, behind a screen. Match 1 runs the tutorial until it is seen. */
function resetPitch(): void {
  clearTimeout(resultTimer)
  state = createGame(level.config, rng, { tutorial: wantsTutorial(level.number, progress.tutorialSeen) })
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
  resetPitch()
  syncMute()
  screens.showMenu(menuView(progress, oldYellows))
}

function showIntro(): void {
  resetPitch()
  screens.showIntro(introView(level, CONTENT, pickQuote(CONTENT.quotes, quoteRng)))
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
  const view = resultView(
    level,
    state.result,
    state.score,
    nextLevel(level) !== undefined,
    pickQuote(CONTENT.quotes, quoteRng),
  )
  const updated = withStars(progress, level.number, view.stars)
  if (updated !== progress) {
    progress = updated
    saveProgress(storage, progress)
  }
  screens.showResult(view)
}

showMenu()
