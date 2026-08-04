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

Nothing in an SMS says whether a card is debit or credit, so classifying your sources is the
one bit of setup the app cannot do for you — the **Cards** screen. Until a source is
classified, its transactions are excluded, and the dashboard says so rather than showing a
confident but incomplete number.

Getting `c` — the *effective* source — right takes two hops:

```sql
JOIN cards AS named ON named.last4 = COALESCE(t.cardLast4, :defaultLast4)
JOIN cards AS c     ON c.last4     = COALESCE(named.aliasOf, named.last4)
```

The first hop covers messages that name no account at all (instant transfers routinely
don't) by falling back to a source you nominate. The second resolves a card to the account
behind it. Both are applied at query time rather than written into the row, so the stored
data stays an honest record of what the message actually said, and changing either setting
retroactively fixes every transaction already imported — no migration, no bulk update.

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
./gradlew :core:test        # 92 tests: parser corpus, amount precision, bucket maths
python3 tools/verify_sql.py # the analytics SQL, against data shaped like real messages
```

`verify_sql.py` exists because the queries that produce every figure in the app cannot run
without an Android SDK. It checks the things most worth being sure of — the credit card
never reaching a total, instant transfers counting only once a source is nominated, manual
exclusions and untracking taking effect. It copies the SQL rather than importing it, so it
is a safety net, not a substitute for Room DAO tests.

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

- **`:core` is verified** — 92 tests pass, and the analytics SQL passes `verify_sql.py`.
- **The parser is calibrated against real SAIB messages, in English.** Sixteen real alerts
  are in the corpus. Calibrating against them found four defects worth knowing about, all
  fixed: credit-card purchases were being booked as *income* (the card is branded "Credit
  Titanium Card", and the guard against reading the brand as a direction only looked one
  word ahead); `EGP140.00` was not recognised as a currency because there is no word
  boundary between `P` and `1`; outgoing InstaPay transfers did not parse at all, having no
  debit verb in them; and five-digit account tails masked as `xx10240` were dropped.
- **Arabic message formats are not calibrated.** Every sample was English. The Arabic
  patterns are best-effort and untested against anything real.
- **`:app` has never been compiled.** It was written in an environment whose network policy
  blocks `dl.google.com` and `maven.google.com`, so no Android SDK could be installed and no
  AndroidX dependency could be resolved. Expect to fix a few things on the first real build.
  The versions in `gradle/libs.versions.toml` are marked according to whether they were
  actually resolution-checked; the Maven Central ones were, the Google-hosted ones could not
  be.
- **A card and its account arrive as two entries; link them.** Salary credits quote the
  account tail, purchases quote the card tail, but they are one pot of money. The Cards
  screen has a "same account as" control — link the account to the card and it inherits the
  card's classification, so you set things up once instead of twice. Leaving them unlinked
  and classifying only one silently drops the other's transactions from every total.
- Transaction time is the SMS arrival time. Banks send within seconds, and parsing dates out
  of message bodies would be wrong more often than this is.
- No categories, budgets or export yet — v1 is totals and trends.
