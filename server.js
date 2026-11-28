const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, 'public')));

const DEFAULT_WORDS = [
  { word: 'ALGORITHM', clue: 'Step-by-step instructions to solve a problem' },
  { word: 'DATABASE', clue: 'Structured collection of organized data' },
  { word: 'VARIABLE', clue: 'Named container in memory that stores a value' },
  { word: 'FUNCTION', clue: 'Reusable block of code that performs a task' },
  { word: 'COMPILER', clue: 'Translates high-level code into machine language' },
  { word: 'INTERNET', clue: 'Global network connecting millions of computers' },
  { word: 'PROTOCOL', clue: 'Set of rules governing network communication' },
  { word: 'FIREWALL', clue: 'Security barrier blocking unauthorized network access' },
  { word: 'HARDWARE', clue: 'Physical components of a computer system' },
  { word: 'SOFTWARE', clue: 'Programs and operating instructions on a computer' },
  { word: 'KEYBOARD', clue: 'Primary input device with keys for typing' },
  { word: 'BANDWIDTH', clue: 'Maximum data transfer rate of a network' },
  { word: 'ENCRYPTION', clue: 'Converting data into secret code for security' },
  { word: 'PROCESSOR', clue: 'Brain of the computer that executes instructions' },
  { word: 'INTERFACE', clue: 'Boundary where user or systems interact' }
];

const AVATARS = ['🚀', '🦁', '🐯', '🦊', '🐉', '⚡', '🦅', '🤖'];
const COLORS = ['#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#2dd4bf', '#fb923c'];

const rooms = new Map();

function generateRoomCode() {
  let code;
  do {
    code = Math.floor(1000 + Math.random() * 9000).toString();
  } while (rooms.has(code));
  return code;
}

function maskWord(word) {
  const letters = word.toUpperCase().split('');
  const len = letters.length;
  const revealCount = Math.max(2, Math.floor(len * 0.42));
  const revealedIndices = new Set([0]);
  while (revealedIndices.size < revealCount) {
    const idx = Math.floor(Math.random() * len);
    revealedIndices.add(idx);
  }
  return letters.map((ch, idx) => (revealedIndices.has(idx) ? ch : '_'));
}

function getScrambledTiles(word, pattern) {
  const missing = [];
  const upper = word.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    if (pattern[i] === '_') missing.push(upper[i]);
  }
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 3; i++) {
    missing.push(alphabet[Math.floor(Math.random() * alphabet.length)]);
  }
  return missing.sort(() => Math.random() - 0.5);
}

function buildPuzzle(wordObj) {
  const pattern = maskWord(wordObj.word);
  return {
    pattern,
    clue: wordObj.clue || 'Spell the complete word',
    wordLength: wordObj.word.length,
    tiles: getScrambledTiles(wordObj.word, pattern),
    fullWordForTTS: wordObj.word.toUpperCase()
  };
}

function getRoomPublicState(room) {
  return {
    code: room.code,
    mode: room.mode,
    totalStages: room.totalStages,
    status: room.status,
    startTime: room.startTime,
    players: Object.values(room.players).map(p => ({
      id: p.id,
      name: p.name,
      team: p.team,
      avatar: p.avatar,
      color: p.color,
      stage: p.stage,
      streak: p.streak,
      maxStreak: p.maxStreak,
      attempts: p.attempts,
      correctCount: p.correctCount,
      finishTime: p.finishTime
    })),
    feed: room.feed.slice(0, 8)
  };
}

io.on('connection', (socket) => {
  socket.on('create_room', ({ mode = '1v1', totalStages = 10, customWords = [] }) => {
    const code = generateRoomCode();
    const wordList = customWords.length >= 3 ? customWords : DEFAULT_WORDS;
    const room = {
      code,
      hostId: socket.id,
      mode,
      totalStages: Math.min(15, Math.max(5, Number(totalStages) || 10)),
      words: wordList,
      status: 'lobby',
      startTime: null,
      players: {},
      feed: []
    };
    rooms.set(code, room);
    socket.join(code);
    socket.roomCode = code;
    socket.role = 'host';
    socket.emit('room_created', getRoomPublicState(room));
  });

  socket.on('join_spectator', ({ code }) => {
    const room = rooms.get(String(code).trim());
    if (!room) return socket.emit('error_msg', 'Invalid Room PIN!');
    socket.join(room.code);
    socket.roomCode = room.code;
    socket.role = 'spectator';
    socket.emit('spectator_joined', getRoomPublicState(room));
  });

  socket.on('join_player', ({ code, name, team = 'A' }) => {
    const room = rooms.get(String(code).trim());
    if (!room) return socket.emit('error_msg', 'Room not found! Check PIN.');
    if (room.status !== 'lobby') return socket.emit('error_msg', 'Match already started!');

    const count = Object.keys(room.players).length;
    if (room.mode === '1v1' && count >= 2) return socket.emit('error_msg', '1v1 Room is full (Max 2 players).');
    if (room.mode === '2v2' && count >= 4) return socket.emit('error_msg', '2v2 Room is full (Max 4 players).');
    if (count >= 8) return socket.emit('error_msg', 'Room is full (Max 8 players).');

    const assignedTeam = room.mode === '2v2' ? (team === 'B' ? 'B' : 'A') : null;

    const player = {
      id: socket.id,
      name: (name || `Player ${count + 1}`).trim().slice(0, 18),
      team: assignedTeam,
      avatar: AVATARS[count % AVATARS.length],
      color: assignedTeam === 'A' ? '#38bdf8' : assignedTeam === 'B' ? '#f472b6' : COLORS[count % COLORS.length],
      stage: 0,
      streak: 0,
      maxStreak: 0,
      attempts: 0,
      correctCount: 0,
      finishTime: null,
      currentWordIndex: 0
    };

    room.players[socket.id] = player;
    socket.join(room.code);
    socket.roomCode = room.code;
    socket.role = 'player';

    room.feed.unshift({ text: `${player.avatar} ${player.name} joined the arena!`, type: 'join', ts: Date.now() });
    socket.emit('player_joined', { player, room: getRoomPublicState(room) });
    io.to(room.code).emit('room_update', getRoomPublicState(room));
  });

  socket.on('start_match', ({ code }) => {
    const room = rooms.get(String(code));
    if (!room || room.hostId !== socket.id) return;
    if (Object.keys(room.players).length < 1) {
      return socket.emit('error_msg', 'Need at least 1 player to start!');
    }

    room.status = 'countdown';
    io.to(room.code).emit('match_countdown', { seconds: 3 });
    io.to(room.code).emit('room_update', getRoomPublicState(room));

    setTimeout(() => {
      if (!rooms.has(room.code)) return;
      room.status = 'playing';
      room.startTime = Date.now();

      const shuffled = [...room.words].sort(() => Math.random() - 0.5);
      room.words = shuffled;

      Object.values(room.players).forEach((p, idx) => {
        p.stage = 0;
        p.streak = 0;
        p.attempts = 0;
        p.correctCount = 0;
        p.finishTime = null;
        p.currentWordIndex = idx % room.words.length;
        const puzzle = buildPuzzle(room.words[p.currentWordIndex]);
        io.to(p.id).emit('new_puzzle', { stage: 1, totalStages: room.totalStages, puzzle });
      });

      room.feed.unshift({ text: '🚀 RACE STARTED! Climb to the top!', type: 'start', ts: Date.now() });
      io.to(room.code).emit('match_started', getRoomPublicState(room));
    }, 3200);
  });

  socket.on('submit_answer', ({ code, answer }) => {
    const room = rooms.get(String(code));
    if (!room || room.status !== 'playing') return;
    const player = room.players[socket.id];
    if (!player || player.finishTime) return;

    const targetObj = room.words[player.currentWordIndex];
    const targetWord = targetObj.word.toUpperCase().trim();
    const submitted = String(answer || '').toUpperCase().trim();

    player.attempts += 1;

    if (submitted === targetWord) {
      player.correctCount += 1;
      player.streak += 1;
      if (player.streak > player.maxStreak) player.maxStreak = player.streak;

      if (room.mode === '2v2' && player.team) {
        Object.values(room.players).forEach(mate => {
          if (mate.team === player.team) {
            mate.stage += 1;
          }
        });
      } else {
        player.stage += 1;
      }

      const currentStage = player.stage;

      if (currentStage >= room.totalStages) {
        const elapsed = ((Date.now() - room.startTime) / 1000).toFixed(1);
        if (room.mode === '2v2' && player.team) {
          Object.values(room.players).forEach(mate => {
            if (mate.team === player.team && !mate.finishTime) mate.finishTime = Number(elapsed);
          });
          room.feed.unshift({ text: `🏆 TEAM ${player.team} REACHED THE SUMMIT (${elapsed}s)!`, type: 'win', ts: Date.now() });
        } else {
          player.finishTime = Number(elapsed);
          room.feed.unshift({ text: `🏆 ${player.name} REACHED STAGE ${room.totalStages} (${elapsed}s)!`, type: 'win', ts: Date.now() });
        }

        room.status = 'finished';
        io.to(room.code).emit('match_finished', getRoomPublicState(room));
      } else {
        const streakTag = player.streak >= 3 ? ` (${player.streak}x 🔥)` : '';
        room.feed.unshift({
          text: `⬆️ ${player.name} climbed to Stage ${currentStage}/${room.totalStages}${streakTag}`,
          type: 'climb',
          ts: Date.now()
        });

        player.currentWordIndex = (player.currentWordIndex + 1) % room.words.length;
        const nextPuzzle = buildPuzzle(room.words[player.currentWordIndex]);

        socket.emit('answer_result', {
          correct: true,
          stage: currentStage + 1,
          streak: player.streak,
          nextPuzzle
        });
        io.to(room.code).emit('player_climbed', {
          playerId: player.id,
          team: player.team,
          newStage: currentStage,
          streak: player.streak,
          room: getRoomPublicState(room)
        });
      }
    } else {
      player.streak = 0;
      socket.emit('answer_result', {
        correct: false,
        correctWordHint: null
      });
      io.to(room.code).emit('player_stumbled', {
        playerId: player.id,
        room: getRoomPublicState(room)
      });
    }
  });

  socket.on('reset_match', ({ code }) => {
    const room = rooms.get(String(code));
    if (!room || room.hostId !== socket.id) return;
    room.status = 'lobby';
    room.startTime = null;
    room.feed = [{ text: '🔄 Arena reset for next round!', type: 'join', ts: Date.now() }];
    Object.values(room.players).forEach(p => {
      p.stage = 0;
      p.streak = 0;
      p.maxStreak = 0;
      p.attempts = 0;
      p.correctCount = 0;
      p.finishTime = null;
    });
    io.to(room.code).emit('room_reset', getRoomPublicState(room));
  });

  socket.on('disconnect', () => {
    const code = socket.roomCode;
    if (!code || !rooms.has(code)) return;
    const room = rooms.get(code);
    if (room.players[socket.id]) {
      const leftName = room.players[socket.id].name;
      delete room.players[socket.id];
      room.feed.unshift({ text: `👋 ${leftName} left the arena`, type: 'leave', ts: Date.now() });
      io.to(code).emit('room_update', getRoomPublicState(room));
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`
🏆 SpellClimb Arena running at http://localhost:${PORT}`);
  console.log(`📺 Projector Spectator Screen: http://localhost:${PORT}/spectator.html`);
  console.log(`📱 Student Player Screen:     http://localhost:${PORT}/player.html
`);
});
