package com.adham.txanalyzer.data.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import androidx.room.Update
import androidx.room.Upsert
import com.adham.txanalyzer.core.model.CardType
import kotlinx.coroutines.flow.Flow

/**
 * The predicate that implements "debit card only".
 *
 * Every figure the dashboard shows passes through this. A transaction counts when its
 * source is classified [CardType.DEBIT], the source is still tracked, and the row has not
 * been excluded by hand.
 */
private const val COUNTED = """
    t.isExcluded = 0
    AND c.type = 'DEBIT'
    AND c.isTracked = 1
"""

/**
 * Resolves a transaction to its money source, falling back to the default when the message
 * named no account.
 *
 * The fallback is applied at query time rather than written into the row, for two reasons:
 * the stored data stays an honest record of what the message actually said, and choosing a
 * default later retroactively fixes every transaction already imported, with no migration
 * and no bulk update.
 *
 * When no default is configured, `:defaultLast4` is null, the join finds nothing, and
 * unidentified transactions stay out of the totals -- with
 * [TransactionDao.observeUnassignedCount] reporting them so the gap is visible.
 *
 * The second hop resolves [CardEntity.aliasOf]: a debit card and the account behind it are
 * one pot of money under two identifiers, so whichever name the message quoted, the
 * classification and tracking of the *linked* source is what decides whether the row
 * counts. `c` is therefore always the effective source, and [COUNTED] needs no changes.
 */
private const val JOIN_SOURCE = """
    JOIN cards AS named ON named.last4 = COALESCE(t.cardLast4, :defaultLast4)
    JOIN cards AS c ON c.last4 = COALESCE(named.aliasOf, named.last4)
"""

@Dao
interface RawMessageDao {

    /**
     * Returns the new row id, or -1 when the unique `(sender, bodyHash, receivedAtMillis)`
     * index rejects it as a duplicate. Callers treat -1 as "already ingested".
     */
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIgnoringDuplicates(message: RawMessageEntity): Long

    @Query("SELECT * FROM raw_messages WHERE parsed = 0 ORDER BY receivedAtMillis DESC LIMIT :limit")
    fun observeUnparsed(limit: Int): Flow<List<RawMessageEntity>>

    @Query("SELECT COUNT(*) FROM raw_messages WHERE parsed = 0")
    fun observeUnparsedCount(): Flow<Int>

    /** One-shot snapshot for the re-parse repair pass, as opposed to the observable above. */
    @Query("SELECT * FROM raw_messages WHERE parsed = 0 ORDER BY receivedAtMillis ASC")
    suspend fun allUnparsed(): List<RawMessageEntity>

    @Query("UPDATE raw_messages SET parsed = 1 WHERE id = :id")
    suspend fun markParsed(id: Long)

    @Query("SELECT COUNT(*) FROM raw_messages")
    suspend fun count(): Int

    @Query("SELECT * FROM raw_messages WHERE id = :id")
    suspend fun byId(id: Long): RawMessageEntity?

    @Query("DELETE FROM raw_messages")
    suspend fun deleteAll()
}

@Dao
interface CardDao {

    @Upsert
    suspend fun upsert(card: CardEntity)

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIfAbsent(card: CardEntity): Long

    @Update
    suspend fun update(card: CardEntity)

    @Query("SELECT * FROM cards ORDER BY type, last4")
    fun observeAll(): Flow<List<CardEntity>>

    @Query("SELECT * FROM cards WHERE last4 = :last4")
    suspend fun byLast4(last4: String): CardEntity?

    /**
     * Sources still needing a debit/credit decision.
     *
     * Linked names are skipped: they inherit whatever the source they point at is set to,
     * so nagging about them would be asking for a decision that has no effect.
     */
    @Query("SELECT COUNT(*) FROM cards WHERE type = 'UNKNOWN' AND aliasOf IS NULL")
    fun observeUnclassifiedCount(): Flow<Int>

    @Query("SELECT last4 FROM cards WHERE isDefault = 1 LIMIT 1")
    fun observeDefaultLast4(): Flow<String?>

    @Query("UPDATE cards SET isDefault = 0")
    suspend fun clearDefaults()

    @Query("UPDATE cards SET isDefault = 1 WHERE last4 = :last4")
    suspend fun markDefault(last4: String)

    /**
     * Moves the default to [last4]. Atomic, so there is never a moment with two defaults
     * (which would make `LIMIT 1` above pick one arbitrarily) or none.
     */
    @Transaction
    suspend fun makeDefault(last4: String) {
        clearDefaults()
        markDefault(last4)
    }

    @Query("UPDATE cards SET aliasOf = :aliasOf WHERE last4 = :last4")
    suspend fun setAliasOf(last4: String, aliasOf: String?)

    /** Anything already pointing at [last4], used to reject chains of links. */
    @Query("SELECT COUNT(*) FROM cards WHERE aliasOf = :last4")
    suspend fun countLinksTo(last4: String): Int
}

@Dao
interface TransactionDao {

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertIgnoringDuplicates(transaction: TransactionEntity): Long

    @Update
    suspend fun update(transaction: TransactionEntity)

    @Query("SELECT * FROM transactions WHERE id = :id")
    suspend fun byId(id: Long): TransactionEntity?

    /**
     * Counted transactions in a half-open time range, for the chart series.
     *
     * The range is half-open so that consecutive buckets cannot double count the instant
     * on their shared boundary.
     */
    @Query(
        """
        SELECT t.* FROM transactions AS t
        $JOIN_SOURCE
        WHERE $COUNTED
          AND t.occurredAtMillis >= :fromMillis
          AND t.occurredAtMillis < :untilMillis
        ORDER BY t.occurredAtMillis ASC
        """,
    )
    fun observeCountedBetween(
        fromMillis: Long,
        untilMillis: Long,
        defaultLast4: String?,
    ): Flow<List<TransactionEntity>>

    /**
     * Headline totals, computed in SQL because this runs over the entire history on every
     * dashboard refresh.
     */
    @Query(
        """
        SELECT
          COALESCE(SUM(CASE WHEN t.direction = 'IN'  THEN t.amountMinor ELSE 0 END), 0) AS incomeMinor,
          COALESCE(SUM(CASE WHEN t.direction = 'OUT' THEN t.amountMinor ELSE 0 END), 0) AS expenseMinor,
          COUNT(*) AS transactionCount
        FROM transactions AS t
        $JOIN_SOURCE
        WHERE $COUNTED
          AND t.occurredAtMillis >= :fromMillis
          AND t.occurredAtMillis < :untilMillis
        """,
    )
    fun observeTotals(
        fromMillis: Long,
        untilMillis: Long,
        defaultLast4: String?,
    ): Flow<FlowTotals>

    /**
     * Everything, counted or not, for the browsable list. Ordered newest first because
     * that is the order a person looks for a transaction they half remember.
     */
    @Query(
        """
        SELECT * FROM transactions
        WHERE (:query = '' OR merchant LIKE '%' || :query || '%' OR cardLast4 LIKE '%' || :query || '%')
        ORDER BY occurredAtMillis DESC
        LIMIT :limit
        """,
    )
    fun observeRecent(query: String, limit: Int): Flow<List<TransactionEntity>>

    /**
     * Transactions the message gave no account for, and that no default is covering.
     *
     * These are invisible to every total, so the dashboard warns about them rather than
     * letting the user believe the numbers are complete. Once a default source is chosen
     * the `:defaultLast4 IS NULL` clause makes this zero, because they are being counted.
     */
    @Query(
        """
        SELECT COUNT(*) FROM transactions
        WHERE cardLast4 IS NULL AND isExcluded = 0 AND :defaultLast4 IS NULL
        """,
    )
    fun observeUnassignedCount(defaultLast4: String?): Flow<Int>

    @Query("SELECT MIN(occurredAtMillis) FROM transactions")
    suspend fun earliestOccurredAtMillis(): Long?

    @Query("DELETE FROM transactions")
    suspend fun deleteAll()
}

/** Projection for [TransactionDao.observeTotals]. */
data class FlowTotals(
    val incomeMinor: Long,
    val expenseMinor: Long,
    val transactionCount: Int,
)
