package com.adham.txanalyzer.capture

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.hilt.work.HiltWorker
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.ForegroundInfo
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import com.adham.txanalyzer.R
import com.adham.txanalyzer.data.SettingsStore
import dagger.assisted.Assisted
import dagger.assisted.AssistedInject

/**
 * Runs [SmsInboxImporter] as background work.
 *
 * WorkManager rather than a plain coroutine because importing a large inbox outlives the
 * screen that starts it: the user grants the permission, backgrounds the app, and expects
 * their history to be there when they come back.
 */
@HiltWorker
class SmsImportWorker @AssistedInject constructor(
    @Assisted private val context: Context,
    @Assisted parameters: WorkerParameters,
    private val importer: SmsInboxImporter,
    private val settingsStore: SettingsStore,
) : CoroutineWorker(context, parameters) {

    override suspend fun doWork(): Result {
        if (!hasReadSmsPermission()) {
            // Nothing to retry: the permission has to come from the user, and the
            // onboarding screen re-enqueues this once it is granted.
            return Result.failure()
        }

        return try {
            runCatching { setForeground(foregroundInfo(examined = 0)) }
                .onFailure { Log.w(TAG, "Could not go foreground; importing quietly", it) }

            val summary = importer.importInbox(
                onProgress = { examined ->
                    runCatching { setForeground(foregroundInfo(examined)) }
                },
            )
            settingsStore.hasRunInitialImport = true

            Log.i(
                TAG,
                "Import finished: examined=${summary.examined} stored=${summary.stored} " +
                    "unrecognised=${summary.unrecognised} duplicates=${summary.duplicates} " +
                    "skipped=${summary.skipped}",
            )
            Result.success(
                workDataOf(
                    KEY_EXAMINED to summary.examined,
                    KEY_STORED to summary.stored,
                    KEY_UNRECOGNISED to summary.unrecognised,
                ),
            )
        } catch (throwable: Throwable) {
            Log.e(TAG, "Import failed", throwable)
            Result.retry()
        }
    }

    private fun hasReadSmsPermission(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) ==
            PackageManager.PERMISSION_GRANTED

    private fun foregroundInfo(examined: Int): ForegroundInfo {
        createChannel()
        val notification = NotificationCompat.Builder(context, CHANNEL_ID)
            .setContentTitle(context.getString(R.string.import_notification_title))
            .setContentText(
                if (examined == 0) {
                    context.getString(R.string.import_notification_text)
                } else {
                    "$examined messages checked"
                },
            )
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setOngoing(true)
            .setProgress(0, 0, true)
            .build()

        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ForegroundInfo(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        } else {
            ForegroundInfo(NOTIFICATION_ID, notification)
        }
    }

    private fun createChannel() {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            context.getString(R.string.import_channel_name),
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = context.getString(R.string.import_channel_description)
        }
        manager.createNotificationChannel(channel)
    }

    companion object {
        private const val TAG = "SmsImportWorker"
        private const val CHANNEL_ID = "sms-import"
        private const val NOTIFICATION_ID = 1001
        private const val WORK_NAME = "sms-inbox-import"

        const val KEY_EXAMINED = "examined"
        const val KEY_STORED = "stored"
        const val KEY_UNRECOGNISED = "unrecognised"

        /**
         * KEEP rather than REPLACE: if an import is already running, letting it finish
         * beats restarting it from the top of a large inbox.
         */
        fun enqueue(context: Context) {
            WorkManager.getInstance(context).enqueueUniqueWork(
                WORK_NAME,
                ExistingWorkPolicy.KEEP,
                OneTimeWorkRequestBuilder<SmsImportWorker>().build(),
            )
        }

        fun observe(context: Context) =
            WorkManager.getInstance(context).getWorkInfosForUniqueWorkFlow(WORK_NAME)
    }
}
