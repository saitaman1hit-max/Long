import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as Notifications from 'expo-notifications';
import { cancelAlarm, practiceFromNotification, readAlarm, saveAlarm } from './practiceAlarm';
import { studyScheduleFromNotification, supportsStudyAlarm, syncStudyScheduleAlarms } from './studyScheduleAlarm';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

const defaultWebsite = 'https://mindclock-study.web.app';

function websiteOrigin() {
  try {
    const url = new URL(process.env.EXPO_PUBLIC_ONDE_URL || defaultWebsite);
    return url.protocol === 'https:' && !url.username && !url.password ? url.origin : null;
  } catch {
    return null;
  }
}

const site = websiteOrigin();

function OndeApp() {
  const webview = useRef(null);
  const ready = useRef(false);
  const pendingDestination = useRef('');
  const handledNotification = useRef('');
  const alarmBusy = useRef(false);
  const studyAlarmQueue = useRef(Promise.resolve());
  const [failed, setFailed] = useState(false);
  const [pageKey, setPageKey] = useState(0);
  const source = useMemo(() => ({ uri: `${site}/#de-cua-toi` }), []);

  function syncStudyScheduleOnOpen() {
    if (!ready.current) return;
    webview.current?.injectJavaScript(`window.ondeStudyScheduleVersion = ${supportsStudyAlarm ? 2 : 0}; window.dispatchEvent(new Event('onde-study-ready')); true;`);
  }

  function openPendingDestination() {
    if (!ready.current || !pendingDestination.current) return;
    const hash = pendingDestination.current;
    pendingDestination.current = '';
    webview.current?.injectJavaScript(`location.hash = ${JSON.stringify(hash)}; true;`);
  }

  useEffect(() => {
    const handle = response => {
      const practice = practiceFromNotification(response);
      const lesson = studyScheduleFromNotification(response);
      if (!practice && !lesson) return;
      const { identifier } = response.notification.request;
      const key = `${identifier}:${response.notification.date}`;
      if (key === handledNotification.current) return;
      handledNotification.current = key;
      pendingDestination.current = lesson ? `#khoi-dong/${lesson.id}` : `#luyen-nhanh/${practice.quizId}/${practice.count}`;
      openPendingDestination();
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(handle);
    const openAlarmLink = url => {
      const lesson = /^mindclock:\/\/khoi-dong\/([A-Za-z0-9]{20})$/.exec(url || '');
      if (!lesson) return;
      pendingDestination.current = `#khoi-dong/${lesson[1]}`;
      openPendingDestination();
    };
    const links = Linking.addEventListener('url', ({ url }) => openAlarmLink(url));
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') syncStudyScheduleOnOpen();
    });
    let mounted = true;
    Notifications.getLastNotificationResponseAsync().then(response => {
      if (mounted) handle(response);
    }).catch(() => {});
    Linking.getInitialURL().then(url => { if (mounted) openAlarmLink(url); }).catch(() => {});
    return () => { mounted = false; subscription.remove(); foreground.remove(); links.remove(); };
  }, []);

  function belongsToOnde(rawUrl) {
    try { return new URL(rawUrl).origin === site; }
    catch { return false; }
  }

  function openOutside(url) {
    if (/^https:\/\//i.test(url)) Linking.openURL(url).catch(() => {});
  }

  function allowNavigation({ url, isTopFrame }) {
    if (belongsToOnde(url) || isTopFrame === false) return true;
    openOutside(url);
    return false;
  }

  async function handleMessage({ nativeEvent }) {
    if (!belongsToOnde(nativeEvent.url)) return;
    let request;
    try { request = JSON.parse(nativeEvent.data); }
    catch { return; }
    if (request?.type === 'onde-study-schedule' && Number.isSafeInteger(request.sequence)) {
      studyAlarmQueue.current = studyAlarmQueue.current.then(async () => {
        let message;
        try { message = await syncStudyScheduleAlarms(request.entries, request.requestPermission === true, request.trialId); }
        catch (error) { message = error.message || 'Chưa đặt được báo thức lịch học.'; }
        const detail = JSON.stringify({ sequence: request.sequence, message });
        webview.current?.injectJavaScript(`window.dispatchEvent(new CustomEvent('onde-study-schedule', { detail: ${detail} })); true;`);
      });
      return;
    }
    const action = request?.action;
    if (alarmBusy.current) return;
    if (request?.type !== 'onde-alarm' || !['read', 'save', 'cancel'].includes(action)) return;
    alarmBusy.current = true;
    let alarm = null;
    let message = '';
    try {
      if (action === 'save') {
        alarm = await saveAlarm(request.settings);
        message = `Đã đặt báo thức lúc ${alarm.time} hằng ngày.`;
      } else if (action === 'cancel') {
        await cancelAlarm();
        message = 'Đã tắt báo thức.';
      } else alarm = await readAlarm();
    } catch (error) {
      alarm = await readAlarm().catch(() => null);
      message = error.message || 'Không cập nhật được báo thức.';
    } finally {
      alarmBusy.current = false;
    }
    webview.current?.injectJavaScript(`window.dispatchEvent(new CustomEvent('onde-alarm', { detail: ${JSON.stringify({ action, alarm, message })} })); true;`);
  }

  if (!site || failed) {
    return <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Text accessibilityRole="header" style={styles.title}>Ôn Đề</Text>
        <Text style={styles.message}>{site ? 'Chưa kết nối được với Ôn Đề. Hãy kiểm tra mạng và thử lại.' : 'Ứng dụng cần địa chỉ HTTPS của Ôn Đề để tải tài khoản và đề đã lưu.'}</Text>
        {site && <Pressable accessibilityRole="button" style={styles.button} onPress={() => {
          ready.current = false;
          setPageKey(key => key + 1);
          setFailed(false);
        }}><Text style={styles.buttonText}>Thử lại</Text></Pressable>}
      </View>
    </SafeAreaView>;
  }
  return <SafeAreaView style={styles.screen}>
    <WebView key={pageKey} ref={webview} source={source} style={styles.web}
      originWhitelist={['https://*']}
      onShouldStartLoadWithRequest={allowNavigation}
      onOpenWindow={({ nativeEvent }) => openOutside(nativeEvent.targetUrl)}
      onMessage={handleMessage}
      onLoad={({ nativeEvent }) => {
        ready.current = belongsToOnde(nativeEvent.url);
        if (!ready.current) return;
        syncStudyScheduleOnOpen();
        openPendingDestination();
      }}
      onError={() => {
        ready.current = false;
        setFailed(true);
      }}
      startInLoadingState
      renderLoading={() => <View style={[styles.center, StyleSheet.absoluteFill]}>
        <ActivityIndicator color="#225746" accessibilityLabel="Đang mở Ôn Đề"/>
      </View>}
    />
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><OndeApp/></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f7f8f4' },
  web: { flex: 1, backgroundColor: '#f7f8f4' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 14, backgroundColor: '#f7f8f4' },
  title: { color: '#142f27', fontSize: 30, fontWeight: '800' },
  message: { color: '#43574d', fontSize: 16, textAlign: 'center', lineHeight: 24 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, borderRadius: 10, backgroundColor: '#225746' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
