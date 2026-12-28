import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { RoyalCurtain } from './components/RoyalCurtain.tsx';
import { DeviceModeProvider } from './lib/deviceMode.tsx';
import './index.css';

// Register service worker for offline shell & mobile app installability
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError(error) {
      console.error('Service worker registration error:', error);
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <DeviceModeProvider>
    <RoyalCurtain />
    <App />
  </DeviceModeProvider>
);
