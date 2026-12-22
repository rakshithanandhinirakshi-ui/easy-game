(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG } = AlpineGame;
  const { WIDTH, HEIGHT, KILNS, COLORS } = CONFIG;

  function makeHudLayout(kilnCount = 3) {
    const count = Math.max(1, kilnCount);
    const summaryW = 104;
    const cardW = 206;
    const cardH = 46;
    const gap = 10;
    const totalW = summaryW + gap + cardW * count + gap * (count - 1);
    const startX = (WIDTH - totalW) / 2;
    const cardsStartX = startX + summaryW + gap;
    const y = HEIGHT - 56;
    return { summaryW, summaryX: startX, cardW, cardH, gap, startX: cardsStartX, y };
  }

  function initKilns(state) {
    state.kilns = [
      {
        id: "kiln_west",
        code: "K1",
        name: "West Kiln",
        x: 222,
        y: 590,
        radius: 22,
        solid: true,
        brickColor: "#a86446",
        trimColor: "#e6b88e",
        temp: 205,
        safeMin: 180,
        safeMax: 240,
        driftRate: -2.6, // Slowly loses heat to west alpine wind
        driftMode: "cool",
        status: "safe",
        trend: 0,
        bounce: 0,
        smokeTimer: 0.4,
      },
      {
        id: "kiln_center",
        code: "K2",
        name: "Glacier Core",
        x: 640,
        y: 318,
        radius: 22,
        solid: true,
        brickColor: "#637f99",
        trimColor: "#b8d6eb",
        temp: 228,
        safeMin: 200,
        safeMax: 260,
        driftRate: 2.5, // Slowly builds pressure/heat over time
        driftMode: "heat",
        status: "safe",
        trend: 0,
        bounce: 0,
        smokeTimer: 0.6,
      },
      {
        id: "kiln_east",
        code: "K3",
        name: "Summit Forge",
        x: 1058,
        y: 590,
        radius: 22,
        solid: true,
        brickColor: "#8c5b6e",
        trimColor: "#dfb8c7",
        temp: 198,
        safeMin: 170,
        safeMax: 230,
        driftRate: 2.1, // Alternates gently with alpine gusts
        driftMode: "wave",
        status: "safe",
        trend: 0,
        bounce: 0,
        smokeTimer: 0.8,
      },
    ];

    const lvl = state.levelConfig;
    if (lvl) {
      const allowedKilns = new Set(lvl.kilnIds);
      state.kilns = state.kilns.filter((k) => allowedKilns.has(k.id));
    }

    const layout = makeHudLayout(state.kilns.length);
    state.kilns.forEach((kiln, i) => {
      kiln.controls = {
        cool: { x: kiln.x - 32, y: kiln.y - 6, radius: 8 },
        heat: { x: kiln.x + 32, y: kiln.y - 6, radius: 8 },
      };
      const hx = layout.startX + i * (layout.cardW + layout.gap);
      kiln.hudRect = { x: hx, y: layout.y, w: layout.cardW, h: layout.cardH };
      kiln.hudControls = {
        cool: { x: hx + layout.cardW - 44, y: layout.y + layout.cardH / 2, r: 10.5 },
        heat: { x: hx + layout.cardW - 19, y: layout.y + layout.cardH / 2, r: 10.5 },
      };
    });

    state.nearbyKilnId = null;
  }

  function getKilnStatus(kiln) {
    if (kiln.temp < kiln.safeMin) return "low";
    if (kiln.temp > kiln.safeMax) return "high";
    return "safe";
  }

  function getKilnColliders(state) {
    return state.kilns.map((k) => ({
      source: k.id,
      x: k.x,
      y: k.y + 5,
      radius: k.radius,
      bounce: 0.34,
    }));
  }

  function getKilnStats(state) {
    let safe = 0;
    let low = 0;
    let high = 0;
    for (const k of state.kilns) {
      const st = getKilnStatus(k);
      if (st === "safe") safe += 1;
      else if (st === "low") low += 1;
      else high += 1;
    }
    return {
      safe,
      low,
      high,
      total: state.kilns.length,
      allSafe: safe === state.kilns.length && state.kilns.length > 0,
    };
  }

  function adjustKilnTemp(state, kiln, delta, helpers) {
    if (!kiln) return { interacted: false };
    const prev = Math.round(kiln.temp);
    kiln.temp = Math.max(KILNS.minTemp, Math.min(KILNS.maxTemp, kiln.temp + delta));
    kiln.status = getKilnStatus(kiln);
    kiln.trend = delta > 0 ? 1 : delta < 0 ? -1 : 0;
    kiln.bounce = 0.85;

    const now = Math.round(kiln.temp);
    const label = kiln.status === "safe" ? "SAFE" : kiln.status === "low" ? "LOW" : "HIGH";
    if (state.audio) state.audio.playTempAdjust(delta);
    if (helpers && helpers.emitBurst) {
      helpers.emitBurst(state, kiln.x, kiln.y - 26, 7, delta < 0 ? "#85e8ff" : "#ffae52", 22, 72);
    }
    if (helpers && helpers.showMessage) {
      helpers.showMessage(
        state,
        { x: kiln.x, y: kiln.y - 32 },
        `${kiln.code} ${kiln.name}: ${prev}°C → ${now}°C (${label})`
      );
    }
    return { interacted: true, kilnId: kiln.id, temp: kiln.temp, status: kiln.status };
  }

  function balanceKiln(state, kiln, helpers) {
    const mid = (kiln.safeMin + kiln.safeMax) / 2;
    const delta = kiln.temp < mid ? KILNS.adjustStep : -KILNS.adjustStep;
    return adjustKilnTemp(state, kiln, delta, helpers);
  }

  function findNearestKiln(state, x, y, maxRange = KILNS.interactRange) {
    let best = null;
    let bestDist = maxRange;
    for (const kiln of state.kilns) {
      const d = Math.hypot(x - kiln.x, y - kiln.y);
      if (d <= bestDist) {
        bestDist = d;
        best = kiln;
      }
    }
    return best;
  }

  function findKilnControlAtPoint(state, x, y) {
    // Check bottom HUD strip buttons first so players can regulate any zone anytime
    for (const kiln of state.kilns) {
      if (kiln.hudControls) {
        if (Math.hypot(x - kiln.hudControls.cool.x, y - kiln.hudControls.cool.y) <= kiln.hudControls.cool.r + 4) {
          return { kind: "cool", kiln, source: "hud" };
        }
        if (Math.hypot(x - kiln.hudControls.heat.x, y - kiln.hudControls.heat.y) <= kiln.hudControls.heat.r + 4) {
          return { kind: "heat", kiln, source: "hud" };
        }
      }
    }

    // Check world kiln flanking knobs and furnace body
    for (const kiln of state.kilns) {
      if (kiln.controls) {
        if (Math.hypot(x - kiln.controls.cool.x, y - kiln.controls.cool.y) <= kiln.controls.cool.radius + 6) {
          return { kind: "cool", kiln, source: "world" };
        }
        if (Math.hypot(x - kiln.controls.heat.x, y - kiln.controls.heat.y) <= kiln.controls.heat.radius + 6) {
          return { kind: "heat", kiln, source: "world" };
        }
      }
      if (Math.hypot(x - kiln.x, y - kiln.y) <= kiln.radius + 10) {
        return { kind: "balance", kiln, source: "world" };
      }
    }

    return null;
  }

  function updateKilns(state, dt) {
    for (const kiln of state.kilns) {
      kiln.bounce = Math.max(0, kiln.bounce - dt * 4);

      // Autonomous thermal drift escalates with level difficulty and thickening alpine fog
      const lvlMult = state.levelConfig ? state.levelConfig.kilnDriftMult : 1;
      const fogFactor = state.fog ? 1 + state.fog.density * 0.9 : 1;
      let drift = kiln.driftRate * fogFactor * lvlMult;
      if (kiln.driftMode === "wave") {
        drift = Math.sin(state.elapsed * 0.35 + 1.2) * kiln.driftRate * 1.45 * fogFactor * lvlMult;
      }
      kiln.temp = Math.max(KILNS.minTemp, Math.min(KILNS.maxTemp, kiln.temp + drift * dt));
      kiln.trend = Math.abs(drift) < 0.25 ? 0 : drift > 0 ? 1 : -1;
      kiln.status = getKilnStatus(kiln);

      // Chimney smoke wisps tinted by kiln status
      kiln.smokeTimer -= dt;
      if (kiln.smokeTimer <= 0) {
        kiln.smokeTimer = kiln.status === "high" ? 0.2 : 0.65;
        state.particles.push({
          x: kiln.x + 8,
          y: kiln.y - 36,
          vx: -8 + (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 14,
          size: kiln.status === "high" ? 4.8 : 3.4,
          life: 0.72,
          maxLife: 0.72,
          color:
            kiln.status === "high"
              ? "rgba(255, 118, 86, 0.85)"
              : kiln.status === "low"
                ? "rgba(182, 226, 250, 0.75)"
                : "rgba(244, 248, 252, 0.65)",
        });
      }
    }
  }

  function statusColor(status) {
    if (status === "safe") return "#33d982";
    if (status === "high") return "#ff5c4d";
    return "#69d4ff";
  }

  function statusLabel(status) {
    if (status === "safe") return "SAFE";
    if (status === "high") return "HIGH";
    return "LOW";
  }

  function drawKiln(ctx, kiln, state) {
    const isNearby = state.nearbyKilnId === kiln.id;
    const bounceY = -Math.sin(kiln.bounce * Math.PI) * 5;
    const stColor = statusColor(kiln.status);
    const pulse = kiln.status !== "safe" ? 0.65 + Math.sin(state.elapsed * 9) * 0.35 : 1;

    ctx.save();
    ctx.translate(kiln.x, kiln.y + bounceY);

    // Warm/danger ground glow matching firebox status
    const glow = ctx.createRadialGradient(0, 4, 4, 0, 4, 46);
    glow.addColorStop(
      0,
      kiln.status === "high"
        ? "rgba(255, 102, 72, 0.45)"
        : kiln.status === "safe"
          ? "rgba(255, 206, 102, 0.34)"
          : "rgba(105, 212, 255, 0.28)"
    );
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 4, 46, 0, Math.PI * 2);
    ctx.fill();

    // Subtle targeting ring when player stands beside kiln
    if (isNearby) {
      ctx.strokeStyle = "#ffd86b";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(0, 11 - bounceY, kiln.radius + 9, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Contact shadow
    ctx.fillStyle = "rgba(24, 62, 92, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 12 - bounceY, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Side chimney stack with cute snow cap
    ctx.fillStyle = kiln.brickColor;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(4, -36, 10, 22, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.snowHighlight;
    ctx.beginPath();
    ctx.ellipse(9, -36, 6.5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chunky cartoon domed brick kiln body
    ctx.fillStyle = kiln.brickColor;
    ctx.beginPath();
    ctx.moveTo(-22, 11);
    ctx.lineTo(-22, -6);
    ctx.arc(0, -6, 22, Math.PI, 0);
    ctx.lineTo(22, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cozy snow dusting on dome crown
    ctx.fillStyle = COLORS.snowHighlight;
    ctx.beginPath();
    ctx.arc(-4, -14, 15, Math.PI * 1.12, Math.PI * 1.88);
    ctx.quadraticCurveTo(0, -17, -17, -18);
    ctx.fill();

    // Arched stone firebox doorway
    ctx.fillStyle = kiln.trimColor;
    ctx.beginPath();
    ctx.arc(0, 2, 11, Math.PI, 0);
    ctx.lineTo(11, 11);
    ctx.lineTo(-11, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner glowing chamber reacting to LOW / SAFE / HIGH status
    ctx.fillStyle =
      kiln.status === "high" ? "#ff683b" : kiln.status === "safe" ? "#ffca4f" : "#568aa8";
    ctx.beginPath();
    ctx.arc(0, 3, 7.2, Math.PI, 0);
    ctx.lineTo(7.2, 11);
    ctx.lineTo(-7.2, 11);
    ctx.closePath();
    ctx.fill();

    if (kiln.status !== "low") {
      ctx.fillStyle = "#fff6cc";
      ctx.beginPath();
      ctx.moveTo(-3.5, 11);
      ctx.quadraticCurveTo(0, kiln.status === "high" ? -3 : 2, 3.5, 11);
      ctx.closePath();
      ctx.fill();
    }

    // Live readout badge above kiln dome
    ctx.save();
    ctx.translate(0, -48);
    ctx.fillStyle = "rgba(16, 38, 58, 0.92)";
    ctx.strokeStyle = stColor;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-38, -12, 76, 22, 7);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = stColor;
    ctx.beginPath();
    ctx.arc(-29, -1, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f6fcff";
    ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${kiln.code} ${Math.round(kiln.temp)}°`, -22, -0.5);

    ctx.fillStyle = stColor;
    ctx.font = '800 7.8px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "right";
    ctx.fillText(statusLabel(kiln.status), 33, -0.5);
    ctx.restore();

    ctx.restore();

    // Flanking clickable [-] Cool and [+] Heat knobs during active play
    if (kiln.controls && state.phase === "playing") {
      const drawKnob = (pt, glyph, fg, border) => {
        ctx.save();
        ctx.translate(pt.x, pt.y + bounceY * 0.4);
        ctx.fillStyle = "rgba(18, 42, 64, 0.9)";
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, pt.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fg;
        ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(glyph, 0, 0.5);
        ctx.restore();
      };
      drawKnob(kiln.controls.cool, "−", "#85e8ff", "#49c9f0");
      drawKnob(kiln.controls.heat, "+", "#ffd170", "#ff8b4d");
    }
  }

  function drawKilnPrompt(ctx, state) {
    if (!state.nearbyKilnId) return;
    const kiln = state.kilns.find((k) => k.id === state.nearbyKilnId);
    if (!kiln) return;

    const text = `[Q] Cool · [E] Balance · [F] Heat`;
    const px = kiln.x;
    const py = kiln.y + 34;

    ctx.save();
    ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 20;
    const h = 22;
    ctx.fillStyle = "rgba(18, 42, 64, 0.92)";
    ctx.strokeStyle = statusColor(kiln.status);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(px - w / 2, py - h / 2, w, h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f6fcff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, px, py + 0.5);
    ctx.restore();
  }

  function drawKilnHudStrip(ctx, state) {
    if (state.phase !== "playing" && state.phase !== "paused") return;
    const layout = makeHudLayout(state.kilns.length);
    const stats = getKilnStats(state);
    const sumColor = stats.allSafe ? "#33d982" : stats.high > 0 ? "#ff5c4d" : "#69d4ff";

    ctx.save();

    // Left kiln-zone status summary chip
    ctx.fillStyle = COLORS.uiShadow;
    ctx.beginPath();
    ctx.roundRect(layout.summaryX, layout.y + 3, layout.summaryW, layout.cardH, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(18, 44, 66, 0.9)";
    ctx.strokeStyle = sumColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(layout.summaryX, layout.y, layout.summaryW, layout.cardH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.uiMuted;
    ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("KILN ZONES", layout.summaryX + layout.summaryW / 2, layout.y + 15);

    ctx.fillStyle = sumColor;
    ctx.font = '800 13.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      stats.allSafe ? `${stats.safe}/${stats.total} OK` : `${stats.safe}/${stats.total} SAFE`,
      layout.summaryX + layout.summaryW / 2,
      layout.y + 31
    );

    for (const kiln of state.kilns) {
      const r = kiln.hudRect;
      const stColor = statusColor(kiln.status);

      // Card shadow & frosted body
      ctx.fillStyle = COLORS.uiShadow;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y + 3, r.w, r.h, 12);
      ctx.fill();

      ctx.fillStyle = "rgba(18, 44, 66, 0.9)";
      ctx.strokeStyle = kiln.status === "safe" ? "rgba(51, 217, 130, 0.72)" : stColor;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 12);
      ctx.fill();
      ctx.stroke();

      // Code dot, live temperature & safe range tag
      ctx.fillStyle = stColor;
      ctx.beginPath();
      ctx.arc(r.x + 13, r.y + 15, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = COLORS.uiText;
      ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${kiln.code} ${Math.round(kiln.temp)}°C`, r.x + 22, r.y + 15);

      ctx.fillStyle = stColor;
      ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(statusLabel(kiln.status), r.x + 92, r.y + 15);

      ctx.fillStyle = "rgba(188, 224, 245, 0.65)";
      ctx.font = '600 8.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "right";
      ctx.fillText(`${kiln.safeMin}–${kiln.safeMax}`, r.x + 136, r.y + 15);

      // Mini thermal bar with highlighted green SAFE range
      const bx = r.x + 12;
      const by = r.y + 29;
      const bw = 124;
      const bh = 6;
      const span = KILNS.maxTemp - KILNS.minTemp;
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 3);
      ctx.fill();

      const sx = bx + ((kiln.safeMin - KILNS.minTemp) / span) * bw;
      const sw = ((kiln.safeMax - kiln.safeMin) / span) * bw;
      ctx.fillStyle = "rgba(51, 217, 130, 0.48)";
      ctx.fillRect(sx, by, sw, bh);

      const nx = bx + Math.max(0, Math.min(1, (kiln.temp - KILNS.minTemp) / span)) * bw;
      ctx.fillStyle = stColor;
      ctx.fillRect(nx - 1.5, by - 2, 3, bh + 4);

      // Clickable HUD [-] Cool and [+] Heat controls
      const drawHudBtn = (btn, glyph, bg, border) => {
        ctx.fillStyle = "rgba(12, 30, 48, 0.92)";
        ctx.strokeStyle = border;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(btn.x, btn.y, btn.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = bg;
        ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(glyph, btn.x, btn.y + 0.5);
      };
      drawHudBtn(kiln.hudControls.cool, "−", "#85e8ff", "#49c9f0");
      drawHudBtn(kiln.hudControls.heat, "+", "#ffd170", "#ff8b4d");
    }

    ctx.restore();
  }

  AlpineGame.kilns = {
    initKilns,
    getKilnStatus,
    getKilnColliders,
    getKilnStats,
    adjustKilnTemp,
    balanceKiln,
    findNearestKiln,
    findKilnControlAtPoint,
    updateKilns,
    drawKiln,
    drawKilnPrompt,
    drawKilnHudStrip,
  };
})();
