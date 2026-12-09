import { Platform } from 'react-native';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface PwaState {
  isOffline: boolean;
  swReady: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  isIosSafari: boolean;
}

type Listener = (state: PwaState) => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<Listener>();
let initialized = false;

let state: PwaState = {
  isOffline: false,
  swReady: false,
  canInstall: false,
  isStandalone: false,
  isIosSafari: false,
};

function emit() {
  listeners.forEach((fn) => fn({ ...state }));
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches)
  );
}

function detectIosSafari(): boolean {
  if (typeof window === 'undefined' || !window.navigator) return false;
  const ua = window.navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

export function getPwaState(): PwaState {
  return { ...state };
}

export function subscribePwaState(listener: Listener): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Registers the offline-first Service Worker and listens for PWA install & online/offline events.
 */
export function initPwaOnWeb(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || initialized) return;
  initialized = true;

  state = {
    isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    swReady: false,
    canInstall: false,
    isStandalone: detectStandalone(),
    isIosSafari: detectIosSafari(),
  };
  emit();

  window.addEventListener('online', () => {
    state = { ...state, isOffline: false };
    emit();
  });

  window.addEventListener('offline', () => {
    state = { ...state, isOffline: true };
    emit();
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    state = { ...state, canInstall: true };
    emit();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    state = { ...state, canInstall: false, isStandalone: true };
    emit();
  });

  // Register Service Worker on HTTPS or localhost
  if ('serviceWorker' in navigator) {
    const isSecureOrigin =
      window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (isSecureOrigin) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          if (reg.active || reg.installing || reg.waiting) {
            state = { ...state, swReady: true };
            emit();
          }
          navigator.serviceWorker.ready.then(() => {
            state = { ...state, swReady: true };
            emit();
          });
        })
        .catch(() => {
          // Graceful fallback if SW is blocked in private mode
        });
    }
  }
}

export async function triggerPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  try {
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      deferredPrompt = null;
      state = { ...state, canInstall: false };
      emit();
    }
    return choice.outcome;
  } catch {
    return 'unavailable';
  }
}
