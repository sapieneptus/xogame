// Starter game: "Pop!"
// Any tap, click, drag or key makes a big bright shape pop up with a happy note.
// Every 10 pops fills the row of stars at the top and starts a celebration.
// No reading, no failing, no timers.
"use strict";

const POPS_PER_CELEBRATION = 10;
const MAX_SHAPES = 18;                 // older shapes fade away so the screen never fills up
const MIN_SECONDS_BETWEEN_POPS = 0.09; // keeps key-mashing pleasant, not noisy

const state = {
  pops: 0,              // pops towards the next celebration
  celebrations: 0,
  shapes: [],
  progressColors: [],
  sinceLastPop: 1,
  dragDistance: 0,
};
const mascot = new Kit.Mascot({ x: 170, y: 560 });

function popAt(x, y, sizeFactor = 1) {
  if (state.sinceLastPop < MIN_SECONDS_BETWEEN_POPS) return;
  state.sinceLastPop = 0;

  const colorName = Kit.pick(Object.keys(Kit.COLORS));
  const shape = {
    kind: Kit.pick(Kit.SHAPES), color: Kit.COLORS[colorName], colorName,
    x, y, r: Kit.range(70, 110) * sizeFactor, scale: 0, rot: Kit.range(-0.3, 0.3), alpha: 1,
  };
  state.shapes.push(shape);
  Kit.tween(shape, { scale: 1 }, 0.35, "back");

  const live = state.shapes.filter((s) => !s.leaving);
  if (live.length > MAX_SHAPES) fadeOut(live[0]);

  Kit.play("pop", Kit.pick(Kit.HAPPY_PITCHES));
  Kit.say(colorName);            // "Red!" if a grown-up recorded it; silent otherwise
  mascot.lookAt(x, y);
  mascot.hop();

  state.pops += 1;
  state.progressColors.push(shape.color);
  if (state.pops >= POPS_PER_CELEBRATION) celebrate();
}

function fadeOut(shape) {
  shape.leaving = true;
  Kit.tween(shape, { alpha: 0, scale: 0.6 }, 0.6).then(() => {
    state.shapes = state.shapes.filter((s) => s !== shape);
  });
}

async function celebrate() {
  state.celebrations += 1;
  state.pops = 0;
  state.progressColors = [];
  Kit.celebrate(Kit.width / 2, Kit.height / 2);
  Kit.celebrate(mascot.x, mascot.y - 80);
  Kit.play("fanfare");
  if (!(await Kit.say("well_done", true))) Kit.play("sparkle");
  mascot.cheer();
  for (const s of state.shapes) {
    const r = s.rot;
    Kit.tween(s, { rot: r + 0.25 }, 0.08).then(() => Kit.tween(s, { rot: r - 0.25 }, 0.12)).then(() => Kit.tween(s, { rot: r }, 0.08));
  }
}

function randomSpot() {
  return [Kit.range(0.2, 0.85) * Kit.width, Kit.range(0.28, 0.75) * Kit.height];
}

function drawBackground(c) {
  const w = Kit.width, h = Kit.height;
  c.fillStyle = "#bde4ff"; c.fillRect(0, 0, w, h);
  c.fillStyle = "#d4efff"; c.fillRect(0, h * 0.45, w, h * 0.55);
  c.beginPath(); c.moveTo(0, h);
  for (let i = 0; i <= 32; i++) c.lineTo((w * i) / 32, h * 0.82 + Math.sin(i * 0.45) * 22);
  c.lineTo(w, h); c.closePath(); c.fillStyle = "#9be08f"; c.fill();
}

function drawProgress(c) {
  const gap = 76, left = Kit.width / 2 - (gap * (POPS_PER_CELEBRATION - 1)) / 2;
  for (let i = 0; i < POPS_PER_CELEBRATION; i++) {
    c.save(); c.translate(left + i * gap, 56);
    Kit.shapePath(c, "star", 30);
    c.fillStyle = i < state.progressColors.length ? state.progressColors[i] : "rgba(255,255,255,0.55)";
    c.fill(); c.restore();
  }
}

Kit.start({
  ready() { Kit.music(); },
  update(dt) { state.sinceLastPop += dt; mascot.update(dt); },
  draw(c) {
    drawBackground(c);
    drawProgress(c);
    for (const s of state.shapes) Kit.drawShape(c, s);
    mascot.draw(c);
  },
  tap(x, y) { popAt(x, y); },
  drag(x, y, dx, dy) {
    // Dragging leaves a trail of little shapes (forgiving for trackpads and small fingers).
    state.dragDistance += Math.hypot(dx, dy);
    if (state.dragDistance > 90) { state.dragDistance = 0; popAt(x, y, 0.5); }
  },
  key() { popAt(...randomSpot()); },
});

// For the automatic checks (tests read this; the game never needs it).
window.game = {
  state, mascot,
  shapeCount: () => state.shapes.filter((s) => !s.leaving && s.alpha > 0.5).length,
};
