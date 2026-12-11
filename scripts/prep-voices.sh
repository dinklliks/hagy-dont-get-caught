#!/usr/bin/env bash
# Prepares the group's voice clips for the game: trims the silence at both ends, evens out the
# volume (EBU R128 loudness, two passes), makes them mono and saves them compressed into
# public/sounds/voices/, ready to name in `voices` in src/content.ts.
#
#   scripts/prep-voices.sh [-o DIR] [--mp3] FILE...
#
#   -o DIR   where to write (default: public/sounds/voices/ in this repo)
#   --mp3    write .mp3 instead of .m4a (needs an ffmpeg built with libmp3lame)
#
# Each FILE (any format ffmpeg reads: wav, m4a, mp3, ogg, a phone's voice memo) becomes
# DIR/<name>.m4a, where <name> is its file name without the extension, lowercased, with spaces
# turned into dashes: "Shout Dani.wav" -> shout-dani.m4a. Existing files are overwritten.
# Needs ffmpeg (macOS: `brew install ffmpeg`).

set -euo pipefail

# Loudness target: -16 LUFS is the usual level for speech on phones; the true peak stays under
# -1.5 dBFS so nothing clips after compression.
TARGET_I=-16
TARGET_TP=-1.5
TARGET_LRA=11
# Quieter than this counts as silence at the ends; a little of it is kept so words aren't clipped.
SILENCE_DB=-45dB
KEEP_SILENCE=0.05

usage() {
  sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

out_dir="$(cd "$(dirname "$0")/.." && pwd)/public/sounds/voices"
ext=m4a
codec=(-c:a aac -b:a 64k -movflags +faststart)

while [ $# -gt 0 ]; do
  case "$1" in
    -o) [ $# -ge 2 ] || usage 1; out_dir="$2"; shift 2 ;;
    --mp3) ext=mp3; codec=(-c:a libmp3lame -b:a 64k); shift ;;
    -h|--help) usage ;;
    --) shift; break ;;
    -*) echo "Unknown option: $1" >&2; usage 1 ;;
    *) break ;;
  esac
done
[ $# -gt 0 ] || usage 1

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg not found. Install it first (macOS: brew install ffmpeg)." >&2
  exit 1
fi

mkdir -p "$out_dir"
out_dir="$(cd "$out_dir" && pwd)"

# Mono, cut the low rumble, then trim the start, flip, trim the (old) end and flip back.
trim="aformat=channel_layouts=mono,highpass=f=80"
trim="$trim,silenceremove=start_periods=1:start_threshold=$SILENCE_DB:start_silence=$KEEP_SILENCE"
trim="$trim,areverse"
trim="$trim,silenceremove=start_periods=1:start_threshold=$SILENCE_DB:start_silence=$KEEP_SILENCE"
trim="$trim,areverse"
target="I=$TARGET_I:TP=$TARGET_TP:LRA=$TARGET_LRA"

# Reads one field from loudnorm's JSON summary.
field() {
  printf '%s\n' "$1" | sed -n "s/.*\"$2\" : \"\([^\"]*\)\".*/\1/p"
}

is_number() {
  [[ "$1" =~ ^-?[0-9]+(\.[0-9]+)?$ ]]
}

failed=0
for src in "$@"; do
  if [ ! -f "$src" ]; then
    echo "Skipped (not a file): $src" >&2
    failed=1
    continue
  fi
  name="$(basename "$src")"
  name="${name%.*}"
  name="$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')"
  out="$out_dir/$name.$ext"
  if [ "$(cd "$(dirname "$src")" && pwd)/$(basename "$src")" = "$out" ]; then
    echo "Skipped (would overwrite itself): $src" >&2
    failed=1
    continue
  fi

  # Pass 1: measure the trimmed clip's loudness.
  stats="$(ffmpeg -nostdin -hide_banner -nostats -i "$src" \
    -af "$trim,loudnorm=$target:print_format=json" -f null - 2>&1 | sed -n '/^{/,/^}/p')" || true
  input_i="$(field "$stats" input_i)"
  input_tp="$(field "$stats" input_tp)"
  input_lra="$(field "$stats" input_lra)"
  input_thresh="$(field "$stats" input_thresh)"
  offset="$(field "$stats" target_offset)"

  # Pass 2: apply it. A clip too short or quiet to measure ("-inf") gets the one-pass filter.
  if is_number "$input_i" && is_number "$input_tp" && is_number "$input_lra" \
    && is_number "$input_thresh" && is_number "$offset"; then
    level="loudnorm=$target:measured_I=$input_i:measured_TP=$input_tp:measured_LRA=$input_lra"
    level="$level:measured_thresh=$input_thresh:offset=$offset:linear=true"
  else
    level="loudnorm=$target"
  fi

  # loudnorm works at 192 kHz, so set the output rate back to 44.1 kHz.
  if ffmpeg -nostdin -hide_banner -loglevel error -y -i "$src" -vn -map_metadata -1 \
    -af "$trim,$level" -ar 44100 -ac 1 "${codec[@]}" "$out"; then
    echo "$out"
  else
    echo "Failed: $src" >&2
    failed=1
  fi
done

exit "$failed"
