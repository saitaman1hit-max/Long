package vn.onde.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.os.PowerManager

class StudyAlarmService : Service() {
  private val queued = ArrayDeque<StudyAlarm>()
  private var playing: StudyAlarm? = null
  private var player: MediaPlayer? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val alarm = StudyAlarm.from(intent)
    if (intent?.action == ACKNOWLEDGE) {
      if (alarm == playing) {
        playing = null
        player?.release()
        player = null
        showNext()
      } else {
        if (alarm != null) queued.remove(alarm)
        if (playing == null) stopSelf()
      }
      return START_NOT_STICKY
    }
    if (alarm != null && alarm != playing && alarm !in queued) queued.addLast(alarm)
    if (playing == null) showNext()
    return START_NOT_STICKY
  }

  private fun showNext() {
    val alarm = queued.removeFirstOrNull()
    if (alarm == null) {
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return
    }
    playing = alarm
    startForeground(RINGING_NOTIFICATION, notification(alarm))
    player = startRinging(RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM))
      ?: startRinging(Uri.parse("android.resource://${packageName}/${R.raw.study_alarm}"))
  }

  private fun startRinging(uri: Uri?): MediaPlayer? {
    if (uri == null) return null
    val ring = MediaPlayer()
    return try {
      ring.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
      ring.setDataSource(this, uri)
      ring.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK)
      ring.isLooping = true
      ring.prepare()
      ring.start()
      ring
    } catch (_: Exception) {
      ring.release()
      null
    }
  }

  private fun notification(alarm: StudyAlarm): Notification {
    val manager = getSystemService(NotificationManager::class.java)
    val builder = if (Build.VERSION.SDK_INT >= 26) {
      manager.createNotificationChannel(NotificationChannel(CHANNEL, "Chuông lịch học", NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(null, null)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      })
      Notification.Builder(this, CHANNEL)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this).setPriority(Notification.PRIORITY_MAX)
    }
    val screen = alarmIntent(this, alarm, false)
    val start = alarmIntent(this, alarm, true)
    return builder.setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Đến giờ học ${alarm.subject}")
      .setContentText("Làm 3 câu để bắt đầu buổi học.")
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(screen)
      .setFullScreenIntent(screen, true)
      .addAction(Notification.Action.Builder(null, "Làm 3 câu", start).build())
      .build()
  }

  override fun onDestroy() {
    player?.release()
    player = null
    super.onDestroy()
  }

  companion object {
    private const val CHANNEL = "study-alarm-ringing"
    private const val RINGING_NOTIFICATION = 8317
    internal const val ACKNOWLEDGE = "vn.onde.app.ACKNOWLEDGE_STUDY_ALARM"
    internal const val OPEN_WARMUP = "vn.onde.app.OPEN_STUDY_WARMUP"

    private fun alarmIntent(context: Context, alarm: StudyAlarm, start: Boolean): PendingIntent {
      val intent = alarm.attach(Intent(context, StudyAlarmActivity::class.java).apply {
        action = if (start) OPEN_WARMUP else Intent.ACTION_VIEW
        data = Uri.parse("mindclock-alarm://ringing/${alarm.id}/${alarm.trial}/$start")
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
      })
      return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
  }
}
