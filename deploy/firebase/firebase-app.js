import { firebaseConfig, useEmulator, imageAI } from './firebase-config.js';

try {
  const { createFirebaseApi } = await import('./firebase-api.js');
  window.ondeFirebaseApi = createFirebaseApi(firebaseConfig, useEmulator, imageAI);
  const app = document.createElement('script');
  app.src = '/app.js';
  document.head.append(app);
} catch (error) {
  const main = document.getElementById('app');
  main.textContent = 'Chưa kết nối được với Mindclock. Hãy tải lại trang.';
  main.setAttribute('aria-busy', 'false');
  console.error(error);
}
