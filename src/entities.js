(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, environment } = AlpineGame;
  const { ICEFIELD, PLAYER, CRYSTALS, COLORS } = CONFIG;

  function initWorldObjects(state) {
    // Chunky frosted cartoon ice-boulders forming inviting sightlines across the basin
    state.boulders = [
      { x: 344, y: 382, radius: 31, seed: 1 },
      { x: 936, y: 380, radius: 33, seed: 2 },
      { x: 428, y: 552, radius: 27, seed: 3 },
      { x: 862, y: 548, radius: 29, seed: 4 },
    ];

    state.crystals = [];
    for (let i = 0; i < CRYSTALS.initialCount; i += 1) {
      spawnCrystal(state);
    }
  }

  function isPositionClear(state, x, y, clearance) {
    const clamped = environment.clampPointToIcefield(x, y, clearance + 20);
    if (clamped.hit) return false;

    for (const boulder of state.boulders) {
      if (Math.hypot(x - boulder.x, y - boulder.y) < boulder.radius + clearance + 18) {
        return false;
      }
    }

    for (const crystal of state.crystals) {
      if (Math.hypot(x - crystal.x, y - crystal.y) < crystal.radius + clearance + 44) {
        return false;
      }
    }

    if (Math.hypot(x - state.player.x, y - state.player.y) < state.player.radius + clearance + 76) {
      return false;
    }

    return true;
  }

  function spawnCrystal(state) {
    const padX = 72;
    const padY = 56;
    let x = PLAYER.spawnX;
    let y = PLAYER.spawnY - 88;

    for (let attempt = 0; attempt < 50; attempt += 1) {
      const rx = ICEFIELD.x + padX + Math.random() * (ICEFIELD.width - padX * 2);
      const ry = ICEFIELD.y + padY + Math.random() * (ICEFIELD.height - padY * 2);
      if (isPositionClear(state, rx, ry, CRYSTALS.radius)) {
        x = rx;
        y = ry;
        break;
      }
    }

    state.crystals.push({
      x,
      y,
      radius: CRYSTALS.radius,
      phase: Math.random() * Math.PI * 2,
      spawnScale: 0,
    });
  }

  function emitBurst(state, x, y, count, color, speedMin, speedMax) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3.8,
        life: 0.35 + Math.random() * 0.32,
        maxLife: 0.67,
        color,
      });
    }
  }

  function updateGameplay(state, input, dt) {
    const player = state.player;
    const move = input.getMoveVector();

    state.runTime += dt;
    state.screenShake = Math.max(0, state.screenShake - dt * 18);
    player.bumpFlash = Math.max(0, player.bumpFlash - dt * 4);

    // Smooth glacial acceleration & low-friction glide
    if (move.x !== 0 || move.y !== 0) {
      player.vx += move.x * PLAYER.acceleration * dt;
      player.vy += move.y * PLAYER.acceleration * dt;
      player.facingX = move.x;
      player.facingY = move.y;
    }

    const damping = Math.exp(-PLAYER.iceFriction * dt);
    player.vx *= damping;
    player.vy *= damping;

    const speed = Math.hypot(player.vx, player.vy);
    if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
    }

    if (speed > 26) {
      player.stride += speed * dt * 0.045;
      player.trailTimer += dt;
      if (player.trailTimer >= 0.042) {
        player.trailTimer = 0;
        const perpX = -player.vy / speed;
        const perpY = player.vx / speed;
        state.skidMarks.push({
          x: player.x,
          y: player.y + 9,
          perpX,
          perpY,
          alpha: Math.min(0.55, (speed / PLAYER.maxSpeed) * 0.55),
          life: 1.45,
          maxLife: 1.45,
        });
        if (state.skidMarks.length > 74) {
          state.skidMarks.shift();
        }
      }
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Snowbank boundary collision with soft ice bounce
    const bound = environment.clampPointToIcefield(player.x, player.y, player.radius);
    if (bound.hit) {
      player.x = bound.x;
      player.y = bound.y;
      const vn = player.vx * bound.nx + player.vy * bound.ny;
      if (vn < 0) {
        player.vx -= (1 + PLAYER.bounceDamping) * vn * bound.nx;
        player.vy -= (1 + PLAYER.bounceDamping) * vn * bound.ny;
        if (Math.abs(vn) > 105) {
          emitBurst(state, player.x - bound.nx * player.radius, player.y - bound.ny * player.radius, 7, "#ffffff", 35, 95);
        }
      }
    }

    // Frosted boulder collisions
    for (const boulder of state.boulders) {
      const dx = player.x - boulder.x;
      const dy = player.y - boulder.y;
      const dist = Math.hypot(dx, dy);
      const minDist = player.radius + boulder.radius;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        player.x = boulder.x + nx * minDist;
        player.y = boulder.y + ny * minDist;

        const vn = player.vx * nx + player.vy * ny;
        if (vn < 0) {
          player.vx -= (1 + 0.58) * vn * nx;
          player.vy -= (1 + 0.58) * vn * ny;
          if (Math.abs(vn) > 80) {
            player.bumpFlash = 1;
            state.screenShake = Math.min(4.5, Math.abs(vn) * 0.015);
            emitBurst(state, boulder.x + nx * boulder.radius, boulder.y + ny * boulder.radius, 9, "#e6f7ff", 40, 125);
          }
        }
      }
    }

    // Crystal collection & instant respawn
    for (let i = state.crystals.length - 1; i >= 0; i -= 1) {
      const crystal = state.crystals[i];
      crystal.spawnScale = Math.min(1, crystal.spawnScale + dt * 5.2);

      const dist = Math.hypot(player.x - crystal.x, player.y - crystal.y);
      if (dist < player.radius + crystal.radius + 4) {
        state.score += CRYSTALS.points;
        state.crystalsCollected += 1;
        if (state.score > state.bestScore) {
          state.bestScore = state.score;
        }
        emitBurst(state, crystal.x, crystal.y, 12, COLORS.crystalLight, 55, 170);
        emitBurst(state, crystal.x, crystal.y, 6, COLORS.crystalCore, 30, 100);
        state.crystals.splice(i, 1);
        spawnCrystal(state);
      }
    }

    // Update skid marks
    for (let i = state.skidMarks.length - 1; i >= 0; i -= 1) {
      state.skidMarks[i].life -= dt;
      if (state.skidMarks[i].life <= 0) {
        state.skidMarks.splice(i, 1);
      }
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  function drawSkidMarks(ctx, state) {
    ctx.save();
    for (const mark of state.skidMarks) {
      const a = (mark.life / mark.maxLife) * mark.alpha;
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      const offset = 6;
      ctx.beginPath();
      ctx.arc(mark.x + mark.perpX * offset, mark.y + mark.perpY * offset, 2, 0, Math.PI * 2);
      ctx.arc(mark.x - mark.perpX * offset, mark.y - mark.perpY * offset, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBoulder(ctx, boulder) {
    ctx.save();
    ctx.translate(boulder.x, boulder.y);
    const r = boulder.radius;

    // Grounded cool shadow on the ice
    ctx.fillStyle = "rgba(32, 84, 120, 0.28)";
    ctx.beginPath();
    ctx.ellipse(-6, r * 0.5, r * 1.06, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main chunky cartoon rock silhouette
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, r * 0.22);
    ctx.quadraticCurveTo(-r * 0.88, -r * 0.44, -r * 0.42, -r * 0.72);
    ctx.lineTo(r * 0.08, -r * 0.88);
    ctx.lineTo(r * 0.72, -r * 0.52);
    ctx.quadraticCurveTo(r * 1.02, -r * 0.08, r * 0.92, r * 0.34);
    ctx.lineTo(r * 0.48, r * 0.68);
    ctx.lineTo(-r * 0.52, r * 0.72);
    ctx.closePath();
    ctx.fillStyle = COLORS.rockDark;
    ctx.fill();

    // Cel-shaded mid-tone band
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.72);
    ctx.lineTo(r * 0.08, -r * 0.88);
    ctx.lineTo(r * 0.72, -r * 0.52);
    ctx.lineTo(r * 0.92, r * 0.24);
    ctx.lineTo(r * 0.14, r * 0.2);
    ctx.lineTo(-r * 0.28, -r * 0.1);
    ctx.closePath();
    ctx.fillStyle = COLORS.rockMid;
    ctx.fill();

    // Bright icy right-top facet
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 0.88);
    ctx.lineTo(r * 0.72, -r * 0.52);
    ctx.lineTo(r * 0.92, r * 0.06);
    ctx.lineTo(r * 0.22, -r * 0.12);
    ctx.closePath();
    ctx.fillStyle = COLORS.rockLight;
    ctx.fill();

    // Clean cartoon ink outline on rock
    ctx.beginPath();
    ctx.moveTo(-r * 0.96, r * 0.22);
    ctx.quadraticCurveTo(-r * 0.88, -r * 0.44, -r * 0.42, -r * 0.72);
    ctx.lineTo(r * 0.08, -r * 0.88);
    ctx.lineTo(r * 0.72, -r * 0.52);
    ctx.quadraticCurveTo(r * 1.02, -r * 0.08, r * 0.92, r * 0.34);
    ctx.lineTo(r * 0.48, r * 0.68);
    ctx.lineTo(-r * 0.52, r * 0.72);
    ctx.closePath();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Cute scalloped marshmallow snow cap on top
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, -r * 0.4);
    ctx.quadraticCurveTo(-r * 0.12, -r * 1.08, r * 0.74, -r * 0.44);
    ctx.quadraticCurveTo(r * 0.52, -r * 0.16, r * 0.24, -r * 0.34);
    ctx.quadraticCurveTo(-r * 0.08, -r * 0.12, -r * 0.34, -r * 0.32);
    ctx.quadraticCurveTo(-r * 0.56, -r * 0.22, -r * 0.68, -r * 0.4);
    ctx.closePath();
    ctx.fillStyle = COLORS.snowHighlight;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tiny crystal sparkle accent tucked beside the snow cap
    ctx.fillStyle = COLORS.cliffLight;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.42, r * 0.32);
    ctx.lineTo(r * 0.66, -r * 0.08);
    ctx.lineTo(r * 0.78, r * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawCrystal(ctx, crystal, elapsed) {
    const bob = Math.sin(elapsed * 3.2 + crystal.phase) * 4.2;
    const scale = crystal.spawnScale;
    const pulse = 0.75 + Math.sin(elapsed * 4.4 + crystal.phase) * 0.25;

    ctx.save();
    ctx.translate(crystal.x, crystal.y);
    ctx.scale(scale, scale);

    // Grounded soft oval shadow on ice
    ctx.fillStyle = "rgba(22, 80, 118, 0.26)";
    ctx.beginPath();
    ctx.ellipse(0, 15, 12 - bob * 0.35, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vibrant cartoon aura halo
    const glow = ctx.createRadialGradient(0, bob, 3, 0, bob, 29 * pulse);
    glow.addColorStop(0, "rgba(120, 238, 255, 0.65)");
    glow.addColorStop(0.55, "rgba(56, 200, 240, 0.2)");
    glow.addColorStop(1, "rgba(56, 200, 240, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, bob, 29 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    // Main faceted glacier gem body
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-11, -1);
    ctx.lineTo(0, 14);
    ctx.lineTo(11, -1);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalBody;
    ctx.fill();

    // Shaded left facet
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-11, -1);
    ctx.lineTo(0, 14);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalDeep;
    ctx.fill();

    // Bright upper-right facet
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(11, -1);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalLight;
    ctx.fill();

    // Crisp cartoon outline
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-11, -1);
    ctx.lineTo(0, 14);
    ctx.lineTo(11, -1);
    ctx.closePath();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Glossy white gem highlight slash
    ctx.beginPath();
    ctx.moveTo(1, -12);
    ctx.lineTo(6.5, -2.5);
    ctx.lineTo(1, 1.5);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalCore;
    ctx.fill();

    ctx.restore();
  }

  function drawPlayer(ctx, player, elapsed) {
    const speed = Math.hypot(player.vx, player.vy);
    const leanX = (player.vx / PLAYER.maxSpeed) * 4.5;
    const sway = speed > 24 ? Math.sin(player.stride) * 2.4 : Math.sin(elapsed * 2.6) * 0.9;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Cool oval ice shadow
    ctx.fillStyle = "rgba(28, 76, 112, 0.3)";
    ctx.beginPath();
    ctx.ellipse(-2, 14, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Little boots & ice skate blades
    ctx.strokeStyle = COLORS.playerDark;
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 12 + sway * 0.45);
    ctx.lineTo(-7 + player.facingX * 6, 14 + sway * 0.45);
    ctx.moveTo(8, 12 - sway * 0.45);
    ctx.lineTo(7 + player.facingX * 6, 14 - sway * 0.45);
    ctx.stroke();

    // Flowing bold-outlined cartoon scarf
    const scarfDirX = speed > 20 ? -player.vx / speed : -1;
    const scarfDirY = speed > 20 ? -player.vy / speed : 0.12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leanX * 0.5, -5);
    ctx.quadraticCurveTo(
      scarfDirX * 15 + leanX * 0.4,
      -4 + scarfDirY * 8 + Math.sin(elapsed * 9) * 3,
      scarfDirX * 24,
      -1 + scarfDirY * 12 + Math.cos(elapsed * 9) * 3.5
    );
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 8.4;
    ctx.stroke();
    ctx.strokeStyle = COLORS.playerScarf;
    ctx.lineWidth = 4.8;
    ctx.stroke();

    // Cute mittens swinging with motion
    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(leanX * 0.4 - 13, 0 - sway * 0.7, 4.4, 0, Math.PI * 2);
    ctx.arc(leanX * 0.4 + 13, 0 + sway * 0.7, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Puffy coral winter parka body
    ctx.fillStyle = player.bumpFlash > 0.2 ? "#fff6e0" : COLORS.playerSuit;
    ctx.beginPath();
    ctx.ellipse(leanX * 0.4, -1, 13.5, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle left cel-shade on parka
    if (player.bumpFlash <= 0.2) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = COLORS.playerSuitShade;
      ctx.beginPath();
      ctx.ellipse(leanX * 0.4 - 9, 2, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(leanX * 0.4, -1, 13.5, 12.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Fluffy white hood trim
    ctx.fillStyle = COLORS.playerTrim;
    ctx.beginPath();
    ctx.arc(leanX * 0.7, -12, 10.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Cute cartoon head/beanie crown
    ctx.fillStyle = COLORS.playerDark;
    ctx.beginPath();
    ctx.arc(leanX * 0.7, -13.5, 8.2, 0, Math.PI * 2);
    ctx.fill();

    // Little bobble pom-pom on beanie
    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(leanX * 0.7, -23.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rosy cheeks peeking below goggles
    const fx = leanX * 0.7 + player.facingX * 2.4;
    const fy = -11.5 + Math.max(-1.5, player.facingY * 2.2);
    ctx.fillStyle = COLORS.playerBlush;
    ctx.beginPath();
    ctx.arc(fx - 5.2, fy + 3.2, 1.9, 0, Math.PI * 2);
    ctx.arc(fx + 5.2, fy + 3.2, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Glossy sky-cyan cartoon snow goggles
    ctx.fillStyle = COLORS.crystalLight;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(fx - 6.2, fy - 3, 12.4, 5.4, 2.5);
    ctx.fill();
    ctx.stroke();

    // Specular shine dot on goggles
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(fx - 2.6, fy - 1.2, 2.2, 1, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles(ctx, state) {
    ctx.save();
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "rgba(34, 63, 89, 0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  AlpineGame.entities = {
    initWorldObjects,
    updateGameplay,
    drawSkidMarks,
    drawBoulder,
    drawCrystal,
    drawPlayer,
    drawParticles,
  };
})();
