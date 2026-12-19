// "Ana ekrana ekle": Android Chrome'un kurulum isteğini yakalar ve başlık ekranında düğme olarak sunar.
import { useEffect, useState } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pending: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pending = e as InstallEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    pending = null;
    listeners.forEach((f) => f());
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function InstallButton() {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  if (!pending || isStandalone()) return null;
  return (
    <button
      className="v2-btn v2-install"
      onClick={async () => {
        const e = pending;
        if (!e) return;
        await e.prompt();
        await e.userChoice.catch(() => undefined);
        pending = null;
        tick((n) => n + 1);
      }}
    >
      Ana ekrana ekle
    </button>
  );
}
