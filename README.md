# Langkah

Langkah is a friendly step-race app for Solana Mobile (Seeker), built for the Long Tail hackathon (Seeker Mobile Apps track). A group of friends agrees on a race period and a small SOL stake per person. During the race, each member's phone pedometer counts their steps, and each member posts their daily step total to Solana as a Memo transaction. A live leaderboard rebuilds the standings from those on-chain memos and shows the pot's value in Indonesian Rupiah (IDR) using CoinGecko prices. When the race ends, each non-winner signs a wallet-to-wallet SOL transfer of the stake directly to the winner. There is no custodian, no custom Solana program, and no backend server.

## Download the APK

**[Download Langkah v1.0 — demo APK (langkah.apk)](https://github.com/dhifanka441/langkah/releases/download/v1.0/langkah.apk)**

The v1.0 release is the installable devnet demo APK (release build, package `com.anonymous.langkah`, 54,275,217 bytes). Install it on an Android device, connect a Solana mobile wallet via Mobile Wallet Adapter, and run create → join → post steps → settle on devnet.

> The APK binary is attached to the [v1.0 release](https://github.com/dhifanka441/langkah/releases/tag/v1.0) as `langkah.apk` and verified (54,275,217 bytes) — the direct download link above installs it. You can also build the APK from source with the steps under [Build the APK](#build-the-apk).

## How a race works

1. **Create** — One person creates the race on the Create screen: group name, their display name, stake per member (in SOL), and the race length in days (start and end dates are derived from that). Creating posts a `create` memo (see [Architecture](#architecture)). The creator's wallet address becomes the group's **board address**.
2. **Invite** — The race screen shows an invite QR code. The QR encodes the group id, board address, group name, stake, and start/end dates — everything a joining phone needs to find the group.
3. **Join** — Friends join from the Join screen by scanning the QR code with the camera (`expo-camera`) or by pasting the invite text. Joining posts a `join` memo that references the board address.
4. **Post steps daily** — During the race, each member opens the race screen and posts today's steps. The count comes from the phone's real step sensor (see below), and posting sends a `steps` memo with that member's cumulative step total for that date.
5. **Leaderboard from chain** — Anyone viewing the race rebuilds the standings by reading the board address's recent transactions from the Solana RPC and parsing the Langkah memos in them. The pot card shows the combined stakes in SOL and their value in IDR from CoinGecko prices.
6. **Settlement** — After the end date, the race screen shows the final standings. Each non-winner taps **"Sign & pay stake"** and signs a System Program SOL transfer of the stake to the winner via Mobile Wallet Adapter, with a `settle` memo attached. The winner can see who has paid, because the settle memos appear on the board.

## Screenshots

_UI preview — rendered from the approved Langkah design mockup, not device captures._

| Live race & leaderboard | Join a race & stake | Settlement |
| --- | --- | --- |
| ![Race screen — live standings and pot valued in IDR](docs/screenshots/01-race.png) | ![Join screen — QR invite and stake](docs/screenshots/02-join.png) | ![Settlement screen — winner and stake payment](docs/screenshots/03-settle.png) |

## Screens

- **Home** — Today's steps from the pedometer, wallet status, your races, and entry points to create or join a race.
- **Race** — Pot card (stake total valued in IDR), live standings during the race and final standings after it, posting today's steps, settlement, and the invite QR.
- **Create** — The race creation form.
- **Join** — QR scan or paste-invite joining.
- **Wallet** and **Settings** — The tabs from the Solana Mobile template (wallet account/activity, cluster settings).

## Setup & run

### Prerequisites

- Node.js and npm
- Android Studio / Android SDK and a JDK for native Android builds (this is a development-client app with native modules, not an Expo Go app)
- A Solana mobile wallet on the device/emulator (for example the Seeker wallet) to connect and sign
- Steps require a device with a step sensor; on Android the app requests the `ACTIVITY_RECOGNITION` permission

**Connecting a wallet:** Langkah runs on Solana **devnet**, so set the wallet to devnet before connecting (in Phantom: Settings → Testnet Mode → **Solana Devnet**). If a connect attempt stalls with Phantom, fully close the Phantom app first and then tap Connect again — Phantom only starts its Mobile Wallet Adapter endpoint on a cold start, so a long-running Phantom process may not answer a new session request.

### Install

```bash
npm install
```

### Environment (optional)

There is nothing required to configure. In particular, **no API key exists anywhere in the app or this repository** — prices come from the keyless CoinGecko public API and the wallet talks to Solana devnet by default.

An optional `.env` file can override the CoinGecko base URL. Copy `.env.example` and adjust the single variable it documents:

```bash
cp .env.example .env
```

```dotenv
# Optional: base URL of the CoinGecko API used for SOL price lookups.
EXPO_PUBLIC_COINGECKO_BASE_URL=https://api.coingecko.com/api/v3
```

The cluster (Solana devnet by default) is switchable in the app's Settings tab.

### Run in development

```bash
npx expo start
```

or build and run the Android development client directly:

```bash
npx expo run:android
```

### Build the APK

Build the **release** variant — it is the self-contained, installable build (the JavaScript bundle is embedded and the app boots straight into Langkah). A debug build of this template instead boots into the Expo development launcher and needs a running Metro server, so it is only useful during development.

Generic steps:

```bash
npm install
npx expo prebuild
cd android && ./gradlew assembleRelease
```

The resulting APK is written to `android/app/build/outputs/apk/release/app-release.apk` (the release build type is signed with the project's debug keystore in this template, so it installs directly).

The v1.0 APK attached to this repository's release was built locally this way; the exact working recipe used in the development environment for this project (toolchain setup and the Gradle invocation that succeeded) is documented in the project feasibility report, which lives outside this repository.

## How CoinGecko API is used

Langkah uses exactly one CoinGecko endpoint, called directly from inside the app:

```
GET /api/v3/simple/price?ids=solana&vs_currencies=idr,usd
```

- **Keyless.** This is the CoinGecko public API with no API key — no key is requested, stored, or bundled.
- **Currencies.** The response gives the SOL price in IDR and USD. IDR is the primary display currency; the app formats it as Rupiah (for example, `Rp 220.000`).
- **What it values.** The stake per member and the total pot (stake × members) on the race screen, so a group racing for a small SOL stake can see what the pot is worth in Rupiah.
- **Caching.** The price is fetched with React Query with a short cache (60-second stale time, with retries), so opening screens repeatedly does not hammer the API.
- **Attribution.** Wherever a CoinGecko-derived value appears, the app shows the attribution "Valued with CoinGecko prices · Data by CoinGecko" (see also the [attribution note](#coingecko-attribution) below).
- **Failure behaviour.** If the price request fails, the race screen says the CoinGecko price is unavailable and shows the pot again after the next successful fetch; the race itself does not depend on the price.

## How Solana Mobile is used

- **Official template.** Langkah is scaffolded from the official Solana Mobile template `expo-kit-wallet` (`npx solana-mobile@latest create langkah -t expo-kit-wallet`): Expo 58 / React Native 0.88, Solana Kit, and Mobile Wallet Adapter via `@wallet-ui/react-native-kit`.
- **Mobile Wallet Adapter (MWA).** All wallet interaction goes through MWA: connecting the wallet, and signing and sending every Langkah transaction — the create, join, steps, and settle memos, and the settlement SOL transfer. Each transaction is built with Solana Kit, the app checks the wallet can pay the transaction fee, and the wallet app prompts the user to approve.
- **Cluster.** Solana devnet by default (switchable in Settings).
- **Pedometer — the phone-only sensor.** Step counts come from the phone's real step sensor via the `Pedometer` API in `expo-sensors` (with the Android `ACTIVITY_RECOGNITION` permission). The app reads today's count with `Pedometer.getStepCountAsync(startOfToday, now)`, keeps a `watchStepCount` subscription running as a fallback/refresh source, and refreshes periodically. This only makes sense on a phone the user actually carries, which is the point of the app.
- **Camera QR join.** Joining by QR code uses the phone camera via `expo-camera`; the invite QR is rendered with `react-native-qrcode-svg`. Pasting the invite text is offered as an alternative.

## Architecture

### Serverless design

There is no backend server, database, or custom Solana program. Shared race state lives on Solana itself, in Memo program transactions; each phone keeps only its own local list of groups it belongs to and rebuilds everything else from chain data.

### The board address

The group creator's wallet address is the group's **board address**. Every group event is a Solana Memo transaction that also references the board address:

- The memo instruction carries the JSON payload.
- When the sender is not the board, a zero-lamport SOL transfer to the board address rides along in the same transaction, so the board address appears as an account of the transaction and the transaction shows up in the board's history.
- Settlement transfers the real stake to the winner, tags the board with a zero-lamport transfer when needed so the payment is visible on the board, and attaches the settle memo.

### Rebuilding the leaderboard

To show a race, the app:

1. Calls `getSignaturesForAddress` on the board address via the cluster RPC (devnet by default) for its most recent transactions (limit 100).
2. Fetches each transaction with `getTransaction` (`jsonParsed` encoding).
3. Extracts instructions from the Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) and parses payloads that match the Langkah format (`app: "langkah"`, `v: 1`).
4. Reduces the payloads for the group into standings, a winner, and the set of recorded settlement payments.

### Memo protocol

All payloads are JSON with `"app": "langkah"` and `"v": 1`. The four event types are:

**`create`** — posted by the creator; defines the race.

```json
{"app":"langkah","v":1,"type":"create","group":"<id>","name":"Morning Walkers","stake":0.01,"days":7,"start":"2026-12-05","end":"2026-12-11","creator":"Dodi"}
```

**`join`** — posted by each joining member.

```json
{"app":"langkah","v":1,"type":"join","group":"<id>","name":"Dodi"}
```

**`steps`** — a member's cumulative step total for one date.

```json
{"app":"langkah","v":1,"type":"steps","group":"<id>","steps":8432,"date":"2026-12-07"}
```

**`settle`** — attached to the settlement transfer from a non-winner to the winner.

```json
{"app":"langkah","v":1,"type":"settle","group":"<id>","to":"<winner wallet address>","amount":0.01}
```

The invite shared by QR code or pasted text is a separate, off-chain JSON payload of type `"invite"` carrying the group id, board address, name, stake, days, start/end dates, and creator name.

### The steps rule

A `steps` memo reports the member's **cumulative step total for that date** — not a race-to-date total. For each member and each race date, the **latest report for that date wins** (so re-posting later in the day replaces the earlier post for that day). A member's race total is the **sum of their per-day values over the race period**. Reports for dates outside the race period are ignored, and steps from a wallet count only if that wallet has joined the group (the creator is a member from creation).

## Honest limitations

- **Steps are self-reported by each member's own phone.** This is a friend-group trust model, like a social bet: the app reads what the phone's sensor reports and posts it, but it cannot verify that a phone wasn't shaken, or carried by someone else, to inflate a count.
- **No escrow — settlement is honour-based.** Stakes are never deposited or held by the app. At the end, paying is a signed transfer that each non-winner chooses to make; the app records who has paid (from the settle memos on the board) but cannot compel anyone to pay.
- **Devnet funds have no real value.** The app runs on Solana devnet by default, so the SOL staked and transferred is devnet SOL.
- **The board view is a window, not an archive.** The leaderboard is rebuilt from the board address's most recent 100 transactions. An extremely busy board wallet could push old race memos out of that window, in which case older events for a race would no longer be seen.
- **Step history depends on the device sensor.** What the app can show is what the device's step counter reports. In the worst case, an Android step counter counts since the last reboot, and history queries can be unavailable on some devices — the app then falls back to accumulating live watch events for the session, and in all cases it shows what the sensor reports rather than an invented number.

## CoinGecko attribution

SOL prices in this app are provided by the CoinGecko public API. The app displays "Data by CoinGecko" / "valued with CoinGecko prices" wherever a CoinGecko-derived value appears. CoinGecko is a trademark of its respective owner; this project is not affiliated with or endorsed by CoinGecko.
