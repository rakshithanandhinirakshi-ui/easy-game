(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG } = AlpineGame;
  const { COLORS } = CONFIG;

  function getMenuLayout(width, height) {
    const cardW = 468;
    const cardH = 266;
    const cardX = (width - cardW) / 2;
    const cardY = 236;

    const btnW = 248;
    const btnH = 44;
    const btnX = (width - btnW) / 2;

    const playBtn = { id: "play", x: btnX, y: cardY + 24, w: btnW, h: btnH };
    const subW = 118;
    const subGap = 12;
    const subY = cardY + 80;
    const instructionsBtn = { id: "instructions", x: btnX, y: subY, w: subW, h: 38 };
    const restartBtn = { id: "restart", x: btnX + subW + subGap, y: subY, w: subW, h: 38 };

    const lvlCount = AlpineGame.levels ? AlpineGame.levels.COUNT : 4;
    const lvlW = 74;
    const lvlH = 34;
    const lvlGap = 10;
    const totalLvlW = lvlCount * lvlW + (lvlCount - 1) * lvlGap;
    const lvlStartX = (width - totalLvlW) / 2;
    const lvlY = cardY + 158;
    const levelButtons = (AlpineGame.levels ? AlpineGame.levels.LEVELS : []).map((lvl, i) => ({
      id: `level_${lvl.id}`,
      level: lvl.id,
      code: lvl.code,
      name: lvl.name,
      subtitle: lvl.subtitle,
      x: lvlStartX + i * (lvlW + lvlGap),
      y: lvlY,
      w: lvlW,
      h: lvlH,
    }));

    const modalW = 760;
    const modalH = 416;
    const modalX = (width - modalW) / 2;
    const modalY = (height - modalH) / 2 + 12;
    const closeBtn = {
      id: "close_instructions",
      x: (width - 210) / 2,
      y: modalY + modalH - 54,
      w: 210,
      h: 38,
    };

    return {
      card: { x: cardX, y: cardY, w: cardW, h: cardH },
      playBtn,
      instructionsBtn,
      restartBtn,
      levelButtons,
      modal: { x: modalX, y: modalY, w: modalW, h: modalH },
      closeBtn,
    };
  }

  function contains(rect, x, y) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  function hitTestMenu(state, x, y, width, height) {
    const layout = getMenuLayout(width, height);

    if (state.showInstructions) {
      if (contains(layout.closeBtn, x, y) || !contains(layout.modal, x, y)) {
        return { type: "close_instructions", id: "close_instructions" };
      }
      return { type: "modal_body", id: null };
    }

    if (contains(layout.playBtn, x, y)) {
      return { type: "play", id: "play" };
    }
    if (contains(layout.instructionsBtn, x, y)) {
      return { type: "instructions", id: "instructions" };
    }
    if (contains(layout.restartBtn, x, y)) {
      return { type: "restart", id: "restart" };
    }

    for (const btn of layout.levelButtons) {
      if (contains(btn, x, y)) {
        if (btn.level <= state.unlockedLevel) {
          return { type: "level", id: btn.id, level: btn.level };
        }
        return { type: "locked_level", id: btn.id, level: btn.level };
      }
    }

    return null;
  }

  function drawKeycap(ctx, x, y, label, w) {
    const keyW = w || Math.max(30, label.length * 8 + 14);
    const keyH = 24;
    ctx.fillStyle = "rgba(10, 24, 38, 0.5)";
    ctx.beginPath();
    ctx.roundRect(x, y + 2, keyW, keyH, 6);
    ctx.fill();

    ctx.fillStyle = "#eaf6ff";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y, keyW, keyH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.ink;
    ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + keyW / 2, y + keyH / 2 + 0.5);
    return keyW;
  }

  function drawStyledButton(ctx, rect, label, opts) {
    const { fill, fillHover, stroke, textColor, isHovered, icon } = opts;
    const lift = isHovered ? -2 : 0;

    ctx.save();
    // Crisp cartoon drop shadow
    ctx.fillStyle = "rgba(10, 26, 42, 0.5)";
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y + 4, rect.w, rect.h, rect.h / 2);
    ctx.fill();

    // Button body
    ctx.fillStyle = isHovered ? fillHover : fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = isHovered ? 2.6 : 2.1;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y + lift, rect.w, rect.h, rect.h / 2);
    ctx.fill();
    ctx.stroke();

    // Glossy top shine strip
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(rect.x + 12, rect.y + lift + 2, rect.w - 24, rect.h * 0.36);
    ctx.restore();

    ctx.fillStyle = textColor;
    ctx.font = opts.font || '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fullText = icon ? `${icon}  ${label}` : label;
    ctx.fillText(fullText, rect.x + rect.w / 2, rect.y + lift + rect.h / 2 + 0.5);
    ctx.restore();
  }

  function drawTitleEmblem(ctx, width, elapsed) {
    const bob = Math.sin(elapsed * 2.4) * 2.5;
    const cx = width / 2;
    const cy = 62 + bob;

    ctx.save();
    // Decorative winter crest behind title crystal
    ctx.strokeStyle = "rgba(216, 244, 255, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 110, cy + 4);
    ctx.lineTo(cx - 34, cy + 4);
    ctx.moveTo(cx + 34, cy + 4);
    ctx.lineTo(cx + 110, cy + 4);
    ctx.stroke();

    // Glowing glacier crystal emblem
    const glow = ctx.createRadialGradient(cx, cy + 2, 2, cx, cy + 2, 34);
    glow.addColorStop(0, "rgba(120, 238, 255, 0.72)");
    glow.addColorStop(1, "rgba(120, 238, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#5ee7ff";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx + 14, cy + 2);
    ctx.lineTo(cx, cy + 18);
    ctx.lineTo(cx - 14, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e8fdff";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx + 7, cy + 1);
    ctx.lineTo(cx, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Prominent stylized game title
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 66px "Segoe UI", system-ui, sans-serif';

    ctx.fillStyle = "rgba(12, 32, 52, 0.56)";
    ctx.fillText("ALPINE ICEFIELD", cx, 134);

    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.strokeStyle = COLORS.ink;
    ctx.strokeText("ALPINE ICEFIELD", cx, 128);

    const titleGrad = ctx.createLinearGradient(0, 92, 0, 162);
    titleGrad.addColorStop(0, "#ffffff");
    titleGrad.addColorStop(0.55, "#d8f4ff");
    titleGrad.addColorStop(1, "#7ed7f5");
    ctx.fillStyle = titleGrad;
    ctx.fillText("ALPINE ICEFIELD", cx, 128);

    // Subtitle ribbon
    const subW = 316;
    const subH = 28;
    ctx.fillStyle = "rgba(18, 44, 68, 0.84)";
    ctx.strokeStyle = "rgba(120, 235, 255, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - subW / 2, 174, subW, subH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#dff6ff";
    ctx.font = '800 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("GLACIER PYROMETER EXPEDITION", cx, 188.5);
    ctx.restore();
  }

  function drawQuickControlsBar(ctx, width, height) {
    const barW = 790;
    const barH = 40;
    const barX = (width - barW) / 2;
    const barY = height - 62;

    ctx.save();
    ctx.fillStyle = "rgba(12, 30, 48, 0.8)";
    ctx.strokeStyle = "rgba(216, 242, 255, 0.34)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 14);
    ctx.fill();
    ctx.stroke();

    const items = [
      { key: "WASD / ↑↓←→", label: "Move", w: 94 },
      { key: "E", label: "Interact", w: 26 },
      { key: "Q / F", label: "Kilns", w: 46 },
      { key: "I", label: "Help", w: 24 },
      { key: "M", label: "Audio", w: 26 },
      { key: "P", label: "Pause", w: 26 },
      { key: "R", label: "Restart", w: 26 },
    ];

    let x = barX + 18;
    const cy = barY + barH / 2;
    for (const item of items) {
      const kw = drawKeycap(ctx, x, cy - 12, item.key, item.w);
      x += kw + 7;
      ctx.fillStyle = "#dff4ff";
      ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(item.label, x, cy + 0.5);
      x += ctx.measureText(item.label).width + 20;
    }
    ctx.restore();
  }

  function drawInstructionsModal(ctx, state, layout, drawCartoonPanel) {
    const m = layout.modal;

    ctx.save();
    ctx.fillStyle = "rgba(8, 22, 36, 0.62)";
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    drawCartoonPanel(m.x, m.y, m.w, m.h, 22);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 4;
    ctx.font = '900 28px "Segoe UI", system-ui, sans-serif';
    ctx.strokeText("HOW TO PLAY & CONTROLS", m.x + m.w / 2, m.y + 40);
    ctx.fillText("HOW TO PLAY & CONTROLS", m.x + m.w / 2, m.y + 40);

    // Subtle divider between Controls and Objectives columns
    ctx.strokeStyle = "rgba(216, 242, 255, 0.2)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(m.x + m.w / 2 + 12, m.y + 74);
    ctx.lineTo(m.x + m.w / 2 + 12, m.y + m.h - 74);
    ctx.stroke();

    // Left column: Keyboard controls with visual keycaps
    ctx.textAlign = "left";
    ctx.fillStyle = "#78ebff";
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("KEYBOARD CONTROLS", m.x + 34, m.y + 82);

    const controls = [
      { key: "WASD / ↑↓←→", desc: "Walk & cross bridges smoothly", w: 96 },
      { key: "E / Click", desc: "Pick up, match & interact", w: 74 },
      { key: "Q  /  F", desc: "Cool or heat nearby kiln zone", w: 62 },
      { key: "1 – 4", desc: "Quick-select unlocked level", w: 50 },
      { key: "P / Esc", desc: "Pause / resume game", w: 58 },
      { key: "M", desc: "Mute / unmute winter music & SFX", w: 32 },
      { key: "R", desc: "Restart current level", w: 32 },
      { key: "C", desc: "Toggle collision hitboxes", w: 32 },
    ];

    controls.forEach((row, idx) => {
      const ry = m.y + 106 + idx * 30;
      drawKeycap(ctx, m.x + 34, ry, row.key, row.w);
      ctx.fillStyle = "#e8f6ff";
      ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(row.desc, m.x + 142, ry + 12.5);
    });

    // Right column: Goal, Hazards & Color Matching legend
    const rx = m.x + m.w / 2 + 34;
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd86b";
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText("EXPEDITION GUIDE", rx, m.y + 82);

    const tips = [
      { color: "#33d982", title: "1. Match Identical Filaments", body: "Pick up Red, Blue, Green, or Yellow plugs and insert into the matching socket." },
      { color: "#ff5c4d", title: "2. Protect Fragile Cores", body: "Mismatches spike heat! Overheating damages cores — vent with (−) before 0%." },
      { color: "#ffd13b", title: "3. Regulate All Kiln Zones", body: "Use K1–K3 (−/+) controls or Q/F to keep every kiln inside its green SAFE band." },
      { color: "#78ebff", title: "4. Watch Ice Hazards & Fog", body: "Avoid crevasses, falling cornices, snow drops & slick ice as fog thickens." },
    ];

    tips.forEach((tip, idx) => {
      const ty = m.y + 106 + idx * 54;
      ctx.fillStyle = tip.color;
      ctx.beginPath();
      ctx.arc(rx + 6, ty + 8, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(tip.title, rx + 20, ty + 8);

      ctx.fillStyle = "#c4e2f5";
      ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(tip.body.slice(0, 44), rx + 20, ty + 25);
      if (tip.body.length > 44) {
        ctx.fillText(tip.body.slice(44).trim(), rx + 20, ty + 40);
      }
    });

    drawStyledButton(ctx, layout.closeBtn, "BACK TO MENU", {
      fill: "#33d982",
      fillHover: "#52e899",
      stroke: COLORS.ink,
      textColor: COLORS.ink,
      isHovered: state.menuHover === "close_instructions",
      icon: "←",
    });

    ctx.restore();
  }

  function drawMenuOverlay(ctx, state, drawCartoonPanel) {
    const width = CONFIG.WIDTH;
    const height = CONFIG.HEIGHT;
    const layout = getMenuLayout(width, height);

    ctx.save();

    // Soft atmospheric gradient scrim over the live animated winter mountain backdrop
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, "rgba(18, 46, 74, 0.34)");
    scrim.addColorStop(0.5, "rgba(16, 40, 64, 0.18)");
    scrim.addColorStop(1, "rgba(12, 30, 48, 0.42)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);

    // Prominent title & winter crest in upper sky
    drawTitleEmblem(ctx, width, state.elapsed);

    if (state.showInstructions) {
      drawInstructionsModal(ctx, state, layout, drawCartoonPanel);
      ctx.restore();
      return;
    }

    // Main frosted cartoon menu card
    drawCartoonPanel(layout.card.x, layout.card.y, layout.card.w, layout.card.h, 22);

    const pulse = 0.5 + Math.sin(state.elapsed * 3.6) * 0.5;
    const activeLvl = state.levelConfig || { code: "L1", name: "Frost Meadow", subtitle: "Simple color-matching" };

    // Primary PLAY button
    drawStyledButton(ctx, layout.playBtn, `PLAY ${activeLvl.code}`, {
      fill: "#33d982",
      fillHover: "#56eba0",
      stroke: pulse > 0.65 || state.menuHover === "play" ? "#ffffff" : COLORS.ink,
      textColor: COLORS.ink,
      isHovered: state.menuHover === "play",
      icon: "▶",
      font: '900 16px "Segoe UI", system-ui, sans-serif',
    });

    // Secondary INSTRUCTIONS button
    drawStyledButton(ctx, layout.instructionsBtn, "HOW TO PLAY", {
      fill: "#3b9de0",
      fillHover: "#5cb4f0",
      stroke: COLORS.ink,
      textColor: "#f6fcff",
      isHovered: state.menuHover === "instructions",
      icon: "?",
      font: '800 12px "Segoe UI", system-ui, sans-serif',
    });

    // Secondary RESTART button
    drawStyledButton(ctx, layout.restartBtn, "RESTART", {
      fill: "#f5a642",
      fillHover: "#ffbc61",
      stroke: COLORS.ink,
      textColor: COLORS.ink,
      isHovered: state.menuHover === "restart",
      icon: "↺",
      font: '800 12px "Segoe UI", system-ui, sans-serif',
    });

    // Level Selector section header
    ctx.fillStyle = COLORS.uiMuted;
    ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SELECT LEVEL", width / 2, layout.card.y + 140);

    // Interactive L1–L4 pills with unlocked / current / locked states
    for (const btn of layout.levelButtons) {
      const isUnlocked = btn.level <= state.unlockedLevel;
      const isCurrent = btn.level === state.currentLevel;
      const isHovered = state.menuHover === btn.id && isUnlocked;

      ctx.fillStyle = isCurrent
        ? "#ffd86b"
        : isHovered
          ? "rgba(84, 168, 224, 0.9)"
          : isUnlocked
            ? "rgba(26, 62, 92, 0.9)"
            : "rgba(18, 34, 48, 0.56)";
      ctx.strokeStyle = isCurrent
        ? "#ffffff"
        : isUnlocked
          ? "#78ebff"
          : "rgba(180, 204, 224, 0.3)";
      ctx.lineWidth = isCurrent || isHovered ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y - (isHovered ? 2 : 0), btn.w, btn.h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isCurrent ? COLORS.ink : isUnlocked ? "#f4fbff" : "rgba(188, 214, 232, 0.52)";
      ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        isUnlocked ? btn.code : `🔒 ${btn.code}`,
        btn.x + btn.w / 2,
        btn.y + btn.h / 2 - (isHovered ? 2 : 0) + 0.5
      );
    }

    // Active level preview label & subtitle inside menu card
    ctx.fillStyle = "#f6fcff";
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${activeLvl.code}: ${activeLvl.name}`, width / 2, layout.card.y + 214);

    ctx.fillStyle = "#bce0f5";
    ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
    const levelBest = (state.levelBestScores && Number(state.levelBestScores[activeLvl.id])) || 0;
    ctx.fillText(
      `${activeLvl.subtitle}  ·  Best: ${levelBest}`,
      width / 2,
      layout.card.y + 236
    );

    // Compact keyboard controls quick-reference bar along bottom snowbank
    drawQuickControlsBar(ctx, width, height);

    ctx.restore();
  }

  AlpineGame.menu = {
    getMenuLayout,
    hitTestMenu,
    drawMenuOverlay,
  };
})();
