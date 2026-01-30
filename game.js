import * as THREE from 'three';

const WORD_BANK = {
  easy: [
    'cat', 'dog', 'sun', 'moon', 'star', 'tree', 'book', 'fish', 'bird', 'hand',
    'foot', 'head', 'door', 'car', 'sky', 'sea', 'cake', 'pen', 'cup', 'hat'
  ],
  medium: [
    'apple', 'beach', 'cloud', 'dance', 'earth', 'flower', 'green', 'house',
    'island', 'jungle', 'knight', 'lemon', 'mountain', 'night', 'ocean', 'piano',
    'queen', 'river', 'storm', 'tiger', 'urban', 'valley', 'water', 'yellow'
  ],
  hard: [
    'amazing', 'beautiful', 'challenge', 'dangerous', 'elephant', 'fantastic',
    'grateful', 'happiness', 'incredible', 'journey', 'knowledge', 'lightning',
    'mystery', 'navigate', 'optimize', 'paradise', 'question', 'rainbow',
    'strength', 'thunder', 'universe', 'victory', 'wonderful', 'yesterday'
  ],
  expert: [
    'accomplish', 'Background', 'Certificate', 'Dictionary', 'Experience',
    'Fundamental', 'Government', 'Hemisphere', 'Information', 'JavaScript',
    'Magnificent', 'Opportunity', 'Performance', 'Requirement', 'Technology',
    'Underwater', 'Vocabulary', 'Xylophone', 'Zoological'
  ]
};

const getRandomWord = (wave) => {
  let wordList;

  if (wave <= 2) {
    wordList = WORD_BANK.easy;
  } else if (wave <= 5) {
    wordList = Math.random() > 0.5 ? WORD_BANK.easy : WORD_BANK.medium;
  } else if (wave <= 8) {
    wordList = Math.random() > 0.5 ? WORD_BANK.medium : WORD_BANK.hard;
  } else if (wave <= 12) {
    wordList = Math.random() > 0.5 ? WORD_BANK.hard : WORD_BANK.expert;
  } else {
    wordList = WORD_BANK.expert;
  }

  return wordList[Math.floor(Math.random() * wordList.length)];
};

class Enemy {
  constructor(word, position, speed) {
    this.word = word;
    this.position = position.clone();
    this.speed = speed;
    this.isHighlighted = false;
    this.mesh = new THREE.Group();
    this.createMesh();
  }

  createMesh() {
    const geometry = new THREE.SphereGeometry(0.8, 16, 16);
    const material = new THREE.MeshStandardMaterial({
      color: 0xff4444,
      emissive: 0x440000,
      roughness: 0.5,
      metalness: 0.3
    });

    const sphere = new THREE.Mesh(geometry, material);
    this.mesh.add(sphere);
    this.createTextSprite();
    this.mesh.position.copy(this.position);
  }

  createTextSprite() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    canvas.width = 512;
    canvas.height = 128;

    context.fillStyle = 'rgba(0, 0, 0, 0.8)';
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.font = 'bold 80px monospace';
    context.fillStyle = this.isHighlighted ? '#4ade80' : '#ffffff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(this.word, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({ map: texture });
    const sprite = new THREE.Sprite(material);

    sprite.scale.set(6, 1.5, 1);
    sprite.position.y = 2;

    if (this.textMesh) {
      this.mesh.remove(this.textMesh);
    }

    this.textMesh = sprite;
    this.mesh.add(sprite);
  }

  setHighlighted(highlighted) {
    this.isHighlighted = highlighted;
    this.createTextSprite();

    const sphere = this.mesh.children[0];
    if (sphere && sphere.material) {
      if (highlighted) {
        sphere.material.color.setHex(0x44ff44);
        sphere.material.emissive.setHex(0x004400);
      } else {
        sphere.material.color.setHex(0xff4444);
        sphere.material.emissive.setHex(0x440000);
      }
    }
  }

  update(deltaTime) {
    const direction = new THREE.Vector3(0, 0, 0).sub(this.position).normalize();
    this.position.add(direction.multiplyScalar(this.speed * deltaTime * 0.001));
    this.mesh.position.copy(this.position);

    if (this.textMesh) {
      this.textMesh.lookAt(0, 15, 30);
    }
  }

  addToScene(scene) {
    scene.add(this.mesh);
  }

  destroy(scene) {
    scene.remove(this.mesh);

    if (this.textMesh && this.textMesh.material) {
      if (this.textMesh.material.map) {
        this.textMesh.material.map.dispose();
      }
      this.textMesh.material.dispose();
    }

    this.mesh.children.forEach(child => {
      if (child.geometry) {
        child.geometry.dispose();
      }
      if (child.material) {
        child.material.dispose();
      }
    });
  }
}

class Game {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.enemies = [];
    this.state = {
      score: 0,
      wave: 1,
      health: 100,
      isPlaying: false,
      currentTarget: null,
      typedText: ''
    };
    this.spawnTimer = 0;
    this.spawnInterval = 2000;
    this.lastTime = 0;

    this.setupScene();
    this.setupEventListeners();
  }

  setupScene() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x0a0a1a);
    this.container.appendChild(this.renderer.domElement);

    this.camera.position.set(0, 15, 30);
    this.camera.lookAt(0, 0, 0);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 20, 10);
    this.scene.add(directionalLight);

    const gridHelper = new THREE.GridHelper(50, 50, 0x444444, 0x222222);
    this.scene.add(gridHelper);

    window.addEventListener('resize', () => this.handleResize());
  }

  setupEventListeners() {
    document.addEventListener('keydown', (e) => this.handleKeyDown(e));
  }

  handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  handleKeyDown(event) {
    if (!this.state.isPlaying) {
      return;
    }

    if (event.key === 'Escape') {
      this.state.currentTarget = null;
      this.state.typedText = '';
      this.updateUI();
      return;
    }

    if (event.key === 'Backspace') {
      this.state.typedText = this.state.typedText.slice(0, -1);
      this.updateUI();
      return;
    }

    if (event.key.length === 1 && /^[a-zA-Z]$/.test(event.key)) {
      const char = event.key.toLowerCase();

      if (!this.state.currentTarget) {
        const matchingEnemy = this.enemies.find(enemy =>
          enemy.word.toLowerCase().startsWith(char)
        );

        if (matchingEnemy) {
          this.state.currentTarget = matchingEnemy;
          this.state.typedText = char;
          matchingEnemy.setHighlighted(true);
        }
      } else {
        this.state.typedText += char;

        if (this.state.currentTarget.word.toLowerCase().startsWith(this.state.typedText)) {
          if (this.state.typedText === this.state.currentTarget.word.toLowerCase()) {
            this.destroyEnemy(this.state.currentTarget);
            this.state.currentTarget = null;
            this.state.typedText = '';
          }
        } else {
          this.state.currentTarget.setHighlighted(false);
          this.state.currentTarget = null;
          this.state.typedText = '';
        }
      }

      this.updateUI();
    }
  }

  destroyEnemy(enemy) {
    const index = this.enemies.indexOf(enemy);
    if (index > -1) {
      this.enemies.splice(index, 1);
      enemy.destroy(this.scene);

      this.state.score += enemy.word.length * 10;
      this.updateUI();

      if (this.enemies.length === 0 && this.state.isPlaying) {
        this.nextWave();
      }
    }
  }

  spawnEnemy() {
    const word = getRandomWord(this.state.wave);
    const angle = Math.random() * Math.PI * 2;
    const distance = 25;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;

    const speed = 0.5 + (this.state.wave * 0.1);
    const enemy = new Enemy(word, new THREE.Vector3(x, 0, z), speed);
    enemy.addToScene(this.scene);
    this.enemies.push(enemy);
  }

  nextWave() {
    this.state.wave++;
    this.spawnInterval = Math.max(800, 2000 - (this.state.wave * 100));

    const enemyCount = 3 + this.state.wave;
    for (let i = 0; i < enemyCount; i++) {
      setTimeout(() => {
        if (this.state.isPlaying) {
          this.spawnEnemy();
        }
      }, i * 500);
    }

    this.updateUI();
  }

  updateEnemies(deltaTime) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.update(deltaTime);

      if (enemy.position.length() < 2) {
        this.state.health -= 10;
        this.destroyEnemy(enemy);

        if (this.state.currentTarget === enemy) {
          this.state.currentTarget = null;
          this.state.typedText = '';
        }

        if (this.state.health <= 0) {
          this.gameOver();
        }

        this.updateUI();
      }
    }
  }

  updateUI() {
    const scoreEl = document.getElementById('score');
    const waveEl = document.getElementById('wave');
    const healthEl = document.getElementById('health');
    const currentWordEl = document.getElementById('current-word');
    const typedTextEl = document.getElementById('typed-text');

    if (scoreEl) {
      scoreEl.textContent = this.state.score.toString();
    }
    if (waveEl) {
      waveEl.textContent = this.state.wave.toString();
    }
    if (healthEl) {
      healthEl.textContent = this.state.health.toString();
      const healthPercent = (this.state.health / 100) * 100;
      if (healthPercent > 60) {
        healthEl.className = 'text-white text-3xl font-bold';
      } else if (healthPercent > 30) {
        healthEl.className = 'text-yellow-400 text-3xl font-bold';
      } else {
        healthEl.className = 'text-red-500 text-3xl font-bold';
      }
    }
    if (currentWordEl) {
      currentWordEl.textContent = this.state.currentTarget?.word || '';
    }
    if (typedTextEl) {
      typedTextEl.textContent = this.state.typedText;
    }
  }

  gameOver() {
    this.state.isPlaying = false;

    const gameOverScreen = document.getElementById('game-over');
    const finalScoreEl = document.getElementById('final-score');
    const finalWaveEl = document.getElementById('final-wave');

    if (gameOverScreen) {
      gameOverScreen.classList.remove('hidden');
    }
    if (finalScoreEl) {
      finalScoreEl.textContent = this.state.score.toString();
    }
    if (finalWaveEl) {
      finalWaveEl.textContent = this.state.wave.toString();
    }
  }

  animate = (currentTime) => {
    if (!this.state.isPlaying) {
      return;
    }

    requestAnimationFrame(this.animate);

    const deltaTime = currentTime - this.lastTime;
    this.lastTime = currentTime;

    this.spawnTimer += deltaTime;
    if (this.spawnTimer >= this.spawnInterval && this.enemies.length < 10) {
      this.spawnEnemy();
      this.spawnTimer = 0;
    }

    this.updateEnemies(deltaTime);

    this.renderer.render(this.scene, this.camera);
  };

  start() {
    this.state.isPlaying = true;
    this.lastTime = performance.now();

    for (let i = 0; i < 3; i++) {
      this.spawnEnemy();
    }

    this.updateUI();
    this.animate(this.lastTime);
  }

  restart() {
    this.enemies.forEach(enemy => enemy.destroy(this.scene));
    this.enemies = [];

    this.state = {
      score: 0,
      wave: 1,
      health: 100,
      isPlaying: true,
      currentTarget: null,
      typedText: ''
    };

    this.spawnTimer = 0;
    this.spawnInterval = 2000;

    const gameOverScreen = document.getElementById('game-over');
    if (gameOverScreen) {
      gameOverScreen.classList.add('hidden');
    }

    this.updateUI();
    this.lastTime = performance.now();
    this.animate(this.lastTime);
  }
}

const initGame = () => {
  const container = document.getElementById('canvas-container');
  if (!container) {
    throw new Error('Canvas container not found');
  }

  const game = new Game(container);

  const startBtn = document.getElementById('start-btn');
  const restartBtn = document.getElementById('restart-btn');
  const startScreen = document.getElementById('start-screen');

  const handleStart = () => {
    if (startScreen) {
      startScreen.classList.add('hidden');
    }
    game.start();
  };

  const handleRestart = () => {
    game.restart();
  };

  if (startBtn) {
    startBtn.addEventListener('click', handleStart);
    startBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        handleStart();
      }
    });
  }

  if (restartBtn) {
    restartBtn.addEventListener('click', handleRestart);
    restartBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        handleRestart();
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', initGame);
