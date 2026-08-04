# Debit Analyzer

An Android app that reads the SMS your bank sends, extracts every transaction, and reports
what came in and what went out — daily, weekly and monthly. Only your **debit** card counts
towards the totals; the other card is captured and browsable but never included.

Everything stays on the phone. The app declares **no `INTERNET` permission at all**, so the
guarantee is enforced by the operating system rather than by a promise in a privacy policy.

---

## Why Android only

iOS has no public API that lets an app read other apps' notifications or messages. There is
no version of this app that can work on an iPhone. This is a hard platform constraint, not
a scoping decision.

---

## How it works

```
bank SMS ──► capture ──► parse ──► encrypted store ──► analytics ──► UI
             (live +     (rule     (Room +             (buckets,
              backfill)   driven)   SQLCipher)          totals)
```

**Capture.** `SmsBroadcastReceiver` catches messages as they arrive, reassembling multipart
PDUs first — Arabic alerts are almost always split, and parsing a fragment yields a wrong
amount. `SmsInboxImporter` reads the phone's existing SMS inbox, which is what makes the app
useful on day one instead of three months later.

**Parse.** Rules are declarative data, not code. Each rule locates the amount and asserts a
direction; card number, closing balance and merchant are pulled out by shared extractors.
Messages no rule matched are kept and listed in Settings so they can be turned into rules.

**Store.** Room over SQLCipher, keyed from the device's hardware keystore. A unique index on
`(sender, bodyHash, receivedAtMillis)` is what stops the live receiver and the importer from
double-counting the same message.

**Analyse.** Headline totals are computed in SQL; the chart series is built in Kotlin so that
empty buckets survive (a quiet week should show as a gap, not vanish).

### The "debit only" rule

One SQL predicate implements it, in `Daos.kt`:

```sql
t.isExcluded = 0 AND c.type = 'DEBIT' AND c.isTracked = 1
```

Nothing in an SMS says whether a card is debit or credit, so classifying your two cards is
the one bit of setup the app cannot do for you — the **Cards** screen. Until a card is
classified, its transactions are excluded, and the dashboard says so rather than showing a
confident but incomplete number.

---

## Project layout

| Module | What it is | Builds without the Android SDK |
|---|---|---|
| `:core` | Pure Kotlin/JVM. Parser, money handling, bucket maths, aggregation. | **Yes** |
| `:app`  | Android. Room, capture, Compose UI, DI. | No |

`:core` holds everything that decides whether your numbers are right, with no Android
dependency, so it is testable with nothing but a JDK. `settings.gradle.kts` includes `:app`
only when an SDK is present, so `./gradlew :core:test` works anywhere.

---

## Building

```bash
# Logic tests — JDK only, no Android SDK needed.
./gradlew :core:test

# The app. Needs an Android SDK; point ANDROID_HOME at it or write local.properties.
echo "sdk.dir=/path/to/Android/sdk" > local.properties
./gradlew :app:assembleDebug
./gradlew :app:installDebug
```

Release builds are signed with the debug key — this is a sideloaded app for one phone, not
a store listing.

---

## Verifying it works

**Logic**, on any machine:

```bash
./gradlew :core:test     # 81 tests: parser corpus, amount precision, bucket maths
```

The parser corpus in `core/src/test/kotlin/.../SmsTransactionParserTest.kt` covers the cases
that actually go wrong: `debit card` vs `credit card` wording flipping the sign, the closing
balance being mistaken for the transaction amount, OTP and declined-transaction messages
being counted as spending, and Arabic-Indic digits.

**End to end**, on an emulator, without waiting for a real SMS:

```bash
./gradlew :app:installDebug
adb emu sms send CIB "Purchase of EGP 250.00 on card **1234 at CARREFOUR. Balance EGP 5,000.00"
adb emu sms send CIB "Salary EGP 20,000.00 credited to card **1234. Balance EGP 25,000.00"
```

Then check: both appear under **Activity**; **Cards** shows `1234` as *Not set* and the
dashboard warns that it is not being counted; mark it **Debit** and the overview shows
20,000 in, 250 out, net +19,750; switch it to **Credit** and both drop out of the totals.

**Backfill**: seed the emulator inbox *before* granting the permission, then grant it — the
history imports, and re-running the import from Settings adds nothing.

---

## Adding support for a message your bank sends

1. Open **Settings → Unrecognised messages** and copy the text.
2. Add the message to the corpus in `SmsTransactionParserTest` with the numbers it should
   produce. Watch it fail.
3. Add a `ParseRule` to `ParseRules.DEFAULT` until it passes.
4. In the app, **Settings → Retry unrecognised** re-runs the parser over stored messages, so
   your history repairs itself rather than only new messages benefiting.

---

## Status and known gaps

- **`:core` is verified** — 81 tests pass.
- **`:app` has never been compiled.** It was written in an environment whose network policy
  blocks `dl.google.com` and `maven.google.com`, so no Android SDK could be installed and no
  AndroidX dependency could be resolved. Expect to fix a few things on the first real build.
  The versions in `gradle/libs.versions.toml` are marked according to whether they were
  actually resolution-checked; the Maven Central ones were, the Google-hosted ones could not
  be.
- **Parser accuracy against your bank is unproven.** The corpus proves the logic is right,
  not that the rules match the exact wording CIB or NBE use. Install it, check
  **Settings → Unrecognised messages**, and the rules can be tightened against real text.
- Transaction time is the SMS arrival time. Banks send within seconds, and parsing dates out
  of message bodies would be wrong more often than this is.
- No categories, budgets or export yet — v1 is totals and trends.
