import {
  GRID_W, GRID_H, FRUIT_COLORS, COMBO_WINDOW_MS,
  createBoard, findGroup, refill, ensureMove, calcGain,
} from '../fruit-core.js';
import { roundRectPath, drawTile } from '../fruit-art.js';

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
  let message = '点按2个及以上相邻同款水果试玩！';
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
  let cellGap = 6;
  let boardPad = 10;
  let msgY = 0;
  let ctaRect = null;

  function layout() {
    if (!app || !app.box) return;
    const b = app.box;
    const bw = b.right - b.left;
    const bh = b.bottom - b.top;

    const topPad = Math.max(8, Math.min(18, bh * 0.015));
    const titleH = Math.max(66, Math.min(88, bh * 0.085));
    const hudH = Math.max(68, Math.min(84, bh * 0.08));
    const msgH = 38;
    const ctaH = 92;
    const gapSm = Math.max(8, Math.min(14, bh * 0.012));

    titleBand = { left: b.left, top: b.top + topPad, right: b.right, bottom: b.top + topPad + titleH };
    const hudTop = titleBand.bottom + gapSm;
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

    boardPad = 10;
    cellGap = 6;
    const maxW = bw - boardPad * 2 - cellGap * (GRID_W - 1);
    const maxH = availH - boardPad * 2 - cellGap * (GRID_H - 1);
    cellSize = Math.max(26, Math.floor(Math.min(maxW / GRID_W, maxH / GRID_H)));

    const actualW = cellSize * GRID_W + cellGap * (GRID_W - 1) + boardPad * 2;
    const actualH = cellSize * GRID_H + cellGap * (GRID_H - 1) + boardPad * 2;
    const bx = b.left + (bw - actualW) / 2;
    const by = availTop + Math.max(0, (availH - actualH) / 2);

    boardRect = { left: bx, top: by, right: bx + actualW, bottom: by + actualH };
    msgY = boardRect.bottom + Math.max(20, (ctaRect.top - boardRect.bottom) / 2);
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
    const baseColor = FRUIT_COLORS[fruitType] || '#ffd76d';
    const palette = [baseColor, '#ffd76d', '#ffffff', '#95f2a4'];
    for (let k = 0; k < 12; k++) {
      const ang = (k * Math.PI * 2) / 12 + (Math.random() - 0.5) * 0.3;
      const spd = 110 + Math.random() * 190;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 4 + Math.random() * 4,
        color: palette[k % palette.length],
        life: 0,
        maxLife: 0.45 + Math.random() * 0.2,
      });
    }
    floaters.push({
      x: cx,
      y: cy,
      text: (comboNum >= 2 ? '连击×' + comboNum + ' ' : '') + '+' + gained,
      life: 0,
      maxLife: 0.75,
    });
  }

  function popTile(i) {
    const g = findGroup(cells, i);
    if (g.length < 2) {
      message = '请点击2个及以上相邻同款水果！';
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

    if (combo > 1) {
      message = '连击×' + combo + '！+' + gained + ' 分';
    } else if (g.length >= 5) {
      message = '痛快爆破！+' + gained + ' 分';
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
        s.vy += 320 * dt;
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          floaters.splice(i, 1);
          continue;
        }
        f.y -= 68 * dt;
      }
      return sparks.length > 0 || floaters.length > 0;
    },
    render(ctx) {
      if (!app) return;
      // 全屏渐变背景
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#11192e';
      ctx.fillRect(0, 0, app.canvas.width, app.canvas.height);
      ctx.fillStyle = 'rgba(49, 78, 138, 0.34)';
      ctx.beginPath();
      ctx.arc(app.canvas.width * 0.24, app.canvas.height * 0.12, app.canvas.width * 0.72, 0, Math.PI * 2);
      ctx.fill();

      if (!app.box || !boardRect) return;
      app.applyDesignTransform(ctx);

      const font = app.font;
      // 标题
      const cx = (titleBand.left + titleBand.right) / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      app.drawFittedText(ctx, '水果爆爆乐', cx, titleBand.top + (titleBand.bottom - titleBand.top) * 0.34, titleBand.right - titleBand.left - 16, 48, {
        fontSize: 42,
        minFontSize: 26,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });
      ctx.fillStyle = '#c8d4ee';
      app.drawFittedText(ctx, '点按相邻同款水果，连击爆分！', cx, titleBand.top + (titleBand.bottom - titleBand.top) * 0.82, titleBand.right - titleBand.left - 16, 30, {
        fontSize: 22,
        minFontSize: 15,
        maxLines: 1,
        fontWeight: '500',
        fontFamily: font,
      });

      // 试玩得分 / 历史最高
      const cardGap = 12;
      const cardW = (hudRect.right - hudRect.left - cardGap) / 2;
      const cardH = hudRect.bottom - hudRect.top;
      const stats = [
        { label: '试玩得分', value: String(score), color: '#ffd76d' },
        { label: '历史最高', value: String(app.store.best), color: '#9cf6b5' },
      ];
      for (let i = 0; i < stats.length; i++) {
        const sx = hudRect.left + i * (cardW + cardGap);
        roundRectPath(ctx, sx, hudRect.top, cardW, cardH, 16);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#b9c8e8';
        ctx.font = '500 20px ' + font;
        ctx.fillText(stats[i].label, sx + cardW / 2, hudRect.top + cardH * 0.3);
        ctx.fillStyle = stats[i].color;
        ctx.font = '700 32px ' + font;
        ctx.fillText(stats[i].value, sx + cardW / 2, hudRect.top + cardH * 0.72);
      }

      // 棋盘底板
      roundRectPath(ctx, boardRect.left, boardRect.top, boardRect.right - boardRect.left, boardRect.bottom - boardRect.top, 22);
      ctx.fillStyle = '#0a1023';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // 48 个水果格
      for (let i = 0; i < cells.length; i++) {
        const r = tileRect(i);
        drawTile(ctx, r.x, r.y, r.w, cells[i], { pressed: pressedTile === i });
      }

      // 粒子与飘字
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i];
        const a = Math.max(0, 1 - s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < floaters.length; i++) {
        const f = floaters[i];
        const a = Math.max(0, 1 - f.life / f.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.font = '700 30px ' + font;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#141b30';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = '#ffe57f';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 提示文案
      ctx.fillStyle = '#ffe9a4';
      app.drawFittedText(ctx, message, cx, msgY, app.box.right - app.box.left - 16, 34, {
        fontSize: 24,
        minFontSize: 16,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });

      // 自绘详情入口按钮「进入60秒挑战」
      const cr = ctaRect;
      const cw = cr.right - cr.left;
      const ch = cr.bottom - cr.top;
      ctx.save();
      if (ctaPressed) {
        ctx.translate(cr.left + cw / 2, cr.top + ch / 2);
        ctx.scale(0.96, 0.96);
        ctx.translate(-(cr.left + cw / 2), -(cr.top + ch / 2));
      }
      roundRectPath(ctx, cr.left, cr.top, cw, ch, ch / 2);
      ctx.fillStyle = '#ffb838';
      ctx.fill();
      roundRectPath(ctx, cr.left + 8, cr.top + 4, cw - 16, ch * 0.42, ch / 3);
      ctx.fillStyle = '#ffe066';
      ctx.fill();
      ctx.strokeStyle = '#fff5cc';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#1b1e2e';
      app.drawFittedText(ctx, '进入60秒挑战', cr.left + cw / 2, cr.top + ch / 2, cw - 36, ch - 16, {
        fontSize: 32,
        minFontSize: 20,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });
      ctx.restore();
    },
  };
}
