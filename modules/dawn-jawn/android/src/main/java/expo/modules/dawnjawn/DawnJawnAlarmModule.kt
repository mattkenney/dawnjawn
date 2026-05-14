package expo.modules.dawnjawn

import android.app.AlarmManager
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DawnJawnAlarmModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DawnJawnAlarm")

    Function("scheduleAlarm") { triggerAtMs: Double, title: String, body: String ->
      val ctx = appContext.reactContext ?: appContext.currentActivity
      if (ctx != null) {
        AlarmScheduler.schedule(ctx, triggerAtMs.toLong(), title, body)
      }
    }

    Function("cancelAlarm") {
      val ctx = appContext.reactContext ?: appContext.currentActivity
      if (ctx != null) {
        AlarmScheduler.cancel(ctx)
      }
    }

    Function("canScheduleExactAlarms") {
      val ctx = appContext.reactContext ?: appContext.currentActivity
      if (ctx == null) {
        false
      } else {
        val alarmManager = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        alarmManager.canScheduleExactAlarms()
      }
    }
  }
}
