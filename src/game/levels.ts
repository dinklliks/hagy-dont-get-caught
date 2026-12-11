// The campaign's matches: each one's rules (clock, Hagy's timing) and star targets.
// Balancing is edits here and in tuning.ts.
// Names of places come from content.ts (`venues`), not from here.

import type { StarTargets } from './scoring.ts'
import {
  BASE_REFEREE,
  MATCH_LENGTH,
  VAR_LONG_SHOUT,
  VAR_QUIET,
  VAR_REPLAY,
  VAR_SIGN,
  VAR_WINDOW,
} from './tuning.ts'
import type { MatchConfig } from './types.ts'

/** Matches in the full campaign (the master plan's 8), whether built yet or not. */
export const CAMPAIGN_MATCHES = 8

export interface Level {
  /** Match number, from 1. */
  number: number
  /** The match's name, shown on the intro and result screens. */
  title: string
  /** What this match brings, one line for the intro. */
  newThing: string
  config: MatchConfig
  stars: StarTargets
}

/**
 * Match 1, friendly in the park: shout and look innocent; Hagy is slow and every warning sign
 * shows. A steady player banks about 1,400 in 60 s (about six turn cycles of a 6–7 s shout);
 * the targets are first guesses for the tuning pass.
 */
const MATCH_1: Level = {
  number: 1,
  title: 'משחק ידידות',
  newThing: 'החזיקו כדי לצעוק "חאגאי", והחליקו כדי להיראות תמימים כשהוא מסתובב.',
  config: { length: MATCH_LENGTH, referee: BASE_REFEREE },
  stars: { two: 800, three: 1400 },
}

/**
 * Match 2, neighbourhood league: fouls. Three opponents to tap for instant points; each stays
 * down 3 s as evidence, so fouls belong early in his back-turned spell. Hagy is a little quicker
 * than in match 1. Targets assume a few fouls per cycle on top of match 1's shouting; first
 * guesses for the tuning pass.
 */
const MATCH_2: Level = {
  number: 2,
  title: 'ליגת השכונה',
  newThing: 'הקישו על יריב כדי לעשות לו עבירה ולקבל נקודות מיד. אבל הוא נשאר על הדשא 3 שניות, ואם חאגאי רואה אותו, זה כרטיס.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3500, max: 6500 },
      warning: 1300,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
    },
    opponents: 3,
  },
  stars: { two: 1100, three: 2000 },
}

/**
 * Match 3, away game: fake turns. After about a third of the warnings Hagy only half-turns and
 * snaps back to not looking, so the player can't tell a real turn from a fake one until it is
 * too late and each fake costs shouting time. The fouls stay, and he is a little quicker again.
 * Targets sit just under match 2's for the lost time; first guesses for the tuning pass.
 */
const MATCH_3: Level = {
  number: 3,
  title: 'משחק חוץ',
  newThing: 'לפעמים חאגאי רק עושה כאילו הוא מסתובב, וחוזר מהר לצד השני. אי אפשר לדעת מראש, אז תמיד תיראו תמימים.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3200, max: 6000 },
      warning: 1200,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
      fakeTurn: { chance: 0.35, duration: 700 },
    },
    opponents: 3,
  },
  stars: { two: 1000, three: 1900 },
}

/**
 * Match 4, the derby: Hagy's mom in the stands. She has her own cycle (on her phone, then phone
 * down and glasses on, then watching); if she sees you exposed while his back is turned she
 * shouts to him and he spins round in 0.6 s, enough to swipe innocent if you react at once.
 * Fouls and fake turns stay, and Hagy is as quick as in match 3. Targets sit a little under
 * match 3's for the shouts she cuts short; first guesses for the tuning pass.
 */
const MATCH_4: Level = {
  number: 4,
  title: 'הדרבי',
  newThing: 'אמא של חאגאי ביציע. כשהיא מורידה את הטלפון היא מסתכלת, ואם היא תופסת אתכם היא צועקת לו והוא מסתובב מהר. מיד תיראו תמימים.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3200, max: 6000 },
      warning: 1200,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
      fakeTurn: { chance: 0.3, duration: 700 },
    },
    opponents: 3,
    mom: {
      away: { min: 3000, max: 6000 },
      warning: 1000,
      watching: { min: 1500, max: 2500 },
      spin: 600,
    },
  },
  stars: { two: 900, three: 1700 },
}

/**
 * Match 5, rainy match: mirrored sunglasses and blame. After about a third of his back-turned
 * spells his lenses glint for 0.8 s, then he looks behind him in them for 1 s without turning,
 * so a glint means swipe at once. Two teammates can take a card for you: after a catch there is
 * a short window to tap one, twice a match. Fouls, fake turns and mom stay, Hagy as in match 4.
 * Targets sit a little under match 4's for the shouts the glints cut short (blame saves a red,
 * not points); first guesses for the tuning pass.
 */
const MATCH_5: Level = {
  number: 5,
  title: 'משחק בגשם',
  newThing:
    'חאגאי עם משקפי שמש עם מראה: כשהם מנצנצים הוא רואה מאחוריו, אז מיד תיראו תמימים. ואם נתפסתם, הקישו מהר על חבר והוא יקבל את הכרטיס במקומכם. פעמיים במשחק.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3200, max: 6000 },
      warning: 1200,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
      fakeTurn: { chance: 0.3, duration: 700 },
      sunglasses: { chance: 0.3, glint: 800, look: 1000 },
    },
    opponents: 3,
    mom: {
      away: { min: 3000, max: 6000 },
      warning: 1000,
      watching: { min: 1500, max: 2500 },
      spin: 600,
    },
    teammates: 2,
  },
  stars: { two: 850, three: 1600 },
}

/**
 * Match 6, league decider: the linesman on the sideline. He has his own cycle like mom's
 * (watching down the line, then a 1 s head turn to the pitch as his warning, then watching it),
 * but he doesn't need Hagy: if he sees you exposed he raises his flag and you get the card,
 * whichever way Hagy faces (blame still works on it). So a quiet spell behind Hagy's back can
 * still be a watched one. Everything from match 5 stays. Targets sit a little under match 5's
 * for the shouts his looks cut short; first guesses for the tuning pass.
 */
const MATCH_6: Level = {
  number: 6,
  title: 'הכרעת הליגה',
  newThing:
    'קוון על הקו. כשהוא מסובב את הראש למגרש הוא עומד להסתכל, ואם הוא תופס אתכם הוא מרים דגל וזה כרטיס, גם כשחאגאי עם הגב.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3200, max: 6000 },
      warning: 1200,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
      fakeTurn: { chance: 0.3, duration: 700 },
      sunglasses: { chance: 0.3, glint: 800, look: 1000 },
    },
    opponents: 3,
    mom: {
      away: { min: 3000, max: 6000 },
      warning: 1000,
      watching: { min: 1500, max: 2500 },
      spin: 600,
    },
    teammates: 2,
    linesman: {
      away: { min: 4000, max: 7000 },
      warning: 1000,
      watching: { min: 1200, max: 2000 },
      flag: 1000,
    },
  },
  stars: { two: 800, three: 1500 },
}

/**
 * Match 7, semi-final: Hagy's ears. A loudness meter beside the shout button fills as the shout
 * is held; held past the marked line (3 s, a ×4 multiplier) he hears it and you are caught even
 * with his back turned, losing the shout. So long back-turned spells need two shouts, released
 * in between, and the top multiplier is out of reach. Everything from match 6 stays. Targets sit
 * a little under match 6's for the capped shouts; first guesses for the tuning pass.
 */
const MATCH_7: Level = {
  number: 7,
  title: 'חצי הגמר',
  newThing:
    'חאגאי שומע! מד הרעש מתמלא כל עוד צועקים. אם הוא עובר את הקו, אתם נתפסים גם כשחאגאי עם הגב. שחררו לפני הקו.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3200, max: 6000 },
      warning: 1200,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
      fakeTurn: { chance: 0.3, duration: 700 },
      sunglasses: { chance: 0.3, glint: 800, look: 1000 },
    },
    opponents: 3,
    mom: {
      away: { min: 3000, max: 6000 },
      warning: 1000,
      watching: { min: 1500, max: 2500 },
      spin: 600,
    },
    teammates: 2,
    linesman: {
      away: { min: 4000, max: 7000 },
      warning: 1000,
      watching: { min: 1200, max: 2000 },
      flag: 1000,
    },
    ears: { limit: 3000 },
  },
  stars: { two: 750, three: 1400 },
}

/**
 * Match 8, the cup final: VAR. After 2.5 s with no shout and no foul, if a foul or a shout held
 * over 2 s is in the last 5 s, the VAR sign shows; a shout or a foul in the next 2 s cancels it,
 * otherwise the replay runs and the card comes late. Going innocent for Hagy's look is quiet, so
 * the last thing before his turn should be a short shout, or the player must start again the
 * moment he turns back. Everything from match 7 stays. Targets a little under match 7's;
 * first guesses for the tuning pass.
 */
const MATCH_8: Level = {
  number: 8,
  title: 'גמר הגביע',
  newThing:
    'VAR! אחרי כמה שניות של שקט עולה שלט VAR ובודק את 5 השניות האחרונות. עבירה או צעקה ארוכה שיימצאו שם יביאו כרטיס מאוחר. חזרו לצעוק או לעשות עבירה לפני השידור החוזר, וזה מתבטל.',
  config: {
    length: MATCH_LENGTH,
    referee: {
      notLooking: { min: 3200, max: 6000 },
      warning: 1200,
      turning: 400,
      watching: { min: 1500, max: 2500 },
      turningBack: 400,
      fakeTurn: { chance: 0.3, duration: 700 },
      sunglasses: { chance: 0.3, glint: 800, look: 1000 },
    },
    opponents: 3,
    mom: {
      away: { min: 3000, max: 6000 },
      warning: 1000,
      watching: { min: 1500, max: 2500 },
      spin: 600,
    },
    teammates: 2,
    linesman: {
      away: { min: 4000, max: 7000 },
      warning: 1000,
      watching: { min: 1200, max: 2000 },
      flag: 1000,
    },
    ears: { limit: 3000 },
    var: { quiet: VAR_QUIET, window: VAR_WINDOW, sign: VAR_SIGN, replay: VAR_REPLAY, longShout: VAR_LONG_SHOUT },
  },
  stars: { two: 700, three: 1300 },
}

/** The matches built so far, in order. */
export const LEVELS: readonly Level[] = [MATCH_1, MATCH_2, MATCH_3, MATCH_4, MATCH_5, MATCH_6, MATCH_7, MATCH_8]

/** The match with this number, or `undefined`. */
export function levelByNumber(number: number): Level | undefined {
  return LEVELS.find((level) => level.number === number)
}

/** The match after `level`, or `undefined` at the end of the built campaign. */
export function nextLevel(level: Level): Level | undefined {
  return levelByNumber(level.number + 1)
}
