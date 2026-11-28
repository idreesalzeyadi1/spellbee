# 🏆 SpellClimb Arena — Real-Time Spelling Bee Staircase Race

A complete **3-Screen Classroom & Online Multiplayer Spelling Bee Competition System** built with **Node.js, Express, Socket.IO, and Tailwind CSS**.

## ✨ What's Included
1. **Teacher / Host Control Panel (`http://localhost:3000/`)**
   - Supports **1v1 Duel**, **2v2 Team Relay**, and **1v1v1v1v1 (Free-For-All up to 8 players)**.
   - Configurable staircase length (5 to 15 stages) & custom `WORD | Clue` lists.
2. **Projector Spectator Screen (`http://localhost:3000/spectator.html`)**
   - **Live Video-Like Animated Stage Backdrop:** Sweeping stadium spotlights, moving aurora waves, scrolling cyber grid, shooting light streaks, and floating glowing alphabet letters/stars.
   - **3D Ascending Staircase** where players visibly hop and climb step-by-step with fire streak badges (`🔥`).
   - **3-Stage Cinematic Victory Finale:** Golden Shockwave + Crown Drop → Rotating God-Rays Spotlight → Staggered 3rd–2nd–1st Podium.
3. **Student Player Screen (`http://localhost:3000/player.html`)**
   - Join via 4-digit Room PIN on mobile, tablet, or laptop.
   - Missing-letter puzzle slots (`A L _ O R _ T H M`), Text-to-Speech pronunciation (`🔊 Hear Word`), tap tiles, and physical keyboard support.

## 🚀 Run Locally
```bash
npm install
npm start
```

## ☁️ Firebase persistence
The host panel saves each room's latest state (including players and live scores)
to the `rooms` collection in the `spellbee-9f872` Firestore project. Completed
match standings and results are saved as separate documents in `matches`.

Before using persistence, enable **Authentication → Sign-in method → Anonymous**
in Firebase, create a Firestore database, and deploy the repository's
`firestore.rules` using the Firebase CLI:

```bash
firebase deploy --only firestore:rules
```

The rules restrict room and result access to the anonymous account that created
the room. The Firebase web API key is part of the browser app configuration;
Firestore security is enforced by the deployed rules, not by keeping that key
secret.
