"""Check the analytics SQL against SQLite, using data shaped like the real SAIB messages.

    python3 tools/verify_sql.py

Why this exists: the queries in `TransactionDao` decide every figure the app reports, and
they cannot be run without an Android SDK -- which the environment this project was written
in could not install. The SQL itself is plain SQLite, so its validity and its semantics can
be checked with nothing but Python.

**Caveat worth taking seriously:** the SQL below is *copied* from `Daos.kt`, not imported
from it. This file can therefore pass while the real DAO is broken. It is a safety net for
the logic, not a substitute for the Room DAO tests that belong in
`app/src/test/` once the app builds. If you change a query in `Daos.kt`, change it here too.
"""
import sqlite3

SCHEMA = """
CREATE TABLE cards (
  last4 TEXT PRIMARY KEY NOT NULL,
  label TEXT,
  type TEXT NOT NULL,
  isTracked INTEGER NOT NULL,
  isDefault INTEGER NOT NULL,
  aliasOf TEXT,
  firstSeenAtMillis INTEGER NOT NULL
);
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rawMessageId INTEGER NOT NULL,
  amountMinor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  direction TEXT NOT NULL,
  cardLast4 TEXT,
  merchant TEXT,
  balanceAfterMinor INTEGER,
  occurredAtMillis INTEGER NOT NULL,
  ruleId TEXT NOT NULL,
  isExcluded INTEGER NOT NULL
);
"""

COUNTED = """
    t.isExcluded = 0
    AND c.type = 'DEBIT'
    AND c.isTracked = 1
"""
JOIN_SOURCE = """
    JOIN cards AS named ON named.last4 = COALESCE(t.cardLast4, :defaultLast4)
    JOIN cards AS c ON c.last4 = COALESCE(named.aliasOf, named.last4)
"""

TOTALS = f"""
        SELECT
          COALESCE(SUM(CASE WHEN t.direction = 'IN'  THEN t.amountMinor ELSE 0 END), 0) AS incomeMinor,
          COALESCE(SUM(CASE WHEN t.direction = 'OUT' THEN t.amountMinor ELSE 0 END), 0) AS expenseMinor,
          COUNT(*) AS transactionCount
        FROM transactions AS t
        {JOIN_SOURCE}
        WHERE {COUNTED}
          AND t.occurredAtMillis >= :fromMillis
          AND t.occurredAtMillis < :untilMillis
"""

COUNTED_BETWEEN = f"""
        SELECT t.* FROM transactions AS t
        {JOIN_SOURCE}
        WHERE {COUNTED}
          AND t.occurredAtMillis >= :fromMillis
          AND t.occurredAtMillis < :untilMillis
        ORDER BY t.occurredAtMillis ASC
"""

UNASSIGNED = """
        SELECT COUNT(*) FROM transactions
        WHERE cardLast4 IS NULL AND isExcluded = 0 AND :defaultLast4 IS NULL
"""

db = sqlite3.connect(":memory:")
db.executescript(SCHEMA)

UNCLASSIFIED = """
        SELECT COUNT(*) FROM cards WHERE type = 'UNKNOWN' AND aliasOf IS NULL
"""

# The three identifiers the real messages reveal. 0949 is the debit card belonging to
# account 10240 -- one account, two names -- so 10240 is linked to it and inherits its
# classification. Only 0949 and the credit card are independent sources.
db.executemany(
    "INSERT INTO cards VALUES (?,?,?,?,?,?,?)",
    [
        ("0949", "Debit Titanium", "DEBIT", 1, 0, None, 0),
        ("10240", "Salary account", "UNKNOWN", 1, 0, "0949", 0),
        ("7788", "Credit Titanium", "CREDIT", 1, 0, None, 0),
    ],
)

# Card purchases from the sample file, in piastres.
PURCHASES = [2453, 2450, 500, 2350, 2450, 7000, 100500, 2350, 20000, 66000, 49000]
rows = [(1, amt, "EGP", "OUT", "0949", "Uber", None, 1000 + i, "generic-debit-kw-amt-cur", 0)
        for i, amt in enumerate(PURCHASES)]
rows.append((1, 3_000_000, "EGP", "IN", "10240", None, 3_576_345, 900, "generic-credit-kw-cur-amt", 0))
# InstaPay: no account named at all.
rows.append((1, 14_000, "EGP", "IN", None, None, None, 1100, "generic-credit-kw-cur-amt", 0))
rows.append((1, 5_000, "EGP", "IN", None, None, None, 1101, "generic-credit-kw-cur-amt", 0))
rows.append((1, 10_600, "EGP", "OUT", None, None, None, 1102, "generic-debit-kw-cur-amt", 0))
rows.append((1, 25_001, "EGP", "OUT", None, None, None, 1103, "generic-debit-kw-cur-amt", 0))
# Credit card purchase.
rows.append((1, 32_000, "EGP", "OUT", "7788", "CARREFOUR", None, 1104, "generic-debit-kw-amt-cur", 0))
db.executemany(
    "INSERT INTO transactions (rawMessageId,amountMinor,currency,direction,cardLast4,"
    "merchant,balanceAfterMinor,occurredAtMillis,ruleId,isExcluded) VALUES (?,?,?,?,?,?,?,?,?,?)",
    rows,
)

WINDOW = {"fromMillis": 0, "untilMillis": 10_000}
failures = []


def check(label, actual, expected):
    ok = actual == expected
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {actual}" + ("" if ok else f"  (expected {expected})"))
    if not ok:
        failures.append(label)


def totals(default):
    return db.execute(TOTALS, {**WINDOW, "defaultLast4": default}).fetchone()


print("=== The linked account inherits the card's classification ===")
# 10240 is UNKNOWN in its own right. If the link were not resolved, the salary paid into
# it would be excluded and the user's income would read as zero.
inc, exp, cnt = totals(None)
check("salary counted through the link", inc, 3_000_000)
check("linked account raises no 'unclassified' nag", db.execute(UNCLASSIFIED).fetchone()[0], 0)

print("\n=== No default source configured ===")
check("expense", exp, sum(PURCHASES))
check("counted rows", cnt, len(PURCHASES) + 1)
check(
    "unassigned reported",
    db.execute(UNASSIGNED, {"defaultLast4": None}).fetchone()[0],
    4,
)

print("\n=== Default source = the salary account (itself a linked name) ===")
# Nominating the *linked* name must work too: it resolves to 0949 before the debit test.
inc, exp, cnt = totals("10240")
check("income picks up incoming InstaPay", inc, 3_000_000 + 14_000 + 5_000)
check("expense picks up outgoing InstaPay", exp, sum(PURCHASES) + 10_600 + 25_001)
check("counted rows", cnt, len(PURCHASES) + 1 + 4)
check(
    "unassigned now zero",
    db.execute(UNASSIGNED, {"defaultLast4": "10240"}).fetchone()[0],
    0,
)

print("\n=== The credit card must never appear ===")
series = db.execute(COUNTED_BETWEEN, {**WINDOW, "defaultLast4": "10240"}).fetchall()
check("credit card rows in series", sum(1 for r in series if r[5] == "7788"), 0)
check("32000 never counted", sum(1 for r in series if r[2] == 32_000), 0)

print("\n=== Excluding a row by hand removes it ===")
db.execute("UPDATE transactions SET isExcluded = 1 WHERE amountMinor = 100500")
_, exp, _ = totals("10240")
check("expense drops the excluded ATM withdrawal", exp, sum(PURCHASES) - 100_500 + 10_600 + 25_001)
db.execute("UPDATE transactions SET isExcluded = 0 WHERE amountMinor = 100500")

print("\n=== Untracking the card empties the account entirely ===")
# Everything routes to 0949: purchases name it, the salary reaches it through the link,
# and the unnamed transfers reach it through the default. Untracking it therefore zeroes
# all three. Anything less would be incoherent -- there would be no account left for the
# survivors to belong to.
db.execute("UPDATE cards SET isTracked = 0 WHERE last4 = '0949'")
inc, exp, cnt = totals("10240")
check("no spending survives", exp, 0)
check("no income survives", inc, 0)
check("nothing counted at all", cnt, 0)
db.execute("UPDATE cards SET isTracked = 1 WHERE last4 = '0949'")

print("\n=== Unlinking splits them back into two independent sources ===")
db.execute("UPDATE cards SET aliasOf = NULL WHERE last4 = '10240'")
inc, exp, _ = totals("10240")
# 10240 reverts to UNKNOWN, so the salary paid into it -- and the transfers defaulted to
# it -- stop counting until it is classified in its own right.
check("salary and transfers drop out", inc, 0)
check("card spending is unaffected", exp, sum(PURCHASES))
check("and 10240 is nagged about again", db.execute(UNCLASSIFIED).fetchone()[0], 1)

print()
if failures:
    print(f"{len(failures)} FAILED: {failures}")
    raise SystemExit(1)
print("All SQL checks passed.")
