# Tiny Hive: build spec

Updated 17.11.2026 with Clerk's answer on biometric sign-in (first version 13.10., archived in `~/Developer/clerk-idle-game-video/archive/`). Working title. A small idle game for iPhone and iPad, built with Expo, with Clerk as the only backend service. It goes out as an **open TestFlight beta** (public link) with the code on GitHub, not to the App Store (decided 17.11.: new apps wait 14+ days in App Review). It is the subject of the Clerk-sponsored video (working title "I Shipped a Game to the App Store Without a Backend", to be renamed) (plan: `~/Developer/video/game-without-a-backend/plan.md` on the Mac mini). Two things matter equally: the game is real and pleasant to play, and every milestone ends in a state that can be recorded.

Repo: `~/Developer/tiny-hive` (git, work on `main` until the first TestFlight build, then `develop`). This file is the design contract. If something here turns out to be wrong or impossible, stop and report it instead of working around it. GitHub repo: private, `saimon24/tiny-hive` (created 17.11.).

## Deadline

The video goes out on Wed 09.12.2026. The game reaches players through an **open TestFlight link** (external testing; the first build needs Beta App Review, usually about a day). Target: the public link works by **Fri 27.11.**, so there's room for a second build before recording.
- Never upload to TestFlight, create anything in App Store Connect, or turn on the public link without Simon's explicit go.
- Prefer a smaller, solid build over a late one. Report early if the date is at risk.

## Premise

You keep a beehive. Bees make honey whether or not you are watching. You come back, collect what they made, and spend it on more bees. That is the whole game, and it is the reason for the theme: the bees do the work while you are away.

## Scope

In:
- One hive screen, a shop, upgrades, offline earnings, one prestige layer
- Predators and guard bees (added 17.12.2026 from a player's idea, see Game design)
- Guest play with no account
- Sign in with Apple through Clerk's native hook (Apple only, decided 17.11.; no Google in this game)
- Cloud save in Clerk user metadata, working across iPhone and iPad
- Biometric sign-in with Clerk (milestone 5)
- Account deletion in settings (Apple requires it when accounts exist; keep it for TestFlight too)
- iPad support (`supportsTablet: true`), portrait on both. The iPad must look intended, not stretched: the video shows the iPhone and the iPad side by side.

Out:
- Any server, database, API or cloud function of our own. No Convex, no Supabase, no edge functions.
- In-app purchases, ads, analytics
- Leaderboards, friends, anything competitive
- Android release. Keep the project building for Android, but only iOS ships.
- App Store release (TestFlight only, see Deadline)
- Sign in with Google

## Stack

- Expo SDK 57 (or the latest stable if newer), TypeScript, Expo Router, development builds (no Expo Go). Expo 57 prebuild doesn't adopt the UIScene life cycle and iOS 27 traps at launch: copy `~/Developer/tiny-trade/plugins/withSceneLifecycle.js` and register it.
- Reanimated for motion, expo-haptics, expo-audio
- Local persistence in MMKV
- Game logic in a pure TypeScript module (`src/game/`) with no React or Expo imports, covered by unit tests
- app.json: name "Tiny Hive", bundle ID `dev.tinyindie.hive`, `owner: "tinyindie"`, `ios.appleTeamId: "ZSFPMY3WJ4"`, `ios.config.usesNonExemptEncryption: false`
- Builds: **local EAS builds only, no cloud build minutes**, uploaded with Transporter. Copy `scripts/release-ios.sh`, `scripts/upload-ipa-to-asc.sh`, `scripts/asc-profile.rb` and the `eas.json` production profile from `~/Developer/tiny-trade` (local credentials, `autoIncrement`, `appVersionSource: "remote"`). The App Store Connect app record is created by Simon on the website; ask him when you get there.

### Clerk (verified against Clerk's docs on 16.11.2026; re-read the current docs before writing auth code anyway)
- Package: `@clerk/expo` (v3). Token cache with expo-secure-store as the docs describe.
- **Set Clerk up through Clerk's MCP server** (`.mcp.json` in this repo, `https://mcp.clerk.com/mcp`, OAuth as Simon). Create the application "Tiny Hive", register the iOS native app (Team ID / App ID Prefix `ZSFPMY3WJ4`, Bundle ID `dev.tinyindie.hive`), enable the **Native API**, Apple as a social connection, **Biometric → "Sign-in with mobile biometrics"**, and let users delete their own account. If a setting can't be changed through the MCP, give Simon the exact Dashboard path. Write the publishable key into `.env` as `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` without printing it; never fetch or write a secret key. This setup is filmed for the video: say in one line what you're about to do before each MCP call.
- **Instances:** develop on the development instance (capped at **100 users**). The open TestFlight build must use a **production instance**, which needs a domain: `hive.tinyindie.de` as a secondary application (changed 17.11. from hive.tinyindie.com: tinyindie.de's DNS is at the registrar, records under `*.hive.tinyindie.de`). Create the production instance through the MCP before the first TestFlight build, read the DNS records it needs, and give Simon the list. Register the native app and enable the Native API on production too. Check whether anything we use (biometric sign-in) needs a paid plan in production and tell Simon.
- Sign in with Apple: `useSignInWithApple()` from `@clerk/expo/apple`, needs `expo-apple-authentication` (+ its config plugin) and `expo-crypto`, `ios.usesAppleSignIn: true`. iOS only. Works in the Simulator too; Face ID needs a real device. The bundle ID needs the Sign in with Apple capability in the Apple Developer portal (the ASC API key used by tiny-trade's `scripts/asc-profile.rb` can register it).
- Save writes: `user.updateMetadata({ unsafeMetadata: { save } })`. It merges keys. Do not pass `unsafeMetadata` to `user.update()`, which replaces the whole value.
- Limits: all metadata together is at most **8 KB**. `unsafeMetadata` is the only metadata the app can write, which is also why the save is cheatable (see milestone 4).
- Biometric sign-in: `useBiometricCredentials()` from `@clerk/expo/biometrics`, package `@clerk/expo-biometrics`, `faceIDPermission` option on the `@clerk/expo` config plugin. Enrol only after a normal sign-in while the session is `active`. `getAvailability()` / `signIn()` / `setActive()` for a signed-out returning player. **The iOS Simulator can't create the keys: test on a physical iPhone.** Do not use `useLocalCredentials` (deprecated, password only) and do not use `expo-local-authentication` as a substitute (it can't create a Clerk session).
- **Clerk confirmed by email (17.11.):** it works for Apple and Google users, however they signed up. Face ID only comes in when the player is **signed out**; a player who is still signed in goes straight into the game. With our own buttons: call `enroll()` after sign-in and `signIn()` on the signed-out screen. (The prebuilt `<AuthView />` from `@clerk/expo/native` has this built in. We use our own buttons so sign-in matches the game's look; switch to AuthView only if the custom flow fights us, and report it.) To show Face ID more often, the session lifetime can be shortened in the Clerk Dashboard: that's Simon's call, leave the default unless he says otherwise. The video doesn't depend on it, it signs out on purpose.

## Game design

Currency: honey. Stored as a JS number, displayed with suffixes (1.2K, 3.4M, 5.6B, then aa, ab).

Tapping the hive gives honey equal to 1 plus 1% of honey per second.

Generators. Cost of the next one is `baseCost * 1.15^owned`.

| # | Bee | Base cost | Honey/sec each |
|---|---|---|---|
| 1 | Worker bee | 15 | 0.1 |
| 2 | Forager | 100 | 1 |
| 3 | Flower patch | 1,100 | 8 |
| 4 | Bumblebee | 12,000 | 47 |
| 5 | Beekeeper | 130,000 | 260 |
| 6 | Honey truck | 1,400,000 | 1,400 |

Upgrades: each generator has three, unlocked at 10, 25, and 50 owned, each doubling that generator's output. Cost is 10x, 100x, and 1,000x the generator's base cost. 18 upgrades in total.

Offline earnings: on return, the player gets `honeyPerSecond * elapsedSeconds` at 100% rate, capped at **12 hours** (so a real overnight run in the video's cold open pays out in full). Shown on a "While you were away" screen with a single collect button when at least 60 seconds have passed. This screen is the most important moment in the game and in the video. Give it the best animation, sound, and haptics in the app. The number counts up, then collect.

Prestige ("New queen"): available once lifetime honey passes 1,000,000,000. Resets honey, generators, and upgrades. Grants royal jelly equal to `floor(sqrt(lifetimeHoney / 1e9))`, minus jelly already granted. Each royal jelly adds 2% to all production, permanently.

Predators and guard bees (added 17.12.2026 from a player's idea; rules in `src/game/predators.ts`). Once the hive has 10 bees, predators come: wasps (10+ bees, steal 5% of banked honey), hornets (50+, kill 5% of the worker bees, at least one), bears (150+, steal 15%). During live play one arrives every 2 to 5 minutes and hovers by the hive for 8 seconds: tap it to shoo it away, otherwise the guard bees try to drive it off, and if they fail it takes what it came for. Guard bees are bought in the shop (base cost 50, `* 1.15^owned`) and make no honey. With `g` guards, a predator of strength `s` (wasp 1, hornet 2, bear 4) is driven off with chance `g / (g + s * (2 + bees / 25))`, at most 95%, so a growing hive needs more guards. While the player is away, raids take `10% * (1 - average guard defense against the honey thieves)` of the offline earnings and never kill bees; the away screen says how much. Stolen honey comes out of `honey` only, never `life`. A new queen resets the guards with the generators. No raids while "While you were away" is on screen.

Tune the numbers if playtesting shows the first ten minutes are slow. The first generator should be affordable within 15 seconds and the second tier within 2 minutes. An overnight return after an evening of play should be a satisfying five-digit number or more.

## Save

One object, and it must stay small. This is a sponsor requirement and the point of the video.

```ts
type Save = {
  v: 1            // schema version
  t: number       // last save, unix seconds
  honey: number
  life: number    // lifetime honey, never resets, never decreases
  gens: number[]  // owned count per generator, length 6
  ups: number     // bitmask of the 18 upgrades
  jelly: number
  queens: number  // prestige count
  guards: number  // guard bees (added 17.12.2026). Missing in older saves: read as 0
}
```

- Serialized size stays under 1,000 bytes. Add a unit test that fails if a maxed-out save exceeds it.
- No settings, no history, no logs in the save. Settings stay local.

## Sync rules

The game is local-first. MMKV is the source of truth during play. Clerk holds a copy so the save follows the player.

- Write to Clerk when the app goes to the background and after a purchase or prestige, throttled to at most one write per 30 seconds. Never write on a timer and never write while the player is away.
- Exception (decided 17.11.): the write on going to the background is not held back by the 30-second throttle, only by a 5-second minimum gap since the last write attempt (fast app switching). It's the write the other device reads, so a purchase seconds before closing the app must not keep the latest progress out of the cloud. Sign-out's last write is never throttled.
- Read from Clerk on sign-in, on cold start, and when the app returns to the foreground (`user.reload()` first, so the iPad sees what the iPhone just wrote).
- Conflict rule: the save with the higher `life` wins. `life` only grows, so this needs no clocks.
- First sign-in on a device with guest progress uses the same rule, then tells the player which save was kept.
- Offline earnings after loading a save from Clerk count from that save's `t`.
- Sign out: one last write to Clerk, then the device starts a fresh guest hive. Signing back in (Apple or Face ID) loads the cloud save and shows "While you were away" since the sign-out. The video's last shot depends on this.
- A failed write (offline, rate limit, anything else) sets a dirty flag and retries on the next trigger with backoff. It never blocks play and never shows an error dialog. A small "not synced yet" indicator in settings is enough.
- If Clerk returns a rate limit during normal play, treat that as a bug in our write frequency and report it.

## Accounts

- The game is fully playable as a guest. Never gate play behind sign-in.
- After the player's first offline collect, offer "Keep your hive safe" with Sign in with Apple.
- After the first sign-in on a device with Face ID, offer once: "Use Face ID next time?" (biometric enrolment, milestone 5).
- Signed out with an enrolled device: the start screen shows "Continue with Face ID" above the other sign-in buttons.
- Settings: sign in or out, sync status, Face ID on/off (revokes the credential, not only the local key), delete account (deletes the Clerk user and the local save, with a confirmation). Account deletion from the app must be allowed in the Clerk Dashboard; give Simon the setting.

## Look and feel

Tiny-family conventions:
- Storybook ink-outline look for everything: background, bees, icons. Cozy, not plastic, no toy-3D render.
- App icon: pale peach or cream gradient background, the hive on a small grass island.
- First-run tips are a dark overlay with a spotlight and a guide character (a queen bee), never inline cards that shift the layout.
- Portrait. The hive screen fits without scrolling on iPhone and iPad. Shop and upgrades open as bottom sheets. If tabs are ever needed, stock `NativeTabs` with a tint only.

Art comes from the image pipeline. Copy `~/Developer/tiny-trade/tools/gen-art.mjs` (+ `lib.mjs`, an art manifest) and keep quality `low`. Ask Simon before any run over ~12 pictures or above low quality. Keep the prompts and first outputs: they appear in the video. Sounds come from Epidemic Sound, with credits in the repo.

## Debug menu

In development builds and in a separate **recording** build profile (same bundle ID, built locally, installed on Simon's devices over the TestFlight build). Never in the App Store build: gate it on a build-time flag (`EXPO_PUBLIC_DEBUG_MENU=1`), not a hidden gesture. It exists so the video can be recorded without faking anything.

- Skip time forward by 1 hour and by 8 hours
- Show the current save as JSON with its byte size, big and readable (this screen is filmed)
- Reset local save
- Force a Clerk write and a Clerk read, with the result shown
- Toggle "naive clock" (see milestone 4)

## Milestones

Stop at the end of each milestone, commit, update `BUILDLOG.md`, and report. Each one ends in a recordable state, and Simon records it before the next one starts.

1. **Playable loop (Tue 17.11.).** Expo project, scene plugin, hive screen, tapping, six generators, upgrades, number formatting. Placeholder art. State in memory only. Unit tests for the game module. Runs in the iOS Simulator (iPhone and iPad).
2. **Local save and offline earnings.** MMKV persistence, the "While you were away" screen, the 12-hour cap, debug menu. Deleting the app loses everything, and that is expected at this stage (the video films it).
3. **Clerk setup and cloud save.** Clerk app via the MCP (see Clerk section), native Apple sign-in, sync rules, sign-out behaviour, settings screen, account deletion. Done when progress made on an iPhone appears on an iPad, and when delete, reinstall, sign in restores the hive. Needs a development build on Simon's real devices.
4. **Clock hardening.** Milestone 2 trusts the device clock, so setting the date forward pays out. Keep that behaviour behind the "naive clock" debug toggle, then fix the default: negative elapsed time pays nothing, the stored time never moves backwards, and the cap always applies. Optional if cheap: compare the device clock with the `iat` of a fresh Clerk session token and pay nothing for time the device claims but the token doesn't; test it before relying on it. This reduces the cheat and does not remove it: a modified app can still write any save. Say so in the report rather than claiming it is solved.
5. **Biometric sign-in.** Enrolment offer after sign-in, "Continue with Face ID" when signed out, Face ID toggle in settings, as in the Clerk section above. Physical iPhone only. Done when: sign out → Continue with Face ID → cloud save loads → "While you were away" since the sign-out. 
6. **Ship-ready polish.** Final art, sound, haptics, prestige, the spotlight tutorial, app icon, splash, iPad layout check. TestFlight "What to Test" text and beta description, a privacy policy URL (Clerk: email and name from Apple, linked to the user, not used for tracking), a public README for the GitHub repo.
7. **Open beta.** Production Clerk instance live (DNS verified), local EAS production build against it, TestFlight to Simon's devices first, then external testing with a public link (Beta App Review). Do not upload, create the App Store Connect record, or open the link without Simon's go.

## Tests

Unit tests for the game module: generator cost curve, production with upgrades and jelly, offline earnings including the cap and a backwards clock, prestige math, save round-trip and size limit, the conflict rule.

## Notes for the video

- The build is recorded for the video's montage. How it works and what the agent does at milestone ends: `CLAUDE.md` → "Recording the build". Keep the terminal readable (big font) and don't print secrets: only the Clerk **publishable** key belongs in the app; never print `.env` contents or any secret key.
- Keep `BUILDLOG.md` in the repo: one short entry per milestone with what was built, how long it took, and every bug worth showing, especially save and sync bugs. Record each bug before fixing it: what happened and how to reproduce it.
- At the end of each work session, write one line in BUILDLOG.md with the current lines of server/backend code (should stay 0) for the final scoreboard.
