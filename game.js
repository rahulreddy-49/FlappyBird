/**
 * WingRush - Core Game Engine
 * Features responsive canvas scaling, parallax scrolling backgrounds, physics,
 * particles, collision checks, score progression, and local storage integration.
 */

// --- Constants & Config ---
const BASE_WORLD_WIDTH = 450;
let V_WIDTH = BASE_WORLD_WIDTH;
const V_HEIGHT = 800;
const GROUND_HEIGHT = 90;
const MAX_CANVAS_DPR = 2;
const MAX_HISTORY_RECORDS = 500;
const CODENAME_PATTERN = /^[A-Z0-9]{2,12}$/;
const KINGFISHER_FRAME_WIDTH = 384;
const KINGFISHER_FRAME_HEIGHT = 384;
const KINGFISHER_FRAME_COLUMNS = 4;
const KINGFISHER_FRAME_COUNT = 8;
const KINGFISHER_FRAME_DURATION_MS = 120;
const GAME_FRAME_DURATION_MS = 1000 / 60;
const COASTAL_ASSET_DEFINITIONS = {
  skyLandscape: { path: '/assets/coastal/sky-landscape.webp', width: 2560, height: 1024, orientation: 'landscape' },
  skyPortrait: { path: '/assets/coastal/sky-portrait.webp', width: 1024, height: 1365, orientation: 'portrait' },
  clouds: { path: '/assets/coastal/clouds.webp', width: 2560, height: 1024 },
  cliffsLandscape: { path: '/assets/coastal/cliffs-landscape.webp', width: 2560, height: 1024, orientation: 'landscape' },
  cliffsPortrait: { path: '/assets/coastal/cliffs-portrait.webp', width: 1024, height: 1365, orientation: 'portrait' },
  lighthouse: { path: '/assets/coastal/lighthouse.webp', width: 512, height: 768 },
  oceanBase: { path: '/assets/coastal/ocean-base.webp', width: 2560, height: 640 },
  oceanWaves: { path: '/assets/coastal/ocean-waves.webp', width: 2560, height: 640 },
  rocksLandscape: { path: '/assets/coastal/rocks-landscape.webp', width: 2560, height: 512, orientation: 'landscape' },
  rocksPortrait: { path: '/assets/coastal/rocks-portrait.webp', width: 1024, height: 683, orientation: 'portrait' },
  vegetation: { path: '/assets/coastal/vegetation.webp', width: 2048, height: 512 },
  pillarSurface: { path: '/assets/coastal/pillar-stone-surface.webp', width: 512, height: 1024 },
  pillarCaps: { path: '/assets/coastal/pillar-caps.webp', width: 1024, height: 288 }
};

const kingfisherSprite = {
  image: null,
  state: 'idle'
};

function loadKingfisherSprite() {
  if (kingfisherSprite.state !== 'idle') return;

  kingfisherSprite.state = 'loading';
  const image = new Image();
  kingfisherSprite.image = image;
  image.onload = () => {
    if (
      image.naturalWidth !== KINGFISHER_FRAME_WIDTH * KINGFISHER_FRAME_COLUMNS ||
      image.naturalHeight !== KINGFISHER_FRAME_HEIGHT * 2
    ) {
      kingfisherSprite.state = 'failed';
      console.warn('Kingfisher sprite has unexpected dimensions; using procedural bird rendering.');
      return;
    }

    kingfisherSprite.state = 'ready';
  };
  image.onerror = () => {
    kingfisherSprite.state = 'failed';
    console.warn('Kingfisher sprite failed to load; using procedural bird rendering.');
  };
  image.src = '/assets/wingrush_kingfisher_spritesheet.png';
}

function createCoastalImageRegistry() {
  return Object.entries(COASTAL_ASSET_DEFINITIONS).reduce((registry, [key, definition]) => {
    registry[key] = { ...definition, image: null, state: 'idle' };
    return registry;
  }, {});
}

function loadCoastalImage(asset) {
  if (!asset || asset.state !== 'idle') return;

  asset.state = 'loading';
  const image = new Image();
  asset.image = image;
  image.decoding = 'async';
  image.onload = () => {
    if (asset.image !== image) return;
    if (image.naturalWidth !== asset.width || image.naturalHeight !== asset.height) {
      asset.state = 'failed';
      console.warn(`Coastal asset has unexpected dimensions; using procedural fallback.`);
      return;
    }

    if (asset.path === '/assets/coastal/pillar-stone-surface.webp') {
      // Cache a 2x-DPR scaled tile (150x300) for crisp 75x150 pillar draws without resampling 512x1024 every strip.
      asset.scaledTile = createCanvasAsset(150, 300, (ctx, width, height) => {
        ctx.drawImage(image, 0, 0, width, height);
      });
    }
    asset.state = 'ready';
  };
  image.onerror = () => {
    if (asset.image !== image) return;
    asset.state = 'failed';
    console.warn('Coastal asset failed to load; using procedural fallback.');
  };
  image.src = asset.path;
}

function releaseCoastalImage(asset) {
  if (!asset || !asset.image) return;

  asset.image.onload = null;
  asset.image.onerror = null;
  asset.image = null;
  asset.state = 'idle';
}

const STATES = {
  START: 'START',
  PLAYING: 'PLAYING',
  GAMEOVER: 'GAMEOVER'
};

function readStoredJson(storage, key) {
  if (!storage) return { found: false, valid: true, value: null };

  try {
    const raw = storage.getItem(key);
    if (raw === null) return { found: false, valid: true, value: null };
    return { found: true, valid: true, value: JSON.parse(raw) };
  } catch (error) {
    console.warn(`Unable to read stored ${key} data:`, error);
    return { found: true, valid: false, value: null };
  }
}

function readStoredString(storage, key) {
  if (!storage) return null;

  try {
    return storage.getItem(key);
  } catch (error) {
    console.warn(`Unable to read stored ${key} data:`, error);
    return null;
  }
}

function isNonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function normalizePilots(value) {
  if (!Array.isArray(value)) return { pilots: [], changed: value !== null };

  let changed = false;
  const names = new Set();
  const pilots = [];

  value.forEach(pilot => {
    if (
      !pilot ||
      typeof pilot !== 'object' ||
      Array.isArray(pilot) ||
      typeof pilot.name !== 'string' ||
      !CODENAME_PATTERN.test(pilot.name) ||
      names.has(pilot.name)
    ) {
      changed = true;
      return;
    }

    const normalized = {
      name: pilot.name,
      bestScore: isNonNegativeInteger(pilot.bestScore) ? pilot.bestScore : 0,
      gamesPlayed: isNonNegativeInteger(pilot.gamesPlayed) ? pilot.gamesPlayed : 0,
      totalScore: isNonNegativeInteger(pilot.totalScore) ? pilot.totalScore : 0
    };

    if (
      normalized.bestScore !== pilot.bestScore ||
      normalized.gamesPlayed !== pilot.gamesPlayed ||
      normalized.totalScore !== pilot.totalScore
    ) {
      changed = true;
    }

    names.add(normalized.name);
    pilots.push(normalized);
  });

  return { pilots, changed };
}

function normalizeHistory(value) {
  if (!Array.isArray(value)) return { history: [], changed: value !== null };

  let changed = false;
  const history = value.filter(run => {
    const valid = run &&
      typeof run === 'object' &&
      !Array.isArray(run) &&
      typeof run.pilot === 'string' &&
      CODENAME_PATTERN.test(run.pilot) &&
      isNonNegativeInteger(run.score) &&
      Number.isSafeInteger(run.timestamp) &&
      run.timestamp > 0;
    if (!valid) changed = true;
    return valid;
  });

  if (history.length > MAX_HISTORY_RECORDS) {
    history.splice(0, history.length - MAX_HISTORY_RECORDS);
    changed = true;
  }

  return { history, changed };
}

function isQuotaExceededError(error) {
  return error &&
    (error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22 ||
      error.code === 1014);
}

class Particle {
  constructor(x, y, color, speedX, speedY, size, maxLife, shape = 'circle') {
    this.x = x;
    this.y = y;
    this.color = color;
    this.vx = speedX;
    this.vy = speedY;
    this.size = size;
    this.maxLife = maxLife;
    this.life = maxLife;
    this.alpha = 1;
    this.shape = shape;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    this.alpha = Math.max(0, this.life / this.maxLife);
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    ctx.fillStyle = this.color;
    if (this.shape === 'feather') {
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.atan2(this.vy, this.vx) + Math.PI / 2);
      ctx.strokeStyle = this.color;
      ctx.lineWidth = Math.max(1, this.size * 0.35);
      ctx.beginPath();
      ctx.moveTo(0, -this.size * 2);
      ctx.quadraticCurveTo(this.size, 0, 0, this.size * 2);
      ctx.quadraticCurveTo(-this.size * 0.45, 0, 0, -this.size * 2);
      ctx.moveTo(0, -this.size);
      ctx.lineTo(this.size * 0.6, -this.size * 0.2);
      ctx.moveTo(0, 0);
      ctx.lineTo(-this.size * 0.55, this.size * 0.65);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

class ParallaxLayer {
  constructor(speed, image, assetKey, width, height, y = 0, mirror = true) {
    this.speed = speed;
    this.x = 0;
    this.fallbackImage = image;
    this.assetKey = assetKey;
    this.width = width;
    this.height = height;
    this.y = y;
    this.originX = 0;
    this.mirror = mirror;
  }

  update(dt, gameSpeed) {
    this.x -= this.speed * gameSpeed * dt;
    this.x = ((this.x % this.width) + this.width) % this.width;
  }

  setWidth(width) {
    if (this.width > 0) this.x = this.x / this.width * width;
    this.width = width;
  }

  setOrigin(originX) {
    this.originX = originX;
  }

  draw(ctx, image = this.fallbackImage) {
    if (!image) return;
    const startX = this.originX + this.x - this.width;
    let tileIndex = Math.floor((startX - this.originX) / this.width);
    for (let x = startX; x < V_WIDTH; x += this.width, tileIndex++) {
      if (this.mirror && Math.abs(tileIndex % 2) === 1) {
        ctx.save();
        ctx.translate(x + this.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(image, 0, this.y, this.width, this.height);
        ctx.restore();
      } else {
        ctx.drawImage(image, x, this.y, this.width, this.height);
      }
    }
  }
}

class Bird {
  constructor() {
    this.x = V_WIDTH * 120 / BASE_WORLD_WIDTH;
    this.y = V_HEIGHT / 2 - 50;
    this.radius = 18;
    this.velocity = 0;
    this.gravity = 0.44;
    this.jumpForce = -7.6;
    this.terminalVelocity = 11;
    this.rotation = 0;
    this.targetRotation = 0;
    
    // Wing animation
    this.wingAngle = 0;
    this.wingDirection = 1;
    this.wingSpeed = 0.28;

    // Thruster state
    this.thrustActive = 0; // frame count
    this.glowTimer = 0;
    this.spriteFrame = 0;
    this.spriteFrameElapsed = 0;
  }

  flap() {
    this.velocity = this.jumpForce;
    this.targetRotation = -0.5; // Rotate upward
    this.thrustActive = 12; // active thrust frames
    window.gameAudio.playFlap();
  }

  update(dt) {
    // Gravity
    this.velocity = Math.min(this.terminalVelocity, this.velocity + this.gravity * dt);
    this.y += this.velocity * dt;

    if (this.y < this.radius) {
      this.y = this.radius;
      this.velocity = 0;
    }

    if (this.thrustActive > 0) {
      this.thrustActive -= dt;
    }

    this.glowTimer += 0.15 * dt;

    // Nose direction
    if (this.velocity > 3) {
      this.targetRotation = Math.min(Math.PI / 3, this.targetRotation + 0.08 * dt);
    } else {
      this.targetRotation = Math.max(-Math.PI / 6, this.targetRotation - 0.04 * dt);
    }
    this.rotation += (this.targetRotation - this.rotation) * 0.18 * dt;

    // Wing oscillation
    this.wingAngle += this.wingSpeed * this.wingDirection * dt;
    if (Math.abs(this.wingAngle) > 0.55) {
      this.wingDirection *= -1;
    }

    this.spriteFrameElapsed += dt * GAME_FRAME_DURATION_MS;
    while (this.spriteFrameElapsed >= KINGFISHER_FRAME_DURATION_MS) {
      this.spriteFrameElapsed -= KINGFISHER_FRAME_DURATION_MS;
      this.spriteFrame = (this.spriteFrame + 1) % KINGFISHER_FRAME_COUNT;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    if (kingfisherSprite.state === 'ready') {
      const sourceX = (this.spriteFrame % KINGFISHER_FRAME_COLUMNS) * KINGFISHER_FRAME_WIDTH;
      const sourceY = Math.floor(this.spriteFrame / KINGFISHER_FRAME_COLUMNS) * KINGFISHER_FRAME_HEIGHT;
      ctx.drawImage(
        kingfisherSprite.image,
        sourceX,
        sourceY,
        KINGFISHER_FRAME_WIDTH,
        KINGFISHER_FRAME_HEIGHT,
        -45,
        -45,
        90,
        90
      );
      ctx.restore();
      return;
    }

    // Procedural kingfisher fallback when the atlas is unavailable.
    const isThrusting = this.thrustActive > 0;
    ctx.save();
    ctx.scale(1.35, 1.35);

    const bodyGrad = ctx.createLinearGradient(-24, -10, 22, 12);
    bodyGrad.addColorStop(0, '#143e55');
    bodyGrad.addColorStop(0.52, '#278b9b');
    bodyGrad.addColorStop(0.76, '#d7e4dc');
    bodyGrad.addColorStop(1, '#8e6346');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-20, -8);
    ctx.quadraticCurveTo(-4, -17, 8, -8);
    ctx.lineTo(23, -2);
    ctx.lineTo(9, 3);
    ctx.quadraticCurveTo(-3, 11, -18, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d7a950';
    ctx.beginPath();
    ctx.moveTo(15, -4);
    ctx.lineTo(31, -1);
    ctx.lineTo(15, 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f2eee2';
    ctx.beginPath();
    ctx.ellipse(6, -7, 7, 3.2, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#bd7650';
    ctx.beginPath();
    ctx.ellipse(-6, 4, 12, 3.2, 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(-5, -2);
    ctx.rotate(this.wingAngle * 0.8);
    const wingGrad = ctx.createLinearGradient(-4, -20, 7, 7);
    wingGrad.addColorStop(0, '#173f55');
    wingGrad.addColorStop(0.5, '#22899a');
    wingGrad.addColorStop(1, '#d99f55');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.quadraticCurveTo(-2, -11, 6, -21);
    ctx.quadraticCurveTo(13, -5, 5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#101b20';
    ctx.beginPath();
    ctx.arc(9, -8, 1.5, 0, Math.PI * 2);
    ctx.fill();

    if (isThrusting) {
      ctx.fillStyle = 'rgba(248, 224, 172, 0.75)';
      ctx.beginPath();
      ctx.ellipse(-23, 2, 5 + Math.sin(this.glowTimer * 2), 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }
}

function createCanvasAsset(width, height, draw) {
  const asset = document.createElement('canvas');
  asset.width = width;
  asset.height = height;
  draw(asset.getContext('2d'), width, height);
  return asset;
}

function createCoastalAssets() {
  const tileWidth = 900;
  const cache = {};
  const builders = {
    clouds: () => createCanvasAsset(tileWidth, V_HEIGHT, (ctx, width) => {
      const cloudGroups = [
        [75, 190, 135, 32], [300, 135, 170, 35], [575, 225, 175, 42],
        [820, 155, 150, 34], [160, 340, 115, 22], [450, 300, 145, 28],
        [715, 365, 130, 24]
      ];
      cloudGroups.forEach(([x, y, radiusX, radiusY], index) => {
        ctx.save();
        ctx.globalAlpha = index % 2 === 0 ? 0.3 : 0.2;
        ctx.filter = 'blur(12px)';
        const shade = ctx.createLinearGradient(0, y - radiusY, 0, y + radiusY);
        shade.addColorStop(0, 'rgba(255,244,220,0.72)');
        shade.addColorStop(0.65, 'rgba(233,211,183,0.62)');
        shade.addColorStop(1, 'rgba(166,151,143,0)');
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.ellipse(x - radiusX * 0.35, y + 4, radiusX * 0.5, radiusY * 0.8, 0, 0, Math.PI * 2);
        ctx.ellipse(x + radiusX * 0.3, y - 5, radiusX * 0.52, radiusY * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = 'rgba(255,247,229,0.7)';
      for (let x = 0; x < width; x += 95) {
        ctx.fillRect(x, 415 + (x % 3) * 7, 42, 1);
      }
      ctx.restore();
    }),

    ocean: () => createCanvasAsset(tileWidth, V_HEIGHT, (ctx, width, height) => {
      const horizon = 405;
      const water = ctx.createLinearGradient(0, horizon, 0, height);
      water.addColorStop(0, 'rgba(92,139,145,0.32)');
      water.addColorStop(0.3, 'rgba(44,103,114,0.56)');
      water.addColorStop(1, 'rgba(23,65,73,0.82)');
      ctx.fillStyle = water;
      ctx.fillRect(0, horizon, width, height - horizon);

      const haze = ctx.createLinearGradient(0, horizon - 45, 0, horizon + 65);
      haze.addColorStop(0, 'rgba(255,224,184,0)');
      haze.addColorStop(0.52, 'rgba(255,223,181,0.32)');
      haze.addColorStop(1, 'rgba(255,224,184,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizon - 45, width, 110);

      for (let row = 0; row < 38; row++) {
        const y = horizon + 22 + row * 9;
        const start = (row * 73) % width;
        ctx.strokeStyle = row % 4 === 0
          ? 'rgba(245,219,177,0.13)'
          : 'rgba(179,208,198,0.075)';
        ctx.lineWidth = row % 5 === 0 ? 1.5 : 1;
        ctx.beginPath();
        for (let x = -width; x <= width * 2; x += 90) {
          const waveX = x + start;
          ctx.moveTo(waveX, y + Math.sin((x + row) * 0.02) * 2);
          ctx.lineTo(waveX + 34 + (row % 3) * 12, y + Math.sin((x + row) * 0.02) * 2);
        }
        ctx.stroke();
      }
    }),

    distantCliffs: () => createCanvasAsset(tileWidth, V_HEIGHT, (ctx, width) => {
      const ridge = [
        [0, 592], [65, 557], [142, 575], [230, 510], [316, 548], [390, 526],
        [470, 570], [555, 500], [640, 535], [715, 515], [805, 564], [900, 520]
      ];
      const cliff = ctx.createLinearGradient(0, 485, 0, 710);
      cliff.addColorStop(0, '#566965');
      cliff.addColorStop(0.45, '#354b49');
      cliff.addColorStop(1, '#283d3b');
      ctx.fillStyle = cliff;
      ctx.beginPath();
      ctx.moveTo(0, 710);
      ridge.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(width, 710);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(218,194,156,0.19)';
      ctx.lineWidth = 3;
      for (let i = 1; i < ridge.length - 1; i++) {
        const [x, y] = ridge[i];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 24, y + 30);
        ctx.lineTo(x + 42, y + 52);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(202,194,164,0.25)';
      for (let x = 48; x < width; x += 128) {
        ctx.beginPath();
        ctx.ellipse(x, 650 + (x % 4) * 4, 38, 9, -0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }),

    foregroundCliffs: () => createCanvasAsset(tileWidth, V_HEIGHT, (ctx, width) => {
      const foreground = ctx.createLinearGradient(0, 575, 0, 725);
      foreground.addColorStop(0, 'rgba(105,98,76,0.72)');
      foreground.addColorStop(0.4, 'rgba(76,80,65,0.93)');
      foreground.addColorStop(1, '#38433a');
      ctx.fillStyle = foreground;
      ctx.beginPath();
      ctx.moveTo(0, 710);
      ctx.lineTo(0, 646);
      ctx.lineTo(90, 620);
      ctx.lineTo(160, 661);
      ctx.lineTo(260, 612);
      ctx.lineTo(350, 652);
      ctx.lineTo(460, 624);
      ctx.lineTo(560, 663);
      ctx.lineTo(670, 615);
      ctx.lineTo(770, 650);
      ctx.lineTo(width, 620);
      ctx.lineTo(width, 710);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(208,190,150,0.35)';
      for (let i = 0; i < 80; i++) {
        const x = (i * 137) % width;
        const y = 665 + ((i * 29) % 42);
        const size = 1 + (i % 4);
        ctx.fillRect(x, y, size * 2, size);
      }
    }),

    stone: () => createCanvasAsset(96, 160, (ctx, width, height) => {
      const texture = ctx.createLinearGradient(0, 0, width, 0);
      texture.addColorStop(0, '#625f55');
      texture.addColorStop(0.12, '#a89a7e');
      texture.addColorStop(0.38, '#c2b398');
      texture.addColorStop(0.7, '#887e6b');
      texture.addColorStop(1, '#514f48');
      ctx.fillStyle = texture;
      ctx.fillRect(0, 0, width, height);

      let seed = 8147;
      const random = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 190; i++) {
        const x = random() * width;
        const y = random() * height;
        const light = random() > 0.48;
        ctx.fillStyle = light ? 'rgba(239,224,194,0.12)' : 'rgba(37,39,34,0.16)';
        ctx.fillRect(x, y, 1 + random() * 8, 1 + random() * 3);
      }

      ctx.strokeStyle = 'rgba(50,49,43,0.3)';
      ctx.lineWidth = 1;
      [[19, 24, 26, 51, 21, 68], [67, 8, 60, 31, 74, 47], [38, 93, 46, 111, 35, 136]].forEach(points => {
        ctx.beginPath();
        ctx.moveTo(points[0], points[1]);
        ctx.lineTo(points[2], points[3]);
        ctx.lineTo(points[4], points[5]);
        ctx.stroke();
      });
    })
  };

  return {
    get(key) {
      if (!builders[key]) return null;
      if (!cache[key]) cache[key] = builders[key]();
      return cache[key];
    }
  };
}

class Obstacle {
  constructor(x, gapY, gapHeight, coastalAssets, coastalImages) {
    this.x = x;
    this.gapY = gapY;
    this.gapHeight = gapHeight;
    this.width = 75;
    this.passed = false;
    this.coastalAssets = coastalAssets;
    this.coastalImages = coastalImages;
  }

  update(dt, speed) {
    this.x -= speed * dt;
  }

  draw(ctx) {
    ctx.save();

    this._drawPillar(ctx, this.x, 0, this.width, this.gapY, true);
    const bottomHeight = V_HEIGHT - GROUND_HEIGHT - (this.gapY + this.gapHeight);
    this._drawPillar(ctx, this.x, this.gapY + this.gapHeight, this.width, bottomHeight, false);

    ctx.restore();
  }

  _drawPillar(ctx, x, y, width, height, isTop) {
    if (height <= 0) return;

    const capHeight = Math.min(24, height);
    const capWidth = width + 10;
    const capX = x - 5;
    const capY = isTop ? y + height - capHeight : y;

    ctx.save();
    ctx.fillStyle = 'rgba(28,32,29,0.28)';
    ctx.fillRect(x + 4, y + 2, width, height);
    ctx.fillStyle = '#847a68';
    ctx.fillRect(x, y, width, height);
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    const stoneAsset = this.coastalImages.pillarSurface;
    if (stoneAsset.state === 'ready') {
      const tile = stoneAsset.scaledTile || stoneAsset.image;
      for (let py = y; py < y + height; py += 150) {
        const sliceH = Math.min(150, y + height - py);
        if (sliceH < 150 && stoneAsset.scaledTile) {
          ctx.drawImage(tile, 0, 0, tile.width, Math.round(tile.height * (sliceH / 150)), x, py, width, sliceH);
        } else {
          ctx.drawImage(tile, x, py, width, sliceH);
        }
      }
    } else if (stoneAsset.state === 'failed') {
      const stoneFallback = this.coastalAssets.get('stone');
      if (stoneFallback) {
        for (let py = y; py < y + height; py += 160) {
          ctx.drawImage(stoneFallback, x, py, width, Math.min(160, y + height - py));
        }
      }
    }
    ctx.fillStyle = 'rgba(238,220,183,0.23)';
    ctx.fillRect(x + 5, y, 3, height);
    ctx.fillStyle = 'rgba(35,38,34,0.24)';
    ctx.fillRect(x + width - 7, y, 7, height);
    ctx.restore();

    const capAsset = this.coastalImages.pillarCaps;
    if (capAsset.state === 'ready') {
      ctx.drawImage(
        capAsset.image,
        isTop ? 0 : 512,
        0,
        512,
        144,
        capX,
        capY,
        capWidth,
        capHeight
      );
      return;
    }

    const capGradient = ctx.createLinearGradient(capX, capY, capX + capWidth, capY + capHeight);
    capGradient.addColorStop(0, '#716957');
    capGradient.addColorStop(0.25, '#b8aa8d');
    capGradient.addColorStop(0.72, '#998b72');
    capGradient.addColorStop(1, '#58574e');
    ctx.fillStyle = capGradient;
    ctx.fillRect(capX, capY, capWidth, capHeight);
    ctx.fillStyle = 'rgba(244,224,186,0.42)';
    ctx.fillRect(capX + 3, capY + (isTop ? capHeight - 5 : 2), capWidth - 6, 3);
    ctx.fillStyle = 'rgba(43,44,39,0.28)';
    ctx.fillRect(capX, isTop ? capY + capHeight - 2 : capY + capHeight - 3, capWidth, 3);
    ctx.strokeStyle = 'rgba(47,48,42,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(capX + 0.5, capY + 0.5, capWidth - 1, capHeight - 1);
  }

  collidesWith(bird) {
    const closestX = Math.max(this.x, Math.min(bird.x, this.x + this.width));
    
    // Top obstacle check
    const closestYTop = Math.max(0, Math.min(bird.y, this.gapY));
    const distXTop = bird.x - closestX;
    const distYTop = bird.y - closestYTop;
    const distanceTop = Math.sqrt(distXTop * distXTop + distYTop * distYTop);

    if (distanceTop < bird.radius - 2) {
      return true;
    }

    // Bottom obstacle check
    const closestYBottom = Math.max(this.gapY + this.gapHeight, Math.min(bird.y, V_HEIGHT - GROUND_HEIGHT));
    const distXBottom = bird.x - closestX;
    const distYBottom = bird.y - closestYBottom;
    const distanceBottom = Math.sqrt(distXBottom * distXBottom + distYBottom * distYBottom);

    if (distanceBottom < bird.radius - 2) {
      return true;
    }

    return false;
  }

}

// --- Main Game Class ---
class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    loadKingfisherSprite();
    
    // UI Elements
    this.startScreen = document.getElementById('start-screen');
    this.gameOverScreen = document.getElementById('game-over-screen');
    this.hud = document.getElementById('hud');
    this.playBtn = document.getElementById('play-btn');
    this.restartBtn = document.getElementById('restart-btn');
    this.muteBtn = document.getElementById('mute-btn');
    this.soundOnIcon = document.getElementById('sound-on-icon');
    this.soundOffIcon = document.getElementById('sound-off-icon');
    
    this.scoreText = document.getElementById('hud-score');
    this.bestText = document.getElementById('hud-best');
    this.goScoreText = document.getElementById('go-score');
    this.newHighScoreBanner = document.getElementById('new-high-score-banner');
    this.goComparisonText = document.getElementById('go-comparison');

    // Pilot Badge HUD
    this.hudPilotNameText = document.getElementById('hud-pilot-name');

    // Pilot Badge Start Screen
    this.startPilotNameText = document.getElementById('start-pilot-name');
    this.startPilotBestText = document.getElementById('start-pilot-best');
    this.startGlobalBestText = document.getElementById('start-global-best');
    // Pilot Badge Game Over Screen
    this.goPilotNameText = document.getElementById('go-pilot-name');
    this.goPilotBestText = document.getElementById('go-pilot-best');
    this.goGlobalBestText = document.getElementById('go-global-best');

    // Pilot Registry Elements
    this.pilotBtn = document.getElementById('pilot-registry-btn');
    this.goPilotBtn = document.getElementById('go-pilot-registry-btn');
    this.pilotScreen = document.getElementById('pilot-screen');
    this.pilotForm = document.getElementById('pilot-registration-form');
    this.pilotInput = document.getElementById('pilot-name-input');
    this.pilotList = document.getElementById('pilot-list');
    this.pilotCloseBtn = document.getElementById('pilot-close-btn');

    // Flight Logs Elements
    this.viewLogsBtn = document.getElementById('view-logs-btn');
    this.historyScreen = document.getElementById('history-screen');
    this.historyList = document.getElementById('history-list');
    this.historyCloseBtn = document.getElementById('history-close-btn');
    this.filterAllBtn = document.getElementById('filter-all-btn');
    this.filterPersonalBtn = document.getElementById('filter-personal-btn');
    this.summaryTotalRuns = document.getElementById('summary-total-runs');
    this.summaryAvgScore = document.getElementById('summary-avg-score');

    // Pause UI Elements
    this.pauseBtn = document.getElementById('pause-btn');
    this.resumeBtn = document.getElementById('resume-btn');
    this.pauseScreen = document.getElementById('pause-screen');

    // Settings UI Elements
    this.startSettingsBtn = document.getElementById('start-settings-btn');
    this.settingsScreen = document.getElementById('settings-screen');
    this.settingsSoundBtn = document.getElementById('settings-sound-btn');
    this.settingsCloseBtn = document.getElementById('settings-close-btn');

    // State Variables
    this.state = STATES.START;
    this.score = 0;
    this.isPaused = false;
    this.pilotReturnTarget = null;
    
    // Load Pilots, Active Pilot, and Game History
    this.pilots = [];
    this.activePilot = 'ACE';
    this.history = [];
    this.historyFilter = 'GLOBAL';
    let storage = null;
    try {
      storage = window.localStorage;
    } catch (error) {
      console.warn("localStorage is unavailable:", error);
    }

    const storedPilots = readStoredJson(storage, 'wingrush_pilots');
    const storedHistory = readStoredJson(storage, 'wingrush_history');
    const normalizedPilots = normalizePilots(storedPilots.value);
    const normalizedHistory = normalizeHistory(storedHistory.value);
    this.pilots = normalizedPilots.pilots;
    this.history = normalizedHistory.history;

    let needsSave = (
      (storedPilots.found && (!storedPilots.valid || !Array.isArray(storedPilots.value))) ||
      normalizedPilots.changed ||
      (storedHistory.found && (!storedHistory.valid || !Array.isArray(storedHistory.value))) ||
      normalizedHistory.changed
    );

    const storedActive = readStoredString(storage, 'wingrush_active_pilot');
    if (this.pilots.length === 0) {
      const oldBest = Number(readStoredString(storage, 'wingrush_best'));
      this.pilots.push({
        name: 'ACE',
        bestScore: isNonNegativeInteger(oldBest) ? oldBest : 0,
        gamesPlayed: 0,
        totalScore: 0
      });
      this.activePilot = 'ACE';
      needsSave = true;
    } else if (this.pilots.some(pilot => pilot.name === storedActive)) {
      this.activePilot = storedActive;
    } else {
      this.activePilot = this.pilots[0].name;
      needsSave = true;
    }

    const pilotsByName = new Map(this.pilots.map(pilot => [pilot.name, pilot]));
    this.history.forEach(run => {
      const pilot = pilotsByName.get(run.pilot);
      if (pilot && run.score > pilot.bestScore) {
        pilot.bestScore = run.score;
        needsSave = true;
      }
    });

    this.highScore = this.getGlobalBest();
    if (storage && needsSave) {
      this.saveData();
    }
    
    // Dynamic difficulty metrics
    this.gameSpeed = 3.0;
    this.obstacleSpacing = 280;

    // Game Feel Effects
    this.shakeTimer = 0;
    this.floatingTexts = [];
    this.foregroundDust = [];
    this.gameOverTime = 0;

    // Initialize airborne sea mist and sunlit dust.
    for (let i = 0; i < 24; i++) {
      this.foregroundDust.push({
        x: Math.random() * V_WIDTH,
        y: Math.random() * (V_HEIGHT - GROUND_HEIGHT),
        vx: -1.5 - Math.random() * 2,
        size: 1 + Math.random() * 3,
        color: Math.random() > 0.5 ? 'rgba(255, 240, 210, 0.3)' : 'rgba(218, 227, 213, 0.22)'
      });
    }

    // Entities
    this.bird = null;
    this.obstacles = [];
    this.particles = [];
    this.parallaxLayers = [];

    // Timing
    this.lastTime = 0;
    
    // Layout and sizing setup
    this.handleViewportChange = this.handleViewportChange.bind(this);
    window.addEventListener('resize', this.handleViewportChange, { passive: true });
    window.addEventListener('orientationchange', this.handleViewportChange, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.handleViewportChange, { passive: true });
    }
    this.handleViewportChange();
    this.coastalAssets = createCoastalAssets();
    this.coastalImages = createCoastalImageRegistry();
    this.initBackground();
    this.initEventListeners();
    this.updateLeaderboard();

    // Start Loop
    requestAnimationFrame((t) => this.loop(t));
  }

  setupCanvas() {
    const pixelRatio = Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_CANVAS_DPR);
    const width = Math.round(V_WIDTH * pixelRatio);
    const height = Math.round(V_HEIGHT * pixelRatio);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.ctx.setTransform(this.canvas.width / V_WIDTH, 0, 0, this.canvas.height / V_HEIGHT, 0, 0);
  }

  handleViewportChange() {
    const viewport = window.visualViewport;
    const width = viewport ? viewport.width : window.innerWidth;
    const height = viewport ? viewport.height : window.innerHeight;
    const bodyStyle = window.getComputedStyle(document.body);
    const safeWidth = Math.max(1, width - parseFloat(bodyStyle.paddingLeft) - parseFloat(bodyStyle.paddingRight));
    const safeHeight = Math.max(1, height - parseFloat(bodyStyle.paddingTop) - parseFloat(bodyStyle.paddingBottom));
    const rootStyle = document.documentElement.style;
    const appHeight = `${height}px`;
    const nextWorldWidth = safeWidth * V_HEIGHT / safeHeight;
    const horizontalShift = this.bird ? nextWorldWidth * 120 / BASE_WORLD_WIDTH - this.bird.x : 0;

    V_WIDTH = nextWorldWidth;

    if (rootStyle.getPropertyValue('--app-height') !== appHeight) {
      rootStyle.setProperty('--app-height', appHeight);
    }
    if (this.bird && Math.abs(horizontalShift) > 0.01) {
      this.bird.x += horizontalShift;
      this.obstacles.forEach(obstacle => { obstacle.x += horizontalShift; });
      this.particles.forEach(particle => { particle.x += horizontalShift; });
      this.foregroundDust.forEach(dust => { dust.x += horizontalShift; });
      this.floatingTexts.forEach(text => { text.x += horizontalShift; });
    }
    this.setupCanvas();
    if (this.coastalImages) {
      this.updateCoastalAssetOrientation(V_WIDTH >= V_HEIGHT ? 'landscape' : 'portrait');
      this.updateBackgroundOrigins();
    }
  }

  initBackground() {
    this.assetOrientation = V_WIDTH >= V_HEIGHT ? 'landscape' : 'portrait';
    const isLandscape = this.assetOrientation === 'landscape';
    this.cloudLayer = new ParallaxLayer(0.025, 'clouds', 'clouds', 2000, 800);
    this.oceanLayer = new ParallaxLayer(0.035, 'ocean', 'oceanBase', 2000, 500, 500, false);
    this.waveLayer = new ParallaxLayer(0.045, null, 'oceanWaves', 2000, 500, 500, false);
    this.cliffLayer = new ParallaxLayer(
      0.12,
      'distantCliffs',
      `cliffs${isLandscape ? 'Landscape' : 'Portrait'}`,
      isLandscape ? 2000 : 600,
      800
    );
    this.rockLayer = new ParallaxLayer(
      0.32,
      'foregroundCliffs',
      `rocks${isLandscape ? 'Landscape' : 'Portrait'}`,
      isLandscape ? 2000 : 600,
      400,
      520,
      false
    );
    this.vegetationLayer = new ParallaxLayer(0.34, null, 'vegetation', 1600, 400, 400);
    this.parallaxLayers = [
      this.cloudLayer,
      this.oceanLayer,
      this.waveLayer,
      this.cliffLayer,
      this.rockLayer,
      this.vegetationLayer
    ];
    this.updateBackgroundOrigins();
    this.loadCoastalAssetPack();
  }

  updateBackgroundOrigins() {
    this.parallaxLayers.forEach(layer => layer.setOrigin((V_WIDTH - layer.width) / 2));
  }

  loadCoastalAssetPack() {
    const suffix = this.assetOrientation === 'landscape' ? 'Landscape' : 'Portrait';
    [
      `sky${suffix}`,
      'clouds',
      `cliffs${suffix}`,
      'lighthouse',
      'oceanBase',
      'oceanWaves',
      `rocks${suffix}`,
      'vegetation',
      'pillarSurface',
      'pillarCaps'
    ].forEach(key => loadCoastalImage(this.coastalImages[key]));
  }

  updateCoastalAssetOrientation(orientation) {
    if (orientation === this.assetOrientation) return;

    this.assetOrientation = orientation;
    Object.values(this.coastalImages).forEach(asset => {
      if (asset.orientation && asset.orientation !== orientation) releaseCoastalImage(asset);
    });

    const isLandscape = orientation === 'landscape';
    this.cliffLayer.assetKey = `cliffs${isLandscape ? 'Landscape' : 'Portrait'}`;
    this.cliffLayer.setWidth(isLandscape ? 2000 : 600);
    this.rockLayer.assetKey = `rocks${isLandscape ? 'Landscape' : 'Portrait'}`;
    this.rockLayer.setWidth(isLandscape ? 2000 : 600);
    this.updateBackgroundOrigins();
    this.loadCoastalAssetPack();
  }

  drawEnvironmentLayer(layer) {
    const asset = this.coastalImages[layer.assetKey];
    if (asset && asset.state === 'ready') {
      layer.draw(this.ctx, asset.image);
    } else if (asset && asset.state === 'failed' && layer.fallbackImage) {
      layer.draw(this.ctx, this.coastalAssets.get(layer.fallbackImage));
    }
  }

  drawLighthouse() {
    const asset = this.coastalImages.lighthouse;
    const x = V_WIDTH * 0.72 - 80;
    const y = 300;
    if (asset.state === 'ready') {
      this.ctx.drawImage(asset.image, x, y, 160, 240);
      return;
    }

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(242,229,202,0.86)';
    this.ctx.fillRect(x + 59, y + 56, 42, 166);
    this.ctx.fillStyle = '#724b3b';
    this.ctx.fillRect(x + 53, y + 45, 54, 18);
    this.ctx.fillStyle = 'rgba(255,230,174,0.7)';
    this.ctx.fillRect(x + 66, y + 82, 8, 15);
    this.ctx.fillRect(x + 86, y + 82, 8, 15);
    this.ctx.fillStyle = '#8d7151';
    this.ctx.fillRect(x + 48, y + 218, 64, 12);
    this.ctx.restore();
  }

  initEventListeners() {
    const setInputMode = (mode) => {
      if (document.documentElement.dataset.inputMode !== mode) {
        document.documentElement.dataset.inputMode = mode;
      }
    };
    window.addEventListener('pointerdown', () => setInputMode('pointer'), { passive: true, capture: true });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') {
        setInputMode('keyboard');
      }
    }, { capture: true });

    const handleAction = (e) => {
      if (e) {
        if (e.type === 'keydown') {
          if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) {
            return;
          }
          if (e.code === 'KeyP') {
            e.preventDefault();
            if (!e.repeat) this.togglePause();
            return;
          }
          if (e.code !== 'Space') return;
          if (e.target.closest && e.target.closest('button')) return;
        }
        e.preventDefault();
      }

      if (this.isPaused) return;

      if (this.state === STATES.PLAYING) {
        this.bird.flap();
        // Emit speed trail particles
        for (let i = 0; i < 6; i++) {
          this.particles.push(new Particle(
            this.bird.x - 15,
            this.bird.y,
            Math.random() > 0.5 ? 'rgba(255,244,218,0.65)' : 'rgba(212,224,207,0.55)',
            -3.5 - Math.random() * 4,
            (Math.random() - 0.5) * 4,
            2 + Math.random() * 3,
            14 + Math.random() * 8
          ));
        }
      } else if (this.state === STATES.GAMEOVER) {
        if (Date.now() - this.gameOverTime > 750) {
          window.gameAudio.playClick();
          this.startGame();
        }
      }
    };

    window.addEventListener('keydown', handleAction);
    
    if (window.PointerEvent) {
      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.isPrimary && e.button === 0) {
          handleAction(e);
        }
      }, { passive: false });
    } else {
      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0) {
          handleAction(e);
        }
      });

      this.canvas.addEventListener('touchstart', (e) => {
        handleAction(e);
      }, { passive: false });
    }

    this.gameOverScreen.addEventListener('click', (e) => {
      if (this.state !== STATES.GAMEOVER || (e.target.closest && e.target.closest('button'))) {
        return;
      }
      if (Date.now() - this.gameOverTime <= 750) return;

      e.preventDefault();
      e.stopPropagation();
      window.gameAudio.playClick();
      this.startGame();
    });

    // UI Buttons
    this.playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.gameAudio.playClick();
      this.startGame();
    });

    this.restartBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.gameAudio.playClick();
      this.startGame();
    });

    // Pause UI triggers
    this.pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause();
    });

    this.resumeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePause();
    });

    // Settings UI triggers
    this.startSettingsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openSettings();
    });

    this.settingsCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSettings();
    });

    this.settingsSoundBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleSettingsSound();
    });

    // HUD Mute Button
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isMuted = window.gameAudio.toggleMute();
      if (isMuted) {
        this.muteBtn.classList.add('muted');
        this.soundOnIcon.classList.add('hidden');
        this.soundOffIcon.classList.remove('hidden');
      } else {
        this.muteBtn.classList.remove('muted');
        this.soundOnIcon.classList.remove('hidden');
        this.soundOffIcon.classList.add('hidden');
      }
    });

    // Pilot Registry Triggers
    this.pilotBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openPilotRegistry();
    });

    this.goPilotBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openPilotRegistry();
    });

    this.pilotCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closePilotRegistry();
    });

    this.pilotForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const newName = this.pilotInput.value.trim().toUpperCase();
      if (!newName) return;

      const alphaNumRegex = /^[A-Z0-9]{2,12}$/;
      if (!alphaNumRegex.test(newName)) {
        alert("REGISTRY DENIED\nCodename must be 2 to 12 letters/numbers only.");
        return;
      }

      const exists = this.pilots.some(p => p.name === newName);
      if (exists) {
        alert("REGISTRY DENIED\nCodename already exists in pilot database.");
        return;
      }

      this.registerPilot(newName);
    });

    // Flight Logs Triggers
    this.viewLogsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openHistory();
    });

    this.historyCloseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeHistory();
    });

    this.filterAllBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleHistoryFilter('GLOBAL');
    });

    this.filterPersonalBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleHistoryFilter('PERSONAL');
    });
  }

  togglePause() {
    if (this.state !== STATES.PLAYING) return;
    this.isPaused = !this.isPaused;
    
    if (this.isPaused) {
      this.pauseScreen.classList.remove('hidden');
      this.resumeBtn.focus();
      this.pauseBtn.setAttribute('aria-label', 'Resume Game');
    } else {
      this.pauseScreen.classList.add('hidden');
      this.canvas.focus();
      this.pauseBtn.setAttribute('aria-label', 'Pause Game');
    }
    this.pauseBtn.setAttribute('aria-pressed', String(this.isPaused));
    window.gameAudio.playClick();
  }

  openSettings() {
    if (this.state !== STATES.START) return;
    this.updateSettingsToggle();
    this.settingsScreen.classList.remove('hidden');
    this.settingsSoundBtn.focus();
    window.gameAudio.playClick();
  }

  closeSettings() {
    this.settingsScreen.classList.add('hidden');
    this.startSettingsBtn.focus();
    window.gameAudio.playClick();
  }

  toggleSettingsSound() {
    const isMuted = window.gameAudio.toggleMute();
    this.updateSettingsToggle();
    
    if (isMuted) {
      this.muteBtn.classList.add('muted');
      this.soundOnIcon.classList.add('hidden');
      this.soundOffIcon.classList.remove('hidden');
    } else {
      this.muteBtn.classList.remove('muted');
      this.soundOnIcon.classList.remove('hidden');
      this.soundOffIcon.classList.add('hidden');
    }
    this.muteBtn.setAttribute('aria-pressed', String(isMuted));
    this.updateSettingsToggle();
    window.gameAudio.playClick();
  }

  updateSettingsToggle() {
    const isMuted = window.gameAudio.isMuted;
    if (isMuted) {
      this.settingsSoundBtn.innerText = "OFF";
      this.settingsSoundBtn.classList.add('off');
    } else {
      this.settingsSoundBtn.innerText = "ON";
      this.settingsSoundBtn.classList.remove('off');
    }
    this.settingsSoundBtn.setAttribute('aria-pressed', String(!isMuted));
  }

  updateLeaderboard() {
    const active = this.getActivePilotObj();
    const globalBest = this.getGlobalBest();

    if (this.startPilotNameText) this.startPilotNameText.innerText = this.activePilot;
    if (this.startPilotBestText) this.startPilotBestText.innerText = active ? active.bestScore : 0;
    if (this.startGlobalBestText) this.startGlobalBestText.innerText = globalBest;
    if (this.hudPilotNameText) this.hudPilotNameText.innerText = this.activePilot;
    if (this.bestText) this.bestText.innerText = active ? active.bestScore : 0;

    if (this.goPilotNameText) this.goPilotNameText.innerText = this.activePilot;
    if (this.goPilotBestText) this.goPilotBestText.innerText = active ? active.bestScore : 0;
    if (this.goGlobalBestText) this.goGlobalBestText.innerText = globalBest;
  }

  startGame() {
    window.gameAudio.init();
    window.gameAudio.playStart();
    
    // Reset state
    this.bird = new Bird();
    this.obstacles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.score = 0;
    
    // Reset difficulty
    this.gameSpeed = 3.0;
    this.obstacleSpacing = 280;
    this.isPaused = false;
    
    this.scoreText.innerText = '0';
    this.newHighScoreBanner.classList.add('hidden');
    this.shakeTimer = 0;

    this.state = STATES.PLAYING;

    // UI transition
    this.startScreen.classList.add('hidden');
    this.gameOverScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.canvas.focus();
  }

  triggerGameOver() {
    this.state = STATES.GAMEOVER;
    this.shakeTimer = 25; // Trigger heavy screen shake
    this.gameOverTime = Date.now();
    
    // Save Run History Record
    this.history.push({
      pilot: this.activePilot,
      score: this.score,
      timestamp: Date.now()
    });
    if (this.history.length > MAX_HISTORY_RECORDS) {
      this.history = this.history.slice(-MAX_HISTORY_RECORDS);
    }

    // Update pilot stats
    const active = this.getActivePilotObj();
    let isNewPersonalBest = false;
    let isNewGlobalRecord = false;

    if (active) {
      active.gamesPlayed++;
      active.totalScore += this.score;
      if (this.score > active.bestScore) {
        active.bestScore = this.score;
        isNewPersonalBest = true;
      }
    }

    // Check if new global runway record
    if (this.score > this.highScore) {
      isNewGlobalRecord = true;
    }

    // Save and sync updated leaderboard
    this.saveData();
    this.updateLeaderboard();

    // Sound rewards
    if (isNewGlobalRecord || isNewPersonalBest) {
      window.gameAudio.playHighScore();
    } else {
      window.gameAudio.playCollision();
    }

    // Kick up a soft spray of warm stone dust on impact.
    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 9;
      this.particles.push(new Particle(
        this.bird.x,
        this.bird.y,
        i % 3 === 0 ? 'rgba(227,204,163,0.9)' : (i % 3 === 1 ? 'rgba(173,184,158,0.8)' : 'rgba(246,229,197,0.9)'),
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        3 + Math.random() * 4,
        28 + Math.random() * 22
      ));
    }
    for (let i = 0; i < 6; i++) {
      this.particles.push(new Particle(
        this.bird.x,
        this.bird.y,
        i % 2 === 0 ? 'rgba(32,85,101,0.9)' : 'rgba(227,204,163,0.9)',
        (i - 2.5) * 1.4,
        -3 - (i % 3),
        3,
        34,
        'feather'
      ));
    }

    // Populate Game Over Overlay
    this.goScoreText.innerText = this.score;
    this.goPilotNameText.innerText = this.activePilot;
    this.goPilotBestText.innerText = active ? active.bestScore : 0;
    this.goGlobalBestText.innerText = this.highScore;
    
    if (isNewGlobalRecord) {
      this.newHighScoreBanner.innerHTML = "<span>NEW RUNWAY RECORD!</span>";
      this.newHighScoreBanner.classList.remove('hidden');
      this.goComparisonText.innerHTML = "🏆 GLOBAL RECORD CONQUERED! YOU ARE THE SKY KING!";
    } else if (isNewPersonalBest) {
      this.newHighScoreBanner.innerHTML = "<span>NEW PILOT BEST!</span>";
      this.newHighScoreBanner.classList.remove('hidden');
      this.goComparisonText.innerHTML = `🎖️ Codename <span class="highlight-score">${this.activePilot}</span> set a new personal record!`;
    } else {
      this.newHighScoreBanner.classList.add('hidden');
      if (this.score === 0 && (active ? active.bestScore : 0) === 0) {
        this.goComparisonText.innerHTML = "Dodge the stone pillars to log flight history.";
      } else {
        const activeBest = active ? active.bestScore : 0;
        const diff = activeBest - this.score;
        if (diff === 0) {
          this.goComparisonText.innerHTML = `Matched your personal best score of <span class="highlight-high">${activeBest}</span>!`;
        } else {
          this.goComparisonText.innerHTML = `You were <span class="highlight-score">${diff}</span> ${diff === 1 ? 'point' : 'points'} away from your best of <span class="highlight-high">${activeBest}</span>.`;
        }
      }
    }

    // Show Overlay
    this.hud.classList.add('hidden');
    this.gameOverScreen.classList.remove('hidden');
    this.restartBtn.focus();
  }

  spawnObstacle() {
    const minGapY = 100;
    const maxGapY = V_HEIGHT - GROUND_HEIGHT - 260; // Leave buffer for bottom
    const gapY = minGapY + Math.random() * (maxGapY - minGapY);

    // Continuous, fair gap scaling based on score
    const gapHeight = Math.max(140, 175 - this.score * 0.85);

    const obstacleX = this.bird.x + BASE_WORLD_WIDTH + 100 - 120;
    this.obstacles.push(new Obstacle(
      obstacleX,
      gapY,
      gapHeight,
      this.coastalAssets,
      this.coastalImages
    ));
  }

  // --- Primary Game Loop ---
  loop(timestamp) {
    if (!this.lastTime) this.lastTime = timestamp;
    
    let dt = (timestamp - this.lastTime) / 16.666;
    if (dt > 4) dt = 4;
    this.lastTime = timestamp;

    // Render continues to paint even when paused, but physics skip
    this.update(dt);
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.isPaused) return; // Freeze updates entirely when paused

    // Background parallax update
    const speedFactor = this.state === STATES.PLAYING ? 1 : 0.15;
    this.parallaxLayers.forEach(layer => layer.update(dt, this.gameSpeed * speedFactor));

    // Foreground Dust update
    this.foregroundDust.forEach(dust => {
      dust.x += dust.vx * dt * (this.state === STATES.PLAYING ? this.gameSpeed / 3.2 : 0.25);
      if (dust.x < -20) {
        dust.x = V_WIDTH + 20;
        dust.y = Math.random() * (V_HEIGHT - GROUND_HEIGHT);
      }
    });

    // Particle update
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update(dt);
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Floating text update
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      ft.alpha = Math.max(0, ft.life / ft.maxLife);
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    if (this.state === STATES.PLAYING) {
      // Smooth dynamic difficulty scaling based on score
      this.gameSpeed = 3.0 + Math.min(2.5, this.score * 0.055);
      this.obstacleSpacing = 280 - Math.min(45, this.score * 1.3);

      this.bird.update(dt);

      // Flap trail smoke spawn
      if (Math.random() < 0.22) {
        this.particles.push(new Particle(
          this.bird.x - 18,
          this.bird.y + (Math.random() - 0.5) * 8,
          'rgba(0, 240, 255, 0.4)',
          -this.gameSpeed - 0.5,
          (Math.random() - 0.5) * 0.8,
          1.5 + Math.random() * 2,
          15 + Math.random() * 10
        ));
      }

      // Check ground/ceiling crash
      if (this.bird.y + this.bird.radius >= V_HEIGHT - GROUND_HEIGHT) {
        this.triggerGameOver();
        return;
      }

      // Obstacle spawner check
      let needSpawn = false;
      if (this.obstacles.length === 0) {
        needSpawn = true;
      } else {
        const lastObstacle = this.obstacles[this.obstacles.length - 1];
        if (lastObstacle.x < this.bird.x + BASE_WORLD_WIDTH - 120 - this.obstacleSpacing) {
          needSpawn = true;
        }
      }

      if (needSpawn) {
        this.spawnObstacle();
      }

      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        obs.update(dt, this.gameSpeed);

        // Scoring triggers
        if (!obs.passed && obs.x + obs.width < this.bird.x) {
          obs.passed = true;
          this.score++;
          this.scoreText.innerText = this.score;
          
          this.scoreText.classList.remove('scale-up');
          void this.scoreText.offsetWidth; // Force CSS reflow
          this.scoreText.classList.add('scale-up');

          window.gameAudio.playScore();

          // Push score popup text
          this.floatingTexts.push({
            x: obs.x + obs.width / 2,
            y: obs.gapY + obs.gapHeight / 2,
            text: "+1",
            vy: -1.8,
            alpha: 1,
            life: 25,
            maxLife: 25
          });

          // Check for combo/streak milestone every 5 gates cleared
          if (this.score > 0 && this.score % 5 === 0) {
            this.floatingTexts.push({
              x: this.bird.x + BASE_WORLD_WIDTH / 2,
              y: 240,
              text: `${this.score} STREAK!`,
              vy: -0.4,
              alpha: 1,
              life: 55,
              maxLife: 55,
              isStreak: true
            });
          }

          // Scatter a few warm flecks of sunlit dust after a clean pass.
          for (let p = 0; p < 5; p++) {
            this.particles.push(new Particle(
              this.bird.x + 30,
              this.bird.y - 10,
              'rgba(255, 229, 174, 0.9)',
              (Math.random() - 0.5) * 4,
              -1 - Math.random() * 4,
              2 + Math.random() * 2,
              20 + Math.random() * 15
            ));
          }
        }

        if (obs.collidesWith(this.bird)) {
          this.triggerGameOver();
          return;
        }

        if (obs.x + obs.width < -100) {
          this.obstacles.splice(i, 1);
        }
      }
    }
  }

  render() {
    this.ctx.clearRect(0, 0, V_WIDTH, V_HEIGHT);

    // Save context for screen shake
    this.ctx.save();
    if (this.shakeTimer > 0) {
      this.shakeTimer--;
      const dx = (Math.random() - 0.5) * 14;
      const dy = (Math.random() - 0.5) * 14;
      this.ctx.translate(dx, dy);
    }

    this.drawCoastalSky();
    this.drawEnvironmentLayer(this.cloudLayer);
    this.drawEnvironmentLayer(this.oceanLayer);
    this.drawEnvironmentLayer(this.waveLayer);
    this.drawEnvironmentLayer(this.cliffLayer);
    this.drawLighthouse();
    this.drawEnvironmentLayer(this.rockLayer);
    this.drawEnvironmentLayer(this.vegetationLayer);

    this.obstacles.forEach(obs => obs.draw(this.ctx));

    // Draw Particles
    this.particles.forEach(p => p.draw(this.ctx));

    // Draw Floating Text Popups
    this.floatingTexts.forEach(ft => {
      this.ctx.save();
      this.ctx.globalAlpha = ft.alpha;
      this.ctx.textAlign = 'center';
      
      if (ft.isStreak) {
        this.ctx.fillStyle = '#f4d293';
        this.ctx.shadowBlur = 12;
        this.ctx.shadowColor = 'rgba(240,198,130,0.45)';
        this.ctx.font = '900 28px "Orbitron", sans-serif';
      } else {
        this.ctx.fillStyle = '#fff4dc';
        this.ctx.shadowBlur = 8;
        this.ctx.shadowColor = 'rgba(244,223,185,0.55)';
        this.ctx.font = '900 24px "Orbitron", sans-serif';
      }
      
      this.ctx.fillText(ft.text, ft.x, ft.y);
      this.ctx.restore();
    });

    // Draw Bird
    if (this.state === STATES.PLAYING || this.state === STATES.GAMEOVER) {
      this.bird.draw(this.ctx);
    }

    // Draw drifting sea mist and sunlit dust.
    this.ctx.save();
    this.foregroundDust.forEach(dust => {
      this.ctx.fillStyle = dust.color;
      this.ctx.beginPath();
      this.ctx.ellipse(dust.x, dust.y, dust.size * 2.2, dust.size * 0.65, -0.12, 0, Math.PI * 2);
      this.ctx.fill();
    });
    this.ctx.restore();

    this.renderGround();

    // Restore screen shake context
    this.ctx.restore();
  }

  drawCoastalSky() {
    const skyAsset = this.coastalImages[
      this.assetOrientation === 'landscape' ? 'skyLandscape' : 'skyPortrait'
    ];
    const sky = this.ctx.createLinearGradient(0, 0, 0, V_HEIGHT * 0.7);
    sky.addColorStop(0, '#527d91');
    sky.addColorStop(0.35, '#d7a982');
    sky.addColorStop(0.57, '#f4c38f');
    sky.addColorStop(1, '#9bb7b5');
    this.ctx.fillStyle = sky;
    this.ctx.fillRect(0, 0, V_WIDTH, V_HEIGHT);

    if (skyAsset.state === 'ready') {
      const width = this.assetOrientation === 'landscape' ? 2000 : 600;
      this.ctx.drawImage(skyAsset.image, (V_WIDTH - width) / 2, 0, width, V_HEIGHT);
      return;
    }

    const sunX = V_WIDTH * 0.72;
    const sunY = 338;
    const glow = this.ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 210);
    glow.addColorStop(0, 'rgba(255,231,184,0.56)');
    glow.addColorStop(0.36, 'rgba(246,199,147,0.22)');
    glow.addColorStop(1, 'rgba(246,199,147,0)');
    this.ctx.fillStyle = glow;
    this.ctx.fillRect(Math.max(0, sunX - 220), sunY - 220, Math.min(V_WIDTH, 440), 440);

    const sunDisc = this.ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, 48);
    sunDisc.addColorStop(0, 'rgba(255,246,218,0.82)');
    sunDisc.addColorStop(0.62, 'rgba(255,222,174,0.4)');
    sunDisc.addColorStop(1, 'rgba(255,222,174,0)');
    this.ctx.fillStyle = sunDisc;
    this.ctx.beginPath();
    this.ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
    this.ctx.fill();
  }

  renderGround() {
    const gy = V_HEIGHT - GROUND_HEIGHT;

    const shore = this.ctx.createLinearGradient(0, gy, 0, V_HEIGHT);
    shore.addColorStop(0, '#6d6c58');
    shore.addColorStop(0.18, '#746b57');
    shore.addColorStop(0.55, '#55584a');
    shore.addColorStop(1, '#3b463c');
    this.ctx.fillStyle = shore;
    this.ctx.fillRect(0, gy, V_WIDTH, GROUND_HEIGHT);

    // Subtle horizontal coastal sandstone strata (replaces repetitive diagonal hatch lines)
    this.ctx.fillStyle = 'rgba(229,211,170,0.08)';
    this.ctx.fillRect(0, gy + 14, V_WIDTH, 2);
    this.ctx.fillStyle = 'rgba(34,39,34,0.16)';
    this.ctx.fillRect(0, gy + 34, V_WIDTH, 3);
    this.ctx.fillStyle = 'rgba(229,211,170,0.06)';
    this.ctx.fillRect(0, gy + 54, V_WIDTH, 2);

    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(221,205,163,0.85)';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(0, gy);
    this.ctx.lineTo(V_WIDTH, gy);
    this.ctx.stroke();
    this.ctx.restore();
  }

  // --- Pilot Registry & History Helpers ---

  saveData() {
    this.highScore = this.getGlobalBest();

    try {
      const storage = window.localStorage;
      let historyToSave = this.history;
      let persistedHistory = this.history;
      while (true) {
        try {
          storage.setItem('wingrush_history', JSON.stringify(historyToSave));
          persistedHistory = historyToSave;
          storage.setItem('wingrush_pilots', JSON.stringify(this.pilots));
          storage.setItem('wingrush_active_pilot', this.activePilot);
          storage.setItem('wingrush_best', String(this.highScore));

          if (persistedHistory.length < this.history.length) {
            this.history = persistedHistory;
            console.warn(`Flight history was reduced to ${persistedHistory.length} records to fit browser storage.`);
          }
          return true;
        } catch (error) {
          if (!isQuotaExceededError(error) || historyToSave.length === 0) {
            if (persistedHistory.length < this.history.length) {
              this.history = persistedHistory;
            }
            throw error;
          }

          const keepCount = Math.floor(historyToSave.length / 2);
          historyToSave = keepCount === 0 ? [] : historyToSave.slice(-keepCount);
        }
      }
    } catch (error) {
      console.warn("Storage write failed; game data remains available for this session:", error);
      return false;
    }
  }

  getGlobalBest() {
    return this.pilots.reduce((best, pilot) => Math.max(best, pilot.bestScore), 0);
  }

  getActivePilotObj() {
    return this.pilots.find(p => p.name === this.activePilot) || this.pilots[0];
  }

  openPilotRegistry() {
    this.pilotReturnTarget = document.activeElement;
    this.renderPilotsList();
    this.pilotScreen.classList.remove('hidden');
    this.pilotInput.focus();
    window.gameAudio.playClick();
  }

  closePilotRegistry() {
    this.pilotScreen.classList.add('hidden');
    if (this.pilotReturnTarget && this.pilotReturnTarget.isConnected) {
      this.pilotReturnTarget.focus();
    }
    window.gameAudio.playClick();
  }

  registerPilot(name) {
    this.pilots.push({
      name: name,
      bestScore: 0,
      gamesPlayed: 0,
      totalScore: 0
    });
    this.activePilot = name;
    this.saveData();
    this.updateLeaderboard();
    this.pilotInput.value = '';
    this.renderPilotsList();
    window.gameAudio.playStart();
  }

  deletePilot(name, e) {
    e.stopPropagation();
    if (this.pilots.length <= 1) {
      alert("REGISTRY ERROR\nAt least one active pilot must remain registered.");
      return;
    }
    const confirmed = confirm(`DE-REGISTER PILOT: ${name}\nThis will permanently delete this codename and all their flight logs. Proceed?`);
    if (!confirmed) return;

    this.pilots = this.pilots.filter(p => p.name !== name);
    this.history = this.history.filter(h => h.pilot !== name);

    if (this.activePilot === name) {
      this.activePilot = this.pilots[0].name;
    }

    this.saveData();
    this.updateLeaderboard();
    this.renderPilotsList();
    window.gameAudio.playClick();
  }

  selectPilot(name) {
    this.activePilot = name;
    this.saveData();
    this.updateLeaderboard();
    this.renderPilotsList();
    window.gameAudio.playClick();
    this.closePilotRegistry();
  }

  renderPilotsList() {
    this.pilotList.innerHTML = '';
    const sorted = [...this.pilots].sort((a, b) => {
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      return a.name.localeCompare(b.name);
    });

    sorted.forEach(pilot => {
      const isActive = pilot.name === this.activePilot;
      
      const row = document.createElement('div');
      row.className = `pilot-row ${isActive ? 'active' : ''}`;

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'pilot-select-btn';
      selectBtn.setAttribute('aria-label', `Select pilot ${pilot.name}, best score ${pilot.bestScore}`);
      selectBtn.setAttribute('aria-pressed', String(isActive));
      selectBtn.addEventListener('click', () => this.selectPilot(pilot.name));

      const left = document.createElement('div');
      left.className = 'pilot-row-left';
      
      const indicator = document.createElement('div');
      indicator.className = 'pilot-row-indicator';
      
      const nameSpan = document.createElement('span');
      nameSpan.className = 'pilot-row-name';
      nameSpan.innerText = pilot.name;

      left.appendChild(indicator);
      left.appendChild(nameSpan);

      const right = document.createElement('div');
      right.className = 'pilot-row-right';

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'pilot-row-score';
      scoreSpan.innerText = `BEST: ${pilot.bestScore}`;

      right.appendChild(scoreSpan);
      selectBtn.appendChild(left);
      selectBtn.appendChild(right);
      row.appendChild(selectBtn);

      if (this.pilots.length > 1) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'pilot-delete-btn';
        delBtn.ariaLabel = `Delete Pilot ${pilot.name}`;
        delBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path fill="currentColor" d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
          </svg>
        `;
        delBtn.addEventListener('click', (e) => this.deletePilot(pilot.name, e));
        row.appendChild(delBtn);
      }

      this.pilotList.appendChild(row);
    });
  }

  openHistory() {
    this.historyFilter = 'GLOBAL';
    this.filterAllBtn.classList.add('active');
    this.filterPersonalBtn.classList.remove('active');
    this.renderHistoryList();
    
    this.pilotScreen.classList.add('hidden');
    this.historyScreen.classList.remove('hidden');
    this.filterAllBtn.focus();
    window.gameAudio.playClick();
  }

  closeHistory() {
    this.historyScreen.classList.add('hidden');
    this.pilotScreen.classList.remove('hidden');
    this.renderPilotsList();
    this.viewLogsBtn.focus();
    window.gameAudio.playClick();
  }

  toggleHistoryFilter(filter) {
    this.historyFilter = filter;
    if (filter === 'GLOBAL') {
      this.filterAllBtn.classList.add('active');
      this.filterPersonalBtn.classList.remove('active');
    } else {
      this.filterAllBtn.classList.remove('active');
      this.filterPersonalBtn.classList.add('active');
    }
    this.renderHistoryList();
    window.gameAudio.playClick();
  }

  renderHistoryList() {
    this.historyList.innerHTML = '';
    
    const filtered = this.history.filter(run => {
      if (this.historyFilter === 'GLOBAL') return true;
      return run.pilot === this.activePilot;
    });

    const sorted = [...filtered].sort((a, b) => b.timestamp - a.timestamp);

    const statsPilots = this.historyFilter === 'PERSONAL'
      ? [this.getActivePilotObj()].filter(Boolean)
      : this.pilots;
    const totalRuns = statsPilots.reduce((sum, pilot) => sum + pilot.gamesPlayed, 0);
    const totalScore = statsPilots.reduce((sum, pilot) => sum + pilot.totalScore, 0);
    const avgScore = totalRuns > 0 ? (totalScore / totalRuns).toFixed(1) : '0.0';

    this.summaryTotalRuns.innerText = totalRuns;
    this.summaryAvgScore.innerText = avgScore;

    if (sorted.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'history-empty';
      empty.innerText = "No flight logs recorded yet.";
      this.historyList.appendChild(empty);
      return;
    }

    const maxGlobalScore = this.getGlobalBest();
    const pilotBestScores = new Map(this.pilots.map(pilot => [pilot.name, pilot.bestScore]));

    sorted.forEach(run => {
      const isGlobalRecord = run.score > 0 && run.score === maxGlobalScore;
      
      const row = document.createElement('div');
      row.className = `history-row ${isGlobalRecord ? 'record-holder' : ''}`;

      const left = document.createElement('div');
      left.className = 'history-left';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'history-name';
      nameSpan.innerText = run.pilot;

      const dateSpan = document.createElement('span');
      dateSpan.className = 'history-date';
      dateSpan.innerText = this.formatDate(run.timestamp);

      left.appendChild(nameSpan);
      left.appendChild(dateSpan);

      const right = document.createElement('div');
      right.className = 'history-right';

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'history-score-val';
      scoreSpan.innerText = run.score;

      right.appendChild(scoreSpan);

      if (run.score > 0) {
        if (run.score === maxGlobalScore) {
          const medal = document.createElement('span');
          medal.className = 'history-medal';
          medal.title = "Global Record";
          medal.innerText = "🏆";
          right.appendChild(medal);
        } else if (run.score === pilotBestScores.get(run.pilot)) {
          const medal = document.createElement('span');
          medal.className = 'history-medal';
          medal.title = "Personal Best";
          medal.innerText = "⭐";
          right.appendChild(medal);
        }
      }

      row.appendChild(left);
      row.appendChild(right);
      this.historyList.appendChild(row);
    });
  }

  formatDate(timestamp) {
    const d = new Date(timestamp);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    const pad = (n) => n < 10 ? '0' + n : n;
    return `${months[d.getMonth()]} ${d.getDate()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
}

// Initialize when DOM is fully prepared
document.addEventListener('DOMContentLoaded', () => {
  new GameEngine();
});
