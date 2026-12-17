# Tiny Hive

A small, cozy idle beehive game for iPhone and iPad, built with Expo, with **no backend of its own**: the only service is [Clerk](https://clerk.com) for Sign in with Apple, Face ID sign-in and the cloud save.

Your bees make honey whether or not you're watching. Come back, collect, buy more bees. The island grows with your hive, upgrades decorate it, and a billion honey lets you crown a new queen. Once the hive is established, wasps, hornets and bears come for the honey and the bees: tap them away, or hire guard bees to keep watch.

<p align="center">
  <img src="docs/screenshots/hive.jpg" width="200" alt="A grown hive: a honey-dripping hive on an island full of bees, flowers, market stalls and a honey truck" />
  <img src="docs/screenshots/away.jpg" width="200" alt="While you were away: your bees worked for 5 min and made 31 honey" />
  <img src="docs/screenshots/shop.jpg" width="200" alt="The bee shop: worker bees, foragers, flower patches, bumblebees, beekeepers, honey trucks" />
  <img src="docs/screenshots/queen.jpg" width="200" alt="New queen: start a fresh hive and keep your royal jelly, each one makes all bees 2% faster" />
</p>
<p align="center"><sub>A late-game hive · offline earnings · the bee shop · crowning a new queen</sub></p>

## How the "no backend" works
- **Local-first.** The save lives in MMKV on the device and is the source of truth during play.
- **Cloud save in Clerk user metadata.** The whole save is ~100 bytes (a unit test fails above 1,000) and is written with `user.updateMetadata({ unsafeMetadata: { save } })` when the app goes to the background, after purchases (≤ 1 write per 30 s) and before sign-out.
- **Conflict rule without clocks.** Lifetime honey only grows, so the save with more of it wins. Both saves are first brought forward to "now" with offline earnings, and a device never overwrites a better cloud save.
- **Sign in with Apple** through Clerk's native hook, **Face ID / Touch ID** with Clerk's biometric credentials.
- **Honest about cheating.** `unsafeMetadata` is writable by the client, so a modified app can write any save. The game hardens the clock (a clock set back pays nothing, 12 h cap) but doesn't pretend to be cheat-proof.

Backend lines of code: **0**.

## Run it
```sh
npm install
cp .env.example .env        # add your Clerk publishable key
npx expo run:ios            # development build (Expo Go is not supported)
npm test                    # game logic tests (src/game, pure TypeScript)
```

## Web version
Play in the browser at https://play.galaxies.dev. The web build always plays as a guest and saves in the browser (localStorage): no sign-in, cloud save or Face ID. Files ending in `.web.ts(x)` (`src/state/account`, `cloud`, `src/ui/AppleSignIn`, `FaceId`) replace the Clerk parts, so Clerk never loads on the web and no publishable key is needed.
```sh
npx expo start --web        # develop
npm run deploy:web          # on the server: export, copy to /var/www/play.galaxies.dev, reload Caddy (deploy/Caddyfile)
```

## Layout
- `src/game/`: the game rules, pure TypeScript with unit tests (economy, offline earnings, prestige, predators and guard bees, save format, sync rules, the island world).
- `src/state/`: the store, MMKV, the Clerk sync, sounds, the tutorial.
- `src/app/`, `src/ui/`: Expo Router screens and components.
- `tools/gen-art.mjs` + `tools/art-manifest.json`: the art pipeline and every prompt. `tools/gen-sounds.mjs`: the sounds, synthesized from scratch.

## Credits
Art generated with gpt-image (prompts in `tools/art-manifest.json`). Sounds synthesized by `tools/gen-sounds.mjs`. Built for the video "I Shipped a Game Without a Backend", sponsored by Clerk.
