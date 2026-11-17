# Tiny Hive

Idle beehive game for iPhone and iPad. Expo + Clerk, no backend of our own. It's built for the Clerk-sponsored video "I Shipped a Game to the App Store Without a Backend" (video plan on the Mac mini: `~/Developer/video/game-without-a-backend/plan.md`).

**`SPEC.md` is the contract.** Read it in full before any work. If something in it is wrong or impossible, stop and report instead of working around it.

## Rules
- Work milestone by milestone (SPEC.md → Milestones). At the end of each: run the tests, commit, update `BUILDLOG.md`, do the recording steps below, then carry on with the next one (decided 17.11.). Stop only when Simon is needed: devices, clicks, decisions.
- Release: an **open TestFlight link** (no App Store release), working by **Fri 27.11.2026**. Report early if it's at risk. Never upload to TestFlight, open the public link, or touch App Store Connect without Simon's explicit go.
- Clerk is configured through Clerk's MCP server (`.mcp.json`), not by hand. Never fetch, print or store a Clerk secret key.
- No server, database, API or cloud function of our own. If a feature seems to need one, stop and ask.
- Read the current Clerk and Expo docs before installing or wiring anything. Don't rely on memory for package names or APIs.
- Game logic stays in `src/game/` (pure TS, no React/Expo imports) with unit tests.
- GitHub repo: `Galaxies-dev/tiny-hive` (remote `origin`, private until the video is published; this is the link in the video description). Moved there on 17.11. with a fresh history. The old repo `saimon24/tiny-hive` (remote `saimon24`) and the local `archive/*` branches still contain the App Store Connect IDs: never push them to `origin`. Those IDs now live in `.env.asc` (gitignored). Ask before art runs over ~12 pictures.

## The screen is being recorded
Simon's MacBook screen (where this terminal and the Simulators sit) is recorded as a timelapse the whole time for the video. Open Simulators and any windows you launch on that screen, not on the ultrawide. Xcode 27 has no Simulator.app (it's DeviceHub now), so the simulators are shown as RocketSim browser previews (`rocketsim preview --udid <UDID> --label "Tiny Hive · iPhone" --open`, same for the iPad). If you boot a different simulator, start a preview for it and tell Simon to move the new browser window onto the MacBook screen. So:
- Never print secrets: no `cat .env`, no keys in commands or output. Don't list other processes' command lines or environments (`ps aux`, `ps -ef`, `pgrep -fl`, `env`, `printenv`): other apps' MCP servers carry tokens in their arguments, and one leaked that way on 17.11. Use `pgrep -x <name>` (PIDs only) or `lsof -i :<port>`. Only the Clerk **publishable** key belongs in the app (`EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in `.env`, gitignored).
- Keep output readable: short summaries, no walls of logs.

## Recording the build (do this yourself, it must not block Simon)
`tools/rec/rec.sh` writes to `~/Movies/tiny-hive-build/` (outside the repo).
- **At the end of every milestone:** `tools/rec/rec.sh mark "M<n> done: <one line>"`, then a Simulator clip of the new state on each booted device: `tools/rec/rec.sh sim 15 "<device name or UDID>"`. Play the game during the clip (simctl taps or Maestro if available) so it isn't a still. Mention the clip paths in your report.
- **When something breaks that's worth showing** (especially save and sync bugs): `tools/rec/rec.sh mark "BUG: <what>"` and a sim clip of the bug *before* fixing it. Also write it in BUILDLOG.md with repro steps.
- **Firsts** (first playable launch, first time the save shows up on a second device, first TestFlight build): mark them.
- Don't start or stop the timelapse yourself; that's Simon's (`start`/`stop`). If `rec.sh status` says it's not running at a milestone end, remind him in one line.

## BUILDLOG.md
One entry per milestone and per bug worth showing: date and time, what was built, how long it took, bugs with repro, the clip paths, and the current count of backend lines of code (should stay 0).
