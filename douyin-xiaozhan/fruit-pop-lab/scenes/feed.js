import {
  GRID_W, GRID_H, FRUIT_SPARK_PALETTES, COMBO_WINDOW_MS,
  createBoard, findGroup, refill, ensureMove, calcGain,
} from '../fruit-core.js';
import {
  THEME, easeOutCubic, roundRectPath, drawWarmBackdrop,
  drawBoardTray, drawTile, drawCapsuleButton,
} from '../fruit-art.js';

function hitRect(p, r) {
  return !!r && p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
}

export function createScene() {
  let app = null;
  let cells = createBoard();
  let score = 0;
  let combo = 0;
  let elapsedMs = 0;
  let lastPopMs = -99999;
  let message = '点按2个及以上相邻同款水果试玩';
  let pressedTile = -1;
  let ctaPressed = false;
  let activePointerId = null;

  const sparks = [];
  const floaters = [];

  // 布局缓存
  let titleBand = null;
  let hudRect = null;
  let boardRect = null;
  let cellSize = 0;
  let cellGap = 7;
  let boardPad = 12;
  let msgY = 0;
  let ctaRect = null;

  function layout() {
    if (!app || !app.box) return;
    const b = app.box;
    const bw = b.right - b.left;
    const bh = b.bottom - b.top;

    const topPad = Math.max(10, Math.min(20, bh * 0.016));
    const titleH = Math.max(70, Math.min(90, bh * 0.088));
    const hudH = Math.max(66, Math.min(80, bh * 0.078));
    const msgH = 38;
    const ctaH = 92;
    const gapSm = Math.max(10, Math.min(16, bh * 0.014));

    titleBand = { left: b.left, top: b.top + topPad, right: b.right, bottom: b.top + topPad + titleH };
    const hudTop = titleBand.bottom + gapSm * 0.7;
    hudRect = { left: b.left, top: hudTop, right: b.right, bottom: hudTop + hudH };

    const ctaCenterY = b.bottom - ctaH / 2 - Math.max(8, gapSm);
    const hb = app.placeCenteredHitbox({
      preferredY: ctaCenterY,
      width: Math.min(bw, 460),
      height: ctaH,
    });
    ctaRect = hb
      ? { left: hb.x, top: hb.y, right: hb.x + hb.width, bottom: hb.y + hb.height }
      : { left: b.left + (bw - Math.min(bw, 420)) / 2, top: ctaCenterY - ctaH / 2, right: b.right - (bw - Math.min(bw, 420)) / 2, bottom: ctaCenterY + ctaH / 2 };

    const availTop = hudRect.bottom + gapSm;
    const availBottom = ctaRect.top - msgH - gapSm;
    const availH = Math.max(200, availBottom - availTop);

    boardPad = 12;
    cellGap = 7;
    const maxW = bw - boardPad * 2 - cellGap * (GRID_W - 1);
    const maxH = availH - boardPad * 2 - cellGap * (GRID_H - 1);
    cellSize = Math.max(26, Math.floor(Math.min(maxW / GRID_W, maxH / GRID_H)));

    const actualW = cellSize * GRID_W + cellGap * (GRID_W - 1) + boardPad * 2;
    const actualH = cellSize * GRID_H + cellGap * (GRID_H - 1) + boardPad * 2;
    const bx = b.left + (bw - actualW) / 2;
    const by = availTop + Math.max(0, (availH - actualH) / 2);

    boardRect = { left: bx, top: by, right: bx + actualW, bottom: by + actualH };
    hudRect.left = boardRect.left;
    hudRect.right = boardRect.right;
    msgY = boardRect.bottom + Math.max(22, (ctaRect.top - boardRect.bottom) / 2);
  }

  function tileRect(i) {
    const x = i % GRID_W;
    const y = Math.floor(i / GRID_W);
    const tx = boardRect.left + boardPad + x * (cellSize + cellGap);
    const ty = boardRect.top + boardPad + y * (cellSize + cellGap);
    return { x: tx, y: ty, w: cellSize, h: cellSize };
  }

  function hitTile(p) {
    if (!boardRect || !hitRect(p, boardRect)) return -1;
    const rx = p.x - (boardRect.left + boardPad);
    const ry = p.y - (boardRect.top + boardPad);
    if (rx < 0 || ry < 0) return -1;
    const step = cellSize + cellGap;
    const col = Math.floor(rx / step);
    const row = Math.floor(ry / step);
    if (col < 0 || col >= GRID_W || row < 0 || row >= GRID_H) return -1;
    if (rx - col * step > cellSize || ry - row * step > cellSize) return -1;
    return row * GRID_W + col;
  }

  function spawnBurst(i, fruitType, gained, comboNum) {
    const r = tileRect(i);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const reduced = !!(app && app.reducedMotion);
    if (!reduced) {
      const palette = FRUIT_SPARK_PALETTES[fruitType] || FRUIT_SPARK_PALETTES[0];
      for (let k = 0; k < 14; k++) {
        const ang = (k * Math.PI * 2) / 14 + (Math.random() - 0.5) * 0.28;
        const spd = 135 + Math.random() * 195;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          r: 4 + Math.random() * 4.5,
          color: palette[k % palette.length],
          life: 0,
          maxLife: 0.42 + Math.random() * 0.18,
        });
      }
    }
    const mult = Math.min(comboNum, 5);
    const prefix = comboNum >= 2 ? (mult >= 5 ? '5x满倍 ' : comboNum + '连击 ') : '';
    floaters.push({
      x: cx,
      y: cy,
      startY: cy,
      text: prefix + '+' + gained,
      isCombo: comboNum >= 2,
      life: 0,
      maxLife: 0.72,
    });
  }

  function popTile(i) {
    const g = findGroup(cells, i);
    if (g.length < 2) {
      message = '请点击2个及以上相邻同款水果';
      return;
    }
    const fruitType = cells[i];
    combo = elapsedMs - lastPopMs < COMBO_WINDOW_MS ? combo + 1 : 1;
    lastPopMs = elapsedMs;
    const gained = calcGain(g.length, combo);
    score += gained;
    app.store.recordBest(score);
    app.sound?.playPop(combo);
    app.vibrate();

    for (let k = 0; k < g.length; k++) cells[g[k]] = -1;
    refill(cells);
    ensureMove(cells);
    spawnBurst(i, fruitType, gained, combo);

    const mult = Math.min(combo, 5);
    if (combo >= 2) {
      message = combo + '连击（' + (mult >= 5 ? '5x 满倍' : mult + '倍') + '）+' + gained + ' 分';
    } else if (g.length >= 5) {
      message = '痛快爆汁！+' + gained + ' 分';
    } else {
      message = '消除成功 +' + gained + ' 分';
    }
  }

  function syncDebug() {
    globalThis.__fruitPopDebug = {
      scene: 'feed',
      score,
      best: app ? app.store.best : 0,
      combo,
      reducedMotion: !!(app && app.reducedMotion),
      sparksCount: sparks.length,
      message,
      boardRect,
      ctaRect,
      cells: cells.slice(),
    };
  }

  return {
    mount(nextApp) {
      app = nextApp;
      pressedTile = -1;
      ctaPressed = false;
      activePointerId = null;
      layout();
      syncDebug();
    },
    unmount() {
      pressedTile = -1;
      ctaPressed = false;
      activePointerId = null;
    },
    onLayout() {
      layout();
      syncDebug();
    },
    cancelPress() {
      pressedTile = -1;
      ctaPressed = false;
      activePointerId = null;
    },
    onPointer(type, point, e) {
      const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
      if (type === 'pointerdown') {
        activePointerId = pid;
        if (hitRect(point, ctaRect)) {
          ctaPressed = true;
          pressedTile = -1;
          app.invalidate();
          return null;
        }
        const ti = hitTile(point);
        pressedTile = ti;
        ctaPressed = false;
        app.invalidate();
        return null;
      }
      if (activePointerId !== null && pid !== activePointerId) return null;
      if (type === 'pointermove') {
        if (ctaPressed && !hitRect(point, ctaRect)) ctaPressed = false;
        if (pressedTile >= 0 && hitTile(point) !== pressedTile) pressedTile = -1;
        return null;
      }
      if (type === 'pointercancel') {
        this.cancelPress();
        return null;
      }
      if (type === 'pointerup') {
        activePointerId = null;
        if (ctaPressed && hitRect(point, ctaRect)) {
          ctaPressed = false;
          app.vibrate();
          return 'enter-detail';
        }
        const ti = pressedTile;
        pressedTile = -1;
        ctaPressed = false;
        if (ti >= 0 && hitTile(point) === ti) {
          popTile(ti);
          syncDebug();
        }
        app.invalidate();
        return null;
      }
      return null;
    },
    update(dt) {
      elapsedMs += dt * 1000;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.94;
        s.vy += 380 * dt;
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          floaters.splice(i, 1);
          continue;
        }
        if (!(app && app.reducedMotion)) {
          const t = easeOutCubic(f.life / f.maxLife);
          f.y = f.startY - 62 * t;
        }
      }
      return sparks.length > 0 || floaters.length > 0;
    },
    render(ctx) {
      if (!app) return;
      drawWarmBackdrop(ctx, app.canvas.width, app.canvas.height);

      if (!app.box || !boardRect) return;
      app.applyDesignTransform(ctx);

      const font = app.font;
      const reduced = !!app.reducedMotion;
      const cx = (titleBand.left + titleBand.right) / 2;

      // 标题与副标题（墨褐主字 + 可可棕次级字）
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = THEME.inkPrimary;
      app.drawFittedText(ctx, '水果爆爆乐', cx, titleBand.top + (titleBand.bottom - titleBand.top) * 0.34, titleBand.right - titleBand.left - 16, 48, {
        fontSize: 44,
        minFontSize: 28,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });
      ctx.fillStyle = THEME.inkSecondary;
      app.drawFittedText(ctx, '点按相邻同款水果，连击爆分', cx, titleBand.top + (titleBand.bottom - titleBand.top) * 0.82, titleBand.right - titleBand.left - 16, 28, {
        fontSize: 22,
        minFontSize: 15,
        maxLines: 1,
        fontWeight: '500',
        fontFamily: font,
      });

      // 轻量单条统计栏（去重卡片嵌套）
      const hw = hudRect.right - hudRect.left;
      const hh = hudRect.bottom - hudRect.top;
      roundRectPath(ctx, hudRect.left, hudRect.top, hw, hh, 20);
      ctx.fillStyle = THEME.hudBg;
      ctx.fill();
      ctx.strokeStyle = THEME.hudBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 中间发丝分隔线
      ctx.strokeStyle = THEME.hudDivider;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hudRect.left + hw / 2, hudRect.top + 14);
      ctx.lineTo(hudRect.left + hw / 2, hudRect.bottom - 14);
      ctx.stroke();

      const stats = [
        { label: '试玩得分', value: String(score), color: THEME.signalPrimary },
        { label: '历史最高', value: String(app.store.best), color: THEME.inkPrimary },
      ];
      for (let i = 0; i < stats.length; i++) {
        const sx = hudRect.left + (i + 0.5) * (hw / 2);
        ctx.fillStyle = THEME.inkSecondary;
        ctx.font = '500 20px ' + font;
        ctx.fillText(stats[i].label, sx, hudRect.top + hh * 0.3);
        ctx.fillStyle = stats[i].color;
        ctx.font = '700 32px ' + font;
        ctx.fillText(stats[i].value, sx, hudRect.top + hh * 0.72);
      }

      // 奶油瓷质棋盘托盘
      drawBoardTray(ctx, boardRect);

      // 48 个手工水果格
      for (let i = 0; i < cells.length; i++) {
        const r = tileRect(i);
        drawTile(ctx, r.x, r.y, r.w, cells[i], {
          pressed: pressedTile === i,
          reducedMotion: reduced,
        });
      }

      // 果汁粒子与 ease-out 飘字
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const a = Math.max(0, 1 - s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.45 + 0.55 * a), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < floaters.length; i++) {
        const f = floaters[i];
        const progress = f.life / f.maxLife;
        const a = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '700 30px ' + font;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#FFFDF9';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.isCombo ? THEME.signalPrimary : THEME.inkPrimary;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 底部状态提示
      const comboActive = combo >= 2 && (elapsedMs - lastPopMs < COMBO_WINDOW_MS);
      ctx.fillStyle = comboActive ? THEME.signalPrimary : THEME.inkSecondary;
      app.drawFittedText(ctx, message, cx, msgY, app.box.right - app.box.left - 16, 34, {
        fontSize: 24,
        minFontSize: 16,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });

      // 主按钮：进入 60 秒挑战
      drawCapsuleButton(ctx, app, ctaRect, '进入 60 秒挑战', {
        primary: true,
        pressed: ctaPressed,
        reducedMotion: reduced,
        fontSize: 30,
        minFontSize: 20,
      });
    },
  };
}
