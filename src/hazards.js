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
        halfHeight: 15, // Narrow crystal-ice arch (30px tall)
        arch: 6,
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

    // Red-and-white striped hazard stakes with fluttering pennants near dangerous crevasse lips
    const stakeSpecs = [
      { cIdx: 0, y: 294, side: "right" },
      { cIdx: 0, y: 452, side: "left" },
      { cIdx: 0, y: 452, side: "right" },
      { cIdx: 0, y: 618, side: "left" },
      { cIdx: 1, y: 298, side: "left" },
      { cIdx: 1, y: 458, side: "left" },
      { cIdx: 1, y: 458, side: "right" },
      { cIdx: 1, y: 622, side: "right" },
    ];

    state.warningStakes = stakeSpecs.map((spec, i) => {
      const b = getCrevasseBoundsAtY(state.crevasses[spec.cIdx], spec.y);
      return {
        x: spec.side === "left" ? b.left - 16 : b.right + 16,
        y: spec.y,
        dir: spec.side === "left" ? -1 : 1,
        phase: i * 0.9,
      };
    });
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
    const h = b.halfHeight * 2;
    const topY = b.cy - b.halfHeight;

    // Abyss shadow
    ctx.fillStyle = "rgba(6, 20, 34, 0.45)";
    ctx.beginPath();
    ctx.moveTo(x + 4, topY + 10);
    ctx.quadraticCurveTo(b.cx, topY + 4, x + w - 4, topY + 10);
    ctx.lineTo(x + w - 4, topY + h + 14);
    ctx.quadraticCurveTo(b.cx, topY + h + 6, x + 4, topY + h + 14);
    ctx.closePath();
    ctx.fill();

    // Thick glowing cyan underside slab
    ctx.fillStyle = COLORS.cliffMid;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, topY + 4);
    ctx.quadraticCurveTo(b.cx, topY - b.arch, x + w, topY + 4);
    ctx.lineTo(x + w, topY + h + 8);
    ctx.quadraticCurveTo(b.cx, topY + h - b.arch + 6, x, topY + h + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek narrow top crystal deck
    ctx.fillStyle = "#dcf8ff";
    ctx.beginPath();
    ctx.moveTo(x, topY + 2);
    ctx.quadraticCurveTo(b.cx, topY - b.arch - 2, x + w, topY + 2);
    ctx.lineTo(x + w, topY + h);
    ctx.quadraticCurveTo(b.cx, topY + h - b.arch - 2, x, topY + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glossy white ice highlights across the narrow slab
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 14, topY + 6);
    ctx.quadraticCurveTo(b.cx, topY - b.arch + 3, x + w - 14, topY + 6);
    ctx.stroke();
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

  function drawBridges(ctx, state) {
    ctx.save();
    for (const b of state.bridges) {
      if (b.type === "plank") drawBridgePlank(ctx, b);
      else if (b.type === "narrow_ice") drawBridgeNarrowIce(ctx, b);
      else if (b.type === "rope") drawBridgeRope(ctx, b, state.elapsed);
      else if (b.type === "stone_arch") drawBridgeStoneArch(ctx, b);
    }
    ctx.restore();
  }

  function drawWarningMarkers(ctx, state) {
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
    ctx.restore();
  }

  function drawPlayerDangerWarning(ctx, state) {
    if (state.dangerLevel <= 0.12) return;
    const p = state.player;
    const pulse = 0.72 + Math.sin(state.elapsed * 14) * 0.28;
    const x = p.x;
    const y = p.y - 44 + (p.bob || 0) - pulse * 2;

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
    drawCrevasses,
    drawBridges,
    drawWarningMarkers,
    drawPlayerDangerWarning,
  };
})();
