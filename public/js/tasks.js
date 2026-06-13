// tasks.js — KKN-themed mini-game tasks

class TaskManager {
  constructor() {
    this.canvas = document.getElementById('task-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.currentTask = null;
    this.onComplete = null;
    this.taskState = {};
    this.animFrame = null;

    this.canvas.addEventListener('pointerdown', (e) => this.onPointer(e, 'down'));
    this.canvas.addEventListener('pointermove', (e) => this.onPointer(e, 'move'));
    this.canvas.addEventListener('pointerup', (e) => this.onPointer(e, 'up'));
  }

  getCanvasPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvas.height / rect.height)
    };
  }

  openTask(task, onComplete) {
    this.currentTask = task;
    this.onComplete = onComplete;
    this.taskState = {};
    document.getElementById('task-title').textContent = task.name;
    document.getElementById('screen-task').style.display = 'flex';
    document.getElementById('screen-task').classList.add('active');

    switch (task.type) {
      case 'form': this.initForm(); break;
      case 'wires': this.initWires(); break;
      case 'sequence': this.initSequence(); break;
      case 'hold': this.initHold(); break;
      case 'match': this.initMatch(); break;
      case 'click': this.initClick(); break;
      case 'swipe': this.initSwipe(); break;
    }
  }

  closeTask(completed) {
    this.currentTask = null;
    cancelAnimationFrame(this.animFrame);
    document.getElementById('screen-task').style.display = 'none';
    document.getElementById('screen-task').classList.remove('active');
    if (completed && this.onComplete) this.onComplete();
  }

  onPointer(e, type) {
    if (!this.currentTask) return;
    const pos = this.getCanvasPos(e);
    const handler = this.taskState.handler;
    if (handler) handler(pos, type);
  }

  // ────────────────────────────
  // TASK 1: Pendataan UMKM (form)
  // Click fields in correct order
  // ────────────────────────────
  initForm() {
    const ctx = this.ctx;
    const fields = [
      { label: '1. Nama UMKM', y: 60 },
      { label: '2. Jenis Usaha', y: 120 },
      { label: '3. Alamat', y: 180 },
      { label: '4. No. Telp', y: 240 },
      { label: '5. Foto Produk', y: 300 }
    ];
    const shuffled = [...fields].sort(() => Math.random() - 0.5);
    let clickIndex = 0;

    const draw = () => {
      ctx.clearRect(0, 0, 360, 400);
      ctx.fillStyle = '#081c15';
      ctx.fillRect(0, 0, 360, 400);

      ctx.fillStyle = '#74c69d';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('Klik urutan yang benar:', 20, 30);

      shuffled.forEach((f, i) => {
        const done = i < clickIndex;
        const originalIdx = fields.indexOf(f);
        ctx.fillStyle = done ? '#2a9d8f' : '#1b4332';
        ctx.fillRect(30, f.y, 300, 45);
        ctx.strokeStyle = done ? '#74c69d' : '#2d6a4f';
        ctx.lineWidth = 1;
        ctx.strokeRect(30, f.y, 300, 45);
        ctx.fillStyle = done ? '#d8f3dc' : '#95b8a4';
        ctx.font = '14px sans-serif';
        ctx.fillText(f.label, 50, f.y + 28);
        if (done) {
          ctx.fillStyle = '#74c69d';
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText('✓', 310, f.y + 28);
        }
      });
    };

    this.taskState.handler = (pos, type) => {
      if (type !== 'down') return;
      const target = fields[clickIndex]; // Next expected field
      if (pos.x >= 30 && pos.x <= 330 && pos.y >= target.y && pos.y <= target.y + 45) {
        clickIndex++;
        draw();
        if (clickIndex >= fields.length) {
          setTimeout(() => this.closeTask(true), 500);
        }
      }
    };
    draw();
  }

  // ────────────────────────────
  // TASK 2: Pasang WiFi (wires)
  // Drag colored wires to matching ports
  // ────────────────────────────
  initWires() {
    const ctx = this.ctx;
    const colors = ['#e63946', '#457b9d', '#e9c46a', '#2a9d8f'];
    const leftPorts = colors.map((c, i) => ({ color: c, y: 60 + i * 80, connected: false }));
    const rightPorts = [...colors].sort(() => Math.random() - 0.5).map((c, i) => ({ color: c, y: 60 + i * 80 }));
    let dragging = null;
    let dragPos = { x: 0, y: 0 };

    const draw = () => {
      ctx.clearRect(0, 0, 360, 400);
      ctx.fillStyle = '#081c15';
      ctx.fillRect(0, 0, 360, 400);

      // Draw connected wires
      leftPorts.forEach((lp, i) => {
        if (lp.connected) {
          const rp = rightPorts.find(r => r.color === lp.color);
          ctx.strokeStyle = lp.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(50, lp.y + 15);
          ctx.lineTo(310, rp.y + 15);
          ctx.stroke();
        }
      });

      // Draw dragging wire
      if (dragging !== null) {
        ctx.strokeStyle = leftPorts[dragging].color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(50, leftPorts[dragging].y + 15);
        ctx.lineTo(dragPos.x, dragPos.y);
        ctx.stroke();
      }

      // Left ports
      leftPorts.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.fillRect(20, p.y, 30, 30);
        ctx.fillStyle = '#081c15';
        ctx.fillRect(25, p.y + 8, 20, 14);
        ctx.fillStyle = p.color;
        ctx.fillRect(28, p.y + 11, 14, 8);
      });

      // Right ports
      rightPorts.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.fillRect(310, p.y, 30, 30);
        ctx.fillStyle = '#081c15';
        ctx.fillRect(315, p.y + 8, 20, 14);
        ctx.fillStyle = p.color;
        ctx.fillRect(318, p.y + 11, 14, 8);
      });
    };

    this.taskState.handler = (pos, type) => {
      if (type === 'down') {
        leftPorts.forEach((p, i) => {
          if (!p.connected && pos.x < 80 && pos.y >= p.y && pos.y <= p.y + 30) {
            dragging = i;
          }
        });
      } else if (type === 'move' && dragging !== null) {
        dragPos = pos;
        draw();
      } else if (type === 'up' && dragging !== null) {
        const lp = leftPorts[dragging];
        rightPorts.forEach(rp => {
          if (pos.x > 280 && pos.y >= rp.y && pos.y <= rp.y + 30) {
            if (rp.color === lp.color) {
              lp.connected = true;
            }
          }
        });
        dragging = null;
        draw();
        if (leftPorts.every(p => p.connected)) {
          setTimeout(() => this.closeTask(true), 500);
        }
      }
    };
    draw();
  }

  // ────────────────────────────
  // TASK 3: Bagi Sembako (sequence)
  // Click packages in order 1-5
  // ────────────────────────────
  initSequence() {
    const ctx = this.ctx;
    const packages = [];
    for (let i = 1; i <= 5; i++) {
      packages.push({
        num: i,
        x: 40 + Math.random() * 260,
        y: 40 + Math.random() * 300,
        w: 50, h: 50,
        clicked: false
      });
    }
    let nextNum = 1;
    let timer = 15;
    const startTime = Date.now();

    const draw = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      const remaining = Math.max(0, timer - elapsed);

      ctx.clearRect(0, 0, 360, 400);
      ctx.fillStyle = '#081c15';
      ctx.fillRect(0, 0, 360, 400);

      // Timer
      ctx.fillStyle = remaining < 5 ? '#e63946' : '#ffd166';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`Waktu: ${Math.ceil(remaining)}s`, 20, 25);
      ctx.fillStyle = '#74c69d';
      ctx.fillText(`Selanjutnya: Paket #${nextNum}`, 180, 25);

      packages.forEach(p => {
        ctx.fillStyle = p.clicked ? '#2a9d8f' : '#5a3e1b';
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = p.clicked ? '#74c69d' : '#8d5524';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#d8f3dc';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`#${p.num}`, p.x + p.w / 2, p.y + p.h / 2 + 6);
        ctx.textAlign = 'start';
      });

      if (remaining <= 0 && nextNum <= 5) {
        this.closeTask(false);
        return;
      }
      if (nextNum <= 5) this.animFrame = requestAnimationFrame(draw);
    };

    this.taskState.handler = (pos, type) => {
      if (type !== 'down') return;
      const pkg = packages.find(p => !p.clicked && p.num === nextNum &&
        pos.x >= p.x && pos.x <= p.x + p.w && pos.y >= p.y && pos.y <= p.y + p.h);
      if (pkg) {
        pkg.clicked = true;
        nextNum++;
        if (nextNum > 5) {
          setTimeout(() => this.closeTask(true), 400);
        }
      }
    };
    draw();
  }

  // ────────────────────────────
  // TASK 4: Upload Website (hold)
  // Hold progress bar for 10 seconds
  // ────────────────────────────
  initHold() {
    const ctx = this.ctx;
    let progress = 0;
    let holding = false;
    const duration = 6; // seconds

    const draw = () => {
      ctx.clearRect(0, 0, 360, 400);
      ctx.fillStyle = '#081c15';
      ctx.fillRect(0, 0, 360, 400);

      // Upload icon
      ctx.fillStyle = '#1b4332';
      ctx.fillRect(130, 40, 100, 80);
      ctx.strokeStyle = '#74c69d';
      ctx.lineWidth = 2;
      ctx.strokeRect(130, 40, 100, 80);
      ctx.fillStyle = '#74c69d';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('↑', 180, 85);
      ctx.font = '12px sans-serif';
      ctx.fillText('UPLOAD', 180, 105);

      // Progress bar bg
      ctx.fillStyle = '#1b4332';
      ctx.fillRect(40, 180, 280, 40);
      // Progress bar fill
      ctx.fillStyle = '#74c69d';
      ctx.fillRect(40, 180, 280 * progress, 40);
      // Border
      ctx.strokeStyle = '#2d6a4f';
      ctx.strokeRect(40, 180, 280, 40);
      // Percentage
      ctx.fillStyle = '#d8f3dc';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`${Math.floor(progress * 100)}%`, 180, 205);

      // Instructions
      ctx.fillStyle = holding ? '#ffd166' : '#95b8a4';
      ctx.font = '14px sans-serif';
      ctx.fillText(holding ? 'Mengupload...' : 'Tekan & tahan area di bawah', 180, 280);

      // Hold button
      ctx.fillStyle = holding ? '#2d6a4f' : '#1b4332';
      ctx.fillRect(80, 300, 200, 60);
      ctx.strokeStyle = holding ? '#74c69d' : '#2d6a4f';
      ctx.strokeRect(80, 300, 200, 60);
      ctx.fillStyle = '#d8f3dc';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('TAHAN DI SINI', 180, 335);
      ctx.textAlign = 'start';

      if (progress >= 1) {
        setTimeout(() => this.closeTask(true), 300);
        return;
      }
      this.animFrame = requestAnimationFrame(draw);
    };

    let lastTime = 0;
    const update = (ts) => {
      if (holding && lastTime) {
        progress = Math.min(1, progress + (ts - lastTime) / 1000 / duration);
      }
      lastTime = ts;
    };

    const origDraw = draw;
    const animLoop = (ts) => {
      update(ts);
      origDraw();
    };

    this.taskState.handler = (pos, type) => {
      if (type === 'down' && pos.x >= 80 && pos.x <= 280 && pos.y >= 300 && pos.y <= 360) {
        holding = true;
      } else if (type === 'up') {
        holding = false;
      }
    };

    const loop = (ts) => {
      if (!this.currentTask) return;
      update(ts);
      draw();
    };
    this.animFrame = requestAnimationFrame(function tick(ts) {
      if (!document.getElementById('screen-task').classList.contains('active')) return;
      update(ts);
      draw();
      requestAnimationFrame(tick);
    });

    draw();
  }

  // ────────────────────────────
  // TASK 5: Foto Produk UMKM (match)
  // Click items matching the silhouette
  // ────────────────────────────
  initMatch() {
    const ctx = this.ctx;
    const products = ['🍰', '☕', '🧁', '🥤', '🍜'];
    const target = products[Math.floor(Math.random() * products.length)];
    const grid = [];
    for (let i = 0; i < 12; i++) {
      grid.push({
        emoji: products[Math.floor(Math.random() * products.length)],
        x: 30 + (i % 4) * 82, y: 120 + Math.floor(i / 4) * 82,
        clicked: false
      });
    }
    // Ensure at least 3 targets
    let count = grid.filter(g => g.emoji === target).length;
    while (count < 3) {
      const idx = Math.floor(Math.random() * grid.length);
      if (grid[idx].emoji !== target) { grid[idx].emoji = target; count++; }
    }
    const targetCount = grid.filter(g => g.emoji === target).length;
    let found = 0;

    const draw = () => {
      ctx.clearRect(0, 0, 360, 400);
      ctx.fillStyle = '#081c15';
      ctx.fillRect(0, 0, 360, 400);

      ctx.fillStyle = '#74c69d';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Temukan semua produk ini:', 180, 30);
      ctx.font = '40px sans-serif';
      ctx.fillText(target, 180, 80);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = '#95b8a4';
      ctx.fillText(`${found}/${targetCount} ditemukan`, 180, 105);

      grid.forEach(g => {
        if (g.clicked && g.emoji === target) {
          ctx.fillStyle = '#2a9d8f';
        } else if (g.clicked) {
          ctx.fillStyle = '#3a1515';
        } else {
          ctx.fillStyle = '#1b4332';
        }
        ctx.fillRect(g.x, g.y, 70, 70);
        ctx.strokeStyle = '#2d6a4f';
        ctx.strokeRect(g.x, g.y, 70, 70);
        if (!g.clicked) {
          ctx.font = '30px sans-serif';
          ctx.fillText(g.emoji, g.x + 35, g.y + 48);
        } else if (g.emoji === target) {
          ctx.fillStyle = '#74c69d';
          ctx.font = 'bold 24px sans-serif';
          ctx.fillText('✓', g.x + 35, g.y + 48);
        } else {
          ctx.fillStyle = '#e63946';
          ctx.font = 'bold 24px sans-serif';
          ctx.fillText('✕', g.x + 35, g.y + 48);
        }
      });
      ctx.textAlign = 'start';
    };

    this.taskState.handler = (pos, type) => {
      if (type !== 'down') return;
      const item = grid.find(g => !g.clicked &&
        pos.x >= g.x && pos.x <= g.x + 70 && pos.y >= g.y && pos.y <= g.y + 70);
      if (item) {
        item.clicked = true;
        if (item.emoji === target) {
          found++;
          if (found >= targetCount) {
            draw();
            setTimeout(() => this.closeTask(true), 500);
            return;
          }
        }
        draw();
      }
    };
    draw();
  }

  // ────────────────────────────
  // TASK 6: Bersih Lapangan (click trash)
  // Click all trash within time limit
  // ────────────────────────────
  initClick() {
    const ctx = this.ctx;
    const trashItems = [];
    const emojis = ['🗑️', '📦', '🥤', '📰', '🧻', '👟'];
    for (let i = 0; i < 8; i++) {
      trashItems.push({
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        x: 30 + Math.random() * 290,
        y: 60 + Math.random() * 300,
        clicked: false
      });
    }
    let timer = 10;
    const startTime = Date.now();
    let cleaned = 0;

    const draw = () => {
      const remaining = Math.max(0, timer - (Date.now() - startTime) / 1000);
      ctx.clearRect(0, 0, 360, 400);

      // Grass background
      ctx.fillStyle = '#1a3a1a';
      ctx.fillRect(0, 0, 360, 400);

      ctx.fillStyle = remaining < 3 ? '#e63946' : '#ffd166';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⏱ ${Math.ceil(remaining)}s | Sampah: ${cleaned}/${trashItems.length}`, 180, 30);

      trashItems.forEach(t => {
        if (!t.clicked) {
          ctx.font = '28px sans-serif';
          ctx.fillText(t.emoji, t.x + 15, t.y + 25);
        }
      });
      ctx.textAlign = 'start';

      if (remaining <= 0 && cleaned < trashItems.length) {
        this.closeTask(false);
        return;
      }
      if (cleaned < trashItems.length) this.animFrame = requestAnimationFrame(draw);
    };

    this.taskState.handler = (pos, type) => {
      if (type !== 'down') return;
      const t = trashItems.find(tr => !tr.clicked &&
        Math.abs(pos.x - tr.x - 15) < 25 && Math.abs(pos.y - tr.y - 15) < 25);
      if (t) {
        t.clicked = true;
        cleaned++;
        if (cleaned >= trashItems.length) {
          setTimeout(() => this.closeTask(true), 300);
        }
      }
    };
    draw();
  }

  // ────────────────────────────
  // TASK 7: Absen Kegiatan (swipe)
  // Swipe card across reader
  // ────────────────────────────
  initSwipe() {
    const ctx = this.ctx;
    let cardX = 40;
    let swiping = false;
    let complete = false;
    const targetX = 260;

    const draw = () => {
      ctx.clearRect(0, 0, 360, 400);
      ctx.fillStyle = '#081c15';
      ctx.fillRect(0, 0, 360, 400);

      // Card reader
      ctx.fillStyle = '#264653';
      ctx.fillRect(30, 140, 300, 120);
      ctx.strokeStyle = '#457b9d';
      ctx.lineWidth = 2;
      ctx.strokeRect(30, 140, 300, 120);

      // Slot
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(30, 185, 300, 30);

      // Arrow guide
      if (!complete) {
        ctx.fillStyle = 'rgba(116,198,157,0.3)';
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('→ → → Geser → → →', 180, 205);
      }

      // Card
      ctx.fillStyle = complete ? '#2a9d8f' : '#ffd166';
      const cw = 60, ch = 40;
      ctx.fillRect(cardX, 180, cw, ch);
      ctx.strokeStyle = '#e9c46a';
      ctx.strokeRect(cardX, 180, cw, ch);
      ctx.fillStyle = '#081c15';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KKN', cardX + cw / 2, 200);
      ctx.fillText('NR 11', cardX + cw / 2, 212);

      // Reader light
      ctx.fillStyle = complete ? '#2a9d8f' : '#e63946';
      ctx.beginPath();
      ctx.arc(310, 155, 6, 0, Math.PI * 2);
      ctx.fill();

      // Instructions
      ctx.fillStyle = '#95b8a4';
      ctx.font = '14px sans-serif';
      ctx.fillText(complete ? '✓ Absen Tercatat!' : 'Geser kartu ke kanan', 180, 310);
      ctx.textAlign = 'start';
    };

    this.taskState.handler = (pos, type) => {
      if (complete) return;
      if (type === 'down' && pos.x >= cardX && pos.x <= cardX + 60 && pos.y >= 180 && pos.y <= 220) {
        swiping = true;
      } else if (type === 'move' && swiping) {
        cardX = Math.max(40, Math.min(pos.x - 30, 280));
        draw();
      } else if (type === 'up') {
        if (swiping && cardX >= targetX) {
          complete = true;
          draw();
          setTimeout(() => this.closeTask(true), 600);
        } else {
          cardX = 40;
          draw();
        }
        swiping = false;
      }
    };
    draw();
  }
}

window.TaskManager = TaskManager;
