package vn.onde.app

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import org.json.JSONObject

internal data class StudyAlarm(val id: String, val subject: String, val startsAt: Long, val trial: Boolean = false) {
  fun json() = JSONObject().put("id", id).put("subject", subject).put("starts_at", startsAt).put("trial", trial)
  fun attach(intent: Intent): Intent = intent.putExtra("studyAlarm", json().toString())

  companion object {
    fun parse(json: JSONObject): StudyAlarm {
      val id = json.getString("id")
      val subject = json.getString("subject")
      require(id.matches(Regex("[A-Za-z0-9]{20}")) && subject.isNotBlank() && subject.length <= 60)
      return StudyAlarm(id, subject, json.getLong("starts_at"), json.optBoolean("trial"))
    }

    fun from(intent: Intent?): StudyAlarm? = runCatching {
      parse(JSONObject(intent?.getStringExtra("studyAlarm") ?: return null))
    }.getOrNull()
  }
}

internal object StudyAlarmSchedule {
  private fun manager(context: Context) = context.getSystemService(AlarmManager::class.java)
  private fun prefs(context: Context) = context.getSharedPreferences("study-alarm-clock", Context.MODE_PRIVATE)
  private fun read(context: Context): List<StudyAlarm> {
    val array = JSONArray(prefs(context).getString("scheduled", "[]") ?: "[]")
    return (0 until array.length()).map { StudyAlarm.parse(array.getJSONObject(it)) }
  }

  private fun save(context: Context, alarms: Collection<StudyAlarm>) {
    prefs(context).edit().putString("scheduled", JSONArray(alarms.map { it.json() }).toString()).commit()
  }

  fun exactAllowed(context: Context) =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager(context).canScheduleExactAlarms()

  private fun broadcast(context: Context, alarm: StudyAlarm, flags: Int) = PendingIntent.getBroadcast(
    context, 0, alarm.attach(Intent(context, StudyAlarmReceiver::class.java).apply {
      data = Uri.parse("mindclock-alarm://scheduled/${alarm.id}/${alarm.trial}")
    }), flags or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun schedule(context: Context, alarm: StudyAlarm) {
    val operation = broadcast(context, alarm, PendingIntent.FLAG_UPDATE_CURRENT)
    val show = PendingIntent.getActivity(context, 0, Intent(context, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    }, PendingIntent.FLAG_IMMUTABLE)
    manager(context).setAlarmClock(AlarmManager.AlarmClockInfo(alarm.startsAt, show), operation)
  }

  @Synchronized
  fun sync(context: Context, entries: List<StudyAlarm>, restore: Boolean = false): Int {
    val now = System.currentTimeMillis()
    val upcoming = entries.filter { it.startsAt > now }.associateBy { it.id }
    if (upcoming.isNotEmpty() && !exactAllowed(context)) throw SecurityException("Chưa cấp quyền báo thức chính xác.")
    val previous = read(context).associateBy { it.id }
    val saved = previous.toMutableMap()
    try {
      for (alarm in previous.values) {
        if (upcoming[alarm.id] == alarm) continue
        broadcast(context, alarm, PendingIntent.FLAG_NO_CREATE)?.let {
          manager(context).cancel(it)
          it.cancel()
        }
        saved.remove(alarm.id)
      }
      for (alarm in upcoming.values) {
        if (restore || previous[alarm.id] != alarm || broadcast(context, alarm, PendingIntent.FLAG_NO_CREATE) == null) {
          schedule(context, alarm)
        }
        saved[alarm.id] = alarm
      }
    } finally {
      save(context, saved.values)
    }
    return upcoming.size
  }

  @Synchronized
  fun restore(context: Context) {
    if (exactAllowed(context)) sync(context, read(context), restore = true)
  }

  @Synchronized
  fun consume(context: Context, alarm: StudyAlarm): Boolean {
    if (alarm.trial) return true
    val entries = read(context)
    if (alarm !in entries) return false
    save(context, entries.filterNot { it == alarm })
    return true
  }

  fun trial(context: Context, alarm: StudyAlarm) {
    schedule(context, alarm.copy(startsAt = System.currentTimeMillis() + 15_000, trial = true))
  }
}

class StudyAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val alarm = StudyAlarm.from(intent) ?: return
    if (!StudyAlarmSchedule.consume(context, alarm)) return
    if (!context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()) return
    val ringing = alarm.attach(Intent(context, StudyAlarmService::class.java))
    if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(ringing) else context.startService(ringing)
  }
}

class StudyAlarmRestoreReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    runCatching { StudyAlarmSchedule.restore(context) }
  }
}

class StudyAlarmPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(StudyAlarmModule(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

class StudyAlarmModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  override fun getName() = "StudyAlarmClock"

  @ReactMethod
  fun access(promise: Promise) {
    val notifications = context.getSystemService(NotificationManager::class.java)
    promise.resolve(WritableNativeMap().apply {
      putBoolean("exact", StudyAlarmSchedule.exactAllowed(context))
      putBoolean("fullScreen", Build.VERSION.SDK_INT < 34 || notifications.canUseFullScreenIntent())
    })
  }

  @ReactMethod
  fun openSettings(kind: String, promise: Promise) {
    val action = when {
      kind == "exact" && Build.VERSION.SDK_INT >= 31 -> Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM
      kind == "fullScreen" && Build.VERSION.SDK_INT >= 34 -> Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT
      else -> return promise.resolve(false)
    }
    try {
      context.startActivity(Intent(action, Uri.parse("package:${context.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      promise.resolve(true)
    } catch (error: Exception) { promise.reject("alarm_settings", "Chưa mở được cài đặt báo thức.", error) }
  }

  @ReactMethod
  fun sync(json: String, promise: Promise) {
    try {
      val rows = JSONArray(json)
      require(rows.length() <= 60)
      val alarms = (0 until rows.length()).map { StudyAlarm.parse(rows.getJSONObject(it)).copy(trial = false) }
      promise.resolve(StudyAlarmSchedule.sync(context, alarms))
    } catch (error: Exception) { promise.reject("alarm_schedule", error.message, error) }
  }

  @ReactMethod
  fun trial(json: String, promise: Promise) {
    try {
      StudyAlarmSchedule.trial(context, StudyAlarm.parse(JSONObject(json)))
      promise.resolve(true)
    } catch (error: Exception) { promise.reject("alarm_trial", error.message, error) }
  }
}
