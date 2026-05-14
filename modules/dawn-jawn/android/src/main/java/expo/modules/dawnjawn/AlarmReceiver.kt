package expo.modules.dawnjawn

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val title = intent.getStringExtra(AlarmActivity.EXTRA_TITLE) ?: "Dawn Jawn"
    val body = intent.getStringExtra(AlarmActivity.EXTRA_BODY) ?: "Rise and shine"

    val serviceIntent = Intent(context, AlarmService::class.java).apply {
      putExtra(AlarmActivity.EXTRA_TITLE, title)
      putExtra(AlarmActivity.EXTRA_BODY, body)
    }
    context.startForegroundService(serviceIntent)

    val activityIntent = Intent(context, AlarmActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(AlarmActivity.EXTRA_TITLE, title)
      putExtra(AlarmActivity.EXTRA_BODY, body)
    }
    context.startActivity(activityIntent)

    AlarmScheduler.clearPersisted(context)
  }
}
