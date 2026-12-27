(() => {
  const canvas = document.getElementById("tank");
  const ctx = canvas.getContext("2d");
  const clockEl = document.getElementById("clock");
  const moodEl = document.getElementById("mood");
  const feedBtn = document.getElementById("feedBtn");
  const nightBtn = document.getElementById("nightBtn");

  const fishKinds = [
    { name: "金宝", body: "#ffb347", fin: "#ff8a3d", belly: "#ffe0a3", size: 1.15, speed: 0.72 },
    { name: "蓝闪", body: "#4cc9f0", fin: "#3a86ff", belly: "#caf0f8", size: 0.92, speed: 0.95 },
    { name: "小丑", body: "#ff6b35", fin: "#f7f7f7", belly: "#ffd6c2", size: 0.88, speed: 0.84, stripe: true },
    { name: "紫裙", body: "#c77dff", fin: "#9b5de5", belly: "#f3d9ff", size: 1.05, speed: 0.64 },
    { name: "青柠", body: "#80ed99", fin: "#38b000", belly: "#d8f3dc", size: 0.78, speed: 1.05 },
    { name: "晚霞", body: "#ff8fab", fin: "#fb6f92", belly: "#ffe5ec", size: 0.98, speed: 0.76 },
    { name: "墨点", body: "#90e0ef", fin: "#0077b6", belly: "#e0fbfc", size: 0.7, speed: 1.12 },
  ];

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    night: false,
    time: 0,
    fish: [],
    food: [],
    bubbles: [],
    weeds: [],
    pebbles: [],
    ripples: [],
    lastFeed: 0,
  };

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    canvas.style.width = `${state.width}px`;
    canvas.style.height = `${state.height}px`;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    plantDecor();
  }

  function plantDecor() {
    state.weeds = Array.from({ length: 9 }, (_, i) => ({
      x: ((i + 0.4) / 9) * state.width + rand(-18, 18),
      h: rand(90, 210),
      w: rand(10, 18),
      sway: rand(0, Math.PI * 2),
      hue: rand(130, 165),
    }));
    state.pebbles = Array.from({ length: 28 }, () => ({
      x: rand(0, state.width),
      y: state.height - rand(8, 42),
      r: rand(4, 13),
      shade: rand(0.35, 0.7),
    }));
  }

  function makeFish(kind, index) {
    return {
      ...kind,
      x: rand(80, Math.max(120, state.width - 80)),
      y: rand(120, Math.max(180, state.height - 160)),
      vx: rand(-1, 1) || 0.6,
      vy: rand(-0.3, 0.3),
      dir: 1,
      phase: rand(0, Math.PI * 2),
      wander: rand(0, Math.PI * 2),
      hunger: rand(0.2, 0.8),
      bob: index * 0.7,
    };
  }

  function spawnFish() {
    state.fish = fishKinds.map((kind, index) => makeFish(kind, index));
  }

  function spawnBubble() {
    state.bubbles.push({
      x: rand(20, state.width - 20),
      y: state.height - 20,
      r: rand(2, 7),
      speed: rand(0.4, 1.3),
      drift: rand(-0.3, 0.3),
      wobble: rand(0, Math.PI * 2),
    });
  }

  function dropFood(x, y, count = 5) {
    for (let i = 0; i < count; i += 1) {
      state.food.push({
        x: x + rand(-18, 18),
        y: y + rand(-8, 8),
        vy: rand(0.35, 0.8),
        life: 1,
        eaten: false,
      });
    }
    state.ripples.push({ x, y, r: 6, life: 1 });
    state.lastFeed = performance.now();
    moodEl.textContent = "开饭了，鱼都游过来了";
  }

  function nearestFood(fish) {
    let best = null;
    let bestDist = Math.max(state.width, state.height);
    for (const pellet of state.food) {
      if (pellet.eaten) continue;
      const dist = Math.hypot(pellet.x - fish.x, pellet.y - fish.y);
      if (dist < bestDist) {
        best = pellet;
        bestDist = dist;
      }
    }
    return best;
  }

  function updateFish(fish, dt) {
    const nightSlow = state.night ? 0.62 : 1;
    const food = nearestFood(fish);
    fish.hunger = Math.min(1, fish.hunger + dt * 0.00004);
    fish.phase += dt * 0.012 * (0.8 + fish.speed);
    fish.wander += dt * 0.0015;

    let tx;
    let ty;
    if (food && fish.hunger > 0.18) {
      tx = food.x;
      ty = food.y;
    } else {
      tx = fish.x + Math.cos(fish.wander) * 80;
      ty = fish.y + Math.sin(fish.wander * 1.3 + fish.bob) * 36;
    }

    const ax = (tx - fish.x) * 0.0018;
    const ay = (ty - fish.y) * 0.0016;
    fish.vx += ax;
    fish.vy += ay;
    fish.vx *= 0.96;
    fish.vy *= 0.96;

    const maxSpeed = fish.speed * nightSlow * (food ? 2.1 : 1.25);
    const speed = Math.hypot(fish.vx, fish.vy) || 0.001;
    if (speed > maxSpeed) {
      fish.vx = (fish.vx / speed) * maxSpeed;
      fish.vy = (fish.vy / speed) * maxSpeed;
    }

    fish.x += fish.vx * dt * 0.06;
    fish.y += fish.vy * dt * 0.06 + Math.sin(state.time * 0.003 + fish.bob) * 0.12;

    const margin = 48 * fish.size;
    if (fish.x < margin) fish.vx += 0.08;
    if (fish.x > state.width - margin) fish.vx -= 0.08;
    if (fish.y < 90) fish.vy += 0.06;
    if (fish.y > state.height - 90) fish.vy -= 0.06;

    if (Math.abs(fish.vx) > 0.05) fish.dir = fish.vx >= 0 ? 1 : -1;

    if (food && Math.hypot(food.x - fish.x, food.y - fish.y) < 16 * fish.size) {
      food.eaten = true;
      food.life = 0;
      fish.hunger = 0;
      state.bubbles.push({
        x: fish.x,
        y: fish.y,
        r: rand(2, 4),
        speed: 0.8,
        drift: 0,
        wobble: 0,
      });
    }
  }

  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, state.height);
    if (state.night) {
      g.addColorStop(0, "#03141f");
      g.addColorStop(0.45, "#06283a");
      g.addColorStop(1, "#0b3a32");
    } else {
      g.addColorStop(0, "#1a7ea0");
      g.addColorStop(0.4, "#0e5f7a");
      g.addColorStop(1, "#0b4a45");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.save();
    ctx.globalAlpha = state.night ? 0.08 : 0.16;
    for (let i = 0; i < 7; i += 1) {
      const x = ((i + 0.5) / 7) * state.width + Math.sin(state.time * 0.0004 + i) * 30;
      const shaft = ctx.createLinearGradient(x, 0, x + 40, state.height);
      shaft.addColorStop(0, "rgba(255,255,255,0.55)");
      shaft.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 70, 0);
      ctx.lineTo(x + 10, state.height);
      ctx.lineTo(x - 50, state.height);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = state.night ? 0.08 : 0.14;
    ctx.strokeStyle = "#d7f6ff";
    ctx.lineWidth = 2;
    for (let y = 40; y < state.height * 0.7; y += 28) {
      ctx.beginPath();
      for (let x = 0; x <= state.width; x += 12) {
        const yy = y + Math.sin(x * 0.02 + state.time * 0.002 + y) * 6;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSand() {
    ctx.fillStyle = state.night ? "#3d4a32" : "#c2a46a";
    ctx.beginPath();
    ctx.moveTo(0, state.height);
    ctx.lineTo(0, state.height - 54);
    for (let x = 0; x <= state.width; x += 20) {
      ctx.lineTo(x, state.height - 50 + Math.sin(x * 0.02) * 6);
    }
    ctx.lineTo(state.width, state.height);
    ctx.fill();

    for (const pebble of state.pebbles) {
      ctx.fillStyle = `rgba(70, 58, 40, ${pebble.shade})`;
      ctx.beginPath();
      ctx.ellipse(pebble.x, pebble.y, pebble.r, pebble.r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWeeds() {
    for (const weed of state.weeds) {
      ctx.save();
      ctx.translate(weed.x, state.height - 46);
      ctx.strokeStyle = `hsla(${weed.hue}, 55%, ${state.night ? 28 : 38}%, 0.9)`;
      ctx.lineWidth = weed.w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const sway = Math.sin(state.time * 0.0016 + weed.sway) * 18;
      ctx.quadraticCurveTo(sway, -weed.h * 0.5, sway * 0.4, -weed.h);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFish(fish) {
    const s = 24 * fish.size;
    ctx.save();
    ctx.translate(fish.x, fish.y);
    ctx.scale(fish.dir, 1);
    ctx.rotate(Math.max(-0.35, Math.min(0.35, fish.vy * 0.25)));

    const tail = Math.sin(fish.phase) * 0.45;
    ctx.fillStyle = fish.fin;
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, 0);
    ctx.quadraticCurveTo(-s * 1.7, -s * (0.7 + tail), -s * 1.55, 0);
    ctx.quadraticCurveTo(-s * 1.7, s * (0.7 - tail), -s * 0.9, 0);
    ctx.fill();

    ctx.fillStyle = fish.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.15, s * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fish.belly;
    ctx.beginPath();
    ctx.ellipse(s * 0.08, s * 0.16, s * 0.72, s * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (fish.stripe) {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(-s * 0.15, -s * 0.58, s * 0.18, s * 1.16);
      ctx.fillRect(s * 0.28, -s * 0.5, s * 0.14, s * 1.0);
    }

    ctx.fillStyle = fish.fin;
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.1);
    ctx.quadraticCurveTo(s * 0.1, -s * 0.95, s * 0.45, -s * 0.12);
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(s * 0.55, -s * 0.12, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1a1a1a";
    ctx.beginPath();
    ctx.arc(s * 0.6, -s * 0.12, s * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawFood() {
    for (const pellet of state.food) {
      if (pellet.life <= 0) continue;
      ctx.fillStyle = `rgba(255, 214, 120, ${pellet.life})`;
      ctx.beginPath();
      ctx.arc(pellet.x, pellet.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBubbles() {
    ctx.strokeStyle = "rgba(230, 250, 255, 0.7)";
    ctx.lineWidth = 1.2;
    for (const bubble of state.bubbles) {
      ctx.beginPath();
      ctx.arc(bubble.x, bubble.y, bubble.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fill();
    }
  }

  function drawRipples() {
    for (const ripple of state.ripples) {
      ctx.strokeStyle = `rgba(255,255,255,${ripple.life * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, ripple.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function updateWorld(dt) {
    state.time += dt;
    if (Math.random() < 0.04) spawnBubble();

    for (const fish of state.fish) updateFish(fish, dt);

    for (const pellet of state.food) {
      if (pellet.eaten) continue;
      pellet.y += pellet.vy * dt * 0.06;
      pellet.x += Math.sin(state.time * 0.004 + pellet.y * 0.05) * 0.15;
      if (pellet.y > state.height - 58) pellet.life -= dt * 0.0008;
    }
    state.food = state.food.filter((pellet) => pellet.life > 0 && !pellet.eaten);

    for (const bubble of state.bubbles) {
      bubble.y -= bubble.speed * dt * 0.06;
      bubble.wobble += dt * 0.006;
      bubble.x += Math.sin(bubble.wobble) * 0.3 + bubble.drift;
    }
    state.bubbles = state.bubbles.filter((bubble) => bubble.y > -10);

    for (const ripple of state.ripples) {
      ripple.r += dt * 0.05;
      ripple.life -= dt * 0.0018;
    }
    state.ripples = state.ripples.filter((ripple) => ripple.life > 0);

    if (performance.now() - state.lastFeed > 3500 && state.food.length === 0) {
      const hungry = state.fish.some((fish) => fish.hunger > 0.7);
      moodEl.textContent = hungry
        ? state.night
          ? "夜里了，鱼也饿了"
          : "有鱼在找吃的"
        : state.night
          ? "夜里的鱼缸很安静"
          : "鱼儿正在闲逛";
    }
  }

  function draw() {
    drawBackground();
    drawWeeds();
    drawSand();
    drawFood();
    for (const fish of state.fish) drawFish(fish);
    drawBubbles();
    drawRipples();
  }

  function tickClock() {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString("zh-CN", { hour12: false });
    if (!nightBtn.dataset.manual) {
      const hour = now.getHours();
      const night = hour < 6 || hour >= 19;
      if (night !== state.night) setNight(night, false);
    }
  }

  function setNight(night, manual) {
    state.night = night;
    nightBtn.textContent = night ? "换成白天" : "换成夜里";
    if (manual) nightBtn.dataset.manual = "1";
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(40, now - last);
    last = now;
    updateWorld(dt);
    draw();
    requestAnimationFrame(frame);
  }

  canvas.addEventListener("pointerdown", (event) => {
    dropFood(event.clientX, event.clientY, 6);
  });

  feedBtn.addEventListener("click", () => {
    dropFood(state.width * 0.5, 120, 10);
  });

  nightBtn.addEventListener("click", () => {
    setNight(!state.night, true);
  });

  window.addEventListener("resize", resize);

  resize();
  spawnFish();
  for (let i = 0; i < 16; i += 1) spawnBubble();
  tickClock();
  setInterval(tickClock, 1000);
  requestAnimationFrame(frame);
})();
