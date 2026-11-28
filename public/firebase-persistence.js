import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInAnonymously } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  addDoc,
  collection,
  getFirestore,
  serverTimestamp,
  setDoc,
  doc
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDr75f3qmFPeFeHgZ42taUDz-vUdrXQOG8',
  authDomain: 'spellbee-9f872.firebaseapp.com',
  projectId: 'spellbee-9f872',
  storageBucket: 'spellbee-9f872.firebasestorage.app',
  messagingSenderId: '334095968719',
  appId: '1:334095968719:web:38d536b5a072ce922f0aba',
  measurementId: 'G-E2E264VW31'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const completedMatches = new Set();
let writes = Promise.resolve();

function setStatus(message, isError = false) {
  window.dispatchEvent(new CustomEvent('firebase-persistence-status', {
    detail: { message, isError }
  }));
}

const ready = signInAnonymously(auth)
  .then(({ user }) => ({ uid: user.uid }))
  .catch(error => {
    setStatus(`Firebase sign-in failed: ${error.message}`, true);
    throw error;
  });

async function saveRoom(room) {
  try {
    const { uid } = await ready;
    writes = writes.catch(() => {}).then(() => setDoc(doc(db, 'rooms', room.code), {
      ...room,
      hostUid: uid,
      updatedAt: serverTimestamp()
    }, { merge: true }));
    await writes;
    setStatus('Room and player data saved to Firebase.');
  } catch (error) {
    setStatus(`Could not save room data: ${error.message}`, true);
    throw error;
  }
}

async function saveFinishedMatch(room) {
  const { uid } = await ready;
  const matchKey = `${room.code}:${room.startTime}`;
  if (completedMatches.has(matchKey)) return;
  completedMatches.add(matchKey);

  try {
    writes = writes.catch(() => {}).then(() => addDoc(collection(db, 'matches'), {
      roomCode: room.code,
      ownerUid: uid,
      mode: room.mode,
      totalStages: room.totalStages,
      startTime: room.startTime,
      finishedAt: serverTimestamp(),
      players: room.players,
      feed: room.feed
    }));
    await writes;
    setStatus('Match results saved to Firebase.');
  } catch (error) {
    completedMatches.delete(matchKey);
    setStatus(`Could not save match results: ${error.message}`, true);
    throw error;
  }
}

window.firebasePersistence = { saveRoom, saveFinishedMatch };
ready.then(() => setStatus('Firebase connected.')).catch(error => {
  console.error('Firebase initialization failed:', error);
});
