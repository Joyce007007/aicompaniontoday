import { useCallback, useEffect, useRef, useState } from 'react';
import { avatarSvg, type Character } from './characters';
import {
  COST,
  ENERGY_MAX,
  SECRET_THRESHOLDS,
  allCharacters,
  applyNeglect,
  getChar,
  isPremium,
  loadState,
  newRelation,
  nextEnergyIn,
  saveState,
  tickEnergy,
  todayStr,
  uid,
  type Msg,
  type Relation,
  type State,
} from './store';
import { characterInitiates, characterReply, generateCharacter, summarize, type CharTurn } from './ai';
import { notifyNow, requestNotifPermission, scheduleComeback } from './notify';
import './App.css';

type Tab = 'discover' | 'chats' | 'shop' | 'settings';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function App() {
  const [state, setState] = useState<State>(() => loadState());
  const [tab, setTab] = useState<Tab>('discover');
  const [openChat, setOpenChat] = useState<string | null>(null);
  const [profile, setProfile] = useState<string | null>(null);
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [, force] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const update = useCallback((fn: (s: State) => State) => {
    setState((prev) => {
      const next = fn(prev);
      saveState(next);
      stateRef.current = next;
      return next;
    });
  }, []);

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2600);
  };

  // Horloge : énergie, négligence, bonus quotidien
  useEffect(() => {
    const tick = () => {
      update((s) => {
        const relations = { ...s.relations };
        for (const id of Object.keys(relations)) {
          const before = relations[id];
          const after = applyNeglect(before);
          if (after !== before) {
            if (after.status === 'left' && before.status !== 'left') {
              const c = getChar(s, id);
              after.messages = [...after.messages, sys(`${c?.name ?? 'Ce personnage'} a quitté la conversation. Tu l'as trop négligé·e.`)];
            } else if (after.status === 'cold' && before.status === 'active') {
              after.messages = [...after.messages, sys('Le ton s\'est refroidi… un message sincère pourrait tout changer.')];
            }
            relations[id] = after;
          }
        }
        let wallet = tickEnergy(s.wallet);
        if (wallet.lastDailyBonus !== todayStr()) {
          wallet = { ...wallet, gems: wallet.gems + 25, lastDailyBonus: todayStr() };
          if (s.wallet.lastDailyBonus) setTimeout(() => flash('🎁 Bonus du jour : +25 gemmes'), 500);
        }
        return { ...s, wallet, relations };
      });
      force((x) => x + 1);
    };
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, [update]);

  // Notifications : planifie un retour quand l'app passe en arrière-plan
  useEffect(() => {
    if (state.settings.notifications) requestNotifPermission();
    const onVis = () => {
      const s = stateRef.current;
      if (document.visibilityState === 'hidden' && s.settings.notifications) {
        const active = Object.values(s.relations).filter((r) => r.status === 'active').sort((a, b) => b.affinity - a.affinity);
        const c = active[0] && getChar(s, active[0].charId);
        scheduleComeback(c?.name ?? null, s.wallet.energy < ENERGY_MAX ? nextEnergyIn(s.wallet) + (ENERGY_MAX - s.wallet.energy - 1) * 4 * 60_000 : 0);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Le personnage écrit en premier après une absence
  const initiatedRef = useRef(false);
  useEffect(() => {
    if (initiatedRef.current || !state.settings.apiKey) return;
    initiatedRef.current = true;
    const candidates = Object.values(state.relations).filter((r) => {
      const idle = Date.now() - Math.max(r.lastUserAt, r.lastCharAt);
      return r.status === 'active' && r.affinity >= 25 && idle > 5 * 3_600_000;
    });
    const r = candidates.sort((a, b) => b.affinity - a.affinity)[0];
    if (!r) return;
    const c = getChar(state, r.charId);
    if (!c) return;
    characterInitiates(c, r, state.settings)
      .then((turn) => deliver(c, turn, true))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Affiche les réponses une par une avec un rythme humain. */
  const deliver = async (c: Character, turn: CharTurn, proactive = false) => {
    setTyping((t) => ({ ...t, [c.id]: true }));
    for (let i = 0; i < turn.replies.length; i++) {
      const text = turn.replies[i];
      await sleep(Math.min(3500, 700 + text.length * 28));
      update((s) => {
        const r = s.relations[c.id];
        if (!r) return s;
        const isOpen = stateRef.current && openChatRef.current === c.id;
        return {
          ...s,
          relations: {
            ...s.relations,
            [c.id]: { ...r, messages: [...r.messages, { id: uid(), from: 'char', text, at: Date.now() }], lastCharAt: Date.now(), unread: isOpen ? 0 : r.unread + 1 },
          },
        };
      });
      if (i === 0 && (proactive || openChatRef.current !== c.id)) notifyNow(c.name, text);
    }
    setTyping((t) => ({ ...t, [c.id]: false }));
    update((s) => {
      const r = s.relations[c.id];
      if (!r) return s;
      const facts = [...r.memory.facts];
      for (const f of turn.new_facts) if (!facts.includes(f)) facts.push(f);
      let affinity = Math.max(0, Math.min(100, r.affinity + turn.affinity_delta));
      const extra: Msg[] = [];
      let secretsUnlocked = r.secretsUnlocked;
      let status = r.status;
      let ending = r.ending;
      if (turn.reveal_secret && secretsUnlocked < 3 && r.affinity >= SECRET_THRESHOLDS[secretsUnlocked]) {
        secretsUnlocked++;
        extra.push(sys(`🔓 Secret débloqué (${secretsUnlocked}/3)`));
      }
      if (status === 'cold' && affinity >= 30) {
        status = 'active';
        extra.push(sys('💞 La glace est rompue.'));
      }
      if (turn.ending === 'good' && secretsUnlocked >= 3) {
        status = 'ended';
        ending = 'good';
        extra.push(sys(`🌟 Fin heureuse débloquée : ${c.endings.good}`));
        affinity = 100;
      } else if (turn.leave || turn.ending === 'bad' || affinity <= 0) {
        status = 'left';
        ending = 'bad';
        extra.push(sys(`💔 ${c.name} est parti·e. ${c.endings.bad}`));
      }
      return {
        ...s,
        relations: {
          ...s.relations,
          [c.id]: { ...r, affinity, mood: turn.mood || r.mood, memory: { ...r.memory, facts: facts.slice(-40) }, secretsUnlocked, status, ending, messages: [...r.messages, ...extra] },
        },
      };
    });
    // Mémoire longue
    const r = stateRef.current.relations[c.id];
    if (r) {
      summarize(c, r, stateRef.current.settings)
        .then((res) => {
          if (!res) return;
          update((s) => {
            const rr = s.relations[c.id];
            return rr ? { ...s, relations: { ...s.relations, [c.id]: { ...rr, memory: { ...rr.memory, summary: res.summary }, summarizedUpTo: res.upTo } } } : s;
          });
        })
        .catch(() => {});
    }
  };

  const openChatRef = useRef<string | null>(null);
  openChatRef.current = openChat;

  const sendMessage = async (charId: string, text: string, image?: string) => {
    const s = stateRef.current;
    const c = getChar(s, charId);
    const r = s.relations[charId];
    if (!c || !r) return false;
    if (r.status === 'left' || r.status === 'ended') return false;
    const premium = isPremium(s.wallet);
    if (!premium && s.wallet.energy <= 0) return 'energy';
    if (image && !premium && s.wallet.gems < COST.photo) return 'gems';
    const msg: Msg = { id: uid(), from: 'user', text, image, at: Date.now() };
    update((st) => ({
      ...st,
      wallet: {
        ...st.wallet,
        energy: premium ? st.wallet.energy : st.wallet.energy - 1,
        energyUpdatedAt: st.wallet.energy >= ENERGY_MAX ? Date.now() : st.wallet.energyUpdatedAt,
        gems: image && !premium ? st.wallet.gems - COST.photo : st.wallet.gems,
      },
      relations: { ...st.relations, [charId]: { ...st.relations[charId], messages: [...st.relations[charId].messages, msg], lastUserAt: Date.now(), neglectDaysApplied: 0 } },
    }));
    await sleep(600 + Math.random() * 1200); // « vu »
    try {
      const turn = await characterReply(c, stateRef.current.relations[charId], stateRef.current.settings);
      await deliver(c, turn);
    } catch (e) {
      update((st) => ({
        ...st,
        relations: { ...st.relations, [charId]: { ...st.relations[charId], messages: [...st.relations[charId].messages, sys('⚠️ ' + (e as Error).message)] } },
      }));
    }
    return true;
  };

  const match = (c: Character) => {
    update((s) => ({ ...s, relations: { ...s.relations, [c.id]: newRelation(c) } }));
    flash(`💘 Match avec ${c.name} !`);
  };

  const pass = (c: Character) => update((s) => ({ ...s, passed: [...s.passed, c.id] }));

  const w = state.wallet;
  const premium = isPremium(w);
  const unreadTotal = Object.values(state.relations).reduce((n, r) => n + r.unread, 0);

  let body: React.ReactNode;
  if (openChat && state.relations[openChat]) {
    body = (
      <ChatView
        state={state}
        charId={openChat}
        typing={!!typing[openChat]}
        onBack={() => setOpenChat(null)}
        onProfile={() => setProfile(openChat)}
        onSend={sendMessage}
        update={update}
        flash={flash}
        goShop={() => {
          setOpenChat(null);
          setTab('shop');
        }}
      />
    );
  } else if (tab === 'discover') {
    body = <Discover state={state} onMatch={match} onPass={pass} update={update} flash={flash} onOpenChat={(id) => { setOpenChat(id); setTab('chats'); }} />;
  } else if (tab === 'chats') {
    body = <ChatList state={state} typing={typing} onOpen={(id) => setOpenChat(id)} />;
  } else if (tab === 'shop') {
    body = <Shop state={state} update={update} flash={flash} />;
  } else {
    body = <SettingsView state={state} update={update} flash={flash} />;
  }

  return (
    <div className="app">
      {!openChat && (
        <header className="topbar">
          <div className="brand">AI Compagnion <span>Today</span></div>
          <div className="wallet">
            <span title="Messages">{premium ? '⚡∞' : `⚡${w.energy}`}</span>
            <span title="Gemmes">💎{w.gems}</span>
          </div>
        </header>
      )}
      <main className={openChat ? 'main chat-main' : 'main'}>{body}</main>
      {!openChat && (
        <nav className="tabs">
          <button className={tab === 'discover' ? 'on' : ''} onClick={() => setTab('discover')}>🔥<small>Découvrir</small></button>
          <button className={tab === 'chats' ? 'on' : ''} onClick={() => setTab('chats')}>
            💬<small>Discussions</small>
            {unreadTotal > 0 && <i className="badge">{unreadTotal}</i>}
          </button>
          <button className={tab === 'shop' ? 'on' : ''} onClick={() => setTab('shop')}>💎<small>Boutique</small></button>
          <button className={tab === 'settings' ? 'on' : ''} onClick={() => setTab('settings')}>⚙️<small>Réglages</small></button>
        </nav>
      )}
      {profile && <ProfileSheet state={state} charId={profile} onClose={() => setProfile(null)} update={update} flash={flash} />}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function sys(text: string): Msg {
  return { id: uid(), from: 'system', text, at: Date.now() };
}

/* ---------------- Découvrir (swipe) ---------------- */

function Discover({ state, onMatch, onPass, update, flash, onOpenChat }: {
  state: State;
  onMatch: (c: Character) => void;
  onPass: (c: Character) => void;
  update: (fn: (s: State) => State) => void;
  flash: (t: string) => void;
  onOpenChat: (id: string) => void;
}) {
  const deck = allCharacters(state).filter((c) => !state.relations[c.id] && !state.passed.includes(c.id));
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const top = deck[0];

  const finish = (dir: 1 | -1) => {
    if (!top) return;
    setDx(dir * 600);
    setTimeout(() => {
      if (dir === 1) onMatch(top);
      else onPass(top);
      setDx(0);
    }, 220);
  };

  return (
    <div className="discover">
      {top ? (
        <>
          <div className="stack">
            {deck[1] && <Card c={deck[1]} style={{ transform: 'scale(0.95) translateY(12px)', opacity: 0.6 }} />}
            <Card
              c={top}
              style={{ transform: `translateX(${dx}px) rotate(${dx / 18}deg)`, transition: drag === null ? 'transform .22s' : 'none' }}
              onPointerDown={(e) => {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                setDrag(e.clientX);
              }}
              onPointerMove={(e) => drag !== null && setDx(e.clientX - drag)}
              onPointerUp={() => {
                setDrag(null);
                if (dx > 110) finish(1);
                else if (dx < -110) finish(-1);
                else setDx(0);
              }}
              stamp={dx > 60 ? 'like' : dx < -60 ? 'nope' : null}
            />
          </div>
          <div className="swipe-btns">
            <button className="nope" onClick={() => finish(-1)}>✕</button>
            <button className="like" onClick={() => finish(1)}>♥</button>
          </div>
        </>
      ) : (
        <div className="empty">
          <p>Tu as vu tous les personnages 👀</p>
          {state.passed.length > 0 && (
            <button className="btn" onClick={() => update((s) => ({ ...s, passed: [] }))}>Revoir ceux que j'ai passés</button>
          )}
        </div>
      )}
      <button className="btn ghost create" onClick={() => setCreating(true)}>✨ Créer mon propre personnage ({COST.customChar} 💎)</button>
      {creating && <CreateChar state={state} update={update} flash={flash} onClose={() => setCreating(false)} onCreated={onOpenChat} />}
    </div>
  );
}

function Card({ c, style, stamp, ...rest }: { c: Character; style?: React.CSSProperties; stamp?: 'like' | 'nope' | null } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className="card" style={{ ...style, backgroundImage: `url("${avatarSvg(c)}")` }} {...rest}>
      {stamp && <div className={`stamp ${stamp}`}>{stamp === 'like' ? 'MATCH' : 'NON'}</div>}
      <div className="card-info">
        <h2>
          {c.name}
          {c.age ? <span>, {c.age}</span> : null}
        </h2>
        <div className="city">📍 {c.city}</div>
        <div className="tagline">{c.tagline}</div>
        <p>{c.bio}</p>
      </div>
    </div>
  );
}

function CreateChar({ state, update, flash, onClose, onCreated }: { state: State; update: (fn: (s: State) => State) => void; flash: (t: string) => void; onClose: () => void; onCreated: (id: string) => void }) {
  const [idea, setIdea] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!isPremium(state.wallet) && state.wallet.gems < COST.customChar) return flash('Pas assez de gemmes');
    setBusy(true);
    try {
      const g = await generateCharacter(state.settings, idea);
      const palette: [string, string][] = [['#a29bfe', '#2d3436'], ['#00b894', '#6c5ce7'], ['#fdcb6e', '#d63031'], ['#74b9ff', '#e84393']];
      const c: Character = {
        id: 'custom_' + uid(),
        name: g.name || 'Inconnu·e',
        age: Number(g.age) || 0,
        gender: (g.gender as Character['gender']) || 'nb',
        city: g.city || '',
        tagline: g.tagline || '',
        bio: g.bio || '',
        personality: g.personality || '',
        textingStyle: g.textingStyle || '',
        world: g.world || '',
        secrets: (g.secrets as Character['secrets']) || ['', '', ''],
        endings: g.endings || { good: '', bad: '' },
        opener: g.opener || 'Salut.',
        colors: palette[Math.floor(Math.random() * palette.length)],
        emoji: g.emoji || '✨',
        custom: true,
      };
      update((s) => ({
        ...s,
        customChars: [...s.customChars, c],
        wallet: isPremium(s.wallet) ? s.wallet : { ...s.wallet, gems: s.wallet.gems - COST.customChar },
        relations: { ...s.relations, [c.id]: newRelation(c) },
      }));
      flash(`✨ ${c.name} est né·e`);
      onClose();
      onCreated(c.id);
    } catch (e) {
      flash((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>Créer un personnage</h3>
        <p className="muted">Décris ton idée : métier, univers, caractère…</p>
        <textarea rows={4} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="Ex : une détective privée à Nice dans les années 60, fumeuse, très drôle" />
        <button className="btn" disabled={busy} onClick={go}>{busy ? 'Création…' : 'Créer'}</button>
      </div>
    </div>
  );
}

/* ---------------- Liste des discussions ---------------- */

function ChatList({ state, typing, onOpen }: { state: State; typing: Record<string, boolean>; onOpen: (id: string) => void }) {
  const rels = Object.values(state.relations).sort((a, b) => lastAt(b) - lastAt(a));
  if (!rels.length) return <div className="empty"><p>Aucune discussion. Va swiper dans Découvrir 🔥</p></div>;
  return (
    <ul className="chatlist">
      {rels.map((r) => {
        const c = getChar(state, r.charId);
        if (!c) return null;
        const last = [...r.messages].reverse().find((m) => m.from !== 'system');
        return (
          <li key={r.charId} onClick={() => onOpen(r.charId)} className={r.status}>
            <img src={avatarSvg(c, 120)} alt="" />
            <div className="cl-mid">
              <div className="cl-name">
                {c.name} <StatusPill r={r} />
              </div>
              <div className="cl-last">{typing[r.charId] ? <em>écrit…</em> : last ? (last.from === 'user' ? 'Toi : ' : '') + (last.text || '📷 Photo') : ''}</div>
            </div>
            <div className="cl-right">
              <small>{timeAgo(lastAt(r))}</small>
              {r.unread > 0 && <i className="badge">{r.unread}</i>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function StatusPill({ r }: { r: Relation }) {
  if (r.status === 'left') return <span className="pill left">parti·e</span>;
  if (r.status === 'ended') return <span className="pill ended">fin ★</span>;
  if (r.status === 'cold') return <span className="pill cold">froid</span>;
  return <span className="pill">{heart(r.affinity)}</span>;
}

const heart = (a: number) => (a >= 85 ? '❤️‍🔥' : a >= 60 ? '❤️' : a >= 35 ? '🧡' : '🤍');
const lastAt = (r: Relation) => Math.max(r.lastUserAt, r.lastCharAt);

function timeAgo(t: number) {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'maintenant';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} j`;
}

/* ---------------- Conversation ---------------- */

function ChatView({ state, charId, typing, onBack, onProfile, onSend, update, flash, goShop }: {
  state: State;
  charId: string;
  typing: boolean;
  onBack: () => void;
  onProfile: () => void;
  onSend: (id: string, text: string, image?: string) => Promise<boolean | 'energy' | 'gems'>;
  update: (fn: (s: State) => State) => void;
  flash: (t: string) => void;
  goShop: () => void;
}) {
  const c = getChar(state, charId)!;
  const r = state.relations[charId];
  const [text, setText] = useState('');
  const [noEnergy, setNoEnergy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (r.unread) update((s) => ({ ...s, relations: { ...s.relations, [charId]: { ...s.relations[charId], unread: 0 } } }));
  }, [r.unread, charId, update]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [r.messages.length, typing]);

  const send = async (img?: string) => {
    const t = text.trim();
    if (!t && !img) return;
    setText('');
    const res = await onSend(charId, t, img);
    if (res === 'energy') {
      setText(t);
      setNoEnergy(true);
    } else if (res === 'gems') flash(`Une photo coûte ${COST.photo} 💎`);
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    const data = await resizeImage(f, 1024);
    send(data);
  };

  const closed = r.status === 'left' || r.status === 'ended';
  const w = state.wallet;
  const premium = isPremium(w);

  return (
    <div className="chat">
      <header className="chat-head">
        <button className="back" onClick={onBack}>‹</button>
        <img src={avatarSvg(c, 80)} alt="" onClick={onProfile} />
        <div className="ch-mid" onClick={onProfile}>
          <div className="ch-name">{c.name}</div>
          <div className="ch-sub">{typing ? 'écrit…' : r.status === 'left' ? 'hors ligne' : `${heart(r.affinity)} ${r.affinity}/100 · ${r.mood}`}</div>
        </div>
        <div className="ch-energy">{premium ? '⚡∞' : `⚡${w.energy}`}</div>
      </header>
      <div className="messages">
        {r.messages.map((m) =>
          m.from === 'system' ? (
            <div key={m.id} className="sysmsg">{m.text}</div>
          ) : (
            <div key={m.id} className={`bubble ${m.from}`}>
              {m.image && <img src={m.image} alt="" />}
              {m.text && <span>{m.text}</span>}
            </div>
          ),
        )}
        {typing && (
          <div className="bubble char typing">
            <i />
            <i />
            <i />
          </div>
        )}
        <div ref={endRef} />
      </div>
      {closed ? (
        <div className="closed">
          {r.status === 'left' ? (
            <>
              <p>{c.name} ne répond plus.</p>
              <button
                className="btn"
                onClick={() => {
                  if (!premium && w.gems < COST.revive) return flash('Pas assez de gemmes');
                  update((s) => ({
                    ...s,
                    wallet: premium ? s.wallet : { ...s.wallet, gems: s.wallet.gems - COST.revive },
                    relations: {
                      ...s.relations,
                      [charId]: { ...s.relations[charId], status: 'cold', affinity: 15, ending: undefined, lastUserAt: Date.now(), neglectDaysApplied: 0, messages: [...s.relations[charId].messages, sys(`💌 Tu as envoyé une lettre d'excuses. ${c.name} accepte de lire ton prochain message…`)] },
                    },
                  }));
                }}
              >
                💌 Lettre d'excuses ({COST.revive} 💎)
              </button>
            </>
          ) : (
            <p>🌟 Histoire terminée : fin heureuse.</p>
          )}
        </div>
      ) : (
        <div className="composer">
          <button className="icon" onClick={() => fileRef.current?.click()} title={`Photo (${COST.photo} 💎)`}>📷</button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <input
            className="text"
            value={text}
            placeholder={`Écris à ${c.name}…`}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
          />
          <button className="send" onClick={() => send()} disabled={!text.trim()}>➤</button>
        </div>
      )}
      {noEnergy && (
        <div className="sheet-bg" onClick={() => setNoEnergy(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>Plus de messages ⚡</h3>
            <p className="muted">Prochain message gratuit dans {Math.ceil(nextEnergyIn(w) / 60000)} min.</p>
            <button
              className="btn"
              onClick={() => {
                if (w.gems < COST.refill) return flash('Pas assez de gemmes');
                update((s) => ({ ...s, wallet: { ...s.wallet, gems: s.wallet.gems - COST.refill, energy: ENERGY_MAX, energyUpdatedAt: Date.now() } }));
                setNoEnergy(false);
              }}
            >
              Recharger ({COST.refill} 💎)
            </button>
            <button className="btn ghost" onClick={goShop}>Passer Premium (illimité)</button>
          </div>
        </div>
      )}
    </div>
  );
}

function resizeImage(file: File, max: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale);
      cv.height = Math.round(img.height * scale);
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ---------------- Fiche personnage ---------------- */

function ProfileSheet({ state, charId, onClose, update, flash }: { state: State; charId: string; onClose: () => void; update: (fn: (s: State) => State) => void; flash: (t: string) => void }) {
  const c = getChar(state, charId)!;
  const r = state.relations[charId];
  const [hint, setHint] = useState<string | null>(null);
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet profile" onClick={(e) => e.stopPropagation()}>
        <img className="pf-img" src={avatarSvg(c)} alt="" />
        <h3>
          {c.name}
          {c.age ? `, ${c.age}` : ''}
        </h3>
        <div className="muted">📍 {c.city} · {c.tagline}</div>
        <div className="aff">
          <div className="aff-bar"><div style={{ width: `${r.affinity}%` }} /></div>
          <small>Affinité {r.affinity}/100 · humeur : {r.mood}</small>
        </div>
        <h4>Secrets ({r.secretsUnlocked}/3)</h4>
        <ul className="secrets">
          {c.secrets.map((s, i) => (
            <li key={i} className={i < r.secretsUnlocked ? 'open' : ''}>
              {i < r.secretsUnlocked ? `🔓 ${s}` : `🔒 Débloqué vers ${SECRET_THRESHOLDS[i]} d'affinité`}
            </li>
          ))}
        </ul>
        {r.secretsUnlocked < 3 && (
          hint ? (
            <p className="hint">💡 {hint}</p>
          ) : (
            <button
              className="btn ghost"
              onClick={() => {
                if (!isPremium(state.wallet) && state.wallet.gems < COST.hint) return flash('Pas assez de gemmes');
                const s = c.secrets[r.secretsUnlocked];
                const words = s.split(' ');
                setHint(words.slice(0, Math.ceil(words.length / 3)).join(' ') + '…');
                if (!isPremium(state.wallet)) update((st) => ({ ...st, wallet: { ...st.wallet, gems: st.wallet.gems - COST.hint } }));
              }}
            >
              💡 Indice sur le prochain secret ({COST.hint} 💎)
            </button>
          )
        )}
        <h4>Ce que {c.name} retient de toi</h4>
        {r.memory.facts.length || r.memory.summary ? (
          <>
            {r.memory.summary && <p className="muted">{r.memory.summary}</p>}
            <ul className="facts">{r.memory.facts.slice(-12).map((f, i) => <li key={i}>{f}</li>)}</ul>
          </>
        ) : (
          <p className="muted">Rien encore. Parle-lui de toi.</p>
        )}
        <button
          className="btn danger"
          onClick={() => {
            update((s) => {
              const rel = { ...s.relations };
              delete rel[charId];
              return { ...s, relations: rel, passed: [...s.passed, charId] };
            });
            onClose();
          }}
        >
          Supprimer la discussion
        </button>
      </div>
    </div>
  );
}

/* ---------------- Boutique ---------------- */

const PACKS = [
  { gems: 400, price: '4,99 €' },
  { gems: 1000, price: '9,99 €', tag: 'Meilleur choix' },
  { gems: 2500, price: '19,99 €' },
  { gems: 6000, price: '44,99 €', tag: '+20 %' },
];
const PLANS = [
  { days: 7, label: 'Semaine', price: '6,99 €' },
  { days: 30, label: 'Mois', price: '17,99 €', tag: 'Populaire' },
  { days: 365, label: 'Année', price: '119,99 €', tag: '-45 %' },
];

function Shop({ state, update, flash }: { state: State; update: (fn: (s: State) => State) => void; flash: (t: string) => void }) {
  const w = state.wallet;
  return (
    <div className="shop">
      <div className="demo">Mode démo : aucun paiement réel. Le paiement Google Play arrive dans une prochaine version.</div>
      <h3>Premium ⭐</h3>
      <p className="muted">Messages illimités, photos, indices et personnages perso sans gemmes.</p>
      {isPremium(w) && <p className="ok">Premium actif jusqu'au {new Date(w.premiumUntil).toLocaleDateString('fr-FR')}</p>}
      <div className="grid">
        {PLANS.map((p) => (
          <button
            key={p.days}
            className="offer premium"
            onClick={() => {
              update((s) => ({ ...s, wallet: { ...s.wallet, premiumUntil: Math.max(Date.now(), s.wallet.premiumUntil) + p.days * 86_400_000 } }));
              flash('⭐ Premium activé (démo)');
            }}
          >
            {p.tag && <em>{p.tag}</em>}
            <b>{p.label}</b>
            <span>{p.price}</span>
          </button>
        ))}
      </div>
      <h3>Gemmes 💎</h3>
      <div className="grid">
        {PACKS.map((p) => (
          <button
            key={p.gems}
            className="offer"
            onClick={() => {
              update((s) => ({ ...s, wallet: { ...s.wallet, gems: s.wallet.gems + p.gems } }));
              flash(`+${p.gems} 💎 (démo)`);
            }}
          >
            {p.tag && <em>{p.tag}</em>}
            <b>{p.gems} 💎</b>
            <span>{p.price}</span>
          </button>
        ))}
      </div>
      <h3>À quoi servent les gemmes</h3>
      <ul className="uses">
        <li>⚡ Recharger les messages : {COST.refill} 💎</li>
        <li>📷 Envoyer une photo : {COST.photo} 💎</li>
        <li>💡 Indice sur un secret : {COST.hint} 💎</li>
        <li>💌 Faire revenir un personnage parti : {COST.revive} 💎</li>
        <li>✨ Créer un personnage : {COST.customChar} 💎</li>
      </ul>
      <p className="muted">+25 💎 offertes chaque jour. +1 message gratuit toutes les 4 min (max {ENERGY_MAX}).</p>
    </div>
  );
}

/* ---------------- Réglages ---------------- */

function SettingsView({ state, update, flash }: { state: State; update: (fn: (s: State) => State) => void; flash: (t: string) => void }) {
  const s = state.settings;
  const set = (patch: Partial<State['settings']>) => update((st) => ({ ...st, settings: { ...st.settings, ...patch } }));
  return (
    <div className="settings">
      <label>
        Ton prénom
        <input value={s.userName} onChange={(e) => set({ userName: e.target.value })} placeholder="Comment les personnages t'appellent" />
      </label>
      <label>
        À propos de toi
        <textarea rows={3} value={s.aboutMe} onChange={(e) => set({ aboutMe: e.target.value })} placeholder="Âge, passions, ce que tu cherches…" />
      </label>
      <label>
        Clé API Anthropic
        <input type="password" value={s.apiKey} onChange={(e) => set({ apiKey: e.target.value.trim() })} placeholder="sk-ant-…" />
        <small className="muted">Stockée uniquement sur ce téléphone. À créer sur console.anthropic.com.</small>
      </label>
      <label>
        Modèle
        <select value={s.model} onChange={(e) => set({ model: e.target.value })}>
          <option value="claude-sonnet-5-5">Claude Sonnet 5.5 (recommandé)</option>
          <option value="claude-haiku-5-5">Claude Haiku 5.5 (rapide, économique)</option>
          <option value="claude-opus-5-5">Claude Opus 5.5 (le plus riche)</option>
        </select>
      </label>
      <label className="row">
        <input type="checkbox" checked={s.notifications} onChange={(e) => set({ notifications: e.target.checked })} />
        Notifications (les personnages t'écrivent)
      </label>
      <button
        className="btn danger"
        onClick={() => {
          if (!confirmReset()) return;
          localStorage.clear();
          location.reload();
        }}
      >
        Tout réinitialiser
      </button>
      <p className="muted small">
        AI Compagnion Today · v1.0 · Les personnages sont fictifs et générés par IA. 18+.
      </p>
      <button className="btn ghost" onClick={() => flash('Tout est enregistré automatiquement ✓')}>Enregistrer</button>
    </div>
  );
}

let resetArmed = 0;
function confirmReset() {
  // Double appui au lieu d'une boîte de dialogue bloquante
  if (Date.now() - resetArmed < 3000) return true;
  resetArmed = Date.now();
  const el = document.querySelector('.toast');
  if (!el) {
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = 'Appuie encore pour tout effacer';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 2500);
  }
  return false;
}
