# חאגאי: אל תיתפס

## Sounds

Every sound is a named slot (`shout`, `crowd-hush`, `caught`, `whistle`, `red-card`, `banked`, `final-whistle`; see `SLOT_GENERIC` in `src/audio.ts`). A slot plays the group's voice clip from `voices` in `src/content.ts` (files in `public/sounds/voices/`), or a generic sound from `public/sounds/generic/` when it has no clip or the clip won't load or decode. Slots with no generic sound stay silent. Generic sounds download on page load, voice clips when a match starts, and everything is decoded with Web Audio on the first tap. Mute is saved in `localStorage` under `hagy:muted`.

Generic sounds (24 kHz mono WAV, from the original game):

| File | Used for | Source | Author | License |
|---|---|---|---|---|
| `whistle-short.wav` | `whistle` (yellow card) | Cut from [218318 referee whistle blow, gymnasium](https://commons.wikimedia.org/wiki/File:218318_splicesound_referee-whistle-blow-gymnasium.wav) (originally [Freesound #218318](https://freesound.org/people/SpliceSound/sounds/218318/)) | SpliceSound | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `whistle-long.wav` | `red-card`, `final-whistle` | Same recording, the steady part of the blow stretched to ~1.2 s | SpliceSound | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `crowd-ooh.wav` | `caught` | Synthesized for the original game by its `scripts/make-sounds.mjs` (no CC0 crowd "ooh" recording was found) | the original game | self-generated, no third-party rights |

To rebuild them, use `scripts/make-sounds.mjs` in the original game's repo (`dinklliks/chagai-yellow-card`) with the source WAV from the Commons page above.
