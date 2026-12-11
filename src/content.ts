// THE editable file: everything about the group that isn't game rules. Change values here,
// not in the code. Every text below is a placeholder until the group writes its own.

import type { VoicePack } from './audio.ts'

export interface Content {
  /**
   * Hagy's face photo, a path under `public/` such as `'img/hagy.png'`, or `null` for the
   * drawn face. Crop it square to the face (chin to top of the head, ears at the edges);
   * it is shown in an oval and the angry eyebrows, squint and whistle are drawn on top of it.
   * If the file is missing or won't load, the drawn face is shown instead.
   */
  hagyPhoto: string | null
  /**
   * The group's voice clips, by sound slot: a file name under `public/sounds/voices/`, such as
   * `shout: 'shout-dani.m4a'`. Slots: `shout`, `crowd-hush`, `caught`, `whistle`, `red-card`,
   * `banked`, `final-whistle`, `foul`, `mom` (his mom snitching), `glint` (his sunglasses),
   * `blame` (a teammate takes the card), `flag` (the linesman raises his flag), `heard` (Hagy
   * hears a shout held too long), `var` (the VAR sign: an announcer's "VAR check"). A slot left
   * out, or a clip that is missing or won't play, uses the generic sound (or stays silent if the
   * slot has none).
   */
  voices: VoicePack
  /**
   * Things Hagy says. One is picked at random for the match intro and the result screen.
   * Keep each one short (one line on a phone). At least one.
   */
  quotes: string[]
  /**
   * Where each campaign match is played, in match order: the first is match 1, and so on.
   * One per match, 8 in all.
   */
  venues: string[]
  /** Opponents' nicknames, shown over the players you can foul (from match 2). At least one. */
  nicknames: string[]
}

export const CONTENT: Content = {
  hagyPhoto: null,
  voices: {},
  quotes: [
    'ראיתי הכול. אני תמיד רואה הכול.',
    'עוד מילה אחת ואתה בחוץ.',
    'מי אמר את זה? מי?!',
    'אני שופט, לא חבר שלכם.',
    'שקט במגרש!',
    'אל תסתכל עליי ככה.',
  ],
  venues: [
    'הפארק ליד הבית',
    'מגרש השכונה',
    'אצטדיון החוץ',
    'הדרבי הגדול',
    'מגרש הבוץ',
    'משחק ההכרעה',
    'חצי הגמר',
    'גמר הגביע',
  ],
  nicknames: ['הטנק', 'הנסיך', 'בננה', 'הקיר', 'פיצה', 'המהיר'],
}
