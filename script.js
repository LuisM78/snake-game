const canvas = document.getElementById("game-board");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const statusMessageEl = document.getElementById("status-message");

const gridSize = 24;
const tileCount = canvas.width / gridSize;
const initialSpeed = 140;

let snake;
let direction;
let queuedDirection;
let food;
let score;
let bestScore = Number(localStorage.getItem("snake-best-score") || 0);
let gameLoopId = null;
let gameStarted = false;
let gameOver = false;
let audioContext = null;

bestScoreEl.textContent = bestScore;

function ensureAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      return null;
    }

    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  return audioContext;
}

function playTone({ frequency, duration, type = "sine", volume = 0.04, delay = 0 }) {
  const context = ensureAudioContext();

  if (!context) {
    return;
  }

  const startAt = context.currentTime + delay;
  const endAt = startAt + duration;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gainNode.gain.setValueAtTime(0.0001, startAt);
  gainNode.gain.exponentialRampToValueAtTime(volume, startAt + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, endAt);

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(endAt);
}

function playStartSound() {
  playTone({ frequency: 392, duration: 0.12, type: "square", volume: 0.03 });
  playTone({ frequency: 523.25, duration: 0.16, type: "square", volume: 0.028, delay: 0.08 });
}

function playEatSound() {
  playTone({ frequency: 659.25, duration: 0.08, type: "triangle", volume: 0.035 });
  playTone({ frequency: 880, duration: 0.1, type: "triangle", volume: 0.03, delay: 0.04 });
}

function playGameOverSound() {
  playTone({ frequency: 220, duration: 0.18, type: "sawtooth", volume: 0.03 });
  playTone({ frequency: 164.81, duration: 0.24, type: "sawtooth", volume: 0.028, delay: 0.1 });
}

function resetGame() {
  snake = [
    { x: 10, y: 12 },
    { x: 9, y: 12 },
    { x: 8, y: 12 }
  ];
  direction = { x: 1, y: 0 };
  queuedDirection = { ...direction };
  food = spawnFood();
  score = 0;
  gameStarted = false;
  gameOver = false;
  scoreEl.textContent = score;
  statusMessageEl.textContent = "Press Space to Start";
  stopLoop();
  draw();
}

function spawnFood() {
  let nextFood;

  do {
    nextFood = {
      x: Math.floor(Math.random() * tileCount),
      y: Math.floor(Math.random() * tileCount)
    };
  } while (snake && snake.some((segment) => segment.x === nextFood.x && segment.y === nextFood.y));

  return nextFood;
}

function startGame() {
  if (gameStarted && !gameOver) {
    return;
  }

  if (gameOver) {
    resetGame();
  }

  gameStarted = true;
  statusMessageEl.textContent = "Stay sharp";
  playStartSound();
  runLoop();
}

function runLoop() {
  stopLoop();
  gameLoopId = window.setInterval(step, initialSpeed);
}

function stopLoop() {
  if (gameLoopId !== null) {
    window.clearInterval(gameLoopId);
    gameLoopId = null;
  }
}

function step() {
  direction = queuedDirection;

  const head = {
    x: snake[0].x + direction.x,
    y: snake[0].y + direction.y
  };

  const hitWall =
    head.x < 0 ||
    head.y < 0 ||
    head.x >= tileCount ||
    head.y >= tileCount;

  const hitSelf = snake.some((segment) => segment.x === head.x && segment.y === head.y);

  if (hitWall || hitSelf) {
    endGame();
    return;
  }

  snake.unshift(head);

  if (head.x === food.x && head.y === food.y) {
    score += 10;
    scoreEl.textContent = score;
    food = spawnFood();
    playEatSound();

    if (score > bestScore) {
      bestScore = score;
      bestScoreEl.textContent = bestScore;
      localStorage.setItem("snake-best-score", String(bestScore));
    }
  } else {
    snake.pop();
  }

  draw();
}

function endGame() {
  gameOver = true;
  gameStarted = false;
  stopLoop();
  statusMessageEl.textContent = "Game Over - Press Space to Try Again";
  playGameOverSound();
  draw();
}

function drawBoard() {
  ctx.fillStyle = "#f7f1e1";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let x = 0; x < tileCount; x += 1) {
    for (let y = 0; y < tileCount; y += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#efe4c9" : "#e6d9bc";
      ctx.fillRect(x * gridSize, y * gridSize, gridSize, gridSize);
    }
  }
}

function drawFood() {
  ctx.fillStyle = "#ff8c42";
  ctx.beginPath();
  ctx.arc(
    food.x * gridSize + gridSize / 2,
    food.y * gridSize + gridSize / 2,
    gridSize * 0.32,
    0,
    Math.PI * 2
  );
  ctx.fill();
}

function drawSnake() {
  snake.forEach((segment, index) => {
    ctx.fillStyle = index === 0 ? "#174f31" : "#2f7d4f";
    ctx.fillRect(
      segment.x * gridSize + 2,
      segment.y * gridSize + 2,
      gridSize - 4,
      gridSize - 4
    );
  });
}

function drawOverlay() {
  if (gameStarted) {
    return;
  }

  ctx.fillStyle = "rgba(45, 36, 24, 0.18)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#fffaf0";
  ctx.textAlign = "center";
  ctx.font = "700 28px Georgia";
  ctx.fillText(gameOver ? "Game Over" : "Snake", canvas.width / 2, canvas.height / 2 - 8);

  ctx.font = "18px Georgia";
  ctx.fillText("Press Space to play", canvas.width / 2, canvas.height / 2 + 28);
}

function draw() {
  drawBoard();
  drawFood();
  drawSnake();
  drawOverlay();
}

function isOppositeDirection(next, current) {
  return next.x === -current.x && next.y === -current.y;
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (key === " ") {
    event.preventDefault();
    startGame();
    return;
  }

  const directionMap = {
    arrowup: { x: 0, y: -1 },
    w: { x: 0, y: -1 },
    arrowdown: { x: 0, y: 1 },
    s: { x: 0, y: 1 },
    arrowleft: { x: -1, y: 0 },
    a: { x: -1, y: 0 },
    arrowright: { x: 1, y: 0 },
    d: { x: 1, y: 0 }
  };

  const nextDirection = directionMap[key];

  if (!nextDirection) {
    return;
  }

  event.preventDefault();

  if (isOppositeDirection(nextDirection, direction)) {
    return;
  }

  queuedDirection = nextDirection;

  if (!gameStarted && !gameOver) {
    startGame();
  }
});

resetGame();
