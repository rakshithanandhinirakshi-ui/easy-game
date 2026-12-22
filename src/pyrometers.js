(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, hazards } = AlpineGame;
  const { PYROMETERS, FILAMENT_COLORS, COLORS } = CONFIG;

  function makeNode(assemblyId, id, colorKey, x, y) {
    const fc = FILAMENT_COLORS[colorKey];
    return {
      id,
      assemblyId,
      colorKey,
      colorCode: fc.code,
      label: `${fc.name} Plug`,
      x,
      y,
      radius: 9.5,
      color: fc.hex,
      rimColor: fc.rim,
      darkColor: fc.dark,
      connected: false,
      connectedSocketId: null,
      pulse: 0,
      shake: 0,
    };
  }

  function makeSockets(asm, colorKeys) {
    const spacing = 22;
    const startX = -((colorKeys.length - 1) * spacing) / 2;
    return colorKeys.map((colorKey, idx) => {
      const fc = FILAMENT_COLORS[colorKey];
      return {
        id: `${asm.id}_sock_${colorKey}`,
        assemblyId: asm.id,
        colorKey,
        colorCode: fc.code,
        label: `${fc.name} Socket`,
        x: asm.x + startX + idx * spacing,
        y: asm.y + 32,
        radius: 8.5,
        color: fc.hex,
        rimColor: fc.rim,
        darkColor: fc.dark,
        connected: false,
        connectedNodeId: null,
        pulse: 0,
        shake: 0,
        feedback: null, // "correct" | "incorrect" | null
        feedbackTimer: 0,
      };
    });
  }

  function initPyrometers(state) {
    const byId = Object.fromEntries(state.bridges.map((b) => [b.id, b]));
    const nw = byId.nw_plank;
    const sw = byId.sw_ice;
    const ne = byId.ne_rope;
    const se = byId.se_stone;

    const wNorthBounds = hazards.getCrevasseBoundsAtY(state.crevasses[0], nw.cy);
    const wSouthBounds = hazards.getCrevasseBoundsAtY(state.crevasses[0], sw.cy);
    const eNorthBounds = hazards.getCrevasseBoundsAtY(state.crevasses[1], ne.cy);
    const eSouthBounds = hazards.getCrevasseBoundsAtY(state.crevasses[1], se.cy);

    // 4 visually distinct pyrometer assemblies using Red, Blue, Green, and Yellow filaments
    const assemblies = [
      {
        id: "nw_pyro",
        bridgeId: nw.id,
        name: "Amber Dial",
        code: "A",
        variant: "dial",
        x: wNorthBounds.right + 62,
        y: nw.cy - 44,
        radius: 17,
        solid: true,
        housingColor: "#b87439",
        accentColor: "#ffd13b",
        trimColor: "#fff0b5",
        calibrated: false,
        temp: 24,
        targetTemp: 24,
        bounce: 0,
        colors: ["red", "yellow", "green"],
        nodes: [
          makeNode("nw_pyro", "nw_red", "red", wNorthBounds.right + 32, nw.cy + 36),
          makeNode("nw_pyro", "nw_yellow", "yellow", wNorthBounds.left - 36, nw.cy - 36),
          makeNode("nw_pyro", "nw_green", "green", wNorthBounds.left - 36, nw.cy + 36),
        ],
      },
      {
        id: "sw_pyro",
        bridgeId: sw.id,
        name: "Frost Prism",
        code: "B",
        variant: "prism",
        x: wSouthBounds.right + 62,
        y: sw.cy + 36,
        radius: 17,
        solid: true,
        housingColor: "#3979a8",
        accentColor: "#3d98ff",
        trimColor: "#cce4ff",
        calibrated: false,
        temp: 18,
        targetTemp: 18,
        bounce: 0,
        colors: ["blue", "green", "yellow"],
        nodes: [
          makeNode("sw_pyro", "sw_blue", "blue", wSouthBounds.right + 32, sw.cy - 32),
          makeNode("sw_pyro", "sw_green", "green", wSouthBounds.left - 36, sw.cy - 32),
          makeNode("sw_pyro", "sw_yellow", "yellow", wSouthBounds.left - 36, sw.cy + 32),
        ],
      },
      {
        id: "ne_pyro",
        bridgeId: ne.id,
        name: "Copper Coil",
        code: "C",
        variant: "coil",
        x: eNorthBounds.left - 62,
        y: ne.cy - 44,
        radius: 17,
        solid: true,
        housingColor: "#9c5642",
        accentColor: "#ff544a",
        trimColor: "#ffd4d1",
        calibrated: false,
        temp: 22,
        targetTemp: 22,
        bounce: 0,
        colors: ["red", "blue", "green", "yellow"],
        nodes: [
          makeNode("ne_pyro", "ne_red", "red", eNorthBounds.left - 32, ne.cy + 36),
          makeNode("ne_pyro", "ne_blue", "blue", eNorthBounds.right + 36, ne.cy - 34),
          makeNode("ne_pyro", "ne_green", "green", eNorthBounds.right + 36, ne.cy + 34),
          makeNode("ne_pyro", "ne_yellow", "yellow", eNorthBounds.left - 118, ne.cy - 18),
        ],
      },
      {
        id: "se_pyro",
        bridgeId: se.id,
        name: "Stone Beacon",
        code: "D",
        variant: "beacon",
        x: eSouthBounds.left - 62,
        y: se.cy + 36,
        radius: 17,
        solid: true,
        housingColor: "#58738a",
        accentColor: "#33d982",
        trimColor: "#ccffe3",
        calibrated: false,
        temp: 26,
        targetTemp: 26,
        bounce: 0,
        colors: ["yellow", "blue", "red", "green"],
        nodes: [
          makeNode("se_pyro", "se_yellow", "yellow", eSouthBounds.left - 32, se.cy - 34),
          makeNode("se_pyro", "se_blue", "blue", eSouthBounds.right + 36, se.cy - 34),
          makeNode("se_pyro", "se_red", "red", eSouthBounds.right + 36, se.cy + 36),
          makeNode("se_pyro", "se_green", "green", eSouthBounds.left - 118, se.cy + 26),
        ],
      },
    ];

    for (const asm of assemblies) {
      asm.sockets = makeSockets(asm, asm.colors);
    }

    state.pyrometers = assemblies;
    state.heldFilament = null;
    state.connectionFeedback = null;
  }

  function getPyrometerColliders(state) {
    const cols = [];
    for (const asm of state.pyrometers) {
      cols.push({
        source: asm.id,
        x: asm.x,
        y: asm.y + 4,
        radius: asm.radius,
        bounce: 0.36,
      });
    }
    return cols;
  }

  function getCalibrationStats(state) {
    let calibrated = 0;
    let totalNodes = 0;
    let connectedNodes = 0;
    for (const asm of state.pyrometers) {
      if (asm.calibrated) calibrated += 1;
      for (const sock of asm.sockets) {
        totalNodes += 1;
        if (sock.connected) connectedNodes += 1;
      }
    }
    return {
      calibrated,
      totalAssemblies: state.pyrometers.length,
      connectedNodes,
      totalNodes,
    };
  }

  function findNearestComponent(state, x, y, maxRange = PYROMETERS.interactRange) {
    let best = null;
    let bestDist = maxRange;

    for (const asm of state.pyrometers) {
      // 1. Check colored target sockets when carrying a filament
      if (state.heldFilament) {
        for (const sock of asm.sockets) {
          const d = Math.hypot(x - sock.x, y - sock.y);
          if (d <= bestDist + 8) {
            bestDist = d;
            best = {
              kind: "socket",
              assembly: asm,
              node: null,
              socket: sock,
              x: sock.x,
              y: sock.y,
              label: sock.connected ? "Linked" : `Insert ${FILAMENT_COLORS[state.heldFilament.colorKey].name}`,
            };
          }
        }
      }

      // 2. Check colored filament source plugs
      for (const node of asm.nodes) {
        const d = Math.hypot(x - node.x, y - node.y);
        if (d <= bestDist) {
          bestDist = d;
          const isHeld = state.heldFilament && state.heldFilament.nodeId === node.id;
          best = {
            kind: "node",
            assembly: asm,
            node,
            socket: null,
            x: node.x,
            y: node.y,
            label: node.connected ? "Disconnect" : isHeld ? "Drop" : "Pick Up",
          };
        }
      }

      // 3. Check main pyrometer console
      const ad = Math.hypot(x - asm.x, y - asm.y);
      if (ad <= bestDist + 10) {
        bestDist = ad;
        best = {
          kind: "assembly",
          assembly: asm,
          node: null,
          socket: null,
          x: asm.x,
          y: asm.y,
          label: state.heldFilament ? `Plug ${FILAMENT_COLORS[state.heldFilament.colorKey].name}` : asm.calibrated ? "Pulse" : "Inspect",
        };
      }
    }

    return best;
  }

  function findComponentAtPoint(state, x, y) {
    for (const asm of state.pyrometers) {
      for (const sock of asm.sockets) {
        if (Math.hypot(x - sock.x, y - sock.y) <= sock.radius + 7) {
          return { kind: "socket", assembly: asm, node: null, socket: sock };
        }
      }
      for (const node of asm.nodes) {
        if (Math.hypot(x - node.x, y - node.y) <= node.radius + 14) {
          return { kind: "node", assembly: asm, node, socket: null };
        }
      }
      if (Math.hypot(x - asm.x, y - asm.y) <= asm.radius + 14) {
        return { kind: "assembly", assembly: asm, node: null, socket: null };
      }
    }
    return null;
  }

  function setFeedback(state, status, fromX, fromY, toX, toY, colorHex, text) {
    state.connectionFeedback = {
      status, // "correct" | "incorrect"
      fromX,
      fromY,
      toX,
      toY,
      color: status === "correct" ? "#33d982" : "#ff544a",
      wireColor: colorHex,
      text,
      timer: PYROMETERS.feedbackDuration,
      maxTimer: PYROMETERS.feedbackDuration,
    };
  }

  function refreshAssemblyStatus(state, asm, emitBurst, showMessage) {
    const count = asm.sockets.filter((s) => s.connected).length;
    const total = asm.sockets.length;
    asm.targetTemp = Math.round(18 + (count / total) * 82);
    const wasCalibrated = asm.calibrated;
    asm.calibrated = count === total;

    if (asm.calibrated && !wasCalibrated) {
      state.score += PYROMETERS.assemblyBonus;
      if (state.score > state.bestScore) state.bestScore = state.score;
      asm.bounce = 1;
      emitBurst(state, asm.x, asm.y - 12, 16, asm.accentColor, 48, 150);
      emitBurst(state, asm.x, asm.y - 12, 8, "#ffffff", 30, 100);
      showMessage(state, { x: asm.x, y: asm.y - 14 }, `✓ ${asm.name} CALIBRATED! +${PYROMETERS.assemblyBonus}`);
      return true;
    }
    return false;
  }

  function attemptConnection(state, held, asm, socket, helpers) {
    const { emitBurst, showMessage } = helpers;
    const sourceAsm = state.pyrometers.find((a) => a.id === held.assemblyId);
    const sourceNode = sourceAsm ? sourceAsm.nodes.find((n) => n.id === held.nodeId) : null;
    if (!sourceNode) {
      state.heldFilament = null;
      return { interacted: false, matched: false };
    }

    const srcColor = FILAMENT_COLORS[sourceNode.colorKey];
    const dstColor = FILAMENT_COLORS[socket.colorKey];

    if (socket.connected) {
      showMessage(state, { x: socket.x, y: socket.y }, `${dstColor.name} socket is already linked.`);
      return { interacted: true, matched: false, reason: "occupied" };
    }

    // Strict identical-color match requirement!
    if (sourceNode.colorKey === socket.colorKey && sourceNode.assemblyId === socket.assemblyId) {
      sourceNode.connected = true;
      sourceNode.connectedSocketId = socket.id;
      sourceNode.pulse = 1;
      socket.connected = true;
      socket.connectedNodeId = sourceNode.id;
      socket.pulse = 1;
      socket.feedback = "correct";
      socket.feedbackTimer = PYROMETERS.feedbackDuration;
      state.heldFilament = null;
      state.score += PYROMETERS.filamentBonus;
      if (state.score > state.bestScore) state.bestScore = state.score;
      asm.bounce = 0.85;

      emitBurst(state, socket.x, socket.y, 12, "#33d982", 34, 118);
      emitBurst(state, socket.x, socket.y, 8, srcColor.hex, 28, 92);
      setFeedback(state, "correct", sourceNode.x, sourceNode.y, socket.x, socket.y, srcColor.hex, `✓ ${srcColor.name} matched!`);

      const justCalibrated = refreshAssemblyStatus(state, asm, emitBurst, showMessage);
      if (!justCalibrated) {
        const linked = asm.sockets.filter((s) => s.connected).length;
        showMessage(state, { x: socket.x, y: socket.y }, `✓ ${srcColor.name} matched! (${linked}/${asm.sockets.length})`);
      }

      state.player.squashX = 1.12;
      state.player.squashY = 0.88;
      return { interacted: true, kind: "connect", matched: true, colorKey: sourceNode.colorKey, socketId: socket.id, nodeId: sourceNode.id };
    }

    // INCORRECT COMBINATION — strictly blocked with visual highlight & feedback!
    socket.shake = 1;
    socket.feedback = "incorrect";
    socket.feedbackTimer = PYROMETERS.feedbackDuration;
    sourceNode.shake = 1;
    asm.bounce = 0.35;
    state.screenShake = Math.max(state.screenShake, 3.2);

    const reasonText =
      sourceNode.assemblyId !== socket.assemblyId
        ? `✕ Wrong bridge! Use ${sourceAsm.code} for ${srcColor.name}`
        : `✕ Mismatch! ${srcColor.name} ≠ ${dstColor.name}`;

    emitBurst(state, socket.x, socket.y, 10, "#ff544a", 30, 100);
    setFeedback(state, "incorrect", sourceNode.x, sourceNode.y, socket.x, socket.y, srcColor.hex, reasonText);
    showMessage(state, { x: socket.x, y: socket.y }, reasonText);

    state.player.squashX = 0.9;
    state.player.squashY = 1.1;
    return {
      interacted: true,
      kind: "connect",
      matched: false,
      sourceColor: sourceNode.colorKey,
      targetColor: socket.colorKey,
      reason: sourceNode.assemblyId !== socket.assemblyId ? "wrong_assembly" : "color_mismatch",
    };
  }

  function interactWithComponent(state, target, helpers) {
    if (!target) return { interacted: false };
    const { emitBurst, showMessage } = helpers;
    const asm = target.assembly;

    if (target.kind === "node") {
      const node = target.node;
      const fc = FILAMENT_COLORS[node.colorKey];

      // Disconnect already-linked filament
      if (node.connected) {
        const sock = asm.sockets.find((s) => s.id === node.connectedSocketId);
        if (sock) {
          sock.connected = false;
          sock.connectedNodeId = null;
          sock.feedback = null;
          sock.feedbackTimer = 0;
        }
        node.connected = false;
        node.connectedSocketId = null;
        refreshAssemblyStatus(state, asm, emitBurst, showMessage);
        emitBurst(state, node.x, node.y, 6, "#dceef8", 18, 60);
        showMessage(state, { x: node.x, y: node.y }, `${fc.name} filament disconnected`);
        return { interacted: true, kind: "disconnect", nodeId: node.id, colorKey: node.colorKey };
      }

      // Drop if clicking/pressing E on the same held plug
      if (state.heldFilament && state.heldFilament.nodeId === node.id) {
        state.heldFilament = null;
        showMessage(state, { x: node.x, y: node.y }, `Dropped ${fc.name} filament`);
        return { interacted: true, kind: "drop", nodeId: node.id };
      }

      // Pick up colored filament plug
      state.heldFilament = {
        nodeId: node.id,
        assemblyId: asm.id,
        colorKey: node.colorKey,
      };
      node.pulse = 1;
      emitBurst(state, node.x, node.y, 8, fc.hex, 24, 80);
      showMessage(state, { x: node.x, y: node.y }, `Holding ${fc.name} — match ${asm.code}'s ${fc.name} socket!`);
      return { interacted: true, kind: "pickup", nodeId: node.id, assemblyId: asm.id, colorKey: node.colorKey };
    }

    if (target.kind === "socket") {
      const sock = target.socket;
      if (!state.heldFilament) {
        const dc = FILAMENT_COLORS[sock.colorKey];
        showMessage(state, { x: sock.x, y: sock.y }, `Pick up a ${dc.name} plug first!`);
        return { interacted: true, kind: "socket_hint", colorKey: sock.colorKey };
      }
      return attemptConnection(state, state.heldFilament, asm, sock, helpers);
    }

    // Interacting directly with the pyrometer assembly console
    if (state.heldFilament) {
      // Find matching open socket first; otherwise test against the first open socket so mismatch feedback fires clearly
      const exactMatch = asm.sockets.find(
        (s) => !s.connected && s.colorKey === state.heldFilament.colorKey
      );
      const fallbackOpen = asm.sockets.find((s) => !s.connected);
      const chosen = exactMatch || fallbackOpen;
      if (chosen) {
        return attemptConnection(state, state.heldFilament, asm, chosen, helpers);
      }
    }

    asm.bounce = 1;
    state.player.squashX = 1.08;
    state.player.squashY = 0.92;
    const connectedCount = asm.sockets.filter((s) => s.connected).length;
    if (asm.calibrated) {
      emitBurst(state, asm.x, asm.y - 12, 12, asm.accentColor, 40, 125);
      showMessage(state, { x: asm.x, y: asm.y - 12 }, `✓ ${asm.name}: 100% online (${asm.targetTemp}°C)`);
    } else {
      const missing = asm.sockets
        .filter((s) => !s.connected)
        .map((s) => FILAMENT_COLORS[s.colorKey].name)
        .join(", ");
      emitBurst(state, asm.x, asm.y - 12, 8, asm.accentColor, 24, 80);
      showMessage(state, { x: asm.x, y: asm.y - 12 }, `${asm.name} (${connectedCount}/${asm.sockets.length}) · Need: ${missing}`);
    }
    return { interacted: true, kind: "assembly", assemblyId: asm.id, connectedCount, calibrated: asm.calibrated };
  }

  function updatePyrometers(state, dt) {
    for (const asm of state.pyrometers) {
      asm.bounce = Math.max(0, asm.bounce - dt * 4);
      asm.temp += (asm.targetTemp - asm.temp) * Math.min(1, dt * 4);

      for (const node of asm.nodes) {
        node.pulse = Math.max(0, node.pulse - dt * 3);
        node.shake = Math.max(0, node.shake - dt * 4.5);
      }

      for (const sock of asm.sockets) {
        sock.pulse = Math.max(0, sock.pulse - dt * 3);
        sock.shake = Math.max(0, sock.shake - dt * 4.5);
        if (sock.feedbackTimer > 0) {
          sock.feedbackTimer = Math.max(0, sock.feedbackTimer - dt);
          if (sock.feedbackTimer === 0) sock.feedback = null;
        }
      }
    }

    if (state.connectionFeedback) {
      state.connectionFeedback.timer -= dt;
      if (state.connectionFeedback.timer <= 0) {
        state.connectionFeedback = null;
      }
    }
  }

  function drawFilamentLinks(ctx, state) {
    ctx.save();

    // 1. Permanent matched filaments linking source plugs to matching colored sockets
    for (const asm of state.pyrometers) {
      for (const node of asm.nodes) {
        if (!node.connected) continue;
        const sock = asm.sockets.find((s) => s.id === node.connectedSocketId);
        if (!sock) continue;

        const midX = (node.x + sock.x) / 2;
        const midY = (node.y + sock.y) / 2 - 16;

        ctx.strokeStyle = node.color;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 8.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 2);
        ctx.quadraticCurveTo(midX, midY, sock.x, sock.y - 2);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 2);
        ctx.quadraticCurveTo(midX, midY, sock.x, sock.y - 2);
        ctx.stroke();

        ctx.strokeStyle = node.color;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 2);
        ctx.quadraticCurveTo(midX, midY, sock.x, sock.y - 2);
        ctx.stroke();

        const t = (state.elapsed * 0.95 + node.x * 0.01) % 1;
        const inv = 1 - t;
        const px = inv * inv * node.x + 2 * inv * t * midX + t * t * sock.x;
        const py = inv * inv * (node.y - 2) + 2 * inv * t * midY + t * t * (sock.y - 2);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Live stretching filament cable from picked-up plug to the player explorer
    if (state.heldFilament) {
      const asm = state.pyrometers.find((a) => a.id === state.heldFilament.assemblyId);
      const node = asm ? asm.nodes.find((n) => n.id === state.heldFilament.nodeId) : null;
      if (node) {
        const px = state.player.x;
        const py = state.player.y - 2;
        const midX = (node.x + px) / 2;
        const midY = (node.y + py) / 2 + 12;

        ctx.strokeStyle = node.color;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 2);
        ctx.quadraticCurveTo(midX, midY, px, py);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 2);
        ctx.quadraticCurveTo(midX, midY, px, py);
        ctx.stroke();

        ctx.strokeStyle = node.color;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - 2);
        ctx.quadraticCurveTo(midX, midY, px, py);
        ctx.stroke();
      }
    }

    // 3. Temporary correct/incorrect connection flash arc
    const fb = state.connectionFeedback;
    if (fb) {
      const fade = Math.min(1, fb.timer / 0.35);
      const midX = (fb.fromX + fb.toX) / 2;
      const midY = (fb.fromY + fb.toY) / 2 - 20;
      ctx.save();
      ctx.globalAlpha = fade;
      if (fb.status === "incorrect") {
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -state.elapsed * 28;
      }
      ctx.strokeStyle = fb.color;
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fb.fromX, fb.fromY);
      ctx.quadraticCurveTo(midX, midY, fb.toX, fb.toY);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFilamentNode(ctx, node, asm, state) {
    const isTargeted =
      state.nearbyComponent &&
      state.nearbyComponent.kind === "node" &&
      state.nearbyComponent.node.id === node.id;
    const isHeld = state.heldFilament && state.heldFilament.nodeId === node.id;
    const pulse = 0.5 + Math.sin(state.elapsed * 5.2 + node.x) * 0.5;
    const shakeX = node.shake > 0 ? Math.sin(state.elapsed * 55) * 4 * node.shake : 0;
    const scale = 1 + node.pulse * 0.24 + (isHeld ? 0.14 : 0);

    ctx.save();
    ctx.translate(node.x + shakeX, node.y);
    ctx.scale(scale, scale);

    if (isTargeted || isHeld || node.connected) {
      ctx.strokeStyle = isHeld ? "#ffffff" : isTargeted ? "#ffd86b" : node.color;
      ctx.globalAlpha = isHeld || isTargeted ? 0.95 : 0.45 + pulse * 0.25;
      ctx.lineWidth = isHeld || isTargeted ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, node.radius + 5 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = "rgba(22, 60, 88, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 5, node.radius + 2.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#364f66";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, node.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = node.color;
    ctx.beginPath();
    ctx.arc(0, -1, node.radius - 2, 0, Math.PI * 2);
    ctx.fill();

    // Clear color-letter mark inside the plug (R / B / G / Y)
    ctx.fillStyle = node.colorKey === "yellow" ? COLORS.ink : "#ffffff";
    ctx.font = '900 9px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(node.colorCode, 0, -0.5);

    // Matching assembly badge below node
    ctx.fillStyle = "rgba(18, 42, 64, 0.88)";
    ctx.beginPath();
    ctx.roundRect(-8, 7, 16, 11, 4);
    ctx.fill();
    ctx.fillStyle = node.color;
    ctx.font = '800 8px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(asm.code, 0, 12.8);

    ctx.restore();
  }

  function drawSocket(ctx, sock, state) {
    const isTargeted =
      state.nearbyComponent &&
      state.nearbyComponent.kind === "socket" &&
      state.nearbyComponent.socket.id === sock.id;
    const isMatchingHeld =
      state.heldFilament &&
      !sock.connected &&
      state.heldFilament.colorKey === sock.colorKey &&
      state.heldFilament.assemblyId === sock.assemblyId;
    const shakeX = sock.shake > 0 ? Math.sin(state.elapsed * 58) * 4.5 * sock.shake : 0;
    const pulse = 0.5 + Math.sin(state.elapsed * 6.5) * 0.5;

    ctx.save();
    ctx.translate(sock.x + shakeX, sock.y);

    // Highlight rings: green/match pulse when holding identical color, red ring on error
    if (sock.feedback === "incorrect") {
      ctx.strokeStyle = "#ff544a";
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(0, 0, sock.radius + 5.5 + pulse * 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (sock.feedback === "correct" || isMatchingHeld) {
      ctx.strokeStyle = "#33d982";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, sock.radius + 4.5 + pulse * 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isTargeted) {
      ctx.strokeStyle = "#ffd86b";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, sock.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer recessed socket housing
    ctx.fillStyle = "#1b344a";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-sock.radius - 1, -sock.radius - 1, (sock.radius + 1) * 2, (sock.radius + 1) * 2, 5);
    ctx.fill();
    ctx.stroke();

    // Color-coded rim & inner terminal
    ctx.fillStyle = sock.connected ? sock.color : sock.darkColor;
    ctx.strokeStyle = sock.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, sock.radius - 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Status glyph inside socket (✓ / ✕ / letter code)
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (sock.feedback === "incorrect") {
      ctx.fillStyle = "#ffffff";
      ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("✕", 0, 0.5);
    } else if (sock.connected) {
      ctx.fillStyle = sock.colorKey === "yellow" ? COLORS.ink : "#ffffff";
      ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText("✓", 0, 0.5);
    } else {
      ctx.fillStyle = sock.rimColor;
      ctx.font = '900 8.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(sock.colorCode, 0, 0.5);
    }

    ctx.restore();
  }

  function drawPyrometerAssembly(ctx, asm, state) {
    const isTargeted =
      state.nearbyComponent &&
      state.nearbyComponent.kind === "assembly" &&
      state.nearbyComponent.assembly.id === asm.id;
    const bounceY = -Math.sin(asm.bounce * Math.PI) * 6;
    const connectedCount = asm.sockets.filter((s) => s.connected).length;
    const ratio = connectedCount / asm.sockets.length;

    ctx.save();
    ctx.translate(asm.x, asm.y + bounceY);

    if (asm.calibrated || isTargeted) {
      const pulse = 0.78 + Math.sin(state.elapsed * 5.2) * 0.22;
      const glow = ctx.createRadialGradient(0, -12, 4, 0, -12, 44 * pulse);
      glow.addColorStop(0, asm.calibrated ? asm.accentColor : "rgba(255, 224, 118, 0.55)");
      glow.addColorStop(1, "rgba(255, 224, 118, 0)");
      ctx.globalAlpha = asm.calibrated ? 0.55 : 0.65;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -12, 44 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = "rgba(24, 66, 98, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 12 - bounceY, 22, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";

    if (asm.variant === "dial") {
      ctx.fillStyle = asm.housingColor;
      ctx.beginPath();
      ctx.roundRect(-16, -4, 32, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = asm.accentColor;
      ctx.beginPath();
      ctx.arc(0, -18, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fffaf0";
      ctx.beginPath();
      ctx.arc(0, -18, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const angle = Math.PI * 0.8 + ratio * Math.PI * 1.4;
      ctx.strokeStyle = "#e0473b";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(Math.cos(angle) * 9, -18 + Math.sin(angle) * 9);
      ctx.stroke();
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.arc(0, -18, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (asm.variant === "prism") {
      ctx.fillStyle = asm.housingColor;
      ctx.beginPath();
      ctx.moveTo(-17, 10);
      ctx.lineTo(-14, -22);
      ctx.lineTo(0, -34);
      ctx.lineTo(14, -22);
      ctx.lineTo(17, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#163850";
      ctx.beginPath();
      ctx.roundRect(-5.5, -24, 11, 26, 5);
      ctx.fill();
      ctx.stroke();

      const fillH = Math.max(4, ratio * 22);
      ctx.fillStyle = asm.accentColor;
      ctx.beginPath();
      ctx.roundRect(-3.8, -2 - fillH, 7.6, fillH, 3.5);
      ctx.fill();

      ctx.fillStyle = asm.trimColor;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(6, -33);
      ctx.lineTo(0, -26);
      ctx.lineTo(-6, -33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (asm.variant === "coil") {
      ctx.fillStyle = asm.housingColor;
      ctx.beginPath();
      ctx.roundRect(-18, -2, 36, 14, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#c97455";
      ctx.beginPath();
      ctx.roundRect(-16, -28, 7, 26, 3);
      ctx.roundRect(9, -28, 7, 26, 3);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = asm.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -24, 12, Math.PI, 0);
      ctx.stroke();

      ctx.fillStyle = asm.calibrated ? "#fff0b5" : asm.accentColor;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -16, 6 + ratio * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = asm.housingColor;
      ctx.beginPath();
      ctx.roundRect(-18, -6, 36, 18, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#7a98b0";
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 12, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = asm.calibrated ? "#fff6c2" : "#9be8ff";
      ctx.beginPath();
      ctx.arc(0, -22, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < asm.sockets.length; i += 1) {
        const dotX = -10.5 + (21 * i) / (asm.sockets.length - 1);
        ctx.fillStyle = asm.sockets[i].connected ? asm.sockets[i].color : "#1e374d";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(dotX, -12, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Assembly code & status counter plate
    ctx.fillStyle = asm.calibrated ? asm.accentColor : "rgba(22, 50, 74, 0.92)";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-22, 7, 44, 15, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = asm.calibrated ? COLORS.ink : "#f4fbff";
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${asm.code} ${connectedCount}/${asm.sockets.length}`, 0, 14.8);

    ctx.restore();

    // Draw this assembly's color-coded sockets directly in world space below the plate
    for (const sock of asm.sockets) {
      drawSocket(ctx, sock, state);
    }
  }

  function drawComponentPrompt(ctx, state) {
    const target = state.nearbyComponent;
    if (!target) return;

    const bob = Math.sin(state.elapsed * 5.6) * 3;
    const px = target.x;
    const py = target.y - (target.kind === "assembly" ? 56 : 30) + bob;

    let accent = target.assembly.accentColor;
    let displayText = "";
    if (target.kind === "node") {
      accent = target.node.color;
      displayText = `${target.label} · ${target.node.label}`;
    } else if (target.kind === "socket") {
      accent = target.socket.color;
      displayText = `${target.label} → ${target.socket.label}`;
    } else {
      displayText = `${target.label} · ${target.assembly.name}`;
    }

    ctx.save();
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(displayText).width;
    const pillW = textW + 40;
    const pillH = 26;

    ctx.fillStyle = "rgba(12, 30, 48, 0.36)";
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2, py - pillH / 2 + 2, pillW, pillH, 13);
    ctx.fill();

    ctx.fillStyle = "rgba(22, 50, 74, 0.94)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2, py - pillH / 2, pillW, pillH, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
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
    ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(displayText, px - pillW / 2 + 29, py + 0.5);
    ctx.restore();
  }

  AlpineGame.pyrometers = {
    initPyrometers,
    getPyrometerColliders,
    getCalibrationStats,
    findNearestComponent,
    findComponentAtPoint,
    interactWithComponent,
    updatePyrometers,
    drawFilamentLinks,
    drawFilamentNode,
    drawSocket,
    drawPyrometerAssembly,
    drawComponentPrompt,
  };
})();
