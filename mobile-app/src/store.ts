import { CHARACTERS, type Character } from './characters';

export type Msg = {
  id: string;
  from: 'user' | 'char' | 'system';
  text: string;
  image?: string; // data URL (user photo)
  at: number;
};

export type Status = 'active' | 'cold' | 'left' | 'ended';

export type Relation = {
  charId: string;
  messages: Msg[];
  affinity: number; // 0..100
  mood: string;
  status: Status;
  memory: { summary: string; facts: string[] };
  secretsUnlocked: number; // 0..3
  ending?: 'good' | 'bad';
  lastUserAt: number;
  lastCharAt: number;
  unread: number;
  summarizedUpTo: number; // index in messages
  neglectDaysApplied: number;
};

export type Settings = {
  apiKey: string;
  model: string;
  userName: string;
  aboutMe: string;
  notifications: boolean;
};

export type Wallet = {
  gems: number;
  energy: number;
  energyUpdatedAt: number;
  premiumUntil: number;
  lastDailyBonus: string;
};

export type State = {
  settings: Settings;
  wallet: Wallet;
  relations: Record<string, Relation>;
  passed: string[]; // swiped left
  customChars: Character[];
};

export const ENERGY_MAX = 25;
export const ENERGY_REFILL_MS = 4 * 60 * 1000; // +1 message toutes les 4 min
export const COST = { refill: 60, photo: 30, hint: 80, revive: 150, customChar: 100 };
export const SECRET_THRESHOLDS = [35, 60, 85];

const KEY = 'aict_state_v1';

export function defaultState(): State {
  return {
    settings: { apiKey: '', model: 'claude-sonnet-5-5', userName: '', aboutMe: '', notifications: true },
    wallet: { gems: 300, energy: ENERGY_MAX, energyUpdatedAt: Date.now(), premiumUntil: 0, lastDailyBonus: '' },
    relations: {},
    passed: [],
    customChars: [],
  };
}

export function loadState(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const s = JSON.parse(raw) as State;
    const d = defaultState();
    return { ...d, ...s, settings: { ...d.settings, ...s.settings }, wallet: { ...d.wallet, ...s.wallet } };
  } catch {
    return defaultState();
  }
}

export function saveState(s: State) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function allCharacters(s: State): Character[] {
  return [...CHARACTERS, ...s.customChars];
}

export function getChar(s: State, id: string): Character | undefined {
  return allCharacters(s).find((c) => c.id === id);
}

export function isPremium(w: Wallet) {
  return w.premiumUntil > Date.now();
}

/** Recalcule l'énergie en fonction du temps écoulé. */
export function tickEnergy(w: Wallet): Wallet {
  if (w.energy >= ENERGY_MAX) return { ...w, energyUpdatedAt: Date.now() };
  const elapsed = Date.now() - w.energyUpdatedAt;
  const gained = Math.floor(elapsed / ENERGY_REFILL_MS);
  if (gained <= 0) return w;
  const energy = Math.min(ENERGY_MAX, w.energy + gained);
  return { ...w, energy, energyUpdatedAt: energy >= ENERGY_MAX ? Date.now() : w.energyUpdatedAt + gained * ENERGY_REFILL_MS };
}

export function nextEnergyIn(w: Wallet): number {
  if (w.energy >= ENERGY_MAX) return 0;
  return Math.max(0, ENERGY_REFILL_MS - (Date.now() - w.energyUpdatedAt));
}

export function newRelation(c: Character): Relation {
  const now = Date.now();
  return {
    charId: c.id,
    messages: [{ id: uid(), from: 'char', text: c.opener, at: now }],
    affinity: 20,
    mood: 'curieux·se',
    status: 'active',
    memory: { summary: '', facts: [] },
    secretsUnlocked: 0,
    lastUserAt: now,
    lastCharAt: now,
    unread: 1,
    summarizedUpTo: 0,
    neglectDaysApplied: 0,
  };
}

/**
 * Négligence : chaque jour sans réponse fait baisser l'affinité.
 * En dessous de 15 après 2 jours → froid. Après 5 jours en froid → départ.
 */
export function applyNeglect(r: Relation): Relation {
  if (r.status !== 'active' && r.status !== 'cold') return r;
  const days = (Date.now() - r.lastUserAt) / 86_400_000;
  if (days < 1) return r;
  const whole = Math.floor(days);
  const newDays = whole - (r.neglectDaysApplied || 0);
  const affinity = newDays > 0 ? Math.max(0, r.affinity - newDays * 6) : r.affinity;
  let status: Status = r.status;
  if (days >= 2 && affinity < 25) status = 'cold';
  if (days >= 6 && affinity < 15) status = 'left';
  if (affinity === r.affinity && status === r.status) return r;
  return { ...r, affinity, status, neglectDaysApplied: whole };
}

export function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
