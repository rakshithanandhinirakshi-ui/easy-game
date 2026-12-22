(function () {
  "use strict";

  const AlpineGame = (window.AlpineGame = window.AlpineGame || {});
  const { CONFIG, environment, hazards } = AlpineGame;
  const { ICEFIELD, HAZARDS } = CONFIG;

  function makeBox(source, kind, cx, cy, halfW, halfH, bounce = 0.36) {
    return {
      source,
      kind,
      x: cx,
      y: cy,
      halfW,
      halfH,
      left: cx - halfW,
      right: cx + halfW,
      top: cy - halfH,
      bottom: cy + halfH,
      bounce,
    };
  }

  // Exact foot-aligned sprite bounding box matching drawPlayer()'s drawn boots/torso width
  function getPlayerSpriteBox(player) {
    const cx = player.x;
    const cy = player.y + player.colliderOffsetY + 2;
    return makeBox("player", "player", cx, cy, 15, 10, 0.34);
  }

  // Collect exact sprite-derived AABB colliders for every solid world object
  function getSolidSpriteBoxes(state) {
    const boxes = [];

    // 1. Frosted ice-rock boulders
    for (const b of state.boulders || []) {
      boxes.push(makeBox("boulder", "obstacle", b.x, b.y + b.radius * 0.16, b.radius * 0.86, b.radius * 0.52, 0.44));
    }

    // 2. Interactive alpine props (tailored per sprite width/height)
    for (const prop of state.props || []) {
      if (!prop.solid) continue;
      if (prop.type === "signpost") {
        boxes.push(makeBox(prop.id, "prop", prop.x, prop.y + 4, 11, 8, 0.34));
      } else if (prop.type === "brazier") {
        boxes.push(makeBox(prop.id, "prop", prop.x, prop.y + 4, 16, 10, 0.34));
      } else if (prop.type === "snowman") {
        boxes.push(makeBox(prop.id, "prop", prop.x, prop.y + 4, 18, 11, 0.36));
      } else if (prop.type === "chest") {
        boxes.push(makeBox(prop.id, "prop", prop.x, prop.y + 4, 21, 11, 0.34));
      } else {
        boxes.push(makeBox(prop.id, "prop", prop.x, prop.y + 4, prop.radius, prop.radius * 0.65, 0.34));
      }
    }

    // 3. Pyrometer bridge assembly consoles (variant-matched solid footprints)
    for (const asm of state.pyrometers || []) {
      const halfW = asm.variant === "coil" || asm.variant === "beacon" ? 19 : 17;
      const halfH = 11;
      boxes.push(makeBox(asm.id, "assembly", asm.x, asm.y + 4, halfW, halfH, 0.38));
    }

    // 4. Controllable brick kiln domes
    for (const kiln of state.kilns || []) {
      boxes.push(makeBox(kiln.id, "kiln", kiln.x, kiln.y + 5, 22, 12, 0.36));
    }

    // 5. Bridge structural corner posts & stone arch parapets (open walkways, solid rails/bollards)
    for (const br of state.bridges || []) {
      if (br.type === "plank") {
        // 4 sturdy timber anchor posts at corners of the plank deck
        const pxOff = br.halfLength - 4;
        const pyOff = br.halfHeight - 1;
        boxes.push(makeBox(`${br.id}_post_nw`, "bridge_post", br.cx - pxOff, br.cy - pyOff, 6, 5, 0.3));
        boxes.push(makeBox(`${br.id}_post_ne`, "bridge_post", br.cx + pxOff, br.cy - pyOff, 6, 5, 0.3));
        boxes.push(makeBox(`${br.id}_post_sw`, "bridge_post", br.cx - pxOff, br.cy + pyOff, 6, 5, 0.3));
        boxes.push(makeBox(`${br.id}_post_se`, "bridge_post", br.cx + pxOff, br.cy + pyOff, 6, 5, 0.3));
      } else if (br.type === "stone_arch") {
        // Solid stone parapet rails along north & south edges of the arch bridge (keeps player centered over chasm)
        boxes.push(makeBox(`${br.id}_rail_n`, "bridge_rail", br.cx, br.cy - br.halfHeight + 2, br.halfLength - 6, 4.5, 0.25));
        boxes.push(makeBox(`${br.id}_rail_s`, "bridge_rail", br.cx, br.cy + br.halfHeight - 2, br.halfLength - 6, 4.5, 0.25));
      } else if (br.type === "rope") {
        // Striped hazard anchor pylons at rope bridge corners (open sides remain risky!)
        const pxOff = br.halfLength - 2;
        const pyOff = br.halfHeight - 1;
        boxes.push(makeBox(`${br.id}_pylon_nw`, "bridge_post", br.cx - pxOff, br.cy - pyOff, 5.5, 4.5, 0.3));
        boxes.push(makeBox(`${br.id}_pylon_ne`, "bridge_post", br.cx + pxOff, br.cy - pyOff, 5.5, 4.5, 0.3));
        boxes.push(makeBox(`${br.id}_pylon_sw`, "bridge_post", br.cx - pxOff, br.cy + pyOff, 5.5, 4.5, 0.3));
        boxes.push(makeBox(`${br.id}_pylon_se`, "bridge_post", br.cx + pxOff, br.cy + pyOff, 5.5, 4.5, 0.3));
      }
    }

    return boxes;
  }

  function aabbOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  // Computes exact Minimum Translation Vector (MTV) to separate two overlapping sprite AABBs
  function getAabbMtv(mover, solid) {
    const dx = mover.x - solid.x;
    const px = mover.halfW + solid.halfW - Math.abs(dx);
    if (px <= 0) return null;

    const dy = mover.y - solid.y;
    const py = mover.halfH + solid.halfH - Math.abs(dy);
    if (py <= 0) return null;

    if (px < py) {
      const sx = dx < 0 ? -1 : 1;
      return {
        nx: sx,
        ny: 0,
        depth: px,
        impactX: sx < 0 ? solid.left : solid.right,
        impactY: Math.max(solid.top, Math.min(solid.bottom, mover.y)),
      };
    }

    const sy = dy < 0 ? -1 : 1;
    return {
      nx: 0,
      ny: sy,
      depth: py,
      impactX: Math.max(solid.left, Math.min(solid.right, mover.x)),
      impactY: sy < 0 ? solid.top : solid.bottom,
    };
  }

  function getBridgeDeckBox(bridge, grace = HAZARDS.bridgeEdgeGrace) {
    return makeBox(
      bridge.id,
      "bridge_deck",
      bridge.cx,
      bridge.cy,
      bridge.halfLength + grace,
      bridge.halfHeight + grace,
      0
    );
  }

  // Evaluate bridge support + crevasse fall using player sprite footprint
  function checkGroundAndFall(state, player) {
    const pBox = getPlayerSpriteBox(player);
    let supportedBridge = null;
    let overCrevasse = false;
    let fallCrevasse = null;
    let minEdgeDist = Infinity;
    let nearestEdge = null;

    for (const bridge of state.bridges || []) {
      const deck = getBridgeDeckBox(bridge, HAZARDS.bridgeEdgeGrace);
      // Player center must be safely over the bridge deck box (or solidly overlapping most of the deck)
      if (
        pBox.x >= deck.left &&
        pBox.x <= deck.right &&
        pBox.y >= deck.top &&
        pBox.y <= deck.bottom
      ) {
        supportedBridge = bridge;
        break;
      }
    }

    for (const crevasse of state.crevasses || []) {
      const b = hazards.getCrevasseBoundsAtY(crevasse, pBox.y);
      const innerLeft = b.left + HAZARDS.crevasseEdgeGrace;
      const innerRight = b.right - HAZARDS.crevasseEdgeGrace;

      if (pBox.x > innerLeft && pBox.x < innerRight) {
        overCrevasse = true;
        fallCrevasse = crevasse;
      }

      const dLeft = Math.abs(pBox.x - b.left);
      const dRight = Math.abs(pBox.x - b.right);
      if (dLeft < minEdgeDist) {
        minEdgeDist = dLeft;
        nearestEdge = { x: b.left, y: pBox.y };
      }
      if (dRight < minEdgeDist) {
        minEdgeDist = dRight;
        nearestEdge = { x: b.right, y: pBox.y };
      }
    }

    let dangerProximity = 0;
    if (supportedBridge) {
      const railDist = supportedBridge.halfHeight - Math.abs(pBox.y - supportedBridge.cy);
      if (railDist < 7 && (supportedBridge.type === "narrow_ice" || supportedBridge.type === "rope")) {
        dangerProximity = Math.max(0, 1 - railDist / 7) * 0.55;
      }
    } else if (minEdgeDist < HAZARDS.warningRange) {
      dangerProximity = 1 - minEdgeDist / HAZARDS.warningRange;
    }

    return {
      playerBox: pBox,
      onBridge: supportedBridge,
      overCrevasse: overCrevasse && !supportedBridge,
      crevasse: fallCrevasse,
      dangerProximity: Math.max(0, Math.min(1, dangerProximity)),
      nearestEdge,
    };
  }

  function clampPlayerSpriteToIcefield(player) {
    const pBox = getPlayerSpriteBox(player);
    const bound = environment.clampPointToIcefield(pBox.x, pBox.y, Math.max(pBox.halfW, pBox.halfH) + 6);
    const minTopY = ICEFIELD.y + pBox.halfH + 14;

    let hit = bound.hit;
    let nx = bound.nx;
    let ny = bound.ny;
    let cx = bound.x;
    let cy = bound.y;

    if (cy < minTopY) {
      cy = minTopY;
      hit = true;
      nx = 0;
      ny = 1;
    }

    if (hit) {
      player.x = cx;
      player.y = cy - player.colliderOffsetY - 2;
    }

    return { hit, nx, ny, x: cx, y: cy };
  }

  // Multi-pass sprite-based collision resolver preventing pass-through on any obstacle/assembly/bridge post
  function resolveSpriteCollisions(state, onImpact) {
    const player = state.player;
    const boxes = getSolidSpriteBoxes(state);
    const hits = [];
    player.lastCollision = null;

    for (let pass = 0; pass < CONFIG.PLAYER.collisionPasses; pass += 1) {
      for (const solid of boxes) {
        const pBox = getPlayerSpriteBox(player);
        const mtv = getAabbMtv(pBox, solid);
        if (!mtv) continue;

        // Push player cleanly outside the solid sprite box along shallowest axis
        player.x += mtv.nx * mtv.depth;
        player.y += mtv.ny * mtv.depth;

        if (pass === 0) {
          const hitInfo = {
            source: solid.source,
            kind: solid.kind,
            nx: mtv.nx,
            ny: mtv.ny,
            depth: mtv.depth,
            x: mtv.impactX,
            y: mtv.impactY,
            bounce: solid.bounce,
          };
          hits.push(hitInfo);
          player.lastCollision = hitInfo;
          if (onImpact) onImpact(hitInfo);
        }
      }

      const bound = clampPlayerSpriteToIcefield(player);
      if (bound.hit && pass === 0) {
        const hitInfo = {
          source: "boundary",
          kind: "boundary",
          nx: bound.nx,
          ny: bound.ny,
          depth: 0,
          x: bound.x - bound.nx * 14,
          y: bound.y - bound.ny * 10,
          bounce: CONFIG.PLAYER.bounceDamping,
        };
        hits.push(hitInfo);
        player.lastCollision = hitInfo;
        if (onImpact) onImpact(hitInfo);
      }
    }

    return hits;
  }

  function checkHazardOverlaps(state, player) {
    const pBox = getPlayerSpriteBox(player);
    const surf = hazards.getSurfaceModifiers(state, pBox.x, pBox.y);
    return {
      playerBox: pBox,
      onIcePatch: surf.onIcePatch,
      inSlush: surf.inSlush,
      slideX: surf.slideX,
      slideY: surf.slideY,
    };
  }

  // Optional clean debug overlay (toggle with C) showing exact sprite collision boxes
  function drawDebugHitboxes(ctx, state) {
    if (!state.showHitboxes) return;

    ctx.save();
    // Solid sprite boxes (amber/red outlines)
    for (const box of getSolidSpriteBoxes(state)) {
      ctx.strokeStyle =
        box.kind === "assembly"
          ? "#ffd13b"
          : box.kind === "bridge_post" || box.kind === "bridge_rail"
            ? "#ff9b42"
            : box.kind === "kiln"
              ? "#ff5c4d"
              : "#4de8ff";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(box.left, box.top, box.halfW * 2, box.halfH * 2);
    }

    // Bridge walkable deck boxes (green dashed)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#33d982";
    ctx.lineWidth = 1.6;
    for (const br of state.bridges || []) {
      const deck = getBridgeDeckBox(br, HAZARDS.bridgeEdgeGrace);
      ctx.strokeRect(deck.left, deck.top, deck.halfW * 2, deck.halfH * 2);
    }
    ctx.restore();

    // Player sprite footprint box (bright white)
    const pBox = getPlayerSpriteBox(state.player);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.strokeRect(pBox.left, pBox.top, pBox.halfW * 2, pBox.halfH * 2);
    ctx.restore();
  }

  AlpineGame.collision = {
    makeBox,
    getPlayerSpriteBox,
    getSolidSpriteBoxes,
    getBridgeDeckBox,
    aabbOverlap,
    getAabbMtv,
    checkGroundAndFall,
    checkHazardOverlaps,
    resolveSpriteCollisions,
    drawDebugHitboxes,
  };
})();
