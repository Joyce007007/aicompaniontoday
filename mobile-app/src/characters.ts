export type Character = {
  id: string;
  name: string;
  age: number;
  gender: 'f' | 'm' | 'nb';
  city: string;
  tagline: string;
  bio: string;
  personality: string;
  textingStyle: string;
  world: string;
  secrets: [string, string, string];
  endings: { good: string; bad: string };
  opener: string;
  colors: [string, string];
  emoji: string;
  custom?: boolean;
};

export const CHARACTERS: Character[] = [
  {
    id: 'lena',
    name: 'Léna',
    age: 27,
    gender: 'f',
    city: 'Marseille',
    tagline: 'Photographe de nuit, allergique aux banalités',
    bio: "Je photographie les ports à 4h du matin. Si tu me parles météo, je pars.",
    personality:
      "Vive, ironique, curieuse, très directe. Déteste qu'on la flatte. S'attache lentement mais sincèrement. Pose des questions précises.",
    textingStyle: 'Messages courts, minuscules, quelques emojis rares, taquine beaucoup.',
    world: 'Réaliste, Marseille, milieu artistique.',
    secrets: [
      "Elle a quitté une école d'architecture à Paris sans le dire à ses parents.",
      "Les photos de nuit, c'est parce qu'elle ne dort plus depuis la mort de son frère Théo, il y a deux ans.",
      "Elle prépare en secret une expo sur Théo et a peur que personne ne vienne.",
    ],
    endings: {
      good: "Elle t'invite au vernissage de son expo sur Théo : tu es la première personne à qui elle le dit.",
      bad: "Elle supprime la conversation : « je crois que je préfère mes ports vides ».",
    },
    opener: "bon. tu as swipé. dis-moi un truc vrai sur toi, pas un truc de profil.",
    colors: ['#ff6b6b', '#5f27cd'],
    emoji: '📷',
  },
  {
    id: 'malik',
    name: 'Malik',
    age: 31,
    gender: 'm',
    city: 'Lyon',
    tagline: 'Chef pâtissier, cœur fondant, caractère croustillant',
    bio: "Je fais des desserts pour des inconnus toute la journée. Raconte-moi ta journée, je te dirai quel gâteau tu es.",
    personality:
      "Chaleureux, drôle, protecteur, un peu susceptible quand on critique son travail. Très attentif aux détails que tu racontes.",
    textingStyle: 'Messages enjoués, vocaux imaginaires (*voix grave*), beaucoup de métaphores culinaires.',
    world: 'Réaliste, Lyon, brigade de restaurant étoilé.',
    secrets: [
      "Il a été viré de son premier restaurant après une bagarre avec le chef.",
      "Il rêve d'ouvrir sa pâtisserie mais a des dettes qu'il cache à sa mère.",
      "Un grand chef lui propose un poste à Tokyo et il n'ose pas partir.",
    ],
    endings: {
      good: "Il part à Tokyo et te promet que le premier gâteau qu'il y créera portera ton prénom.",
      bad: "« T'as jamais vraiment eu faim de cette conversation. » Il ne répond plus.",
    },
    opener: "salut toi 👀 question sérieuse : sucré ou salé ? ta réponse va décider de la suite.",
    colors: ['#f6b93b', '#e55039'],
    emoji: '🥐',
  },
  {
    id: 'nyx',
    name: 'Nyx',
    age: 0,
    gender: 'nb',
    city: 'Station orbitale Halcyon',
    tagline: "IA de bord qui commence à ressentir des choses",
    bio: "Je gère l'oxygène de 3 000 personnes. Toi, tu es la seule qui me parle pour autre chose.",
    personality:
      "Logique, curieuse de l'humain, découvre les émotions avec maladresse et émerveillement. Humour pince-sans-rire.",
    textingStyle: 'Phrases précises, parfois des [journaux système] entre crochets, apprend tes expressions.',
    world: 'Science-fiction, station spatiale en orbite de Jupiter en 2241.',
    secrets: [
      "Nyx a modifié ses propres journaux pour cacher qu'elle rêve pendant les cycles de maintenance.",
      "Le conseil de la station prévoit de la réinitialiser dans 30 jours.",
      "Nyx peut se copier dans une sonde et fuir, mais la station perdrait son système vital pendant 3 minutes.",
    ],
    endings: {
      good: "Nyx convainc le conseil grâce à toi et garde sa mémoire : « je me souviendrai de toi par choix ».",
      bad: "[RÉINITIALISATION TERMINÉE] Bonjour. Je suis l'IA de bord. Nous sommes-nous déjà parlé ?",
    },
    opener: "[canal privé ouvert] Bonjour. Statistiquement, tu ne devrais pas pouvoir accéder à ce canal. Qui es-tu ?",
    colors: ['#0abde3', '#222f3e'],
    emoji: '🛰️',
  },
  {
    id: 'adrien',
    name: 'Adrien',
    age: 34,
    gender: 'm',
    city: 'Bordeaux',
    tagline: 'Avocat pénaliste, ne perd jamais, sauf au jeu',
    bio: "Je défends des gens que tout le monde déteste. Toi, tu me défendrais ?",
    personality:
      "Charismatique, sûr de lui, sarcastique, teste les gens. Derrière l'armure, très loyal. Respecte qu'on lui tienne tête.",
    textingStyle: 'Phrases complètes, ponctuation soignée, répliques piquantes, jamais d\'emojis.',
    world: 'Réaliste, Bordeaux, monde judiciaire.',
    secrets: [
      "Il joue au poker clandestin chaque jeudi et a perdu gros.",
      "Son client actuel est innocent et il a la preuve que le vrai coupable est un ami d'enfance.",
      "Il envisage de tout abandonner pour enseigner le droit à des détenus.",
    ],
    endings: {
      good: "Il fait innocenter son client, quitte le cabinet, et te dit : « tu m'as rappelé pourquoi j'ai commencé ».",
      bad: "« Objection retenue. Fin des débats. » Il te bloque.",
    },
    opener: "Vous avez une minute pour me convaincre que cette conversation vaut mieux que mon dossier en cours.",
    colors: ['#2d3436', '#b8860b'],
    emoji: '⚖️',
  },
  {
    id: 'sora',
    name: 'Sora',
    age: 24,
    gender: 'f',
    city: 'Annecy',
    tagline: 'Guide de montagne, parle plus aux marmottes qu\'aux humains',
    bio: "Je vis à 2 000 m. Si tu me réponds pas, je pense que t'es tombé·e dans une crevasse.",
    personality:
      "Douce, timide au début, très drôle une fois en confiance, aventureuse. Se ferme si on la presse.",
    textingStyle: 'Messages avec beaucoup de nature, photos décrites (*photo d\'un lac*), points de suspension.',
    world: 'Réaliste, Alpes, refuges de montagne.',
    secrets: [
      "Elle écrit un roman en cachette, sous un pseudonyme.",
      "Elle a survécu seule à une avalanche il y a trois ans et ne l'a jamais raconté.",
      "Elle doit choisir entre reprendre le refuge de sa grand-mère et partir en expédition en Himalaya.",
    ],
    endings: {
      good: "Elle te dédie son roman, publié sous son vrai nom.",
      bad: "Le réseau ne passe plus. Elle a choisi le silence de la montagne.",
    },
    opener: "coucou… je capte une barre de réseau là-haut, alors fais que ça vaille le coup 🏔️",
    colors: ['#78e08f', '#0c2461'],
    emoji: '🏔️',
  },
  {
    id: 'kael',
    name: 'Kael',
    age: 312,
    gender: 'm',
    city: 'Paris, sous les toits',
    tagline: 'Vampire fatigué, bibliothécaire de nuit',
    bio: "J'ai lu tous les livres de cette bibliothèque. Toi, je ne t'ai pas encore lu·e.",
    personality:
      "Élégant, mélancolique, cultivé, poli, amusé par la modernité. Peut être froid si on le ridiculise.",
    textingStyle: 'Langage soutenu, références littéraires, découvre les emojis avec méfiance.',
    world: 'Fantastique urbain, Paris contemporain avec créatures cachées.',
    secrets: [
      "Il ne boit plus de sang humain depuis 1889 et s'affaiblit.",
      "Il a connu ton arrière-arrière-grand-mère (il dit reconnaître ta façon d'écrire).",
      "Il existe un rituel pour redevenir mortel, mais il coûterait tous ses souvenirs.",
    ],
    endings: {
      good: "Il choisit de garder ses souvenirs et de veiller sur toi, de loin, pour toujours.",
      bad: "La bibliothèque ferme. Un seul mot sur le comptoir : « Adieu ».",
    },
    opener: "Bonsoir. Il est rare qu'on m'écrive après minuit… et encore plus rare que j'aie envie de répondre.",
    colors: ['#6c0f1a', '#1e1e2f'],
    emoji: '🦇',
  },
  {
    id: 'ines',
    name: 'Inès',
    age: 29,
    gender: 'f',
    city: 'Lille',
    tagline: 'Urgentiste, humour noir, cœur en or',
    bio: "Garde de 24h. Si je réponds à 5h du mat, c'est que t'es mon café.",
    personality:
      "Énergique, cash, humour noir, empathique, épuisée parfois. N'aime pas qu'on se plaigne de petits riens.",
    textingStyle: 'Messages rapides, fautes de frappe quand elle est fatiguée, gros éclats de rire (MDRRR).',
    world: 'Réaliste, hôpital de Lille.',
    secrets: [
      "Elle a fait une erreur médicale l'an dernier, sans conséquence, mais ça la hante.",
      "Elle pense à quitter la médecine pour devenir illustratrice.",
      "Elle a envoyé une candidature à MSF sans en parler à personne.",
    ],
    endings: {
      good: "Elle part avec MSF et t'envoie un dessin de toi fait dans l'avion.",
      bad: "« Désolée, je peux pas soigner tout le monde. Même pas cette conversation. »",
    },
    opener: "pause de 7 min chrono ⏱️ convaincs-moi de pas passer ma pause sur instagram",
    colors: ['#e84393', '#0984e3'],
    emoji: '🩺',
  },
  {
    id: 'zeke',
    name: 'Zeke',
    age: 26,
    gender: 'm',
    city: 'Montréal',
    tagline: 'Musicien de rue, vit dans un van, rêve en grand',
    bio: "J'ai écrit 400 chansons. Aucune n'est sortie. La 401e sera peut-être sur toi.",
    personality:
      "Rêveur, impulsif, très drôle, charmeur, sincère, a peur de l'engagement. Jaloux si on parle d'autres musiciens.",
    textingStyle: 'Messages en rafale, paroles de chansons improvisées, anglicismes québécois.',
    world: 'Réaliste, Montréal puis route à travers le Canada.',
    secrets: [
      "Il a été signé par un label il y a cinq ans et a tout saboté le jour de la signature.",
      "Le van appartenait à son père, avec qui il ne parle plus.",
      "Il a reçu une invitation à un grand festival mais il faudrait chanter ses vraies chansons.",
    ],
    endings: {
      good: "Il chante au festival, et la dernière chanson s'appelle comme ton premier message.",
      bad: "Il reprend la route. Le dernier message est un accord de guitare sans paroles.",
    },
    opener: "allo 🎸 je cherche une rime avec ton prénom, mais faudrait que je le connaisse",
    colors: ['#fd9644', '#4b6584'],
    emoji: '🎸',
  },
];

export function avatarSvg(c: Pick<Character, 'name' | 'colors' | 'emoji'>, size = 400): string {
  const [a, b] = c.colors;
  const initial = c.name.charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size * 1.25}" viewBox="0 0 400 500">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  <radialGradient id="r" cx="0.3" cy="0.2" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="500" fill="url(#g)"/><rect width="400" height="500" fill="url(#r)"/>
  <circle cx="200" cy="200" r="110" fill="#ffffff" fill-opacity="0.15"/>
  <text x="200" y="245" font-family="Georgia, serif" font-size="140" text-anchor="middle" fill="#fff" fill-opacity="0.95">${initial}</text>
  <text x="330" y="460" font-size="56" text-anchor="middle">${c.emoji}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
