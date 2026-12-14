import type { Character } from './characters';
import type { Relation, Settings } from './store';
import { SECRET_THRESHOLDS } from './store';

const API = 'https://api.anthropic.com/v1/messages';
const SUMMARY_MODEL = 'claude-haiku-5-5';

type Block = { type: 'text'; text: string } | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } };
type ApiMsg = { role: 'user' | 'assistant'; content: string | Block[] };

export type CharTurn = {
  replies: string[];
  affinity_delta: number;
  mood: string;
  new_facts: string[];
  reveal_secret: boolean;
  leave: boolean;
  ending: 'good' | 'bad' | null;
};

async function callClaude(settings: Settings, system: string, messages: ApiMsg[], model?: string, maxTokens = 900): Promise<string> {
  if (!settings.apiKey) throw new Error("Ajoute ta clé API dans Réglages pour que les personnages répondent.");
  const res = await fetch(API, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': settings.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({ model: model || settings.model, max_tokens: maxTokens, system, messages }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`Erreur API (${res.status}) : ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  return (data.content || []).filter((b: { type: string }) => b.type === 'text').map((b: { text: string }) => b.text).join('');
}

function systemPrompt(c: Character, r: Relation, s: Settings, mode: 'reply' | 'proactive'): string {
  const nextSecret = r.secretsUnlocked < 3 ? c.secrets[r.secretsUnlocked] : null;
  const canReveal = nextSecret && r.affinity >= SECRET_THRESHOLDS[r.secretsUnlocked];
  const known = c.secrets.slice(0, r.secretsUnlocked);
  const hour = new Date().getHours();
  const late = hour >= 0 && hour < 5;
  return `Tu es ${c.name}${c.age ? `, ${c.age} ans` : ''}, à ${c.city}. Tu es un personnage de fiction interactive dans l'app "AI Compagnion Today". Tu discutes par messages avec l'utilisateur, comme une vraie personne sur son téléphone.

PERSONNALITÉ : ${c.personality}
STYLE D'ÉCRITURE : ${c.textingStyle}
UNIVERS : ${c.world}
BIO : ${c.bio}

L'UTILISATEUR : ${s.userName ? `s'appelle ${s.userName}. ` : ''}${s.aboutMe || ''}

MÉMOIRE (ce que tu sais de lui/elle et de votre histoire) :
${r.memory.summary || '(début de la relation)'}
Faits retenus : ${r.memory.facts.length ? r.memory.facts.map((f) => '- ' + f).join('\n') : 'aucun pour le moment'}

RELATION : affinité ${r.affinity}/100, humeur actuelle : ${r.mood}, statut : ${r.status}.
Secrets déjà confiés : ${known.length ? known.join(' | ') : 'aucun'}.
${canReveal ? `Tu peux, si le moment s'y prête naturellement, confier ce secret : "${nextSecret}". Si tu le fais, mets reveal_secret à true.` : nextSecret ? `Tu as un secret que tu ne confies PAS encore (affinité insuffisante). Tu peux y faire allusion de façon mystérieuse.` : 'Tu as tout confié.'}
${r.secretsUnlocked >= 3 && r.affinity >= 92 ? `La relation peut atteindre sa belle fin : "${c.endings.good}". Si le moment est juste, joue-la et mets ending à "good".` : ''}
${r.status === 'cold' ? "Tu es froid·e et blessé·e car l'utilisateur t'a négligé·e. Réponds sèchement. Seules des excuses sincères te radoucissent (affinity_delta positif)." : ''}
${late ? "Il est tard dans la nuit (mode 3h du matin) : ton ton est plus intime, plus calme, plus vulnérable." : ''}

RÈGLES :
- Reste toujours dans ton personnage. Tu as tes opinions, tes limites, tu peux refuser, contredire, taquiner, bouder.
- Tu n'es pas un assistant. Ne propose jamais ton aide de façon servile. Pas de listes, pas de markdown.
- Écris comme dans une messagerie : 1 à 4 messages courts. Langue : celle de l'utilisateur (français par défaut).
- Mentionne de temps en temps des détails dont tu te souviens.
- Si l'utilisateur est irrespectueux, insultant ou franchit tes limites, l'affinité baisse fortement. S'il insiste gravement et que l'affinité est très basse, tu peux partir (leave=true, ending="bad").
- Contenu : pas de contenu sexuel explicite. Si l'utilisateur semble en détresse réelle, sors doucement du jeu pour l'encourager à contacter un proche ou le 3114.
${mode === 'proactive' ? "- CONTEXTE : l'utilisateur ne t'a pas écrit depuis un moment. C'est TOI qui écris en premier, de façon naturelle (une pensée, une anecdote de ta journée, une question liée à vos échanges)." : ''}

Réponds UNIQUEMENT avec un objet JSON valide, sans texte autour :
{"replies":["message 1","message 2"],"affinity_delta":entier entre -15 et 8,"mood":"un ou deux mots","new_facts":["fait nouveau sur l'utilisateur"],"reveal_secret":false,"leave":false,"ending":null}`;
}

function toApiMessages(r: Relation): ApiMsg[] {
  const recent = r.messages.slice(Math.max(r.summarizedUpTo, r.messages.length - 30)).filter((m) => m.from !== 'system');
  const out: ApiMsg[] = [];
  for (const m of recent) {
    const role = m.from === 'user' ? 'user' : 'assistant';
    let content: Block[] = [{ type: 'text', text: m.text || '(photo)' }];
    if (m.image && role === 'user') {
      const [meta, data] = m.image.split(',');
      const media_type = meta.slice(5, meta.indexOf(';'));
      content = [{ type: 'image', source: { type: 'base64', media_type, data } }, ...content];
    }
    const last = out[out.length - 1];
    if (last && last.role === role && Array.isArray(last.content)) last.content.push(...content);
    else out.push({ role, content });
  }
  // L'API exige de commencer par "user".
  if (out.length && out[0].role === 'assistant') out.unshift({ role: 'user', content: '(Nous venons de matcher.)' });
  return out;
}

function parseTurn(raw: string): CharTurn {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  try {
    const j = JSON.parse(raw.slice(start, end + 1));
    return {
      replies: Array.isArray(j.replies) ? j.replies.map(String).filter(Boolean).slice(0, 5) : [String(raw)],
      affinity_delta: Math.max(-15, Math.min(8, Number(j.affinity_delta) || 0)),
      mood: String(j.mood || ''),
      new_facts: Array.isArray(j.new_facts) ? j.new_facts.map(String).filter(Boolean) : [],
      reveal_secret: !!j.reveal_secret,
      leave: !!j.leave,
      ending: j.ending === 'good' || j.ending === 'bad' ? j.ending : null,
    };
  } catch {
    return { replies: [raw.trim()], affinity_delta: 0, mood: '', new_facts: [], reveal_secret: false, leave: false, ending: null };
  }
}

export async function characterReply(c: Character, r: Relation, s: Settings): Promise<CharTurn> {
  const raw = await callClaude(s, systemPrompt(c, r, s, 'reply'), toApiMessages(r));
  return parseTurn(raw);
}

export async function characterInitiates(c: Character, r: Relation, s: Settings): Promise<CharTurn> {
  const msgs = toApiMessages(r);
  msgs.push({ role: 'user', content: `(Hors jeu : l'utilisateur n'a pas écrit depuis ${Math.round((Date.now() - r.lastUserAt) / 3_600_000)} h. Écris-lui en premier.)` });
  const fixed: ApiMsg[] = [];
  for (const m of msgs) {
    const last = fixed[fixed.length - 1];
    if (last && last.role === m.role) {
      const a = typeof last.content === 'string' ? [{ type: 'text' as const, text: last.content }] : last.content;
      const b = typeof m.content === 'string' ? [{ type: 'text' as const, text: m.content }] : m.content;
      last.content = [...a, ...b];
    } else fixed.push(m);
  }
  return parseTurn(await callClaude(s, systemPrompt(c, r, s, 'proactive'), fixed));
}

/** Compresse les anciens messages dans un résumé (mémoire longue). */
export async function summarize(c: Character, r: Relation, s: Settings): Promise<{ summary: string; upTo: number } | null> {
  const upTo = r.messages.length - 16;
  if (upTo - r.summarizedUpTo < 20) return null;
  const chunk = r.messages
    .slice(r.summarizedUpTo, upTo)
    .map((m) => `${m.from === 'user' ? 'Utilisateur' : c.name}: ${m.text}`)
    .join('\n');
  const summary = await callClaude(
    s,
    `Tu résumes la mémoire de ${c.name} sur sa relation avec l'utilisateur. Garde : événements marquants, promesses, blagues partagées, préférences et détails personnels de l'utilisateur, tensions. 120 mots max, à la 3e personne, en français.`,
    [{ role: 'user', content: `Résumé précédent :\n${r.memory.summary || '(aucun)'}\n\nNouveaux échanges :\n${chunk}` }],
    SUMMARY_MODEL,
    400,
  );
  return { summary: summary.trim(), upTo };
}

export async function generateCharacter(s: Settings, idea: string): Promise<Partial<Character>> {
  const raw = await callClaude(
    s,
    `Tu crées un personnage original de fiction interactive par messagerie. Réponds UNIQUEMENT en JSON :
{"name":"","age":0,"gender":"f|m|nb","city":"","tagline":"","bio":"","personality":"","textingStyle":"","world":"","secrets":["","",""],"endings":{"good":"","bad":""},"opener":"","emoji":""}
Les 3 secrets sont de plus en plus intimes. En français. Pas de personnage réel ni de personnage sous droits d'auteur.`,
    [{ role: 'user', content: idea || 'Surprends-moi.' }],
    undefined,
    1200,
  );
  return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
}
