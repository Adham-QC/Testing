package com.adham.txanalyzer.data.db

import androidx.room.Database
import androidx.room.RoomDatabase
import androidx.room.TypeConverter
import androidx.room.TypeConverters
import com.adham.txanalyzer.core.model.CardType
import com.adham.txanalyzer.core.model.Direction

/**
 * Enums are stored as their names rather than their ordinals.
 *
 * Ordinals would be smaller but would silently reinterpret every stored row if anyone
 * ever reordered the enum. Names also let the analytics queries read as plain SQL
 * (`direction = 'IN'`), which is worth more than the bytes.
 */
class Converters {

    @TypeConverter
    fun directionToString(value: Direction): String = value.name

    @TypeConverter
    fun stringToDirection(value: String): Direction = Direction.valueOf(value)

    @TypeConverter
    fun cardTypeToString(value: CardType): String = value.name

    @TypeConverter
    fun stringToCardType(value: String): CardType = CardType.valueOf(value)
}

@Database(
    entities = [RawMessageEntity::class, CardEntity::class, TransactionEntity::class],
    version = 1,
    exportSchema = true,
)
@TypeConverters(Converters::class)
abstract class AppDatabase : RoomDatabase() {
    abstract fun rawMessageDao(): RawMessageDao
    abstract fun cardDao(): CardDao
    abstract fun transactionDao(): TransactionDao

    companion object {
        const val NAME: String = "tx-analyzer.db"
    }
}
