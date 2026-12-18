import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const alarmType = 'onde-practice';
const channelId = 'practice-reminders';

export function validPractice(settings) {
  return typeof settings?.quizId === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(settings.quizId) &&
    Number.isInteger(settings.count) && settings.count >= 5 && settings.count <= 10;
}

async function scheduledAlarms() {
  return (await Notifications.getAllScheduledNotificationsAsync()).filter(item => item.content.data?.type === alarmType);
}

export async function readAlarm() {
  const [item] = await scheduledAlarms();
  return item?.content.data || null;
}

export async function cancelAlarm() {
  const alarms = await scheduledAlarms();
  await Promise.all(alarms.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
}

export async function saveAlarm(settings) {
  if (!validPractice(settings) || typeof settings.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(settings.time)) {
    throw new Error('Hãy chọn đề, số câu từ 5 đến 10 và giờ nhắc hợp lệ.');
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Báo thức ôn tập', importance: Notifications.AndroidImportance.HIGH, sound: 'default',
    });
  }
  if (!(await Notifications.getPermissionsAsync()).granted && !(await Notifications.requestPermissionsAsync()).granted) {
    throw new Error('Hãy bật thông báo cho Ôn Đề trong cài đặt điện thoại để nhận báo thức.');
  }
  const oldAlarms = await scheduledAlarms();
  const [hour, minute] = settings.time.split(':').map(Number);
  const data = { type: alarmType, quizId: settings.quizId, count: settings.count, time: settings.time };
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: 'Đến giờ ôn đề', body: `Mở Ôn Đề để luyện ${settings.count} câu từ đề đã lưu.`, data, sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId },
  });
  try {
    await Promise.all(oldAlarms.map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  } catch (error) {
    await Notifications.cancelScheduledNotificationAsync(id);
    throw error;
  }
  return data;
}

export function practiceFromNotification(response) {
  const data = response?.notification?.request?.content?.data;
  return data?.type === alarmType && validPractice(data) ? data : null;
}
