package vn.onde.app

import android.app.Activity
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.format.DateFormat
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Date

class StudyAlarmActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= 27) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    show(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    show(intent)
  }

  private fun show(intent: Intent) {
    val alarm = StudyAlarm.from(intent) ?: return finish()
    if (intent.action == StudyAlarmService.OPEN_WARMUP) return openWarmup(alarm)

    val ink = Color.rgb(28, 59, 47)
    val layout = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(28), dp(28), dp(28), dp(28))
      setBackgroundColor(Color.rgb(240, 248, 239))
    }
    layout.addView(TextView(this).apply {
      text = DateFormat.getTimeFormat(this@StudyAlarmActivity).format(Date(alarm.startsAt))
      textSize = 48f
      gravity = Gravity.CENTER
      setTextColor(ink)
      typeface = Typeface.DEFAULT_BOLD
    })
    layout.addView(TextView(this).apply {
      text = if (alarm.trial) "Thử chuông học ${alarm.subject}" else "Đến giờ học ${alarm.subject}"
      textSize = 24f
      gravity = Gravity.CENTER
      setTextColor(ink)
    })
    layout.addView(Button(this).apply {
      text = "Làm 3 câu"
      isAllCaps = false
      textSize = 17f
      backgroundTintList = ColorStateList.valueOf(Color.rgb(35, 92, 65))
      setTextColor(Color.WHITE)
      minHeight = dp(54)
      setOnClickListener { openWarmup(alarm) }
    }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(24)
    })
    setContentView(layout)
  }

  private fun openWarmup(alarm: StudyAlarm) {
    startService(alarm.attach(Intent(this, StudyAlarmService::class.java).setAction(StudyAlarmService.ACKNOWLEDGE)))
    startActivity(Intent(this, MainActivity::class.java).apply {
      action = Intent.ACTION_VIEW
      data = Uri.parse("mindclock://khoi-dong/${alarm.id}")
      flags = Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
    })
    finish()
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()
}
