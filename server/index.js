// server/index.js — Express + Socket.io game server
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');
const RoomManager = require('./roomManager');

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || '*';
const PORT = process.env.PORT || 3000;

const io = new Server(server, {
  cors: { origin: CLIENT_URL, methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.static(path.join(__dirname, '..', 'public')));

const rm = new RoomManager();

// Track socket to room mapping
const socketRooms = new Map();

io.on('connection', (socket) => {
  console.log(`[+] ${socket.id} connected`);

  socket.on('createRoom', ({ playerName }, cb) => {
    const room = rm.createRoom(socket.id, playerName);
    socket.join(room.code);
    socketRooms.set(socket.id, room.code);
    cb({ code: room.code, state: rm.getPublicState(room.code, socket.id) });
  });

  socket.on('joinRoom', ({ code, playerName }, cb) => {
    const upperCode = code.toUpperCase();
    const result = rm.joinRoom(upperCode, socket.id, playerName);
    if (result.error) return cb({ error: result.error });

    socket.join(upperCode);
    socketRooms.set(socket.id, upperCode);
    io.to(upperCode).emit('stateUpdate', rm.getPublicState(upperCode, null));
    cb({ code: upperCode, state: rm.getPublicState(upperCode, socket.id) });
  });

  socket.on('changeColor', ({ colorIndex }) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    if (rm.changeColor(code, socket.id, colorIndex)) {
      io.to(code).emit('stateUpdate', rm.getPublicState(code, null));
    }
  });

  socket.on('updateSettings', (settings) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    if (rm.updateSettings(code, socket.id, settings)) {
      io.to(code).emit('stateUpdate', rm.getPublicState(code, null));
    }
  });

  socket.on('startGame', (_, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return cb?.({ error: 'Tidak dalam ruangan' });
    const result = rm.startGame(code, socket.id);
    if (result.error) return cb?.({ error: result.error });

    // Send personalized state to each player
    const room = rm.getRoom(code);
    room.players.forEach((_, pid) => {
      const sock = io.sockets.sockets.get(pid);
      if (sock) {
        sock.emit('gameStarted', rm.getPublicState(code, pid));
      }
    });
    cb?.({ success: true });
  });

  socket.on('move', ({ x, y }) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    rm.movePlayer(code, socket.id, x, y);
  });

  // Broadcast positions at ~20fps
  socket.on('requestSync', () => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    socket.emit('stateUpdate', rm.getPublicState(code, socket.id));
  });

  socket.on('kill', ({ targetId }, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.killPlayer(code, socket.id, targetId);
    if (result.error) return cb?.({ error: result.error });

    const room = rm.getRoom(code);
    if (result.winner) {
      io.to(code).emit('gameOver', { winner: result.winner, players: Array.from(room.players.values()).map(p => ({ name: p.name, role: p.role, alive: p.alive, color: p.color })) });
    } else {
      // Send updated state
      room.players.forEach((_, pid) => {
        const sock = io.sockets.sockets.get(pid);
        if (sock) sock.emit('stateUpdate', rm.getPublicState(code, pid));
      });
    }
    cb?.({ success: true });
  });

  socket.on('reportBody', (_, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.reportBody(code, socket.id);
    if (!result) return cb?.({ error: 'Tidak ada jasad di dekat' });

    startDiscussion(code, result);
    cb?.({ success: true });
  });

  socket.on('callEmergency', (_, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.callEmergency(code, socket.id);
    if (!result) return cb?.({ error: 'Tidak bisa memanggil rapat' });

    startDiscussion(code, result);
    cb?.({ success: true });
  });

  function startDiscussion(code, meetingInfo) {
    const room = rm.getRoom(code);
    if (!room) return;

    io.to(code).emit('meetingCalled', meetingInfo);

    // Send state to each player
    room.players.forEach((_, pid) => {
      const sock = io.sockets.sockets.get(pid);
      if (sock) sock.emit('stateUpdate', rm.getPublicState(code, pid));
    });

    // Discussion timer
    const discussionMs = room.settings.discussionTime * 1000;
    setTimeout(() => {
      if (rm.getRoom(code)?.phase === 'discussion') {
        rm.startVoting(code);
        io.to(code).emit('votingStarted', { duration: room.settings.votingTime });

        room.players.forEach((_, pid) => {
          const sock = io.sockets.sockets.get(pid);
          if (sock) sock.emit('stateUpdate', rm.getPublicState(code, pid));
        });

        // Voting timer — auto-skip for non-voters
        setTimeout(() => {
          const r = rm.getRoom(code);
          if (r?.phase === 'voting') {
            r.players.forEach((p, pid) => {
              if (p.alive && !r.votes.has(pid)) {
                rm.castVote(code, pid, 'skip');
              }
            });
            const tally = rm.tallyVotes(code);
            if (tally) emitVoteResult(code, tally);
          }
        }, room.settings.votingTime * 1000);
      }
    }, discussionMs);
  }

  socket.on('vote', ({ targetId }, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.castVote(code, socket.id, targetId);
    if (!result) return cb?.({ error: 'Tidak bisa voting' });

    io.to(code).emit('voteProgress', { count: result.voteCount || result.votes?.size, total: result.totalNeeded });

    if (result.ejectedId !== undefined) {
      emitVoteResult(code, result);
    }
    cb?.({ success: true });
  });

  function emitVoteResult(code, result) {
    const room = rm.getRoom(code);
    io.to(code).emit('voteResult', result);

    if (result.winner) {
      setTimeout(() => {
        io.to(code).emit('gameOver', {
          winner: result.winner,
          players: Array.from(room.players.values()).map(p => ({ name: p.name, role: p.role, alive: p.alive, color: p.color }))
        });
      }, 4000);
    } else {
      setTimeout(() => {
        room.players.forEach((_, pid) => {
          const sock = io.sockets.sockets.get(pid);
          if (sock) sock.emit('stateUpdate', rm.getPublicState(code, pid));
        });
      }, 4000);
    }
  }

  socket.on('chatMessage', ({ message }) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const msg = rm.addChatMessage(code, socket.id, message);
    if (msg) io.to(code).emit('chatMessage', msg);
  });

  socket.on('completeTask', ({ taskId }, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.completeTask(code, socket.id, taskId);
    if (!result) return cb?.({ error: 'Tugas tidak valid' });

    io.to(code).emit('taskProgress', { progress: result.progress });

    if (result.winner) {
      const room = rm.getRoom(code);
      io.to(code).emit('gameOver', {
        winner: result.winner,
        players: Array.from(room.players.values()).map(p => ({ name: p.name, role: p.role, alive: p.alive, color: p.color }))
      });
    }
    cb?.({ success: true });
  });

  socket.on('sabotage', ({ type }, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.activateSabotage(code, socket.id, type);
    if (!result) return cb?.({ error: 'Tidak bisa sabotase' });
    io.to(code).emit('sabotageActivated', result);
    cb?.({ success: true });

    // Sabotage timer
    setTimeout(() => {
      const room = rm.getRoom(code);
      if (room?.sabotage?.type === type) {
        if (result.critical) {
          room.phase = 'gameover';
          io.to(code).emit('gameOver', {
            winner: 'impostor',
            reason: result.name,
            players: Array.from(room.players.values()).map(p => ({ name: p.name, role: p.role, alive: p.alive, color: p.color }))
          });
        } else {
          room.sabotage = null;
          io.to(code).emit('sabotageFixed');
        }
      }
    }, result.duration * 1000);
  });

  socket.on('fixSabotage', (_, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.fixSabotage(code, socket.id);
    if (!result) return cb?.({ error: 'Tidak ada sabotase' });
    if (result.fixed) {
      io.to(code).emit('sabotageFixed');
    }
    cb?.(result);
  });

  socket.on('useVent', ({ from, to }, cb) => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const result = rm.useVent(code, socket.id, from, to);
    if (!result) return cb?.({ error: 'Tidak bisa vent' });
    cb?.({ success: true });
  });

  socket.on('returnToLobby', () => {
    const code = socketRooms.get(socket.id);
    if (!code) return;
    const room = rm.getRoom(code);
    if (!room || room.hostId !== socket.id) return;

    room.phase = 'lobby';
    room.bodies = [];
    room.sabotage = null;
    room.completedTaskSteps = 0;
    room.totalTaskSteps = 0;
    room.players.forEach(p => {
      p.role = null;
      p.alive = true;
      p.tasks = [];
      p.completedTasks = 0;
    });
    io.to(code).emit('returnedToLobby', rm.getPublicState(code, null));
  });

  socket.on('disconnect', () => {
    const code = socketRooms.get(socket.id);
    if (code) {
      const room = rm.getRoom(code);
      if (room) {
        const player = room.players.get(socket.id);
        if (player) player.connected = false;

        // If all disconnected, remove room after delay
        const allDisconnected = Array.from(room.players.values()).every(p => !p.connected);
        if (allDisconnected) {
          setTimeout(() => {
            const r = rm.getRoom(code);
            if (r && Array.from(r.players.values()).every(p => !p.connected)) {
              rm.rooms.delete(code);
            }
          }, 60000);
        }

        io.to(code).emit('playerDisconnected', { playerId: socket.id });
      }
      socketRooms.delete(socket.id);
    }
    console.log(`[-] ${socket.id} disconnected`);
  });
});

// Position broadcast loop
setInterval(() => {
  rm.rooms.forEach((room, code) => {
    if (room.phase === 'playing') {
      const positions = {};
      room.players.forEach((p, id) => {
        positions[id] = { x: p.x, y: p.y, alive: p.alive };
      });
      io.to(code).emit('positions', positions);
    }
  });
}, 50); // ~20fps

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

server.listen(PORT, () => {
  console.log(`🎮 Mojo Crew server running on port ${PORT}`);
});
