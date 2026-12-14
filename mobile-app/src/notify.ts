import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const native = Capacitor.isNativePlatform();
let nextId = 1000;

export async function requestNotifPermission() {
  try {
    if (native) {
      const p = await LocalNotifications.checkPermissions();
      if (p.display !== 'granted') await LocalNotifications.requestPermissions();
    } else if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  } catch {
    /* ignore */
  }
}

export async function notifyNow(title: string, body: string) {
  if (document.visibilityState === 'visible') return;
  try {
    if (native) await LocalNotifications.schedule({ notifications: [{ id: nextId++, title, body }] });
    else if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body });
  } catch {
    /* ignore */
  }
}

const COMEBACK_LINES = [
  "tu dors ? j'ai un truc à te raconter",
  'je pensais à notre dernière conversation…',
  "t'es passé·e où ?",
  "j'ai vu un truc qui m'a fait penser à toi",
];

/** Planifie des rappels : énergie rechargée + un personnage qui « écrit ». */
export async function scheduleComeback(charName: string | null, energyFullInMs: number) {
  if (!native) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    const list = [];
    if (energyFullInMs > 0)
      list.push({ id: 1, title: '⚡ Messages rechargés', body: 'Tes messages gratuits sont de retour.', schedule: { at: new Date(Date.now() + energyFullInMs) } });
    if (charName) {
      const line = COMEBACK_LINES[Math.floor(Math.random() * COMEBACK_LINES.length)];
      list.push({ id: 2, title: charName, body: line, schedule: { at: new Date(Date.now() + 6 * 3_600_000) } });
      list.push({ id: 3, title: charName, body: "bon… je suppose que t'es occupé·e 😶", schedule: { at: new Date(Date.now() + 26 * 3_600_000) } });
    }
    if (list.length) await LocalNotifications.schedule({ notifications: list });
  } catch {
    /* ignore */
  }
}
