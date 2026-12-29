import {
  GRID_W, GRID_H, FRUIT_COLORS, FRUIT_SPARK_PALETTES, DURATION_SEC, SHUFFLE_COST, COMBO_WINDOW_MS,
  getRankTitle, createBoard, findGroup, refill, reshuffle, ensureMove, calcGain,
} from '../fruit-core.js';
import {
  THEME, easeOutCubic, roundRectPath, drawWarmBackdrop,
  drawBoardTray, drawTile, drawCapsuleButton,
} from '../fruit-art.js';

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
  let cleanCardMode = false;
  let combo = 0;
  let maxCombo = 0;
  let poppedCount = 0;
  let lastPopPlayMs = -99999;
  let message = '点击「开始挑战」开启60秒消除';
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
  let cellGap = 7;
  let boardPad = 12;
  let msgY = 0;
  let btnStart = null;
  let btnShuffle = null;
  let btnSound = null;
  let modalRect = null;
  let modalCleanBtnRect = null;
  let modalBtnRect = null;

  function layout() {
    if (!app || !app.box) return;
    const b = app.box;
    const bw = b.right - b.left;
    const bh = b.bottom - b.top;

    const topPad = Math.max(8, Math.min(18, bh * 0.015));
    const titleH = Math.max(54, Math.min(68, bh * 0.062));
    const hudH = Math.max(72, Math.min(86, bh * 0.08));
    const barH = 12;
    const msgH = 40;
    const btnH = 88;
    const gap = Math.max(10, Math.min(16, bh * 0.014));

    titleBand = { left: b.left, top: b.top + topPad, right: b.right, bottom: b.top + topPad + titleH };
    const hudTop = titleBand.bottom + gap * 0.65;
    hudRect = { left: b.left, top: hudTop, right: b.right, bottom: hudTop + hudH };

    const barTop = hudRect.bottom + gap * 0.75;
    barRect = { left: b.left, top: barTop, right: b.right, bottom: barTop + barH };

    const btnTop = b.bottom - btnH - Math.max(22, gap * 1.4);

    const availTop = barRect.bottom + gap;
    const availBottom = btnTop - msgH - gap * 0.8;
    const availH = Math.max(220, availBottom - availTop);

    boardPad = 12;
    cellGap = 7;
    const maxW = bw - boardPad * 2 - cellGap * (GRID_W - 1);
    const maxH = availH - boardPad * 2 - cellGap * (GRID_H - 1);
    cellSize = Math.max(28, Math.floor(Math.min(maxW / GRID_W, maxH / GRID_H)));

    const actualW = cellSize * GRID_W + cellGap * (GRID_W - 1) + boardPad * 2;
    const actualH = cellSize * GRID_H + cellGap * (GRID_H - 1) + boardPad * 2;
    const bx = b.left + (bw - actualW) / 2;
    const by = availTop + Math.max(0, (availH - actualH) / 2);

    boardRect = { left: bx, top: by, right: bx + actualW, bottom: by + actualH };
    hudRect.left = boardRect.left;
    hudRect.right = boardRect.right;
    barRect.left = boardRect.left;
    barRect.right = boardRect.right;
    msgY = boardRect.bottom + Math.max(22, (btnTop - boardRect.bottom) / 2);

    // 底部三按钮与棋盘严格左右齐平，并避开右下角宿主静音浮标
    const btnGap = 10;
    const btnLeft = boardRect.left;
    const btnRight = boardRect.right;
    const availBtnW = btnRight - btnLeft - btnGap * 2;
    const wStart = Math.floor(availBtnW * 0.37);
    const wShuffle = Math.floor(availBtnW * 0.33);
    btnStart = { left: btnLeft, top: btnTop, right: btnLeft + wStart, bottom: btnTop + btnH };
    btnShuffle = { left: btnStart.right + btnGap, top: btnTop, right: btnStart.right + btnGap + wShuffle, bottom: btnTop + btnH };
    btnSound = { left: btnShuffle.right + btnGap, top: btnTop, right: btnRight, bottom: btnTop + btnH };

    // 60秒结算「挑战战绩卡」布局（严格落入安全区 app.box 内）
    const mw = Math.min(bw - 12, 520);
    const mh = Math.min(bh - 110, 620);
    const mx = b.left + (bw - mw) / 2;
    const my = b.top + Math.max(16, (bh - mh) / 2 - 8);
    modalRect = { left: mx, top: my, right: mx + mw, bottom: my + mh };

    const modalPadX = 24;
    const modalBtnGap = 14;
    const modalBtnH = 84;
    const modalBtnTop = modalRect.bottom - modalBtnH - 22;
    const singleW = Math.floor((mw - modalPadX * 2 - modalBtnGap) / 2);
    modalCleanBtnRect = {
      left: mx + modalPadX,
      top: modalBtnTop,
      right: mx + modalPadX + singleW,
      bottom: modalBtnTop + modalBtnH,
    };
    modalBtnRect = {
      left: modalCleanBtnRect.right + modalBtnGap,
      top: modalBtnTop,
      right: modalRect.right - modalPadX,
      bottom: modalBtnTop + modalBtnH,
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
    const reduced = !!(app && app.reducedMotion);
    if (!reduced) {
      const palette = FRUIT_SPARK_PALETTES[fruitType] || FRUIT_SPARK_PALETTES[0];
      for (let k = 0; k < 14; k++) {
        const ang = (k * Math.PI * 2) / 14 + (Math.random() - 0.5) * 0.28;
        const spd = 140 + Math.random() * 200;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 32,
          r: 4 + Math.random() * 4.5,
          color: palette[k % palette.length],
          life: 0,
          maxLife: 0.44 + Math.random() * 0.18,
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
      maxLife: 0.74,
    });
  }

  function startRound() {
    score = 0;
    timeLeft = gameConfig.durationSec;
    elapsedPlayMs = 0;
    combo = 0;
    maxCombo = 0;
    poppedCount = 0;
    lastPopPlayMs = -99999;
    playing = true;
    ended = false;
    isNewBest = false;
    cleanCardMode = false;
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
    cleanCardMode = false;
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
      message = '请点击2个及以上相邻同款水果';
      syncDebug();
      return;
    }
    const fruitType = cells[i];
    combo = elapsedPlayMs - lastPopPlayMs < gameConfig.comboWindowMs ? combo + 1 : 1;
    lastPopPlayMs = elapsedPlayMs;
    if (combo > maxCombo) maxCombo = combo;
    poppedCount += g.length;

    const gained = calcGain(g.length, combo);
    score += gained;
    if (score > app.store.best) {
      isNewBest = true;
      app.store.recordBest(score);
    }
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
    if (ended) {
      if (cleanCardMode) return 'clean-exit';
      if (hitRect(p, modalCleanBtnRect)) return 'modal-clean';
      if (hitRect(p, modalBtnRect)) return 'modal-restart';
      return '';
    }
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
      cleanCardMode,
      isNewBest,
      pausedByLifecycle,
      score,
      best: app ? app.store.best : 0,
      timeLeft: Number(timeLeft.toFixed(3)),
      displayTime: Math.ceil(timeLeft),
      combo,
      maxCombo,
      poppedCount,
      rankTitle: getRankTitle(score),
      reducedMotion: !!(app && app.reducedMotion),
      sparksCount: sparks.length,
      soundOn: app && app.sound ? app.sound.enabled : false,
      soundLoadErrors: app && app.sound ? app.sound.loadErrors : 0,
      message,
      boardRect,
      modalRect,
      buttons: {
        start: btnStart,
        shuffle: btnShuffle,
        sound: btnSound,
        modalClean: modalCleanBtnRect,
        modalRestart: modalBtnRect,
      },
      cells: cells.slice(),
    };
  }

  function drawChallengeCard(ctx) {
    if (!modalRect) return;
    const font = app.font;
    const reduced = !!app.reducedMotion;
    const mw = modalRect.right - modalRect.left;
    const mh = modalRect.bottom - modalRect.top;
    const mx = modalRect.left;
    const my = modalRect.top;
    const mcx = mx + mw / 2;
    const cardH = cleanCardMode ? mh - 102 : mh;
    const cardTop = cleanCardMode ? my + 42 : my;

    // 柔和物理阴影
    roundRectPath(ctx, mx, cardTop + 10, mw, cardH, 30);
    ctx.fillStyle = cleanCardMode ? THEME.trayShadow : 'rgba(26, 16, 10, 0.28)';
    ctx.fill();

    // 战绩卡奶油白主体
    roundRectPath(ctx, mx, cardTop, mw, cardH, 30);
    ctx.fillStyle = THEME.trayBg;
    ctx.fill();
    ctx.strokeStyle = THEME.trayBorder;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 顶部暖果茶色抬头带（无 ctx.clip，纯路径绘制顶圆角）
    const headerH = 74;
    const hr = 28;
    ctx.beginPath();
    ctx.moveTo(mx + 2, cardTop + headerH);
    ctx.lineTo(mx + 2, cardTop + hr);
    ctx.arcTo(mx + 2, cardTop + 2, mx + hr, cardTop + 2, hr - 2);
    ctx.lineTo(mx + mw - hr, cardTop + 2);
    ctx.arcTo(mx + mw - 2, cardTop + 2, mx + mw - 2, cardTop + hr, hr - 2);
    ctx.lineTo(mx + mw - 2, cardTop + headerH);
    ctx.closePath();
    ctx.fillStyle = THEME.cardHeaderBg;
    ctx.fill();
    ctx.strokeStyle = THEME.hudDivider;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mx + 2, cardTop + headerH);
    ctx.lineTo(mx + mw - 2, cardTop + headerH);
    ctx.stroke();

    // 5 颗迷你水果色点装饰
    const dotY = cardTop + 22;
    for (let i = 0; i < FRUIT_COLORS.length; i++) {
      ctx.fillStyle = FRUIT_COLORS[i];
      ctx.beginPath();
      ctx.arc(mcx + (i - 2) * 18, dotY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = THEME.inkSecondary;
    app.drawFittedText(ctx, '水果爆爆乐 · 60秒挑战战绩卡', mcx, cardTop + 50, mw - 36, 28, {
      fontSize: 22,
      minFontSize: 16,
      maxLines: 1,
      fontWeight: '700',
      fontFamily: font,
    });

    // 段位徽章 + 可选「新纪录」暖金标签
    const rank = getRankTitle(score);
    const badgeY = cardTop + headerH + 40;
    const badgeH = 44;
    const rankW = Math.min(mw - 80, Math.max(170, rank.length * 28 + 44));
    const newBestW = 104;
    const badgeGap = 12;
    const totalBadgeW = isNewBest ? rankW + badgeGap + newBestW : rankW;
    const rankX = mcx - totalBadgeW / 2;

    roundRectPath(ctx, rankX, badgeY - badgeH / 2, rankW, badgeH, badgeH / 2);
    ctx.fillStyle = THEME.signalGoldBg;
    ctx.fill();
    ctx.strokeStyle = THEME.signalGoldBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = THEME.signalGold;
    app.drawFittedText(ctx, rank, rankX + rankW / 2, badgeY, rankW - 20, 30, {
      fontSize: 24,
      minFontSize: 16,
      maxLines: 1,
      fontWeight: '700',
      fontFamily: font,
    });

    if (isNewBest) {
      const nbX = rankX + rankW + badgeGap;
      roundRectPath(ctx, nbX, badgeY - badgeH / 2, newBestW, badgeH, badgeH / 2);
      ctx.fillStyle = THEME.signalPrimary;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      app.drawFittedText(ctx, '新纪录', nbX + newBestW / 2, badgeY, newBestW - 14, 28, {
        fontSize: 21,
        minFontSize: 15,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });
    }

    // 超大居中本局得分
    const scoreLabelY = badgeY + 46;
    ctx.fillStyle = THEME.inkSecondary;
    ctx.font = '500 20px ' + font;
    ctx.fillText('本局得分', mcx, scoreLabelY);

    const scoreNumY = scoreLabelY + 56;
    ctx.fillStyle = THEME.signalPrimary;
    app.drawFittedText(ctx, String(score), mcx, scoreNumY, mw - 48, 86, {
      fontSize: 76,
      minFontSize: 44,
      maxLines: 1,
      fontWeight: '700',
      fontFamily: font,
    });

    // 3 列真实战绩：历史最高 / 最高连击 / 消除水果
    const statTop = scoreNumY + 54;
    const statH = 88;
    const statX = mx + 24;
    const statW = mw - 48;
    roundRectPath(ctx, statX, statTop, statW, statH, 18);
    ctx.fillStyle = THEME.cardCalloutBg;
    ctx.fill();
    ctx.strokeStyle = THEME.hudDivider;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const colW = statW / 3;
    const cardStats = [
      { label: '历史最高', value: String(app.store.best) },
      { label: '最高连击', value: maxCombo + '连' },
      { label: '消除水果', value: poppedCount + '颗' },
    ];
    for (let i = 0; i < cardStats.length; i++) {
      const colCx = statX + (i + 0.5) * colW;
      if (i > 0) {
        ctx.strokeStyle = THEME.hudDivider;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(statX + i * colW, statTop + 16);
        ctx.lineTo(statX + i * colW, statTop + statH - 16);
        ctx.stroke();
      }
      ctx.fillStyle = THEME.inkSecondary;
      ctx.font = '500 19px ' + font;
      ctx.fillText(cardStats[i].label, colCx, statTop + statH * 0.32);
      ctx.fillStyle = THEME.inkPrimary;
      app.drawFittedText(ctx, cardStats[i].value, colCx, statTop + statH * 0.72, colW - 12, 34, {
        fontSize: 28,
        minFontSize: 18,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });
    }

    // 好友挑战引导语（合规引导走抖音原生转发）
    const promptTop = statTop + statH + 16;
    const promptH = 74;
    roundRectPath(ctx, statX, promptTop, statW, promptH, 16);
    ctx.fillStyle = THEME.cardCalloutBg;
    ctx.fill();
    ctx.strokeStyle = THEME.trayBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = THEME.inkPrimary;
    const challengeLine = '点右上角「…」转发给好友，60秒看谁破我 ' + score + ' 分';
    app.drawFittedText(ctx, challengeLine, mcx, promptTop + promptH / 2, statW - 28, promptH - 14, {
      fontSize: 21,
      minFontSize: 15,
      maxLines: 2,
      lineHeightRatio: 1.32,
      fontWeight: '700',
      fontFamily: font,
    });

    if (cleanCardMode) {
      ctx.fillStyle = THEME.inkMuted;
      ctx.font = '500 22px ' + font;
      ctx.fillText('轻点任意处返回', mcx, cardTop + cardH + 40);
    } else {
      drawCapsuleButton(ctx, app, modalCleanBtnRect, '纯享战绩图', {
        primary: false,
        pressed: pressedBtn === 'modal-clean',
        reducedMotion: reduced,
        fontSize: 24,
        minFontSize: 17,
      });
      drawCapsuleButton(ctx, app, modalBtnRect, '再来一局', {
        primary: true,
        pressed: pressedBtn === 'modal-restart',
        reducedMotion: reduced,
        fontSize: 26,
        minFontSize: 18,
      });
    }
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
        if (pressedBtn && pressedBtn !== 'clean-exit' && hitButton(point) !== pressedBtn) pressedBtn = '';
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
        if (b === 'clean-exit' && ended && cleanCardMode) {
          cleanCardMode = false;
          syncDebug();
          app.invalidate();
          return null;
        }
        if (b && hitButton(point) === b) {
          if (b === 'start' || b === 'modal-restart') startRound();
          else if (b === 'modal-clean') {
            cleanCardMode = true;
            app.vibrate();
            syncDebug();
            app.invalidate();
          } else if (b === 'shuffle') doShuffle();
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
          f.y = f.startY - 64 * t;
        }
      }
      return playing || sparks.length > 0 || floaters.length > 0;
    },
    render(ctx) {
      if (!app) return;
      drawWarmBackdrop(ctx, app.canvas.width, app.canvas.height);

      if (!app.box || !boardRect) return;
      app.applyDesignTransform(ctx);

      // 纯享战绩图模式：隐藏 HUD/棋盘/底部按钮干扰，呈现干净可截屏的战绩海报
      if (ended && cleanCardMode) {
        drawChallengeCard(ctx);
        return;
      }

      const font = app.font;
      const reduced = !!app.reducedMotion;
      const cx = (titleBand.left + titleBand.right) / 2;
      const comboActive = playing && combo >= 2 && (elapsedPlayMs - lastPopPlayMs < gameConfig.comboWindowMs);

      // 标题栏（连击 ≥2 时在右侧给出清晰克制的连击胶囊）
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = THEME.inkPrimary;
      const titleCenterY = (titleBand.top + titleBand.bottom) / 2;
      if (comboActive) {
        const mult = Math.min(combo, 5);
        const pillText = mult >= 5 ? combo + '连击 · 5x 满倍' : combo + '连击 · ' + mult + '倍';
        const pillW = 196;
        const pillH = 42;
        const pillX = hudRect.right - pillW;
        const pillY = titleCenterY - pillH / 2;

        ctx.textAlign = 'left';
        app.drawFittedText(ctx, '水果爆爆乐', hudRect.left + 4, titleCenterY, pillX - hudRect.left - 16, titleBand.bottom - titleBand.top, {
          fontSize: 40,
          minFontSize: 26,
          maxLines: 1,
          fontWeight: '700',
          fontFamily: font,
          textAlign: 'left',
        });

        roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
        ctx.fillStyle = THEME.signalPrimary;
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        app.drawFittedText(ctx, pillText, pillX + pillW / 2, titleCenterY, pillW - 18, pillH - 10, {
          fontSize: 21,
          minFontSize: 15,
          maxLines: 1,
          fontWeight: '700',
          fontFamily: font,
        });
      } else {
        app.drawFittedText(ctx, '水果爆爆乐', cx, titleCenterY, titleBand.right - titleBand.left - 16, titleBand.bottom - titleBand.top, {
          fontSize: 42,
          minFontSize: 28,
          maxLines: 1,
          fontWeight: '700',
          fontFamily: font,
        });
      }

      // 轻量三列统计条（去重卡片嵌套，等宽数字感）
      const hw = hudRect.right - hudRect.left;
      const hh = hudRect.bottom - hudRect.top;
      roundRectPath(ctx, hudRect.left, hudRect.top, hw, hh, 20);
      ctx.fillStyle = THEME.hudBg;
      ctx.fill();
      ctx.strokeStyle = THEME.hudBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const displaySec = Math.ceil(timeLeft);
      const timeColor = playing
        ? (displaySec <= 8 ? THEME.barDanger : (displaySec <= 15 ? THEME.signalGold : THEME.inkPrimary))
        : THEME.inkPrimary;
      const stats = [
        { label: '得分', value: String(score), color: THEME.signalPrimary },
        { label: '剩余时间', value: displaySec + '秒', color: timeColor },
        { label: '最高分', value: String(app.store.best), color: THEME.inkPrimary },
      ];
      const colW = hw / 3;
      for (let i = 0; i < stats.length; i++) {
        const sx = hudRect.left + (i + 0.5) * colW;
        if (i > 0) {
          ctx.strokeStyle = THEME.hudDivider;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hudRect.left + i * colW, hudRect.top + 16);
          ctx.lineTo(hudRect.left + i * colW, hudRect.bottom - 16);
          ctx.stroke();
        }
        ctx.textAlign = 'center';
        ctx.fillStyle = THEME.inkSecondary;
        ctx.font = '500 20px ' + font;
        ctx.fillText(stats[i].label, sx, hudRect.top + hh * 0.3);
        ctx.fillStyle = stats[i].color;
        ctx.font = '700 32px ' + font;
        ctx.fillText(stats[i].value, sx, hudRect.top + hh * 0.72);
      }

      // 纤细圆角倒计时进度条（充裕绿 → ≤15s 琥珀 → ≤8s 冲刺红）
      const bw = barRect.right - barRect.left;
      const bh = barRect.bottom - barRect.top;
      roundRectPath(ctx, barRect.left, barRect.top, bw, bh, bh / 2);
      ctx.fillStyle = THEME.barTrack;
      ctx.fill();
      const ratio = Math.max(0, Math.min(1, timeLeft / gameConfig.durationSec));
      if (ratio > 0) {
        roundRectPath(ctx, barRect.left, barRect.top, Math.max(bh, bw * ratio), bh, bh / 2);
        ctx.fillStyle = timeLeft <= 8 && playing
          ? THEME.barDanger
          : (timeLeft <= 15 && playing ? THEME.barWarn : THEME.barSafe);
        ctx.fill();
      }

      // 奶油瓷质棋盘托盘
      drawBoardTray(ctx, boardRect);

      // 48 个水果格
      for (let i = 0; i < cells.length; i++) {
        const r = tileRect(i);
        drawTile(ctx, r.x, r.y, r.w, cells[i], {
          pressed: pressedTile === i,
          disabled: !playing && !ended,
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
        ctx.font = '700 32px ' + font;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#FFFDF9';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.isCombo ? THEME.signalPrimary : THEME.inkPrimary;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // 提示消息
      ctx.textAlign = 'center';
      ctx.fillStyle = comboActive ? THEME.signalPrimary : THEME.inkSecondary;
      app.drawFittedText(ctx, message, cx, msgY, app.box.right - app.box.left - 16, 36, {
        fontSize: 24,
        minFontSize: 16,
        maxLines: 1,
        fontWeight: '700',
        fontFamily: font,
      });

      // 底部三按钮（柔和胶囊造型，主次分明，触控区 ≥44pt）
      const startLabel = ended ? '再来一局' : (playing ? '重新开始' : '开始挑战');
      drawCapsuleButton(ctx, app, btnStart, startLabel, {
        primary: true,
        pressed: pressedBtn === 'start',
        reducedMotion: reduced,
        fontSize: 25,
        minFontSize: 17,
      });
      drawCapsuleButton(ctx, app, btnShuffle, '洗牌 -' + gameConfig.shuffleCost, {
        primary: false,
        disabled: !playing || score < gameConfig.shuffleCost,
        pressed: pressedBtn === 'shuffle',
        reducedMotion: reduced,
        fontSize: 24,
        minFontSize: 16,
      });
      const soundLabel = app.sound && app.sound.enabled ? '音效：开' : '音效：关';
      drawCapsuleButton(ctx, app, btnSound, soundLabel, {
        primary: false,
        pressed: pressedBtn === 'sound',
        reducedMotion: reduced,
        fontSize: 24,
        minFontSize: 16,
      });

      // 60秒归零结算「挑战战绩卡」
      if (ended && modalRect) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = THEME.scrim;
        ctx.fillRect(0, 0, app.canvas.width, app.canvas.height);
        ctx.restore();

        drawChallengeCard(ctx);
      }
    },
  };
}
