(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, hazards } = AlpineGame;
  const { PYROMETERS, COLORS } = CONFIG;

  function makeNode(assemblyId, id, label, x, y, color, rimColor) {
    return {
      id,
      assemblyId,
      label,
      x,
      y,
      radius: 9.5,
      color,
      rimColor: rimColor || "#ffffff",
      connected: false,
      pulse: 0,
      sparkTimer: 0,
    };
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

    // 4 visually distinguishable pyrometer bridge assemblies with multi-colored filament nodes
    state.pyrometers = [
      {
        id: "nw_pyro",
        bridgeId: nw.id,
        name: "Amber Dial",
        code: "A",
        variant: "dial",
        x: wNorthBounds.right + 46,
        y: nw.cy - 44,
        radius: 17,
        solid: true,
        housingColor: "#b87439",
        accentColor: "#ffbe45",
        trimColor: "#ffe29a",
        calibrated: false,
        temp: 32,
        targetTemp: 32,
        bounce: 0,
        nodes: [
          makeNode("nw_pyro", "nw_n1", "Red Filament", wNorthBounds.right + 30, nw.cy + 36, "#ff5a52", "#ffd6d4"),
          makeNode("nw_pyro", "nw_n2", "Gold Filament", wNorthBounds.left - 34, nw.cy - 36, "#ffd147", "#fff5c2"),
          makeNode("nw_pyro", "nw_n3", "Green Filament", wNorthBounds.left - 34, nw.cy + 36, "#38d98c", "#ccffe6"),
        ],
      },
      {
        id: "sw_pyro",
        bridgeId: sw.id,
        name: "Frost Prism",
        code: "B",
        variant: "prism",
        x: wSouthBounds.right + 46,
        y: sw.cy + 40,
        radius: 17,
        solid: true,
        housingColor: "#3979a8",
        accentColor: "#4ce8ff",
        trimColor: "#ccf8ff",
        calibrated: false,
        temp: 18,
        targetTemp: 18,
        bounce: 0,
        nodes: [
          makeNode("sw_pyro", "sw_n1", "Cyan Filament", wSouthBounds.right + 28, sw.cy - 32, "#4ce8ff", "#d8fbff"),
          makeNode("sw_pyro", "sw_n2", "Cobalt Filament", wSouthBounds.left - 34, sw.cy - 30, "#4f86ff", "#d6e4ff"),
          makeNode("sw_pyro", "sw_n3", "Magenta Filament", wSouthBounds.left - 34, sw.cy + 32, "#e46cff", "#f9d6ff"),
        ],
      },
      {
        id: "ne_pyro",
        bridgeId: ne.id,
        name: "Copper Coil",
        code: "C",
        variant: "coil",
        x: eNorthBounds.left - 46,
        y: ne.cy - 44,
        radius: 17,
        solid: true,
        housingColor: "#9c5642",
        accentColor: "#ff8e3c",
        trimColor: "#ffd6b3",
        calibrated: false,
        temp: 24,
        targetTemp: 24,
        bounce: 0,
        nodes: [
          makeNode("ne_pyro", "ne_n1", "Orange Filament", eNorthBounds.left - 30, ne.cy + 34, "#ff8e3c", "#ffe0c7"),
          makeNode("ne_pyro", "ne_n2", "Lime Filament", eNorthBounds.right + 34, ne.cy - 32, "#92eb45", "#e4ffc9"),
          makeNode("ne_pyro", "ne_n3", "Violet Filament", eNorthBounds.right + 34, ne.cy + 32, "#9a6bff", "#e2d4ff"),
          makeNode("ne_pyro", "ne_n4", "Rose Filament", eNorthBounds.left - 96, ne.cy - 28, "#ff5c9e", "#ffd4e6"),
        ],
      },
      {
        id: "se_pyro",
        bridgeId: se.id,
        name: "Stone Beacon",
        code: "D",
        variant: "beacon",
        x: eSouthBounds.left - 46,
        y: se.cy + 40,
        radius: 17,
        solid: true,
        housingColor: "#58738a",
        accentColor: "#ffd86b",
        trimColor: "#e6f2fa",
        calibrated: false,
        temp: 28,
        targetTemp: 28,
        bounce: 0,
        nodes: [
          makeNode("se_pyro", "se_n1", "Gold Filament", eSouthBounds.left - 30, se.cy - 34, "#ffcf48", "#fff3c4"),
          makeNode("se_pyro", "se_n2", "Teal Filament", eSouthBounds.right + 34, se.cy - 34, "#30e3ca", "#ccfff6"),
          makeNode("se_pyro", "se_n3", "Coral Filament", eSouthBounds.right + 34, se.cy + 36, "#ff6f59", "#ffd8d1"),
          makeNode("se_pyro", "se_n4", "Sky Filament", eSouthBounds.left - 96, se.cy + 34, "#69b8ff", "#d4ecff"),
        ],
      },
    ];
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
      for (const node of asm.nodes) {
        totalNodes += 1;
        if (node.connected) connectedNodes += 1;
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
      // Check filament connection points first (slightly higher priority so individual nodes are crisp to target)
      for (const node of asm.nodes) {
        const d = Math.hypot(x - node.x, y - node.y);
        if (d <= bestDist) {
          bestDist = d;
          best = { kind: "node", assembly: asm, node, x: node.x, y: node.y, label: node.connected ? "Disconnect" : "Connect" };
        }
      }

      // Check pyrometer main assembly console
      const ad = Math.hypot(x - asm.x, y - asm.y);
      if (ad <= bestDist + 8) {
        bestDist = ad;
        best = {
          kind: "assembly",
          assembly: asm,
          node: null,
          x: asm.x,
          y: asm.y,
          label: asm.calibrated ? "Pulse" : "Inspect",
        };
      }
    }

    return best;
  }

  function findComponentAtPoint(state, x, y) {
    for (const asm of state.pyrometers) {
      for (const node of asm.nodes) {
        if (Math.hypot(x - node.x, y - node.y) <= node.radius + 14) {
          return { kind: "node", assembly: asm, node };
        }
      }
      if (Math.hypot(x - asm.x, y - asm.y) <= asm.radius + 14) {
        return { kind: "assembly", assembly: asm, node: null };
      }
    }
    return null;
  }

  function refreshAssemblyStatus(state, asm, emitBurst, showMessage) {
    const count = asm.nodes.filter((n) => n.connected).length;
    const total = asm.nodes.length;
    const ratio = count / total;
    asm.targetTemp = Math.round(18 + ratio * 82);
    const wasCalibrated = asm.calibrated;
    asm.calibrated = count === total;

    if (asm.calibrated && !wasCalibrated) {
      state.score += PYROMETERS.assemblyBonus;
      if (state.score > state.bestScore) state.bestScore = state.score;
      asm.bounce = 1;
      emitBurst(state, asm.x, asm.y - 12, 16, asm.accentColor, 48, 150);
      emitBurst(state, asm.x, asm.y - 12, 8, "#ffffff", 30, 100);
      showMessage(state, { x: asm.x, y: asm.y - 12 }, `${asm.name} CALIBRATED! +${PYROMETERS.assemblyBonus}`);
      return true;
    }
    return false;
  }

  function interactWithComponent(state, target, helpers) {
    if (!target) return { interacted: false };
    const { emitBurst, showMessage } = helpers;
    const asm = target.assembly;

    if (target.kind === "node") {
      const node = target.node;
      node.connected = !node.connected;
      node.pulse = 1;
      asm.bounce = 0.7;

      if (node.connected) {
        state.score += PYROMETERS.filamentBonus;
        if (state.score > state.bestScore) state.bestScore = state.score;
        emitBurst(state, node.x, node.y, 10, node.color, 34, 110);
        emitBurst(state, asm.x, asm.y - 8, 6, node.color, 20, 75);
        const justCalibrated = refreshAssemblyStatus(state, asm, emitBurst, showMessage);
        if (!justCalibrated) {
          const connectedCount = asm.nodes.filter((n) => n.connected).length;
          showMessage(state, { x: node.x, y: node.y }, `${node.label} linked (${connectedCount}/${asm.nodes.length})`);
        }
      } else {
        refreshAssemblyStatus(state, asm, emitBurst, showMessage);
        emitBurst(state, node.x, node.y, 6, "#dceef8", 18, 60);
        showMessage(state, { x: node.x, y: node.y }, `${node.label} unlinked`);
      }

      state.player.squashX = 1.1;
      state.player.squashY = 0.9;
      return { interacted: true, kind: "node", assemblyId: asm.id, nodeId: node.id, connected: node.connected };
    }

    // Interacting with main pyrometer console
    asm.bounce = 1;
    state.player.squashX = 1.08;
    state.player.squashY = 0.92;
    const connectedCount = asm.nodes.filter((n) => n.connected).length;

    if (asm.calibrated) {
      emitBurst(state, asm.x, asm.y - 12, 12, asm.accentColor, 40, 125);
      showMessage(state, { x: asm.x, y: asm.y - 12 }, `${asm.name}: 100% online (${asm.targetTemp}°C)`);
    } else {
      emitBurst(state, asm.x, asm.y - 12, 8, asm.accentColor, 24, 80);
      showMessage(
        state,
        { x: asm.x, y: asm.y - 12 },
        `${asm.name}: ${connectedCount}/${asm.nodes.length} filaments linked`
      );
    }

    return { interacted: true, kind: "assembly", assemblyId: asm.id, connectedCount, calibrated: asm.calibrated };
  }

  function updatePyrometers(state, dt) {
    for (const asm of state.pyrometers) {
      asm.bounce = Math.max(0, asm.bounce - dt * 4);
      asm.temp += (asm.targetTemp - asm.temp) * Math.min(1, dt * 4);

      for (const node of asm.nodes) {
        node.pulse = Math.max(0, node.pulse - dt * 3);
        if (node.connected) {
          node.sparkTimer -= dt;
          if (node.sparkTimer <= 0) {
            node.sparkTimer = 0.65 + Math.random() * 0.45;
          }
        }
      }
    }
  }

  function drawFilamentLinks(ctx, state) {
    ctx.save();
    for (const asm of state.pyrometers) {
      for (const node of asm.nodes) {
        const midX = (node.x + asm.x) / 2;
        const midY = (node.y + asm.y) / 2 - 14;

        if (node.connected) {
          // Outer glowing color-coded filament aura
          ctx.strokeStyle = node.color;
          ctx.globalAlpha = 0.36;
          ctx.lineWidth = 8.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(node.x, node.y - 4);
          ctx.quadraticCurveTo(midX, midY, asm.x, asm.y - 12);
          ctx.stroke();

          // Dark cartoon ink casing
          ctx.globalAlpha = 1;
          ctx.strokeStyle = COLORS.ink;
          ctx.lineWidth = 5.4;
          ctx.beginPath();
          ctx.moveTo(node.x, node.y - 4);
          ctx.quadraticCurveTo(midX, midY, asm.x, asm.y - 12);
          ctx.stroke();

          // Vivid inner filament line
          ctx.strokeStyle = node.color;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(node.x, node.y - 4);
          ctx.quadraticCurveTo(midX, midY, asm.x, asm.y - 12);
          ctx.stroke();

          // Traveling glowing energy pulse traveling along connected wire toward pyrometer core
          const t = (state.elapsed * 0.9 + node.x * 0.01) % 1;
          const inv = 1 - t;
          const px = inv * inv * node.x + 2 * inv * t * midX + t * t * asm.x;
          const py = inv * inv * (node.y - 4) + 2 * inv * t * midY + t * t * (asm.y - 12);
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(px, py, 3.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Subtle dashed guide path showing which pyrometer assembly this connection point feeds
          ctx.save();
          ctx.setLineDash([6, 7]);
          ctx.lineDashOffset = -state.elapsed * 8;
          ctx.strokeStyle = node.color;
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(node.x, node.y - 3);
          ctx.quadraticCurveTo(midX, midY, asm.x, asm.y - 12);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  function drawFilamentNode(ctx, node, asm, state) {
    const isTargeted =
      state.nearbyComponent &&
      state.nearbyComponent.kind === "node" &&
      state.nearbyComponent.node.id === node.id;
    const pulse = 0.5 + Math.sin(state.elapsed * 5 + node.x) * 0.5;
    const scale = 1 + node.pulse * 0.25;

    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.scale(scale, scale);

    // Highlight halo when player is near or node is connected
    if (isTargeted || node.connected) {
      ctx.strokeStyle = isTargeted ? "#ffd86b" : node.color;
      ctx.globalAlpha = isTargeted ? 0.95 : 0.45 + pulse * 0.25;
      ctx.lineWidth = isTargeted ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, node.radius + 5 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Grounded contact shadow
    ctx.fillStyle = "rgba(22, 60, 88, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 5, node.radius + 2.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Metal mounting socket ring
    ctx.fillStyle = "#364f66";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, node.radius + 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Distinct color-coded filament terminal core
    ctx.fillStyle = node.color;
    ctx.beginPath();
    ctx.arc(0, -1, node.radius - 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Bright center sparkle when connected vs dark pin dot when unlinked
    ctx.fillStyle = node.connected ? "#ffffff" : "rgba(18, 38, 56, 0.55)";
    ctx.beginPath();
    ctx.arc(0, -1, node.connected ? 3.4 : 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Tiny specular highlight dot
    ctx.fillStyle = node.rimColor;
    ctx.beginPath();
    ctx.arc(-2.5, -3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Small assembly matching code tag below node for clarity
    ctx.fillStyle = "rgba(18, 42, 64, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-7, 6, 14, 11, 4);
    ctx.fill();
    ctx.fillStyle = node.color;
    ctx.font = '800 8px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(asm.code, 0, 11.8);

    ctx.restore();
  }

  function drawPyrometerAssembly(ctx, asm, state) {
    const isTargeted =
      state.nearbyComponent &&
      state.nearbyComponent.kind === "assembly" &&
      state.nearbyComponent.assembly.id === asm.id;
    const bounceY = -Math.sin(asm.bounce * Math.PI) * 6;
    const connectedCount = asm.nodes.filter((n) => n.connected).length;
    const ratio = connectedCount / asm.nodes.length;

    ctx.save();
    ctx.translate(asm.x, asm.y + bounceY);

    // Warm calibrated aura glow around completed assemblies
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

    // Grounded shadow
    ctx.fillStyle = "rgba(24, 66, 98, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 12 - bounceY, 22, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Variant-specific distinct silhouettes
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";

    if (asm.variant === "dial") {
      // A: Amber Brass Dial Pyrometer — chunky square plinth + circular analog dial face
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

      // Analog needle sweeping with filament connections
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
      // B: Frost Prism Pyrometer — hexagonal cryo-tower with vertical glowing thermometer bar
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

      // Vertical crystal gauge tube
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

      // Top ice crown gem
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
      // C: Copper Coil Pyrometer — twin conductive arches framing a floating energy core
      ctx.fillStyle = asm.housingColor;
      ctx.beginPath();
      ctx.roundRect(-18, -2, 36, 14, 5);
      ctx.fill();
      ctx.stroke();

      // Left & right copper coil pillars
      ctx.fillStyle = "#c97455";
      ctx.beginPath();
      ctx.roundRect(-16, -28, 7, 26, 3);
      ctx.roundRect(9, -28, 7, 26, 3);
      ctx.fill();
      ctx.stroke();

      // Top copper arc
      ctx.strokeStyle = asm.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -24, 12, Math.PI, 0);
      ctx.stroke();

      // Floating glowing plasma orb scaled by connected filaments
      ctx.fillStyle = asm.calibrated ? "#fff0b5" : asm.accentColor;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -16, 6 + ratio * 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // D: Stone Beacon Pyrometer — domed masonry pedestal + radiant beacon globe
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

      // Glass beacon dome
      ctx.fillStyle = asm.calibrated ? "#fff6c2" : "#9be8ff";
      ctx.beginPath();
      ctx.arc(0, -22, 12, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Horizontal ring of mini filament indicator lamps
      for (let i = 0; i < asm.nodes.length; i += 1) {
        const dotX = -10.5 + (21 * i) / (asm.nodes.length - 1);
        ctx.fillStyle = asm.nodes[i].connected ? asm.nodes[i].color : "#1e374d";
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(dotX, -12, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Distinct badge letter + status counter pill below base
    ctx.fillStyle = asm.calibrated ? asm.accentColor : "rgba(22, 50, 74, 0.9)";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-22, 8, 44, 15, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = asm.calibrated ? COLORS.ink : "#f4fbff";
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${asm.code} ${connectedCount}/${asm.nodes.length}`, 0, 15.8);

    ctx.restore();
  }

  function drawComponentPrompt(ctx, state) {
    const target = state.nearbyComponent;
    if (!target) return;

    const bob = Math.sin(state.elapsed * 5.6) * 3;
    const px = target.x;
    const py = target.y - (target.kind === "node" ? 30 : 54) + bob;
    const text = target.kind === "node" ? `${target.node.label}` : `${target.assembly.name}`;
    const action = target.label;
    const displayText = `${action} · ${text}`;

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
    ctx.strokeStyle = target.kind === "node" ? target.node.color : target.assembly.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(px - pillW / 2, py - pillH / 2, pillW, pillH, 13);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = target.kind === "node" ? target.node.color : target.assembly.accentColor;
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
    drawPyrometerAssembly,
    drawComponentPrompt,
  };
})();
