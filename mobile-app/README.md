# AI Compagnion Today

App Android de fiction interactive : on swipe des personnages IA originaux, on discute avec eux par messages, ils se souviennent de toi, leur affinité évolue, ils confient des secrets… ou partent si on les néglige.

## Fonctionnalités
- Découverte en cartes swipe, 8 personnages originaux + création de personnages par IA
- Chat IA (Claude) avec rythme humain, plusieurs bulles, indicateur « écrit… »
- Mémoire longue (faits + résumé automatique)
- Affinité, humeur, refroidissement par négligence, départ, lettre d'excuses
- 3 secrets par personnage, fins heureuse / triste, mode « 3 h du matin »
- Le personnage écrit en premier, notifications locales
- Énergie (messages gratuits qui se rechargent), gemmes, Premium (démo, sans paiement réel)
- Envoi de photos commentées par le personnage

## Développement
```
npm install
npm run dev          # navigateur
npm run build && npx cap sync android   # Node 24 requis pour la CLI Capacitor
```
L'APK est compilé par GitHub Actions à chaque push sur la branche `android-app` et publié dans Releases.

## Clé API
Dans Réglages, coller une clé API Anthropic (console.anthropic.com). Elle reste sur le téléphone.
