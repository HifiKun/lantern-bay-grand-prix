// Rendering for Lantern Bay Grand Prix: sunset sky, pseudo-3D road projection,
// billboard scenery, vector karts and the race HUD. Everything is drawn with
// canvas shapes — the game ships no image or font files.

export function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = 0.84 / Math.max(1, p.camera.z);
  p.screen.x = Math.round(480 + (p.screen.scale * p.camera.x * 480));
  p.screen.y = Math.round(270 - (p.screen.scale * p.camera.y * 270));
  p.screen.w = Math.round(p.screen.scale * 2100 * 480);
}

export function polygon(c, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4);
  c.closePath();
  c.fill();
}

export function roundRect(c, x, y, w, h, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fill();
}

export function drawSky(c, W, H, time, curveShift) {
  const grad = c.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, '#2b1b5e');
  grad.addColorStop(0.38, '#7c2d6e');
  grad.addColorStop(0.68, '#e65c4d');
  grad.addColorStop(1, '#ffb45e');
  c.fillStyle = grad;
  c.fillRect(0, 0, W, H);
  // Sun low over the bay.
  const sunX = W * 0.68 - curveShift * 26;
  const sunY = H * 0.4;
  const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)');
  glow.addColorStop(0.35, 'rgba(255,170,90,0.55)');
  glow.addColorStop(1, 'rgba(255,140,80,0)');
  c.fillStyle = glow;
  c.fillRect(sunX - 160, sunY - 160, 320, 320);
  c.fillStyle = '#fff0b8';
  c.beginPath(); c.arc(sunX, sunY, 34, 0, Math.PI * 2); c.fill();
  // Drifting clouds and floating festival lanterns.
  c.fillStyle = 'rgba(255,205,190,0.5)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 173 + time * (4 + i)) % (W + 220)) - 110 - curveShift * (10 + i * 3);
    const cy = 34 + (i % 3) * 34;
    c.beginPath();
    c.ellipse(cx, cy, 62, 13, 0, 0, Math.PI * 2);
    c.ellipse(cx + 34, cy + 5, 44, 10, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 16; i++) {
    const lx = ((i * 137 + Math.sin(time * 0.4 + i) * 14) % W + W) % W;
    const ly = 46 + ((i * 53) % 150) + Math.sin(time * 0.8 + i * 1.7) * 5;
    c.fillStyle = i % 3 === 0 ? 'rgba(255,210,90,0.95)' : 'rgba(255,120,90,0.9)';
    c.beginPath(); c.ellipse(lx, ly, 5, 7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,240,190,0.9)';
    c.fillRect(lx - 1, ly - 2, 2, 4);
  }
  // Mountain silhouettes and the sea band.
  c.fillStyle = '#5a2d63';
  c.beginPath();
  c.moveTo(0, H * 0.53);
  for (let x = 0; x <= W; x += 24) {
    const ridge = Math.sin((x - curveShift * 30) * 0.008) * 26
      + Math.sin((x - curveShift * 30) * 0.021 + 1.4) * 14;
    c.lineTo(x, H * 0.53 - 34 - Math.max(0, ridge));
  }
  c.lineTo(W, H * 0.56); c.lineTo(0, H * 0.56);
  c.closePath(); c.fill();
  c.fillStyle = '#43245e';
  c.beginPath();
  c.moveTo(0, H * 0.545);
  for (let x = 0; x <= W; x += 24) {
    const ridge = Math.sin((x - curveShift * 52) * 0.011 + 2.2) * 20
      + Math.sin((x - curveShift * 52) * 0.03) * 8;
    c.lineTo(x, H * 0.545 - 16 - Math.max(0, ridge));
  }
  c.lineTo(W, H * 0.57); c.lineTo(0, H * 0.57);
  c.closePath(); c.fill();
  c.fillStyle = '#1d6f7a';
  c.fillRect(0, H * 0.52, W, H * 0.05);
  c.fillStyle = 'rgba(255,220,150,0.75)';
  for (let i = 0; i < 26; i++) {
    const sx = ((i * 89 + time * 22) % W + W) % W;
    c.fillRect(sx, H * 0.525 + (i % 4) * 5, 16, 2);
  }
}

export function drawSegment(c, W, x1, y1, w1, x2, y2, w2, colorIdx, startLine, pad) {
  const ground = colorIdx ? '#3f7d4e' : '#478a55';
  const sand = colorIdx ? '#e6c07a' : '#eec987';
  const rumble = colorIdx ? '#f6ead2' : '#d94f4f';
  const road = colorIdx ? '#4a4458' : '#524b61';
  c.fillStyle = ground;
  c.fillRect(0, y2, W, y1 - y2);
  // Sandy verges between grass and rumble strips.
  polygon(c, x1 - w1 * 1.32, y1, x1 - w1 * 1.12, y1, x2 - w2 * 1.12, y2, x2 - w2 * 1.32, y2, sand);
  polygon(c, x1 + w1 * 1.12, y1, x1 + w1 * 1.32, y1, x2 + w2 * 1.32, y2, x2 + w2 * 1.12, y2, sand);
  polygon(c, x1 - w1 * 1.14, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 * 1.14, y2, rumble);
  polygon(c, x1 + w1, y1, x1 + w1 * 1.14, y1, x2 + w2 * 1.14, y2, x2 + w2, y2, rumble);
  polygon(c, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, road);
  if (startLine) {
    for (let i = 0; i < 8; i++) {
      const xa = x1 - w1 + (2 * w1 * i) / 8;
      const xb = x1 - w1 + (2 * w1 * (i + 1)) / 8;
      const xc = x2 - w2 + (2 * w2 * (i + 1)) / 8;
      const xd = x2 - w2 + (2 * w2 * i) / 8;
      polygon(c, xa, y1, xb, y1, xc, y2, xd, y2, i % 2 ? '#222' : '#fff');
    }
  } else if (colorIdx === 0) {
    // Lane dashes.
    for (const lane of [-1 / 3, 1 / 3]) {
      const lw1 = w1 * 0.018;
      const lw2 = w2 * 0.018;
      polygon(c, x1 + w1 * lane - lw1, y1, x1 + w1 * lane + lw1, y1,
        x2 + w2 * lane + lw2, y2, x2 + w2 * lane - lw2, y2, 'rgba(255,244,214,0.85)');
    }
  }
  if (pad) {
    polygon(c, x1 - w1 * 0.85, y1, x1 + w1 * 0.85, y1, x2 + w2 * 0.85, y2, x2 - w2 * 0.85, y2, '#19b8a6');
    polygon(c, x1 - w1 * 0.5, y1, x1, y1 - (y1 - y2) * 0.9, x1 + w1 * 0.5, y1,
      x1 + w1 * 0.28, y1, '#d9fff7');
    polygon(c, x1 - w1 * 0.28, y1, x1, y1 - (y1 - y2) * 0.55, x1 + w1 * 0.28, y1,
      x1, y1, '#0e7c6f');
  }
}

export function drawSprite(c, type, x, y, scale, time) {
  const s = scale * 3.4;
  if (s <= 0.012 || s > 0.24) return;
  if (type === 'lantern') {
    const h = 3400 * s;
    c.strokeStyle = '#3a2440';
    c.lineWidth = Math.max(1, 90 * s);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
    const sway = Math.sin(time * 2 + x * 0.01) * 120 * s;
    const lx = x + sway;
    const ly = y - h + 260 * s;
    const glow = c.createRadialGradient(lx, ly, 2, lx, ly, 900 * s);
    glow.addColorStop(0, 'rgba(255,214,110,0.8)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(lx, ly, 900 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ff9d45';
    c.beginPath(); c.ellipse(lx, ly, 300 * s, 380 * s, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd98a';
    c.beginPath(); c.ellipse(lx, ly, 170 * s, 260 * s, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#7c2d3e';
    c.fillRect(lx - 150 * s, ly - 430 * s, 300 * s, 90 * s);
    c.fillRect(lx - 120 * s, ly + 370 * s, 240 * s, 70 * s);
  } else if (type === 'palm') {
    const h = 4200 * s;
    c.strokeStyle = '#6b4a2f';
    c.lineWidth = Math.max(1, 170 * s);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 500 * s, y - h * 0.6, x + 900 * s, y - h);
    c.stroke();
    c.strokeStyle = '#2e8b57';
    c.lineWidth = Math.max(1, 130 * s);
    for (let i = 0; i < 6; i++) {
      const a = -0.3 - i * 0.42;
      c.beginPath();
      c.moveTo(x + 900 * s, y - h);
      c.quadraticCurveTo(
        x + 900 * s + Math.cos(a) * 1300 * s, y - h + Math.sin(a) * 700 * s - 500 * s,
        x + 900 * s + Math.cos(a) * 2100 * s, y - h + Math.sin(a) * 1100 * s + 500 * s);
      c.stroke();
    }
  } else if (type === 'stall') {
    const w = 2600 * s;
    const h = 1900 * s;
    c.fillStyle = '#8a5a3b';
    c.fillRect(x - w / 2, y - h * 0.72, w, h * 0.72);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#f6ead2' : '#d94f4f';
      c.beginPath();
      c.moveTo(x - w * 0.62 + (w * 1.24 * i) / 5, y - h * 0.72);
      c.lineTo(x - w * 0.62 + (w * 1.24 * (i + 1)) / 5, y - h * 0.72);
      c.lineTo(x - w * 0.5 + (w * i) / 5, y - h);
      c.lineTo(x - w * 0.5 + (w * (i + 1)) / 5, y - h);
      c.closePath(); c.fill();
    }
    c.fillStyle = '#ffd98a';
    c.fillRect(x - w * 0.38, y - h * 0.55, w * 0.76, h * 0.3);
    c.fillStyle = '#7c2d3e';
    c.font = `bold ${Math.max(6, 340 * s)}px system-ui, sans-serif`;
    c.textAlign = 'center';
    if (s > 0.02) c.fillText('NOODLES', x, y - h * 0.34);
  } else if (type === 'rock') {
    c.fillStyle = '#6e6478';
    c.beginPath();
    c.moveTo(x - 900 * s, y);
    c.lineTo(x - 500 * s, y - 900 * s);
    c.lineTo(x + 150 * s, y - 1300 * s);
    c.lineTo(x + 850 * s, y - 500 * s);
    c.lineTo(x + 950 * s, y);
    c.closePath(); c.fill();
    c.fillStyle = '#8d8199';
    c.beginPath();
    c.moveTo(x - 500 * s, y - 900 * s);
    c.lineTo(x + 150 * s, y - 1300 * s);
    c.lineTo(x + 300 * s, y);
    c.lineTo(x - 200 * s, y);
    c.closePath(); c.fill();
  } else if (type === 'banner') {
    const w = 5200 * s;
    const top = y - 3300 * s;
    c.strokeStyle = 'rgba(40,24,60,0.85)';
    c.lineWidth = Math.max(1, 60 * s);
    c.beginPath();
    c.moveTo(x - w / 2, top);
    c.quadraticCurveTo(x, top + 500 * s, x + w / 2, top);
    c.stroke();
    const colors = ['#ffd23f', '#ff5fa2', '#22d3ee', '#2fd68f', '#ff7a45'];
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bx = x - w / 2 + w * t;
      const by = top + Math.sin(t * Math.PI) * 480 * s;
      c.fillStyle = colors[i % colors.length];
      c.beginPath();
      c.moveTo(bx - 220 * s, by);
      c.lineTo(bx + 220 * s, by);
      c.lineTo(bx, by + 620 * s);
      c.closePath(); c.fill();
    }
  } else if (type === 'gantry') {
    const w = 5600 * s;
    const top = y - 3600 * s;
    c.fillStyle = '#2b1b5e';
    c.fillRect(x - w / 2 - 160 * s, top, 320 * s, 3600 * s);
    c.fillRect(x + w / 2 - 160 * s, top, 320 * s, 3600 * s);
    c.fillRect(x - w / 2 - 200 * s, top - 700 * s, w + 400 * s, 760 * s);
    c.fillStyle = '#ffd23f';
    c.font = `900 ${Math.max(7, 520 * s)}px system-ui, sans-serif`;
    c.textAlign = 'center';
    if (s > 0.015) c.fillText('LANTERN BAY GP', x, top - 180 * s);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? '#fff' : '#222';
      c.fillRect(x - w / 2 + (w * i) / 12, top + 60 * s, w / 12, 200 * s);
    }
  }
}

export function drawItemBox(c, x, y, scale, time) {
  const s = Math.max(6, 1500 * scale);
  const bob = Math.sin(time * 4 + x * 0.02) * s * 0.12;
  const yy = y - s * 0.9 + bob;
  const glow = c.createRadialGradient(x, yy, 2, x, yy, s * 1.5);
  glow.addColorStop(0, 'rgba(120,240,255,0.75)');
  glow.addColorStop(1, 'rgba(120,240,255,0)');
  c.fillStyle = glow;
  c.beginPath(); c.arc(x, yy, s * 1.5, 0, Math.PI * 2); c.fill();
  c.save();
  c.translate(x, yy);
  c.rotate(Math.sin(time * 3 + x) * 0.14);
  roundRect(c, -s / 2, -s / 2, s, s, s * 0.18, '#19b8a6');
  roundRect(c, -s / 2, -s / 2, s, s * 0.42, s * 0.18, '#7ef0dd');
  c.fillStyle = '#fff7cc';
  c.font = `900 ${s * 0.72}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('?', 0, s * 0.04);
  c.restore();
}

export function drawToken(c, x, y, scale, time) {
  const s = Math.max(4, 800 * scale);
  const squash = Math.abs(Math.cos(time * 5 + x * 0.01)) * 0.7 + 0.3;
  c.save();
  c.translate(x, y - s * 0.8 + Math.sin(time * 4 + x) * s * 0.1);
  c.scale(squash, 1);
  c.fillStyle = '#ffd23f';
  c.beginPath(); c.arc(0, 0, s / 2, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#d98a16';
  c.lineWidth = Math.max(1, s * 0.09);
  c.beginPath(); c.arc(0, 0, s * 0.34, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#fff3b0';
  c.beginPath(); c.ellipse(0, 0, s * 0.13, s * 0.2, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function drawPeel(c, x, y, scale) {
  const s = Math.max(5, 900 * scale);
  c.fillStyle = '#ffe66d';
  c.beginPath();
  c.ellipse(x, y - s * 0.16, s * 0.5, s * 0.2, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#e0a81c';
  c.lineWidth = Math.max(1, s * 0.1);
  for (const dir of [-1, 0, 1]) {
    c.beginPath();
    c.moveTo(x, y - s * 0.2);
    c.quadraticCurveTo(x + dir * s * 0.42, y - s * 0.72, x + dir * s * 0.58, y - s * 0.3);
    c.stroke();
  }
}

// A rear-view kart with driver, scarf, spoiler and exhausts. `size` is the
// kart's on-screen width; tilt leans it into steering, spin rotates it.
export function drawKart(c, x, y, size, racer, opts = {}) {
  const { tilt = 0, bounce = 0, boost = false, shield = false, spin = 0, label = null, number = 7 } = opts;
  const w = size;
  const h = size * 0.72;
  c.save();
  c.translate(x, y + bounce);
  if (spin > 0) c.rotate(Math.sin(spin * 14) * 0.5);
  c.rotate(tilt * 0.06);
  // Shadow.
  c.fillStyle = 'rgba(20,10,40,0.35)';
  c.beginPath(); c.ellipse(0, 2, w * 0.52, h * 0.13, 0, 0, Math.PI * 2); c.fill();
  if (boost) {
    for (const side of [-1, 1]) {
      const flame = c.createLinearGradient(0, -h * 0.2, 0, h * 0.34);
      flame.addColorStop(0, '#fff3b0');
      flame.addColorStop(0.45, '#ff8a3d');
      flame.addColorStop(1, 'rgba(230,59,95,0)');
      c.fillStyle = flame;
      c.beginPath();
      c.moveTo(side * w * 0.2 - w * 0.07, -h * 0.18);
      c.lineTo(side * w * 0.2, h * (0.3 + Math.random() * 0.14));
      c.lineTo(side * w * 0.2 + w * 0.07, -h * 0.18);
      c.closePath(); c.fill();
    }
  }
  // Rear wheels with hubs.
  for (const side of [-1, 1]) {
    c.fillStyle = '#191423';
    roundRect(c, side * w * 0.5 - w * 0.11, -h * 0.42, w * 0.22, h * 0.44, w * 0.07, '#191423');
    c.fillStyle = '#cfd6e4';
    c.beginPath(); c.arc(side * w * 0.5, -h * 0.2, w * 0.055, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#39415a';
    c.beginPath(); c.arc(side * w * 0.5, -h * 0.2, w * 0.028, 0, Math.PI * 2); c.fill();
  }
  // Body shell, nose stripe and side pods.
  roundRect(c, -w * 0.42, -h * 0.52, w * 0.84, h * 0.42, w * 0.13, racer.body);
  roundRect(c, -w * 0.42, -h * 0.52, w * 0.84, h * 0.16, w * 0.1, 'rgba(255,255,255,0.35)');
  c.fillStyle = 'rgba(20,14,40,0.28)';
  c.fillRect(-w * 0.42, -h * 0.2, w * 0.84, h * 0.09);
  for (const side of [-1, 1]) {
    roundRect(c, side * w * 0.42 - w * 0.1, -h * 0.62, w * 0.2, h * 0.3, w * 0.06, racer.body);
  }
  // Exhaust pipes.
  for (const side of [-1, 1]) {
    c.fillStyle = '#9aa5bb';
    c.beginPath(); c.ellipse(side * w * 0.2, -h * 0.16, w * 0.06, h * 0.055, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#23202e';
    c.beginPath(); c.ellipse(side * w * 0.2, -h * 0.16, w * 0.038, h * 0.034, 0, 0, Math.PI * 2); c.fill();
  }
  // Seat, driver torso, arms to the wheel.
  roundRect(c, -w * 0.24, -h * 0.86, w * 0.48, h * 0.42, w * 0.1, '#2b2440');
  roundRect(c, -w * 0.19, -h * 0.92, w * 0.38, h * 0.4, w * 0.12, racer.body);
  c.strokeStyle = racer.body;
  c.lineWidth = w * 0.09;
  c.lineCap = 'round';
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(side * w * 0.17, -h * 0.78);
    c.lineTo(side * w * 0.3, -h * 0.6);
    c.stroke();
  }
  // Flowing scarf.
  c.fillStyle = racer.scarf;
  c.beginPath();
  const flutter = Math.sin(performance.now() * 0.012 + x) * w * 0.03;
  c.moveTo(-w * 0.1, -h * 0.94);
  c.quadraticCurveTo(-w * 0.34, -h * 0.9 + flutter, -w * 0.44, -h * 0.72 + flutter);
  c.quadraticCurveTo(-w * 0.26, -h * 0.78, -w * 0.08, -h * 0.82);
  c.closePath(); c.fill();
  // Helmet with stripe and visor glint (rear three-quarter).
  c.fillStyle = racer.helmet;
  c.beginPath(); c.arc(0, -h * 1.02, w * 0.21, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.ellipse(0, -h * 1.08, w * 0.038, h * 0.13, 0, 0, Math.PI * 2);
  c.fill();
  // Number plate on the tail.
  c.fillStyle = '#fff7e0';
  c.beginPath(); c.arc(0, -h * 0.34, w * 0.085, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#241445';
  c.font = `900 ${w * 0.11}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(`${number}`, 0, -h * 0.335);
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.beginPath(); c.ellipse(-w * 0.09, -h * 1.12, w * 0.05, h * 0.045, -0.5, 0, Math.PI * 2); c.fill();
  // Spoiler, low behind the seat so it never crosses the helmet.
  c.fillStyle = '#2b2440';
  c.fillRect(-w * 0.34, -h * 0.62, w * 0.06, h * 0.16);
  c.fillRect(w * 0.28, -h * 0.62, w * 0.06, h * 0.16);
  roundRect(c, -w * 0.48, -h * 0.7, w * 0.96, h * 0.09, w * 0.04, racer.body);
  c.fillStyle = 'rgba(255,255,255,0.4)';
  c.fillRect(-w * 0.48, -h * 0.7, w * 0.96, h * 0.03);
  if (shield) {
    const bubble = c.createRadialGradient(-w * 0.2, -h * 0.9, 4, 0, -h * 0.55, w * 0.72);
    bubble.addColorStop(0, 'rgba(190,245,255,0.12)');
    bubble.addColorStop(0.8, 'rgba(90,200,255,0.18)');
    bubble.addColorStop(1, 'rgba(140,230,255,0.55)');
    c.fillStyle = bubble;
    c.beginPath(); c.arc(0, -h * 0.55, w * 0.72, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(200,250,255,0.8)';
    c.lineWidth = Math.max(1.5, w * 0.02);
    c.beginPath(); c.arc(0, -h * 0.55, w * 0.72, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
  if (label && size > 34) {
    c.font = `800 ${Math.max(10, size * 0.17)}px system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = 'rgba(20,12,44,0.55)';
    const tw = c.measureText(label).width + 12;
    roundRect(c, x - tw / 2, y - size * 1.02, tw, Math.max(15, size * 0.24), 7, 'rgba(20,12,44,0.55)');
    c.fillStyle = '#fff7e0';
    c.fillText(label, x, y - size * 1.02 + Math.max(12, size * 0.18));
  }
}
