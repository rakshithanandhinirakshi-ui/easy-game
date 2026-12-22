(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, createRng } = AlpineGame;
  const { WIDTH, HEIGHT, ICEFIELD, COLORS } = CONFIG;

  function traceIcefieldPath(ctx, inset = 0) {
    const x = ICEFIELD.x + inset;
    const y = ICEFIELD.y + inset;
    const w = ICEFIELD.width - inset * 2;
    const h = ICEFIELD.height - inset * 2;
    const r = Math.max(8, ICEFIELD.cornerRadius - inset * 0.72);

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function clampPointToIcefield(x, y, radius) {
    const left = ICEFIELD.x + radius;
    const right = ICEFIELD.x + ICEFIELD.width - radius;
    const top = ICEFIELD.y + radius;
    const bottom = ICEFIELD.y + ICEFIELD.height - radius;
    const r = Math.max(4, ICEFIELD.cornerRadius - radius);

    let cx = Math.max(left, Math.min(right, x));
    let cy = Math.max(top, Math.min(bottom, y));
    let hit = cx !== x || cy !== y;
    let nx = 0;
    let ny = 0;

    if (cx !== x) nx = cx > x ? 1 : -1;
    if (cy !== y) ny = cy > y ? 1 : -1;

    const innerLeft = left + r;
    const innerRight = right - r;
    const innerTop = top + r;
    const innerBottom = bottom - r;

    let cornerX = null;
    let cornerY = null;
    if (cx < innerLeft && cy < innerTop) {
      cornerX = innerLeft;
      cornerY = innerTop;
    } else if (cx > innerRight && cy < innerTop) {
      cornerX = innerRight;
      cornerY = innerTop;
    } else if (cx < innerLeft && cy > innerBottom) {
      cornerX = innerLeft;
      cornerY = innerBottom;
    } else if (cx > innerRight && cy > innerBottom) {
      cornerX = innerRight;
      cornerY = innerBottom;
    }

    if (cornerX !== null) {
      const dx = cx - cornerX;
      const dy = cy - cornerY;
      const dist = Math.hypot(dx, dy);
      if (dist > r) {
        nx = -dx / dist;
        ny = -dy / dist;
        cx = cornerX + (dx / dist) * r;
        cy = cornerY + (dy / dist) * r;
        hit = true;
      }
    }

    const nLen = Math.hypot(nx, ny);
    if (nLen > 0) {
      nx /= nLen;
      ny /= nLen;
    }

    return { x: cx, y: cy, hit, nx, ny };
  }

  function drawSkyAndSun(ctx) {
    // Rich cartoon winter sky fading into soft sunlit peach-cream horizon
    const sky = ctx.createLinearGradient(0, 0, 0, ICEFIELD.horizonY + 28);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.42, COLORS.skyMid);
    sky.addColorStop(0.78, COLORS.skyLow);
    sky.addColorStop(1, COLORS.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, ICEFIELD.horizonY + 48);

    // Subtle cartoon sunbeams radiating from upper right winter sun
    const sunX = 955;
    const sunY = 92;
    ctx.save();
    ctx.translate(sunX, sunY);
    for (let i = 0; i < 10; i += 1) {
      const angle = (Math.PI * 2 * i) / 10 + 0.12;
      ctx.save();
      ctx.rotate(angle);
      const beam = ctx.createLinearGradient(0, 0, 290, 0);
      beam.addColorStop(0, "rgba(255, 248, 220, 0.24)");
      beam.addColorStop(1, "rgba(255, 248, 220, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(290, -34);
      ctx.lineTo(290, 34);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Soft layered cartoon halo rings
    const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 220);
    halo.addColorStop(0, "rgba(255, 250, 232, 0.92)");
    halo.addColorStop(0.28, "rgba(255, 232, 178, 0.42)");
    halo.addColorStop(0.65, "rgba(255, 226, 198, 0.12)");
    halo.addColorStop(1, "rgba(255, 226, 198, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 220, 0, Math.PI * 2);
    ctx.fill();

    // Crisp illustrated sun disc
    ctx.fillStyle = COLORS.sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCartoonPeak(ctx, p, baseY, style) {
    const { light, shade, deep, outline, snowLine = 0.48 } = style;
    const peakH = baseY - p.y;
    const ridgeX = p.x + (p.ridgeShift || 8);

    // Base left & right rock/mountain silhouette
    ctx.beginPath();
    ctx.moveTo(p.x - p.leftSpan, baseY);
    ctx.lineTo(p.x - p.leftSpan * 0.42, p.y + peakH * 0.46);
    ctx.quadraticCurveTo(p.x - 10, p.y - 4, p.x, p.y);
    ctx.quadraticCurveTo(p.x + 12, p.y - 2, p.x + p.rightSpan * 0.48, p.y + peakH * 0.48);
    ctx.lineTo(p.x + p.rightSpan, baseY);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.fill();

    // Deep shadow wedge on far left flank
    if (deep) {
      ctx.beginPath();
      ctx.moveTo(p.x - p.leftSpan, baseY);
      ctx.lineTo(p.x - p.leftSpan * 0.42, p.y + peakH * 0.46);
      ctx.lineTo(p.x - p.leftSpan * 0.14, p.y + peakH * 0.62);
      ctx.lineTo(p.x - p.leftSpan * 0.56, baseY);
      ctx.closePath();
      ctx.fillStyle = deep;
      ctx.fill();
    }

    // Sunlit right face
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.rightSpan * 0.48, p.y + peakH * 0.48);
    ctx.lineTo(p.x + p.rightSpan, baseY);
    ctx.lineTo(ridgeX, baseY);
    ctx.lineTo(ridgeX + 12, p.y + peakH * 0.56);
    ctx.closePath();
    ctx.fillStyle = light;
    ctx.fill();

    // Cartoon scalloped snow cap draped across the summit
    const capY = p.y + peakH * snowLine;
    const capL = p.x - p.leftSpan * snowLine * 0.92;
    const capR = p.x + p.rightSpan * snowLine * 0.92;

    // Shaded left snow cap half
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(capL, capY);
    ctx.quadraticCurveTo(p.x - p.leftSpan * 0.22, capY + 14, p.x - p.leftSpan * 0.08, capY - 4);
    ctx.quadraticCurveTo(p.x + 2, capY + 12, ridgeX + 4, capY - 2);
    ctx.closePath();
    ctx.fillStyle = "#e1f1fb";
    ctx.fill();

    // Bright sunlit right snow cap half
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(ridgeX + 4, capY - 2);
    ctx.quadraticCurveTo(p.x + p.rightSpan * 0.2, capY + 18, p.x + p.rightSpan * 0.34, capY + 2);
    ctx.quadraticCurveTo(p.x + p.rightSpan * 0.43, capY + 14, capR, capY + 4);
    ctx.closePath();
    ctx.fillStyle = COLORS.snowHighlight;
    ctx.fill();

    // Soft cartoon edge line for storybook clarity
    if (outline) {
      ctx.beginPath();
      ctx.moveTo(p.x - p.leftSpan, baseY);
      ctx.lineTo(p.x - p.leftSpan * 0.42, p.y + peakH * 0.46);
      ctx.lineTo(p.x, p.y);
      ctx.lineTo(p.x + p.rightSpan * 0.48, p.y + peakH * 0.48);
      ctx.lineTo(p.x + p.rightSpan, baseY);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.stroke();

      // Subtle ridge crest highlight
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 3);
      ctx.lineTo(ridgeX + 6, p.y + peakH * 0.44);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawMountainRanges(ctx) {
    // Tier 1: Distant misty cartoon peaks across the horizon
    const farStyle = {
      light: COLORS.farMountainLight,
      shade: COLORS.farMountainShade,
      snowLine: 0.36,
      outline: "rgba(96, 132, 168, 0.28)",
    };
    const farPeaks = [
      { x: 96, y: 120, leftSpan: 170, rightSpan: 175, ridgeShift: 8 },
      { x: 356, y: 92, leftSpan: 185, rightSpan: 195, ridgeShift: 12 },
      { x: 642, y: 108, leftSpan: 175, rightSpan: 185, ridgeShift: 6 },
      { x: 858, y: 78, leftSpan: 180, rightSpan: 205, ridgeShift: -6 },
      { x: 1126, y: 96, leftSpan: 195, rightSpan: 200, ridgeShift: -12 },
    ];
    for (const p of farPeaks) drawCartoonPeak(ctx, p, ICEFIELD.horizonY + 14, farStyle);

    // Soft pastel valley fog band separating far & mid ranges
    const mist1 = ctx.createLinearGradient(0, 128, 0, ICEFIELD.horizonY + 12);
    mist1.addColorStop(0, "rgba(220, 240, 252, 0)");
    mist1.addColorStop(1, COLORS.mountainMist);
    ctx.fillStyle = mist1;
    ctx.fillRect(0, 128, WIDTH, ICEFIELD.horizonY - 114);

    // Tier 2: Crisp mid-distance snowy peaks
    const midStyle = {
      light: COLORS.midMountainLight,
      shade: COLORS.midMountainShade,
      snowLine: 0.44,
      outline: "rgba(56, 94, 128, 0.38)",
    };
    const midPeaks = [
      { x: 16, y: 124, leftSpan: 110, rightSpan: 160, ridgeShift: 14 },
      { x: 256, y: 104, leftSpan: 170, rightSpan: 185, ridgeShift: 12 },
      { x: 472, y: 122, leftSpan: 145, rightSpan: 172, ridgeShift: 8 },
      { x: 814, y: 118, leftSpan: 155, rightSpan: 175, ridgeShift: -8 },
      { x: 1034, y: 98, leftSpan: 175, rightSpan: 195, ridgeShift: -12 },
      { x: 1240, y: 118, leftSpan: 155, rightSpan: 150, ridgeShift: -10 },
    ];
    for (const p of midPeaks) drawCartoonPeak(ctx, p, ICEFIELD.horizonY + 18, midStyle);

    // Soft mist wrapping the base of the hero peaks
    const mist2 = ctx.createLinearGradient(0, 165, 0, ICEFIELD.horizonY + 20);
    mist2.addColorStop(0, "rgba(232, 246, 255, 0)");
    mist2.addColorStop(1, "rgba(232, 246, 255, 0.46)");
    ctx.fillStyle = mist2;
    ctx.fillRect(0, 165, WIDTH, ICEFIELD.horizonY - 142);

    // Tier 3: Hero twin peaks framing the central sweeping glacier
    const heroStyle = {
      light: COLORS.heroMountainLight,
      shade: COLORS.heroMountainShade,
      deep: COLORS.heroMountainDeep,
      snowLine: 0.5,
      outline: "rgba(38, 70, 99, 0.55)",
    };
    drawCartoonPeak(ctx, { x: 416, y: 90, leftSpan: 195, rightSpan: 190, ridgeShift: 18 }, ICEFIELD.horizonY + 26, heroStyle);
    drawCartoonPeak(ctx, { x: 882, y: 84, leftSpan: 195, rightSpan: 205, ridgeShift: -16 }, ICEFIELD.horizonY + 26, heroStyle);
  }

  function drawSweepingGlacier(ctx) {
    // High glacier saddle connecting the twin hero peaks straight to the frozen lake
    ctx.save();

    // Outer deep-glacier body
    ctx.beginPath();
    ctx.moveTo(548, 178);
    ctx.quadraticCurveTo(640, 160, 738, 180);
    ctx.bezierCurveTo(770, 212, 818, 242, 868, 274);
    ctx.lineTo(412, 274);
    ctx.bezierCurveTo(468, 240, 514, 210, 548, 178);
    ctx.closePath();

    const gGrad = ctx.createLinearGradient(640, 162, 640, 276);
    gGrad.addColorStop(0, COLORS.glacierLight);
    gGrad.addColorStop(0.55, COLORS.glacierMid);
    gGrad.addColorStop(1, COLORS.glacierDeep);
    ctx.fillStyle = gGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = COLORS.ink;
    ctx.stroke();

    // Layered cascading glacier terraces / iceflow shelves
    ctx.save();
    ctx.clip();

    const terraces = [
      { y: 198, dip: 16, h: 16, color: "rgba(255, 255, 255, 0.56)" },
      { y: 222, dip: 20, h: 20, color: "rgba(182, 238, 255, 0.6)" },
      { y: 248, dip: 22, h: 22, color: "rgba(242, 252, 255, 0.65)" },
    ];
    for (const t of terraces) {
      ctx.beginPath();
      ctx.moveTo(430, t.y - 8);
      ctx.quadraticCurveTo(640, t.y + t.dip, 850, t.y - 8);
      ctx.lineTo(850, t.y + t.h);
      ctx.quadraticCurveTo(640, t.y + t.dip + t.h, 430, t.y + t.h);
      ctx.closePath();
      ctx.fillStyle = t.color;
      ctx.fill();
    }

    // Playful stylized crevasse striations along the glacier tongue
    ctx.strokeStyle = "rgba(38, 102, 140, 0.45)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    const flowLines = [
      [576, 186, 520, 256],
      [618, 184, 588, 260],
      [664, 184, 694, 260],
      [704, 188, 766, 256],
    ];
    for (const [x1, y1, x2, y2] of flowLines) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 4, x2, y2);
      ctx.stroke();
    }

    // Glossy sunlight slash down center-right of glacier
    ctx.beginPath();
    ctx.moveTo(642, 174);
    ctx.lineTo(718, 184);
    ctx.lineTo(762, 266);
    ctx.lineTo(662, 266);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fill();

    ctx.restore();

    // Jagged glacial crystal spires flanking the glacier snout
    drawIceSpire(ctx, 476, 266, 22, 48, 1);
    drawIceSpire(ctx, 502, 268, 18, 36, 1);
    drawIceSpire(ctx, 778, 268, 18, 38, -1);
    drawIceSpire(ctx, 804, 266, 24, 52, -1);

    ctx.restore();
  }

  function drawIceSpire(ctx, x, baseY, width, height, sunDir) {
    const half = width / 2;
    const tipX = x + sunDir * 3;
    const tipY = baseY - height;

    // Shaded crystal half
    ctx.beginPath();
    ctx.moveTo(x - half, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(x + half, baseY);
    ctx.closePath();
    ctx.fillStyle = sunDir > 0 ? COLORS.cliffDark : COLORS.cliffLight;
    ctx.fill();

    // Bright lit half
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(x + (sunDir > 0 ? half : -half), baseY);
    ctx.lineTo(x, baseY + 2);
    ctx.closePath();
    ctx.fillStyle = sunDir > 0 ? COLORS.cliffLight : COLORS.cliffDark;
    ctx.fill();

    // Inner bright ridge gleam
    ctx.beginPath();
    ctx.moveTo(tipX, tipY + 4);
    ctx.lineTo(x + sunDir * 2, baseY - height * 0.28);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.stroke();

    // Cartoon outline
    ctx.beginPath();
    ctx.moveTo(x - half, baseY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(x + half, baseY);
    ctx.closePath();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  function drawIceCliff(ctx, config) {
    const { x, y, width, height, flip = false, icicleCount = 4 } = config;

    ctx.save();
    if (flip) {
      ctx.translate(x + width, y);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(x, y);
    }

    // Cast shadow onto the snowbank below
    ctx.fillStyle = "rgba(44, 88, 122, 0.24)";
    ctx.beginPath();
    ctx.ellipse(width * 0.54, height + 6, width * 0.56, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chunky faceted ice cliff wall
    const w = width;
    const h = height;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(w * 0.18, 0);
    ctx.lineTo(w * 0.86, 4);
    ctx.lineTo(w, 26);
    ctx.lineTo(w * 0.92, h);
    ctx.lineTo(w * 0.08, h + 2);
    ctx.closePath();
    ctx.fillStyle = COLORS.cliffMid;
    ctx.fill();

    // Vertical glacier strata facets
    ctx.save();
    ctx.clip();

    // Dark side facet
    ctx.fillStyle = COLORS.cliffDark;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.34, 0);
    ctx.lineTo(w * 0.26, h + 6);
    ctx.lineTo(0, h + 6);
    ctx.closePath();
    ctx.fill();

    // Bright icy highlight facet
    ctx.fillStyle = COLORS.cliffLight;
    ctx.beginPath();
    ctx.moveTo(w * 0.58, 0);
    ctx.lineTo(w * 0.86, 0);
    ctx.lineTo(w * 0.78, h + 6);
    ctx.lineTo(w * 0.5, h + 6);
    ctx.closePath();
    ctx.fill();

    // Horizontal icy glint stripe
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fillRect(0, h * 0.44, w, 9);

    ctx.restore();

    // Clean cartoon ink outline around cliff face
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(w * 0.18, 0);
    ctx.lineTo(w * 0.86, 4);
    ctx.lineTo(w, 26);
    ctx.lineTo(w * 0.92, h);
    ctx.lineTo(w * 0.08, h + 2);
    ctx.closePath();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Hanging cartoon icicles along the snow cornice lip
    const step = (w * 0.72) / Math.max(1, icicleCount);
    for (let i = 0; i < icicleCount; i += 1) {
      const ix = w * 0.16 + i * step + step * 0.3;
      const ilen = 12 + ((i * 11) % 13);
      ctx.beginPath();
      ctx.moveTo(ix - 5, 19);
      ctx.lineTo(ix, 19 + ilen);
      ctx.lineTo(ix + 5, 19);
      ctx.closePath();
      ctx.fillStyle = "#dcf8ff";
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Fluffy scalloped overhanging snow cornice crowning the cliff
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.quadraticCurveTo(w * 0.18, -12, w * 0.48, -6);
    ctx.quadraticCurveTo(w * 0.82, -12, w + 6, 14);
    ctx.quadraticCurveTo(w * 0.9, 28, w * 0.74, 21);
    ctx.quadraticCurveTo(w * 0.54, 30, w * 0.38, 20);
    ctx.quadraticCurveTo(w * 0.18, 29, -6, 12);
    ctx.closePath();
    ctx.fillStyle = COLORS.snowHighlight;
    ctx.fill();
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle cool shadow crease under top snow bulge
    ctx.beginPath();
    ctx.moveTo(8, 13);
    ctx.quadraticCurveTo(w * 0.5, 22, w - 10, 14);
    ctx.strokeStyle = "rgba(130, 174, 208, 0.45)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.restore();
  }

  function drawSurroundingSnowfield(ctx, rng) {
    // Cozy rolling cartoon snow valley floor
    const snowGrad = ctx.createLinearGradient(0, ICEFIELD.horizonY - 12, 0, HEIGHT);
    snowGrad.addColorStop(0, COLORS.snowHighlight);
    snowGrad.addColorStop(0.28, COLORS.snowTop);
    snowGrad.addColorStop(0.76, COLORS.snowMid);
    snowGrad.addColorStop(1, "#bdd7ec");
    ctx.fillStyle = snowGrad;
    ctx.fillRect(0, ICEFIELD.horizonY - 12, WIDTH, HEIGHT - ICEFIELD.horizonY + 12);

    // Playful scalloped snow hills framing the rear shoreline
    ctx.beginPath();
    ctx.moveTo(0, ICEFIELD.horizonY + 10);
    ctx.quadraticCurveTo(150, ICEFIELD.horizonY - 24, 310, ICEFIELD.horizonY + 4);
    ctx.quadraticCurveTo(460, ICEFIELD.horizonY - 18, 640, ICEFIELD.horizonY + 2);
    ctx.quadraticCurveTo(820, ICEFIELD.horizonY - 18, 975, ICEFIELD.horizonY + 6);
    ctx.quadraticCurveTo(1140, ICEFIELD.horizonY - 22, WIDTH, ICEFIELD.horizonY + 8);
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.closePath();
    ctx.fillStyle = snowGrad;
    ctx.fill();

    // Soft blue contour mounds on outer banks
    for (let i = 0; i < 16; i += 1) {
      const dx = rng() * WIDTH;
      const dy = ICEFIELD.horizonY + 18 + rng() * (HEIGHT - ICEFIELD.horizonY - 24);
      const rw = 80 + rng() * 145;
      const rh = 18 + rng() * 28;
      ctx.beginPath();
      ctx.ellipse(dx, dy, rw, rh, (rng() - 0.5) * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.44)" : "rgba(146, 185, 218, 0.22)";
      ctx.fill();
    }

    // Little rounded snow pebbles scattered near foreground banks
    const pebbles = [
      [182, 682, 8], [202, 688, 5], [326, 690, 6], [964, 686, 7],
      [1088, 680, 9], [1110, 686, 5], [64, 608, 7], [1222, 614, 6],
    ];
    for (const [px, py, pr] of pebbles) {
      ctx.fillStyle = "#b0cde2";
      ctx.beginPath();
      ctx.ellipse(px, py + 2, pr * 1.2, pr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(px + 1, py, pr, pr * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawIceCracks(ctx, rng) {
    const origins = [
      { x: 256, y: 344, len: 112, angle: 0.36 },
      { x: 462, y: 556, len: 128, angle: -0.32 },
      { x: 842, y: 342, len: 116, angle: 2.72 },
      { x: 992, y: 522, len: 94, angle: -2.42 },
      { x: 642, y: 392, len: 76, angle: 0.88 },
    ];

    function strokeBranch(x, y, angle, length, depth) {
      const segments = 4;
      const step = length / segments;
      const points = [{ x, y }];
      let cx = x;
      let cy = y;
      let a = angle;

      for (let i = 0; i < segments; i += 1) {
        a += (rng() - 0.5) * 0.65;
        cx += Math.cos(a) * step;
        cy += Math.sin(a) * step;
        points.push({ x: cx, y: cy });

        if (depth > 0 && i === 1 && rng() > 0.25) {
          strokeBranch(cx, cy, a + (rng() > 0.5 ? 0.68 : -0.68), length * 0.56, depth - 1);
        }
      }

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.strokeStyle = COLORS.iceCrackDeep;
      ctx.lineWidth = depth > 0 ? 2.6 : 1.5;
      ctx.stroke();

      ctx.save();
      ctx.translate(1.4, -1.2);
      ctx.strokeStyle = COLORS.iceCrack;
      ctx.lineWidth = depth > 0 ? 1.5 : 0.9;
      ctx.stroke();
      ctx.restore();
    }

    for (const o of origins) {
      strokeBranch(o.x, o.y, o.angle, o.len, 1);
    }
  }

  function drawFrozenIcefield(ctx, rng) {
    // Plush snowbank cushion surrounding the basin
    ctx.save();
    traceIcefieldPath(ctx, -14);
    const cushionGrad = ctx.createLinearGradient(0, ICEFIELD.y - 16, 0, ICEFIELD.y + ICEFIELD.height + 16);
    cushionGrad.addColorStop(0, "#eef8fe");
    cushionGrad.addColorStop(0.5, "#d8ebf8");
    cushionGrad.addColorStop(1, "#ffffff");
    ctx.fillStyle = cushionGrad;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = COLORS.bankLip;
    ctx.stroke();
    ctx.restore();

    // Inner icefield basin clipped cleanly
    ctx.save();
    traceIcefieldPath(ctx, 0);
    ctx.clip();

    // Luminous cartoon glacial blue gradient
    const iceGrad = ctx.createRadialGradient(
      ICEFIELD.x + ICEFIELD.width * 0.54,
      ICEFIELD.y + ICEFIELD.height * 0.32,
      46,
      ICEFIELD.x + ICEFIELD.width * 0.5,
      ICEFIELD.y + ICEFIELD.height * 0.54,
      ICEFIELD.width * 0.62
    );
    iceGrad.addColorStop(0, COLORS.iceBright);
    iceGrad.addColorStop(0.54, COLORS.iceMid);
    iceGrad.addColorStop(1, COLORS.iceDeep);
    ctx.fillStyle = iceGrad;
    ctx.fillRect(ICEFIELD.x, ICEFIELD.y, ICEFIELD.width, ICEFIELD.height);

    // Soft cel-shaded underwater depth rings
    for (let i = 0; i < 12; i += 1) {
      const mx = ICEFIELD.x + rng() * ICEFIELD.width;
      const my = ICEFIELD.y + rng() * ICEFIELD.height;
      const rx = 68 + rng() * 145;
      const ry = 20 + rng() * 44;
      ctx.beginPath();
      ctx.ellipse(mx, my, rx, ry, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? "rgba(42, 118, 162, 0.1)" : "rgba(235, 252, 255, 0.18)";
      ctx.fill();
    }

    // Thick translucent north ice shelf wall giving charming 2.5D depth
    ctx.save();
    ctx.fillStyle = "rgba(40, 108, 148, 0.34)";
    ctx.fillRect(ICEFIELD.x, ICEFIELD.y, ICEFIELD.width, 20);
    ctx.fillStyle = "rgba(182, 238, 255, 0.36)";
    ctx.fillRect(ICEFIELD.x, ICEFIELD.y + 14, ICEFIELD.width, 8);
    ctx.restore();

    // Crisp glossy cartoon diagonal shine bands
    ctx.save();
    ctx.translate(WIDTH / 2, ICEFIELD.y + ICEFIELD.height / 2);
    ctx.rotate(-0.4);
    const sheenBands = [
      { x: -350, w: 94, alpha: 0.22 },
      { x: -216, w: 30, alpha: 0.34 },
      { x: 130, w: 122, alpha: 0.2 },
      { x: 292, w: 38, alpha: 0.28 },
    ];
    for (const band of sheenBands) {
      ctx.fillStyle = `rgba(255, 255, 255, ${band.alpha})`;
      ctx.fillRect(band.x, -420, band.w, 840);
    }
    ctx.restore();

    // Stylized branching cracks & trapped pale ice bubbles
    drawIceCracks(ctx, rng);

    for (let i = 0; i < 42; i += 1) {
      const bx = ICEFIELD.x + 28 + rng() * (ICEFIELD.width - 56);
      const by = ICEFIELD.y + 28 + rng() * (ICEFIELD.height - 56);
      const br = 2 + rng() * 5.2;
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.beginPath();
      ctx.arc(bx - br * 0.28, by - br * 0.28, br * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp inner frosted shore highlight
    traceIcefieldPath(ctx, 3);
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(248, 253, 255, 0.72)";
    ctx.stroke();

    // Subtle scalloped snow overhang along the upper lip of the frozen lake
    ctx.beginPath();
    ctx.moveTo(ICEFIELD.x + 86, ICEFIELD.y);
    for (let x = ICEFIELD.x + 86; x <= ICEFIELD.x + ICEFIELD.width - 86; x += 64) {
      ctx.quadraticCurveTo(x + 32, ICEFIELD.y + 13, x + 64, ICEFIELD.y + 1);
    }
    ctx.lineTo(ICEFIELD.x + ICEFIELD.width - 86, ICEFIELD.y - 6);
    ctx.lineTo(ICEFIELD.x + 86, ICEFIELD.y - 6);
    ctx.closePath();
    ctx.fillStyle = COLORS.snowHighlight;
    ctx.fill();

    ctx.restore();

    // Crisp cartoon ink outline around the entire frozen basin
    traceIcefieldPath(ctx, 0);
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.ink;
    ctx.stroke();
  }

  function drawCartoonPine(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Cool grounded oval shadow
    ctx.fillStyle = "rgba(60, 102, 134, 0.28)";
    ctx.beginPath();
    ctx.ellipse(-6, 4, 22, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute rounded trunk
    ctx.fillStyle = COLORS.trunk;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4.5, -13, 9, 16, 2.5);
    ctx.fill();
    ctx.stroke();

    // Three bubbly cartoon pine tiers with thick marshmallow snow caps
    const tiers = [
      { bottom: -9, top: -35, halfW: 24 },
      { bottom: -25, top: -52, halfW: 19 },
      { bottom: -40, top: -68, halfW: 14 },
    ];

    for (const tier of tiers) {
      const midY = tier.bottom + 3;

      // Full shaded bough shape
      ctx.beginPath();
      ctx.moveTo(0, tier.top);
      ctx.quadraticCurveTo(-tier.halfW * 0.65, (tier.top + tier.bottom) * 0.55, -tier.halfW, tier.bottom);
      ctx.quadraticCurveTo(-tier.halfW * 0.45, midY + 4, 0, midY);
      ctx.quadraticCurveTo(tier.halfW * 0.45, midY + 4, tier.halfW, tier.bottom);
      ctx.quadraticCurveTo(tier.halfW * 0.65, (tier.top + tier.bottom) * 0.55, 0, tier.top);
      ctx.closePath();
      ctx.fillStyle = COLORS.pineDark;
      ctx.fill();

      // Sunlit right foliage half
      ctx.beginPath();
      ctx.moveTo(0, tier.top);
      ctx.quadraticCurveTo(tier.halfW * 0.65, (tier.top + tier.bottom) * 0.55, tier.halfW, tier.bottom);
      ctx.quadraticCurveTo(tier.halfW * 0.45, midY + 4, 0, midY);
      ctx.closePath();
      ctx.fillStyle = COLORS.pineMid;
      ctx.fill();

      // Bright edge accent on right side
      ctx.beginPath();
      ctx.moveTo(2, tier.top + 6);
      ctx.lineTo(tier.halfW * 0.7, tier.bottom - 2);
      ctx.strokeStyle = COLORS.pineLight;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.stroke();

      // Crisp cartoon outline on tier
      ctx.beginPath();
      ctx.moveTo(0, tier.top);
      ctx.quadraticCurveTo(-tier.halfW * 0.65, (tier.top + tier.bottom) * 0.55, -tier.halfW, tier.bottom);
      ctx.quadraticCurveTo(-tier.halfW * 0.45, midY + 4, 0, midY);
      ctx.quadraticCurveTo(tier.halfW * 0.45, midY + 4, tier.halfW, tier.bottom);
      ctx.quadraticCurveTo(tier.halfW * 0.65, (tier.top + tier.bottom) * 0.55, 0, tier.top);
      ctx.closePath();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2.1;
      ctx.lineJoin = "round";
      ctx.stroke();

      // Plush scalloped snow cap resting on top of each bough
      const capBottom = tier.top + (tier.bottom - tier.top) * 0.56;
      ctx.beginPath();
      ctx.moveTo(0, tier.top - 1);
      ctx.quadraticCurveTo(-tier.halfW * 0.42, capBottom - 4, -tier.halfW * 0.68, capBottom);
      ctx.quadraticCurveTo(-tier.halfW * 0.34, capBottom + 6, 0, capBottom - 1);
      ctx.quadraticCurveTo(tier.halfW * 0.34, capBottom + 6, tier.halfW * 0.68, capBottom);
      ctx.quadraticCurveTo(tier.halfW * 0.42, capBottom - 4, 0, tier.top - 1);
      ctx.closePath();
      ctx.fillStyle = COLORS.pineSnow;
      ctx.fill();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSnowBush(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(60, 102, 134, 0.24)";
    ctx.beginPath();
    ctx.ellipse(0, 5, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = COLORS.pineDark;
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-9, -1, 10, 0, Math.PI * 2);
    ctx.arc(9, 0, 9, 0, Math.PI * 2);
    ctx.arc(0, -6, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rounded snow pillows crowning the bush
    ctx.fillStyle = COLORS.pineSnow;
    ctx.beginPath();
    ctx.ellipse(0, -10, 11, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(-9, -5, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(9, -4, 6.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSceneryCliffsAndTrees(ctx) {
    // Dramatic flanking cartoon ice cliffs clear of the playable ice basin
    drawIceCliff(ctx, { x: -10, y: 196, width: 142, height: 108, flip: false, icicleCount: 4 });
    drawIceCliff(ctx, { x: 1148, y: 196, width: 142, height: 108, flip: true, icicleCount: 4 });

    // Lower glacier shoulder cliffs framing the upper corners of the frozen basin
    drawIceCliff(ctx, { x: 184, y: 204, width: 158, height: 64, flip: false, icicleCount: 5 });
    drawIceCliff(ctx, { x: 938, y: 204, width: 158, height: 64, flip: true, icicleCount: 5 });

    // Extra ice crystal spires peeking behind the cliff shoulders
    drawIceSpire(ctx, 132, 206, 22, 46, 1);
    drawIceSpire(ctx, 1146, 206, 22, 48, -1);

    // Snow-laden evergreen cartoon pine groves outside playable bounds
    const trees = [
      // Rear horizon pines flanking the central glacier
      { x: 154, y: 222, s: 0.66 },
      { x: 368, y: 238, s: 0.78 },
      { x: 404, y: 232, s: 0.62 },
      { x: 878, y: 232, s: 0.62 },
      { x: 912, y: 238, s: 0.8 },
      { x: 1126, y: 222, s: 0.68 },

      // Left & right alpine sentinels
      { x: 48, y: 392, s: 1.18 },
      { x: 76, y: 462, s: 0.88 },
      { x: 46, y: 586, s: 1.24 },
      { x: 1232, y: 392, s: 1.16 },
      { x: 1204, y: 468, s: 0.86 },
      { x: 1234, y: 590, s: 1.22 },

      // Subtle foreground frame accents clear of the basin
      { x: 126, y: 696, s: 0.96 },
      { x: 1154, y: 696, s: 0.96 },
    ];
    trees.sort((a, b) => a.y - b.y);
    for (const t of trees) {
      drawCartoonPine(ctx, t.x, t.y, t.s);
    }

    // Little cozy snow bushes nestled by the cliffs and foreground
    drawSnowBush(ctx, 94, 336, 0.85);
    drawSnowBush(ctx, 1188, 336, 0.85);
    drawSnowBush(ctx, 214, 676, 0.76);
    drawSnowBush(ctx, 1068, 676, 0.76);
  }

  function buildBackdropLayers() {
    const skyLayer = document.createElement("canvas");
    skyLayer.width = WIDTH;
    skyLayer.height = HEIGHT;
    drawSkyAndSun(skyLayer.getContext("2d"));

    const landscapeLayer = document.createElement("canvas");
    landscapeLayer.width = WIDTH;
    landscapeLayer.height = HEIGHT;
    const ctx = landscapeLayer.getContext("2d");
    const rng = createRng(20261222);

    drawMountainRanges(ctx);
    drawSurroundingSnowfield(ctx, rng);
    drawSweepingGlacier(ctx);
    drawFrozenIcefield(ctx, rng);
    drawSceneryCliffsAndTrees(ctx);

    return { skyLayer, landscapeLayer };
  }

  function buildStaticLayer() {
    const offscreen = document.createElement("canvas");
    offscreen.width = WIDTH;
    offscreen.height = HEIGHT;
    const ctx = offscreen.getContext("2d");
    const { skyLayer, landscapeLayer } = buildBackdropLayers();
    ctx.drawImage(skyLayer, 0, 0);
    ctx.drawImage(landscapeLayer, 0, 0);
    return offscreen;
  }

  function initAmbient(state) {
    const rng = createRng(884422);

    // High drifting cartoon wisps
    state.farClouds = Array.from({ length: 4 }, (_, i) => ({
      x: i * 340 + rng() * 80,
      y: 28 + rng() * 36,
      scale: 0.65 + rng() * 0.35,
      speed: 4.5 + rng() * 4,
      alpha: 0.45 + rng() * 0.2,
    }));

    // Lush puffy cumulus cartoon clouds
    state.clouds = Array.from({ length: 5 }, (_, i) => ({
      x: i * 280 + rng() * 90,
      y: 52 + rng() * 54,
      scale: 0.8 + rng() * 0.52,
      speed: 9 + rng() * 8,
      alpha: 0.88,
    }));

    // Three parallax depths of falling winter snow
    state.snowflakes = Array.from({ length: CONFIG.SNOW.flakeCount }, () => {
      const layer = rng();
      const isBokeh = layer > 0.86;
      return {
        x: rng() * WIDTH,
        y: rng() * HEIGHT,
        radius: isBokeh ? 4.2 + rng() * 3.4 : 1.1 + layer * 2.5,
        speedY: isBokeh ? 52 + rng() * 30 : 20 + layer * 42,
        swayAmp: 10 + layer * 22,
        swayFreq: 0.6 + rng() * 1.1,
        phase: rng() * Math.PI * 2,
        alpha: isBokeh ? 0.26 + rng() * 0.22 : 0.42 + layer * 0.48,
      };
    });

    // Twinkling star-shaped ice sparkles across the frozen basin
    state.iceGlints = Array.from({ length: 22 }, () => ({
      x: ICEFIELD.x + 56 + rng() * (ICEFIELD.width - 112),
      y: ICEFIELD.y + 38 + rng() * (ICEFIELD.height - 76),
      phase: rng() * Math.PI * 2,
      speed: 1.2 + rng() * 2,
      size: 3.5 + rng() * 4.5,
    }));

    // Sweeping translucent wind ribbons drifting over the icefield
    state.windWisps = Array.from({ length: 5 }, (_, i) => ({
      x: rng() * WIDTH,
      y: ICEFIELD.y + 52 + i * 74 + rng() * 18,
      length: 90 + rng() * 110,
      speed: 55 + rng() * 45,
      phase: rng() * Math.PI * 2,
      alpha: 0.22 + rng() * 0.2,
    }));

    // Cozy warm lantern posts flanking the frozen basin
    state.lanterns = [
      { x: 432, y: 256, phase: 0.4 },
      { x: 848, y: 256, phase: 2.1 },
      { x: 86, y: 526, phase: 1.3 },
      { x: 1194, y: 526, phase: 3.6 },
    ];

    // Gentle snow-plume blowoff drifting from the two hero mountain peaks
    state.peakPlumes = Array.from({ length: 12 }, (_, i) => {
      const origin = i % 2 === 0 ? { x: 416, y: 92 } : { x: 882, y: 86 };
      return {
        ox: origin.x,
        oy: origin.y,
        life: rng(),
        speed: 0.28 + rng() * 0.22,
        driftX: 60 + rng() * 55,
        driftY: -6 + rng() * 18,
        size: 8 + rng() * 14,
      };
    });

    // Natural drifting multi-layer alpine fog banks
    state.fog.density = CONFIG.FOG.initialDensity;
    state.fog.level = 1;
    state.fog.label = "Clear";
    state.fog.sightRadius = CONFIG.FOG.maxSightRadius;
    state.fog.windForce = 0;
    state.fog.banks = Array.from({ length: CONFIG.FOG.bankCount }, (_, i) => {
      const isBack = i < CONFIG.FOG.bankCount / 2;
      return {
        x: rng() * (WIDTH + 480) - 240,
        y: ICEFIELD.y - 30 + rng() * (ICEFIELD.height + 110),
        rx: 150 + rng() * 170,
        ry: 46 + rng() * 58,
        speed: (isBack ? 14 : 28) + rng() * 18,
        dir: i % 3 === 0 ? -1 : 1,
        bobAmp: 6 + rng() * 10,
        bobFreq: 0.35 + rng() * 0.45,
        phase: rng() * Math.PI * 2,
        alphaBase: isBack ? 0.28 : 0.4,
      };
    });
  }

  function updateAmbient(state, dt) {
    for (const fc of state.farClouds) {
      fc.x += fc.speed * dt;
      if (fc.x > WIDTH + 180) fc.x = -180;
    }

    for (const cloud of state.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > WIDTH + 190) cloud.x = -190;
    }

    const gust = Math.sin(state.elapsed * 0.48) * CONFIG.SNOW.windGust;
    for (const flake of state.snowflakes) {
      flake.y += flake.speedY * dt;
      flake.x +=
        (CONFIG.SNOW.windBase +
          gust +
          Math.sin(state.elapsed * flake.swayFreq + flake.phase) * flake.swayAmp) *
        dt;

      if (flake.y > HEIGHT + 14) {
        flake.y = -14;
        flake.x = (flake.x + WIDTH * 1.35) % WIDTH;
      }
      if (flake.x < -16) flake.x = WIDTH + 16;
      else if (flake.x > WIDTH + 16) flake.x = -16;
    }

    for (const wisp of state.windWisps) {
      wisp.x -= (wisp.speed + Math.abs(gust) * 0.8) * dt;
      if (wisp.x + wisp.length < ICEFIELD.x - 40) {
        wisp.x = ICEFIELD.x + ICEFIELD.width + 60 + Math.random() * 120;
      }
    }

    for (const plume of state.peakPlumes) {
      plume.life += plume.speed * dt;
      if (plume.life >= 1) {
        plume.life -= 1;
      }
    }

    // Drift fog banks naturally and gradually thicken visibility loss based on level difficulty
    const fog = state.fog;
    if (fog && fog.banks) {
      const lvl = state.levelConfig;
      const maxDensity = lvl ? lvl.fogMaxDensity : CONFIG.FOG.maxDensity;
      const rampDuration = lvl ? lvl.fogRampDuration : CONFIG.FOG.rampDuration;
      const maxWind = lvl ? lvl.fogWindPush : CONFIG.FOG.maxWindPush;

      if (state.phase === "playing") {
        const progress = Math.min(1, state.runTime / Math.max(10, rampDuration));
        const swell = Math.sin(state.elapsed * 0.32) * 0.03;
        fog.density = Math.max(
          CONFIG.FOG.initialDensity,
          Math.min(
            maxDensity,
            CONFIG.FOG.initialDensity + progress * (maxDensity - CONFIG.FOG.initialDensity) + swell
          )
        );
      } else if (state.phase === "title") {
        fog.density = CONFIG.FOG.initialDensity + Math.sin(state.elapsed * 0.4) * 0.02;
      }

      const norm =
        (fog.density - CONFIG.FOG.initialDensity) /
        Math.max(0.01, CONFIG.FOG.maxDensity - CONFIG.FOG.initialDensity);
      fog.sightRadius =
        CONFIG.FOG.maxSightRadius -
        Math.min(1, norm) * (CONFIG.FOG.maxSightRadius - CONFIG.FOG.minSightRadius);

      if (norm < 0.2) {
        fog.level = 1;
        fog.label = "Clear";
      } else if (norm < 0.42) {
        fog.level = 2;
        fog.label = "Mist";
      } else if (norm < 0.65) {
        fog.level = 3;
        fog.label = "Foggy";
      } else if (norm < 0.85) {
        fog.level = 4;
        fog.label = "Dense";
      } else {
        fog.level = 5;
        fog.label = "Whiteout";
      }

      fog.windForce =
        norm > 0.3 && maxWind > 0
          ? Math.sin(state.elapsed * 0.55) * Math.min(1, (norm - 0.3) * 1.43) * maxWind
          : 0;

      const speedMult = 1 + norm * 1.1;
      for (const bank of fog.banks) {
        bank.x += bank.dir * bank.speed * speedMult * dt;
        if (bank.x - bank.rx > WIDTH + 80) bank.x = -bank.rx - 60;
        else if (bank.x + bank.rx < -80) bank.x = WIDTH + bank.rx + 60;
      }
    }
  }

  function drawPuffyCloud(ctx, x, y, scale, alpha, outline) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Rounded flat-bottomed cartoon cloud silhouette
    ctx.beginPath();
    ctx.moveTo(-58, 12);
    ctx.quadraticCurveTo(-72, 12, -68, -2);
    ctx.quadraticCurveTo(-60, -18, -38, -14);
    ctx.quadraticCurveTo(-28, -34, -2, -28);
    ctx.quadraticCurveTo(22, -38, 38, -16);
    ctx.quadraticCurveTo(64, -18, 66, 2);
    ctx.quadraticCurveTo(68, 12, 52, 12);
    ctx.closePath();

    // Soft cool pastel belly shadow
    ctx.fillStyle = "#d9ecfa";
    ctx.fill();

    // Warm sunlit cream cloud puffs on top
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#fffdf8";
    ctx.beginPath();
    ctx.ellipse(-8, -14, 58, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (outline) {
      ctx.strokeStyle = "rgba(74, 118, 158, 0.28)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawClouds(ctx, state) {
    for (const fc of state.farClouds) {
      drawPuffyCloud(ctx, fc.x, fc.y, fc.scale * 0.85, fc.alpha, false);
    }
    for (const c of state.clouds) {
      drawPuffyCloud(ctx, c.x, c.y, c.scale, c.alpha, true);
    }
  }

  function drawPeakPlumes(ctx, state) {
    ctx.save();
    for (const p of state.peakPlumes) {
      const a = Math.sin(p.life * Math.PI) * 0.36;
      const x = p.ox + p.life * p.driftX;
      const y = p.oy + p.life * p.driftY;
      const rx = p.size * (0.7 + p.life * 1.4);
      const ry = rx * 0.38;
      ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawLanterns(ctx, state) {
    ctx.save();
    for (const lantern of state.lanterns) {
      const pulse = 0.88 + Math.sin(state.elapsed * 3.8 + lantern.phase) * 0.12;
      const lx = lantern.x;
      const ly = lantern.y;

      // Soft warm golden glow illuminating nearby snow
      const glow = ctx.createRadialGradient(lx, ly - 30, 3, lx, ly - 30, 56 * pulse);
      glow.addColorStop(0, "rgba(255, 224, 128, 0.62)");
      glow.addColorStop(0.45, "rgba(255, 200, 102, 0.2)");
      glow.addColorStop(1, "rgba(255, 200, 102, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly - 30, 56 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Cool snow shadow
      ctx.fillStyle = "rgba(44, 82, 114, 0.28)";
      ctx.beginPath();
      ctx.ellipse(lx - 2, ly + 2, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wooden post
      ctx.fillStyle = COLORS.lanternWood;
      ctx.strokeStyle = COLORS.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(lx - 3.2, ly - 26, 6.4, 28, 2);
      ctx.fill();
      ctx.stroke();

      // Cute hooded lantern glass box
      ctx.fillStyle = COLORS.lanternGold;
      ctx.beginPath();
      ctx.roundRect(lx - 7, ly - 38, 14, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.lanternCore;
      ctx.beginPath();
      ctx.arc(lx, ly - 31, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Snow-topped triangular roof cap
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      ctx.moveTo(lx - 10, ly - 37);
      ctx.lineTo(lx, ly - 46);
      ctx.lineTo(lx + 10, ly - 37);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = COLORS.snowHighlight;
      ctx.beginPath();
      ctx.moveTo(lx - 8, ly - 39);
      ctx.quadraticCurveTo(lx, ly - 48, lx + 8, ly - 39);
      ctx.quadraticCurveTo(lx, ly - 41, lx - 8, ly - 39);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWindWisps(ctx, state) {
    ctx.save();
    for (const w of state.windWisps) {
      const wave = Math.sin(state.elapsed * 2.2 + w.phase) * 6;
      const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.length, w.y);
      grad.addColorStop(0, "rgba(255, 255, 255, 0)");
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${w.alpha})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w.x, w.y + wave * 0.4);
      ctx.quadraticCurveTo(w.x + w.length * 0.5, w.y - wave, w.x + w.length, w.y + wave * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawIceGlints(ctx, state) {
    ctx.save();
    for (const glint of state.iceGlints) {
      const pulse = Math.max(0, Math.sin(state.elapsed * glint.speed + glint.phase));
      const strength = Math.pow(pulse, 4);
      if (strength < 0.08) continue;

      const s = glint.size * (0.6 + strength * 0.9);
      ctx.fillStyle = `rgba(255, 255, 255, ${strength * 0.9})`;
      ctx.beginPath();
      ctx.moveTo(glint.x, glint.y - s);
      ctx.quadraticCurveTo(glint.x + s * 0.18, glint.y - s * 0.18, glint.x + s, glint.y);
      ctx.quadraticCurveTo(glint.x + s * 0.18, glint.y + s * 0.18, glint.x, glint.y + s);
      ctx.quadraticCurveTo(glint.x - s * 0.18, glint.y + s * 0.18, glint.x - s, glint.y);
      ctx.quadraticCurveTo(glint.x - s * 0.18, glint.y - s * 0.18, glint.x, glint.y - s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSnowfall(ctx, state) {
    ctx.save();
    for (const flake of state.snowflakes) {
      ctx.fillStyle = `rgba(250, 254, 255, ${flake.alpha})`;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDriftingFog(ctx, state) {
    const fog = state.fog;
    if (!fog || !fog.banks) return;

    const d = Math.max(0, Math.min(1, fog.density));
    const px = state.player.x;
    const py = state.player.y;
    const clearR = fog.sightRadius * 0.36;
    const outerR = Math.max(clearR + 90, fog.sightRadius);

    // 1. Soft radial whiteout blanket centered on the player (preserves close visibility)
    ctx.save();
    const veil = ctx.createRadialGradient(px, py, clearR, px, py, outerR);
    veil.addColorStop(0, `rgba(220, 238, 250, ${(d * 0.08).toFixed(3)})`);
    veil.addColorStop(0.55, `rgba(210, 232, 246, ${(d * 0.42).toFixed(3)})`);
    veil.addColorStop(1, `rgba(196, 222, 240, ${(d * 0.86).toFixed(3)})`);
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // 1b. Subtle rolling horizon haze band tying mountain mist into the foreground fog
    const hazeAlpha = Math.min(0.42, d * 0.52);
    const horizonHaze = ctx.createLinearGradient(0, ICEFIELD.horizonY - 90, 0, ICEFIELD.y + 80);
    horizonHaze.addColorStop(0, `rgba(218, 236, 248, ${(hazeAlpha * 0.25).toFixed(3)})`);
    horizonHaze.addColorStop(0.5, `rgba(214, 234, 247, ${hazeAlpha.toFixed(3)})`);
    horizonHaze.addColorStop(1, "rgba(214, 234, 247, 0)");
    ctx.fillStyle = horizonHaze;
    ctx.fillRect(0, ICEFIELD.horizonY - 90, WIDTH, 200);

    // 2. Billowing drifting cartoon fog clouds sweeping naturally across the icefield
    for (const bank of fog.banks) {
      const bobY = Math.sin(state.elapsed * bank.bobFreq + bank.phase) * bank.bobAmp;
      const distToPlayer = Math.hypot(bank.x - px, bank.y + bobY - py);
      // Part the fog slightly right around the player explorer
      const proximityFade = distToPlayer < fog.sightRadius * 0.55 ? 0.42 + (distToPlayer / (fog.sightRadius * 0.55)) * 0.58 : 1;
      const alpha = Math.min(0.68, bank.alphaBase * (0.28 + d * 1.15) * proximityFade);
      if (alpha < 0.02) continue;

      const grad = ctx.createRadialGradient(bank.x, bank.y + bobY, 12, bank.x, bank.y + bobY, bank.rx);
      grad.addColorStop(0, `rgba(238, 247, 253, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(216, 236, 249, ${(alpha * 0.62).toFixed(3)})`);
      grad.addColorStop(1, "rgba(216, 236, 249, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bank.x, bank.y + bobY, bank.rx, bank.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawIndicatorGlowThroughFog(ctx, state) {
    const fog = state.fog;
    if (!fog || fog.density < 0.14) return;
    // Soft glowing beacons keep key landmarks & hazards partially visible through mist
    const visibility = Math.max(0.24, 1 - fog.density * 0.72);
    ctx.save();
    ctx.globalAlpha = visibility;

    // Warm lanterns shine softly through the fog
    for (const l of state.lanterns || []) {
      const g = ctx.createRadialGradient(l.x, l.y - 30, 2, l.x, l.y - 30, 44);
      g.addColorStop(0, "rgba(255, 224, 120, 0.55)");
      g.addColorStop(1, "rgba(255, 224, 120, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y - 30, 44, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pyrometer assembly status pips glow faintly through rising haze
    for (const asm of state.pyrometers || []) {
      const col =
        asm.thermalStatus === "overheat"
          ? "rgba(255, 92, 77, 0.78)"
          : asm.calibrated
            ? "rgba(51, 217, 130, 0.68)"
            : "rgba(120, 230, 255, 0.52)";
      const g = ctx.createRadialGradient(asm.x, asm.y - 16, 2, asm.x, asm.y - 16, 34);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(asm.x, asm.y - 16, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Kiln hearth glow beacons hint at West/Center/East kiln zones
    for (const k of state.kilns || []) {
      const col =
        k.status === "high"
          ? "rgba(255, 92, 77, 0.72)"
          : k.status === "low"
            ? "rgba(105, 212, 255, 0.55)"
            : "rgba(255, 206, 92, 0.52)";
      const g = ctx.createRadialGradient(k.x, k.y - 6, 3, k.x, k.y - 6, 38);
      g.addColorStop(0, col);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(k.x, k.y - 6, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unlinked color-coded filament plugs softly glimmer so early/mid mist stays readable
    for (const asm of state.pyrometers || []) {
      for (const node of asm.nodes || []) {
        if (node.connected) continue;
        const g = ctx.createRadialGradient(node.x, node.y, 1, node.x, node.y, 19);
        g.addColorStop(0, node.color);
        g.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.save();
        ctx.globalAlpha = visibility * 0.6;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Crevasse warning stakes emit faint red-amber safety markers through light fog
    for (const stake of state.warningStakes || []) {
      ctx.save();
      ctx.globalAlpha = visibility * 0.68;
      ctx.fillStyle = "rgba(255, 92, 77, 0.62)";
      ctx.beginPath();
      ctx.arc(stake.x, stake.y - 20, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  AlpineGame.environment = {
    traceIcefieldPath,
    clampPointToIcefield,
    buildBackdropLayers,
    buildStaticLayer,
    initAmbient,
    updateAmbient,
    drawClouds,
    drawPeakPlumes,
    drawLanterns,
    drawWindWisps,
    drawIceGlints,
    drawSnowfall,
    drawDriftingFog,
    drawIndicatorGlowThroughFog,
  };
})();
