package expo.modules.dawnjawn

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object AlarmScheduler {
  private const val REQUEST_FIRE = 1001
  private const val REQUEST_SHOW = 1002

  private const val PREFS = "dawnjawn-alarm-prefs"
  private const val KEY_TIME = "alarm_time_ms"
  private const val KEY_TITLE = "alarm_title"
  private const val KEY_BODY = "alarm_body"

  fun schedule(context: Context, triggerAtMs: Long, title: String, body: String) {
    val app = context.applicationContext
    val alarmManager = app.getSystemService(Context.ALARM_SERVICE) as AlarmManager

    val showPi = PendingIntent.getActivity(
      app,
      REQUEST_SHOW,
      Intent(app, AlarmActivity::class.java).apply {
        putExtra(AlarmActivity.EXTRA_TITLE, title)
        putExtra(AlarmActivity.EXTRA_BODY, body)
        flags = Intent.FLAG_ACTIVITY_NEW_TASK
      },
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val firePi = PendingIntent.getBroadcast(
      app,
      REQUEST_FIRE,
      Intent(app, AlarmReceiver::class.java).apply {
        putExtra(AlarmActivity.EXTRA_TITLE, title)
        putExtra(AlarmActivity.EXTRA_BODY, body)
      },
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    alarmManager.setAlarmClock(AlarmManager.AlarmClockInfo(triggerAtMs, showPi), firePi)

    app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .putLong(KEY_TIME, triggerAtMs)
      .putString(KEY_TITLE, title)
      .putString(KEY_BODY, body)
      .apply()
  }

  fun cancel(context: Context) {
    val app = context.applicationContext
    val alarmManager = app.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val firePi = PendingIntent.getBroadcast(
      app,
      REQUEST_FIRE,
      Intent(app, AlarmReceiver::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    alarmManager.cancel(firePi)
    app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
  }

  fun clearPersisted(context: Context) {
    context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit()
      .clear()
      .apply()
  }

  fun restoreFromPersisted(context: Context) {
    val app = context.applicationContext
    val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val triggerAtMs = prefs.getLong(KEY_TIME, 0L)
    if (triggerAtMs <= System.currentTimeMillis()) {
      prefs.edit().clear().apply()
      return
    }
    val title = prefs.getString(KEY_TITLE, "Dawn Jawn") ?: "Dawn Jawn"
    val body = prefs.getString(KEY_BODY, "Rise and shine") ?: "Rise and shine"
    schedule(app, triggerAtMs, title, body)
  }
}
