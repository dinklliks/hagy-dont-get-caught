# חאגאי: אל תיתפס

## Sounds

Every sound is a named slot (`shout`, `crowd-hush`, `caught`, `whistle`, `red-card`, `banked`, `final-whistle`, `foul`, `mom`, `glint`, `blame`, `flag`, `heard`, `var`; see `SLOT_GENERIC` in `src/audio.ts`). A slot plays the group's voice clip from `voices` in `src/content.ts` (files in `public/sounds/voices/`), or a generic sound from `public/sounds/generic/` when it has no clip or the clip won't load or decode. Slots with no generic sound stay silent. Generic sounds download on page load, voice clips when a match starts, and everything is decoded with Web Audio on the first tap. Mute is saved in `localStorage` under `hagy:muted`.

Generic sounds (24 kHz mono WAV, from the original game):

| File | Used for | Source | Author | License |
|---|---|---|---|---|
| `whistle-short.wav` | `whistle` (yellow card) | Cut from [218318 referee whistle blow, gymnasium](https://commons.wikimedia.org/wiki/File:218318_splicesound_referee-whistle-blow-gymnasium.wav) (originally [Freesound #218318](https://freesound.org/people/SpliceSound/sounds/218318/)) | SpliceSound | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `whistle-long.wav` | `red-card`, `final-whistle` | Same recording, the steady part of the blow stretched to ~1.2 s | SpliceSound | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `crowd-ooh.wav` | `caught` | Synthesized for the original game by its `scripts/make-sounds.mjs` (no CC0 crowd "ooh" recording was found) | the original game | self-generated, no third-party rights |

To rebuild them, use `scripts/make-sounds.mjs` in the original game's repo (`dinklliks/chagai-yellow-card`) with the source WAV from the Commons page above.

## Voice clips

The game works with no clips at all; each one recorded replaces a generic sound (or silence) for its slot. There is one clip per slot, shared by every match.

What to record (keep each clip short, about half a second to two seconds: the game doesn't wait for a clip to finish, so long ones pile up):

| Slot | When it plays | What to record | Without a clip |
|---|---|---|---|
| `shout` | A shout starts (every match) | A friend yelling at Hagy: "חאגאי, אתה עיוור!" | silence |
| `crowd-hush` | The warning sign before Hagy turns | A crowd going "שששש", or someone whispering "הוא מסתובב" | silence |
| `caught` | Hagy catches you | A groan or "אוווו" from the crowd | `crowd-ooh` |
| `whistle` | A yellow card | Hagy blowing a whistle, or "צהוב!" | `whistle-short` |
| `red-card` | The red card | A long whistle, or Hagy shouting "אדום! החוצה!" | `whistle-long` |
| `banked` | A shout's points are banked | A short cheer or laugh | silence |
| `final-whistle` | Surviving the match | Three whistles, or "סוף המשחק!" | `whistle-long` |
| `foul` | A foul on an opponent (match 2) | A crunch, a yelp, "פאול!" | `crowd-ooh` |
| `mom` | Hagy's mom snitches (match 4) | His mom: "חאגאי, תסתכל!" | `crowd-ooh` |
| `glint` | His sunglasses glint (match 5) | A "טינג" or a short "הממ" | silence |
| `blame` | A teammate takes the card (match 5) | "זה הוא! זה הוא!" | `whistle-short` |
| `flag` | The linesman raises his flag (match 6) | The linesman: "נבדל! ראיתי!" | silence |
| `heard` | Hagy hears a shout held too long (match 7) | Hagy: "שמעתי את זה!" | silence |
| `var` | The VAR sign shows (match 8) | An announcer: "בדיקת VAR" | silence |

The catch and the card still sound after `flag`, `heard` and `blame`, so those can be just the words. The list of slots is `SLOT_GENERIC` in `src/audio.ts`.

Recording: a phone's voice memo app is fine. One clip per file, a quiet room, the phone a hand's width from the mouth, and a moment of silence before and after (the script trims it). Name the file after its slot and who's on it, such as `shout-dani.m4a`, and keep the originals outside `public/`, since everything in `public/` ships with the site.

Preparing them needs [ffmpeg](https://ffmpeg.org/) (macOS: `brew install ffmpeg`):

```sh
scripts/prep-voices.sh ~/Desktop/recordings/*
```

For each file it trims the silence at both ends, evens out the volume (to -16 LUFS, the same loudness for every clip), makes it mono and saves it as a 64 kbps `.m4a` in `public/sounds/voices/`, named after the original file, lowercased, spaces as dashes (`Shout Dani.wav` becomes `shout-dani.m4a`). It prints each file it writes. `--mp3` writes `.mp3` instead (if your ffmpeg has `libmp3lame`), and `-o DIR` writes somewhere else.

Then name each clip under its slot in `voices` in `src/content.ts`:

```ts
voices: {
  shout: 'shout-dani.m4a',
  mom: 'mom-hagy.m4a',
},
```

Check it in `npm run dev`: a clip that is missing, misspelled or won't decode plays the generic sound instead, with a warning in the console.
