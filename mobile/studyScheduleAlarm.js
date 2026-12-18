import * as Notifications from 'expo-notifications';
import { NativeModules, Platform } from 'react-native';

const type = 'mindclock-study-session';
const clock = NativeModules.StudyAlarmClock;
export const supportsStudyAlarm = Platform.OS === 'android' && Boolean(clock);
let clearedOldAlarms = false;

function validSession(session) {
  return typeof session?.id === 'string' && /^[A-Za-z0-9]{20}$/.test(session.id) &&
    typeof session.subject === 'string' && session.subject.trim().length > 0 && session.subject.length <= 60 &&
    Number.isSafeInteger(session.starts_at);
}

export async function syncStudyScheduleAlarms(entries, requestPermission = false, trialId = '') {
  if (!Array.isArray(entries) || entries.length > 60 || !entries.every(validSession)) {
    throw new Error('Lịch học chưa hợp lệ.');
  }
  if (!supportsStudyAlarm) return 'Báo thức lịch học hiện có trên bản Mindclock Android cần cài riêng.';
  if (!clearedOldAlarms) {
    const old = (await Notifications.getAllScheduledNotificationsAsync()).filter(item => item.content.data?.type === type);
    await Promise.all(old.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
    clearedOldAlarms = true;
  }
  const upcoming = entries.filter(entry => entry.starts_at > Date.now());
  const trial = trialId ? entries.find(item => item.id === trialId) : null;
  if (trialId && !trial) throw new Error('Chưa tìm thấy lịch học để thử chuông.');
  if (!upcoming.length && !trial) {
    await clock.sync('[]');
    return 'Chưa có buổi học sắp tới cần báo thức.';
  }
  await Notifications.setNotificationChannelAsync('study-alarm-ringing', {
    name: 'Chuông lịch học', importance: Notifications.AndroidImportance.HIGH, sound: null,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && requestPermission) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return 'Hãy cấp quyền thông báo để Android hiển thị nút Làm 3 câu khi chuông reo.';
  const access = await clock.access();
  if (!access.exact) {
    if (requestPermission) await clock.openSettings('exact');
    return 'Hãy cho phép Báo thức và lời nhắc trong cài đặt Android.';
  }
  const count = await clock.sync(JSON.stringify(upcoming));
  if (!access.fullScreen && requestPermission) {
    await clock.openSettings('fullScreen');
    return 'Cho phép hiển thị toàn màn hình để mở màn hình báo thức khi điện thoại khóa.';
  }
  if (trial) {
    await clock.trial(JSON.stringify(trial));
    return 'Chuông thử sẽ reo sau 15 giây.';
  }
  if (!access.fullScreen) return `Đã cài chuông cho ${count} buổi. Hãy bật hiển thị toàn màn hình để mở báo thức trên màn hình khóa.`;
  return `Báo thức đã bật cho ${count} buổi học trên thiết bị này.`;
}

export function studyScheduleFromNotification(response) {
  const data = response?.notification?.request?.content?.data;
  return data?.type === type && validSession(data) ? data : null;
}
