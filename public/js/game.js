// game.js — Main game client

const game = {
  socket: null,
  roomCode: null,
  myId: null,
  myName: null,
  isHost: false,
  state: null,
  canvas: null,
  ctx: null,
  camera: { x: 0, y: 0 },
  keys: {},
  joystickDir: { x: 0, y: 0 },
  taskManager: null,
  mode: null, // 'create' or 'join'
  syncInterval: null,
  gameLoop: null,
  meetingTimerInterval: null,
  lightsOut: false,

  init() {
    // Connect to server
    const serverUrl = window.location.origin;
    this.socket = io(serverUrl);
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.taskManager = new TaskManager();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());

    this.bindUI();
    this.bindSocket();
    this.bindKeyboard();
    this.bindJoystick();
    this.showScreen('title');
  },

  resizeCanvas() {
    if (this.canvas) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
  },

  showScreen(name) {
    document.querySelectorAll('.screen').forEach(s => {
      s.classList.remove('active');
      if (s.classList.contains('overlay')) s.style.display = 'none';
    });
    const el = document.getElementById(`screen-${name}`);
    if (el) {
      el.classList.add('active');
      if (el.classList.contains('overlay')) el.style.display = 'flex';
    }
  },

  // ═══════════ UI BINDINGS ═══════════

  bindUI() {
    // Title
    document.getElementById('btn-create').onclick = () => {
      this.mode = 'create';
      document.getElementById('name-heading').textContent = 'Nama Panggilan';
      document.getElementById('join-code-wrap').style.display = 'none';
      this.showScreen('name');
    };
    document.getElementById('btn-join').onclick = () => {
      this.mode = 'join';
      document.getElementById('name-heading').textContent = 'Gabung Ruangan';
      document.getElementById('join-code-wrap').style.display = 'block';
      this.showScreen('name');
    };

    // Name input
    document.getElementById('btn-name-ok').onclick = () => this.submitName();
    document.getElementById('btn-name-back').onclick = () => this.showScreen('title');
    document.getElementById('input-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.submitName();
    });

    // Lobby
    document.getElementById('btn-copy-code').onclick = () => {
      navigator.clipboard?.writeText(this.roomCode).then(() => {
        document.getElementById('btn-copy-code').textContent = 'Tersalin!';
        setTimeout(() => document.getElementById('btn-copy-code').textContent = 'Salin', 1500);
      });
    };
    document.getElementById('btn-start-game').onclick = () => {
      this.socket.emit('startGame', null, (res) => {
        if (res.error) alert(res.error);
      });
    };

    // Settings
    ['set-impostors', 'set-tasks', 'set-discussion', 'set-voting'].forEach(id => {
      document.getElementById(id).addEventListener('change', () => this.sendSettings());
    });

    // Game HUD
    document.getElementById('btn-kill').onclick = () => this.doKill();
    document.getElementById('btn-report').onclick = () => {
      this.socket.emit('reportBody', null, (res) => {
        if (res?.error) console.log(res.error);
      });
    };
    document.getElementById('btn-use').onclick = () => this.doUseTask();
    document.getElementById('btn-emergency').onclick = () => {
      this.socket.emit('callEmergency', null, (res) => {
        if (res?.error) console.log(res.error);
      });
    };
    document.getElementById('btn-vent').onclick = () => this.doVent();
    document.getElementById('btn-sabotage').onclick = () => {
      const menu = document.getElementById('sab-menu');
      menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
    };
    document.getElementById('btn-tasklist').onclick = () => {
      const panel = document.getElementById('task-panel');
      panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    };
    document.getElementById('btn-task-close').onclick = () => this.taskManager.closeTask(false);

    // Chat
    document.getElementById('btn-chat-send').onclick = () => this.sendChat();
    document.getElementById('chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.sendChat();
    });

    // Skip vote
    document.getElementById('btn-skip-vote').onclick = () => {
      this.socket.emit('vote', { targetId: 'skip' });
    };

    // Back to lobby
    document.getElementById('btn-back-lobby').onclick = () => {
      this.socket.emit('returnToLobby');
    };
  },

  submitName() {
    const name = document.getElementById('input-name').value.trim();
    if (!name) return;
    this.myName = name;

    if (this.mode === 'create') {
      this.socket.emit('createRoom', { playerName: name }, (res) => {
        this.roomCode = res.code;
        this.myId = this.socket.id;
        this.isHost = true;
        this.state = res.state;
        this.updateLobby();
        this.showScreen('lobby');
      });
    } else {
      const code = document.getElementById('input-code').value.trim().toUpperCase();
      if (!code) return;
      this.socket.emit('joinRoom', { code, playerName: name }, (res) => {
        if (res.error) { alert(res.error); return; }
        this.roomCode = res.code;
        this.myId = this.socket.id;
        this.state = res.state;
        this.isHost = res.state.hostId === this.myId;
        this.updateLobby();
        this.showScreen('lobby');
      });
    }
  },

  sendSettings() {
    this.socket.emit('updateSettings', {
      impostorCount: parseInt(document.getElementById('set-impostors').value),
      taskCount: parseInt(document.getElementById('set-tasks').value),
      discussionTime: parseInt(document.getElementById('set-discussion').value),
      votingTime: parseInt(document.getElementById('set-voting').value)
    });
  },

  // ═══════════ SOCKET EVENTS ═══════════

  bindSocket() {
    this.socket.on('stateUpdate', (state) => {
      this.state = state;
      if (state.phase === 'lobby') this.updateLobby();
    });

    this.socket.on('gameStarted', (state) => {
      this.state = state;
      this.lightsOut = false;
      this.showScreen('game');
      this.startGameLoop();
      this.updateTaskList();
    });

    this.socket.on('positions', (positions) => {
      if (!this.state) return;
      for (const p of this.state.players) {
        if (positions[p.id]) {
          if (p.id !== this.myId) {
            p.x = positions[p.id].x;
            p.y = positions[p.id].y;
          }
          p.alive = positions[p.id].alive;
        }
      }
    });

    this.socket.on('taskProgress', ({ progress }) => {
      if (this.state) this.state.taskProgress = progress;
      document.getElementById('task-bar').style.width = (progress * 100) + '%';
    });

    this.socket.on('meetingCalled', (info) => {
      this.showMeeting(info);
    });

    this.socket.on('votingStarted', ({ duration }) => {
      this.showVoting(duration);
    });

    this.socket.on('voteProgress', (data) => {
      // Could show vote count
    });

    this.socket.on('voteResult', (result) => {
      clearInterval(this.meetingTimerInterval);
      this.showEjection(result);
    });

    this.socket.on('gameOver', (data) => {
      setTimeout(() => this.showGameOver(data), 1000);
    });

    this.socket.on('sabotageActivated', (sab) => {
      if (this.state) this.state.sabotage = sab;
      if (sab.type === 'listrik') this.lightsOut = true;
      const alert = document.getElementById('sabotage-alert');
      alert.style.display = 'block';
      alert.textContent = `⚠ ${sab.name} — Perbaiki di ${MAP.rooms[sab.room]?.name || sab.room}!`;
    });

    this.socket.on('sabotageFixed', () => {
      if (this.state) this.state.sabotage = null;
      this.lightsOut = false;
      document.getElementById('sabotage-alert').style.display = 'none';
    });

    this.socket.on('chatMessage', (msg) => {
      this.appendChat(msg);
    });

    this.socket.on('returnedToLobby', (state) => {
      this.state = state;
      this.isHost = state.hostId === this.myId;
      cancelAnimationFrame(this.gameLoop);
      clearInterval(this.syncInterval);
      this.updateLobby();
      this.showScreen('lobby');
    });

    this.socket.on('playerDisconnected', ({ playerId }) => {
      // handled via state updates
    });
  },

  // ═══════════ LOBBY ═══════════

  updateLobby() {
    if (!this.state) return;
    document.getElementById('room-code').textContent = this.state.code;
    this.isHost = this.state.hostId === this.myId;

    // Players
    const list = document.getElementById('lobby-players');
    list.innerHTML = this.state.players.map(p =>
      `<div class="player-chip"><span class="dot" style="background:${p.color}"></span>${p.name}${p.id === this.state.hostId ? ' ★' : ''}</div>`
    ).join('');

    // Color picker
    const COLORS = ['#e63946','#457b9d','#2a9d8f','#e9c46a','#9b5de5','#f4845f','#f15bb5','#f0f0f0','#264653','#8d5524'];
    const takenIndices = new Set(this.state.players.map(p => p.colorIndex));
    const myPlayer = this.state.players.find(p => p.id === this.myId);
    const myIdx = myPlayer ? myPlayer.colorIndex : 0;

    document.getElementById('color-picker').innerHTML = COLORS.map((c, i) => {
      const taken = takenIndices.has(i) && i !== myIdx;
      const selected = i === myIdx;
      return `<div class="color-swatch ${selected ? 'selected' : ''} ${taken ? 'taken' : ''}"
        style="background:${c}" onclick="game.pickColor(${i})"></div>`;
    }).join('');

    // Host controls
    document.getElementById('host-settings').style.display = this.isHost ? 'block' : 'none';
    document.getElementById('lobby-waiting').style.display = this.isHost ? 'none' : 'block';

    if (this.state.settings) {
      document.getElementById('set-impostors').value = this.state.settings.impostorCount;
      document.getElementById('set-tasks').value = this.state.settings.taskCount;
      document.getElementById('set-discussion').value = this.state.settings.discussionTime;
      document.getElementById('set-voting').value = this.state.settings.votingTime;
    }
  },

  pickColor(index) {
    this.socket.emit('changeColor', { colorIndex: index });
  },

  // ═══════════ GAME LOOP ═══════════

  startGameLoop() {
    document.getElementById('task-bar').style.width = (this.state.taskProgress * 100) + '%';

    // Sync positions
    this.syncInterval = setInterval(() => {
      const me = this.getMyPlayer();
      if (me) this.socket.emit('move', { x: me.x, y: me.y });
    }, 50);

    const loop = () => {
      this.update();
      this.render();
      this.gameLoop = requestAnimationFrame(loop);
    };
    loop();
  },

  getMyPlayer() {
    if (!this.state) return null;
    return this.state.players.find(p => p.id === this.myId);
  },

  update() {
    const me = this.getMyPlayer();
    if (!me || !me.alive || this.state.phase !== 'playing') return;

    // Movement from keyboard or joystick
    let dx = 0, dy = 0;
    const speed = 3.5;

    if (this.keys['ArrowUp'] || this.keys['w'] || this.keys['W']) dy -= 1;
    if (this.keys['ArrowDown'] || this.keys['s'] || this.keys['S']) dy += 1;
    if (this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A']) dx -= 1;
    if (this.keys['ArrowRight'] || this.keys['d'] || this.keys['D']) dx += 1;

    // Joystick overrides
    if (Math.abs(this.joystickDir.x) > 0.1 || Math.abs(this.joystickDir.y) > 0.1) {
      dx = this.joystickDir.x;
      dy = this.joystickDir.y;
    }

    if (dx !== 0 || dy !== 0) {
      const len = Math.sqrt(dx * dx + dy * dy);
      dx = (dx / len) * speed;
      dy = (dy / len) * speed;

      const newX = me.x + dx;
      const newY = me.y + dy;

      if (isWalkable(newX, newY, 12)) {
        me.x = newX;
        me.y = newY;
      } else if (isWalkable(newX, me.y, 12)) {
        me.x = newX;
      } else if (isWalkable(me.x, newY, 12)) {
        me.y = newY;
      }
    }

    // Update camera
    this.camera.x = me.x - this.canvas.width / 2;
    this.camera.y = me.y - this.canvas.height / 2;
    // Clamp
    this.camera.x = Math.max(0, Math.min(this.camera.x, MAP.width - this.canvas.width));
    this.camera.y = Math.max(0, Math.min(this.camera.y, MAP.height - this.canvas.height));

    // Update HUD buttons
    this.updateHUD(me);
  },

  updateHUD(me) {
    const isImpostor = me.role === 'impostor';
    const btnKill = document.getElementById('btn-kill');
    const btnReport = document.getElementById('btn-report');
    const btnUse = document.getElementById('btn-use');
    const btnVent = document.getElementById('btn-vent');
    const btnSab = document.getElementById('btn-sabotage');

    // Kill button (impostor only)
    btnKill.style.display = isImpostor ? 'flex' : 'none';
    if (isImpostor) {
      const nearest = this.findNearestPlayer(me, 80);
      const cdLeft = Math.max(0, (me.lastKillTime + this.state.settings.killCooldown * 1000 - Date.now()) / 1000);
      btnKill.disabled = !nearest || cdLeft > 0;
    }

    // Report button
    const nearBody = this.state.bodies?.find(b => {
      const dx = me.x - b.x, dy = me.y - b.y;
      return Math.sqrt(dx * dx + dy * dy) < 100;
    });
    btnReport.style.display = nearBody ? 'flex' : 'none';

    // Use button (task)
    const nearTask = getNearbyTask(me.x, me.y, me.tasks);
    btnUse.style.display = nearTask ? 'flex' : 'none';

    // Vent (impostor)
    btnVent.style.display = isImpostor && getNearbyVent(me.x, me.y) ? 'flex' : 'none';
    btnSab.style.display = isImpostor ? 'flex' : 'none';
  },

  findNearestPlayer(me, range) {
    let nearest = null, minDist = range;
    for (const p of this.state.players) {
      if (p.id === this.myId || !p.alive) continue;
      if (me.role === 'impostor' && p.role === 'impostor') continue;
      const dx = me.x - p.x, dy = me.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < minDist) { minDist = dist; nearest = p; }
    }
    return nearest;
  },

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const me = this.getMyPlayer();
    const isImpostor = me?.role === 'impostor';

    // Draw map
    drawMap(ctx, this.camera, this.state.sabotage, this.lightsOut);

    // Draw bodies
    if (this.state.bodies) {
      for (const b of this.state.bodies) {
        drawBody(ctx, this.camera, b);
      }
    }

    // Draw players
    for (const p of this.state.players) {
      if (p.alive) {
        drawPlayer(ctx, this.camera, p, p.id === this.myId, isImpostor);
      }
    }

    // Lights out effect
    if (this.lightsOut && me?.alive && !isImpostor) {
      drawLightsOut(ctx, this.canvas, me.x, me.y, this.camera);
    }

    // Dead overlay
    if (me && !me.alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = '#e63946';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KAMU TELAH DIELIMINASI', this.canvas.width / 2, 60);
      ctx.fillStyle = '#95b8a4';
      ctx.font = '14px sans-serif';
      ctx.fillText('Kamu masih bisa menyelesaikan tugas sebagai hantu', this.canvas.width / 2, 85);
      ctx.textAlign = 'start';
    }
  },

  // ═══════════ ACTIONS ═══════════

  doKill() {
    const me = this.getMyPlayer();
    if (!me) return;
    const target = this.findNearestPlayer(me, 80);
    if (!target) return;
    this.socket.emit('kill', { targetId: target.id }, (res) => {
      if (res?.error) console.log(res.error);
    });
  },

  doUseTask() {
    const me = this.getMyPlayer();
    if (!me) return;
    const task = getNearbyTask(me.x, me.y, me.tasks);
    if (!task) return;
    this.taskManager.openTask(task, () => {
      this.socket.emit('completeTask', { taskId: task.id }, (res) => {
        if (res?.error) console.log(res.error);
        task.completed = true;
        this.updateTaskList();
      });
    });
  },

  doVent() {
    const me = this.getMyPlayer();
    if (!me) return;
    const ventKey = getNearbyVent(me.x, me.y);
    if (!ventKey) return;
    const vent = MAP.vents[ventKey];
    const target = MAP.vents[vent.connectedTo];
    this.socket.emit('useVent', { from: ventKey, to: vent.connectedTo }, (res) => {
      if (res?.success) {
        me.x = target.x;
        me.y = target.y;
        this.socket.emit('move', { x: me.x, y: me.y });
      }
    });
  },

  doSabotage(type) {
    document.getElementById('sab-menu').style.display = 'none';
    this.socket.emit('sabotage', { type }, (res) => {
      if (res?.error) console.log(res.error);
    });
  },

  updateTaskList() {
    const me = this.getMyPlayer();
    if (!me || !me.tasks) return;
    const ROOM_NAMES = {};
    for (const k in MAP.rooms) ROOM_NAMES[k] = MAP.rooms[k].name;
    document.getElementById('task-list').innerHTML = me.tasks.map(t =>
      `<li class="${t.completed ? 'done' : ''}">${t.name} <span class="task-room">(${ROOM_NAMES[t.room] || t.room})</span></li>`
    ).join('');
  },

  // ═══════════ MEETINGS ═══════════

  showMeeting(info) {
    this.showScreen('game');
    const meetingEl = document.getElementById('screen-meeting');
    meetingEl.style.display = 'flex';
    meetingEl.classList.add('active');

    const subtitle = info.type === 'report'
      ? `${this.state.players.find(p => p.id === info.caller)?.name || 'Seseorang'} menemukan jasad${info.bodyName ? ' ' + info.bodyName : ''}!`
      : `${this.state.players.find(p => p.id === info.caller)?.name || 'Seseorang'} memanggil rapat darurat!`;

    document.getElementById('meeting-subtitle').textContent = subtitle;

    // Players in meeting
    document.getElementById('meeting-players').innerHTML = this.state.players.map(p =>
      `<div class="meeting-player ${p.alive ? '' : 'dead'}"><span class="dot" style="background:${p.color}"></span>${p.name}</div>`
    ).join('');

    // Chat
    document.getElementById('chat-messages').innerHTML = '';
    document.getElementById('chat-area').style.display = 'block';
    document.getElementById('vote-area').style.display = 'none';

    // Timer
    let timeLeft = this.state.settings.discussionTime;
    document.getElementById('meeting-timer').textContent = timeLeft + 's';
    this.meetingTimerInterval = setInterval(() => {
      timeLeft--;
      document.getElementById('meeting-timer').textContent = Math.max(0, timeLeft) + 's';
      if (timeLeft <= 0) clearInterval(this.meetingTimerInterval);
    }, 1000);
  },

  showVoting(duration) {
    const me = this.getMyPlayer();
    document.getElementById('chat-area').style.display = 'none';
    const voteArea = document.getElementById('vote-area');
    voteArea.style.display = 'block';

    // Vote buttons
    const buttons = this.state.players.filter(p => p.alive && p.id !== this.myId).map(p =>
      `<button class="vote-btn" onclick="game.castVote('${p.id}')"><span class="dot" style="background:${p.color}"></span>${p.name}</button>`
    ).join('');
    document.getElementById('vote-buttons').innerHTML = buttons;

    // Timer
    let timeLeft = duration;
    document.getElementById('meeting-timer').textContent = `Voting: ${timeLeft}s`;
    this.meetingTimerInterval = setInterval(() => {
      timeLeft--;
      document.getElementById('meeting-timer').textContent = `Voting: ${Math.max(0, timeLeft)}s`;
      if (timeLeft <= 0) clearInterval(this.meetingTimerInterval);
    }, 1000);
  },

  castVote(targetId) {
    this.socket.emit('vote', { targetId });
    document.getElementById('vote-area').innerHTML = '<p style="text-align:center;color:#95b8a4">Menunggu pemain lain...</p>';
  },

  sendChat() {
    const input = document.getElementById('chat-input');
    const msg = input.value.trim();
    if (!msg) return;
    this.socket.emit('chatMessage', { message: msg });
    input.value = '';
  },

  appendChat(msg) {
    const el = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.innerHTML = `<span class="name" style="color:${msg.playerColor}">${msg.playerName}:</span> ${msg.message}`;
    el.appendChild(div);
    el.scrollTop = el.scrollHeight;
  },

  // ═══════════ EJECTION ═══════════

  showEjection(result) {
    const meetingEl = document.getElementById('screen-meeting');
    meetingEl.style.display = 'none';
    meetingEl.classList.remove('active');

    const ejectScreen = document.getElementById('screen-eject');
    ejectScreen.style.display = 'flex';
    ejectScreen.classList.add('active');

    if (result.tie || result.ejectedId === 'skip') {
      document.getElementById('eject-text').textContent = 'Tidak ada yang dikeluarkan.';
      document.getElementById('eject-role').textContent = 'Voting seri.';
    } else {
      document.getElementById('eject-text').textContent = `${result.ejectedName} dikeluarkan dari kelurahan...`;
      document.getElementById('eject-role').textContent = result.ejectedRole === 'impostor'
        ? `${result.ejectedName} adalah Warga Bermasalah.`
        : `${result.ejectedName} bukan Warga Bermasalah.`;
    }

    setTimeout(() => {
      ejectScreen.style.display = 'none';
      ejectScreen.classList.remove('active');
      if (!result.winner) {
        // Request fresh state
        this.socket.emit('requestSync');
      }
    }, 4000);
  },

  // ═══════════ GAME OVER ═══════════

  showGameOver(data) {
    cancelAnimationFrame(this.gameLoop);
    clearInterval(this.syncInterval);
    clearInterval(this.meetingTimerInterval);

    // Hide any overlays
    document.getElementById('screen-meeting').style.display = 'none';
    document.getElementById('screen-eject').style.display = 'none';
    document.getElementById('screen-task').style.display = 'none';

    const goScreen = document.getElementById('screen-gameover');
    goScreen.style.display = 'flex';
    goScreen.classList.add('active');

    const title = document.getElementById('gameover-title');
    if (data.winner === 'crewmate') {
      title.textContent = 'RELAWAN KKN MENANG!';
      title.style.color = '#74c69d';
    } else {
      title.textContent = 'WARGA BERMASALAH MENANG!';
      title.style.color = '#e63946';
    }
    if (data.reason) {
      title.textContent += ` (${data.reason})`;
    }

    document.getElementById('gameover-players').innerHTML = data.players.map(p =>
      `<div class="go-player">
        <span><span class="dot" style="background:${p.color};display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px"></span>${p.name}${p.alive ? '' : ' 💀'}</span>
        <span class="role ${p.role === 'impostor' ? 'imp' : 'crew'}">${p.role === 'impostor' ? 'Warga Bermasalah' : 'Relawan KKN'}</span>
      </div>`
    ).join('');

    document.getElementById('btn-back-lobby').style.display = this.isHost ? 'inline-block' : 'none';
  },

  // ═══════════ INPUT ═══════════

  bindKeyboard() {
    window.addEventListener('keydown', (e) => { this.keys[e.key] = true; });
    window.addEventListener('keyup', (e) => { this.keys[e.key] = false; });
  },

  bindJoystick() {
    const base = document.getElementById('joystick-base');
    const knob = document.getElementById('joystick-knob');
    let active = false;
    let center = { x: 0, y: 0 };
    const maxDist = 40;

    const start = (e) => {
      e.preventDefault();
      active = true;
      const rect = base.getBoundingClientRect();
      center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    };
    const move = (e) => {
      if (!active) return;
      e.preventDefault();
      const touch = e.touches ? e.touches[0] : e;
      let dx = touch.clientX - center.x;
      let dy = touch.clientY - center.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > maxDist) {
        dx = (dx / dist) * maxDist;
        dy = (dy / dist) * maxDist;
      }
      knob.style.left = `calc(50% + ${dx}px)`;
      knob.style.top = `calc(50% + ${dy}px)`;
      this.joystickDir.x = dx / maxDist;
      this.joystickDir.y = dy / maxDist;
    };
    const end = () => {
      active = false;
      knob.style.left = '50%';
      knob.style.top = '50%';
      this.joystickDir.x = 0;
      this.joystickDir.y = 0;
    };

    base.addEventListener('touchstart', start, { passive: false });
    base.addEventListener('touchmove', move, { passive: false });
    base.addEventListener('touchend', end);
    base.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => game.init());
