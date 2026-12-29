'use strict';

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;
const STORAGE_KEY = 'bonsai_alembic_state_v1';

const LEVELS = [
  {
    id: 1,
    name: 'Moss Courtyard',
    desc: 'A quiet stone courtyard carpeted with velvet moss and morning dew.',
    skyTop: '#070d10',
    skyBottom: '#12211b',
  },
  {
    id: 2,
    name: 'Lantern Terrace',
    desc: 'Warm stone lanterns illuminate ancient pine branches above a slate terrace.',
    skyTop: '#0b0c12',
    skyBottom: '#1b1d18',
  },
  {
    id: 3,
    name: 'Misty Koi Pond',
    desc: 'Soft mist drifts across still water reflecting jade leaves and moonlight.',
    skyTop: '#071015',
    skyBottom: '#102426',
  },
  {
    id: 4,
    name: 'Pine Ridge',
    desc: 'Crisp mountain air shapes wind-swept juniper along a rocky overlook.',
    skyTop: '#080e16',
    skyBottom: '#142026',
  },
  {
    id: 5,
    name: 'Moonlit Conservatory',
    desc: 'Glass panes filter silver moonlight onto rare night-blooming blossoms.',
    skyTop: '#0a0b16',
    skyBottom: '#181c28',
  },
  {
    id: 6,
    name: 'Elder Alembic',
    desc: 'The master sanctuary where centuries-old roots meet pure botanical essence.',
    skyTop: '#0a0a10',
    skyBottom: '#1c1822',
  },
];

const DEFAULT_SETTINGS = {
  sfx: true,
  volume: 70,
  particles: true,
  glow: true,
};

const state = {
  selectedLevelId: 1,
  activeScreen: 'menu-screen',
  settings: { ...DEFAULT_SETTINGS },
};

const loadState = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed.selectedLevelId === 'number') {
      const exists = LEVELS.some((lvl) => lvl.id === parsed.selectedLevelId);
      if (exists) state.selectedLevelId = parsed.selectedLevelId;
    }
    if (parsed.settings && typeof parsed.settings === 'object') {
      state.settings = {
        sfx: Boolean(parsed.settings.sfx ?? DEFAULT_SETTINGS.sfx),
        volume: Math.min(100, Math.max(0, Number(parsed.settings.volume ?? DEFAULT_SETTINGS.volume))),
        particles: Boolean(parsed.settings.particles ?? DEFAULT_SETTINGS.particles),
        glow: Boolean(parsed.settings.glow ?? DEFAULT_SETTINGS.glow),
      };
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
};

const saveState = () => {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        selectedLevelId: state.selectedLevelId,
        settings: state.settings,
      })
    );
  } catch {
    // Ignore storage errors in restricted contexts
  }
};

loadState();

// Canvas setup
const canvas = document.getElementById('game-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;

if (!canvas || !ctx) {
  throw new Error('Failed to initialize the 2D canvas context.');
}

canvas.width = LOGICAL_WIDTH;
canvas.height = LOGICAL_HEIGHT;

// Lightweight Web Audio chime for tactile menu feedback
let audioCtx = null;

const playChime = (freq = 528, duration = 0.14) => {
  if (!state.settings.sfx || state.settings.volume <= 0) return;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const peakGain = (state.settings.volume / 100) * 0.08;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
};

// DOM references
const screens = document.querySelectorAll('.screen');
const selectedLevelBadge = document.getElementById('selected-level-badge');
const levelGrid = document.getElementById('level-grid');
const activeLevelName = document.getElementById('active-level-name');
const activeLevelDesc = document.getElementById('active-level-desc');

const toggleSfx = document.getElementById('toggle-sfx');
const rangeVolume = document.getElementById('range-volume');
const volumeValue = document.getElementById('volume-value');
const toggleParticles = document.getElementById('toggle-particles');
const toggleGlow = document.getElementById('toggle-glow');

const getSelectedLevel = () =>
  LEVELS.find((lvl) => lvl.id === state.selectedLevelId) || LEVELS[0];

const updateLevelDisplays = () => {
  const level = getSelectedLevel();
  if (selectedLevelBadge) {
    selectedLevelBadge.textContent = `Selected: ${level.id}. ${level.name}`;
  }
  if (activeLevelName) {
    activeLevelName.textContent = `${level.id}. ${level.name}`;
  }
  if (activeLevelDesc) {
    activeLevelDesc.textContent = level.desc;
  }
};

const showScreen = (screenId) => {
  state.activeScreen = screenId;
  for (const screen of screens) {
    const isTarget = screen.id === screenId;
    screen.hidden = !isTarget;
    screen.classList.toggle('active', isTarget);
  }
  if (screenId === 'play-screen') {
    updateLevelDisplays();
  }
};

const renderLevelGrid = () => {
  if (!levelGrid) return;
  levelGrid.innerHTML = '';

  for (const level of LEVELS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'level-card';
    card.setAttribute('role', 'listitem');
    if (level.id === state.selectedLevelId) {
      card.classList.add('selected');
    }

    card.innerHTML = `
      <span class="level-num">Level ${level.id}</span>
      <span class="level-name">${level.name}</span>
      <span class="level-desc">${level.desc}</span>
    `;

    card.addEventListener('click', () => {
      playChime(587.33, 0.12);
      state.selectedLevelId = level.id;
      saveState();
      updateLevelDisplays();
      renderLevelGrid();
    });

    card.addEventListener('dblclick', () => {
      playChime(659.25, 0.16);
      state.selectedLevelId = level.id;
      saveState();
      showScreen('play-screen');
    });

    levelGrid.appendChild(card);
  }
};

const syncSettingsUI = () => {
  if (toggleSfx) toggleSfx.checked = state.settings.sfx;
  if (rangeVolume) rangeVolume.value = String(state.settings.volume);
  if (volumeValue) volumeValue.textContent = `${state.settings.volume}%`;
  if (toggleParticles) toggleParticles.checked = state.settings.particles;
  if (toggleGlow) toggleGlow.checked = state.settings.glow;
};

// Wire menu buttons
document.getElementById('btn-play')?.addEventListener('click', () => {
  playChime(659.25, 0.16);
  showScreen('play-screen');
});

document.getElementById('btn-levels')?.addEventListener('click', () => {
  playChime(523.25, 0.12);
  renderLevelGrid();
  showScreen('levels-screen');
});

document.getElementById('btn-instructions')?.addEventListener('click', () => {
  playChime(523.25, 0.12);
  showScreen('instructions-screen');
});

document.getElementById('btn-settings')?.addEventListener('click', () => {
  playChime(523.25, 0.12);
  syncSettingsUI();
  showScreen('settings-screen');
});

document.getElementById('btn-play-selected')?.addEventListener('click', () => {
  playChime(659.25, 0.16);
  showScreen('play-screen');
});

document.getElementById('btn-hud-levels')?.addEventListener('click', () => {
  playChime(493.88, 0.12);
  renderLevelGrid();
  showScreen('levels-screen');
});

document.getElementById('btn-hud-menu')?.addEventListener('click', () => {
  playChime(440, 0.12);
  showScreen('menu-screen');
});

for (const backBtn of document.querySelectorAll('.back-btn')) {
  backBtn.addEventListener('click', () => {
    playChime(440, 0.12);
    const target = backBtn.getAttribute('data-target') || 'menu-screen';
    showScreen(target);
  });
}

// Wire settings controls
toggleSfx?.addEventListener('change', (e) => {
  state.settings.sfx = e.target.checked;
  saveState();
  if (state.settings.sfx) playChime(587.33, 0.12);
});

rangeVolume?.addEventListener('input', (e) => {
  state.settings.volume = Number(e.target.value);
  if (volumeValue) volumeValue.textContent = `${state.settings.volume}%`;
  saveState();
});

rangeVolume?.addEventListener('change', () => {
  playChime(587.33, 0.1);
});

toggleParticles?.addEventListener('change', (e) => {
  state.settings.particles = e.target.checked;
  saveState();
  playChime(523.25, 0.1);
});

toggleGlow?.addEventListener('change', (e) => {
  state.settings.glow = e.target.checked;
  saveState();
  playChime(523.25, 0.1);
});

document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
  state.settings = { ...DEFAULT_SETTINGS };
  saveState();
  syncSettingsUI();
  playChime(440, 0.14);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.activeScreen !== 'menu-screen') {
    playChime(440, 0.1);
    showScreen('menu-screen');
  }
});

// Initialize UI state
updateLevelDisplays();
renderLevelGrid();
syncSettingsUI();

// Canvas Garden Scene
const fireflies = Array.from({ length: 22 }, (_, index) => ({
  x: (index * 97 + 110) % LOGICAL_WIDTH,
  y: 160 + ((index * 73) % 390),
  radius: 1.5 + (index % 3) * 0.75,
  phase: index * 0.85,
  speed: 0.42 + (index % 5) * 0.12,
  driftX: 14 + (index % 4) * 6,
  driftY: 9 + (index % 3) * 5,
}));

const petals = Array.from({ length: 14 }, (_, index) => ({
  x: (index * 113 + 60) % LOGICAL_WIDTH,
  y: (index * 67) % LOGICAL_HEIGHT,
  size: 3.2 + (index % 3) * 1.1,
  fallSpeed: 16 + (index % 4) * 5,
  swayPhase: index * 1.1,
}));

const drawSkyAndMoon = (context, elapsedSeconds, level) => {
  const skyGradient = context.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  skyGradient.addColorStop(0, level.skyTop);
  skyGradient.addColorStop(0.58, '#0d1917');
  skyGradient.addColorStop(1, level.skyBottom);
  context.fillStyle = skyGradient;
  context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const moonX = 1010;
  const moonY = 140;

  if (state.settings.glow) {
    const pulse = 1 + Math.sin(elapsedSeconds * 0.6) * 0.03;
    const moonGlow = context.createRadialGradient(
      moonX,
      moonY,
      18,
      moonX,
      moonY,
      165 * pulse
    );
    moonGlow.addColorStop(0, 'rgba(220, 236, 214, 0.3)');
    moonGlow.addColorStop(0.45, 'rgba(130, 175, 148, 0.09)');
    moonGlow.addColorStop(1, 'rgba(13, 25, 23, 0)');
    context.fillStyle = moonGlow;
    context.beginPath();
    context.arc(moonX, moonY, 165 * pulse, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = '#e0ebd9';
  context.beginPath();
  context.arc(moonX, moonY, 36, 0, Math.PI * 2);
  context.fill();
};

const drawGardenLayers = (context) => {
  // Distant misty ridge
  context.fillStyle = '#0c1614';
  context.beginPath();
  context.moveTo(0, 485);
  context.quadraticCurveTo(280, 420, 560, 468);
  context.quadraticCurveTo(900, 515, LOGICAL_WIDTH, 430);
  context.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  context.lineTo(0, LOGICAL_HEIGHT);
  context.closePath();
  context.fill();

  // Midground garden foliage silhouette
  context.fillStyle = '#091210';
  context.beginPath();
  context.moveTo(0, 555);
  context.quadraticCurveTo(360, 520, 740, 550);
  context.quadraticCurveTo(1040, 575, LOGICAL_WIDTH, 535);
  context.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  context.lineTo(0, LOGICAL_HEIGHT);
  context.closePath();
  context.fill();

  // Foreground garden stone terrace
  const groundGradient = context.createLinearGradient(0, 575, 0, LOGICAL_HEIGHT);
  groundGradient.addColorStop(0, '#131d19');
  groundGradient.addColorStop(1, '#080c0b');
  context.fillStyle = groundGradient;
  context.fillRect(0, 575, LOGICAL_WIDTH, LOGICAL_HEIGHT - 575);

  context.strokeStyle = 'rgba(154, 194, 162, 0.16)';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(0, 575);
  context.lineTo(LOGICAL_WIDTH, 575);
  context.stroke();
};

const drawStoneLantern = (context, elapsedSeconds) => {
  const x = 225;
  const baseY = 575;

  // Pedestal & column
  context.fillStyle = '#1b2421';
  context.fillRect(x - 28, baseY - 14, 56, 14);
  context.fillRect(x - 12, baseY - 90, 24, 76);

  // Firebox
  context.fillStyle = '#24302c';
  context.fillRect(x - 22, baseY - 128, 44, 38);

  // Warm lantern light
  const flicker = 0.85 + Math.sin(elapsedSeconds * 5.2) * 0.08 + Math.cos(elapsedSeconds * 8.7) * 0.05;
  if (state.settings.glow) {
    const lanternGlow = context.createRadialGradient(
      x,
      baseY - 109,
      4,
      x,
      baseY - 109,
      115 * flicker
    );
    lanternGlow.addColorStop(0, 'rgba(245, 200, 118, 0.42)');
    lanternGlow.addColorStop(0.45, 'rgba(224, 164, 82, 0.12)');
    lanternGlow.addColorStop(1, 'rgba(13, 25, 23, 0)');
    context.fillStyle = lanternGlow;
    context.beginPath();
    context.arc(x, baseY - 109, 115 * flicker, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = `rgba(245, 208, 130, ${(0.82 * flicker).toFixed(2)})`;
  context.fillRect(x - 9, baseY - 118, 18, 18);

  // Pagoda roof
  context.fillStyle = '#1e2824';
  context.beginPath();
  context.moveTo(x - 36, baseY - 128);
  context.lineTo(x + 36, baseY - 128);
  context.lineTo(x, baseY - 154);
  context.closePath();
  context.fill();
};

const drawBonsaiAndAlembic = (context, elapsedSeconds) => {
  const centerX = 955;
  const baseY = 575;

  // Wooden display stand
  context.fillStyle = '#1d1713';
  context.fillRect(centerX - 185, baseY - 14, 370, 14);
  context.fillRect(centerX - 155, baseY, 24, 18);
  context.fillRect(centerX + 131, baseY, 24, 18);

  // Ceramic bonsai pot
  context.fillStyle = '#242d2a';
  context.beginPath();
  context.moveTo(centerX - 115, baseY - 62);
  context.lineTo(centerX + 105, baseY - 62);
  context.lineTo(centerX + 88, baseY - 14);
  context.lineTo(centerX - 98, baseY - 14);
  context.closePath();
  context.fill();

  context.fillStyle = '#33403c';
  context.fillRect(centerX - 122, baseY - 70, 234, 10);

  // Trunk & branches
  context.strokeStyle = '#3e3228';
  context.lineCap = 'round';
  context.lineJoin = 'round';

  context.lineWidth = 20;
  context.beginPath();
  context.moveTo(centerX - 12, baseY - 68);
  context.bezierCurveTo(
    centerX - 24,
    baseY - 145,
    centerX + 36,
    baseY - 190,
    centerX + 8,
    baseY - 265
  );
  context.stroke();

  context.lineWidth = 11;
  context.beginPath();
  context.moveTo(centerX - 4, baseY - 165);
  context.quadraticCurveTo(centerX - 75, baseY - 188, centerX - 110, baseY - 220);
  context.stroke();

  context.lineWidth = 9;
  context.beginPath();
  context.moveTo(centerX + 14, baseY - 205);
  context.quadraticCurveTo(centerX + 82, baseY - 222, centerX + 118, baseY - 252);
  context.stroke();

  // Foliage pads
  const foliagePads = [
    { x: centerX - 118, y: baseY - 232, rx: 64, ry: 26, color: '#1b3528' },
    { x: centerX + 120, y: baseY - 262, rx: 68, ry: 28, color: '#1d3a2c' },
    { x: centerX + 6, y: baseY - 295, rx: 90, ry: 36, color: '#214232' },
    { x: centerX - 40, y: baseY - 275, rx: 50, ry: 22, color: '#284d3a' },
  ];

  for (const pad of foliagePads) {
    context.fillStyle = pad.color;
    context.beginPath();
    context.ellipse(pad.x, pad.y, pad.rx, pad.ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  // Miniature glass alembic vessel beside the pot
  const flaskX = centerX - 152;
  const flaskY = baseY - 34;

  if (state.settings.glow) {
    const essencePulse = 0.88 + Math.sin(elapsedSeconds * 1.8) * 0.12;
    const flaskGlow = context.createRadialGradient(
      flaskX,
      flaskY,
      4,
      flaskX,
      flaskY,
      44 * essencePulse
    );
    flaskGlow.addColorStop(0, 'rgba(140, 212, 158, 0.42)');
    flaskGlow.addColorStop(1, 'rgba(140, 212, 158, 0)');
    context.fillStyle = flaskGlow;
    context.beginPath();
    context.arc(flaskX, flaskY, 44 * essencePulse, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = 'rgba(140, 212, 158, 0.45)';
  context.beginPath();
  context.arc(flaskX, flaskY + 3, 15, 0, Math.PI);
  context.fill();

  context.strokeStyle = 'rgba(217, 232, 220, 0.65)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(flaskX, flaskY, 18, 0, Math.PI * 2);
  context.stroke();

  context.beginPath();
  context.moveTo(flaskX - 5, flaskY - 17);
  context.lineTo(flaskX - 5, flaskY - 34);
  context.lineTo(flaskX + 16, flaskY - 40);
  context.stroke();
};

const drawParticles = (context, elapsedSeconds, deltaTime) => {
  if (!state.settings.particles) return;

  for (const fly of fireflies) {
    const x = fly.x + Math.sin(elapsedSeconds * fly.speed + fly.phase) * fly.driftX;
    const y = fly.y + Math.cos(elapsedSeconds * fly.speed * 0.8 + fly.phase) * fly.driftY;
    const alpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(elapsedSeconds * 1.4 + fly.phase));

    context.fillStyle = `rgba(198, 236, 166, ${alpha.toFixed(3)})`;
    context.beginPath();
    context.arc(x, y, fly.radius, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = 'rgba(236, 198, 208, 0.48)';
  for (const petal of petals) {
    petal.y += petal.fallSpeed * deltaTime;
    if (petal.y > LOGICAL_HEIGHT + 10) {
      petal.y = -10;
    }
    const swayX = petal.x + Math.sin(elapsedSeconds * 1.1 + petal.swayPhase) * 18;
    context.save();
    context.translate(swayX, petal.y);
    context.rotate(elapsedSeconds * 0.7 + petal.swayPhase);
    context.beginPath();
    context.ellipse(0, 0, petal.size, petal.size * 0.55, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
};

const render = (elapsedSeconds, deltaTime) => {
  const level = getSelectedLevel();
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  drawSkyAndMoon(ctx, elapsedSeconds, level);
  drawGardenLayers(ctx);
  drawStoneLantern(ctx, elapsedSeconds);
  drawBonsaiAndAlembic(ctx, elapsedSeconds);
  drawParticles(ctx, elapsedSeconds, deltaTime);
};

let lastTimestamp = 0;

const animationLoop = (timestamp) => {
  if (lastTimestamp === 0) {
    lastTimestamp = timestamp;
  }

  const deltaTime = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  render(timestamp / 1000, deltaTime);
  window.requestAnimationFrame(animationLoop);
};

window.requestAnimationFrame(animationLoop);
