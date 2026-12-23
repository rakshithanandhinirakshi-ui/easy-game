(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG } = AlpineGame;
  const { ICEFIELD, HAZARDS, COLORS } = CONFIG;

  function getCrevasseBoundsAtY(crevasse, y) {
    const t = y - ICEFIELD.y;
    const center =
      crevasse.baseX +
      Math.sin(t * crevasse.freq + crevasse.phase) * crevasse.amp +
      Math.sin(t * crevasse.jagFreq + crevasse.jagPhase) * crevasse.jagAmp;
    const widthWave = Math.sin(t * crevasse.widthFreq + crevasse.widthPhase) * crevasse.widthAmp;
    const halfW = crevasse.halfWidth + widthWave;
    return {
      center,
      left: center - halfW,
      right: center + halfW,
      halfWidth: halfW,
    };
  }

  function sampleCrevassePolygon(crevasse, inset = 0) {
    const topY = ICEFIELD.y - 4;
    const bottomY = ICEFIELD.y + ICEFIELD.height + 4;
    const steps = 26;
    const leftPts = [];
    const rightPts = [];

    for (let i = 0; i <= steps; i += 1) {
      const y = topY + ((bottomY - topY) * i) / steps;
      const b = getCrevasseBoundsAtY(crevasse, y);
      leftPts.push({ x: b.left + inset, y });
      rightPts.push({ x: b.right - inset, y });
    }

    return { leftPts, rightPts };
  }

  function initHazards(state) {
    // Two jagged curving glacial crevasses splitting the icefield into West, Center, and East platforms
    state.crevasses = [
      {
        id: "west_crevasse",
        baseX: 408,
        halfWidth: 37,
        amp: 14,
        freq: 0.016,
        phase: 0.2,
        jagAmp: 5.5,
        jagFreq: 0.072,
        jagPhase: 1.1,
        widthAmp: 6,
        widthFreq: 0.024,
        widthPhase: 0.4,
      },
      {
        id: "east_crevasse",
        baseX: 872,
        halfWidth: 40,
        amp: 15,
        freq: 0.017,
        phase: 2.8,
        jagAmp: 6,
        jagFreq: 0.068,
        jagPhase: 3.4,
        widthAmp: 6.5,
        widthFreq: 0.021,
        widthPhase: 1.9,
      },
    ];

    // Four bridges of distinct shapes, materials, and widths connecting the separated platforms
    const wNorth = getCrevasseBoundsAtY(state.crevasses[0], 358);
    const wSouth = getCrevasseBoundsAtY(state.crevasses[0], 548);
    const eNorth = getCrevasseBoundsAtY(state.crevasses[1], 368);
    const eSouth = getCrevasseBoundsAtY(state.crevasses[1], 556);

    state.bridges = [
      {
        id: "nw_plank",
        type: "plank",
        crevasseId: "west_crevasse",
        cx: wNorth.center,
        cy: 358,
        halfLength: 64,
        halfHeight: 26, // Wide timber plank deck (52px tall)
        arch: 0,
      },
      {
        id: "sw_ice",
        type: "narrow_ice",
        crevasseId: "west_crevasse",
        cx: wSouth.center,
        cy: 548,
        halfLength: 58,
        halfHeight: 14, // Sleek hourglass-narrow crystal-ice arch (28px tall)
        arch: 7,
      },
      {
        id: "ne_rope",
        type: "rope",
        crevasseId: "east_crevasse",
        cx: eNorth.center,
        cy: 368,
        halfLength: 66,
        halfHeight: 16, // Narrow swaying rope bridge (32px tall)
        arch: -7,
      },
      {
        id: "se_stone",
        type: "stone_arch",
        crevasseId: "east_crevasse",
        cx: eSouth.center,
        cy: 556,
        halfLength: 70,
        halfHeight: 23, // Medium-wide arched stone bridge (46px tall)
        arch: 11,
      },
    ];

    // Red-and-white striped hazard stakes with warning signboards near dangerous crevasse lips
    const stakeSpecs = [
      { cIdx: 0, y: 294, side: "right", sign: true },
      { cIdx: 0, y: 452, side: "left", sign: false },
      { cIdx: 0, y: 452, side: "right", sign: true },
      { cIdx: 0, y: 618, side: "left", sign: true },
      { cIdx: 1, y: 298, side: "left", sign: true },
      { cIdx: 1, y: 458, side: "left", sign: true },
      { cIdx: 1, y: 458, side: "right", sign: false },
      { cIdx: 1, y: 622, side: "right", sign: true },
    ];

    state.warningStakes = stakeSpecs.map((spec, i) => {
      const b = getCrevasseBoundsAtY(state.crevasses[spec.cIdx], spec.y);
      return {
        x: spec.side === "left" ? b.left - 16 : b.right + 16,
        y: spec.y,
        dir: spec.side === "left" ? -1 : 1,
        sign: spec.sign,
        phase: i * 0.9,
      };
    });

    // Unstable snow cornices perched along the northern mountain cliff edge
    state.cornices = [
      {
        id: "cornice_west",
        x: 266,
        ledgeY: ICEFIELD.y + 2,
        targetY: ICEFIELD.y + 56,
        width: 82,
        impactRx: 44,
        impactRy: 24,
        phase: "intact",
        timer: 4.5,
        dropProgress: 0,
      },
      {
        id: "cornice_cwest",
        x: 522,
        ledgeY: ICEFIELD.y + 2,
        targetY: ICEFIELD.y + 58,
        width: 78,
        impactRx: 42,
        impactRy: 22,
        phase: "intact",
        timer: 7.2,
        dropProgress: 0,
      },
      {
        id: "cornice_ceast",
        x: 758,
        ledgeY: ICEFIELD.y + 2,
        targetY: ICEFIELD.y + 58,
        width: 78,
        impactRx: 42,
        impactRy: 22,
        phase: "intact",
        timer: 9.8,
        dropProgress: 0,
      },
      {
        id: "cornice_east",
        x: 1012,
        ledgeY: ICEFIELD.y + 2,
        targetY: ICEFIELD.y + 56,
        width: 84,
        impactRx: 44,
        impactRy: 24,
        phase: "intact",
        timer: 6.0,
        dropProgress: 0,
      },
    ];

    // Glossy sliding mirror-ice patches with directional drift across the 3 platforms
    state.icePatches = [
      {
        id: "slide_west",
        x: 278,
        y: 424,
        rx: 56,
        ry: 28,
        angle: 0.14,
        slideDirX: 0.78,
        slideDirY: 0.62,
      },
      {
        id: "slide_center_north",
        x: 640,
        y: 382,
        rx: 68,
        ry: 28,
        angle: -0.06,
        slideDirX: -0.92,
        slideDirY: 0.39,
      },
      {
        id: "slide_center_south",
        x: 640,
        y: 536,
        rx: 74,
        ry: 30,
        angle: 0.08,
        slideDirX: 0.9,
        slideDirY: -0.44,
      },
      {
        id: "slide_east",
        x: 1002,
        y: 424,
        rx: 58,
        ry: 28,
        angle: -0.14,
        slideDirX: -0.78,
        slideDirY: 0.62,
      },
    ];

    state.fallingSnow = [];
    state.slushZones = [];
    state.snowDropTimer = 2.6;

    // Filter hazards according to current level progression
    const lvl = state.levelConfig;
    if (lvl) {
      const fullCrevasses = state.crevasses;
      state.crevasses = fullCrevasses.slice(0, lvl.crevasseCount);
      const activeCrevasseIds = new Set(state.crevasses.map((c) => c.id));
      state.bridges = state.bridges.filter((b) => activeCrevasseIds.has(b.crevasseId));
      state.warningStakes = state.warningStakes.filter((st) =>
        lvl.crevasseCount === 0
          ? false
          : lvl.crevasseCount === 1
            ? st.x < 640
            : true
      );
      state.cornices = state.cornices.slice(0, lvl.corniceCount);
      const activeIceIds = new Set(lvl.icePatchIds);
      state.icePatches = state.icePatches.filter((p) => activeIceIds.has(p.id));
      state.snowDropTimer = lvl.snowDropEnabled ? lvl.snowDropIntervalBase * 0.6 : 9999;
    }
  }

  function isPointInEllipse(x, y, cx, cy, rx, ry, angle = 0) {
    const dx = x - cx;
    const dy = y - cy;
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
  }

  function getSurfaceModifiers(state, x, y) {
    let onIcePatch = false;
    let slideX = 0;
    let slideY = 0;
    let inSlush = false;

    for (const patch of state.icePatches || []) {
      if (isPointInEllipse(x, y, patch.x, patch.y, patch.rx, patch.ry, patch.angle)) {
        onIcePatch = true;
        slideX += patch.slideDirX;
        slideY += patch.slideDirY;
      }
    }

    for (const slush of state.slushZones || []) {
      if (isPointInEllipse(x, y, slush.x, slush.y, slush.rx, slush.ry, 0)) {
        inSlush = true;
      }
    }

    const sLen = Math.hypot(slideX, slideY);
    if (sLen > 1) {
      slideX /= sLen;
      slideY /= sLen;
    }

    return { onIcePatch, inSlush, slideX, slideY };
  }

  function spawnFallingSnowDrop(state) {
    // Pick a safe platform zone away from crevasse voids so snow drops challenge movement fairly
    const zones = [
      { minX: 165, maxX: 335, minY: 325, maxY: 600 },
      { minX: 485, maxX: 795, minY: 320, maxY: 600 },
      { minX: 945, maxX: 1115, minY: 325, maxY: 600 },
    ];
    let x = state.player.x;
    let y = state.player.y;

    if (Math.random() < 0.55) {
      // Gently bias near player's current platform so drops stay relevant
      x = state.player.x + (Math.random() - 0.5) * 140;
      y = state.player.y + (Math.random() - 0.5) * 90;
      x = Math.max(ICEFIELD.x + 60, Math.min(ICEFIELD.x + ICEFIELD.width - 60, x));
      y = Math.max(ICEFIELD.y + 62, Math.min(ICEFIELD.y + ICEFIELD.height - 48, y));
      if (isNearCrevasse(state, x, y, 22)) {
        const z = zones[Math.floor(Math.random() * zones.length)];
        x = z.minX + Math.random() * (z.maxX - z.minX);
        y = z.minY + Math.random() * (z.maxY - z.minY);
      }
    } else {
      const z = zones[Math.floor(Math.random() * zones.length)];
      x = z.minX + Math.random() * (z.maxX - z.minX);
      y = z.minY + Math.random() * (z.maxY - z.minY);
    }

    state.fallingSnow.push({
      x,
      y,
      radius: 34 + Math.random() * 10,
      phase: "warning",
      timer: HAZARDS.snowDropWarning,
      maxWarning: HAZARDS.snowDropWarning,
      dropProgress: 0,
    });
  }

  function applySnowImpact(state, x, y, rx, ry, knockback, pushDownOnly, emitBurst) {
    const p = state.player;
    const px = p.x;
    const py = p.y + p.colliderOffsetY;
    const dx = px - x;
    const dy = py - y;
    const hit = isPointInEllipse(px, py, x, y, rx + p.radius * 0.45, ry + p.radius * 0.45, 0);

    if (emitBurst) {
      emitBurst(state, x, y, 12, "#f4fbff", 40, 130);
      emitBurst(state, x, y, 6, "#9ad8f2", 26, 85);
    }

    if (hit) {
      let nx = 0;
      let ny = 1;
      if (!pushDownOnly) {
        const d = Math.hypot(dx, dy);
        if (d > 0.5) {
          nx = dx / d;
          ny = dy / d;
        }
      }
      p.vx += nx * knockback;
      p.vy += ny * knockback;
      p.hazardSlowTimer = HAZARDS.stunSlowDuration;
      p.bumpFlash = 0.85;
      p.squashX = 1.24;
      p.squashY = 0.78;
      state.screenShake = Math.max(state.screenShake, 5.2);
      return true;
    }

    // Subtle nearby tremor when a cornice crashes close by
    if (Math.hypot(dx, dy) < 150) {
      state.screenShake = Math.max(state.screenShake, 2.5);
    }
    return false;
  }

  function updateEnvironmentHazards(state, dt, helpers) {
    const emitBurst = helpers ? helpers.emitBurst : null;
    const fogBoost = state.fog ? 1 + state.fog.density * 0.65 : 1;

    // 1. Update unstable snow cornices along northern cliff edge
    for (const c of state.cornices || []) {
      c.timer -= dt * (c.phase === "intact" ? fogBoost : 1);

      if (c.phase === "intact") {
        if (c.timer <= 0) {
          c.phase = "warning";
          c.timer = HAZARDS.corniceWarningDuration;
        }
      } else if (c.phase === "warning") {
        // Shed little warning snow grains while cracking loose
        if (Math.random() < dt * 10) {
          state.particles.push({
            x: c.x + (Math.random() - 0.5) * c.width * 0.8,
            y: c.ledgeY + 8,
            vx: (Math.random() - 0.5) * 18,
            vy: 38 + Math.random() * 28,
            size: 2.4 + Math.random() * 2.2,
            life: 0.48,
            maxLife: 0.48,
            color: "#ffffff",
          });
        }
        if (c.timer <= 0) {
          c.phase = "falling";
          c.timer = HAZARDS.corniceFallDuration;
          c.dropProgress = 0;
        }
      } else if (c.phase === "falling") {
        c.dropProgress = Math.min(1, 1 - c.timer / HAZARDS.corniceFallDuration);
        if (c.timer <= 0) {
          applySnowImpact(
            state,
            c.x,
            c.targetY,
            c.impactRx,
            c.impactRy,
            HAZARDS.corniceKnockback,
            true,
            emitBurst
          );
          state.slushZones.push({
            x: c.x,
            y: c.targetY,
            rx: c.impactRx * 0.92,
            ry: c.impactRy * 0.92,
            life: HAZARDS.slushDuration,
            maxLife: HAZARDS.slushDuration,
          });
          c.phase = "respawn";
          c.timer =
            HAZARDS.corniceRespawnMin +
            Math.random() * (HAZARDS.corniceRespawnMax - HAZARDS.corniceRespawnMin);
          c.dropProgress = 0;
        }
      } else if (c.phase === "respawn") {
        if (c.timer <= 0) {
          c.phase = "intact";
          c.timer = 4.2 + Math.random() * 4.5;
        }
      }
    }

    // 2. Spawn & update periodic falling snow avalanche clumps (when enabled on current level)
    const lvl = state.levelConfig;
    if (!lvl || lvl.snowDropEnabled) {
      state.snowDropTimer -= dt;
      if (state.snowDropTimer <= 0) {
        spawnFallingSnowDrop(state);
        const maxFog = lvl ? lvl.fogMaxDensity : CONFIG.FOG.maxDensity;
        const normFog = state.fog ? Math.min(1, state.fog.density / Math.max(0.05, maxFog)) : 0;
        const baseIntStart = lvl ? lvl.snowDropIntervalBase : HAZARDS.snowDropIntervalBase;
        const baseIntMin = lvl ? lvl.snowDropIntervalMin : HAZARDS.snowDropIntervalMin;
        const baseInt = baseIntStart - normFog * (baseIntStart - baseIntMin);
        state.snowDropTimer = baseInt * (0.85 + Math.random() * 0.3);
      }
    }

    for (let i = state.fallingSnow.length - 1; i >= 0; i -= 1) {
      const drop = state.fallingSnow[i];
      drop.timer -= dt;
      if (drop.phase === "warning") {
        if (drop.timer <= 0) {
          drop.phase = "falling";
          drop.timer = HAZARDS.snowDropFall;
          drop.dropProgress = 0;
        }
      } else if (drop.phase === "falling") {
        drop.dropProgress = Math.min(1, 1 - drop.timer / HAZARDS.snowDropFall);
        if (drop.timer <= 0) {
          applySnowImpact(
            state,
            drop.x,
            drop.y,
            drop.radius,
            drop.radius * 0.54,
            HAZARDS.snowDropKnockback,
            false,
            emitBurst
          );
          state.slushZones.push({
            x: drop.x,
            y: drop.y,
            rx: drop.radius * 0.85,
            ry: drop.radius * 0.48,
            life: HAZARDS.slushDuration,
            maxLife: HAZARDS.slushDuration,
          });
          state.fallingSnow.splice(i, 1);
        }
      }
    }

    // 3. Decay snow slush puddles left behind by impacts
    for (let i = state.slushZones.length - 1; i >= 0; i -= 1) {
      state.slushZones[i].life -= dt;
      if (state.slushZones[i].life <= 0) {
        state.slushZones.splice(i, 1);
      }
    }

    // 4. Subtle trickling ice crumbs slipping off dangerous crevasse rims
    if (state.crevasses.length > 0 && Math.random() < dt * 5.5) {
      const c = state.crevasses[Math.floor(Math.random() * state.crevasses.length)];
      const ry = ICEFIELD.y + 24 + Math.random() * (ICEFIELD.height - 48);
      const b = getCrevasseBoundsAtY(c, ry);
      const onLeft = Math.random() < 0.5;
      const sx = onLeft ? b.left + 1 : b.right - 1;
      state.particles.push({
        x: sx,
        y: ry,
        vx: (onLeft ? 1 : -1) * (10 + Math.random() * 14),
        vy: 18 + Math.random() * 18,
        size: 1.9 + Math.random() * 1.8,
        life: 0.42,
        maxLife: 0.42,
        color: "#dff8ff",
      });
    }
  }

  function isPointOnBridge(x, y, bridge, grace = 0) {
    return (
      x >= bridge.cx - bridge.halfLength - grace &&
      x <= bridge.cx + bridge.halfLength + grace &&
      y >= bridge.cy - bridge.halfHeight - grace &&
      y <= bridge.cy + bridge.halfHeight + grace
    );
  }

  function getBridgeAt(state, x, y, grace = HAZARDS.bridgeEdgeGrace) {
    for (const bridge of state.bridges) {
      if (isPointOnBridge(x, y, bridge, grace)) {
        return bridge;
      }
    }
    return null;
  }

  function isNearCrevasse(state, x, y, margin = 24) {
    for (const crevasse of state.crevasses) {
      const b = getCrevasseBoundsAtY(crevasse, y);
      if (x >= b.left - margin && x <= b.right + margin) {
        return true;
      }
    }
    return false;
  }

  function getGroundStatus(state, x, y) {
    const bridge = getBridgeAt(state, x, y, HAZARDS.bridgeEdgeGrace);
    let overCrevasse = false;
    let fallCrevasse = null;
    let minEdgeDist = Infinity;
    let nearestEdge = null;

    for (const crevasse of state.crevasses) {
      const b = getCrevasseBoundsAtY(crevasse, y);
      const innerLeft = b.left + HAZARDS.crevasseEdgeGrace;
      const innerRight = b.right - HAZARDS.crevasseEdgeGrace;

      if (x > innerLeft && x < innerRight) {
        overCrevasse = true;
        fallCrevasse = crevasse;
      }

      const dLeft = Math.abs(x - b.left);
      const dRight = Math.abs(x - b.right);
      if (dLeft < minEdgeDist) {
        minEdgeDist = dLeft;
        nearestEdge = { x: b.left, y };
      }
      if (dRight < minEdgeDist) {
        minEdgeDist = dRight;
        nearestEdge = { x: b.right, y };
      }
    }

    let dangerProximity = 0;
    if (bridge) {
      // Soft warning only if hugging the outer edge of a narrow bridge
      const railDist = bridge.halfHeight - Math.abs(y - bridge.cy);
      if (railDist < 7 && (bridge.type === "narrow_ice" || bridge.type === "rope")) {
        dangerProximity = Math.max(0, 1 - railDist / 7) * 0.55;
      }
    } else if (minEdgeDist < HAZARDS.warningRange) {
      dangerProximity = 1 - minEdgeDist / HAZARDS.warningRange;
    }

    return {
      onBridge: bridge,
      overCrevasse: overCrevasse && !bridge,
      crevasse: fallCrevasse,
      dangerProximity: Math.max(0, Math.min(1, dangerProximity)),
      nearestEdge,
    };
  }

  function traceCrevassePath(ctx, leftPts, rightPts) {
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i += 1) {
      ctx.lineTo(leftPts[i].x, leftPts[i].y);
    }
    for (let i = rightPts.length - 1; i >= 0; i -= 1) {
      ctx.lineTo(rightPts[i].x, rightPts[i].y);
    }
    ctx.closePath();
  }

  function drawCrevasses(ctx, state) {
    const pulse = 0.5 + Math.sin(state.elapsed * 4.4) * 0.5;

    ctx.save();
    for (const crevasse of state.crevasses) {
      const { leftPts, rightPts } = sampleCrevassePolygon(crevasse, 0);

      // 1. Subtle pulsing red-amber danger warning halo right outside the crevasse rims
      ctx.save();
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(255, 92, 77, ${0.2 + pulse * 0.2})`;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x - 3, leftPts[0].y);
      for (let i = 1; i < leftPts.length; i += 1) ctx.lineTo(leftPts[i].x - 3, leftPts[i].y);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightPts[0].x + 3, rightPts[0].y);
      for (let i = 1; i < rightPts.length; i += 1) ctx.lineTo(rightPts[i].x + 3, rightPts[i].y);
      ctx.stroke();
      ctx.restore();

      // 2. Crisp dashed amber warning stripe running alongside the rim
      ctx.save();
      ctx.setLineDash([10, 9]);
      ctx.lineDashOffset = -state.elapsed * 14;
      ctx.strokeStyle = `rgba(255, 198, 72, ${0.48 + pulse * 0.28})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x - 8, leftPts[0].y);
      for (let i = 1; i < leftPts.length; i += 1) ctx.lineTo(leftPts[i].x - 8, leftPts[i].y);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightPts[0].x + 8, rightPts[0].y);
      for (let i = 1; i < rightPts.length; i += 1) ctx.lineTo(rightPts[i].x + 8, rightPts[i].y);
      ctx.stroke();
      ctx.restore();

      // 3. Main deep glacial chasm body
      ctx.save();
      traceCrevassePath(ctx, leftPts, rightPts);
      ctx.clip();

      const abyssGrad = ctx.createLinearGradient(
        crevasse.baseX - crevasse.halfWidth,
        ICEFIELD.y,
        crevasse.baseX + crevasse.halfWidth,
        ICEFIELD.y + ICEFIELD.height
      );
      abyssGrad.addColorStop(0, COLORS.abyssTop);
      abyssGrad.addColorStop(0.45, COLORS.abyssMid);
      abyssGrad.addColorStop(1, COLORS.abyssDeep);
      ctx.fillStyle = abyssGrad;
      ctx.fillRect(crevasse.baseX - 90, ICEFIELD.y - 10, 180, ICEFIELD.height + 20);

      // Left sunlit subterranean glacier wall bevel
      const leftWall = leftPts.map((p) => ({ x: p.x + 15, y: p.y }));
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x - 4, leftPts[0].y);
      for (let i = 1; i < leftPts.length; i += 1) ctx.lineTo(leftPts[i].x - 4, leftPts[i].y);
      for (let i = leftWall.length - 1; i >= 0; i -= 1) ctx.lineTo(leftWall[i].x, leftWall[i].y);
      ctx.closePath();
      ctx.fillStyle = COLORS.crevasseWallLight;
      ctx.globalAlpha = 0.6;
      ctx.fill();

      // Right shaded subterranean glacier wall bevel
      const rightWall = rightPts.map((p) => ({ x: p.x - 16, y: p.y }));
      ctx.beginPath();
      ctx.moveTo(rightPts[0].x + 4, rightPts[0].y);
      for (let i = 1; i < rightPts.length; i += 1) ctx.lineTo(rightPts[i].x + 4, rightPts[i].y);
      for (let i = rightWall.length - 1; i >= 0; i -= 1) ctx.lineTo(rightWall[i].x, rightWall[i].y);
      ctx.closePath();
      ctx.fillStyle = COLORS.crevasseWallDark;
      ctx.globalAlpha = 0.72;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Drifting cold mist wisps inside the chasm depths
      for (let m = 0; m < 4; m += 1) {
        const my = ICEFIELD.y + ((m * 118 + state.elapsed * 18) % (ICEFIELD.height + 40)) - 20;
        const b = getCrevasseBoundsAtY(crevasse, my);
        ctx.fillStyle = "rgba(155, 224, 248, 0.14)";
        ctx.beginPath();
        ctx.ellipse(b.center, my, b.halfWidth * 0.65, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Jagged bright ice rim teeth along the inner upper edge
      ctx.fillStyle = "rgba(232, 249, 255, 0.85)";
      for (let i = 1; i < leftPts.length - 1; i += 2) {
        const lp = leftPts[i];
        ctx.beginPath();
        ctx.moveTo(lp.x, lp.y - 6);
        ctx.lineTo(lp.x + 8, lp.y + 1);
        ctx.lineTo(lp.x, lp.y + 7);
        ctx.closePath();
        ctx.fill();

        const rp = rightPts[i];
        ctx.beginPath();
        ctx.moveTo(rp.x, rp.y - 6);
        ctx.lineTo(rp.x - 8, rp.y + 2);
        ctx.lineTo(rp.x, rp.y + 7);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();

      // 4. Crisp cartoon dark-ink cliff rim outline
      traceCrevassePath(ctx, leftPts, rightPts);
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 3;
      ctx.lineJoin = "round";
      ctx.stroke();

      // Bright cracked-ice rim lip highlight
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x - 2, leftPts[0].y);
      for (let i = 1; i < leftPts.length; i += 1) ctx.lineTo(leftPts[i].x - 2, leftPts[i].y);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(rightPts[0].x + 2, rightPts[0].y);
      for (let i = 1; i < rightPts.length; i += 1) ctx.lineTo(rightPts[i].x + 2, rightPts[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBridgePlank(ctx, b) {
    const x = b.cx - b.halfLength;
    const y = b.cy - b.halfHeight;
    const w = b.halfLength * 2;
    const h = b.halfHeight * 2;

    // Shadow cast deep into the crevasse
    ctx.fillStyle = "rgba(6, 20, 34, 0.5)";
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 12, w - 8, h, 4);
    ctx.fill();

    // Heavy wooden stringers underneath
    ctx.fillStyle = COLORS.woodDark;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.fillRect(x + 6, y + 5, w - 12, h - 2);

    // Individual chunky cedar planks
    const plankCount = 9;
    const plankW = w / plankCount;
    for (let i = 0; i < plankCount; i += 1) {
      const px = x + i * plankW;
      ctx.fillStyle = i % 2 === 0 ? COLORS.woodLight : COLORS.woodMid;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(px + 0.5, y, plankW - 1, h, 3);
      ctx.fill();
      ctx.stroke();

      // Nail heads
      ctx.fillStyle = "#3c281b";
      ctx.beginPath();
      ctx.arc(px + plankW * 0.5, y + 5.5, 1.5, 0, Math.PI * 2);
      ctx.arc(px + plankW * 0.5, y + h - 5.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side rope handrails & end anchor posts
    ctx.strokeStyle = COLORS.ropeColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 2);
    ctx.lineTo(x + w - 4, y + 2);
    ctx.moveTo(x + 4, y + h - 2);
    ctx.lineTo(x + w - 4, y + h - 2);
    ctx.stroke();

    const posts = [
      [x + 4, y + 2],
      [x + w - 4, y + 2],
      [x + 4, y + h - 2],
      [x + w - 4, y + h - 2],
    ];
    for (const [px, py] of posts) {
      ctx.fillStyle = COLORS.woodDark;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawBridgeNarrowIce(ctx, b) {
    const x = b.cx - b.halfLength;
    const w = b.halfLength * 2;
    const topY = b.cy - b.halfHeight;
    const botY = b.cy + b.halfHeight;
    const pinch = 4; // Distinctive hourglass-pinched crystal ice shape

    // Abyss shadow
    ctx.fillStyle = "rgba(6, 20, 34, 0.45)";
    ctx.beginPath();
    ctx.moveTo(x + 4, topY + 10);
    ctx.quadraticCurveTo(b.cx, topY + 10 + pinch, x + w - 4, topY + 10);
    ctx.lineTo(x + w - 4, botY + 14);
    ctx.quadraticCurveTo(b.cx, botY + 14 - pinch, x + 4, botY + 14);
    ctx.closePath();
    ctx.fill();

    // Thick glowing cyan underside slab
    ctx.fillStyle = COLORS.cliffMid;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, topY + 4);
    ctx.quadraticCurveTo(b.cx, topY + 4 + pinch, x + w, topY + 4);
    ctx.lineTo(x + w, botY + 8);
    ctx.quadraticCurveTo(b.cx, botY + 8 - pinch, x, botY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek pinched crystal top deck
    ctx.fillStyle = "#dcf8ff";
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.quadraticCurveTo(b.cx, topY + pinch, x + w, topY);
    ctx.lineTo(x + w, botY);
    ctx.quadraticCurveTo(b.cx, botY - pinch, x, botY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center crystal seam & glossy specular highlights
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 14, topY + 5);
    ctx.quadraticCurveTo(b.cx, topY + pinch + 5, x + w - 14, topY + 5);
    ctx.stroke();

    // Caution amber edge dots on the narrow unprotected waist
    ctx.fillStyle = COLORS.dangerAmber;
    ctx.beginPath();
    ctx.arc(b.cx, topY + pinch + 1, 2.5, 0, Math.PI * 2);
    ctx.arc(b.cx, botY - pinch - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBridgeRope(ctx, b, elapsed) {
    const sway = Math.sin(elapsed * 2.4) * 2.2;
    const x = b.cx - b.halfLength;
    const w = b.halfLength * 2;
    const h = b.halfHeight * 2;
    const topY = b.cy - b.halfHeight;

    // Abyss shadow
    ctx.fillStyle = "rgba(6, 20, 34, 0.45)";
    ctx.beginPath();
    ctx.roundRect(x + 6, topY + 12 + sway * 0.4, w - 12, h, 4);
    ctx.fill();

    // Tension cables running underneath slats
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, topY + 5);
    ctx.quadraticCurveTo(b.cx, topY + 5 + sway, x + w, topY + 5);
    ctx.moveTo(x, topY + h - 5);
    ctx.quadraticCurveTo(b.cx, topY + h - 5 + sway, x + w, topY + h - 5);
    ctx.stroke();

    // Spaced narrow weathered wooden slats with visible abyss gaps between them!
    const slatCount = 10;
    const gap = w / slatCount;
    for (let i = 0; i < slatCount; i += 1) {
      const t = (i + 0.5) / slatCount;
      const curveOffset = Math.sin(t * Math.PI) * sway;
      const px = x + i * gap + 1.5;
      const pw = gap - 3.6;

      ctx.fillStyle = i % 2 === 0 ? "#b88254" : "#99653c";
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(px, topY + curveOffset, pw, h, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Golden-tan outer guard ropes
    ctx.strokeStyle = COLORS.ropeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.quadraticCurveTo(b.cx, topY + 4 + sway, x + w, topY);
    ctx.moveTo(x, topY + h);
    ctx.quadraticCurveTo(b.cx, topY + h + 4 + sway, x + w, topY + h);
    ctx.stroke();

    // Striped hazard anchor pylons at all 4 corners
    const pylons = [
      [x + 1, topY],
      [x + w - 1, topY],
      [x + 1, topY + h],
      [x + w - 1, topY + h],
    ];
    for (const [px, py] of pylons) {
      ctx.fillStyle = COLORS.dangerRed;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(px, py, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.warningStripe;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBridgeStoneArch(ctx, b) {
    const x = b.cx - b.halfLength;
    const w = b.halfLength * 2;
    const h = b.halfHeight * 2;
    const topY = b.cy - b.halfHeight;

    // Deep arched shadow
    ctx.fillStyle = "rgba(6, 20, 34, 0.48)";
    ctx.beginPath();
    ctx.moveTo(x + 4, topY + 12);
    ctx.quadraticCurveTo(b.cx, topY - 4, x + w - 4, topY + 12);
    ctx.lineTo(x + w - 4, topY + h + 16);
    ctx.quadraticCurveTo(b.cx, topY + h + 4, x + 4, topY + h + 16);
    ctx.closePath();
    ctx.fill();

    // Thick stone arch wall underside
    ctx.fillStyle = COLORS.stoneDark;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, topY + 6);
    ctx.quadraticCurveTo(b.cx, topY - b.arch, x + w, topY + 6);
    ctx.lineTo(x + w, topY + h + 10);
    ctx.quadraticCurveTo(b.cx, topY + h - b.arch * 0.4 + 10, x, topY + h + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Arched cobblestone roadway deck
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, topY + 4);
    ctx.quadraticCurveTo(b.cx, topY - b.arch, x + w, topY + 4);
    ctx.lineTo(x + w, topY + h);
    ctx.quadraticCurveTo(b.cx, topY + h - b.arch, x, topY + h);
    ctx.closePath();
    ctx.fillStyle = COLORS.stoneMid;
    ctx.fill();
    ctx.clip();

    // Subtle cobblestone seams
    const cols = 7;
    const colW = w / cols;
    for (let i = 0; i < cols; i += 1) {
      const px = x + i * colW;
      ctx.fillStyle = i % 2 === 0 ? COLORS.stoneLight : COLORS.stoneMid;
      ctx.fillRect(px + 1, topY - b.arch - 2, colW - 2, h + b.arch + 6);
      ctx.strokeStyle = "rgba(34, 63, 89, 0.35)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px, topY - b.arch);
      ctx.lineTo(px, topY + h);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp outer outline & snow-dusted parapet caps
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, topY + 4);
    ctx.quadraticCurveTo(b.cx, topY - b.arch, x + w, topY + 4);
    ctx.lineTo(x + w, topY + h);
    ctx.quadraticCurveTo(b.cx, topY + h - b.arch, x, topY + h);
    ctx.closePath();
    ctx.stroke();

    // Upper snow parapet trim
    ctx.strokeStyle = COLORS.snowHighlight;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 6, topY + 2);
    ctx.quadraticCurveTo(b.cx, topY - b.arch - 1, x + w - 6, topY + 2);
    ctx.stroke();

    // Mini stone pier bollards with warm amber top glow
    const piers = [
      [x + 6, topY + 2],
      [x + w - 6, topY + 2],
      [x + 6, topY + h - 2],
      [x + w - 6, topY + h - 2],
    ];
    for (const [px, py] of piers) {
      ctx.fillStyle = COLORS.stoneLight;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(px - 5, py - 5, 10, 10, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.lanternGold;
      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBridgeApproachGuides(ctx, b, elapsed) {
    const pulse = 0.48 + Math.sin(elapsed * 4.6 + b.cy * 0.05) * 0.35;
    const isNarrow = b.type === "narrow_ice" || b.type === "rope";
    const color = isNarrow ? `rgba(255, 198, 72, ${pulse})` : `rgba(120, 238, 192, ${pulse})`;
    const leftX = b.cx - b.halfLength - 11;
    const rightX = b.cx + b.halfLength + 11;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Left chevron pointing onto bridge
    ctx.beginPath();
    ctx.moveTo(leftX - 5, b.cy - 7);
    ctx.lineTo(leftX + 2, b.cy);
    ctx.lineTo(leftX - 5, b.cy + 7);
    ctx.stroke();

    // Right chevron pointing onto bridge
    ctx.beginPath();
    ctx.moveTo(rightX + 5, b.cy - 7);
    ctx.lineTo(rightX - 2, b.cy);
    ctx.lineTo(rightX + 5, b.cy + 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawBridges(ctx, state) {
    ctx.save();
    for (const b of state.bridges) {
      drawBridgeApproachGuides(ctx, b, state.elapsed);
      if (b.type === "plank") drawBridgePlank(ctx, b);
      else if (b.type === "narrow_ice") drawBridgeNarrowIce(ctx, b);
      else if (b.type === "rope") drawBridgeRope(ctx, b, state.elapsed);
      else if (b.type === "stone_arch") drawBridgeStoneArch(ctx, b);
    }
    ctx.restore();
  }

  function drawWarningMarkers(ctx, state) {
    const pulse = 0.5 + Math.sin(state.elapsed * 5.2) * 0.5;
    ctx.save();
    for (const stake of state.warningStakes) {
      const flutter = Math.sin(state.elapsed * 6.5 + stake.phase) * 2.6;
      const sx = stake.x;
      const sy = stake.y;

      // Ground shadow
      ctx.fillStyle = "rgba(32, 84, 120, 0.25)";
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Striped hazard pole
      ctx.fillStyle = COLORS.warningStripe;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(sx - 2.4, sy - 24, 4.8, 25, 1.5);
      ctx.fill();
      ctx.stroke();

      // Red warning bands
      ctx.fillStyle = COLORS.dangerRed;
      ctx.fillRect(sx - 1.8, sy - 20, 3.6, 5);
      ctx.fillRect(sx - 1.8, sy - 10, 3.6, 5);

      if (stake.sign) {
        // High-contrast yellow/black cartoon warning diamond (!) near crevasse drop-offs
        const dy = sy - 28;
        ctx.save();
        ctx.translate(sx, dy);
        ctx.fillStyle = `rgba(255, 190, 69, ${0.28 + pulse * 0.28})`;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = COLORS.dangerAmber;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = COLORS.ink;
        ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", 0, 0.5);
        ctx.restore();
      } else {
        // Fluttering triangular warning pennant pointing away from chasm
        ctx.fillStyle = COLORS.dangerRed;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx + 1 * stake.dir, sy - 24);
        ctx.lineTo(sx + 14 * stake.dir, sy - 19 + flutter);
        ctx.lineTo(sx + 1 * stake.dir, sy - 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCrevasseEdgeAlert(ctx, state) {
    if (state.dangerLevel <= 0.35 || state.phase !== "playing") return;
    const strength = Math.min(1, (state.dangerLevel - 0.35) / 0.65);
    const pulse = 0.6 + Math.sin(state.elapsed * 12) * 0.4;
    const alpha = strength * pulse * 0.24;

    ctx.save();
    const grad = ctx.createRadialGradient(
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH * 0.3,
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH * 0.64
    );
    grad.addColorStop(0, "rgba(255, 76, 60, 0)");
    grad.addColorStop(1, `rgba(255, 76, 60, ${alpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.restore();
  }

  function drawIcePatches(ctx, state) {
    ctx.save();
    for (const patch of state.icePatches || []) {
      ctx.save();
      ctx.translate(patch.x, patch.y);
      ctx.rotate(patch.angle || 0);

      // Soft recessed pale-blue icy rim
      ctx.fillStyle = "rgba(38, 118, 162, 0.25)";
      ctx.beginPath();
      ctx.ellipse(0, 3, patch.rx + 3, patch.ry + 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mirror-slick translucent cyan oval
      ctx.fillStyle = "rgba(182, 240, 255, 0.62)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.88)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clip glossy diagonal shine bands inside the patch
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.moveTo(-patch.rx * 0.6, -patch.ry);
      ctx.lineTo(-patch.rx * 0.25, -patch.ry);
      ctx.lineTo(-patch.rx * 0.58, patch.ry);
      ctx.lineTo(-patch.rx * 0.9, patch.ry);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(patch.rx * 0.15, -patch.ry);
      ctx.lineTo(patch.rx * 0.34, -patch.ry);
      ctx.lineTo(patch.rx * 0.02, patch.ry);
      ctx.lineTo(-patch.rx * 0.18, patch.ry);
      ctx.closePath();
      ctx.fill();

      // Subtle animated sliding chevrons indicating push direction
      const dirAngle = Math.atan2(patch.slideDirY, patch.slideDirX) - (patch.angle || 0);
      const slideShift = ((state.elapsed * 26) % 24) - 12;
      ctx.rotate(dirAngle);
      ctx.strokeStyle = "rgba(32, 114, 158, 0.45)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let i = -1; i <= 1; i += 1) {
        const cx = i * 22 + slideShift;
        ctx.beginPath();
        ctx.moveTo(cx - 5, -6);
        ctx.lineTo(cx + 3, 0);
        ctx.lineTo(cx - 5, 6);
        ctx.stroke();
      }
      ctx.restore();

      // Tiny crisp ink sheen accent
      ctx.strokeStyle = "rgba(34, 63, 89, 0.28)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, patch.rx, patch.ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  function drawSlushZones(ctx, state) {
    ctx.save();
    for (const slush of state.slushZones || []) {
      const fade = Math.min(1, slush.life / 0.9);
      ctx.save();
      ctx.globalAlpha = fade * 0.9;
      ctx.fillStyle = "rgba(232, 245, 255, 0.85)";
      ctx.strokeStyle = "rgba(104, 154, 188, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(slush.x, slush.y, slush.rx, slush.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little snowy bump tufts inside fallen snow mound
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(slush.x - slush.rx * 0.26, slush.y - 3, slush.rx * 0.34, slush.ry * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(slush.x + slush.rx * 0.22, slush.y + 1, slush.rx * 0.28, slush.ry * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCornices(ctx, state) {
    ctx.save();
    for (const c of state.cornices || []) {
      const isWarning = c.phase === "warning";
      const isFalling = c.phase === "falling";
      const isRespawn = c.phase === "respawn";

      // Ground danger target zone ellipse while cornice is cracking or falling
      if (isWarning || isFalling) {
        const pulse = 0.5 + Math.sin(state.elapsed * 16) * 0.5;
        ctx.save();
        ctx.fillStyle = `rgba(255, 92, 77, ${0.14 + pulse * 0.18})`;
        ctx.strokeStyle = isFalling ? "#ff5c4d" : "#ffbe45";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.ellipse(c.x, c.targetY, c.impactRx, c.impactRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Overhanging snow cornice slab on the cliff lip (hidden while respawning)
      if (c.phase === "intact" || isWarning) {
        const shakeX = isWarning ? Math.sin(state.elapsed * 58) * 3.2 : 0;
        const shakeY = isWarning ? Math.cos(state.elapsed * 44) * 1.4 : 0;
        const hw = c.width / 2;

        ctx.save();
        ctx.translate(c.x + shakeX, c.ledgeY + shakeY);

        // Cool blue shadow under the overhanging snow shelf
        ctx.fillStyle = "rgba(32, 76, 108, 0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 14, hw * 0.94, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fluffy scalloped cartoon snow cornice body
        ctx.fillStyle = isWarning ? "#fff6e6" : "#f7fcff";
        ctx.strokeStyle = isWarning ? "#ff5c4d" : COLORS.ink;
        ctx.lineWidth = isWarning ? 2.6 : 2.2;
        ctx.beginPath();
        ctx.moveTo(-hw, -10);
        ctx.quadraticCurveTo(0, -18, hw, -10);
        ctx.quadraticCurveTo(hw + 4, 8, hw * 0.52, 13);
        ctx.quadraticCurveTo(hw * 0.18, 22, 0, 12);
        ctx.quadraticCurveTo(-hw * 0.24, 23, -hw * 0.56, 12);
        ctx.quadraticCurveTo(-hw - 4, 8, -hw, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Jagged crack fissures indicating unstable snow overhang
        ctx.strokeStyle = isWarning ? "#e0483a" : "rgba(56, 106, 142, 0.55)";
        ctx.lineWidth = isWarning ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(-hw * 0.42, -6);
        ctx.lineTo(-hw * 0.22, 4);
        ctx.lineTo(-hw * 0.08, 0);
        ctx.lineTo(hw * 0.14, 9);
        ctx.moveTo(hw * 0.38, -5);
        ctx.lineTo(hw * 0.22, 5);
        ctx.stroke();

        // Crisp warning badge above trembling cornice
        if (isWarning) {
          ctx.fillStyle = "#ff5c4d";
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -32);
          ctx.lineTo(9, -17);
          ctx.lineTo(-9, -17);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("!", 0, -22);
        }

        ctx.restore();
      } else if (isFalling) {
        // Tumbling chunky snow slab crashing down onto the icefield target
        const ease = c.dropProgress * c.dropProgress;
        const dropY = c.ledgeY + (c.targetY - c.ledgeY) * ease;
        ctx.save();
        ctx.translate(c.x, dropY);
        ctx.rotate((c.dropProgress - 0.3) * 0.32);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-c.width * 0.44, -14, c.width * 0.88, 26, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#c9e8f8";
        ctx.beginPath();
        ctx.roundRect(-c.width * 0.36, 0, c.width * 0.72, 10, 5);
        ctx.fill();
        ctx.restore();
      } else if (isRespawn) {
        // Small thin frosted rim quietly regenerating
        ctx.fillStyle = "rgba(235, 248, 255, 0.55)";
        ctx.beginPath();
        ctx.ellipse(c.x, c.ledgeY - 4, c.width * 0.35, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFallingSnow(ctx, state) {
    ctx.save();
    for (const drop of state.fallingSnow || []) {
      const isWarning = drop.phase === "warning";
      const progress = isWarning ? 1 - drop.timer / drop.maxWarning : drop.dropProgress;
      const rx = drop.radius;
      const ry = drop.radius * 0.54;

      // Ground warning target ring & darkening impact shadow
      ctx.save();
      ctx.fillStyle = isWarning
        ? `rgba(34, 63, 89, ${(0.08 + progress * 0.24).toFixed(3)})`
        : "rgba(34, 63, 89, 0.38)";
      ctx.beginPath();
      ctx.ellipse(drop.x, drop.y, rx * (0.45 + progress * 0.55), ry * (0.45 + progress * 0.55), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isWarning ? "rgba(255, 190, 69, 0.82)" : "#ff5c4d";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.ellipse(drop.x, drop.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Falling plump cartoon snow clump streaking straight down from the sky
      if (!isWarning) {
        const startY = drop.y - 240;
        const cy = startY + (drop.y - startY) * (drop.dropProgress * drop.dropProgress);
        ctx.save();
        ctx.translate(drop.x, cy);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#cbe9f9";
        ctx.beginPath();
        ctx.arc(-4, 5, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawPlayerDangerWarning(ctx, state) {
    const p = state.player;

    // Show crisp status chip when player is sliding on ice or slowed by fallen snow
    if (p.hazardSlowTimer > 0.05 || p.onIcePatch || p.inSlush) {
      const label = p.hazardSlowTimer > 0.05 ? "STUN!" : p.onIcePatch ? "SLIP!" : "SLUSH";
      const bg = p.hazardSlowTimer > 0.05 ? "#ff5c4d" : p.onIcePatch ? "#3db8f5" : "#80a8c7";
      const bx = p.x;
      const by = p.y - 42 + (p.bob || 0);
      ctx.save();
      ctx.fillStyle = bg;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx - 24, by - 9, 48, 17, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 9px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx, by);
      ctx.restore();
    }

    if (state.dangerLevel <= 0.12) return;
    const pulse = 0.72 + Math.sin(state.elapsed * 14) * 0.28;
    const x = p.x;
    const y = p.y - (p.onIcePatch || p.inSlush || p.hazardSlowTimer > 0.05 ? 64 : 44) + (p.bob || 0) - pulse * 2;

    ctx.save();
    ctx.globalAlpha = Math.min(1, state.dangerLevel * 1.45);

    // Warning triangle badge above the explorer's beanie
    ctx.fillStyle = COLORS.dangerRed;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y - 11);
    ctx.lineTo(x + 11, y + 8);
    ctx.lineTo(x - 11, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp exclamation mark
    ctx.fillStyle = "#fff8ee";
    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("!", x, y + 1.5);

    // Subtle pulsing danger ring right under player's feet
    ctx.strokeStyle = `rgba(255, 92, 77, ${state.dangerLevel * 0.65 * pulse})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + p.colliderOffsetY + 9, 21 + pulse * 4, 9.5 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  AlpineGame.hazards = {
    getCrevasseBoundsAtY,
    initHazards,
    isPointOnBridge,
    getBridgeAt,
    isNearCrevasse,
    getGroundStatus,
    getSurfaceModifiers,
    updateEnvironmentHazards,
    drawIcePatches,
    drawSlushZones,
    drawCornices,
    drawFallingSnow,
    drawCrevasses,
    drawBridges,
    drawWarningMarkers,
    drawCrevasseEdgeAlert,
    drawPlayerDangerWarning,
  };
})();
