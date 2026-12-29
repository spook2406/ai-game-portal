import {
  GRID_W, GRID_H, FRUIT_COLORS, DURATION_SEC, SHUFFLE_COST, COMBO_WINDOW_MS,
  createBoard, findGroup, refill, reshuffle, ensureMove, calcGain,
} from '../fruit-core.js';
import { roundRectPath, drawTile } from '../fruit-art.js';

let gameConfig = {
  durationSec: DURATION_SEC,
  shuffleCost: SHUFFLE_COST,
  comboWindowMs: COMBO_WINDOW_MS,
};

export async function prepareScene() {
  try {
    const res = await fetch('detail/assets/config.json');
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.durationSec === 'number') gameConfig.durationSec = data.durationSec;
      if (data && typeof data.shuffleCost === 'number') gameConfig.shuffleCost = data.shuffleCost;
      if (data && typeof data.comboWindowMs === 'number') gameConfig.comboWindowMs = data.comboWindowMs;
    }
  } catch (_) {}
}

function hitRect(p, r) {
  return !!r && p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
}

export function createScene() {
  let app = null;
  let cells = createBoard();
  let score = 0;
  let timeLeft = gameConfig.durationSec;
  let elapsedPlayMs = 0;
  let playing = false;
  let ended = false;
  let isNewBest = false;
  let combo = 0;
  let lastPopPlayMs = -99999;
  let message = '点击「开始挑战」开启60秒消除！';
  let pausedByLifecycle = false;

  let pressedTile = -1;
  let pressedBtn = '';
  let activePointerId = null;

  const sparks = [];
  const floaters = [];

  // 布局区域
  let titleBand = null;
  let hudRect = null;
  let barRect = null;
  let boardRect = null;
  let cellSize = 0;
  let cellGap = 6;
  let boardPad = 10;
  let msgY = 0;
  let btnStart = null;
  let btnShuffle = null;
  let btnSound = null;
  let modalRect = null;
  let modalBtnRect = null;

  function layout() {
    if (!app || !app.box) return;
    const b = app.box;
    const bw = b.right - b.left;
    const bh = b.bottom - b.top;

    const topPad = Math.max(8, Math.min(18, bh * 0.015));
    const titleH = Math.max(54, Math.min(72, bh * 0.065));
    const hudH = Math.max(76, Math.min(92, bh * 0.085));
    const barH = 14;
    const msgH = 42;
    const btnH = 88;
    const gap = Math.max(10, Math.min(16, bh * 0.014));

    titleBand = { left: b.left, top: b.top + topPad, right: b.right, bottom: b.top + topPad + titleH };
    const hudTop = titleBand.bottom + gap * 0.7;
    hudRect = { left: b.left, top: hudTop, right: b.right, bottom: hudTop + hudH };

    const barTop = hudRect.bottom + gap * 0.8;
    barRect = { left: b.left, top: barTop, right: b.right, bottom: barTop + barH };

    const btnTop = b.bottom - btnH - Math.max(8, gap * 0.8);
    const btnGap = 10;
    const availBtnW = bw - btnGap * 2;
    const wStart = Math.floor(availBtnW * 0.38);
    const wShuffle = Math.floor(availBtnW * 0.33);
    const wSound = availBtnW - wStart - wShuffle;

    btnStart = { left: b.left, top: btnTop, right: b.left + wStart, bottom: btnTop + btnH };
    btnShuffle = { left: btnStart.right + btnGap, top: btnTop, right: btnStart.right + btnGap + wShuffle, bottom: btnTop + btnH };
    btnSound = { left: btnShuffle.right + btnGap, top: btnTop, right: b.right, bottom: btnTop + btnH };

    const availTop = barRect.bottom + gap;
    const availBottom = btnTop - msgH - gap * 0.8;
    const availH = Math.max(220, availBottom - availTop);

    boardPad = 10;
    cellGap = 6;
    const maxW = bw - boardPad * 2 - cellGap * (GRID_W - 1);
    const maxH = availH - boardPad * 2 - cellGap * (GRID_H - 1);
    cellSize = Math.max(28, Math.floor(Math.min(maxW / GRID_W, maxH / GRID_H)));

    const actualW = cellSize * GRID_W + cellGap * (GRID_W - 1) + boardPad * 2;
    const actualH = cellSize * GRID_H + cellGap * (GRID_H - 1) + boardPad * 2;
    const bx = b.left + (bw - actualW) / 2;
    const by = availTop + Math.max(0, (availH - actualH) / 2);

    boardRect = { left: bx, top: by, right: bx + actualW, bottom: by + actualH };
    barRect.left = boardRect.left;
    barRect.right = boardRect.right;
    msgY = boardRect.bottom + Math.max(22, (btnTop - boardRect.bottom) / 2);

    const mw = Math.min(bw - 24, 480);
    const mh = 340;
    const mx = b.left + (bw - mw) / 2;
    const my = boardRect.top + (actualH - mh) / 2;
    modalRect = { left: mx, top: my, right: mx + mw, bottom: my + mh };
    modalBtnRect = {
      left: mx + 44,
      top: modalRect.bottom - 106,
      right: modalRect.right - 44,
      bottom: modalRect.bottom - 18,
    };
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
      const spd = 120 + Math.random() * 200;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 4 + Math.random() * 4.5,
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
      maxLife: 0.78,
    });
  }

  function startRound() {
    score = 0;
    timeLeft = gameConfig.durationSec;
    elapsedPlayMs = 0;
    combo = 0;
    lastPopPlayMs = -99999;
    playing = true;
    ended = false;
    isNewBest = false;
    pausedByLifecycle = false;
    cells = createBoard();
    sparks.length = 0;
    floaters.length = 0;
    message = '开始！快点按相邻同款水果';
    app.sound?.preload();
    app.vibrate();
    syncDebug();
    app.invalidate();
  }

  function finishRound() {
    playing = false;
    ended = true;
    timeLeft = 0;
    const prevBest = app.store.best;
    if (score > prevBest) {
      isNewBest = true;
      app.store.recordBest(score);
    }
    message = '时间到！本局得分 ' + score;
    app.sound?.playFinish();
    app.vibrate();
    syncDebug();
  }

  function popTile(i) {
    if (!playing) return;
    const g = findGroup(cells, i);
    if (g.length < 2) {
      message = '请点击2个及以上相邻同款水果！';
      syncDebug();
      return;
    }
    const fruitType = cells[i];
    combo = elapsedPlayMs - lastPopPlayMs < gameConfig.comboWindowMs ? combo + 1 : 1;
    lastPopPlayMs = elapsedPlayMs;
    const gained = calcGain(g.length, combo);
    score += gained;
    if (score > app.store.best) {
      app.store.recordBest(score);
    }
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
    syncDebug();
  }

  function doShuffle() {
    if (!playing || score < gameConfig.shuffleCost) return;
    score -= gameConfig.shuffleCost;
    reshuffle(cells);
    ensureMove(cells);
    message = '已重排棋盘（-' + gameConfig.shuffleCost + '分）';
    app.sound?.playShuffle();
    app.vibrate();
    syncDebug();
  }

  function toggleSound() {
    const on = app.sound ? app.sound.toggle() : false;
    message = on ? '已开启音效' : '已关闭音效';
    app.vibrate();
    syncDebug();
  }

  function hitButton(p) {
    if (ended && hitRect(p, modalBtnRect)) return 'modal-restart';
    if (hitRect(p, btnStart)) return 'start';
    if (hitRect(p, btnShuffle)) return 'shuffle';
    if (hitRect(p, btnSound)) return 'sound';
    return '';
  }

  function syncDebug() {
    globalThis.__fruitPopDebug = {
      scene: 'detail',
      playing,
      ended,
      pausedByLifecycle,
      score,
      best: app ? app.store.best : 0,
      timeLeft: Number(timeLeft.toFixed(3)),
      displayTime: Math.ceil(timeLeft),
      combo,
      soundOn: app && app.sound ? app.sound.enabled : false,
      soundLoadErrors: app && app.sound ? app.sound.loadErrors : 0,
      message,
      boardRect,
      buttons: { start: btnStart, shuffle: btnShuffle, sound: btnSound, modalRestart: modalBtnRect },
      cells: cells.slice(),
    };
  }

  function drawButton(ctx, rect, label, opts) {
    const primary = !!(opts && opts.primary);
    const disabled = !!(opts && opts.disabled);
    const pressed = !!(opts && opts.pressed);
    const w = rect.right - rect.left;
    const h = rect.bottom - rect.top;

    ctx.save();
    if (pressed && !disabled) {
      ctx.translate(rect.left + w / 2, rect.top + h / 2);
      ctx.scale(0.95, 0.95);
      ctx.translate(-(rect.left + w / 2), -(rect.top + h / 2));
    }
    if (disabled) ctx.globalAlpha = 0.45;

    roundRectPath(ctx, rect.left, rect.top, w, h, 20);
    ctx.fillStyle = primary ? '#ffc947' : '#2d3d61';
    ctx.fill();
    if (primary) {
      roundRectPath(ctx, rect.left + 6, rect.top + 4, w - 12, h * 0.36, 14);
      ctx.fillStyle = '#ffe57f';
      ctx.fill();
      roundRectPath(ctx, rect.left, rect.top, w, h, 20);
    }
    ctx.strokeStyle = primary ? '#fff3bf' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = primary ? '#162037' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    app.drawFittedText(ctx, label, rect.left + w / 2, rect.top + h / 2, w - 16, h - 16, {
      fontSize: 26,
      minFontSize: 17,
      maxLines: 1,
      fontWeight: '700',
      fontFamily: app.font,
    });
    ctx.restore();
  }

  return {
    mount(nextApp) {
      app = nextApp;
      pressedTile = -1;
      pressedBtn = '';
      activePointerId = null;
      layout();
      syncDebug();
    },
    unmount() {
      pressedTile = -1;
      pressedBtn = '';
      activePointerId = null;
    },
    onLayout() {
      layout();
      syncDebug();
    },
    onPause() {
      if (playing) {
        pausedByLifecycle = true;
        message = '已暂停，返回继续';
        syncDebug();
      }
      app?.sound?.stopAll();
    },
    onResume() {
      if (playing && pausedByLifecycle) {
        pausedByLifecycle = false;
        message = '欢迎回来，继续挑战！';
        syncDebug();
      }
    },
    cancelPress() {
      pressedTile = -1;
      pressedBtn = '';
      activePointerId = null;
    },
    onPointer(type, point, e) {
      const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
      if (type === 'pointerdown') {
        activePointerId = pid;
        const b = hitButton(point);
        if (b) {
          pressedBtn = b;
          pressedTile = -1;
          app.invalidate();
          return null;
        }
        pressedBtn = '';
        pressedTile = playing && !ended ? hitTile(point) : -1;
        app.invalidate();
        return null;
      }
      if (activePointerId !== null && pid !== activePointerId) return null;
      if (type === 'pointermove') {
        if (pressedBtn && hitButton(point) !== pressedBtn) pressedBtn = '';
        if (pressedTile >= 0 && hitTile(point) !== pressedTile) pressedTile = -1;
        return null;
      }
      if (type === 'pointercancel') {
        this.cancelPress();
        return null;
      }
      if (type === 'pointerup') {
        activePointerId = null;
        const b = pressedBtn;
        const ti = pressedTile;
        pressedBtn = '';
        pressedTile = -1;
        if (b && hitButton(point) === b) {
          if (b === 'start' || b === 'modal-restart') startRound();
          else if (b === 'shuffle') doShuffle();
          else if (b === 'sound') toggleSound();
          return null;
        }
        if (ti >= 0 && playing && !ended && hitTile(point) === ti) {
          popTile(ti);
        }
        app.invalidate();
        return null;
      }
      return null;
    },
    update(dt) {
      if (playing && !pausedByLifecycle) {
        elapsedPlayMs += dt * 1000;
        timeLeft = Math.max(0, gameConfig.durationSec - elapsedPlayMs / 1000);
        if (timeLeft <= 0) {
          finishRound();
        } else {
          syncDebug();
        }
      }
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
        f.y -= 72 * dt;
      }
      return playing || sparks.length > 0 || floaters.length > 0;
    },
    render(ctx) {
      if (!app) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#11192e';
      ctx.fillRect(0, 0, app.canvas.width, app.canvas.height);
      ctx.fillStyle = 'rgba(49, 78, 138, 0.34)';
      ctx.beginPath();
      ctx.arc(app.canvas.width * 0.22, app.canvas.height * 0.1, app.canvas.width * 0.7, 0, Math.PI * 2);
      ctx.fill();

      if (!app.box || !boardRect) return;
      app.applyDesignTransform(ctx);
      const font = app.font;
      const cx = (titleBand.left + titleBand.right) / 2;

      // 标题
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      app.drawFittedText(ctx, '水果爆爆乐', cx, (titleBand.top + titleBand.bottom) / 2, titleBand.right - titleBand.left - 16, titleBand.bottom - titleBand.top, {
        fontSize: 44,
        minFontSize: 28,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });

      // 三列 HUD：得分 / 剩余时间 / 最高分
      const cardGap = 10;
      const cardW = (hudRect.right - hudRect.left - cardGap * 2) / 3;
      const cardH = hudRect.bottom - hudRect.top;
      const displaySec = Math.ceil(timeLeft);
      const stats = [
        { label: '得分', value: String(score), color: '#ffd76d' },
        { label: '剩余时间', value: displaySec + '秒', color: displaySec <= 10 && playing ? '#ff6b81' : '#ffffff' },
        { label: '最高分', value: String(app.store.best), color: '#9cf6b5' },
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

      // 倒计时进度条
      const bw = barRect.right - barRect.left;
      const bh = barRect.bottom - barRect.top;
      roundRectPath(ctx, barRect.left, barRect.top, bw, bh, bh / 2);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
      const ratio = Math.max(0, Math.min(1, timeLeft / gameConfig.durationSec));
      if (ratio > 0) {
        roundRectPath(ctx, barRect.left, barRect.top, Math.max(bh, bw * ratio), bh, bh / 2);
        ctx.fillStyle = timeLeft <= 10 && playing ? '#ff5c7a' : '#ffcf5c';
        ctx.fill();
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
        drawTile(ctx, r.x, r.y, r.w, cells[i], {
          pressed: pressedTile === i,
          disabled: !playing && !ended,
        });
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
        ctx.font = '700 32px ' + font;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#141b30';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = '#ffe57f';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 提示消息
      ctx.fillStyle = '#ffe9a4';
      app.drawFittedText(ctx, message, cx, msgY, app.box.right - app.box.left - 16, 36, {
        fontSize: 25,
        minFontSize: 16,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });

      // 底部三按钮
      const startLabel = ended ? '再来一局' : (playing ? '重新开始' : '开始挑战');
      drawButton(ctx, btnStart, startLabel, { primary: true, pressed: pressedBtn === 'start' });
      drawButton(ctx, btnShuffle, '洗牌 -' + gameConfig.shuffleCost, {
        disabled: !playing || score < gameConfig.shuffleCost,
        pressed: pressedBtn === 'shuffle',
      });
      const soundLabel = app.sound && app.sound.enabled ? '音效：开' : '音效：关';
      drawButton(ctx, btnSound, soundLabel, { pressed: pressedBtn === 'sound' });

      // 60秒归零结算卡片
      if (ended && modalRect) {
        roundRectPath(ctx, boardRect.left, boardRect.top, boardRect.right - boardRect.left, boardRect.bottom - boardRect.top, 22);
        ctx.fillStyle = 'rgba(8, 12, 26, 0.72)';
        ctx.fill();

        const mw = modalRect.right - modalRect.left;
        const mh = modalRect.bottom - modalRect.top;
        const mcx = modalRect.left + mw / 2;
        roundRectPath(ctx, modalRect.left, modalRect.top, mw, mh, 26);
        ctx.fillStyle = '#17223e';
        ctx.fill();
        ctx.strokeStyle = '#ffd76d';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#ffd76d';
        ctx.font = '700 40px ' + font;
        ctx.fillText('时间到！', mcx, modalRect.top + 62);

        if (isNewBest) {
          ctx.fillStyle = '#9cf6b5';
          ctx.font = '700 24px ' + font;
          ctx.fillText('新纪录！', mcx, modalRect.top + 108);
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 36px ' + font;
        ctx.fillText('本局得分：' + score, mcx, modalRect.top + 156);

        ctx.fillStyle = '#b9c8e8';
        ctx.font = '500 24px ' + font;
        ctx.fillText('历史最高：' + app.store.best, mcx, modalRect.top + 202);

        drawButton(ctx, modalBtnRect, '再来一局', { primary: true, pressed: pressedBtn === 'modal-restart' });
      }
    },
  };
}
