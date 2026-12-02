(() => {
  const canvas = document.querySelector('#breakout-canvas');
  if (!canvas) return;

  const context = canvas.getContext('2d');
  const scoreNode = document.querySelector('#current-score');
  const bestNode = document.querySelector('#personal-best');
  const livesNode = document.querySelector('#lives');
  const overlay = document.querySelector('#game-overlay');
  const overlayKicker = document.querySelector('#overlay-kicker');
  const overlayTitle = document.querySelector('#overlay-title');
  const overlayCopy = document.querySelector('#overlay-copy');
  const playButton = document.querySelector('#play-button');

  const WIDTH = 1000;
  const HEIGHT = 625;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = WIDTH * pixelRatio;
  canvas.height = HEIGHT * pixelRatio;
  context.scale(pixelRatio, pixelRatio);
  const COLORS = ['#8eabc4', '#8fa6aa', '#a4b4a1', '#c2ad91'];
  const PADDLE_COLOR = '#142b49';
  const SNOWFLAKE_COLOR = '#fcfbf7';
  const painting = new Image();
  const backgroundCanvas = document.createElement('canvas');
  backgroundCanvas.width = WIDTH;
  backgroundCanvas.height = HEIGHT;
  const backgroundContext = backgroundCanvas.getContext('2d');
  let cachedBackgroundKey = '';
  painting.onload = () => { cachedBackgroundKey = ''; };
  painting.src = 'https://api.nga.gov/iiif/391cb2aa-b6d1-4417-979c-9e29337ce027/full/full/0/default.jpg?attachment_filename=first_snow_at_veneux-nadon_1983.98.1.jpg';
  const PERSONAL_KEY = 'caroline-breakout-personal-best';
  const paddle = { width: 112, height: 12, x: (WIDTH - 112) / 2, y: HEIGHT - 42, speed: 8 };
  const ball = { x: WIDTH / 2, y: HEIGHT - 65, radius: 8, vx: 4, vy: -4 };
  const keys = { left: false, right: false };
  let bricks = [];
  let score = 0;
  let lives = 3;
  let personalBest = Number(localStorage.getItem(PERSONAL_KEY)) || 0;
  let state = 'ready';
  let lastFrame = 0;

  bestNode.textContent = personalBest;
  paintLives();

  function makeBricks() {
    const columns = 10;
    const rows = 4;
    const gap = 8;
    const side = 30;
    const brickWidth = (WIDTH - side * 2 - gap * (columns - 1)) / columns;
    const brickHeight = 22;
    bricks = [];
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        bricks.push({
          x: side + column * (brickWidth + gap),
          y: 56 + row * (brickHeight + gap),
          width: brickWidth,
          height: brickHeight,
          color: COLORS[row % COLORS.length],
          active: true,
        });
      }
    }
    cachedBackgroundKey = '';
  }

  function paintLives() {
    livesNode.innerHTML = '';
    for (let index = 0; index < 3; index += 1) {
      const heart = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      heart.setAttribute('viewBox', '0 0 24 24');
      heart.setAttribute('class', `life-heart${index >= lives ? ' is-lost' : ''}`);
      heart.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z');
      heart.append(path);
      livesNode.append(heart);
    }
    livesNode.setAttribute('aria-label', `${lives} ${lives === 1 ? 'life' : 'lives'} remaining`);
  }

  function updateScore(points) {
    score += points;
    scoreNode.textContent = score;
    if (score > personalBest) {
      personalBest = score;
      bestNode.textContent = personalBest;
      localStorage.setItem(PERSONAL_KEY, String(personalBest));
    }
  }

  function resetBall() {
    ball.x = paddle.x + paddle.width / 2;
    ball.y = paddle.y - ball.radius - 1;
    ball.vx = (Math.random() > 0.5 ? 1 : -1) * 4;
    ball.vy = -4;
  }

  function startGame() {
    score = 0;
    lives = 3;
    scoreNode.textContent = '0';
    paddle.x = (WIDTH - paddle.width) / 2;
    makeBricks();
    resetBall();
    paintLives();
    state = 'playing';
    overlay.classList.add('is-hidden');
    canvas.focus({ preventScroll: true });
  }

  function finishGame(won) {
    state = won ? 'won' : 'over';
    overlayKicker.textContent = won ? 'NICE WORK' : 'GAME OVER';
    overlayTitle.textContent = won ? 'All clear!' : 'Out of lives';
    overlayCopy.textContent = `You scored ${score} ${score === 1 ? 'point' : 'points'}.`;
    playButton.textContent = 'Play Again';
    overlay.classList.remove('is-hidden');
  }

  function drawBackground() {
    const clearedBrickCount = bricks.reduce((cleared, brick) => cleared + (brick.active ? 0 : 1), 0);
    const clearedRatio = bricks.length ? clearedBrickCount / bricks.length : 0;
    const displayScale = canvas.getBoundingClientRect().width / WIDTH || 1;
    const blur = (8 / displayScale) * (1 - clearedRatio);
    const backgroundKey = `${clearedBrickCount}:${blur.toFixed(2)}`;
    if (backgroundKey !== cachedBackgroundKey) {
      backgroundContext.clearRect(0, 0, WIDTH, HEIGHT);
      backgroundContext.fillStyle = '#142b49';
      backgroundContext.fillRect(0, 0, WIDTH, HEIGHT);
      if (painting.complete && painting.naturalWidth > 0) {
        const scale = Math.max(WIDTH / painting.naturalWidth, HEIGHT / painting.naturalHeight);
        const imageWidth = painting.naturalWidth * scale;
        const imageHeight = painting.naturalHeight * scale;
        backgroundContext.filter = `blur(${blur.toFixed(2)}px)`;
        backgroundContext.drawImage(painting, (WIDTH - imageWidth) / 2, (HEIGHT - imageHeight) / 2, imageWidth, imageHeight);
        backgroundContext.filter = 'none';
      }
      backgroundContext.fillStyle = 'rgba(20, 43, 73, .18)';
      backgroundContext.fillRect(0, 0, WIDTH, HEIGHT);
      cachedBackgroundKey = backgroundKey;
    }
    context.drawImage(backgroundCanvas, 0, 0, WIDTH, HEIGHT);
  }

  function draw() {
    drawBackground();
    bricks.forEach((brick) => {
      if (!brick.active) return;
      context.fillStyle = brick.color;
      context.beginPath();
      context.roundRect(brick.x, brick.y, brick.width, brick.height, 2);
      context.fill();
      context.strokeStyle = 'rgba(20,43,73,.48)';
      context.lineWidth = 1.5;
      context.stroke();
    });
    context.shadowBlur = 8;
    context.shadowColor = '#dce8ed';
    context.fillStyle = PADDLE_COLOR;
    context.beginPath();
    context.roundRect(paddle.x, paddle.y, paddle.width, paddle.height, 7);
    context.fill();
    context.strokeStyle = '#dce8ed';
    context.lineWidth = 1.5;
    context.stroke();
    context.shadowBlur = 5;
    context.shadowColor = '#142b49';
    drawSnowflake(ball.x, ball.y, ball.radius + 2);
    context.shadowBlur = 0;
  }

  function drawSnowflake(x, y, radius) {
    context.save();
    context.translate(x, y);
    context.strokeStyle = SNOWFLAKE_COLOR;
    context.lineWidth = 2.1;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (let arm = 0; arm < 6; arm += 1) {
      const angle = arm * Math.PI / 3;
      const endX = Math.cos(angle) * radius;
      const endY = Math.sin(angle) * radius;
      const branchX = Math.cos(angle) * radius * .58;
      const branchY = Math.sin(angle) * radius * .58;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(endX, endY);
      for (const side of [-1, 1]) {
        const branchAngle = angle + side * .78;
        context.moveTo(branchX, branchY);
        context.lineTo(branchX - Math.cos(branchAngle) * radius * .3, branchY - Math.sin(branchAngle) * radius * .3);
      }
      context.stroke();
    }
    context.restore();
  }

  function movePaddleTo(clientX) {
    const bounds = canvas.getBoundingClientRect();
    const gameX = (clientX - bounds.left) * (WIDTH / bounds.width);
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, gameX - paddle.width / 2));
  }

  function update(delta) {
    const step = Math.min(delta / 16.67, 2.5);
    if (keys.left) paddle.x -= paddle.speed * step;
    if (keys.right) paddle.x += paddle.speed * step;
    paddle.x = Math.max(0, Math.min(WIDTH - paddle.width, paddle.x));

    ball.x += ball.vx * step;
    ball.y += ball.vy * step;
    if (ball.x - ball.radius < 0 || ball.x + ball.radius > WIDTH) ball.vx *= -1;
    if (ball.y - ball.radius < 0) ball.vy = Math.abs(ball.vy);

    if (ball.vy > 0 && ball.y + ball.radius >= paddle.y && ball.y - ball.radius <= paddle.y + paddle.height && ball.x >= paddle.x && ball.x <= paddle.x + paddle.width) {
      const offset = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
      ball.vx = offset * 5.2;
      ball.vy = -Math.max(3.6, Math.sqrt(36 - ball.vx * ball.vx));
      ball.y = paddle.y - ball.radius;
    }

    for (const brick of bricks) {
      if (!brick.active) continue;
      if (ball.x + ball.radius > brick.x && ball.x - ball.radius < brick.x + brick.width && ball.y + ball.radius > brick.y && ball.y - ball.radius < brick.y + brick.height) {
        brick.active = false;
        ball.vy *= -1;
        updateScore(10);
        break;
      }
    }

    if (ball.y - ball.radius > HEIGHT) {
      lives -= 1;
      paintLives();
      if (lives <= 0) finishGame(false);
      else resetBall();
    }
    if (bricks.every((brick) => !brick.active)) finishGame(true);
  }

  function frame(time) {
    const delta = lastFrame ? time - lastFrame : 16.67;
    lastFrame = time;
    if (state === 'playing') update(delta);
    draw();
    requestAnimationFrame(frame);
  }

  playButton.addEventListener('click', startGame);
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse' || event.buttons > 0 || event.pointerType === 'touch') movePaddleTo(event.clientX);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse') {
      movePaddleTo(event.clientX);
      canvas.setPointerCapture(event.pointerId);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') { keys.left = true; event.preventDefault(); }
    if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') { keys.right = true; event.preventDefault(); }
    if (event.code === 'Space' && state !== 'playing') { event.preventDefault(); startGame(); }
  });
  document.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') keys.left = false;
    if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') keys.right = false;
  });
  window.addEventListener('blur', () => { keys.left = false; keys.right = false; });

  for (const [id, direction] of [['move-left', 'left'], ['move-right', 'right']]) {
    const button = document.querySelector(`#${id}`);
    button.addEventListener('pointerdown', (event) => { event.preventDefault(); keys[direction] = true; button.setPointerCapture(event.pointerId); });
    button.addEventListener('pointerup', () => { keys[direction] = false; });
    button.addEventListener('pointercancel', () => { keys[direction] = false; });
    button.addEventListener('lostpointercapture', () => { keys[direction] = false; });
  }

  makeBricks();
  resetBall();
  requestAnimationFrame(frame);
})();
