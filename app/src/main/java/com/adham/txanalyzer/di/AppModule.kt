package com.adham.txanalyzer.di

import android.content.Context
import androidx.room.Room
import com.adham.txanalyzer.core.parse.SmsTransactionParser
import com.adham.txanalyzer.data.db.AppDatabase
import com.adham.txanalyzer.data.db.CardDao
import com.adham.txanalyzer.data.db.DatabasePassphrase
import com.adham.txanalyzer.data.db.RawMessageDao
import com.adham.txanalyzer.data.db.TransactionDao
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import net.zetetic.database.sqlcipher.SupportOpenHelperFactory

@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    @Provides
    @Singleton
    fun provideDatabase(
        @ApplicationContext context: Context,
        passphrase: DatabasePassphrase,
    ): AppDatabase {
        // SQLCipher ships its own SQLite build as a native library; it has to be loaded
        // before the first database open or the support factory has nothing to bind to.
        System.loadLibrary("sqlcipher")

        return Room.databaseBuilder(context, AppDatabase::class.java, AppDatabase.NAME)
            .openHelperFactory(SupportOpenHelperFactory(passphrase.getOrCreate()))
            // No fallbackToDestructiveMigration: silently wiping a year of transaction
            // history on a schema bump would be worse than a crash that gets noticed.
            .build()
    }

    @Provides
    fun provideRawMessageDao(database: AppDatabase): RawMessageDao = database.rawMessageDao()

    @Provides
    fun provideCardDao(database: AppDatabase): CardDao = database.cardDao()

    @Provides
    fun provideTransactionDao(database: AppDatabase): TransactionDao = database.transactionDao()

    @Provides
    @Singleton
    fun provideParser(): SmsTransactionParser = SmsTransactionParser()
}
