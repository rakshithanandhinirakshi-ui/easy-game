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

  function getBoulderCollider(boulder) {
    return {
      x: boulder.x,
      y: boulder.y + boulder.radius * 0.14,
      radius: boulder.radius * 0.9,
    };
  }

  function getPlayerCollider(player) {
    return {
      x: player.x,
      y: player.y + player.colliderOffsetY,
      radius: player.radius,
    };
  }

  function clampPlayerToPlayableArea(player) {
    const colY = player.y + player.colliderOffsetY;
    // Extra small top pad keeps the character's hood crisp below the north cliff overhang
    const bound = environment.clampPointToIcefield(player.x, colY, player.radius + 4);
    const minTopY = ICEFIELD.y + player.radius + 10;

    let hit = bound.hit;
    let nx = bound.nx;
    let ny = bound.ny;
    let px = bound.x;
    let py = bound.y;

    if (py < minTopY) {
      py = minTopY;
      hit = true;
      nx = 0;
      ny = 1;
    }

    if (hit) {
      player.x = px;
      player.y = py - player.colliderOffsetY;
    }

    return { hit, nx, ny, x: player.x, y: py };
  }

  function isPositionClear(state, x, y, clearance) {
    const clamped = environment.clampPointToIcefield(x, y, clearance + 22);
    if (clamped.hit || y < ICEFIELD.y + clearance + 26) return false;

    for (const boulder of state.boulders) {
      const bc = getBoulderCollider(boulder);
      if (Math.hypot(x - bc.x, y - bc.y) < bc.radius + clearance + 18) {
        return false;
      }
    }

    for (const crystal of state.crystals) {
      if (Math.hypot(x - crystal.x, y - crystal.y) < crystal.radius + clearance + 44) {
        return false;
      }
    }

    const pc = getPlayerCollider(state.player);
    if (Math.hypot(x - pc.x, y - pc.y) < pc.radius + clearance + 76) {
      return false;
    }

    return true;
  }

  function spawnCrystal(state) {
    const padX = 72;
    const padY = 58;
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
        size: 2.5 + Math.random() * 3.6,
        life: 0.3 + Math.random() * 0.3,
        maxLife: 0.6,
        color,
      });
    }
  }

  function emitFootstepPuff(state, x, y) {
    for (let i = 0; i < 3; i += 1) {
      const angle = Math.PI * 2 * (i / 3) + Math.random() * 1.4;
      const speed = 14 + Math.random() * 24;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.55 - 8,
        size: 2.2 + Math.random() * 2.2,
        life: 0.24 + Math.random() * 0.16,
        maxLife: 0.4,
        color: "rgba(244, 252, 255, 0.9)",
      });
    }
  }

  function applyCollisionImpact(state, player, nx, ny, impactX, impactY, bounce, source) {
    const vn = player.vx * nx + player.vy * ny;
    if (vn < 0) {
      // Remove inward component and add soft rebound so sliding along edges stays buttery smooth
      player.vx -= (1 + bounce) * vn * nx;
      player.vy -= (1 + bounce) * vn * ny;

      const impactSpeed = Math.abs(vn);
      if (impactSpeed > 75 && player.bumpCooldown <= 0) {
        player.bumpCooldown = 0.16;
        player.bumpFlash = source === "boulder" ? 0.9 : 0.4;
        player.squashX = Math.abs(nx) > Math.abs(ny) ? 0.84 : 1.14;
        player.squashY = Math.abs(nx) > Math.abs(ny) ? 1.14 : 0.84;
        state.screenShake = Math.min(4, impactSpeed * 0.014);
        emitBurst(state, impactX, impactY, source === "boulder" ? 8 : 6, "#eef9ff", 30, 105);
      }
    }
    player.lastCollision = { source, nx, ny, x: impactX, y: impactY };
  }

  // Multi-pass iterative collision resolver prevents tunneling or getting wedged between rocks & banks
  function resolvePlayerCollisions(state) {
    const player = state.player;
    player.lastCollision = null;

    for (let pass = 0; pass < PLAYER.collisionPasses; pass += 1) {
      // 1. Frosted boulder circular colliders
      for (const boulder of state.boulders) {
        const pc = getPlayerCollider(player);
        const bc = getBoulderCollider(boulder);
        const dx = pc.x - bc.x;
        const dy = pc.y - bc.y;
        const dist = Math.hypot(dx, dy);
        const minDist = pc.radius + bc.radius;

        if (dist < minDist) {
          const nx = dist > 0.0001 ? dx / dist : 0;
          const ny = dist > 0.0001 ? dy / dist : 1;
          const overlap = minDist - dist;
          player.x += nx * overlap;
          player.y += ny * overlap;

          if (pass === 0) {
            applyCollisionImpact(
              state,
              player,
              nx,
              ny,
              bc.x + nx * bc.radius,
              bc.y + ny * bc.radius,
              0.46,
              "boulder"
            );
          }
        }
      }

      // 2. Rounded icefield shoreline playable-area boundary
      const bound = clampPlayerToPlayableArea(player);
      if (bound.hit && pass === 0) {
        applyCollisionImpact(
          state,
          player,
          bound.nx,
          bound.ny,
          bound.x - bound.nx * player.radius,
          bound.y - bound.ny * player.radius,
          PLAYER.bounceDamping,
          "boundary"
        );
      }
    }
  }

  function updateBlinkAndRelax(player, dt) {
    // Relax squash & stretch smoothly back to neutral
    const spring = Math.min(1, dt * 14);
    player.squashX += (1 - player.squashX) * spring;
    player.squashY += (1 - player.squashY) * spring;

    // Gentle periodic cartoon blink
    player.blinkTimer -= dt;
    if (player.blinkTimer <= 0) {
      if (player.isBlinking) {
        player.isBlinking = false;
        player.blinkTimer = 2.4 + Math.random() * 2.2;
      } else {
        player.isBlinking = true;
        player.blinkTimer = 0.13;
      }
    }
  }

  function updatePlayerIdle(player, dt, elapsed = 0) {
    player.isMoving = false;
    player.moveBlend = Math.max(0, player.moveBlend - dt * 8);
    player.bob = Math.sin(elapsed * 2.6) * 0.85;
    player.bumpFlash = Math.max(0, player.bumpFlash - dt * 4);
    player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
    updateBlinkAndRelax(player, dt);
  }

  function updateFacingFromInput(player, targetX, targetY, dt) {
    const turnRate = Math.min(1, dt * 14);
    player.facingX += (targetX - player.facingX) * turnRate;
    player.facingY += (targetY - player.facingY) * turnRate;

    if (Math.abs(targetX) > Math.abs(targetY) * 1.15) {
      player.facingDir = targetX < 0 ? "left" : "right";
    } else if (Math.abs(targetY) > 0.1) {
      player.facingDir = targetY < 0 ? "up" : "down";
    }
  }

  function updateGameplay(state, input, dt) {
    const player = state.player;
    const move = input.getMoveVector();

    state.runTime += dt;
    state.screenShake = Math.max(0, state.screenShake - dt * 18);
    player.bumpFlash = Math.max(0, player.bumpFlash - dt * 4);
    player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
    updateBlinkAndRelax(player, dt);

    // Crisp responsive acceleration with gentle snow/ice glide momentum
    const hasInput = move.x !== 0 || move.y !== 0;
    if (hasInput) {
      player.vx += move.x * PLAYER.acceleration * dt;
      player.vy += move.y * PLAYER.acceleration * dt;
      updateFacingFromInput(player, move.x, move.y, dt);
    }

    const damping = Math.exp(-PLAYER.iceFriction * dt);
    player.vx *= damping;
    player.vy *= damping;

    let speed = Math.hypot(player.vx, player.vy);
    if (speed < 6 && !hasInput) {
      player.vx = 0;
      player.vy = 0;
      speed = 0;
    } else if (speed > PLAYER.maxSpeed) {
      player.vx = (player.vx / speed) * PLAYER.maxSpeed;
      player.vy = (player.vy / speed) * PLAYER.maxSpeed;
      speed = PLAYER.maxSpeed;
    }

    // Smooth walk-cycle & stride animation state
    player.isMoving = speed > 16;
    const targetBlend = Math.min(1, speed / (PLAYER.maxSpeed * 0.55));
    player.moveBlend += (targetBlend - player.moveBlend) * Math.min(1, dt * 12);

    if (player.isMoving) {
      player.walkCycle += speed * dt * PLAYER.walkCycleSpeed;
      player.stride = player.walkCycle;
      player.bob = -Math.abs(Math.sin(player.walkCycle)) * 3.8 * player.moveBlend;

      // Subtle alternating footstep boot prints & snow puffs
      const stepFreq = Math.max(0.14, PLAYER.stepInterval * (PLAYER.maxSpeed / Math.max(120, speed)));
      player.stepTimer += dt;
      if (player.stepTimer >= stepFreq) {
        player.stepTimer = 0;
        player.stepSide *= -1;
        const perpX = -player.vy / speed;
        const perpY = player.vx / speed;
        const footX = player.x + perpX * (6.2 * player.stepSide);
        const footY = player.y + 11 + perpY * (3.2 * player.stepSide);

        state.skidMarks.push({
          x: footX,
          y: footY,
          angle: Math.atan2(player.vy, player.vx),
          alpha: 0.42,
          life: 1.85,
          maxLife: 1.85,
        });
        if (state.skidMarks.length > 64) {
          state.skidMarks.shift();
        }
        emitFootstepPuff(state, footX, footY);
      }
    } else {
      player.bob = Math.sin(state.elapsed * 2.8) * 0.85;
      player.stepTimer = 0;
    }

    // Move player & solve all collisions cleanly
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    resolvePlayerCollisions(state);

    // Crystal collection & instant respawn
    const pc = getPlayerCollider(player);
    for (let i = state.crystals.length - 1; i >= 0; i -= 1) {
      const crystal = state.crystals[i];
      crystal.spawnScale = Math.min(1, crystal.spawnScale + dt * 5.2);

      const dist = Math.hypot(pc.x - crystal.x, pc.y - crystal.y);
      if (dist < pc.radius + crystal.radius + 6) {
        state.score += CRYSTALS.points;
        state.crystalsCollected += 1;
        if (state.score > state.bestScore) {
          state.bestScore = state.score;
        }
        // Happy little jump-squash on pickup!
        player.squashX = 1.16;
        player.squashY = 0.86;
        emitBurst(state, crystal.x, crystal.y, 12, COLORS.crystalLight, 55, 170);
        emitBurst(state, crystal.x, crystal.y, 6, COLORS.crystalCore, 30, 100);
        state.crystals.splice(i, 1);
        spawnCrystal(state);
      }
    }

    // Update fading boot prints
    for (let i = state.skidMarks.length - 1; i >= 0; i -= 1) {
      state.skidMarks[i].life -= dt;
      if (state.skidMarks[i].life <= 0) {
        state.skidMarks.splice(i, 1);
      }
    }

    // Update snow/sparkle particles
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.93;
      p.vy *= 0.93;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  function drawSkidMarks(ctx, state) {
    ctx.save();
    for (const mark of state.skidMarks) {
      const a = (mark.life / mark.maxLife) * mark.alpha;
      ctx.save();
      ctx.translate(mark.x, mark.y);
      ctx.rotate(mark.angle || 0);
      ctx.fillStyle = `rgba(38, 96, 134, ${a * 0.65})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.55})`;
      ctx.beginPath();
      ctx.ellipse(-1, -0.7, 3.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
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

  function drawBoot(ctx, x, y, facingX, isRaised) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = COLORS.playerDark;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(facingX * 2.4, 0, 5.8, isRaised ? 3.8 : 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute white boot cuff
    ctx.fillStyle = COLORS.playerTrim;
    ctx.beginPath();
    ctx.ellipse(0, -2.4, 4.4, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBackpack(ctx, x, y, width, height) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#b57445";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.roundRect(-width / 2, -height / 2, width, height, 5);
    ctx.fill();
    ctx.stroke();

    // Warm cream flap strap
    ctx.fillStyle = "#e8be7d";
    ctx.beginPath();
    ctx.roundRect(-width / 2 + 1.5, -height / 2 + 1.5, width - 3, height * 0.42, 4);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cute brass buckle dot
    ctx.fillStyle = COLORS.playerScarf;
    ctx.beginPath();
    ctx.arc(0, 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(ctx, player, elapsed) {
    const speed = Math.hypot(player.vx, player.vy);
    const blend = player.moveBlend;
    const strideSin = Math.sin(player.walkCycle) * blend;
    const strideCos = Math.cos(player.walkCycle) * blend;
    const bobY = player.bob || 0;
    const leanX = (player.vx / PLAYER.maxSpeed) * 4.2;
    const bodyTilt = (player.vx / PLAYER.maxSpeed) * 0.14;
    const facingUp = player.facingDir === "up";
    const facingSide = player.facingDir === "left" || player.facingDir === "right";

    ctx.save();
    ctx.translate(player.x, player.y);

    // Grounded oval shadow aligned to collider feet (shrinks gently on bounce)
    const shadowScale = 1 - Math.abs(bobY) * 0.04;
    ctx.fillStyle = "rgba(28, 76, 112, 0.3)";
    ctx.beginPath();
    ctx.ellipse(0, player.colliderOffsetY + 9, 17 * shadowScale, 7.2 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated stepping winter boots & legs
    const isSide = Math.abs(player.facingX) > Math.abs(player.facingY) * 0.9;
    const leftLift = Math.max(0, strideCos) * 4.8;
    const rightLift = Math.max(0, -strideCos) * 4.8;
    const leftFootX = isSide ? strideSin * 8.5 : -6.2;
    const leftFootY = 12 + (isSide ? -leftLift : strideSin * 4.6 - leftLift * 0.5);
    const rightFootX = isSide ? -strideSin * 8.5 : 6.2;
    const rightFootY = 12 + (isSide ? -rightLift : -strideSin * 4.6 - rightLift * 0.5);

    // Cute dark trouser leg joints
    ctx.strokeStyle = COLORS.playerDark;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-5.5, 4 + bobY * 0.6);
    ctx.lineTo(leftFootX, leftFootY);
    ctx.moveTo(5.5, 4 + bobY * 0.6);
    ctx.lineTo(rightFootX, rightFootY);
    ctx.stroke();

    drawBoot(ctx, leftFootX, leftFootY, player.facingX, leftLift > 1.5);
    drawBoot(ctx, rightFootX, rightFootY, player.facingX, rightLift > 1.5);

    // Apply bouncy torso & head transform (tilt + squash/stretch)
    ctx.save();
    ctx.translate(leanX * 0.45, bobY);
    ctx.rotate(bodyTilt);
    ctx.scale(player.squashX, player.squashY);

    // Flowing bold-outlined cartoon scarf fluttering behind movement (or breeze when idle)
    const scarfDirX = speed > 18 ? -player.vx / speed : -player.facingX || -1;
    const scarfDirY = speed > 18 ? -player.vy / speed : 0.14;
    const wave1 = Math.sin(elapsed * (speed > 20 ? 11 : 4.2)) * (speed > 20 ? 3.5 : 2.2);
    const wave2 = Math.cos(elapsed * (speed > 20 ? 11 : 4.2)) * (speed > 20 ? 4.2 : 2.6);

    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(
      scarfDirX * 15,
      -5 + scarfDirY * 8 + wave1,
      scarfDirX * 25,
      -1 + scarfDirY * 12 + wave2
    );
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 8.4;
    ctx.stroke();
    ctx.strokeStyle = COLORS.playerScarf;
    ctx.lineWidth = 4.8;
    ctx.stroke();

    // Backpack peeks behind shoulder when facing side/down
    if (!facingUp && facingSide) {
      const sideSign = player.facingDir === "left" ? 1 : -1;
      drawBackpack(ctx, sideSign * 10, -2, 10, 14);
    }

    // Alternating swinging mittened arms (opposite phase to legs!)
    const armSwingL = -strideSin * 6.5;
    const armSwingR = strideSin * 6.5;
    const armIdle = Math.sin(elapsed * 2.8) * 0.8;

    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-13.8, -1 + armSwingL * 0.55 + armIdle, 4.5, 0, Math.PI * 2);
    ctx.arc(13.8, -1 + armSwingR * 0.55 - armIdle, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Puffy coral winter parka body
    const suitColor = player.bumpFlash > 0.25 ? "#fff6e0" : COLORS.playerSuit;
    ctx.fillStyle = suitColor;
    ctx.beginPath();
    ctx.ellipse(0, -2, 13.5, 12.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Left cel-shade crescent on parka
    if (player.bumpFlash <= 0.25) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = COLORS.playerSuitShade;
      ctx.beginPath();
      ctx.ellipse(-9, 2, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -2, 13.5, 12.6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Front cozy fur-lined coat trim OR back backpack when walking north/up
    if (facingUp) {
      drawBackpack(ctx, 0, -1, 16, 15);
    } else {
      ctx.strokeStyle = COLORS.playerTrim;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(player.facingX * 2.5, -8);
      ctx.lineTo(player.facingX * 2.5, 8.5);
      ctx.stroke();
    }

    // Scarf wrap around collar
    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, -8.5, 9.6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy white hood trim
    ctx.fillStyle = COLORS.playerTrim;
    ctx.beginPath();
    ctx.arc(0, -14.5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Navy knit beanie crown
    ctx.fillStyle = COLORS.playerDark;
    ctx.beginPath();
    ctx.arc(0, -16, 8.6, 0, Math.PI * 2);
    ctx.fill();

    // Cute gently lagging pom-pom on top of beanie
    const pomLagX = -player.vx / PLAYER.maxSpeed * 3.2;
    const pomBounce = Math.abs(strideSin) * 1.4;
    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pomLagX, -26 - pomBounce, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Expressive face visible when NOT facing strictly away/north
    if (!facingUp) {
      const fx = player.facingX * 2.8;
      const fy = -14.2 + Math.max(-1.6, player.facingY * 2.2);

      // Warm cartoon face oval peeking below the knit beanie
      ctx.fillStyle = "#ffe0c8";
      ctx.beginPath();
      ctx.ellipse(fx, fy + 1.8, 7.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute rosy cheeks
      ctx.fillStyle = COLORS.playerBlush;
      ctx.beginPath();
      ctx.arc(fx - 4.8, fy + 2.8, 1.9, 0, Math.PI * 2);
      ctx.arc(fx + 4.8, fy + 2.8, 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Tiny warm smile
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(fx, fy + 2.4, 2.1, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // Glossy cyan cartoon snow goggles (with subtle blink gleam!)
      ctx.fillStyle = player.isBlinking ? "#3ea2bd" : COLORS.crystalLight;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(fx - 6.4, fy - 3, 12.8, 5.4, 2.6);
      ctx.fill();
      ctx.stroke();

      if (!player.isBlinking) {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(fx - 2.6, fy - 1.1, 2.3, 1.05, -0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Cozy knit beanie fold rib on back of head
      ctx.strokeStyle = "#365470";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -14, 7.6, 0.35, Math.PI - 0.35);
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawParticles(ctx, state) {
    ctx.save();
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = "rgba(34, 63, 89, 0.32)";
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
    getPlayerCollider,
    getBoulderCollider,
    resolvePlayerCollisions,
    updatePlayerIdle,
    updateGameplay,
    drawSkidMarks,
    drawBoulder,
    drawCrystal,
    drawPlayer,
    drawParticles,
  };
})();
