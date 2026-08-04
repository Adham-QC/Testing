package com.adham.txanalyzer.data.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Update
import androidx.room.Upsert
import com.adham.txanalyzer.core.model.CardType
import kotlinx.coroutines.flow.Flow

/**
 * The predicate that implements "debit card only".
 *
 * Every figure the dashboard shows passes through this. A transaction counts when its
 * card is classified [CardType.DEBIT], the card is still tracked, and the row has not been
 * excluded by hand. Transactions whose card could not be identified are *not* counted --
 * see [TransactionDao.countUnassigned], which surfaces them so they can be assigned rather
 * than quietly vanishing.
 */
private const val COUNTED = """
    t.isExcluded = 0
    AND c.type = 'DEBIT'
    AND c.isTracked = 1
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

    @Query("SELECT COUNT(*) FROM cards WHERE type = 'UNKNOWN'")
    fun observeUnclassifiedCount(): Flow<Int>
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
        JOIN cards AS c ON t.cardLast4 = c.last4
        WHERE $COUNTED
          AND t.occurredAtMillis >= :fromMillis
          AND t.occurredAtMillis < :untilMillis
        ORDER BY t.occurredAtMillis ASC
        """,
    )
    fun observeCountedBetween(fromMillis: Long, untilMillis: Long): Flow<List<TransactionEntity>>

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
        JOIN cards AS c ON t.cardLast4 = c.last4
        WHERE $COUNTED
          AND t.occurredAtMillis >= :fromMillis
          AND t.occurredAtMillis < :untilMillis
        """,
    )
    fun observeTotals(fromMillis: Long, untilMillis: Long): Flow<FlowTotals>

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
     * Transactions whose card could not be read out of the message.
     *
     * These are invisible to every total, so the dashboard warns about them rather than
     * letting the user believe the numbers are complete.
     */
    @Query("SELECT COUNT(*) FROM transactions WHERE cardLast4 IS NULL AND isExcluded = 0")
    fun observeUnassignedCount(): Flow<Int>

    @Query("SELECT COUNT(*) FROM transactions WHERE cardLast4 IS NULL AND isExcluded = 0")
    suspend fun countUnassigned(): Int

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
