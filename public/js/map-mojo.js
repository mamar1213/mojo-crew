// map-mojo.js — Kelurahan Mojo 2 top-down map renderer

const MAP = {
  width: 1600,
  height: 1200,
  bgColor: '#0a1f0f',
  grassColor: '#143d22',
  roadColor: '#2a2a2a',
  roadLine: '#3a3a3a',
  buildingBorder: '#1b4332',

  rooms: {
    balai: {
      name: 'Balai Kelurahan', x: 680, y: 480, w: 240, h: 180,
      color: '#1b4332', labelColor: '#74c69d',
      spawn: true, taskSpot: { x: 770, y: 540 }
    },
    rw9: {
      name: 'Pos RW 9', x: 120, y: 100, w: 180, h: 140,
      color: '#264653', labelColor: '#a8dadc',
      taskSpot: { x: 190, y: 160 }
    },
    rw10: {
      name: 'Pos RW 10', x: 480, y: 80, w: 180, h: 140,
      color: '#264653', labelColor: '#a8dadc',
      taskSpot: { x: 550, y: 140 }
    },
    rw11: {
      name: 'Pos RW 11', x: 900, y: 100, w: 180, h: 140,
      color: '#264653', labelColor: '#a8dadc',
      taskSpot: { x: 970, y: 160 }
    },
    rw12: {
      name: 'Pos RW 12', x: 1200, y: 300, w: 180, h: 140,
      color: '#264653', labelColor: '#a8dadc',
      taskSpot: { x: 1270, y: 360 }
    },
    rw13: {
      name: 'Pos RW 13', x: 1200, y: 700, w: 180, h: 140,
      color: '#264653', labelColor: '#a8dadc'
    },
    warung: {
      name: 'Warung UMKM', x: 120, y: 700, w: 200, h: 160,
      color: '#5a3e1b', labelColor: '#ffd166',
      taskSpot: { x: 200, y: 770 }
    },
    masjid: {
      name: 'Masjid', x: 120, y: 400, w: 180, h: 160,
      color: '#2d6a4f', labelColor: '#b7e4c7',
      taskSpot: { x: 190, y: 470 }
    },
    lapangan: {
      name: 'Lapangan', x: 600, y: 780, w: 280, h: 200,
      color: '#2a5a2a', labelColor: '#95d5b2',
      taskSpot: { x: 720, y: 860 }
    }
  },

  // Corridors connecting rooms (x, y, w, h)
  corridors: [
    // Jalan Mojo (main horizontal road)
    { x: 0, y: 340, w: 1600, h: 60 },
    // Jalan Kertajaya (main vertical road)
    { x: 750, y: 0, w: 60, h: 1200 },
    // Road from RW9 to main road
    { x: 180, y: 240, w: 60, h: 100 },
    // Road from RW10 to main road
    { x: 540, y: 220, w: 60, h: 120 },
    // Road from RW11 to main road
    { x: 960, y: 240, w: 60, h: 100 },
    // Road from Masjid to main road
    { x: 220, y: 370, w: 80, h: 30 },
    // Road to Balai
    { x: 680, y: 400, w: 100, h: 80 },
    // Road from RW12
    { x: 1100, y: 340, w: 100, h: 60 },
    // Road from RW13
    { x: 1200, y: 400, w: 60, h: 300 },
    // Road to Warung
    { x: 180, y: 560, w: 60, h: 140 },
    // Road to Lapangan
    { x: 700, y: 660, w: 60, h: 120 },
    // Bottom horizontal
    { x: 120, y: 900, w: 800, h: 50 },
  ],

  // Vent locations and connections
  vents: {
    rw9: { x: 160, y: 200, connectedTo: 'rw10' },
    rw10: { x: 520, y: 180, connectedTo: 'rw9' },
    rw11: { x: 940, y: 200, connectedTo: 'rw12' },
    rw12: { x: 1240, y: 400, connectedTo: 'rw11' },
    warung: { x: 160, y: 820, connectedTo: 'lapangan' },
    lapangan: { x: 680, y: 900, connectedTo: 'warung' },
    balai: { x: 720, y: 620, connectedTo: 'masjid' },
    masjid: { x: 160, y: 520, connectedTo: 'balai' }
  },

  // Decorative trees
  trees: [
    { x: 60, y: 60 }, { x: 340, y: 50 }, { x: 700, y: 30 },
    { x: 830, y: 50 }, { x: 1100, y: 80 }, { x: 1400, y: 50 },
    { x: 40, y: 350 }, { x: 1500, y: 350 },
    { x: 400, y: 500 }, { x: 500, y: 650 },
    { x: 1000, y: 600 }, { x: 1100, y: 800 },
    { x: 400, y: 900 }, { x: 950, y: 950 },
    { x: 1400, y: 900 }, { x: 50, y: 950 },
    { x: 820, y: 200 }, { x: 1350, y: 500 }
  ]
};

// Collision walls (room boundaries + corridor bounds)
function buildWalls() {
  const walls = [];
  // Room walls
  for (const key in MAP.rooms) {
    const r = MAP.rooms[key];
    walls.push({ x: r.x, y: r.y, w: r.w, h: r.h, room: key });
  }
  return walls;
}

function isWalkable(px, py, playerRadius) {
  const r = playerRadius || 12;
  // Check if inside any room
  for (const key in MAP.rooms) {
    const room = MAP.rooms[key];
    if (px - r >= room.x && px + r <= room.x + room.w &&
        py - r >= room.y && py + r <= room.y + room.h) return key;
  }
  // Check if inside any corridor
  for (const corr of MAP.corridors) {
    if (px - r >= corr.x && px + r <= corr.x + corr.w &&
        py - r >= corr.y && py + r <= corr.y + corr.h) return 'corridor';
  }
  return false;
}

function getCurrentRoom(px, py) {
  for (const key in MAP.rooms) {
    const room = MAP.rooms[key];
    if (px >= room.x && px <= room.x + room.w &&
        py >= room.y && py <= room.y + room.h) return key;
  }
  return null;
}

function getNearbyVent(px, py) {
  for (const key in MAP.vents) {
    const v = MAP.vents[key];
    const dx = px - v.x, dy = py - v.y;
    if (Math.sqrt(dx * dx + dy * dy) < 40) return key;
  }
  return null;
}

function getNearbyTask(px, py, tasks) {
  if (!tasks) return null;
  for (const task of tasks) {
    if (task.completed) continue;
    const room = MAP.rooms[task.room];
    if (!room || !room.taskSpot) continue;
    const dx = px - room.taskSpot.x, dy = py - room.taskSpot.y;
    if (Math.sqrt(dx * dx + dy * dy) < 50) return task;
  }
  return null;
}

function drawMap(ctx, camera, sabotage, lightsOut) {
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Background grass
  ctx.fillStyle = MAP.grassColor;
  ctx.fillRect(0, 0, MAP.width, MAP.height);

  // Grid pattern for grass
  ctx.strokeStyle = 'rgba(255,255,255,0.02)';
  ctx.lineWidth = 1;
  for (let x = 0; x < MAP.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP.height); ctx.stroke();
  }
  for (let y = 0; y < MAP.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP.width, y); ctx.stroke();
  }

  // Corridors (roads)
  for (const c of MAP.corridors) {
    ctx.fillStyle = MAP.roadColor;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    // Road markings
    ctx.strokeStyle = MAP.roadLine;
    ctx.lineWidth = 1;
    ctx.setLineDash([8, 8]);
    if (c.w > c.h) {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y + c.h / 2);
      ctx.lineTo(c.x + c.w, c.y + c.h / 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(c.x + c.w / 2, c.y);
      ctx.lineTo(c.x + c.w / 2, c.y + c.h);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // Road labels
  ctx.font = '10px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillText('Jl. Mojo', 20, 375);
  ctx.fillText('Jl. Mojo', 1400, 375);
  ctx.fillText('Jl. Kertajaya', 755, 20);

  // Trees
  for (const t of MAP.trees) {
    drawTree(ctx, t.x, t.y);
  }

  // Rooms
  for (const key in MAP.rooms) {
    const r = MAP.rooms[key];
    // Building shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(r.x + 4, r.y + 4, r.w, r.h);
    // Building
    ctx.fillStyle = r.color;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // Border
    ctx.strokeStyle = MAP.buildingBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    // Inner floor pattern
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let tx = r.x + 10; tx < r.x + r.w - 10; tx += 20) {
      for (let ty = r.y + 10; ty < r.y + r.h - 10; ty += 20) {
        ctx.fillRect(tx, ty, 18, 18);
      }
    }
    // Label
    ctx.fillStyle = r.labelColor;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.name, r.x + r.w / 2, r.y + r.h / 2 + 4);

    // Task indicator
    if (r.taskSpot) {
      ctx.fillStyle = 'rgba(255,209,102,0.4)';
      ctx.beginPath();
      ctx.arc(r.taskSpot.x, r.taskSpot.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('!', r.taskSpot.x, r.taskSpot.y + 4);
    }
  }

  // Vents
  for (const key in MAP.vents) {
    const v = MAP.vents[key];
    ctx.fillStyle = 'rgba(105,48,195,0.3)';
    ctx.fillRect(v.x - 12, v.y - 8, 24, 16);
    ctx.strokeStyle = '#6930c3';
    ctx.lineWidth = 1;
    ctx.strokeRect(v.x - 12, v.y - 8, 24, 16);
    // Grate lines
    for (let i = -8; i <= 8; i += 4) {
      ctx.beginPath();
      ctx.moveTo(v.x + i, v.y - 8);
      ctx.lineTo(v.x + i, v.y + 8);
      ctx.stroke();
    }
  }

  ctx.textAlign = 'start';
  ctx.restore();
}

function drawTree(ctx, x, y) {
  // Trunk
  ctx.fillStyle = '#3e2723';
  ctx.fillRect(x - 3, y + 6, 6, 8);
  // Canopy layers
  const greens = ['#1b5e20', '#2e7d32', '#388e3c'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.arc(x + (i - 1) * 4, y - i * 2, 10 - i * 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, camera, player, isLocal, isImpostor) {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;

  if (!player.alive) return; // Dead players shown as bodies

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body (backpack shape)
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.arc(sx, sy, 14, 0, Math.PI * 2);
  ctx.fill();

  // Visor
  ctx.fillStyle = 'rgba(173, 216, 230, 0.8)';
  ctx.beginPath();
  ctx.ellipse(sx + 5, sy - 2, 6, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Local highlight
  if (isLocal) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Name
  ctx.fillStyle = isImpostor && player.role === 'impostor' ? '#e63946' : '#d8f3dc';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(player.name, sx, sy - 22);
  ctx.textAlign = 'start';
}

function drawBody(ctx, camera, body) {
  const sx = body.x - camera.x;
  const sy = body.y - camera.y;

  // Dead body — half circle "bone"
  ctx.fillStyle = body.color;
  ctx.beginPath();
  ctx.arc(sx, sy + 4, 12, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(sx - 12, sy + 4, 24, 8);

  // X eyes
  ctx.strokeStyle = '#e63946';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - 3, sy - 2); ctx.lineTo(sx + 3, sy + 4);
  ctx.moveTo(sx + 3, sy - 2); ctx.lineTo(sx - 3, sy + 4);
  ctx.stroke();

  // Bone pieces
  ctx.fillStyle = '#ddd';
  ctx.beginPath();
  ctx.arc(sx - 8, sy + 12, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + 8, sy + 12, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawLightsOut(ctx, canvas, playerX, playerY, camera) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';

  const gradient = ctx.createRadialGradient(
    playerX - camera.x, playerY - camera.y, 20,
    playerX - camera.x, playerY - camera.y, 150
  );
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// Export for use
window.MAP = MAP;
window.drawMap = drawMap;
window.drawPlayer = drawPlayer;
window.drawBody = drawBody;
window.drawLightsOut = drawLightsOut;
window.isWalkable = isWalkable;
window.getCurrentRoom = getCurrentRoom;
window.getNearbyVent = getNearbyVent;
window.getNearbyTask = getNearbyTask;
