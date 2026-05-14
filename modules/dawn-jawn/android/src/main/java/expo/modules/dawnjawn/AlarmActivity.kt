package expo.modules.dawnjawn

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class AlarmActivity : Activity() {

  private var wakeLock: PowerManager.WakeLock? = null
  private var alarmTitle: String = "Dawn Jawn"
  private var alarmBody: String = "Rise and shine"

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    }
    window.addFlags(
      WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
      WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD or
      WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
      WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
    )

    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
    @Suppress("DEPRECATION")
    wakeLock = pm.newWakeLock(
      PowerManager.SCREEN_BRIGHT_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP,
      "DawnJawn:AlarmWakeLock"
    ).apply { acquire(15 * 60 * 1000L) }

    alarmTitle = intent.getStringExtra(EXTRA_TITLE) ?: alarmTitle
    alarmBody = intent.getStringExtra(EXTRA_BODY) ?: alarmBody

    setContentView(buildLayout())
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    intent.getStringExtra(EXTRA_TITLE)?.let { alarmTitle = it }
    intent.getStringExtra(EXTRA_BODY)?.let { alarmBody = it }
  }

  private fun buildLayout(): View {
    val density = resources.displayMetrics.density
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#FFE08A"))
      val pad = (32 * density).toInt()
      setPadding(pad, pad, pad, pad)
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
    }
    root.addView(TextView(this).apply {
      text = alarmTitle
      textSize = 40f
      setTypeface(typeface, Typeface.BOLD)
      setTextColor(Color.parseColor("#5C3414"))
      gravity = Gravity.CENTER
    })
    root.addView(TextView(this).apply {
      text = alarmBody
      textSize = 18f
      setTextColor(Color.parseColor("#8A6A3A"))
      gravity = Gravity.CENTER
      val lp = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
      lp.topMargin = (8 * density).toInt()
      layoutParams = lp
    })

    val buttonRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      val lp = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
      lp.topMargin = (40 * density).toInt()
      layoutParams = lp
    }
    buttonRow.addView(Button(this).apply {
      text = "Snooze 10 min"
      textSize = 16f
      setBackgroundColor(Color.parseColor("#F2E5C2"))
      setTextColor(Color.parseColor("#5C3414"))
      setOnClickListener { snooze() }
    })
    buttonRow.addView(Button(this).apply {
      text = "Dismiss"
      textSize = 16f
      setBackgroundColor(Color.parseColor("#A0612B"))
      setTextColor(Color.parseColor("#FFFBEC"))
      val lp = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
      lp.leftMargin = (16 * density).toInt()
      layoutParams = lp
      setOnClickListener { dismiss() }
    })
    root.addView(buttonRow)
    return root
  }

  private fun stopAlarmService() {
    startService(
      Intent(this, AlarmService::class.java).setAction(AlarmService.ACTION_STOP)
    )
  }

  private fun dismiss() {
    stopAlarmService()
    finish()
  }

  private fun snooze() {
    stopAlarmService()
    val nextAt = System.currentTimeMillis() + SNOOZE_MS
    AlarmScheduler.schedule(this, nextAt, alarmTitle, alarmBody)
    finish()
  }

  override fun onDestroy() {
    super.onDestroy()
    wakeLock?.takeIf { it.isHeld }?.release()
    wakeLock = null
  }

  companion object {
    const val EXTRA_TITLE = "dawn_alarm_title"
    const val EXTRA_BODY = "dawn_alarm_body"
    private const val SNOOZE_MS = 10L * 60L * 1000L
  }
}
