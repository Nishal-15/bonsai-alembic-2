'use strict';

const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;
const STORAGE_KEY = 'bonsai_alembic_state_v1';

const LEVELS = [
  {
    id: 1,
    name: 'Training Garden',
    desc: 'One vapor lane, one Jade flask, basic switches, and a simple knot—no EMP interruptions.',
    skyTop: '#070e12',
    skyMid: '#0e1d1a',
    skyBottom: '#162921',
    empEnabled: false,
    activeFlasks: ['jade'],
    activeSwitches: ['main', 'jade'],
    activeBranches: ['bough-condenser'],
    requiredAmounts: { jade: 6, amber: 10, blossom: 8 },
  },
  {
    id: 2,
    name: 'Dual Target Garden',
    desc: 'Two vapor lanes, two flasks (Jade & Amber), complex pipes, 3 knot obstacles, and periodic EMP pulses.',
    skyTop: '#0b0c14',
    skyMid: '#15191d',
    skyBottom: '#21221b',
    empEnabled: true,
    empInterval: 14,
    activeFlasks: ['jade', 'amber'],
    activeSwitches: ['main', 'jade', 'amber'],
    activeBranches: ['bough-condenser', 'bough-riser', 'knot-amber'],
    requiredAmounts: { jade: 8, amber: 8, blossom: 8 },
  },
  {
    id: 3,
    name: 'Misty Koi Pond',
    desc: 'Soft mist drifts across still water reflecting jade leaves and moonlight.',
    skyTop: '#071117',
    skyMid: '#0d1f24',
    skyBottom: '#12292b',
  },
  {
    id: 4,
    name: 'Pine Ridge',
    desc: 'Crisp mountain air shapes wind-swept juniper along a rocky overlook.',
    skyTop: '#080f18',
    skyMid: '#101d26',
    skyBottom: '#16252a',
  },
  {
    id: 5,
    name: 'Moonlit Conservatory',
    desc: 'Glass panes filter silver moonlight onto rare night-blooming blossoms.',
    skyTop: '#0a0b18',
    skyMid: '#131729',
    skyBottom: '#1c2030',
  },
  {
    id: 6,
    name: 'Elder Alembic',
    desc: 'The master sanctuary where centuries-old roots meet pure botanical essence.',
    skyTop: '#0a0a12',
    skyMid: '#161422',
    skyBottom: '#221c29',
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
  paused: false,
  gameOver: false,
  levelComplete: false,
  tutorialCompleted: false,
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
    if (typeof parsed.tutorialCompleted === 'boolean') {
      state.tutorialCompleted = parsed.tutorialCompleted;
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
        tutorialCompleted: state.tutorialCompleted,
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
};

const showScreen = (screenId) => {
  state.activeScreen = screenId;
  for (const screen of screens) {
    const isTarget = screen.id === screenId;
    screen.hidden = !isTarget;
    screen.classList.toggle('active', isTarget);
  }
  if (screenId === 'play-screen') {
    if (state.gameOver || state.levelComplete) {
      resetSanctuary();
    }
    updateLevelDisplays();
    if (!state.tutorialCompleted && !tutorialSystem.active) {
      tutorialSystem.start();
    }
  } else if (tutorialSystem.active) {
    tutorialSystem.clearHighlights();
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
      resetSanctuary();
      updateLevelDisplays();
      renderLevelGrid();
    });

    card.addEventListener('dblclick', () => {
      playChime(659.25, 0.16);
      state.selectedLevelId = level.id;
      saveState();
      resetSanctuary();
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
  if (e.key !== 'Escape') return;
  if (state.activeScreen === 'play-screen') {
    pauseGame();
  } else if (state.activeScreen === 'pause-screen') {
    resumeGame();
  } else if (state.activeScreen !== 'menu-screen') {
    playChime(440, 0.1);
    showScreen('menu-screen');
  }
});

// Initialize UI state
updateLevelDisplays();
renderLevelGrid();
syncSettingsUI();

// ============================================================================
// 2D Miniature Bonsai Garden Canvas Scene
// ============================================================================

const stars = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 157 + 43) % LOGICAL_WIDTH,
  y: 22 + ((i * 89) % 240),
  r: 0.8 + (i % 3) * 0.55,
  phase: i * 0.7,
}));

const fireflies = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 97 + 90) % LOGICAL_WIDTH,
  y: 190 + ((i * 73) % 380),
  radius: 1.4 + (i % 3) * 0.75,
  phase: i * 0.85,
  speed: 0.42 + (i % 5) * 0.12,
  driftX: 16 + (i % 4) * 6,
  driftY: 10 + (i % 3) * 5,
}));

const petals = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 107 + 50) % LOGICAL_WIDTH,
  y: (i * 61) % LOGICAL_HEIGHT,
  size: 3.2 + (i % 3) * 1.1,
  fallSpeed: 15 + (i % 4) * 5,
  swayPhase: i * 1.1,
}));

const drawSkyAndMoon = (context, t, level) => {
  const sky = context.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  sky.addColorStop(0, level.skyTop);
  sky.addColorStop(0.5, level.skyMid);
  sky.addColorStop(1, level.skyBottom);
  context.fillStyle = sky;
  context.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle stars
  for (const star of stars) {
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.5 + star.phase));
    context.fillStyle = `rgba(225, 240, 228, ${twinkle.toFixed(2)})`;
    context.beginPath();
    context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    context.fill();
  }

  // Moon & halo
  const moonX = 1045;
  const moonY = 122;

  if (state.settings.glow) {
    const pulse = 1 + Math.sin(t * 0.6) * 0.03;
    const halo = context.createRadialGradient(moonX, moonY, 18, moonX, moonY, 175 * pulse);
    halo.addColorStop(0, 'rgba(228, 240, 218, 0.32)');
    halo.addColorStop(0.45, 'rgba(135, 182, 152, 0.09)');
    halo.addColorStop(1, 'rgba(13, 25, 23, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(moonX, moonY, 175 * pulse, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = '#e5efe0';
  context.beginPath();
  context.arc(moonX, moonY, 34, 0, Math.PI * 2);
  context.fill();
};

const drawDistantGarden = (context, t) => {
  // Distant mountain ridge
  context.fillStyle = '#0c1714';
  context.beginPath();
  context.moveTo(0, 415);
  context.quadraticCurveTo(220, 345, 470, 395);
  context.quadraticCurveTo(790, 445, 1060, 355);
  context.quadraticCurveTo(1180, 325, LOGICAL_WIDTH, 370);
  context.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  context.lineTo(0, LOGICAL_HEIGHT);
  context.closePath();
  context.fill();

  // Swaying bamboo grove silhouettes in background left & right
  const bambooClusters = [58, 84, 112, 1175, 1205, 1235];
  context.strokeStyle = 'rgba(23, 44, 34, 0.72)';
  context.lineWidth = 5;
  for (let i = 0; i < bambooClusters.length; i += 1) {
    const bx = bambooClusters[i];
    const sway = Math.sin(t * 0.9 + i) * 6;
    context.beginPath();
    context.moveTo(bx, 480);
    context.quadraticCurveTo(bx + sway * 0.5, 310, bx + sway, 165 + (i % 2) * 35);
    context.stroke();
  }

  // Midground garden hedge/hills
  context.fillStyle = '#0a1411';
  context.beginPath();
  context.moveTo(0, 480);
  context.quadraticCurveTo(320, 445, 650, 472);
  context.quadraticCurveTo(980, 495, LOGICAL_WIDTH, 455);
  context.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  context.lineTo(0, LOGICAL_HEIGHT);
  context.closePath();
  context.fill();
};

const drawGardenPlatformsAndPond = (context, t) => {
  // Lower mossy garden ground
  const groundGrad = context.createLinearGradient(0, 470, 0, LOGICAL_HEIGHT);
  groundGrad.addColorStop(0, '#14231c');
  groundGrad.addColorStop(0.55, '#0f1b16');
  groundGrad.addColorStop(1, '#080e0c');
  context.fillStyle = groundGrad;
  context.fillRect(0, 470, LOGICAL_WIDTH, LOGICAL_HEIGHT - 470);

  // Raked Zen sand garden patch (bottom-left)
  context.fillStyle = '#1b2421';
  context.beginPath();
  context.ellipse(235, 635, 225, 72, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = 'rgba(170, 198, 176, 0.14)';
  context.lineWidth = 1.5;
  for (let r = 1; r <= 4; r += 1) {
    context.beginPath();
    context.ellipse(235, 635, 45 * r, 14 * r, 0, 0, Math.PI * 2);
    context.stroke();
  }

  // Reflective Koi Pond (right side)
  const pondGrad = context.createLinearGradient(780, 535, 1180, 690);
  pondGrad.addColorStop(0, '#0d2326');
  pondGrad.addColorStop(0.5, '#123236');
  pondGrad.addColorStop(1, '#091a1d');
  context.fillStyle = pondGrad;
  context.beginPath();
  context.ellipse(1015, 615, 235, 78, -0.06, 0, Math.PI * 2);
  context.fill();

  // Pond stone rim
  context.strokeStyle = '#2b3935';
  context.lineWidth = 6;
  context.stroke();

  // Animated water ripples & lily pads
  context.strokeStyle = 'rgba(172, 224, 214, 0.22)';
  context.lineWidth = 1.5;
  const rippleR = 14 + ((t * 18) % 36);
  const rippleAlpha = Math.max(0, 0.35 - rippleR / 110);
  context.strokeStyle = `rgba(172, 224, 214, ${rippleAlpha.toFixed(2)})`;
  context.beginPath();
  context.ellipse(965, 610, rippleR, rippleR * 0.42, 0, 0, Math.PI * 2);
  context.stroke();

  const lilyPads = [
    { x: 1090, y: 605, r: 16 },
    { x: 1125, y: 625, r: 12 },
    { x: 910, y: 642, r: 14 },
  ];
  for (const pad of lilyPads) {
    context.fillStyle = '#234a38';
    context.beginPath();
    context.ellipse(pad.x, pad.y, pad.r, pad.r * 0.65, 0.2, 0.25, Math.PI * 1.9);
    context.lineTo(pad.x, pad.y);
    context.closePath();
    context.fill();
  }

  // Left raised moss & stone terrace platform (for Sakura Bonsai)
  context.fillStyle = '#1b2822';
  context.beginPath();
  context.roundRect(90, 488, 250, 32, 10);
  context.fill();
  context.fillStyle = '#223d2d';
  context.beginPath();
  context.roundRect(84, 480, 262, 14, 8);
  context.fill();

  // Center raised wooden viewing deck / bonsai platform
  context.fillStyle = '#241a14';
  context.fillRect(425, 515, 430, 26);
  context.fillStyle = '#33241b';
  context.fillRect(415, 503, 450, 14);
  // Deck support posts
  context.fillStyle = '#1a120e';
  context.fillRect(445, 541, 20, 22);
  context.fillRect(630, 541, 20, 22);
  context.fillRect(815, 541, 20, 22);

  // Right stone ledge platform (for Cascade Juniper Bonsai)
  context.fillStyle = '#202b28';
  context.beginPath();
  context.roundRect(955, 478, 220, 28, 10);
  context.fill();
  context.fillStyle = '#2b3d35';
  context.beginPath();
  context.roundRect(948, 470, 234, 12, 7);
  context.fill();
};

const drawStonePaths = (context) => {
  const steppingStones = [
    { x: 350, y: 552, rx: 28, ry: 11, rot: -0.1 },
    { x: 412, y: 572, rx: 32, ry: 12, rot: 0.08 },
    { x: 486, y: 586, rx: 34, ry: 13, rot: -0.05 },
    { x: 565, y: 594, rx: 36, ry: 13, rot: 0.04 },
    { x: 645, y: 596, rx: 34, ry: 13, rot: -0.06 },
    { x: 722, y: 590, rx: 32, ry: 12, rot: 0.1 },
    { x: 792, y: 578, rx: 30, ry: 11, rot: -0.08 },
    { x: 605, y: 636, rx: 34, ry: 13, rot: 0.05 },
    { x: 682, y: 654, rx: 36, ry: 14, rot: -0.04 },
    { x: 760, y: 666, rx: 38, ry: 14, rot: 0.06 },
  ];

  for (const stone of steppingStones) {
    // Shadow
    context.fillStyle = 'rgba(5, 10, 8, 0.55)';
    context.beginPath();
    context.ellipse(stone.x + 2, stone.y + 4, stone.rx, stone.ry, stone.rot, 0, Math.PI * 2);
    context.fill();

    // Stone body
    context.fillStyle = '#33403c';
    context.beginPath();
    context.ellipse(stone.x, stone.y, stone.rx, stone.ry, stone.rot, 0, Math.PI * 2);
    context.fill();

    // Top highlight
    context.strokeStyle = 'rgba(182, 208, 190, 0.25)';
    context.lineWidth = 1.5;
    context.stroke();
  }
};

const drawBonsaiTree = (context, opts, t) => {
  const {
    x,
    y,
    scale = 1,
    potColor = '#283330',
    potRimColor = '#384642',
    trunkColor = '#46372b',
    pads = [],
    swayOffset = 0,
  } = opts;

  context.save();
  context.translate(x, y);
  context.scale(scale, scale);

  // Ceramic pot
  context.fillStyle = potColor;
  context.beginPath();
  context.moveTo(-88, -44);
  context.lineTo(88, -44);
  context.lineTo(72, 0);
  context.lineTo(-72, 0);
  context.closePath();
  context.fill();

  context.fillStyle = potRimColor;
  context.fillRect(-94, -52, 188, 9);

  // Moss mound
  context.fillStyle = '#244734';
  context.beginPath();
  context.ellipse(0, -52, 74, 9, 0, Math.PI, Math.PI * 2);
  context.fill();

  // Gnarled trunk & primary branches
  context.strokeStyle = trunkColor;
  context.lineCap = 'round';
  context.lineJoin = 'round';

  context.lineWidth = 18;
  context.beginPath();
  context.moveTo(-8, -52);
  context.bezierCurveTo(-22, -118, 32, -158, 8, -225);
  context.stroke();

  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(-4, -135);
  context.quadraticCurveTo(-68, -156, -102, -184);
  context.stroke();

  context.lineWidth = 9;
  context.beginPath();
  context.moveTo(14, -168);
  context.quadraticCurveTo(72, -186, 108, -210);
  context.stroke();

  // Foliage / Blossom cloud pads with subtle breeze sway
  const sway = Math.sin(t * 1.1 + swayOffset) * 2.5;
  for (const pad of pads) {
    context.fillStyle = pad.color;
    context.beginPath();
    context.ellipse(pad.x + sway, pad.y, pad.rx, pad.ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();
};

const drawDecorativeElements = (context, t) => {
  // 1. Stone Pagoda Lantern (left-center)
  const lx = 385;
  const ly = 504;
  context.fillStyle = '#25302c';
  context.fillRect(lx - 22, ly - 10, 44, 10);
  context.fillRect(lx - 10, ly - 64, 20, 54);
  context.fillStyle = '#2f3d38';
  context.fillRect(lx - 18, ly - 94, 36, 30);

  const flicker = 0.86 + Math.sin(t * 5.2) * 0.08 + Math.cos(t * 8.7) * 0.05;
  if (state.settings.glow) {
    const glow = context.createRadialGradient(lx, ly - 79, 4, lx, ly - 79, 95 * flicker);
    glow.addColorStop(0, 'rgba(246, 202, 122, 0.44)');
    glow.addColorStop(0.5, 'rgba(224, 164, 82, 0.12)');
    glow.addColorStop(1, 'rgba(13, 25, 23, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(lx, ly - 79, 95 * flicker, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = `rgba(248, 212, 134, ${(0.85 * flicker).toFixed(2)})`;
  context.fillRect(lx - 7, ly - 86, 14, 14);

  context.fillStyle = '#283430';
  context.beginPath();
  context.moveTo(lx - 30, ly - 94);
  context.lineTo(lx + 30, ly - 94);
  context.lineTo(lx, ly - 116);
  context.closePath();
  context.fill();

  // 2. Bamboo Shishi-odoshi Water Fountain (near pond edge)
  const fx = 845;
  const fy = 556;
  context.fillStyle = '#2a3632';
  context.beginPath();
  context.ellipse(fx, fy + 10, 26, 10, 0, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = '#4c6644';
  context.lineWidth = 6;
  context.beginPath();
  context.moveTo(fx - 18, fy + 6);
  context.lineTo(fx - 18, fy - 34);
  context.stroke();

  const tilt = Math.sin(t * 1.4) * 0.16;
  context.save();
  context.translate(fx - 14, fy - 24);
  context.rotate(tilt);
  context.strokeStyle = '#607e52';
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(-16, 0);
  context.lineTo(22, 0);
  context.stroke();
  context.restore();

  // 3. Miniature Arched Wooden Bridge over pond
  context.strokeStyle = '#4a3426';
  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(860, 622);
  context.quadraticCurveTo(965, 578, 1070, 622);
  context.stroke();

  context.strokeStyle = '#664836';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(866, 608);
  context.quadraticCurveTo(965, 564, 1064, 608);
  context.stroke();

  // 4. Mossy Garden Boulders
  const boulders = [
    { x: 112, y: 548, rx: 32, ry: 20 },
    { x: 152, y: 556, rx: 22, ry: 14 },
    { x: 892, y: 534, rx: 28, ry: 18 },
    { x: 1170, y: 546, rx: 34, ry: 22 },
  ];
  for (const rock of boulders) {
    context.fillStyle = '#24302c';
    context.beginPath();
    context.ellipse(rock.x, rock.y, rock.rx, rock.ry, 0, Math.PI, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2b5139';
    context.beginPath();
    context.ellipse(rock.x - 4, rock.y - rock.ry * 0.45, rock.rx * 0.65, rock.ry * 0.35, -0.1, 0, Math.PI * 2);
    context.fill();
  }
};

const samplePolyline = (points, progress) => {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

  const lengths = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy);
    lengths.push(len);
    total += len;
  }

  let target = Math.max(0, Math.min(1, progress)) * total;
  for (let i = 0; i < lengths.length; i += 1) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const segRatio = lengths[i] === 0 ? 0 : target / lengths[i];
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * segRatio,
        y: points[i].y + (points[i + 1].y - points[i].y) * segRatio,
      };
    }
    target -= lengths[i];
  }
  return points[points.length - 1];
};

const alembicMachine = {
  vaporInput: {
    x: 648,
    y: 468,
    radius: 21,
    draw(context, t, glowEnabled) {
      const { x, y, radius } = this;

      // Brazier & glowing embers underneath the boiler
      context.fillStyle = '#261e1a';
      context.beginPath();
      context.roundRect(x - 20, y + 22, 40, 13, 4);
      context.fill();

      const emberPulse = 0.8 + Math.sin(t * 4.5) * 0.15;
      if (glowEnabled) {
        const emberGlow = context.createRadialGradient(x, y + 22, 2, x, y + 22, 34 * emberPulse);
        emberGlow.addColorStop(0, 'rgba(245, 148, 72, 0.52)');
        emberGlow.addColorStop(1, 'rgba(245, 148, 72, 0)');
        context.fillStyle = emberGlow;
        context.beginPath();
        context.arc(x, y + 22, 34 * emberPulse, 0, Math.PI * 2);
        context.fill();
      }

      context.fillStyle = `rgba(255, 165, 82, ${(0.85 * emberPulse).toFixed(2)})`;
      context.beginPath();
      context.ellipse(x, y + 22, 11, 4, 0, 0, Math.PI * 2);
      context.fill();

      // Botanical essence simmering inside vapor input bulb
      context.fillStyle = 'rgba(104, 206, 142, 0.65)';
      context.beginPath();
      context.arc(x, y + 2, radius - 3, 0.1, Math.PI - 0.1);
      context.fill();

      // Simmering bubbles
      for (let i = 0; i < 3; i += 1) {
        const progress = (t * 0.9 + i * 0.33) % 1;
        const bx = x - 6 + i * 6;
        const by = y + 12 - progress * 20;
        context.fillStyle = `rgba(210, 248, 224, ${(1 - progress) * 0.75})`;
        context.beginPath();
        context.arc(bx, by, 2.2, 0, Math.PI * 2);
        context.fill();
      }

      // Glass boiler body & brass intake collar
      context.strokeStyle = 'rgba(220, 240, 228, 0.8)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.stroke();

      context.fillStyle = '#b9894c';
      context.fillRect(x - 8, y - radius - 5, 16, 7);
    },
  },

  pipeNetwork: {
    selectedRoute: 'all',
    hoveredPipeId: null,
    nodes: {
      vaporInlet: { x: 648, y: 442 },
      riserSplit: { x: 648, y: 394 },
      condenserIn: { x: 704, y: 394 },
      condenserOut: { x: 750, y: 414 },
      jadeCorner: { x: 786, y: 414 },
      jadeFlaskTop: { x: 786, y: 462 },
      amberCorner: { x: 820, y: 414 },
      amberFlaskTop: { x: 820, y: 463 },
      bypassTopLeft: { x: 648, y: 356 },
      bypassTopRight: { x: 852, y: 356 },
      blossomFlaskTop: { x: 852, y: 464 },
    },
    pipes: {
      riser: { id: 'riser', from: 'vaporInlet', to: 'riserSplit', active: true, hasValve: true },
      condenserFeed: { id: 'condenserFeed', from: 'riserSplit', to: 'condenserIn', active: true, hasValve: true },
      condenserOut: { id: 'condenserOut', from: 'condenserOut', to: 'jadeCorner', active: true, hasValve: false },
      jadeDrop: { id: 'jadeDrop', from: 'jadeCorner', to: 'jadeFlaskTop', active: true, hasValve: true },
      amberSpan: { id: 'amberSpan', from: 'jadeCorner', to: 'amberCorner', active: true, hasValve: false },
      amberDrop: { id: 'amberDrop', from: 'amberCorner', to: 'amberFlaskTop', active: true, hasValve: true },
      bypassRiser: { id: 'bypassRiser', from: 'riserSplit', to: 'bypassTopLeft', active: true, hasValve: false },
      bypassSpan: { id: 'bypassSpan', from: 'bypassTopLeft', to: 'bypassTopRight', active: true, hasValve: true },
      bypassDrop: { id: 'bypassDrop', from: 'bypassTopRight', to: 'blossomFlaskTop', active: true, hasValve: false },
    },
    routes: {
      jade: {
        pipeIds: ['riser', 'condenserFeed', 'condenserOut', 'jadeDrop'],
        particleColor: 'rgba(132, 238, 178, 0.94)',
        glowColor: 'rgba(116, 224, 158, 0.48)',
      },
      amber: {
        pipeIds: ['riser', 'condenserFeed', 'condenserOut', 'amberSpan', 'amberDrop'],
        particleColor: 'rgba(246, 198, 118, 0.94)',
        glowColor: 'rgba(232, 174, 92, 0.48)',
      },
      blossom: {
        pipeIds: ['riser', 'bypassRiser', 'bypassSpan', 'bypassDrop'],
        particleColor: 'rgba(242, 168, 198, 0.94)',
        glowColor: 'rgba(226, 134, 174, 0.48)',
      },
    },
    updateVaporRoutes() {
      const level = getSelectedLevel();
      const activeSwitches = level.activeSwitches || ['main', 'jade', 'amber', 'blossom'];
      const sw = alembicMachine.switches.items;
      const mainOn = activeSwitches.includes('main') && (sw.find((s) => s.id === 'main')?.active ?? true);
      const jadeOn = activeSwitches.includes('jade') && (sw.find((s) => s.id === 'jade')?.active ?? true);
      const amberOn = activeSwitches.includes('amber') && (sw.find((s) => s.id === 'amber')?.active ?? true);
      const blossomOn = activeSwitches.includes('blossom') && (sw.find((s) => s.id === 'blossom')?.active ?? true);

      const blocked = (pipeId) => bonsaiCanopy.isPipeBlocked(pipeId);

      this.pipes.riser.active = mainOn && !blocked('riser');
      this.pipes.condenserFeed.active = (jadeOn || amberOn) && !blocked('condenserFeed');
      this.pipes.condenserOut.active = jadeOn || amberOn;
      this.pipes.jadeDrop.active = jadeOn;
      this.pipes.amberSpan.active = amberOn && !blocked('amberSpan');
      this.pipes.amberDrop.active = amberOn;
      this.pipes.bypassRiser.active = blossomOn;
      this.pipes.bypassSpan.active = blossomOn && !blocked('bypassSpan');
      this.pipes.bypassDrop.active = blossomOn;
    },
    isRouteFlowing(routeKey) {
      const route = this.routes[routeKey];
      if (!route) return false;
      return route.pipeIds.every((id) => this.pipes[id]?.active);
    },
    getPipePoints(pipeIds) {
      const points = [];
      for (let i = 0; i < pipeIds.length; i += 1) {
        const pipe = this.pipes[pipeIds[i]];
        if (!pipe) continue;
        const start = this.nodes[pipe.from];
        const end = this.nodes[pipe.to];
        if (i === 0) points.push(start);
        points.push(end);
      }
      return points;
    },
    isFeedFlowing() {
      return Boolean(this.pipes.riser.active && this.pipes.condenserFeed.active);
    },
    isOutputFlowing(branchKey) {
      if (branchKey === 'jade') {
        return Boolean(this.pipes.condenserOut.active && this.pipes.jadeDrop.active);
      }
      if (branchKey === 'amber') {
        return Boolean(
          this.pipes.condenserOut.active &&
          this.pipes.amberSpan.active &&
          this.pipes.amberDrop.active
        );
      }
      return false;
    },
    getOutputBranchPoints(branchKey) {
      if (branchKey === 'jade') {
        return this.getPipePoints(['condenserOut', 'jadeDrop']);
      }
      if (branchKey === 'amber') {
        return this.getPipePoints(['condenserOut', 'amberSpan', 'amberDrop']);
      }
      return [];
    },
    getRoutePoints(routeKey) {
      const route = this.routes[routeKey];
      if (!route) return [];
      return this.getPipePoints(route.pipeIds);
    },
    getValvePosition(pipe) {
      const start = this.nodes[pipe.from];
      const end = this.nodes[pipe.to];
      return {
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      };
    },
    draw(context, t, glowEnabled) {
      context.save();
      context.lineCap = 'round';
      context.lineJoin = 'round';

      const pipeList = Object.values(this.pipes);

      // Draw inactive pipes first, then active pipes on top
      for (const passActive of [false, true]) {
        for (const pipe of pipeList) {
          if (pipe.active !== passActive) continue;
          const start = this.nodes[pipe.from];
          const end = this.nodes[pipe.to];

          context.strokeStyle = pipe.active ? '#c4904e' : '#43413d';
          context.lineWidth = 5.5;
          context.beginPath();
          context.moveTo(start.x, start.y);
          context.lineTo(end.x, end.y);
          context.stroke();

          context.strokeStyle = pipe.active ? '#e8c280' : '#65615b';
          context.lineWidth = 1.5;
          context.stroke();
        }
      }

      // Draw pipe junction fittings
      for (const nodeKey of ['riserSplit', 'jadeCorner', 'amberCorner', 'bypassTopLeft', 'bypassTopRight']) {
        const pt = this.nodes[nodeKey];
        context.fillStyle = '#d4a660';
        context.beginPath();
        context.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        context.fill();
      }

      context.restore();
    },
  },

  switches: {
    hoveredId: null,
    focusedIndex: 0,
    items: [
      { id: 'main', key: '1', label: 'Main', x: 648, y: 418, active: true },
      { id: 'jade', key: '2', label: 'Jade', x: 786, y: 438, active: true },
      { id: 'amber', key: '3', label: 'Amber', x: 820, y: 438, active: true },
      { id: 'blossom', key: '4', label: 'Bypass', x: 750, y: 356, active: true },
    ],
    toggle(id) {
      const sw = this.items.find((item) => item.id === id);
      if (!sw) return null;
      if (alembicMachine.empSystem.isSwitchLocked(id)) {
        playChime(190, 0.08);
        return null;
      }
      sw.active = !sw.active;
      alembicMachine.empSystem.lastUsedSwitchId = id;
      alembicMachine.pipeNetwork.updateVaporRoutes();
      syncSwitchButtonsUI();
      tutorialSystem.onSwitchToggle();
      return sw;
    },
    draw(context, t, glowEnabled) {
      context.save();
      for (let i = 0; i < this.items.length; i += 1) {
        const sw = this.items[i];
        const isLocked = alembicMachine.empSystem.isSwitchLocked(sw.id);
        const isHovered = this.hoveredId === sw.id;
        const isFocused = state.activeScreen === 'play-screen' && this.focusedIndex === i;

        if (glowEnabled) {
          const pulse = 0.85 + Math.sin(t * 3 + i) * 0.15;
          if (isLocked) {
            context.fillStyle = `rgba(186, 128, 255, ${(0.45 * pulse).toFixed(2)})`;
          } else {
            context.fillStyle = sw.active
              ? `rgba(128, 224, 164, ${(0.34 * pulse).toFixed(2)})`
              : `rgba(224, 108, 100, ${(0.36 * pulse).toFixed(2)})`;
          }
          context.beginPath();
          context.arc(sw.x, sw.y, isHovered || isFocused || isLocked ? 14 : 11, 0, Math.PI * 2);
          context.fill();
        }

        // Switch housing
        context.fillStyle = isLocked ? '#462869' : (sw.active ? '#2c5c40' : '#632825');
        context.strokeStyle = isLocked ? '#d4a6ff' : (isHovered || isFocused ? '#f2dc96' : '#d4a660');
        context.lineWidth = isHovered || isFocused || isLocked ? 2.2 : 1.5;
        context.beginPath();
        context.roundRect(sw.x - 8, sw.y - 8, 16, 16, 5);
        context.fill();
        context.stroke();

        // Lever toggle arm
        context.strokeStyle = isLocked ? '#e8d4ff' : '#eef5e9';
        context.lineWidth = 2;
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(sw.x, sw.y + 2);
        context.lineTo(sw.x + (sw.active ? 5 : -5), sw.y - 5);
        context.stroke();

        // EMP lock countdown label above locked switch
        if (isLocked) {
          const secs = Math.ceil(alembicMachine.empSystem.lockRemaining);
          context.fillStyle = '#ebd4ff';
          context.font = '700 8px system-ui, sans-serif';
          context.textAlign = 'center';
          context.fillText(`LOCK ${secs}s`, sw.x, sw.y - 13);
        }

        // Key number badge
        context.fillStyle = 'rgba(10, 18, 15, 0.88)';
        context.beginPath();
        context.roundRect(sw.x - 6, sw.y + 9, 12, 11, 3);
        context.fill();
        context.fillStyle = isLocked ? '#d4a6ff' : (sw.active ? '#9ee8b8' : '#eba49c');
        context.font = '700 8px system-ui, sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(sw.key, sw.x, sw.y + 15);
      }
      context.restore();
    },
  },

  empSystem: {
    pulseInterval: 18,
    timeUntilPulse: 18,
    lockDuration: 6,
    lockRemaining: 0,
    lockedSwitchId: null,
    lastUsedSwitchId: 'main',
    waveProgress: 0,
    isSwitchLocked(id) {
      return this.lockedSwitchId === id && this.lockRemaining > 0;
    },
    triggerPulse() {
      const targetId = this.lastUsedSwitchId || alembicMachine.switches.items[0].id;
      this.lockedSwitchId = targetId;
      this.lockRemaining = this.lockDuration;
      this.timeUntilPulse = this.pulseInterval;
      this.waveProgress = 0.01;
      syncSwitchButtonsUI();
      syncEmpUI();
      playChime(280, 0.25);
    },
    reset() {
      const interval = getSelectedLevel().empInterval || this.pulseInterval;
      this.pulseInterval = interval;
      this.timeUntilPulse = interval;
      this.lockRemaining = 0;
      this.lockedSwitchId = null;
      this.lastUsedSwitchId = 'main';
      this.waveProgress = 0;
      syncEmpUI();
    },
    update(dt) {
      if (this.waveProgress > 0) {
        this.waveProgress += 1.4 * dt;
        if (this.waveProgress >= 1) {
          this.waveProgress = 0;
        }
      }

      if (state.activeScreen !== 'play-screen' || state.gameOver || state.levelComplete) return;
      const level = getSelectedLevel();
      if (level.empEnabled === false) return;

      const prevPulseSec = Math.ceil(this.timeUntilPulse);
      const prevLockSec = Math.ceil(this.lockRemaining);

      if (this.lockRemaining > 0) {
        this.lockRemaining = Math.max(0, this.lockRemaining - dt);
        if (this.lockRemaining === 0) {
          this.lockedSwitchId = null;
          syncSwitchButtonsUI();
          syncEmpUI();
          playChime(700, 0.12);
        }
      }

      this.timeUntilPulse -= dt;
      if (this.timeUntilPulse <= 0) {
        this.triggerPulse();
        return;
      }

      if (
        Math.ceil(this.timeUntilPulse) !== prevPulseSec ||
        Math.ceil(this.lockRemaining) !== prevLockSec
      ) {
        syncEmpUI();
      }
    },
    draw(context, glowEnabled) {
      if (this.waveProgress <= 0 || !glowEnabled) return;
      const targetSw = alembicMachine.switches.items.find((s) => s.id === this.lockedSwitchId);
      const cx = targetSw ? targetSw.x : 748;
      const cy = targetSw ? targetSw.y : 420;
      const radius = 14 + this.waveProgress * 170;
      const alpha = (1 - this.waveProgress) * 0.65;

      context.save();
      context.strokeStyle = `rgba(176, 128, 255, ${alpha.toFixed(2)})`;
      context.lineWidth = 3 * (1 - this.waveProgress * 0.6);
      context.beginPath();
      context.arc(cx, cy, radius, 0, Math.PI * 2);
      context.stroke();
      context.restore();
    },
  },

  vaporParticles: {
    items: [
      ...Array.from({ length: 12 }, (_, i) => ({
        kind: 'condenser',
        progress: (i / 12),
        speed: 0.34 + (i % 3) * 0.04,
        radius: 2.3 + (i % 3) * 0.55,
        phase: i * 0.85,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        kind: 'blossom',
        progress: (i / 8),
        speed: 0.22 + (i % 3) * 0.03,
        radius: 2.2 + (i % 3) * 0.55,
        phase: i * 1.1,
      })),
    ],
    update(dt) {
      const net = alembicMachine.pipeNetwork;
      for (const p of this.items) {
        if (p.kind === 'condenser') {
          if (net.isFeedFlowing()) {
            p.progress += p.speed * dt;
            if (p.progress >= 1) {
              p.progress -= 1;
              alembicMachine.condensationChamber.condenseVapor();
            }
          }
        } else if (net.isRouteFlowing('blossom')) {
          p.progress += p.speed * dt;
          if (p.progress >= 1) {
            p.progress -= 1;
            const isPure = alembicMachine.elixirPurity.evaluatePurity('blossom');
            alembicMachine.outputFlasks.collectDroplet('blossom', isPure);
          }
        }
      }
    },
    draw(context, t, glowEnabled) {
      context.save();
      if (glowEnabled) {
        context.globalCompositeOperation = 'lighter';
      }

      const net = alembicMachine.pipeNetwork;
      const feedPoints = net.getPipePoints(['riser', 'condenserFeed']);
      const blossomPoints = net.getRoutePoints('blossom');

      for (const p of this.items) {
        const isCondenser = p.kind === 'condenser';
        if (!isCondenser && !net.pipes.bypassSpan.active && !(getSelectedLevel().activeSwitches || []).includes('blossom')) {
          continue;
        }
        const points = isCondenser ? feedPoints : blossomPoints;
        const flowing = isCondenser ? net.isFeedFlowing() : net.isRouteFlowing('blossom');
        const pos = samplePolyline(points, p.progress);
        const shimmer = 0.78 + 0.22 * Math.sin(t * 4 + p.phase);
        const r = p.radius * shimmer;

        const baseColor = isCondenser ? 'rgba(148, 242, 198, 0.92)' : 'rgba(242, 168, 198, 0.92)';
        const glowColor = isCondenser ? 'rgba(116, 228, 166, 0.45)' : 'rgba(226, 134, 174, 0.45)';

        if (glowEnabled) {
          context.fillStyle = flowing ? glowColor : 'rgba(224, 128, 108, 0.3)';
          context.beginPath();
          context.arc(pos.x, pos.y, r * 2.2, 0, Math.PI * 2);
          context.fill();
        }

        context.fillStyle = flowing ? baseColor : 'rgba(240, 162, 138, 0.85)';
        context.beginPath();
        context.arc(pos.x, pos.y, r, 0, Math.PI * 2);
        context.fill();
      }

      context.restore();
    },
  },

  elixirPurity: {
    pureCount: 0,
    impureCount: 0,
    dropCounter: 0,
    floatingTags: [],
    evaluatePurity(branchKey) {
      this.dropCounter += 1;
      const hasOvergrowth = bonsaiCanopy.overgrownBranches.some((b) => !b.pruned);
      if (hasOvergrowth && this.dropCounter % 2 === 0) {
        return false;
      }
      if (branchKey === 'blossom' && !alembicMachine.pipeNetwork.isFeedFlowing()) {
        return false;
      }
      return true;
    },
    getPurityPercent() {
      const total = this.pureCount + this.impureCount;
      if (total === 0) return null;
      return Math.round((this.pureCount / total) * 100);
    },
    recordDrop(x, y, isPure) {
      if (isPure) {
        this.pureCount += 1;
      } else {
        this.impureCount += 1;
      }
      this.floatingTags.push({
        x,
        y: y - 16,
        text: isPure ? '+1' : 'IMPURE',
        color: isPure ? '#9ef0be' : '#f08a84',
        life: 1.0,
      });
    },
    reset() {
      this.pureCount = 0;
      this.impureCount = 0;
      this.dropCounter = 0;
      this.floatingTags = [];
    },
    update(dt) {
      for (let i = this.floatingTags.length - 1; i >= 0; i -= 1) {
        const tag = this.floatingTags[i];
        tag.y -= 18 * dt;
        tag.life -= 1.15 * dt;
        if (tag.life <= 0) {
          this.floatingTags.splice(i, 1);
        }
      }
    },
    draw(context) {
      context.save();
      context.font = '700 9px system-ui, sans-serif';
      context.textAlign = 'center';
      for (const tag of this.floatingTags) {
        context.globalAlpha = Math.max(0, tag.life);
        context.fillStyle = tag.color;
        context.fillText(tag.text, tag.x, tag.y);
      }
      context.restore();
    },
  },

  liquidDroplets: {
    items: [],
    spawn(branchKey, isPure = true) {
      if (this.items.length > 24) return;
      this.items.push({
        branchKey,
        isPure,
        progress: 0,
        speed: 0.42,
        radius: 3.1,
      });
    },
    update(dt) {
      const net = alembicMachine.pipeNetwork;
      for (let i = this.items.length - 1; i >= 0; i -= 1) {
        const d = this.items[i];
        if (net.isOutputFlowing(d.branchKey)) {
          d.progress += d.speed * dt;
          if (d.progress >= 1) {
            this.items.splice(i, 1);
            alembicMachine.outputFlasks.collectDroplet(d.branchKey, d.isPure);
          }
        }
      }
    },
    draw(context, glowEnabled) {
      context.save();
      const net = alembicMachine.pipeNetwork;

      for (const d of this.items) {
        const points = net.getOutputBranchPoints(d.branchKey);
        const pos = samplePolyline(points, d.progress);
        const flowing = net.isOutputFlowing(d.branchKey);
        const isJade = d.branchKey === 'jade';

        let fill;
        let glow;
        if (!flowing) {
          fill = 'rgba(204, 152, 138, 0.8)';
          glow = 'rgba(204, 152, 138, 0.3)';
        } else if (!d.isPure) {
          fill = 'rgba(206, 94, 126, 0.94)';
          glow = 'rgba(206, 94, 126, 0.45)';
        } else {
          fill = isJade ? 'rgba(118, 238, 178, 0.96)' : 'rgba(246, 194, 108, 0.96)';
          glow = isJade ? 'rgba(118, 238, 178, 0.45)' : 'rgba(246, 194, 108, 0.45)';
        }

        if (glowEnabled && flowing) {
          context.fillStyle = glow;
          context.beginPath();
          context.arc(pos.x, pos.y, d.radius * 2.1, 0, Math.PI * 2);
          context.fill();
        }

        // Liquid droplet shape
        context.fillStyle = fill;
        context.beginPath();
        context.arc(pos.x, pos.y + 1, d.radius, 0, Math.PI * 2);
        context.moveTo(pos.x - d.radius * 0.75, pos.y);
        context.lineTo(pos.x, pos.y - d.radius * 1.45);
        context.lineTo(pos.x + d.radius * 0.75, pos.y);
        context.closePath();
        context.fill();
      }

      context.restore();
    },
  },

  condensationChamber: {
    x: 704,
    y: 374,
    width: 46,
    height: 62,
    condenseFlash: 0,
    nextBranchToggle: 0,
    chamberDroplets: [],
    condenseVapor() {
      this.condenseFlash = 1;
      if (this.chamberDroplets.length >= 8) return;

      const net = alembicMachine.pipeNetwork;
      const jadeOpen = net.isOutputFlowing('jade');
      const amberOpen = net.isOutputFlowing('amber');
      let targetBranch = 'jade';
      if (jadeOpen && amberOpen) {
        this.nextBranchToggle = (this.nextBranchToggle + 1) % 2;
        targetBranch = this.nextBranchToggle === 0 ? 'jade' : 'amber';
      } else if (amberOpen) {
        targetBranch = 'amber';
      }

      this.chamberDroplets.push({
        offsetX: (Math.random() - 0.5) * 14,
        y: this.y + 12,
        speed: 42,
        targetBranch,
        isPure: alembicMachine.elixirPurity.evaluatePurity(targetBranch),
      });
    },
    update(dt) {
      if (this.condenseFlash > 0) {
        this.condenseFlash = Math.max(0, this.condenseFlash - 2.2 * dt);
      }
      for (let i = this.chamberDroplets.length - 1; i >= 0; i -= 1) {
        const drop = this.chamberDroplets[i];
        drop.y += drop.speed * dt;
        if (drop.y >= this.y + this.height - 10) {
          this.chamberDroplets.splice(i, 1);
          alembicMachine.liquidDroplets.spawn(drop.targetBranch, drop.isPure);
        }
      }
    },
    draw(context, t, glowEnabled) {
      const { x, y, width, height } = this;
      const centerX = x + width / 2;

      if (glowEnabled) {
        const boost = 0.28 + this.condenseFlash * 0.28;
        const chamberGlow = context.createRadialGradient(
          centerX,
          y + height / 2,
          6,
          centerX,
          y + height / 2,
          44 + this.condenseFlash * 10
        );
        chamberGlow.addColorStop(0, `rgba(128, 224, 232, ${boost.toFixed(2)})`);
        chamberGlow.addColorStop(1, 'rgba(128, 212, 224, 0)');
        context.fillStyle = chamberGlow;
        context.beginPath();
        context.arc(centerX, y + height / 2, 44 + this.condenseFlash * 10, 0, Math.PI * 2);
        context.fill();
      }

      // Cooling water jacket
      context.fillStyle = `rgba(72, 148, 164, ${(0.34 + this.condenseFlash * 0.16).toFixed(2)})`;
      context.beginPath();
      context.roundRect(x, y, width, height, 10);
      context.fill();

      // Successful condensation shimmer ring inside chamber
      if (this.condenseFlash > 0.05) {
        const ringR = 6 + (1 - this.condenseFlash) * 16;
        context.strokeStyle = `rgba(184, 250, 236, ${(this.condenseFlash * 0.75).toFixed(2)})`;
        context.lineWidth = 1.6;
        context.beginPath();
        context.arc(centerX, y + 20, ringR, 0, Math.PI * 2);
        context.stroke();
      }

      // Internal copper cooling coil
      context.strokeStyle = '#c89656';
      context.lineWidth = 2.5;
      context.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const ratio = i / 24;
        const cx = centerX + Math.sin(ratio * Math.PI * 6) * 11;
        const cy = y + 10 + ratio * (height - 20);
        if (i === 0) context.moveTo(cx, cy);
        else context.lineTo(cx, cy);
      }
      context.stroke();

      // Animated condensing droplets inside chamber
      for (const drop of this.chamberDroplets) {
        context.fillStyle = 'rgba(182, 248, 236, 0.92)';
        context.beginPath();
        context.arc(centerX + drop.offsetX, drop.y, 2.5, 0, Math.PI * 2);
        context.fill();
      }

      // Glass cylinder outline & brass caps
      context.strokeStyle = 'rgba(218, 238, 234, 0.78)';
      context.lineWidth = 2;
      context.beginPath();
      context.roundRect(x, y, width, height, 10);
      context.stroke();

      context.fillStyle = '#9e743e';
      context.fillRect(x + 4, y - 4, width - 8, 5);
      context.fillRect(x + 4, y + height - 1, width - 8, 5);

      // Support leg down to deck
      context.fillStyle = '#3f3024';
      context.fillRect(centerX - 3, y + height + 4, 6, 63);
    },
  },

  outputFlasks: {
    flasks: [
      {
        key: 'jade',
        label: 'Jade Flask',
        x: 786,
        y: 484,
        radius: 14,
        currentAmount: 0,
        requiredAmount: 10,
        visualFill: 0,
        temp: 24,
        minTemp: 24,
        warningTemp: 75,
        criticalTemp: 100,
        liquidColor: 'rgba(116, 224, 158, 0.78)',
        surfaceColor: 'rgba(176, 248, 206, 0.9)',
        glowColor: 'rgba(116, 224, 158, 0.42)',
        labelColor: '#98ebba',
        ripple: 0,
        flash: 0,
      },
      {
        key: 'amber',
        label: 'Amber Flask',
        x: 820,
        y: 485,
        radius: 14,
        currentAmount: 0,
        requiredAmount: 10,
        visualFill: 0,
        temp: 24,
        minTemp: 24,
        warningTemp: 75,
        criticalTemp: 100,
        liquidColor: 'rgba(232, 174, 92, 0.78)',
        surfaceColor: 'rgba(248, 214, 146, 0.9)',
        glowColor: 'rgba(232, 174, 92, 0.4)',
        labelColor: '#f0ca86',
        ripple: 0,
        flash: 0,
      },
      {
        key: 'blossom',
        label: 'Blossom Flask',
        x: 852,
        y: 485,
        radius: 13,
        currentAmount: 0,
        requiredAmount: 8,
        visualFill: 0,
        temp: 24,
        minTemp: 24,
        warningTemp: 75,
        criticalTemp: 100,
        liquidColor: 'rgba(232, 144, 182, 0.78)',
        surfaceColor: 'rgba(250, 198, 222, 0.9)',
        glowColor: 'rgba(232, 144, 182, 0.4)',
        labelColor: '#f2b2ce',
        ripple: 0,
        flash: 0,
      },
    ],
    isProcessing(key) {
      if (state.activeScreen !== 'play-screen' || state.gameOver) return false;
      if (key === 'blossom') return alembicMachine.pipeNetwork.isRouteFlowing('blossom');
      return alembicMachine.pipeNetwork.isOutputFlowing(key);
    },
    collectDroplet(key, isPure = true) {
      const flask = this.flasks.find((f) => f.key === key);
      if (!flask || state.gameOver) return;
      flask.ripple = 1;
      flask.flash = 1;
      if (state.activeScreen === 'play-screen') {
        flask.temp = Math.min(flask.criticalTemp, flask.temp + 1.4);
      }
      alembicMachine.elixirPurity.recordDrop(flask.x, flask.y, isPure);

      // Only pure elixir counts toward the level objective
      if (isPure && flask.currentAmount < flask.requiredAmount) {
        flask.currentAmount += 1;
        if (flask.currentAmount === flask.requiredAmount) {
          playChime(880, 0.2);
        }
      }
      syncCollectionUI();

      const level = getSelectedLevel();
      const activeKeys = level.activeFlasks || ['jade', 'amber', 'blossom'];
      const allDone = this.flasks
        .filter((f) => activeKeys.includes(f.key))
        .every((f) => f.currentAmount >= f.requiredAmount);
      if (allDone && state.activeScreen === 'play-screen' && !state.levelComplete) {
        triggerLevelComplete();
      }
    },
    resetAll() {
      for (const flask of this.flasks) {
        flask.currentAmount = 0;
        flask.visualFill = 0;
        flask.temp = flask.minTemp;
        flask.ripple = 0;
        flask.flash = 0;
      }
      alembicMachine.elixirPurity.reset();
      syncCollectionUI();
      playChime(440, 0.12);
    },
    update(dt) {
      if (state.gameOver) return;

      let tempChanged = false;
      for (const flask of this.flasks) {
        const targetFill = Math.min(1, flask.currentAmount / flask.requiredAmount);
        flask.visualFill += (targetFill - flask.visualFill) * Math.min(1, 5 * dt);
        if (flask.ripple > 0) flask.ripple = Math.max(0, flask.ripple - 1.8 * dt);
        if (flask.flash > 0) flask.flash = Math.max(0, flask.flash - 2.4 * dt);

        const prevTemp = Math.round(flask.temp);
        if (this.isProcessing(flask.key)) {
          const heatRate = flask.key === 'blossom' ? 5.2 : 3.8;
          flask.temp = Math.min(flask.criticalTemp, flask.temp + heatRate * dt);
        } else {
          flask.temp = Math.max(flask.minTemp, flask.temp - 7.5 * dt);
        }

        if (Math.round(flask.temp) !== prevTemp) {
          tempChanged = true;
        }

        if (flask.temp >= flask.criticalTemp) {
          triggerOverheatLoss(flask);
          return;
        }
      }

      if (tempChanged) {
        syncCollectionUI();
      }
    },
    draw(context, t, glowEnabled) {
      // Wooden collection tray on the deck
      context.fillStyle = '#2d2018';
      context.fillRect(764, 497, 104, 6);

      for (let i = 0; i < this.flasks.length; i += 1) {
        const flask = this.flasks[i];
        const isFull = flask.currentAmount >= flask.requiredAmount;
        const pulse = 0.85 + Math.sin(t * 2 + i * 1.4) * 0.1 + flask.flash * 0.25 + (isFull ? 0.15 : 0);

        if (glowEnabled && (flask.visualFill > 0.02 || flask.flash > 0)) {
          const glow = context.createRadialGradient(
            flask.x,
            flask.y,
            2,
            flask.x,
            flask.y,
            28 * pulse
          );
          glow.addColorStop(0, flask.glowColor);
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          context.fillStyle = glow;
          context.beginPath();
          context.arc(flask.x, flask.y, 28 * pulse, 0, Math.PI * 2);
          context.fill();
        }

        const innerR = flask.radius - 2;
        const bottomY = flask.y + innerR;
        const fillHeight = flask.visualFill * (innerR * 2);
        const surfaceY = bottomY - fillHeight;

        // Animated liquid filling clipped inside glass flask
        if (flask.visualFill > 0.005) {
          context.save();
          context.beginPath();
          context.arc(flask.x, flask.y, innerR, 0, Math.PI * 2);
          context.clip();

          context.fillStyle = flask.liquidColor;
          context.beginPath();
          context.moveTo(flask.x - innerR - 2, bottomY + 2);
          for (let dx = -innerR - 2; dx <= innerR + 2; dx += 3) {
            const wave = Math.sin(t * 4 + dx * 0.35 + i) * 1.1;
            context.lineTo(flask.x + dx, surfaceY + wave);
          }
          context.lineTo(flask.x + innerR + 2, bottomY + 2);
          context.closePath();
          context.fill();

          // Bright liquid meniscus line
          context.strokeStyle = flask.surfaceColor;
          context.lineWidth = 1.2;
          context.beginPath();
          context.moveTo(flask.x - innerR, surfaceY);
          context.lineTo(flask.x + innerR, surfaceY);
          context.stroke();

          context.restore();
        }

        // Condensation collection ripple feedback at current liquid surface
        if (flask.ripple > 0.05) {
          const rx = (1 - flask.ripple) * (innerR - 1);
          context.strokeStyle = `rgba(236, 250, 240, ${(flask.ripple * 0.85).toFixed(2)})`;
          context.lineWidth = 1.4;
          context.beginPath();
          context.ellipse(flask.x, Math.min(bottomY - 2, surfaceY), Math.max(2, rx), 2, 0, 0, Math.PI * 2);
          context.stroke();
        }

        // Glass flask body, neck, and specular highlight
        context.strokeStyle = isFull ? '#f2dc96' : 'rgba(224, 240, 232, 0.8)';
        context.lineWidth = isFull ? 2 : 1.8;
        context.beginPath();
        context.arc(flask.x, flask.y, flask.radius, 0, Math.PI * 2);
        context.stroke();

        context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(flask.x, flask.y, flask.radius - 3, Math.PI * 1.1, Math.PI * 1.45);
        context.stroke();

        context.strokeStyle = 'rgba(224, 240, 232, 0.8)';
        context.lineWidth = 1.8;
        context.beginPath();
        context.moveTo(flask.x - 4, flask.y - flask.radius);
        context.lineTo(flask.x - 4, flask.y - flask.radius - 7);
        context.moveTo(flask.x + 4, flask.y - flask.radius);
        context.lineTo(flask.x + 4, flask.y - flask.radius - 7);
        context.stroke();

        // Current / required collection readout below flask
        context.fillStyle = isFull ? '#f2dc96' : flask.labelColor;
        context.font = '700 9px system-ui, sans-serif';
        context.textAlign = 'center';
        context.fillText(
          `${flask.currentAmount}/${flask.requiredAmount}`,
          flask.x,
          flask.y + flask.radius + 14
        );

        // Temperature meter bar beside each flask
        const meterX = flask.x + flask.radius + 2;
        const meterY = flask.y - 12;
        const meterW = 3.5;
        const meterH = 24;
        const tempRatio = Math.max(
          0,
          Math.min(1, (flask.temp - flask.minTemp) / (flask.criticalTemp - flask.minTemp))
        );
        const isHot = flask.temp >= flask.warningTemp;
        const isCrit = flask.temp >= 90;

        context.fillStyle = 'rgba(10, 18, 15, 0.85)';
        context.fillRect(meterX, meterY, meterW, meterH);

        const fillH = tempRatio * meterH;
        context.fillStyle = isCrit ? '#ff6961' : isHot ? '#f2a84c' : '#64d2de';
        context.fillRect(meterX, meterY + (meterH - fillH), meterW, fillH);

        // Overheat warning halo & indicator above flask
        if (isHot) {
          const warnPulse = 0.65 + 0.35 * Math.sin(t * 9 + i);
          context.strokeStyle = isCrit
            ? `rgba(255, 96, 88, ${warnPulse.toFixed(2)})`
            : `rgba(242, 174, 78, ${warnPulse.toFixed(2)})`;
          context.lineWidth = 2;
          context.beginPath();
          context.arc(flask.x, flask.y, flask.radius + 3, 0, Math.PI * 2);
          context.stroke();

          context.fillStyle = isCrit ? '#ff8f88' : '#ffd07a';
          context.font = '700 8px system-ui, sans-serif';
          context.fillText('HOT!', flask.x, flask.y - flask.radius - 11);
        }
      }
    },
  },
};

const bonsaiCanopy = {
  selectedBranchId: null,
  hoveredBranchId: null,
  snipParticles: [],
  overgrownBranches: [
    {
      id: 'bough-bypass',
      name: 'Upper Canopy Runner',
      start: { x: 565, y: 318 },
      ctrl: { x: 635, y: 324 },
      end: { x: 702, y: 356 },
      cutPoint: { x: 620, y: 330 },
      blocksPipeIds: ['bypassSpan'],
      pruned: false,
    },
    {
      id: 'bough-condenser',
      name: 'Tangling Pine Bough',
      start: { x: 582, y: 368 },
      ctrl: { x: 636, y: 378 },
      end: { x: 682, y: 394 },
      cutPoint: { x: 626, y: 380 },
      blocksPipeIds: ['condenserFeed'],
      pruned: false,
    },
    {
      id: 'bough-riser',
      name: 'Lower Root Vine',
      start: { x: 572, y: 408 },
      ctrl: { x: 618, y: 416 },
      end: { x: 648, y: 424 },
      cutPoint: { x: 610, y: 416 },
      blocksPipeIds: ['riser'],
      pruned: false,
    },
    {
      id: 'knot-amber',
      name: 'Amber Pipe Knot',
      isStandaloneKnot: true,
      start: { x: 803, y: 405 },
      ctrl: { x: 803, y: 414 },
      end: { x: 803, y: 414 },
      cutPoint: { x: 803, y: 414 },
      blocksPipeIds: ['amberSpan'],
      pruned: false,
    },
  ],
  isPipeBlocked(pipeId) {
    return this.overgrownBranches.some(
      (branch) => !branch.pruned && branch.blocksPipeIds.includes(pipeId)
    );
  },
  findBranchAt(x, y) {
    for (const branch of this.overgrownBranches) {
      if (branch.pruned) continue;
      const hitCut = Math.hypot(x - branch.cutPoint.x, y - branch.cutPoint.y) <= 22;
      const hitEnd = Math.hypot(x - branch.end.x, y - branch.end.y) <= 20;
      const hitMid = Math.hypot(x - branch.ctrl.x, y - branch.ctrl.y) <= 20;
      if (hitCut || hitEnd || hitMid) {
        return branch;
      }
    }
    return null;
  },
  selectBranch(id) {
    this.selectedBranchId = id;
    syncPruneUI();
  },
  pruneBranch(id) {
    const branch = this.overgrownBranches.find((b) => b.id === id && !b.pruned);
    if (!branch) return false;

    branch.pruned = true;
    if (this.selectedBranchId === id) {
      this.selectedBranchId = null;
    }

    // Spawn falling leaf/twig snip particles
    for (let i = 0; i < 12; i += 1) {
      const origin = i < 6 ? branch.cutPoint : branch.end;
      this.snipParticles.push({
        x: origin.x + (Math.random() - 0.5) * 14,
        y: origin.y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.3) * 42,
        vy: -20 + Math.random() * 25,
        life: 1.0,
        size: 3 + Math.random() * 2.5,
      });
    }

    alembicMachine.pipeNetwork.updateVaporRoutes();
    syncPruneUI();
    tutorialSystem.onPrune();
    playChime(740, 0.14);
    return true;
  },
  regrowAll() {
    const level = getSelectedLevel();
    const activeBranches = level.activeBranches || this.overgrownBranches.map((b) => b.id);
    for (const branch of this.overgrownBranches) {
      branch.pruned = !activeBranches.includes(branch.id);
    }
    this.selectedBranchId = null;
    alembicMachine.pipeNetwork.updateVaporRoutes();
    syncPruneUI();
    playChime(440, 0.14);
  },
  update(dt) {
    for (let i = this.snipParticles.length - 1; i >= 0; i -= 1) {
      const p = this.snipParticles[i];
      p.vy += 110 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= 0.85 * dt;
      if (p.life <= 0) {
        this.snipParticles.splice(i, 1);
      }
    }
  },
  draw(context, t, glowEnabled) {
    context.save();

    for (const branch of this.overgrownBranches) {
      if (branch.pruned) continue;

      const isSelected = this.selectedBranchId === branch.id;
      const isHovered = this.hoveredBranchId === branch.id;

      // Overgrown woody bough (unless standalone pipe knot)
      if (!branch.isStandaloneKnot) {
        context.strokeStyle = isSelected ? '#7c5d3f' : '#4f3a29';
        context.lineWidth = isSelected || isHovered ? 7 : 5.5;
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(branch.start.x, branch.start.y);
        context.quadraticCurveTo(branch.ctrl.x, branch.ctrl.y, branch.end.x, branch.end.y);
        context.stroke();

        // Wild foliage tufts along the overgrown branch
        const tufts = [
          { x: branch.ctrl.x - 10, y: branch.ctrl.y - 3, rx: 14, ry: 8 },
          { x: (branch.ctrl.x + branch.end.x) / 2, y: (branch.ctrl.y + branch.end.y) / 2, rx: 13, ry: 7 },
          { x: branch.end.x - 4, y: branch.end.y - 2, rx: 12, ry: 8 },
        ];
        for (const tuft of tufts) {
          context.fillStyle = isSelected ? '#3c6e49' : '#2a4d34';
          context.beginPath();
          context.ellipse(tuft.x, tuft.y, tuft.rx, tuft.ry, 0.2, 0, Math.PI * 2);
          context.fill();
        }
      }

      // Gnarled branch knot obstacle wrapped around the pipe connection
      const kx = branch.end.x;
      const ky = branch.end.y;
      context.fillStyle = isSelected ? '#6d4b32' : '#452e1e';
      context.strokeStyle = '#2a1b11';
      context.lineWidth = 1.6;
      context.beginPath();
      context.ellipse(kx, ky, 9.5, 7.5, 0.35, 0, Math.PI * 2);
      context.fill();
      context.stroke();

      // Concentric knot grain & vine wrap around pipe
      context.strokeStyle = '#8b6344';
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(kx, ky, 4.2, 0, Math.PI * 1.6);
      context.stroke();

      // Blockage pulse where knot chokes the pipe
      if (glowEnabled) {
        const pulse = 0.8 + Math.sin(t * 4) * 0.2;
        context.strokeStyle = `rgba(232, 118, 96, ${(0.6 * pulse).toFixed(2)})`;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(kx, ky, 12, 0, Math.PI * 2);
        context.stroke();
      }

      // Interactive cut-point ring when hovered or selected
      if (state.activeScreen === 'play-screen' && (isHovered || isSelected)) {
        context.strokeStyle = isSelected ? '#f2dc96' : 'rgba(242, 220, 150, 0.7)';
        context.lineWidth = 2;
        context.setLineDash([4, 3]);
        context.beginPath();
        context.arc(branch.cutPoint.x, branch.cutPoint.y, 13, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
      }
    }

    // Falling snip particles
    for (const p of this.snipParticles) {
      context.fillStyle = `rgba(92, 168, 108, ${Math.max(0, p.life).toFixed(2)})`;
      context.beginPath();
      context.ellipse(p.x, p.y, p.size, p.size * 0.55, p.life * 4, 0, Math.PI * 2);
      context.fill();
    }

    context.restore();
  },
};

const drawAlembicMachine = (context, t, dt) => {
  const glowEnabled = state.settings.glow;
  if (!state.paused && !state.gameOver) {
    alembicMachine.empSystem.update(dt);
    alembicMachine.vaporParticles.update(dt);
    alembicMachine.condensationChamber.update(dt);
    alembicMachine.liquidDroplets.update(dt);
    alembicMachine.outputFlasks.update(dt);
    alembicMachine.elixirPurity.update(dt);
    bonsaiCanopy.update(dt);
  }

  alembicMachine.pipeNetwork.draw(context, t, glowEnabled);
  alembicMachine.vaporParticles.draw(context, t, glowEnabled);
  alembicMachine.liquidDroplets.draw(context, glowEnabled);
  alembicMachine.vaporInput.draw(context, t, glowEnabled);
  alembicMachine.condensationChamber.draw(context, t, glowEnabled);
  alembicMachine.outputFlasks.draw(context, t, glowEnabled);
  alembicMachine.elixirPurity.draw(context);
  bonsaiCanopy.draw(context, t, glowEnabled);
  alembicMachine.switches.draw(context, t, glowEnabled);
  alembicMachine.empSystem.draw(context, glowEnabled);
  tutorialSystem.draw(context, t);
};

// Interactive New-Player Tutorial
const tutorialCard = document.getElementById('tutorial-card');
const tutorialStepBadge = document.getElementById('tutorial-step-badge');
const tutorialTitleEl = document.getElementById('tutorial-title');
const tutorialTextEl = document.getElementById('tutorial-text');
const btnTutorialNext = document.getElementById('btn-tutorial-next');

const tutorialSystem = {
  active: false,
  stepIndex: 0,
  steps: [
    {
      id: 'prune',
      title: 'Prune Branch Knots',
      text: 'Overgrown knots block vapor pipes. Click a pulsing knot (or press P) to select and prune it.',
      hudSelector: '#prune-status-badge',
      drawCanvas(context, t) {
        const pulse = 1 + Math.sin(t * 5) * 0.12;
        for (const branch of bonsaiCanopy.overgrownBranches) {
          if (branch.pruned) continue;
          context.strokeStyle = '#f2dc96';
          context.lineWidth = 2;
          context.setLineDash([5, 3]);
          context.beginPath();
          context.arc(branch.end.x, branch.end.y, 16 * pulse, 0, Math.PI * 2);
          context.stroke();
        }
        context.setLineDash([]);
      },
    },
    {
      id: 'switches',
      title: 'Switches & Vapor Routing',
      text: 'Click switches 1–4 (or press keys 1–4) to route vapor through connected pipes. Watch out for EMP locks!',
      hudSelector: '.switch-controls',
      drawCanvas(context, t) {
        const pulse = 1 + Math.sin(t * 5) * 0.12;
        context.strokeStyle = '#f2dc96';
        context.lineWidth = 2;
        context.setLineDash([5, 3]);
        for (const sw of alembicMachine.switches.items) {
          context.beginPath();
          context.arc(sw.x, sw.y, 15 * pulse, 0, Math.PI * 2);
          context.stroke();
        }
        context.setLineDash([]);
      },
    },
    {
      id: 'condensation',
      title: 'Vapor Condensation',
      text: 'Vapor cools inside the glass chamber and turns into liquid droplets flowing into the Jade & Amber flasks.',
      hudSelector: null,
      drawCanvas(context, t) {
        const pulse = Math.sin(t * 5) * 3;
        context.strokeStyle = '#8ce4f0';
        context.lineWidth = 2.2;
        context.setLineDash([6, 4]);
        context.strokeRect(698 - pulse, 368 - pulse, 58 + pulse * 2, 74 + pulse * 2);
        context.setLineDash([]);
      },
    },
    {
      id: 'purity',
      title: 'Collect Pure Elixir',
      text: 'Prune all knots and keep the condenser active so only PURE elixir counts toward your flask goals.',
      hudSelector: '.purity-stat',
      drawCanvas(context, t) {
        const pulse = Math.sin(t * 5) * 3;
        context.strokeStyle = '#9ee8b8';
        context.lineWidth = 2.2;
        context.setLineDash([6, 4]);
        context.strokeRect(764 - pulse, 462 - pulse, 108 + pulse * 2, 46 + pulse * 2);
        context.setLineDash([]);
      },
    },
    {
      id: 'overheat',
      title: 'Prevent Overheating',
      text: 'Processing heats flasks! Close a switch when a flask turns HOT (≥75°C) so it cools before 100°C.',
      hudSelector: '#overheat-warning-badge',
      drawCanvas(context, t) {
        const pulse = 1 + Math.sin(t * 6) * 0.14;
        context.strokeStyle = '#ff9c70';
        context.lineWidth = 2;
        context.setLineDash([4, 3]);
        for (const flask of alembicMachine.outputFlasks.flasks) {
          context.beginPath();
          context.arc(flask.x + flask.radius + 4, flask.y, 14 * pulse, 0, Math.PI * 2);
          context.stroke();
        }
        context.setLineDash([]);
      },
    },
  ],
  start() {
    this.active = true;
    this.stepIndex = 0;
    this.renderStep();
  },
  finish() {
    this.active = false;
    state.tutorialCompleted = true;
    saveState();
    this.clearHighlights();
    if (tutorialCard) tutorialCard.hidden = true;
    playChime(660, 0.14);
  },
  next() {
    if (this.stepIndex >= this.steps.length - 1) {
      this.finish();
      return;
    }
    this.stepIndex += 1;
    this.renderStep();
    playChime(587.33, 0.1);
  },
  onPrune() {
    if (this.active && this.steps[this.stepIndex]?.id === 'prune') {
      this.next();
    }
  },
  onSwitchToggle() {
    if (this.active && this.steps[this.stepIndex]?.id === 'switches') {
      this.next();
    }
  },
  clearHighlights() {
    for (const el of document.querySelectorAll('.tutorial-highlight')) {
      el.classList.remove('tutorial-highlight');
    }
  },
  renderStep() {
    if (!tutorialCard) return;
    const step = this.steps[this.stepIndex];
    if (!step) return;

    this.clearHighlights();
    tutorialCard.hidden = false;
    if (tutorialStepBadge) {
      tutorialStepBadge.textContent = `Step ${this.stepIndex + 1} / ${this.steps.length}`;
    }
    if (tutorialTitleEl) tutorialTitleEl.textContent = step.title;
    if (tutorialTextEl) tutorialTextEl.textContent = step.text;
    if (btnTutorialNext) {
      btnTutorialNext.textContent = this.stepIndex === this.steps.length - 1 ? 'Finish' : 'Next';
    }
    if (step.hudSelector) {
      const target = document.querySelector(step.hudSelector);
      if (target && !target.hidden) {
        target.classList.add('tutorial-highlight');
      }
    }
  },
  draw(context, t) {
    if (!this.active || state.activeScreen !== 'play-screen') return;
    const step = this.steps[this.stepIndex];
    if (!step?.drawCanvas) return;
    context.save();
    step.drawCanvas(context, t);
    context.restore();
  },
};

document.getElementById('btn-tutorial-next')?.addEventListener('click', () => {
  tutorialSystem.next();
});

document.getElementById('btn-tutorial-skip')?.addEventListener('click', () => {
  tutorialSystem.finish();
});

document.getElementById('btn-hud-tutorial')?.addEventListener('click', () => {
  if (state.paused) resumeGame();
  tutorialSystem.start();
  playChime(587.33, 0.12);
});

// Interactive mouse & keyboard switch + pruning controls
const switchButtons = document.querySelectorAll('.switch-btn');
const pruneStatusBadge = document.getElementById('prune-status-badge');
const btnPruneSelected = document.getElementById('btn-prune-selected');
const btnRegrow = document.getElementById('btn-regrow');

const syncPruneUI = () => {
  const remaining = bonsaiCanopy.overgrownBranches.filter((b) => !b.pruned).length;
  if (pruneStatusBadge) {
    pruneStatusBadge.textContent =
      remaining > 0 ? `Obstacles: ${remaining} left` : 'All Routes Clear';
    pruneStatusBadge.classList.toggle('clear', remaining === 0);
  }
  if (btnPruneSelected) {
    btnPruneSelected.disabled = !bonsaiCanopy.selectedBranchId;
  }
  if (btnRegrow) {
    btnRegrow.hidden = remaining > 0;
  }
  syncObjectiveUI();
};

btnPruneSelected?.addEventListener('click', () => {
  if (bonsaiCanopy.selectedBranchId) {
    bonsaiCanopy.pruneBranch(bonsaiCanopy.selectedBranchId);
  }
});

btnRegrow?.addEventListener('click', () => {
  bonsaiCanopy.regrowAll();
});

const syncSwitchButtonsUI = () => {
  const activeSwitches = getSelectedLevel().activeSwitches || ['main', 'jade', 'amber', 'blossom'];
  for (const btn of switchButtons) {
    const id = btn.getAttribute('data-switch');
    const isEnabled = activeSwitches.includes(id);
    btn.hidden = !isEnabled;
    if (!isEnabled) continue;

    const sw = alembicMachine.switches.items.find((item) => item.id === id);
    if (!sw) continue;
    const isLocked = alembicMachine.empSystem.isSwitchLocked(id);
    btn.classList.toggle('active', sw.active && !isLocked);
    btn.classList.toggle('inactive', !sw.active && !isLocked);
    btn.classList.toggle('locked', isLocked);
    const label = btn.querySelector('.switch-state');
    if (label) {
      label.textContent = isLocked ? 'LOCKED' : (sw.active ? 'ACTIVE' : 'INACTIVE');
    }
  }
};

for (const btn of switchButtons) {
  btn.addEventListener('click', () => {
    const id = btn.getAttribute('data-switch');
    const sw = alembicMachine.switches.toggle(id);
    if (sw) {
      const idx = alembicMachine.switches.items.indexOf(sw);
      if (idx >= 0) alembicMachine.switches.focusedIndex = idx;
      playChime(sw.active ? 640 : 340, 0.12);
    }
  });
}

const getCanvasCoords = (event) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
  };
};

const findSwitchAt = (x, y) => {
  for (const sw of alembicMachine.switches.items) {
    if (Math.hypot(x - sw.x, y - sw.y) <= 16) {
      return sw;
    }
  }
  return null;
};

canvas.addEventListener('mousemove', (e) => {
  if (state.activeScreen !== 'play-screen') {
    alembicMachine.switches.hoveredId = null;
    bonsaiCanopy.hoveredBranchId = null;
    canvas.style.cursor = 'default';
    return;
  }
  const { x, y } = getCanvasCoords(e);
  const sw = findSwitchAt(x, y);
  const branch = sw ? null : bonsaiCanopy.findBranchAt(x, y);
  alembicMachine.switches.hoveredId = sw ? sw.id : null;
  bonsaiCanopy.hoveredBranchId = branch ? branch.id : null;
  canvas.style.cursor = sw || branch ? 'pointer' : 'default';
});

canvas.addEventListener('click', (e) => {
  if (state.activeScreen !== 'play-screen') return;
  const { x, y } = getCanvasCoords(e);
  const sw = findSwitchAt(x, y);
  if (sw) {
    const toggled = alembicMachine.switches.toggle(sw.id);
    const idx = alembicMachine.switches.items.indexOf(sw);
    if (idx >= 0) alembicMachine.switches.focusedIndex = idx;
    if (toggled) playChime(toggled.active ? 640 : 340, 0.12);
    return;
  }

  const branch = bonsaiCanopy.findBranchAt(x, y);
  if (branch) {
    if (bonsaiCanopy.selectedBranchId === branch.id) {
      bonsaiCanopy.pruneBranch(branch.id);
    } else {
      bonsaiCanopy.selectBranch(branch.id);
      playChime(540, 0.08);
    }
  } else if (bonsaiCanopy.selectedBranchId) {
    bonsaiCanopy.selectBranch(null);
  }
});

window.addEventListener('keydown', (e) => {
  if (state.activeScreen !== 'play-screen') return;

  if (e.key === 'p' || e.key === 'P') {
    if (bonsaiCanopy.selectedBranchId) {
      bonsaiCanopy.pruneBranch(bonsaiCanopy.selectedBranchId);
    } else {
      const next = bonsaiCanopy.overgrownBranches.find((b) => !b.pruned);
      if (next) {
        bonsaiCanopy.selectBranch(next.id);
        playChime(540, 0.08);
      }
    }
    return;
  }

  const byKey = alembicMachine.switches.items.find((item) => item.key === e.key);
  if (byKey) {
    const toggled = alembicMachine.switches.toggle(byKey.id);
    const idx = alembicMachine.switches.items.indexOf(byKey);
    if (idx >= 0) alembicMachine.switches.focusedIndex = idx;
    if (toggled) playChime(toggled.active ? 640 : 340, 0.12);
    return;
  }

  const total = alembicMachine.switches.items.length;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    alembicMachine.switches.focusedIndex = (alembicMachine.switches.focusedIndex + 1) % total;
    playChime(480, 0.06);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    alembicMachine.switches.focusedIndex = (alembicMachine.switches.focusedIndex - 1 + total) % total;
    playChime(480, 0.06);
  } else if (e.key === ' ' || e.key === 'Enter') {
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault();
    const target = alembicMachine.switches.items[alembicMachine.switches.focusedIndex];
    if (target) {
      const toggled = alembicMachine.switches.toggle(target.id);
      if (toggled) playChime(toggled.active ? 640 : 340, 0.12);
    }
  }
});

const flaskStatNodes = document.querySelectorAll('.flask-stat');
const harvestCompleteBadge = document.getElementById('harvest-complete-badge');
const overheatWarningBadge = document.getElementById('overheat-warning-badge');
const purityPercentEl = document.getElementById('purity-percent');
const purityCountsEl = document.getElementById('purity-counts');
const btnResetFlasks = document.getElementById('btn-reset-flasks');
const gameoverReasonEl = document.getElementById('gameover-reason');
const gameoverSummaryEl = document.getElementById('gameover-summary');

const triggerOverheatLoss = (flask) => {
  if (state.gameOver) return;
  state.gameOver = true;
  if (gameoverReasonEl) {
    gameoverReasonEl.textContent = `${flask.label} reached its critical temperature of ${flask.criticalTemp}°C!`;
  }
  const purity = alembicMachine.elixirPurity.getPurityPercent();
  if (gameoverSummaryEl) {
    const purityText = purity === null ? '--%' : `${purity}%`;
    gameoverSummaryEl.textContent = `Purity achieved: ${purityText}. Close switches 1–4 periodically to let active flasks cool down below ${flask.warningTemp}°C.`;
  }
  playChime(220, 0.28);
  showScreen('gameover-screen');
};

const empStatusBadge = document.getElementById('emp-status-badge');
const hudObjectiveEl = document.getElementById('hud-objective');
const pauseSummaryEl = document.getElementById('pause-summary');

const syncObjectiveUI = () => {
  if (!hudObjectiveEl) return;
  const remaining = bonsaiCanopy.overgrownBranches.filter((b) => !b.pruned).length;
  const totalPure = alembicMachine.outputFlasks.flasks.reduce((sum, f) => sum + f.currentAmount, 0);
  const totalReq = alembicMachine.outputFlasks.flasks.reduce((sum, f) => sum + f.requiredAmount, 0);

  if (remaining > 0) {
    hudObjectiveEl.textContent = `Objective: Prune ${remaining} knot${remaining > 1 ? 's' : ''} • Pure ${totalPure}/${totalReq}`;
    hudObjectiveEl.classList.remove('complete');
  } else if (totalPure < totalReq) {
    hudObjectiveEl.textContent = `Objective: Collect Pure Elixir (${totalPure}/${totalReq}) • Keep <100°C`;
    hudObjectiveEl.classList.remove('complete');
  } else {
    hudObjectiveEl.textContent = 'Objective Complete! All Pure Elixirs Harvested';
    hudObjectiveEl.classList.add('complete');
  }
};

const pauseGame = () => {
  if (state.activeScreen !== 'play-screen' || state.gameOver) return;
  state.paused = true;
  if (pauseSummaryEl) {
    const level = getSelectedLevel();
    const purity = alembicMachine.elixirPurity.getPurityPercent();
    const purityText = purity === null ? '--%' : `${purity}%`;
    pauseSummaryEl.textContent = `${level.id}. ${level.name} • Purity: ${purityText} • ${hudObjectiveEl?.textContent || ''}`;
  }
  playChime(440, 0.1);
  showScreen('pause-screen');
};

const resumeGame = () => {
  if (!state.paused) return;
  state.paused = false;
  playChime(587.33, 0.1);
  showScreen('play-screen');
};

document.getElementById('btn-hud-pause')?.addEventListener('click', pauseGame);
document.getElementById('btn-resume')?.addEventListener('click', resumeGame);
document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
  resetSanctuary();
  showScreen('play-screen');
});
document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
  state.paused = false;
  showScreen('menu-screen');
});

const completeReasonEl = document.getElementById('complete-reason');
const completeSummaryEl = document.getElementById('complete-summary');

const triggerLevelComplete = () => {
  if (state.levelComplete) return;
  state.levelComplete = true;
  const level = getSelectedLevel();
  const purity = alembicMachine.elixirPurity.getPurityPercent();
  const purityText = purity === null ? '100%' : `${purity}%`;
  if (completeReasonEl) {
    completeReasonEl.textContent = `${level.id}. ${level.name} — Pure elixir objective achieved!`;
  }
  if (completeSummaryEl) {
    completeSummaryEl.textContent = `Final Purity: ${purityText}. Ready to advance to the next sanctuary.`;
  }
  playChime(987.77, 0.25);
  showScreen('level-complete-screen');
};

document.getElementById('btn-complete-next')?.addEventListener('click', () => {
  const nextId = state.selectedLevelId < LEVELS.length ? state.selectedLevelId + 1 : 1;
  state.selectedLevelId = nextId;
  saveState();
  resetSanctuary();
  showScreen('play-screen');
});

document.getElementById('btn-complete-replay')?.addEventListener('click', () => {
  resetSanctuary();
  showScreen('play-screen');
});

document.getElementById('btn-complete-menu')?.addEventListener('click', () => {
  resetSanctuary();
  showScreen('menu-screen');
});

const syncEmpUI = () => {
  if (!empStatusBadge) return;
  const level = getSelectedLevel();
  if (level.empEnabled === false) {
    empStatusBadge.textContent = 'EMP: OFF';
    empStatusBadge.classList.remove('locked');
    return;
  }
  const { lockedSwitchId, lockRemaining, timeUntilPulse } = alembicMachine.empSystem;
  if (lockedSwitchId && lockRemaining > 0) {
    const sw = alembicMachine.switches.items.find((item) => item.id === lockedSwitchId);
    const label = sw ? `${sw.key} ${sw.label}` : lockedSwitchId;
    empStatusBadge.textContent = `EMP LOCK [${label}]: ${Math.ceil(lockRemaining)}s`;
    empStatusBadge.classList.add('locked');
  } else {
    empStatusBadge.textContent = `EMP: ${Math.max(1, Math.ceil(timeUntilPulse))}s`;
    empStatusBadge.classList.remove('locked');
  }
};

const resetSanctuary = () => {
  state.paused = false;
  state.gameOver = false;
  state.levelComplete = false;
  const level = getSelectedLevel();
  const reqs = level.requiredAmounts || { jade: 10, amber: 10, blossom: 8 };
  for (const flask of alembicMachine.outputFlasks.flasks) {
    flask.requiredAmount = reqs[flask.key] ?? 10;
  }
  alembicMachine.liquidDroplets.items = [];
  alembicMachine.condensationChamber.chamberDroplets = [];
  for (const sw of alembicMachine.switches.items) {
    sw.active = true;
  }
  alembicMachine.empSystem.reset();
  bonsaiCanopy.regrowAll();
  alembicMachine.outputFlasks.resetAll();
  syncSwitchButtonsUI();
};

document.getElementById('btn-gameover-retry')?.addEventListener('click', () => {
  resetSanctuary();
  showScreen('play-screen');
});

document.getElementById('btn-gameover-menu')?.addEventListener('click', () => {
  resetSanctuary();
  showScreen('menu-screen');
});

const syncCollectionUI = () => {
  const activeFlasks = getSelectedLevel().activeFlasks || ['jade', 'amber', 'blossom'];
  let allComplete = true;
  let anyOverheating = false;

  for (const stat of flaskStatNodes) {
    const key = stat.getAttribute('data-flask');
    const isEnabled = activeFlasks.includes(key);
    stat.hidden = !isEnabled;
    if (!isEnabled) continue;

    const flask = alembicMachine.outputFlasks.flasks.find((f) => f.key === key);
    if (!flask) continue;

    const isDone = flask.currentAmount >= flask.requiredAmount;
    if (!isDone) allComplete = false;

    const isHot = flask.temp >= flask.warningTemp;
    const isCrit = flask.temp >= 90;
    if (isHot) anyOverheating = true;

    stat.classList.toggle('complete', isDone);
    stat.classList.toggle('hot', isHot && !isCrit);
    stat.classList.toggle('critical', isCrit);

    const countEl = stat.querySelector('.flask-count');
    if (countEl) {
      countEl.textContent = `${flask.currentAmount}/${flask.requiredAmount}`;
    }
    const fillEl = stat.querySelector('.flask-fill');
    if (fillEl) {
      const pct = Math.min(100, (flask.currentAmount / flask.requiredAmount) * 100);
      fillEl.style.width = `${pct.toFixed(0)}%`;
    }
    const tempEl = stat.querySelector('.flask-temp');
    if (tempEl) {
      tempEl.textContent = `${Math.round(flask.temp)}°C`;
    }
  }

  const purity = alembicMachine.elixirPurity.getPurityPercent();
  if (purityPercentEl) {
    purityPercentEl.textContent = purity === null ? '--%' : `${purity}%`;
    purityPercentEl.classList.toggle('warn', purity !== null && purity < 80 && purity >= 50);
    purityPercentEl.classList.toggle('impure', purity !== null && purity < 50);
  }
  if (purityCountsEl) {
    const { pureCount, impureCount } = alembicMachine.elixirPurity;
    purityCountsEl.textContent = `${pureCount}P / ${impureCount}I`;
  }

  if (overheatWarningBadge) {
    overheatWarningBadge.hidden = !anyOverheating;
  }
  if (harvestCompleteBadge) {
    harvestCompleteBadge.hidden = !allComplete;
  }
  syncObjectiveUI();
};

btnResetFlasks?.addEventListener('click', () => {
  alembicMachine.outputFlasks.resetAll();
});

resetSanctuary();
syncObjectiveUI();

const drawAtmosphere = (context, t, dt) => {
  if (!state.settings.particles) return;

  for (const fly of fireflies) {
    const x = fly.x + Math.sin(t * fly.speed + fly.phase) * fly.driftX;
    const y = fly.y + Math.cos(t * fly.speed * 0.8 + fly.phase) * fly.driftY;
    const alpha = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 + fly.phase));

    context.fillStyle = `rgba(202, 238, 168, ${alpha.toFixed(3)})`;
    context.beginPath();
    context.arc(x, y, fly.radius, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = 'rgba(242, 198, 212, 0.5)';
  for (const petal of petals) {
    petal.y += petal.fallSpeed * dt;
    if (petal.y > LOGICAL_HEIGHT + 12) {
      petal.y = -12;
    }
    const swayX = petal.x + Math.sin(t * 1.1 + petal.swayPhase) * 20;
    context.save();
    context.translate(swayX, petal.y);
    context.rotate(t * 0.7 + petal.swayPhase);
    context.beginPath();
    context.ellipse(0, 0, petal.size, petal.size * 0.55, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
};

const render = (t, dt) => {
  const level = getSelectedLevel();
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  drawSkyAndMoon(ctx, t, level);
  drawDistantGarden(ctx, t);
  drawGardenPlatformsAndPond(ctx, t);
  drawStonePaths(ctx);

  // Left: Miniature Sakura Blossom Bonsai
  drawBonsaiTree(
    ctx,
    {
      x: 215,
      y: 482,
      scale: 0.72,
      potColor: '#3a2c2b',
      potRimColor: '#4f3c3a',
      trunkColor: '#4b3730',
      swayOffset: 0.5,
      pads: [
        { x: -102, y: -194, rx: 56, ry: 24, color: '#9e536b' },
        { x: 108, y: -218, rx: 60, ry: 26, color: '#b5627c' },
        { x: 8, y: -248, rx: 82, ry: 34, color: '#c7748e' },
        { x: -34, y: -232, rx: 46, ry: 20, color: '#df92a8' },
      ],
    },
    t
  );

  // Centerpiece: Ancient Pine Bonsai on Wooden Deck
  drawBonsaiTree(
    ctx,
    {
      x: 525,
      y: 503,
      scale: 0.96,
      potColor: '#25312e',
      potRimColor: '#354540',
      trunkColor: '#47362a',
      swayOffset: 1.8,
      pads: [
        { x: -108, y: -194, rx: 62, ry: 24, color: '#1b3829' },
        { x: 112, y: -222, rx: 66, ry: 26, color: '#1f402f' },
        { x: 6, y: -252, rx: 88, ry: 34, color: '#244a36' },
        { x: -38, y: -234, rx: 50, ry: 22, color: '#2e5c44' },
      ],
    },
    t
  );

  // Right: Cascade Juniper Bonsai on Stone Ledge
  drawBonsaiTree(
    ctx,
    {
      x: 1065,
      y: 470,
      scale: 0.68,
      potColor: '#2b3238',
      potRimColor: '#3b444c',
      trunkColor: '#42352b',
      swayOffset: 3.1,
      pads: [
        { x: -100, y: -190, rx: 58, ry: 24, color: '#1f4034' },
        { x: 104, y: -214, rx: 54, ry: 22, color: '#264d3e' },
        { x: 4, y: -242, rx: 78, ry: 32, color: '#2b5847' },
        { x: -30, y: -224, rx: 44, ry: 18, color: '#346854' },
      ],
    },
    t
  );

  drawDecorativeElements(ctx, t);
  drawAlembicMachine(ctx, t, dt);
  drawAtmosphere(ctx, t, dt);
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
