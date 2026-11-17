#!/bin/bash
# Records the Tiny Hive build for the video, in the background, without getting in the way.
# Everything lands in ~/Movies/tiny-hive-build/ (outside the repo).
#
#   tools/rec/rec.sh start [screen]   start the screen timelapse (1 frame/s, ffmpeg, low CPU)
#                                     screen: laptop (default, the MacBook's own display), main (ultrawide), both
#   tools/rec/rec.sh stop             stop all recordings (do this before anything private on screen)
#   tools/rec/rec.sh status           is it running, how much is recorded
#   tools/rec/rec.sh mark "text"      note a moment ("first playable") with the time, for the edit
#   tools/rec/rec.sh sim [secs] [dev] record a Simulator clip (default 15 s, booted device or name/UDID)
#   tools/rec/rec.sh sync             copy everything to the Mac mini's video folder (build/)
#
# Env: FPS=1 frames per second kept.
set -euo pipefail

OUT="$HOME/Movies/tiny-hive-build"
MARKS="$OUT/marks.txt"
MINI_DEST="mini:Developer/video/game-without-a-backend/build/"
mkdir -p "$OUT/timelapse" "$OUT/sim" "$OUT/phone"

stamp() { date +%Y%m%d-%H%M%S; }
pidfile() { echo "$OUT/.timelapse-$1.pid"; }
running() { local f; f="$(pidfile "$1")"; [[ -f "$f" ]] && kill -0 "$(cat "$f")" 2>/dev/null; }

devices() { { ffmpeg -hide_banner -f avfoundation -list_devices true -i "" 2>&1 || true; }; }
# "Capture screen 0" is the main display (the ultrawide). With two screens connected, the MacBook is screen 1;
# with the ultrawide unplugged, the MacBook becomes screen 0.
screen_count() { devices | grep -c "Capture screen" || true; }
screen_index() { devices | sed -n "s/.*\[\([0-9]*\)\] Capture screen $1\$/\1/p" | head -1; }
resolve() {   # laptop | main | both → list of "name:screen-number"
  local n; n="$(screen_count)"
  case "${1:-laptop}" in
    laptop) if [[ "$n" -ge 2 ]]; then echo "laptop:1"; else echo "laptop:0"; fi ;;
    main)   echo "main:0" ;;
    both)   if [[ "$n" -ge 2 ]]; then echo "main:0 laptop:1"; else echo "laptop:0"; fi ;;
    *) echo "unknown screen '$1' (laptop, main or both)" >&2; exit 1 ;;
  esac
}
all_names() { echo main laptop; }

start_one() {   # name screen-number
  local name="$1" scr="$2" idx f
  if running "$name"; then echo "$name: already recording"; return; fi
  idx="$(screen_index "$scr")"
  [[ -n "$idx" ]] || { echo "no 'Capture screen $scr' found; give the terminal Screen Recording permission" >&2; exit 1; }
  f="$(pidfile "$name")"
  # Fragmented MP4 segments of 30 min: a crash or a closed lid loses seconds, not the day.
  nohup ffmpeg -hide_banner -loglevel error -nostdin \
    -f avfoundation -framerate 5 -capture_cursor 1 -pixel_format nv12 -i "${idx}:none" \
    -vf "fps=${FPS:-1},scale=2560:-2" -c:v h264_videotoolbox -b:v 1500k -g 30 \
    -f segment -segment_time 1800 -reset_timestamps 1 \
    -segment_format_options movflags=+frag_keyframe+empty_moov+default_base_moof \
    -strftime 1 "$OUT/timelapse/tl-$name-%Y%m%d-%H%M%S.mp4" \
    > "$OUT/.timelapse-$name.log" 2>&1 &
  echo $! > "$f"
  sleep 2
  if running "$name"; then echo "$name screen: recording → $OUT/timelapse/"; echo "$(date '+%F %T')  [rec start $name]" >> "$MARKS"
  else echo "$name: ffmpeg stopped right away:" >&2; cat "$OUT/.timelapse-$name.log" >&2; exit 1; fi
}

case "${1:-status}" in
  start)
    for pair in $(resolve "${2:-laptop}"); do start_one "${pair%%:*}" "${pair##*:}"; done
    ;;
  stop)
    any=0
    for name in $(all_names); do
      if running "$name"; then kill -INT "$(cat "$(pidfile "$name")")"; any=1; echo "$(date '+%F %T')  [rec stop $name]" >> "$MARKS"; fi
    done
    sleep 2; rm -f "$OUT"/.timelapse-*.pid
    if [[ $any = 1 ]]; then echo "stopped"; else echo "not recording"; fi
    ;;
  status)
    for name in $(all_names); do running "$name" && echo "$name screen: recording"; done
    ls "$OUT"/.timelapse-*.pid >/dev/null 2>&1 || echo "not recording"
    echo "timelapse files: $(ls "$OUT/timelapse" 2>/dev/null | wc -l | tr -d ' ') · total $(du -sh "$OUT" | cut -f1)"
    [[ -f "$MARKS" ]] && { echo "last marks:"; tail -5 "$MARKS"; }
    ;;
  mark)
    shift; echo "$(date '+%F %T')  ${*:-mark}" >> "$MARKS"; echo "marked: ${*:-mark}"
    ;;
  sim)
    secs="${2:-15}"; dev="${3:-booted}"
    file="$OUT/sim/sim-$(stamp)-${dev// /_}.mp4"
    xcrun simctl io "$dev" recordVideo --codec h264 --force "$file" > /dev/null 2>&1 &
    pid=$!; sleep "$secs"; kill -INT "$pid"; wait "$pid" 2>/dev/null || true
    echo "$file"; echo "$(date '+%F %T')  [sim clip] $(basename "$file")" >> "$MARKS"
    ;;
  sync)
    rsync -a --exclude '.timelapse*' --exclude '.sessions-clean' "$OUT/" "$MINI_DEST"
    # Claude Code session logs of this repo, for terminal B-roll later (gitignored on the mini: *.jsonl)
    logs="$HOME/.claude/projects/-Users-simongrimm-Developer-tiny-hive"
    # Copied through a scrubber: tokens that show up in tool output (ps, env) never leave this Mac.
    if [[ -d "$logs" ]]; then
      clean="$OUT/.sessions-clean"; mkdir -p "$clean"
      python3 -I -c '
import re,sys,pathlib
src,dst=map(pathlib.Path,sys.argv[1:3])
pat=re.compile(r"(phx_|phc_|sk_live_|sk_test_|pk_live_|ghp_|gho_|github_pat_|xox[bp]-|AKIA)[A-Za-z0-9_\-]{8,}|(Bearer\s+)[A-Za-z0-9._\-]{16,}")
for f in src.glob("*.jsonl"):
    t=pat.sub(lambda m:(m.group(1) or m.group(2))+"***", f.read_text(errors="replace"))
    (dst/f.name).write_text(t)
' "$logs" "$clean"
      rsync -a "$clean/" "${MINI_DEST}claude-sessions/"
    fi
    echo "synced to $MINI_DEST"
    ;;
  *) sed -n '2,12p' "$0"; exit 1 ;;
esac
