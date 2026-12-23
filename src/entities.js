(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, PHASES, environment, hazards, collision, pyrometers, kilns } = AlpineGame;
  const { ICEFIELD, PLAYER, CRYSTALS, INTERACTION, HAZARDS, KILNS, COLORS } = CONFIG;

  const SNOWMAN_LINES = [
    "Stay cozy, explorer!",
    "What a crisp winter day!",
    "Try lighting the camp brazier!",
  ];

  const SIGNPOST_LINES = [
    "Glacier Pass · Collect crystals!",
    "Press E near objects to interact.",
  ];

  function initWorldObjects(state) {
    // Initialize crevasses, varied bridges, warning stakes, pyrometers, and kiln zones
    hazards.initHazards(state);
    pyrometers.initPyrometers(state);
    kilns.initKilns(state);

    // Chunky frosted cartoon ice-boulders tucked safely on each platform interior
    state.boulders = [
      { x: 224, y: 342, radius: 28, seed: 1 },
      { x: 1054, y: 342, radius: 29, seed: 2 },
      { x: 564, y: 586, radius: 25, seed: 3 },
      { x: 716, y: 586, radius: 26, seed: 4 },
    ];

    // Solid interactive alpine props safely placed across the 3 separated platforms
    state.props = [
      {
        id: "signpost",
        type: "signpost",
        x: 572,
        y: 396,
        radius: 15,
        solid: true,
        label: "Read",
        talkIndex: 0,
        bounce: 0,
      },
      {
        id: "brazier",
        type: "brazier",
        x: 708,
        y: 396,
        radius: 19,
        solid: true,
        lit: false,
        label: "Light",
        bounce: 0,
      },
      {
        id: "snowman",
        type: "snowman",
        x: 214,
        y: 470,
        radius: 22,
        solid: true,
        label: "Greet",
        talkIndex: 0,
        waveTimer: 0,
        bounce: 0,
      },
      {
        id: "chest",
        type: "chest",
        x: 1064,
        y: 470,
        radius: 23,
        solid: true,
        opened: false,
        label: "Open",
        bounce: 0,
      },
    ];

    state.nearbyPropId = null;
    state.nearbyComponent = null;
    state.heldFilament = null;
    state.connectionFeedback = null;
    state.activeMessage = null;
    state.dangerLevel = 0;
    state.dangerPoint = null;
    state.onBridgeId = null;
    state.fallState = null;
    state.failureReason = null;

    state.crystals = [];
    for (let i = 0; i < CRYSTALS.initialCount; i += 1) {
      spawnCrystal(state);
    }
  }

  function getBoulderCollider(boulder) {
    return {
      source: "boulder",
      x: boulder.x,
      y: boulder.y + boulder.radius * 0.14,
      radius: boulder.radius * 0.9,
      bounce: 0.46,
    };
  }

  function getPropCollider(prop) {
    return {
      source: prop.id,
      x: prop.x,
      y: prop.y + 4,
      radius: prop.radius,
      bounce: 0.34,
    };
  }

  function getSolidColliders(state) {
    const list = [];
    for (const boulder of state.boulders) {
      list.push(getBoulderCollider(boulder));
    }
    for (const prop of state.props) {
      if (prop.solid) {
        list.push(getPropCollider(prop));
      }
    }
    for (const col of pyrometers.getPyrometerColliders(state)) {
      list.push(col);
    }
    for (const col of kilns.getKilnColliders(state)) {
      list.push(col);
    }
    return list;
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
    if (clamped.hit || y < ICEFIELD.y + clearance + 28) return false;
    if (hazards.isNearCrevasse(state, x, y, clearance + 18)) return false;

    for (const col of getSolidColliders(state)) {
      if (Math.hypot(x - col.x, y - col.y) < col.radius + clearance + 20) {
        return false;
      }
    }

    for (const asm of state.pyrometers) {
      for (const node of asm.nodes) {
        if (Math.hypot(x - node.x, y - node.y) < node.radius + clearance + 14) {
          return false;
        }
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

    for (let attempt = 0; attempt < 60; attempt += 1) {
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
        life: 0.3 + Math.random() * 0.32,
        maxLife: 0.62,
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

  function showMessage(state, prop, text) {
    state.activeMessage = {
      x: prop.x,
      y: prop.y - 54,
      text,
      life: INTERACTION.messageDuration,
      maxLife: INTERACTION.messageDuration,
    };
  }

  function applyCollisionImpact(state, player, nx, ny, impactX, impactY, bounce, source) {
    const vn = player.vx * nx + player.vy * ny;
    if (vn < 0) {
      player.vx -= (1 + bounce) * vn * nx;
      player.vy -= (1 + bounce) * vn * ny;

      const impactSpeed = Math.abs(vn);
      if (impactSpeed > 75 && player.bumpCooldown <= 0) {
        player.bumpCooldown = 0.16;
        player.bumpFlash = source === "boundary" ? 0.35 : 0.78;
        player.squashX = Math.abs(nx) > Math.abs(ny) ? 0.84 : 1.14;
        player.squashY = Math.abs(nx) > Math.abs(ny) ? 1.14 : 0.84;
        state.screenShake = Math.min(3.8, impactSpeed * 0.013);
        emitBurst(state, impactX, impactY, source === "boundary" ? 6 : 8, "#eef9ff", 30, 105);
      }
    }
    player.lastCollision = { source, nx, ny, x: impactX, y: impactY };
  }

  // Multi-pass sprite-based collision resolver handles boulders, props, assemblies, kilns, bridge posts/rails & bounds
  function resolvePlayerCollisions(state) {
    const player = state.player;
    return collision.resolveSpriteCollisions(state, (hit) => {
      applyCollisionImpact(
        state,
        player,
        hit.nx,
        hit.ny,
        hit.x,
        hit.y,
        hit.bounce,
        hit.source
      );
    });
  }

  function collectCrystal(state, index) {
    const crystal = state.crystals[index];
    state.score += CRYSTALS.points;
    state.crystalsCollected += 1;
    if (state.scoreStats) {
      state.scoreStats.crystals += CRYSTALS.points;
    }
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
    }
    state.player.squashX = 1.16;
    state.player.squashY = 0.86;
    if (state.audio) state.audio.playCrystalPickup();
    emitBurst(state, crystal.x, crystal.y, 12, COLORS.crystalLight, 55, 170);
    emitBurst(state, crystal.x, crystal.y, 6, COLORS.crystalCore, 30, 100);
    state.crystals.splice(index, 1);
    spawnCrystal(state);
  }

  function updateNearbyInteractable(state) {
    const pc = getPlayerCollider(state.player);

    // Check pyrometer assemblies & color-coded filament connection points first
    const comp = pyrometers.findNearestComponent(state, pc.x, pc.y);
    let bestProp = null;
    let bestDist = INTERACTION.range;

    for (const prop of state.props) {
      const d = Math.hypot(pc.x - prop.x, pc.y - (prop.y + 4));
      if (d <= bestDist + prop.radius * 0.45) {
        bestDist = d;
        bestProp = prop;
      }
    }

    if (comp) {
      const compDist = Math.hypot(pc.x - comp.x, pc.y - comp.y);
      if (!bestProp || compDist <= bestDist + 6) {
        state.nearbyComponent = comp;
        state.nearbyPropId = null;
        return comp;
      }
    }

    // Check controllable kiln zones when player isn't closer to a prop/pyrometer
    const nearKiln = kilns.findNearestKiln(state, pc.x, pc.y);
    if (nearKiln && !comp && !bestProp) {
      state.nearbyKilnId = nearKiln.id;
      state.nearbyComponent = null;
      state.nearbyPropId = null;
      return nearKiln;
    }

    state.nearbyKilnId = nearKiln ? nearKiln.id : null;
    state.nearbyComponent = null;
    state.nearbyPropId = bestProp ? bestProp.id : null;
    return bestProp;
  }

  function interactWithNearby(state) {
    // 1. Interact with targeted pyrometer filament node or console assembly
    if (state.nearbyComponent) {
      return pyrometers.interactWithComponent(state, state.nearbyComponent, { emitBurst, showMessage });
    }

    // 1b. Balance nearby kiln zone toward its safe temperature midpoint
    if (state.nearbyKilnId && !state.nearbyPropId) {
      const kiln = state.kilns.find((k) => k.id === state.nearbyKilnId);
      if (kiln) {
        return kilns.balanceKiln(state, kiln, { emitBurst, showMessage });
      }
    }

    // 2. Interact with nearby alpine props (signpost, brazier, snowman, chest)
    const prop = state.props.find((p) => p.id === state.nearbyPropId);
    if (prop) {
      prop.bounce = 1;
      state.player.squashX = 1.1;
      state.player.squashY = 0.9;
      if (state.audio) {
        if (prop.type === "chest" && !prop.opened) state.audio.playCalibrationSuccess(false);
        else state.audio.playInteractProp();
      }

      if (prop.type === "signpost") {
        const line = SIGNPOST_LINES[prop.talkIndex % SIGNPOST_LINES.length];
        prop.talkIndex += 1;
        showMessage(state, prop, line);
        emitBurst(state, prop.x, prop.y - 18, 6, "#ffffff", 22, 62);
        return { interacted: true, id: prop.id };
      }

      if (prop.type === "brazier") {
        prop.lit = !prop.lit;
        prop.label = prop.lit ? "Douse" : "Light";
        if (prop.lit) {
          emitBurst(state, prop.x, prop.y - 18, 12, "#ffd25c", 35, 110);
          showMessage(state, prop, "Camp brazier lit!");
        } else {
          emitBurst(state, prop.x, prop.y - 18, 8, "#dceef8", 22, 65);
          showMessage(state, prop, "Brazier extinguished.");
        }
        return { interacted: true, id: prop.id };
      }

      if (prop.type === "snowman") {
        prop.waveTimer = 1.5;
        const line = SNOWMAN_LINES[prop.talkIndex % SNOWMAN_LINES.length];
        prop.talkIndex += 1;
        emitBurst(state, prop.x, prop.y - 24, 10, "#ffffff", 28, 90);
        showMessage(state, prop, line);
        return { interacted: true, id: prop.id };
      }

      if (prop.type === "chest") {
        if (!prop.opened) {
          prop.opened = true;
          prop.label = "Peek";
          state.score += CRYSTALS.chestBonus;
          if (state.scoreStats) {
            state.scoreStats.chest += CRYSTALS.chestBonus;
          }
          if (state.score > state.bestScore) {
            state.bestScore = state.score;
          }
          emitBurst(state, prop.x, prop.y - 14, 16, "#ffd86b", 48, 145);
          emitBurst(state, prop.x, prop.y - 14, 10, COLORS.crystalLight, 40, 120);
          showMessage(state, prop, `Found +${CRYSTALS.chestBonus} bonus crystals!`);
        } else {
          emitBurst(state, prop.x, prop.y - 12, 6, "#dff8ff", 22, 60);
          showMessage(state, prop, "Chest is already open!");
        }
        return { interacted: true, id: prop.id };
      }
    }

    // Fallback: allow E/Space to snag a nearby glacier crystal smoothly
    const pc = getPlayerCollider(state.player);
    let nearestIdx = -1;
    let nearestDist = INTERACTION.range;
    for (let i = 0; i < state.crystals.length; i += 1) {
      const c = state.crystals[i];
      const d = Math.hypot(pc.x - c.x, pc.y - c.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearestIdx = i;
      }
    }
    if (nearestIdx !== -1) {
      collectCrystal(state, nearestIdx);
      return { interacted: true, id: "crystal" };
    }

    return { interacted: false, id: null };
  }

  function updateBlinkAndRelax(player, dt) {
    const spring = Math.min(1, dt * 14);
    player.squashX += (1 - player.squashX) * spring;
    player.squashY += (1 - player.squashY) * spring;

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

  function computeLevelScoreSummary(state, isVictory) {
    const scoring = CONFIG.SCORING;
    const stats = state.scoreStats || {
      crystals: 0,
      chest: 0,
      filaments: 0,
      filamentMatches: 0,
      mismatches: 0,
      assemblies: 0,
      calibratedCount: 0,
    };
    const parTime = state.levelConfig && state.levelConfig.parTime ? state.levelConfig.parTime : 60;
    const coreHps = state.pyrometers.map((asm) => (asm.core ? asm.core.hp : 100));
    const avgCoreHp = coreHps.length > 0
      ? Math.round(coreHps.reduce((sum, hp) => sum + hp, 0) / coreHps.length)
      : 100;
    const allCoresPerfect = coreHps.length > 0 && coreHps.every((hp) => hp >= 99.5);

    let levelBase = 0;
    let coreBonus = 0;
    let perfectCoreBonus = 0;
    let speedBonus = 0;
    let cleanBonus = 0;

    if (isVictory) {
      levelBase = scoring.levelCompleteBase;
      coreBonus = Math.round(avgCoreHp * scoring.coreHpBonusPerPct);
      perfectCoreBonus = allCoresPerfect ? scoring.perfectCoreBonus : 0;
      const savedSec = Math.max(0, parTime - state.runTime);
      speedBonus = Math.min(scoring.timeBonusMax, Math.round(savedSec * scoring.timeBonusPerSec));
      cleanBonus = stats.mismatches === 0 ? scoring.noMismatchBonus : 0;

      const completionTotal = levelBase + coreBonus + perfectCoreBonus + speedBonus + cleanBonus;
      state.score += completionTotal;
    }

    const prevLevelBest = Number(state.levelBestScores && state.levelBestScores[state.currentLevel]) || 0;
    const isNewBest = isVictory && state.score > prevLevelBest;
    if (isVictory && state.levelBestScores && state.score > prevLevelBest) {
      state.levelBestScores[state.currentLevel] = state.score;
      if (AlpineGame.saveBestScores) {
        AlpineGame.saveBestScores(state.levelBestScores);
      }
    }
    if (state.score > state.bestScore) {
      state.bestScore = state.score;
    }

    // Rank calculation rewarding fast completion, intact cores & zero mismatches
    let rank = "C";
    if (isVictory) {
      let points = 0;
      if (allCoresPerfect) points += 2;
      else if (avgCoreHp >= 80) points += 1;
      if (state.runTime <= parTime * 0.75) points += 2;
      else if (state.runTime <= parTime) points += 1;
      if (stats.mismatches === 0) points += 1;
      if (points >= 4) rank = "S";
      else if (points >= 3) rank = "A";
      else if (points >= 1) rank = "B";
    }

    const summary = {
      level: state.currentLevel,
      levelCode: state.levelConfig ? state.levelConfig.code : `L${state.currentLevel}`,
      levelName: state.levelConfig ? state.levelConfig.name : "Icefield",
      isVictory,
      runTime: state.runTime,
      parTime,
      avgCoreHp,
      allCoresPerfect,
      crystalsAndChest: stats.crystals + stats.chest,
      crystalsCollected: state.crystalsCollected,
      filaments: stats.filaments,
      filamentMatches: stats.filamentMatches,
      mismatches: stats.mismatches,
      assemblies: stats.assemblies,
      calibratedCount: stats.calibratedCount,
      levelBase,
      coreBonus,
      perfectCoreBonus,
      speedBonus,
      cleanBonus,
      finalScore: state.score,
      levelBest: Math.max(prevLevelBest, isVictory ? state.score : 0),
      isNewBest,
      rank,
    };

    if (state.scoreStats) {
      Object.assign(state.scoreStats, {
        levelBase,
        coreBonus,
        perfectCoreBonus,
        speedBonus,
        cleanBonus,
        avgCoreHp,
        parTime,
        finalScore: state.score,
        rank,
        isNewBest,
      });
    }
    state.finalScoreSummary = summary;
    return summary;
  }

  function triggerCrevasseFall(state, crevasse) {
    const player = state.player;
    const bounds = hazards.getCrevasseBoundsAtY(crevasse, player.y + player.colliderOffsetY);
    state.phase = PHASES.FALLING;
    state.failureReason = "Fell into a glacial crevasse!";
    state.dangerLevel = 1;
    state.fallState = {
      timer: 0,
      duration: HAZARDS.fallDuration,
      startX: player.x,
      startY: player.y,
      targetX: bounds.center,
      targetY: player.y + 44,
    };
    state.screenShake = 6;
    if (state.audio) state.audio.playFallFailure();
    emitBurst(state, player.x, player.y + 6, 14, "#dff8ff", 35, 125);
  }

  function updateFalling(state, dt) {
    const fall = state.fallState;
    if (!fall) {
      state.phase = PHASES.GAMEOVER;
      return;
    }

    fall.timer += dt;
    const t = Math.min(1, fall.timer / fall.duration);
    const ease = t * t;
    state.player.x = fall.startX + (fall.targetX - fall.startX) * ease;
    state.player.y = fall.startY + (fall.targetY - fall.startY) * ease;
    state.screenShake = Math.max(0, state.screenShake - dt * 10);

    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    if (t >= 1) {
      computeLevelScoreSummary(state, false);
      state.phase = PHASES.GAMEOVER;
    }
  }

  function adjustNearbyKiln(state, dir) {
    const pc = getPlayerCollider(state.player);
    const kiln = kilns.findNearestKiln(state, pc.x, pc.y, KILNS.interactRange + 28) || state.kilns[0];
    if (!kiln) return { interacted: false };
    return kilns.adjustKilnTemp(state, kiln, dir * KILNS.adjustStep, { emitBurst, showMessage });
  }

  function interactAtCanvasPoint(state, canvasX, canvasY) {
    // Check bottom HUD kiln buttons or world kiln controls first
    const kilnHit = kilns.findKilnControlAtPoint(state, canvasX, canvasY);
    if (kilnHit) {
      if (kilnHit.kind === "cool") {
        return kilns.adjustKilnTemp(state, kilnHit.kiln, -KILNS.adjustStep, { emitBurst, showMessage });
      }
      if (kilnHit.kind === "heat") {
        return kilns.adjustKilnTemp(state, kilnHit.kiln, KILNS.adjustStep, { emitBurst, showMessage });
      }
      return kilns.balanceKiln(state, kilnHit.kiln, { emitBurst, showMessage });
    }

    const comp = pyrometers.findComponentAtPoint(state, canvasX, canvasY);
    if (comp) {
      return pyrometers.interactWithComponent(state, comp, { emitBurst, showMessage });
    }
    return interactWithNearby(state);
  }

  function updateGameplay(state, input, dt) {
    const player = state.player;
    const move = input.getMoveVector();

    state.runTime += dt;
    state.screenShake = Math.max(0, state.screenShake - dt * 18);
    player.bumpFlash = Math.max(0, player.bumpFlash - dt * 4);
    player.bumpCooldown = Math.max(0, player.bumpCooldown - dt);
    updateBlinkAndRelax(player, dt);

    // Surface hazard modifiers (mirror-slick ice patches, slush piles, cornice/snow stun)
    const surface = collision.checkHazardOverlaps(state, player);
    player.onIcePatch = surface.onIcePatch;
    player.inSlush = surface.inSlush;
    player.hazardSlowTimer = Math.max(0, player.hazardSlowTimer - dt);

    const accelMult = player.hazardSlowTimer > 0 ? 0.42 : surface.inSlush ? 0.62 : 1;
    const activeMaxSpeed = player.hazardSlowTimer > 0
      ? PLAYER.maxSpeed * 0.56
      : surface.onIcePatch
        ? PLAYER.maxSpeed * 1.24
        : surface.inSlush
          ? PLAYER.maxSpeed * 0.62
          : PLAYER.maxSpeed;
    const activeFriction = surface.onIcePatch
      ? HAZARDS.icePatchFriction
      : surface.inSlush
        ? HAZARDS.slushFriction
        : PLAYER.iceFriction;

    const hasInput = move.x !== 0 || move.y !== 0;
    if (hasInput) {
      player.vx += move.x * PLAYER.acceleration * accelMult * dt;
      player.vy += move.y * PLAYER.acceleration * accelMult * dt;
      updateFacingFromInput(player, move.x, move.y, dt);
    }

    // Apply slick downhill drift when standing on a sliding mirror-ice patch
    if (surface.onIcePatch) {
      player.vx += surface.slideX * HAZARDS.icePatchSlideAccel * dt;
      player.vy += surface.slideY * HAZARDS.icePatchSlideAccel * dt;
    }

    // Subtle alpine crosswind push during dense fog / whiteout phases
    if (state.fog && state.fog.windForce !== 0) {
      player.vx += state.fog.windForce * dt;
    }

    const damping = Math.exp(-activeFriction * dt);
    player.vx *= damping;
    player.vy *= damping;

    let speed = Math.hypot(player.vx, player.vy);
    if (speed < 6 && !hasInput && !surface.onIcePatch) {
      player.vx = 0;
      player.vy = 0;
      speed = 0;
    } else if (speed > activeMaxSpeed) {
      player.vx = (player.vx / speed) * activeMaxSpeed;
      player.vy = (player.vy / speed) * activeMaxSpeed;
      speed = activeMaxSpeed;
    }

    // Smooth walk-cycle & stride animation state
    player.isMoving = speed > 16;
    const targetBlend = Math.min(1, speed / (PLAYER.maxSpeed * 0.55));
    player.moveBlend += (targetBlend - player.moveBlend) * Math.min(1, dt * 12);

    if (player.isMoving) {
      player.walkCycle += speed * dt * PLAYER.walkCycleSpeed;
      player.stride = player.walkCycle;
      player.bob = -Math.abs(Math.sin(player.walkCycle)) * 3.8 * player.moveBlend;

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
        if (state.audio) {
          state.audio.playFootstep(player.onIcePatch ? "ice" : player.inSlush ? "slush" : "snow");
        }
      }
    } else {
      player.bob = Math.sin(state.elapsed * 2.8) * 0.85;
      player.stepTimer = 0;
    }

    // Sub-stepped movement so player never tunnels through thin solid obstacles or misses crevasse checks
    const moveDist = Math.hypot(player.vx * dt, player.vy * dt);
    const subSteps = Math.max(1, Math.ceil(moveDist / (player.radius * 0.45)));
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s += 1) {
      player.x += player.vx * subDt;
      player.y += player.vy * subDt;
      resolvePlayerCollisions(state);

      const ground = collision.checkGroundAndFall(state, player);
      state.onBridgeId = ground.onBridge ? ground.onBridge.id : null;
      state.dangerLevel = ground.dangerProximity;
      state.dangerPoint = ground.nearestEdge;

      if (ground.overCrevasse) {
        triggerCrevasseFall(state, ground.crevasse);
        return;
      }
    }

    // Update unstable snow cornices, falling snow drops & slush puddles
    hazards.updateEnvironmentHazards(state, dt, { emitBurst });

    // Update pyrometer assemblies (including fragile core health) & controllable kiln zones
    const destroyedAsm = pyrometers.updatePyrometers(state, dt, { emitBurst, showMessage });
    if (destroyedAsm) {
      computeLevelScoreSummary(state, false);
      state.phase = PHASES.GAMEOVER;
      state.failureReason = `${destroyedAsm.name} energy core destroyed by overheating!`;
      state.screenShake = 8;
      if (state.audio) state.audio.playCoreDestroyedFailure();
      return;
    }
    if (state.audio) {
      const hasOverheat = state.pyrometers.some(
        (asm) => asm.thermalStatus === "overheat" || (asm.core && asm.core.critical)
      );
      if (hasOverheat) {
        state.audio.playOverheatWarning(state.elapsed);
      }
    }
    kilns.updateKilns(state, dt);

    // Check level completion: all active pyrometers calibrated & all active kilns in SAFE range
    const pyroStats = pyrometers.getCalibrationStats(state);
    const kilnStats = kilns.getKilnStats(state);
    if (
      pyroStats.totalAssemblies > 0 &&
      pyroStats.calibrated === pyroStats.totalAssemblies &&
      pyroStats.overheatCount === 0 &&
      kilnStats.allSafe
    ) {
      computeLevelScoreSummary(state, true);
      state.phase = PHASES.VICTORY;
      state.newlyUnlockedLevel = AlpineGame.levels
        ? AlpineGame.levels.unlockNextLevel(state)
        : false;
      state.heldFilament = null;
      emitBurst(state, state.player.x, state.player.y - 16, 18, "#33d982", 42, 150);
      emitBurst(state, state.player.x, state.player.y - 16, 14, "#ffd86b", 36, 125);
      if (state.audio) state.audio.playCalibrationSuccess(true);
      return;
    }

    // Update nearby interactable prop or pyrometer component prompt & prop animations
    updateNearbyInteractable(state);
    for (const prop of state.props) {
      prop.bounce = Math.max(0, prop.bounce - dt * 4.5);
      if (prop.type === "snowman" && prop.waveTimer > 0) {
        prop.waveTimer = Math.max(0, prop.waveTimer - dt);
      }
      if (prop.type === "brazier" && prop.lit && Math.random() < dt * 7) {
        state.particles.push({
          x: prop.x + (Math.random() - 0.5) * 10,
          y: prop.y - 22,
          vx: (Math.random() - 0.5) * 18,
          vy: -26 - Math.random() * 24,
          size: 2.2 + Math.random() * 2,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color: Math.random() > 0.4 ? "#ffd86b" : "#ff994d",
        });
      }
    }

    // Decay floating interaction speech bubble
    if (state.activeMessage) {
      state.activeMessage.life -= dt;
      if (state.activeMessage.life <= 0) {
        state.activeMessage = null;
      }
    }

    // Crystal collection on touch & instant respawn
    const pc = getPlayerCollider(player);
    for (let i = state.crystals.length - 1; i >= 0; i -= 1) {
      const crystal = state.crystals[i];
      crystal.spawnScale = Math.min(1, crystal.spawnScale + dt * 5.2);

      const dist = Math.hypot(pc.x - crystal.x, pc.y - crystal.y);
      if (dist < pc.radius + crystal.radius + 6) {
        collectCrystal(state, i);
      }
    }

    // Update fading boot prints
    for (let i = state.skidMarks.length - 1; i >= 0; i -= 1) {
      state.skidMarks[i].life -= dt;
      if (state.skidMarks[i].life <= 0) {
        state.skidMarks.splice(i, 1);
      }
    }

    // Update snow/sparkle/ember particles (cap pool to protect frame rate)
    const MAX_PARTICLES = 180;
    if (state.particles.length > MAX_PARTICLES) {
      state.particles.splice(0, state.particles.length - MAX_PARTICLES);
    }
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

  function drawInteractHighlight(ctx, prop, elapsed) {
    const pulse = 0.5 + Math.sin(elapsed * 5.2) * 0.5;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 118, ${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(prop.x, prop.y + 8, prop.radius + 8 + pulse * 3, (prop.radius + 8) * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawProp(ctx, prop, state) {
    const isNearby = state.nearbyPropId === prop.id;
    const bounceY = -Math.sin(prop.bounce * Math.PI) * 7;

    if (isNearby) {
      drawInteractHighlight(ctx, prop, state.elapsed);
    }

    ctx.save();
    ctx.translate(prop.x, prop.y + bounceY);

    if (prop.type === "signpost") {
      // Shadow
      ctx.fillStyle = "rgba(32, 84, 120, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 12 - bounceY, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wooden post
      ctx.fillStyle = "#7a5136";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-4.5, -28, 9, 40, 2);
      ctx.fill();
      ctx.stroke();

      // Pointing arrow board
      ctx.fillStyle = "#b98558";
      ctx.beginPath();
      ctx.moveTo(-18, -28);
      ctx.lineTo(13, -28);
      ctx.lineTo(22, -20);
      ctx.lineTo(13, -12);
      ctx.lineTo(-18, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cute plank lines
      ctx.strokeStyle = "#7a5136";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -22);
      ctx.lineTo(9, -22);
      ctx.moveTo(-10, -17);
      ctx.lineTo(12, -17);
      ctx.stroke();

      // Plush snow cap on arrow sign
      ctx.fillStyle = COLORS.snowHighlight;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-19, -28);
      ctx.quadraticCurveTo(-4, -36, 15, -28);
      ctx.quadraticCurveTo(0, -24, -19, -28);
      ctx.fill();
      ctx.stroke();
    } else if (prop.type === "brazier") {
      // Warm light pool when lit
      if (prop.lit) {
        const flicker = 0.9 + Math.sin(state.elapsed * 9) * 0.1;
        const glow = ctx.createRadialGradient(0, -18, 4, 0, -18, 86 * flicker);
        glow.addColorStop(0, "rgba(255, 220, 112, 0.56)");
        glow.addColorStop(0.5, "rgba(255, 168, 76, 0.2)");
        glow.addColorStop(1, "rgba(255, 168, 76, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -18, 86 * flicker, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shadow
      ctx.fillStyle = "rgba(32, 84, 120, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 12 - bounceY, 19, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone base bowl
      ctx.fillStyle = "#5a748a";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-14, -4, 28, 16, 5);
      ctx.fill();
      ctx.stroke();

      // Iron fire dish
      ctx.fillStyle = "#2d4356";
      ctx.beginPath();
      ctx.ellipse(0, -8, 17, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (prop.lit) {
        const sway = Math.sin(state.elapsed * 12) * 3;
        // Outer orange flame
        ctx.fillStyle = "#ff853d";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.quadraticCurveTo(-12, -26, sway, -34);
        ctx.quadraticCurveTo(12, -26, 10, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Bright golden core flame
        ctx.fillStyle = "#ffe575";
        ctx.beginPath();
        ctx.moveTo(-5, -9);
        ctx.quadraticCurveTo(-4, -20, sway * 0.6, -25);
        ctx.quadraticCurveTo(5, -19, 5, -9);
        ctx.closePath();
        ctx.fill();
      } else {
        // Frosted charcoal mound + snow tuft
        ctx.fillStyle = "#88b2cc";
        ctx.beginPath();
        ctx.ellipse(0, -10, 10, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f2faff";
        ctx.beginPath();
        ctx.ellipse(-2, -12, 6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (prop.type === "snowman") {
      // Shadow
      ctx.fillStyle = "rgba(32, 84, 120, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 13 - bounceY, 21, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const waveAngle = prop.waveTimer > 0 ? Math.sin(state.elapsed * 16) * 0.5 : 0;

      // Twig arms
      ctx.strokeStyle = "#6e472d";
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-14, -10);
      ctx.lineTo(-27, -22 + waveAngle * 14);
      ctx.moveTo(14, -10);
      ctx.lineTo(27, -20 - waveAngle * 16);
      ctx.stroke();

      // Bottom snowball
      ctx.fillStyle = "#f8fdff";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -2, 16.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Coal buttons
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(0, -6, 2, 0, Math.PI * 2);
      ctx.arc(0, 2, 2, 0, Math.PI * 2);
      ctx.fill();

      // Cozy blue scarf
      ctx.fillStyle = "#3ba9d6";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-11, -18, 22, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(4, -15, 6, 12, 2.5);
      ctx.fill();
      ctx.stroke();

      // Head snowball
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -26, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute eyes & carrot nose
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(-4.2, -28.5, 1.8, 0, Math.PI * 2);
      ctx.arc(4.2, -28.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ff853d";
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(10, -23.5);
      ctx.lineTo(0, -22);
      ctx.closePath();
      ctx.fill();

      // Tiny cartoon top hat
      ctx.fillStyle = "#264159";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-13, -38, 26, 4.5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-8.5, -50, 17, 13, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ee5a45";
      ctx.fillRect(-8, -42, 16, 3.2);
    } else if (prop.type === "chest") {
      // Shadow
      ctx.fillStyle = "rgba(32, 84, 120, 0.3)";
      ctx.beginPath();
      ctx.ellipse(0, 14 - bounceY, 23, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Base chest box
      ctx.fillStyle = "#8c5b38";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-20, -6, 40, 20, 4);
      ctx.fill();
      ctx.stroke();

      // Brass straps
      ctx.fillStyle = "#e8bc52";
      ctx.fillRect(-13, -6, 5, 20);
      ctx.fillRect(8, -6, 5, 20);

      if (prop.opened) {
        // Warm glowing interior + open tilted lid
        ctx.fillStyle = "#3c2718";
        ctx.fillRect(-18, -10, 36, 6);
        ctx.fillStyle = "#78ebff";
        ctx.beginPath();
        ctx.ellipse(0, -8, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#a36d45";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-21, -24, 42, 13, 5);
        ctx.fill();
        ctx.stroke();
      } else {
        // Closed curved chest lid with snow dusting
        ctx.fillStyle = "#a36d45";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-21, -17, 42, 13, 6);
        ctx.fill();
        ctx.stroke();

        // Brass lock clasp
        ctx.fillStyle = "#ffd86b";
        ctx.beginPath();
        ctx.roundRect(-4.5, -8, 9, 8, 2);
        ctx.fill();
        ctx.stroke();

        // Snow cap on lid
        ctx.fillStyle = COLORS.snowHighlight;
        ctx.beginPath();
        ctx.ellipse(-6, -15, 11, 4, -0.05, 0, Math.PI * 2);
        ctx.ellipse(9, -15.5, 8, 3.5, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawInteractPrompt(ctx, state) {
    if (!state.nearbyPropId) return;
    const prop = state.props.find((p) => p.id === state.nearbyPropId);
    if (!prop) return;

    const bob = Math.sin(state.elapsed * 5.6) * 3;
    const px = prop.x;
    const py = prop.y - (prop.type === "snowman" ? 66 : prop.type === "signpost" ? 50 : 48) + bob;
    const text = prop.label;

    ctx.save();
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(text).width;
    const pillW = textW + 38;
    const pillH = 26;

    // Shadow
    ctx.fillStyle = "rgba(12, 30, 48, 0.36)";
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2, py - pillH / 2 + 2, pillW, pillH, 13);
    ctx.fill();

    // Pill body
    ctx.fillStyle = "rgba(22, 50, 74, 0.9)";
    ctx.strokeStyle = "#ffd86b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2, py - pillH / 2, pillW, pillH, 13);
    ctx.fill();
    ctx.stroke();

    // [E] keycap badge
    ctx.fillStyle = "#ffd86b";
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2 + 5, py - 9, 18, 18, 5);
    ctx.fill();

    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("E", px - pillW / 2 + 14, py + 0.5);

    ctx.fillStyle = "#f6fcff";
    ctx.textAlign = "left";
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(text, px - pillW / 2 + 29, py + 0.5);
    ctx.restore();
  }

  function drawActiveMessage(ctx, state) {
    const msg = state.activeMessage;
    if (!msg) return;

    const fade = Math.min(1, msg.life / 0.45);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    const w = Math.max(120, ctx.measureText(msg.text).width + 28);
    const h = 34;
    const x = Math.max(w / 2 + 18, Math.min(CONFIG.WIDTH - w / 2 - 18, msg.x));
    const y = Math.max(92, msg.y - 16 - (1 - fade) * 6);

    ctx.fillStyle = "rgba(18, 42, 64, 0.92)";
    if (state.connectionFeedback && state.connectionFeedback.timer > 0) {
      ctx.strokeStyle = state.connectionFeedback.status === "correct" ? "#33d982" : "#ff544a";
    } else {
      ctx.strokeStyle = "#d8f2ff";
    }
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f6fcff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(msg.text, x, y + 0.5);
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

    ctx.fillStyle = "rgba(22, 80, 118, 0.26)";
    ctx.beginPath();
    ctx.ellipse(0, 15, 12 - bob * 0.35, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const glow = ctx.createRadialGradient(0, bob, 3, 0, bob, 29 * pulse);
    glow.addColorStop(0, "rgba(120, 238, 255, 0.65)");
    glow.addColorStop(0.55, "rgba(56, 200, 240, 0.2)");
    glow.addColorStop(1, "rgba(56, 200, 240, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, bob, 29 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, bob);

    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-11, -1);
    ctx.lineTo(0, 14);
    ctx.lineTo(11, -1);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalBody;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(-11, -1);
    ctx.lineTo(0, 14);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalDeep;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(11, -1);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fillStyle = COLORS.crystalLight;
    ctx.fill();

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

    ctx.fillStyle = "#e8be7d";
    ctx.beginPath();
    ctx.roundRect(-width / 2 + 1.5, -height / 2 + 1.5, width - 3, height * 0.42, 4);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();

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

    const shadowScale = 1 - Math.abs(bobY) * 0.04;
    ctx.fillStyle = "rgba(28, 76, 112, 0.3)";
    ctx.beginPath();
    ctx.ellipse(0, player.colliderOffsetY + 9, 17 * shadowScale, 7.2 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const isSide = Math.abs(player.facingX) > Math.abs(player.facingY) * 0.9;
    const leftLift = Math.max(0, strideCos) * 4.8;
    const rightLift = Math.max(0, -strideCos) * 4.8;
    const leftFootX = isSide ? strideSin * 8.5 : -6.2;
    const leftFootY = 12 + (isSide ? -leftLift : strideSin * 4.6 - leftLift * 0.5);
    const rightFootX = isSide ? -strideSin * 8.5 : 6.2;
    const rightFootY = 12 + (isSide ? -rightLift : -strideSin * 4.6 - rightLift * 0.5);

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

    ctx.save();
    ctx.translate(leanX * 0.45, bobY);
    ctx.rotate(bodyTilt);
    ctx.scale(player.squashX, player.squashY);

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

    if (!facingUp && facingSide) {
      const sideSign = player.facingDir === "left" ? 1 : -1;
      drawBackpack(ctx, sideSign * 10, -2, 10, 14);
    }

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

    const suitColor = player.bumpFlash > 0.25 ? "#fff6e0" : COLORS.playerSuit;
    ctx.fillStyle = suitColor;
    ctx.beginPath();
    ctx.ellipse(0, -2, 13.5, 12.6, 0, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(0, -8.5, 9.6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.playerTrim;
    ctx.beginPath();
    ctx.arc(0, -14.5, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = COLORS.playerDark;
    ctx.beginPath();
    ctx.arc(0, -16, 8.6, 0, Math.PI * 2);
    ctx.fill();

    const pomLagX = (-player.vx / PLAYER.maxSpeed) * 3.2;
    const pomBounce = Math.abs(strideSin) * 1.4;
    ctx.fillStyle = COLORS.playerScarf;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pomLagX, -26 - pomBounce, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!facingUp) {
      const fx = player.facingX * 2.8;
      const fy = -14.2 + Math.max(-1.6, player.facingY * 2.2);

      ctx.fillStyle = "#ffe0c8";
      ctx.beginPath();
      ctx.ellipse(fx, fy + 1.8, 7.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.playerBlush;
      ctx.beginPath();
      ctx.arc(fx - 4.8, fy + 2.8, 1.9, 0, Math.PI * 2);
      ctx.arc(fx + 4.8, fy + 2.8, 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(fx, fy + 2.4, 2.1, 0.2, Math.PI - 0.2);
      ctx.stroke();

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
    getPropCollider,
    getSolidColliders,
    resolvePlayerCollisions,
    updateNearbyInteractable,
    interactWithNearby,
    adjustNearbyKiln,
    interactAtCanvasPoint,
    triggerCrevasseFall,
    updateFalling,
    updatePlayerIdle,
    updateGameplay,
    drawSkidMarks,
    drawProp,
    drawInteractPrompt,
    drawActiveMessage,
    drawBoulder,
    drawCrystal,
    drawPlayer,
    drawParticles,
  };
})();
