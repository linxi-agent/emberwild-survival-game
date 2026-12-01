// Emberwild — all canvas drawing: terrain, entities, day/night light,
// weather, HUD and screens. No game rules; it only reads state.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, COLORS, RECIPES, DAYS_TO_WIN } from './config.js';

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg || 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.max(0, Math.min(1, frac))), h - 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function dayLight(time) {
  // 1 = full day, 0 = deep night. Dawn 0-0.08, dusk 0.58-0.72.
  if (time < 0.58) return 1;
  if (time < 0.72) return 1 - (time - 0.58) / 0.14;
  if (time < 0.96) return 0;
  return (time - 0.96) / 0.04;
}

function skyColor(light) {
  const day = [135, 190, 235], night = [16, 22, 44];
  const c = day.map((d, i) => Math.round(d + (night[i] - d) * (1 - light)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function drawWorld(ctx, s, cam, time) {
  const light = dayLight(time);
  ctx.fillStyle = COLORS.grassA;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown grass patches for texture.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (let gx = 0; gx < WORLD_W; gx += 260) {
    for (let gy = 0; gy < WORLD_H; gy += 260) {
      if (((gx / 260) + (gy / 260)) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.fillRect(gx, gy, 260, 260);
      }
    }
  }
  // Pond.
  ctx.fillStyle = COLORS.water;
  ctx.beginPath(); ctx.ellipse(s.world.pond.x, s.world.pond.y, s.world.pond.rx, s.world.pond.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.ellipse(s.world.pond.x - 40, s.world.pond.y - 30, 90, 26, -0.3, 0, Math.PI * 2); ctx.fill();
  // Flowers and tufts.
  for (const f of s.world.flowers) {
    if (f.x < cam.x - 20 || f.x > cam.x + VIEW_W + 20 || f.y < cam.y - 20 || f.y > cam.y + VIEW_H + 20) continue;
    ctx.fillStyle = ['#e8a2b8', '#f2d06b', '#ffffff'][Math.floor(f.c * 3)];
    ctx.fillRect(f.x, f.y, 3, 3);
  }
  ctx.strokeStyle = 'rgba(30,60,25,0.7)'; ctx.lineWidth = 1.5;
  for (const t of s.world.grassTufts) {
    if (t.x < cam.x - 20 || t.x > cam.x + VIEW_W + 20 || t.y < cam.y - 20 || t.y > cam.y + VIEW_H + 20) continue;
    ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Math.cos(t.a) * 5, t.y - 7); ctx.stroke();
  }
  // Dropped items.
  for (const d of s.world.drops) {
    ctx.fillStyle = d.kind === 'meat' ? '#c25a4a' : '#d84a6a';
    ctx.beginPath(); ctx.arc(d.x, d.y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(d.kind === 'meat' ? 'M' : 'B', d.x, d.y + 3);
  }
  // Palisades.
  for (const w of s.world.walls) {
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(w.x - 16, w.y - 10, 32, 20);
    ctx.fillStyle = '#5d4326';
    for (let i = -12; i <= 12; i += 8) ctx.fillRect(w.x + i, w.y - 12, 4, 24);
    if (w.hp < 30) { ctx.strokeStyle = '#ff5a4a'; ctx.strokeRect(w.x - 17, w.y - 13, 34, 26); }
  }
  // Campfires.
  for (const f of s.world.campfires) {
    ctx.fillStyle = '#6b6f75';
    ctx.beginPath(); ctx.arc(f.x - 8, f.y + 6, 7, 0, Math.PI * 2); ctx.arc(f.x + 8, f.y + 6, 7, 0, Math.PI * 2); ctx.arc(f.x, f.y + 9, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(f.x - 12, f.y + 8); ctx.lineTo(f.x + 12, f.y + 2); ctx.moveTo(f.x + 12, f.y + 8); ctx.lineTo(f.x - 12, f.y + 2); ctx.stroke();
    if (f.lit) {
      const fl = 1 + Math.sin(time * 40 + f.x) * 0.18;
      ctx.fillStyle = '#ff9a2a';
      ctx.beginPath(); ctx.moveTo(f.x, f.y - 26 * fl); ctx.quadraticCurveTo(f.x + 12, f.y - 4, f.x, f.y + 6); ctx.quadraticCurveTo(f.x - 12, f.y - 4, f.x, f.y - 26 * fl); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.moveTo(f.x, f.y - 14 * fl); ctx.quadraticCurveTo(f.x + 6, f.y, f.x, f.y + 5); ctx.quadraticCurveTo(f.x - 6, f.y, f.x, f.y - 14 * fl); ctx.fill();
    }
  }
  // Resource nodes.
  for (const n of s.world.nodes) {
    if (!n.alive) continue;
    if (n.x < cam.x - 60 || n.x > cam.x + VIEW_W + 60 || n.y < cam.y - 60 || n.y > cam.y + VIEW_H + 60) continue;
    if (n.kind === 'tree') {
      ctx.fillStyle = COLORS.trunk; ctx.fillRect(n.x - 5, n.y - 4, 10, 22);
      ctx.fillStyle = COLORS.pine;
      ctx.beginPath(); ctx.moveTo(n.x, n.y - 52); ctx.lineTo(n.x - 22, n.y - 6); ctx.lineTo(n.x + 22, n.y - 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = COLORS.pineDark;
      ctx.beginPath(); ctx.moveTo(n.x, n.y - 66); ctx.lineTo(n.x - 15, n.y - 30); ctx.lineTo(n.x + 15, n.y - 30); ctx.closePath(); ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = COLORS.rockDark; ctx.beginPath(); ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.rock; ctx.beginPath(); ctx.arc(n.x - 3, n.y - 4, n.radius - 6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = COLORS.berryBush;
      ctx.beginPath(); ctx.arc(n.x - 8, n.y, 11, 0, Math.PI * 2); ctx.arc(n.x + 8, n.y, 11, 0, Math.PI * 2); ctx.arc(n.x, n.y - 8, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.berry;
      for (const [bx, by] of [[-8, -2], [8, -4], [0, 2], [-2, -8]]) { ctx.beginPath(); ctx.arc(n.x + bx, n.y + by, 3.5, 0, Math.PI * 2); ctx.fill(); }
    }
    if (n.hp < n.maxHp) bar(ctx, n.x - 16, n.y - (n.kind === 'tree' ? 72 : 34), 32, 5, n.hp / n.maxHp, '#ffb02e');
  }
  // Wolves.
  for (const w of s.world.wolves) {
    const flash = w.flash > 0;
    ctx.fillStyle = flash ? '#ffffff' : (w.kind === 'alpha' ? '#3a3f4a' : '#6a6f78');
    ctx.beginPath(); ctx.ellipse(w.x, w.y, w.radius + 6, w.radius - 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w.x + w.radius + 4, w.y - 4, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#3a3f4a';
    ctx.beginPath(); ctx.moveTo(w.x + w.radius + 2, w.y - 12); ctx.lineTo(w.x + w.radius + 6, w.y - 20); ctx.lineTo(w.x + w.radius + 10, w.y - 11); ctx.fill();
    ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(w.x + w.radius + 7, w.y - 6, 2, 0, Math.PI * 2); ctx.fill();
    if (w.kind === 'alpha') { ctx.fillStyle = '#c9a86a'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ALPHA', w.x, w.y - 24); }
    bar(ctx, w.x - 16, w.y - 30, 32, 4, w.hp / w.maxHp, '#ff5a4a');
  }
  // Player.
  const p = s.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#2f6db3'; ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c98a'; ctx.beginPath(); ctx.arc(0, -2, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(0, -6, 10, Math.PI, 0); ctx.fill();
  // Spear in hand when owned.
  if (s.inv.spear > 0) {
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(26, -14); ctx.stroke();
    ctx.fillStyle = '#cfd6dd'; ctx.beginPath(); ctx.moveTo(26, -14); ctx.lineTo(30, -20); ctx.lineTo(22, -18); ctx.closePath(); ctx.fill();
  }
  if (s.inv.torch > 0) {
    ctx.fillStyle = '#ff9a2a'; ctx.beginPath(); ctx.arc(-14, -8, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Gather progress ring.
  if (s.gather && s.gather.target) {
    const t = s.gather.target;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(t.x, t.y - 30, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s.gather.progress); ctx.stroke();
  }
  // Particles / floats.
  for (const pt of s.world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color; ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  for (const f of s.world.floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Night darkness + firelight, composited on a separate canvas so the
  // light holes cut only the darkness, never the world underneath.
  const darkness = 1 - light;
  if (darkness > 0.03) {
    const dark = document.createElement('canvas');
    dark.width = VIEW_W; dark.height = VIEW_H;
    const dctx = dark.getContext('2d');
    dctx.fillStyle = `rgba(8, 12, 34, ${darkness * 0.62})`;
    dctx.fillRect(0, 0, VIEW_W, VIEW_H);
    dctx.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (const f of s.world.campfires) if (f.lit) lights.push([f.x - cam.x, f.y - cam.y, 190]);
    lights.push([p.x - cam.x, p.y - cam.y, s.inv.torch > 0 ? 150 : 95]);
    for (const [lx, ly, r] of lights) {
      const g = dctx.createRadialGradient(lx, ly, 10, lx, ly, r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g; dctx.beginPath(); dctx.arc(lx, ly, r, 0, Math.PI * 2); dctx.fill();
    }
    ctx.drawImage(dark, 0, 0);
  }
  // Rain.
  if (s.world.rain > 0.5) {
    ctx.strokeStyle = 'rgba(180,200,230,0.35)'; ctx.lineWidth = 1;
    for (let i = 0; i < 70; i++) {
      const rx = (i * 173 + time * 900) % (VIEW_W + 40) - 20;
      const ry = (i * 97 + time * 1400) % (VIEW_H + 40) - 20;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12); ctx.stroke();
    }
  }
  if (s.world.fog > 0.05) {
    ctx.fillStyle = `rgba(200,205,215,${s.world.fog * 0.12})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function drawHUD(ctx, s, time) {
  const p = s.player;
  ctx.save();
  ctx.font = '13px sans-serif'; ctx.textAlign = 'left';
  // Top-left vitals panel.
  ctx.fillStyle = COLORS.hudBg; ctx.strokeStyle = COLORS.hudBorder; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(12, 12, 250, 108, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`Day ${s.day} / ${DAYS_TO_WIN}`, 24, 34);
  const clock = time < 0.58 ? '☀ Day' : time < 0.72 ? '🌇 Dusk' : '🌙 Night';
  ctx.fillText(`${clock}  ${Math.floor(time * 24)}:00`, 140, 34);
  ctx.fillText('HP', 24, 58); bar(ctx, 62, 48, 120, 10, p.hp / p.maxHp, p.hp < 30 ? '#ff5a4a' : '#5ec95e');
  ctx.fillText('Food', 24, 78); bar(ctx, 62, 68, 120, 10, p.hunger / p.maxHunger, p.hunger < 30 ? '#ffb02e' : '#e8b64a');
  ctx.fillText('Stam', 24, 98); bar(ctx, 62, 88, 120, 10, p.stamina / p.maxStamina, '#6ab8e8');
  ctx.fillText(`${Math.ceil(p.hp)}`, 190, 58);
  ctx.fillText(`${Math.ceil(p.hunger)}`, 190, 78);
  ctx.fillText(`${Math.ceil(p.stamina)}`, 190, 98);
  // Inventory panel, top-right.
  ctx.fillStyle = COLORS.hudBg;
  ctx.beginPath(); ctx.roundRect(VIEW_W - 262, 12, 250, 108, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.text;
  const inv = s.inv;
  ctx.fillText(`🪵 Wood ${inv.wood}    🪨 Stone ${inv.stone}`, VIEW_W - 250, 34);
  ctx.fillText(`🫐 Berries ${inv.berry}  🍖 Meat ${inv.meat}`, VIEW_W - 250, 56);
  ctx.fillText(`🍲 Cooked ${inv.cooked}  🔥 Fires ${s.world.campfires.length}  🗡 Spear ${inv.spear > 0 ? 'yes' : 'no'}`, VIEW_W - 250, 78);
  ctx.fillText(`Wolves down ${s.kills}   Best day ${s.bestDay}`, VIEW_W - 250, 100);
  // Craft bar, bottom.
  ctx.fillStyle = COLORS.hudBg;
  ctx.beginPath(); ctx.roundRect(12, VIEW_H - 58, 560, 46, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.text;
  let x = 24;
  for (const [id, r] of Object.entries(RECIPES)) {
    const afford = inv.wood >= r.wood && inv.stone >= r.stone;
    ctx.fillStyle = afford ? COLORS.text : '#8a8a7a';
    ctx.fillText(`[${r.key}] ${r.name} ${r.wood}🪵${r.stone ? ` ${r.stone}🪨` : ''}`, x, VIEW_H - 30);
    x += 140;
  }
  ctx.fillStyle = COLORS.text;
  ctx.fillText('WASD move · Shift sprint · Click / E gather & fight · Q eat · M mute · P pause', 590, VIEW_H - 30);
  // Context hint.
  if (s.hint) {
    ctx.fillStyle = 'rgba(12,20,12,0.8)';
    const w = ctx.measureText(s.hint).width + 24;
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - w / 2, VIEW_H - 108, w, 30, 8); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.fillText(s.hint, VIEW_W / 2, VIEW_H - 88);
    ctx.textAlign = 'left';
  }
  // Day banner.
  if (s.banner) {
    ctx.globalAlpha = Math.min(1, s.bannerT);
    ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(s.banner, VIEW_W / 2, 180);
    ctx.font = '15px sans-serif'; ctx.fillStyle = COLORS.text;
    ctx.fillText(s.bannerSub || '', VIEW_W / 2, 208);
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawScreen(ctx, s, kind) {
  ctx.fillStyle = '#101a10';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save(); ctx.textAlign = 'center';
  if (kind === 'title') {
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('EMBERWILD', VIEW_W / 2, 210);
    ctx.fillStyle = '#c9a86a'; ctx.font = '18px Georgia, serif';
    ctx.fillText('Survive five days in the Ashen Vale', VIEW_W / 2, 250);
    ctx.fillStyle = COLORS.text; ctx.font = '16px sans-serif';
    ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', VIEW_W / 2, 320);
    ctx.fillText('Wolves hunt at night — fire and palisades keep them back.', VIEW_W / 2, 348);
    ctx.fillText('Cook food at the fire. Eat when hungry. Survive.', VIEW_W / 2, 376);
    ctx.fillStyle = '#8fd08a'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Click or press Enter to begin', VIEW_W / 2, 450);
    ctx.fillStyle = '#9a9a8a'; ctx.font = '14px sans-serif';
    ctx.fillText(`Best: ${s.bestDay} day${s.bestDay === 1 ? '' : 's'} survived`, VIEW_W / 2, 490);
    ctx.fillText('WASD move · Shift sprint · Click / E gather & fight · 1-4 craft · Q eat', VIEW_W / 2, 520);
  } else if (kind === 'over') {
    ctx.fillStyle = '#ff7a6a'; ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('The Vale claims you', VIEW_W / 2, 240);
    ctx.fillStyle = COLORS.text; ctx.font = '18px sans-serif';
    ctx.fillText(`You survived ${s.day} day${s.day === 1 ? '' : 's'} — ${s.kills} wolves down, ${s.gathered} gathered.`, VIEW_W / 2, 300);
    ctx.fillText(`Best: ${s.bestDay} day${s.bestDay === 1 ? '' : 's'}`, VIEW_W / 2, 332);
    ctx.fillStyle = '#8fd08a'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Click or press R to try again', VIEW_W / 2, 400);
  } else if (kind === 'win') {
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText('You survived the Vale!', VIEW_W / 2, 240);
    ctx.fillStyle = COLORS.text; ctx.font = '18px sans-serif';
    ctx.fillText(`Five days, ${s.kills} wolves down, ${s.gathered} gathered, ${s.world.campfires.length} campfires built.`, VIEW_W / 2, 300);
    ctx.fillStyle = '#8fd08a'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Click or press R to play again', VIEW_W / 2, 400);
  } else if (kind === 'paused') {
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Paused', VIEW_W / 2, 300);
    ctx.fillStyle = COLORS.text; ctx.font = '16px sans-serif';
    ctx.fillText('Press P to resume', VIEW_W / 2, 340);
  }
  ctx.restore();
}
