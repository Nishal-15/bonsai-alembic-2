'use strict';

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;

const canvas = document.getElementById('game-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;

if (!canvas || !ctx) {
  throw new Error('Failed to initialize the 2D canvas context.');
}

canvas.width = LOGICAL_WIDTH;
canvas.height = LOGICAL_HEIGHT;

const fireflies = Array.from({ length: 18 }, (_, index) => ({
  x: (index * 97 + 120) % LOGICAL_WIDTH,
  y: 180 + ((index * 73) % 380),
  radius: 1.5 + (index % 3) * 0.7,
  phase: index * 0.85,
  speed: 0.4 + (index % 5) * 0.12,
  driftX: 12 + (index % 4) * 6,
  driftY: 8 + (index % 3) * 5,
}));

const drawSkyAndMoon = (context, elapsedSeconds) => {
  const skyGradient = context.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  skyGradient.addColorStop(0, '#070d10');
  skyGradient.addColorStop(0.55, '#0d1917');
  skyGradient.addColorStop(1, '#12211b');
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const moonX = 980;
  const moonY = 145;
  const pulse = 1 + Math.sin(elapsedSeconds * 0.6) * 0.03;

  const moonGlow = context.createRadialGradient(
    moonX,
    moonY,
    18,
    moonX,
    moonY,
    150 * pulse
  );
  moonGlow.addColorStop(0, 'rgba(216, 232, 212, 0.28)');
  moonGlow.addColorStop(0.45, 'rgba(130, 175, 148, 0.08)');
  moonGlow.addColorStop(1, 'rgba(13, 25, 23, 0)');
  context.fillStyle = moonGlow;
  context.beginPath();
  context.arc(moonX, moonY, 150 * pulse, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = '#dce8d5';
  context.beginPath();
  context.arc(moonX, moonY, 36, 0, Math.PI * 2);
  context.fill();
};

const drawGardenLayers = (context) => {
  // Distant misty ridge
  context.fillStyle = '#0c1614';
  context.beginPath();
  context.moveTo(0, 490);
  context.quadraticCurveTo(280, 425, 560, 470);
  context.quadraticCurveTo(900, 520, LOGICAL_WIDTH, 435);
  context.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  context.lineTo(0, LOGICAL_HEIGHT);
  context.closePath();
  context.fill();

  // Midground garden wall & foliage silhouette
  context.fillStyle = '#091210';
  context.beginPath();
  context.moveTo(0, 555);
  context.quadraticCurveTo(360, 520, 740, 550);
  context.quadraticCurveTo(1040, 575, LOGICAL_WIDTH, 535);
  context.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  context.lineTo(0, LOGICAL_HEIGHT);
  context.closePath();
  context.fill();

  // Foreground garden table / stone terrace
  const groundGradient = context.createLinearGradient(0, 570, 0, LOGICAL_HEIGHT);
  groundGradient.addColorStop(0, '#131d19');
  groundGradient.addColorStop(1, '#080c0b');
  context.fillStyle = groundGradient;
  context.fillRect(0, 575, LOGICAL_WIDTH, LOGICAL_HEIGHT - 575);

  context.strokeStyle = 'rgba(154, 194, 162, 0.14)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 575);
  context.lineTo(LOGICAL_WIDTH, 575);
  context.stroke();
};

const drawBonsaiPlaceholder = (context) => {
  const centerX = LOGICAL_WIDTH / 2;
  const baseY = 575;

  // Wooden display stand
  context.fillStyle = '#1b1613';
  context.fillRect(centerX - 165, baseY - 14, 330, 14);
  context.fillRect(centerX - 140, baseY, 24, 18);
  context.fillRect(centerX + 116, baseY, 24, 18);

  // Ceramic bonsai pot
  context.fillStyle = '#242c2a';
  context.beginPath();
  context.moveTo(centerX - 125, baseY - 62);
  context.lineTo(centerX + 125, baseY - 62);
  context.lineTo(centerX + 106, baseY - 14);
  context.lineTo(centerX - 106, baseY - 14);
  context.closePath();
  context.fill();

  context.fillStyle = '#323d3a';
  context.fillRect(centerX - 132, baseY - 70, 264, 10);

  // Trunk & branches
  context.strokeStyle = '#3c3128';
  context.lineCap = 'round';
  context.lineJoin = 'round';

  context.lineWidth = 22;
  context.beginPath();
  context.moveTo(centerX - 12, baseY - 68);
  context.bezierCurveTo(
    centerX - 24,
    baseY - 145,
    centerX + 38,
    baseY - 190,
    centerX + 10,
    baseY - 265
  );
  context.stroke();

  context.lineWidth = 12;
  context.beginPath();
  context.moveTo(centerX - 4, baseY - 165);
  context.quadraticCurveTo(centerX - 78, baseY - 188, centerX - 115, baseY - 220);
  context.stroke();

  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(centerX + 16, baseY - 205);
  context.quadraticCurveTo(centerX + 86, baseY - 222, centerX + 124, baseY - 252);
  context.stroke();

  // Foliage pads
  const foliagePads = [
    { x: centerX - 122, y: baseY - 232, rx: 68, ry: 28, color: '#1b3528' },
    { x: centerX + 125, y: baseY - 262, rx: 72, ry: 30, color: '#1d3a2c' },
    { x: centerX + 8, y: baseY - 295, rx: 94, ry: 38, color: '#214232' },
    { x: centerX - 42, y: baseY - 275, rx: 52, ry: 24, color: '#284d3a' },
  ];

  for (const pad of foliagePads) {
    context.fillStyle = pad.color;
    context.beginPath();
    context.ellipse(pad.x, pad.y, pad.rx, pad.ry, 0, 0, Math.PI * 2);
    context.fill();
  }
};

const drawFireflies = (context, elapsedSeconds) => {
  for (const fly of fireflies) {
    const x = fly.x + Math.sin(elapsedSeconds * fly.speed + fly.phase) * fly.driftX;
    const y = fly.y + Math.cos(elapsedSeconds * fly.speed * 0.8 + fly.phase) * fly.driftY;
    const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(elapsedSeconds * 1.4 + fly.phase));

    context.fillStyle = `rgba(196, 232, 164, ${alpha.toFixed(3)})`;
    context.beginPath();
    context.arc(x, y, fly.radius, 0, Math.PI * 2);
    context.fill();
  }
};

const drawTitleOverlay = (context) => {
  context.save();
  context.textAlign = 'center';
  context.fillStyle = 'rgba(220, 232, 213, 0.82)';
  context.font = '600 28px system-ui, -apple-system, sans-serif';
  context.fillText('BONSAI ALEMBIC', LOGICAL_WIDTH / 2, 74);

  context.fillStyle = 'rgba(164, 194, 172, 0.55)';
  context.font = '400 14px system-ui, -apple-system, sans-serif';
  context.fillText('1280 × 720  •  Garden Backdrop Placeholder', LOGICAL_WIDTH / 2, 100);
  context.restore();
};

const render = (elapsedSeconds) => {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  drawSkyAndMoon(ctx, elapsedSeconds);
  drawGardenLayers(ctx);
  drawBonsaiPlaceholder(ctx);
  drawFireflies(ctx, elapsedSeconds);
  drawTitleOverlay(ctx);
};

let lastTimestamp = 0;

const animationLoop = (timestamp) => {
  if (lastTimestamp === 0) {
    lastTimestamp = timestamp;
  }

  const deltaTime = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;
  void deltaTime;

  render(timestamp / 1000);
  window.requestAnimationFrame(animationLoop);
};

window.requestAnimationFrame(animationLoop);
