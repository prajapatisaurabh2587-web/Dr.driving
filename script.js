(function () {
  "use strict";

  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = canvas.width;
  var H = canvas.height;

  var laneCount = 3;
  var roadMargin = 20;
  var roadWidth = W - roadMargin * 2;
  var laneWidth = roadWidth / laneCount;

  function laneCenter(i) {
    return roadMargin + laneWidth * i + laneWidth / 2;
  }

  var carW = 34;
  var carH = 58;

  var scoreEl = document.getElementById("score");
  var bestEl = document.getElementById("best");
  var speedEl = document.getElementById("speedout");
  var livesEl = document.getElementById("lives");
  var overlay = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlay-title");
  var overlayScore = document.getElementById("overlay-score");

  var best = Number(loadBest());

  function loadBest() {
    try {
      return window.localStorage.getItem("drDrivingBest") || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(val) {
    try {
      window.localStorage.setItem("drDrivingBest", val);
    } catch (e) {
      /* ignore if storage unavailable */
    }
  }

  bestEl.textContent = best;

  var state = {};

  function reset() {
    state = {
      playerLane: 1,
      playerX: laneCenter(1),
      targetX: laneCenter(1),
      speed: 3,
      maxSpeed: 9,
      minSpeed: 1.5,
      distance: 0,
      traffic: [],
      spawnTimer: 40,
      lives: 3,
      running: true,
      invincibleTimer: 0,
      roadOffset: 0
    };
    overlay.classList.add("hidden");
    livesEl.textContent = state.lives;
  }

  var trafficColors = ["#D85A30", "#BA7517", "#378ADD", "#1D9E75", "#D4537E"];

  function spawnTraffic() {
    var lane = Math.floor(Math.random() * laneCount);
    state.traffic.push({
      lane: lane,
      x: laneCenter(lane),
      y: -carH,
      speed: 2 + Math.random() * 1.5,
      color: trafficColors[Math.floor(Math.random() * trafficColors.length)]
    });
  }

  var keys = {};

  window.addEventListener("keydown", function (e) {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(e.key) !== -1) {
      e.preventDefault();
    }
    if (!keys[e.key]) {
      handleInputEdge(e.key);
    }
    keys[e.key] = true;
  });

  window.addEventListener("keyup", function (e) {
    keys[e.key] = false;
  });

  function handleInputEdge(key) {
    if (!state.running) return;
    if (key === "ArrowLeft") moveLane(-1);
    if (key === "ArrowRight") moveLane(1);
  }

  function moveLane(dir) {
    var newLane = Math.max(0, Math.min(laneCount - 1, state.playerLane + dir));
    state.playerLane = newLane;
    state.targetX = laneCenter(newLane);
  }

  document.getElementById("leftBtn").addEventListener("click", function () {
    moveLane(-1);
  });
  document.getElementById("rightBtn").addEventListener("click", function () {
    moveLane(1);
  });

  var gasHeld = false;
  var brakeHeld = false;
  var gasBtn = document.getElementById("gasBtn");
  var brakeBtn = document.getElementById("brakeBtn");

  function bindHold(el, setter) {
    el.addEventListener("pointerdown", function () {
      setter(true);
    });
    el.addEventListener("pointerup", function () {
      setter(false);
    });
    el.addEventListener("pointerleave", function () {
      setter(false);
    });
    el.addEventListener("pointercancel", function () {
      setter(false);
    });
  }

  bindHold(gasBtn, function (v) {
    gasHeld = v;
  });
  bindHold(brakeBtn, function (v) {
    brakeHeld = v;
  });

  document.getElementById("restartBtn").addEventListener("click", reset);

  function endGame() {
    state.running = false;
    var finalScore = Math.floor(state.distance / 10);
    if (finalScore > best) {
      best = finalScore;
      saveBest(best);
      bestEl.textContent = best;
    }
    overlayTitle.textContent = "Game over";
    overlayScore.textContent = "Score: " + finalScore;
    overlay.classList.remove("hidden");
  }

  function loseLife() {
    state.lives -= 1;
    livesEl.textContent = state.lives;
    if (state.lives <= 0) {
      endGame();
      return;
    }
    state.invincibleTimer = 90;
    state.traffic = [];
  }

  function update() {
    if (!state.running) return;

    var gas = keys.ArrowUp || gasHeld;
    var brake = keys.ArrowDown || brakeHeld;

    if (gas) {
      state.speed = Math.min(state.maxSpeed, state.speed + 0.08);
    } else if (brake) {
      state.speed = Math.max(state.minSpeed, state.speed - 0.15);
    } else {
      state.speed = Math.max(state.minSpeed, state.speed - 0.02);
    }

    state.playerX += (state.targetX - state.playerX) * 0.25;

    state.distance += state.speed;
    state.roadOffset = (state.roadOffset + state.speed) % 40;

    if (state.invincibleTimer > 0) {
      state.invincibleTimer -= 1;
    }

    state.spawnTimer -= state.speed;
    if (state.spawnTimer <= 0) {
      spawnTraffic();
      state.spawnTimer = 55 - Math.min(30, state.distance / 40);
    }

    var i;
    for (i = 0; i < state.traffic.length; i++) {
      var t = state.traffic[i];
      t.y += state.speed - t.speed * 0.3 + 1.2;
    }
    state.traffic = state.traffic.filter(function (t) {
      return t.y < H + carH;
    });

    if (state.invincibleTimer <= 0) {
      var playerY = H - 100;
      for (i = 0; i < state.traffic.length; i++) {
        var tt = state.traffic[i];
        var dx = Math.abs(tt.x - state.playerX);
        var dy = Math.abs(tt.y - playerY);
        if (dx < carW * 0.75 && dy < carH * 0.75) {
          loseLife();
          break;
        }
      }
    }

    scoreEl.textContent = Math.floor(state.distance / 10);
    speedEl.textContent = Math.round(state.speed * 10);
  }

  function drawCar(x, y, color, faded) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = faded ? 0.4 : 1;
    ctx.fillStyle = color;
    roundRectPath(-carW / 2, -carH / 2, carW, carH, 8);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    roundRectPath(-carW / 2 + 5, -carH / 2 + 8, carW - 10, 16, 4);
    ctx.fill();
    ctx.restore();
  }

  function roundRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    ctx.fillStyle = "#3a3f4b";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#2c2f38";
    ctx.fillRect(roadMargin - 6, 0, 4, H);
    ctx.fillRect(roadMargin + roadWidth + 2, 0, 4, H);

    ctx.strokeStyle = "#5a5f6d";
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 18]);
    for (var i = 1; i < laneCount; i++) {
      ctx.beginPath();
      ctx.moveTo(roadMargin + laneWidth * i, -40 + state.roadOffset);
      ctx.lineTo(roadMargin + laneWidth * i, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (var j = 0; j < state.traffic.length; j++) {
      var t = state.traffic[j];
      drawCar(t.x, t.y, t.color, false);
    }

    var faded = state.invincibleTimer > 0 && Math.floor(state.invincibleTimer / 6) % 2 === 0;
    drawCar(state.playerX, H - 100, "#0C447C", faded);

    requestAnimationFrame(loop);
  }

  function loop() {
    update();
    draw();
  }

  reset();
  requestAnimationFrame(loop);
})();
