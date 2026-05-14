package expo.modules.dawnjawn

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.IBinder

class AlarmService : Service() {

  private var mediaPlayer: MediaPlayer? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }

    val title = intent?.getStringExtra(AlarmActivity.EXTRA_TITLE) ?: "Dawn Jawn"
    val body = intent?.getStringExtra(AlarmActivity.EXTRA_BODY) ?: "Rise and shine"

    val notification = buildNotification(title, body)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    startAlarmSound()
    return START_NOT_STICKY
  }

  private fun ensureChannel(): String {
    val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (mgr.getNotificationChannel(CHANNEL_ID) == null) {
      val ch = NotificationChannel(
        CHANNEL_ID,
        "Dawn Jawn alarm",
        NotificationManager.IMPORTANCE_HIGH
      ).apply {
        description = "The Dawn Jawn wake-up alarm is firing."
        setSound(null, null)
        enableVibration(false)
      }
      mgr.createNotificationChannel(ch)
    }
    return CHANNEL_ID
  }

  private fun buildNotification(title: String, body: String): Notification {
    val channelId = ensureChannel()

    val openActivity = PendingIntent.getActivity(
      this,
      0,
      Intent(this, AlarmActivity::class.java).apply {
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        putExtra(AlarmActivity.EXTRA_TITLE, title)
        putExtra(AlarmActivity.EXTRA_BODY, body)
      },
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    return Notification.Builder(this, channelId)
      .setContentTitle(title)
      .setContentText(body)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setCategory(Notification.CATEGORY_ALARM)
      .setOngoing(true)
      .setFullScreenIntent(openActivity, true)
      .setContentIntent(openActivity)
      .build()
  }

  private fun startAlarmSound() {
    try {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        ?: return
      mediaPlayer = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_ALARM)
            .build()
        )
        setDataSource(this@AlarmService, uri)
        isLooping = true
        prepare()
        start()
      }
    } catch (_: Throwable) {
      // best-effort
    }
  }

  override fun onDestroy() {
    super.onDestroy()
    mediaPlayer?.apply {
      runCatching { if (isPlaying) stop() }
      release()
    }
    mediaPlayer = null
  }

  companion object {
    const val ACTION_STOP = "expo.modules.dawnjawn.action.STOP"
    private const val NOTIFICATION_ID = 7901
    private const val CHANNEL_ID = "dawn-jawn-alarm-firing"
  }
}
