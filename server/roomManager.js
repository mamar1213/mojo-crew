// roomManager.js — Manages game rooms, players, and lobby state

class RoomManager {
  constructor() {
    this.rooms = new Map();
  }

  generateCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return this.rooms.has(code) ? this.generateCode() : code;
  }

  createRoom(hostId, hostName) {
    const code = this.generateCode();
    const room = {
      code,
      hostId,
      phase: 'lobby', // lobby | playing | discussion | voting | gameover
      players: new Map(),
      settings: {
        maxPlayers: 8,
        impostorCount: 1,
        taskCount: 5,
        discussionTime: 60,
        votingTime: 30,
        killCooldown: 25,
        emergencyMeetings: 1,
        playerSpeed: 3,
        visionRange: 200
      },
      tasks: [],
      totalTaskSteps: 0,
      completedTaskSteps: 0,
      bodies: [],
      sabotage: null,
      sabotageTimer: null,
      votes: new Map(),
      discussionTimer: null,
      votingTimer: null,
      meetingCaller: null,
      chatMessages: [],
      gameStartTime: null
    };

    const COLORS = ['#e63946','#457b9d','#2a9d8f','#e9c46a','#9b5de5','#f4845f','#f15bb5','#f0f0f0','#264653','#8d5524'];
    const COLOR_NAMES = ['Merah','Biru','Hijau','Kuning','Ungu','Oranye','Pink','Putih','Hitam','Coklat'];

    room.players.set(hostId, {
      id: hostId,
      name: hostName,
      color: COLORS[0],
      colorName: COLOR_NAMES[0],
      colorIndex: 0,
      role: null,
      alive: true,
      x: 500, y: 400,
      tasks: [],
      completedTasks: 0,
      emergencyMeetings: 1,
      lastKillTime: 0,
      connected: true
    });

    this.rooms.set(code, room);
    return room;
  }

  joinRoom(code, playerId, playerName) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Kode ruangan tidak ditemukan' };
    if (room.phase !== 'lobby') return { error: 'Permainan sudah dimulai' };
    if (room.players.size >= room.settings.maxPlayers) return { error: 'Ruangan sudah penuh' };

    const COLORS = ['#e63946','#457b9d','#2a9d8f','#e9c46a','#9b5de5','#f4845f','#f15bb5','#f0f0f0','#264653','#8d5524'];
    const COLOR_NAMES = ['Merah','Biru','Hijau','Kuning','Ungu','Oranye','Pink','Putih','Hitam','Coklat'];

    const usedIndices = new Set();
    room.players.forEach(p => usedIndices.add(p.colorIndex));
    let colorIndex = 0;
    while (usedIndices.has(colorIndex) && colorIndex < COLORS.length) colorIndex++;
    if (colorIndex >= COLORS.length) colorIndex = 0;

    room.players.set(playerId, {
      id: playerId,
      name: playerName,
      color: COLORS[colorIndex],
      colorName: COLOR_NAMES[colorIndex],
      colorIndex,
      role: null,
      alive: true,
      x: 500, y: 400,
      tasks: [],
      completedTasks: 0,
      emergencyMeetings: 1,
      lastKillTime: 0,
      connected: true
    });

    return { room };
  }

  changeColor(code, playerId, colorIndex) {
    const room = this.rooms.get(code);
    if (!room) return false;
    const COLORS = ['#e63946','#457b9d','#2a9d8f','#e9c46a','#9b5de5','#f4845f','#f15bb5','#f0f0f0','#264653','#8d5524'];
    const COLOR_NAMES = ['Merah','Biru','Hijau','Kuning','Ungu','Oranye','Pink','Putih','Hitam','Coklat'];

    let taken = false;
    room.players.forEach(p => { if (p.id !== playerId && p.colorIndex === colorIndex) taken = true; });
    if (taken) return false;

    const player = room.players.get(playerId);
    if (player) {
      player.color = COLORS[colorIndex];
      player.colorName = COLOR_NAMES[colorIndex];
      player.colorIndex = colorIndex;
    }
    return true;
  }

  updateSettings(code, hostId, settings) {
    const room = this.rooms.get(code);
    if (!room || room.hostId !== hostId) return false;
    Object.assign(room.settings, settings);
    return true;
  }

  startGame(code, hostId) {
    const room = this.rooms.get(code);
    if (!room || room.hostId !== hostId) return { error: 'Bukan host' };
    if (room.players.size < 4) return { error: 'Minimal 4 pemain' };
    if (room.settings.impostorCount >= room.players.size) return { error: 'Terlalu banyak impostor' };

    // Assign roles
    const playerIds = Array.from(room.players.keys());
    const shuffled = playerIds.sort(() => Math.random() - 0.5);
    const impostors = shuffled.slice(0, room.settings.impostorCount);

    room.players.forEach((player, id) => {
      player.role = impostors.includes(id) ? 'impostor' : 'crewmate';
      player.alive = true;
      player.x = 480 + Math.random() * 40;
      player.y = 380 + Math.random() * 40;
      player.emergencyMeetings = room.settings.emergencyMeetings;
      player.lastKillTime = 0;
    });

    // Assign tasks to crewmates
    const ALL_TASKS = [
      { id: 'pendataan', name: 'Pendataan UMKM', room: 'rw9', type: 'form' },
      { id: 'wifi', name: 'Pasang WiFi', room: 'rw10', type: 'wires' },
      { id: 'sembako', name: 'Bagi Sembako', room: 'rw11', type: 'sequence' },
      { id: 'upload', name: 'Upload Website', room: 'rw12', type: 'hold' },
      { id: 'foto', name: 'Foto Produk UMKM', room: 'warung', type: 'match' },
      { id: 'bersih', name: 'Bersih Lapangan', room: 'lapangan', type: 'click' },
      { id: 'absen', name: 'Absen Kegiatan', room: 'balai', type: 'swipe' }
    ];

    const taskCount = Math.min(room.settings.taskCount, ALL_TASKS.length);
    room.totalTaskSteps = 0;
    room.completedTaskSteps = 0;

    room.players.forEach(player => {
      if (player.role === 'crewmate') {
        const shuffledTasks = [...ALL_TASKS].sort(() => Math.random() - 0.5);
        player.tasks = shuffledTasks.slice(0, taskCount).map(t => ({ ...t, completed: false }));
        room.totalTaskSteps += taskCount;
      } else {
        // Impostors get fake tasks
        const shuffledTasks = [...ALL_TASKS].sort(() => Math.random() - 0.5);
        player.tasks = shuffledTasks.slice(0, taskCount).map(t => ({ ...t, completed: false, fake: true }));
      }
    });

    room.phase = 'playing';
    room.bodies = [];
    room.sabotage = null;
    room.gameStartTime = Date.now();

    return { success: true };
  }

  movePlayer(code, playerId, x, y) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'playing') return;
    const player = room.players.get(playerId);
    if (!player || !player.alive) return;
    player.x = x;
    player.y = y;
  }

  killPlayer(code, killerId, targetId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'playing') return { error: 'Tidak dalam permainan' };

    const killer = room.players.get(killerId);
    const target = room.players.get(targetId);
    if (!killer || !target) return { error: 'Pemain tidak ditemukan' };
    if (killer.role !== 'impostor') return { error: 'Bukan impostor' };
    if (!killer.alive || !target.alive) return { error: 'Pemain sudah mati' };

    const now = Date.now();
    if (now - killer.lastKillTime < room.settings.killCooldown * 1000) {
      return { error: 'Cooldown belum selesai' };
    }

    const dx = killer.x - target.x;
    const dy = killer.y - target.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > 80) return { error: 'Terlalu jauh' };

    target.alive = false;
    killer.lastKillTime = now;
    room.bodies.push({ x: target.x, y: target.y, color: target.color, name: target.name, id: target.id });

    // Check win condition
    const alive = Array.from(room.players.values()).filter(p => p.alive);
    const aliveImpostors = alive.filter(p => p.role === 'impostor').length;
    const aliveCrewmates = alive.filter(p => p.role === 'crewmate').length;

    if (aliveImpostors >= aliveCrewmates) {
      room.phase = 'gameover';
      return { killed: target.id, winner: 'impostor' };
    }

    return { killed: target.id };
  }

  reportBody(code, reporterId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'playing') return null;
    const reporter = room.players.get(reporterId);
    if (!reporter || !reporter.alive) return null;

    // Check if near a body
    const nearBody = room.bodies.find(b => {
      const dx = reporter.x - b.x;
      const dy = reporter.y - b.y;
      return Math.sqrt(dx * dx + dy * dy) < 100;
    });

    if (!nearBody) return null;

    room.phase = 'discussion';
    room.meetingCaller = reporterId;
    room.votes = new Map();
    room.chatMessages = [];
    room.bodies = [];

    return { type: 'report', caller: reporterId, bodyName: nearBody.name };
  }

  callEmergency(code, callerId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'playing') return null;
    const caller = room.players.get(callerId);
    if (!caller || !caller.alive || caller.emergencyMeetings <= 0) return null;

    caller.emergencyMeetings--;
    room.phase = 'discussion';
    room.meetingCaller = callerId;
    room.votes = new Map();
    room.chatMessages = [];
    room.bodies = [];

    return { type: 'emergency', caller: callerId };
  }

  startVoting(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    room.phase = 'voting';
  }

  castVote(code, voterId, targetId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'voting') return null;
    const voter = room.players.get(voterId);
    if (!voter || !voter.alive) return null;

    room.votes.set(voterId, targetId); // targetId can be 'skip'

    // Check if all alive players voted
    const alivePlayers = Array.from(room.players.values()).filter(p => p.alive);
    if (room.votes.size >= alivePlayers.length) {
      return this.tallyVotes(code);
    }
    return { voteCount: room.votes.size, totalNeeded: alivePlayers.length };
  }

  tallyVotes(code) {
    const room = this.rooms.get(code);
    if (!room) return null;

    const counts = new Map();
    let skipCount = 0;
    room.votes.forEach(target => {
      if (target === 'skip') { skipCount++; return; }
      counts.set(target, (counts.get(target) || 0) + 1);
    });

    let maxVotes = skipCount;
    let ejectedId = 'skip';
    let tie = false;

    counts.forEach((count, id) => {
      if (count > maxVotes) { maxVotes = count; ejectedId = id; tie = false; }
      else if (count === maxVotes) { tie = true; }
    });

    if (tie) ejectedId = 'skip';

    let ejectedPlayer = null;
    if (ejectedId !== 'skip') {
      ejectedPlayer = room.players.get(ejectedId);
      if (ejectedPlayer) ejectedPlayer.alive = false;
    }

    // Check win conditions
    const alive = Array.from(room.players.values()).filter(p => p.alive);
    const aliveImpostors = alive.filter(p => p.role === 'impostor').length;
    const aliveCrewmates = alive.filter(p => p.role === 'crewmate').length;

    let winner = null;
    if (aliveImpostors === 0) winner = 'crewmate';
    else if (aliveImpostors >= aliveCrewmates) winner = 'impostor';

    room.phase = winner ? 'gameover' : 'playing';

    const voteDetails = {};
    room.votes.forEach((target, voter) => { voteDetails[voter] = target; });

    return {
      ejectedId,
      ejectedName: ejectedPlayer ? ejectedPlayer.name : null,
      ejectedRole: ejectedPlayer ? ejectedPlayer.role : null,
      tie,
      votes: voteDetails,
      winner
    };
  }

  completeTask(code, playerId, taskId) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'playing') return null;
    const player = room.players.get(playerId);
    if (!player || !player.alive || player.role === 'impostor') return null;

    const task = player.tasks.find(t => t.id === taskId && !t.completed);
    if (!task) return null;

    task.completed = true;
    player.completedTasks++;
    room.completedTaskSteps++;

    const progress = room.completedTaskSteps / room.totalTaskSteps;

    if (progress >= 1) {
      room.phase = 'gameover';
      return { progress, winner: 'crewmate' };
    }

    return { progress };
  }

  activateSabotage(code, playerId, sabotageType) {
    const room = this.rooms.get(code);
    if (!room || room.phase !== 'playing' || room.sabotage) return null;
    const player = room.players.get(playerId);
    if (!player || player.role !== 'impostor') return null;

    const sabotages = {
      'listrik': { name: 'Listrik Mati', duration: 30, room: 'masjid' },
      'server': { name: 'Server Down', duration: 45, room: 'rw12', critical: true },
      'hujan': { name: 'Hujan Deras', duration: 30, room: 'lapangan' }
    };

    const sab = sabotages[sabotageType];
    if (!sab) return null;

    room.sabotage = { type: sabotageType, ...sab, startTime: Date.now(), fixedBy: [] };
    return room.sabotage;
  }

  fixSabotage(code, playerId) {
    const room = this.rooms.get(code);
    if (!room || !room.sabotage) return null;
    const player = room.players.get(playerId);
    if (!player || !player.alive) return null;

    room.sabotage.fixedBy.push(playerId);
    if (room.sabotage.fixedBy.length >= 2 || Array.from(room.players.values()).filter(p => p.alive && p.role === 'crewmate').length <= 2) {
      room.sabotage = null;
      return { fixed: true };
    }
    return { fixed: false, count: room.sabotage.fixedBy.length };
  }

  useVent(code, playerId, fromVent, toVent) {
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player || player.role !== 'impostor' || !player.alive) return null;

    const ventConnections = {
      'rw9': 'rw10', 'rw10': 'rw9',
      'rw11': 'rw12', 'rw12': 'rw11',
      'warung': 'lapangan', 'lapangan': 'warung',
      'balai': 'masjid', 'masjid': 'balai'
    };

    if (ventConnections[fromVent] !== toVent) return null;
    return { success: true };
  }

  addChatMessage(code, playerId, message) {
    const room = this.rooms.get(code);
    if (!room || (room.phase !== 'discussion' && room.phase !== 'voting')) return null;
    const player = room.players.get(playerId);
    if (!player || !player.alive) return null;

    const msg = {
      playerId,
      playerName: player.name,
      playerColor: player.color,
      message: message.substring(0, 200),
      timestamp: Date.now()
    };
    room.chatMessages.push(msg);
    return msg;
  }

  removePlayer(code, playerId) {
    const room = this.rooms.get(code);
    if (!room) return;
    room.players.delete(playerId);

    if (room.players.size === 0) {
      this.rooms.delete(code);
      return;
    }

    if (room.hostId === playerId) {
      room.hostId = room.players.keys().next().value;
    }
  }

  getRoom(code) { return this.rooms.get(code); }

  getPublicState(code, forPlayerId) {
    const room = this.rooms.get(code);
    if (!room) return null;

    const players = [];
    room.players.forEach(p => {
      const data = {
        id: p.id, name: p.name, color: p.color, colorName: p.colorName,
        colorIndex: p.colorIndex, alive: p.alive, x: p.x, y: p.y, connected: p.connected
      };
      if (forPlayerId === p.id) {
        data.role = p.role;
        data.tasks = p.tasks;
        data.emergencyMeetings = p.emergencyMeetings;
        data.lastKillTime = p.lastKillTime;
      }
      // Impostors can see other impostors
      const requester = room.players.get(forPlayerId);
      if (requester && requester.role === 'impostor' && p.role === 'impostor') {
        data.role = 'impostor';
      }
      players.push(data);
    });

    return {
      code: room.code,
      hostId: room.hostId,
      phase: room.phase,
      settings: room.settings,
      players,
      bodies: room.bodies,
      sabotage: room.sabotage,
      taskProgress: room.totalTaskSteps > 0 ? room.completedTaskSteps / room.totalTaskSteps : 0,
      chatMessages: room.chatMessages,
      votes: room.phase === 'voting' ? { count: room.votes.size, total: players.filter(p => p.alive).length } : null,
      meetingCaller: room.meetingCaller
    };
  }
}

module.exports = RoomManager;
