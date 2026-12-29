// 暖日光果园手工软糖 / 奶油果茶铺 视觉语义色板与矢量水果工艺
// 全实色叠层绘制：零每帧渐变对象，无原生宿主透明串扰与 GC 告警

export const THEME = {
  bgBase: '#FFF5E8',
  bgApricot: '#FDE6CC',
  bgPeach: '#FCEAD5',
  trayBg: '#FFFDF9',
  trayBorder: '#E8D2B8',
  trayShadow: '#EAD3B9',
  tileDepth: '#EBD8C0',
  tileFace: '#FFFDF9',
  tileInner: '#FFF8EF',
  tileBorder: '#E8D3BA',
  tilePressedBg: '#FFF1DE',
  tilePressedBorder: '#FF9E44',
  inkPrimary: '#2D1E16',
  inkSecondary: '#7A6050',
  inkMuted: '#9E8472',
  signalPrimary: '#FF5A36',
  signalPrimaryPressed: '#E04624',
  signalPrimaryShadow: '#D93D1C',
  signalPrimaryHighlight: '#FF7D5E',
  signalGold: '#D97706',
  signalGoldBg: '#FEF3C7',
  signalGoldBorder: '#F59E0B',
  btnSecondaryBg: '#FFFDF9',
  btnSecondaryPressed: '#F7E9D7',
  btnSecondaryBorder: '#E5CEB4',
  btnSecondaryShadow: '#E8D4BC',
  barTrack: '#F0DFC8',
  barSafe: '#34B37A',
  barWarn: '#F59E0B',
  barDanger: '#EF4444',
  hudBg: '#FFFDF9',
  hudBorder: '#EAD6BE',
  hudDivider: '#EFE0CE',
  scrim: 'rgba(45, 30, 22, 0.56)',
  cardHeaderBg: '#FFF1DE',
  cardCalloutBg: '#FFF5E8',
};

export function easeOutCubic(t) {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawWarmBackdrop(ctx, width, height) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = THEME.bgBase;
  ctx.fillRect(0, 0, width, height);

  // 左上柔和暖杏色装饰圆块（全实色，零渐变）
  ctx.fillStyle = THEME.bgApricot;
  ctx.beginPath();
  ctx.arc(width * 0.14, height * 0.08, width * 0.44, 0, Math.PI * 2);
  ctx.fill();

  // 右下柔和暖桃色装饰圆块
  ctx.fillStyle = THEME.bgPeach;
  ctx.beginPath();
  ctx.arc(width * 0.9, height * 0.92, width * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBoardTray(ctx, rect) {
  const w = rect.right - rect.left;
  const h = rect.bottom - rect.top;
  const rad = 26;

  // 向下偏移柔和物理阴影（非零偏移发光）
  roundRectPath(ctx, rect.left, rect.top + 8, w, h, rad);
  ctx.fillStyle = THEME.trayShadow;
  ctx.fill();

  // 奶油白瓷托盘主体
  roundRectPath(ctx, rect.left, rect.top, w, h, rad);
  ctx.fillStyle = THEME.trayBg;
  ctx.fill();

  // 温润焦糖木质细边框
  ctx.strokeStyle = THEME.trayBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

export function drawTile(ctx, x, y, size, fruitType, opts) {
  const pressed = !!(opts && opts.pressed);
  const disabled = !!(opts && opts.disabled);
  const reducedMotion = !!(opts && opts.reducedMotion);
  const scale = pressed && !reducedMotion ? 0.93 : 1;
  const cx = x + size / 2;
  const cy = y + size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  if (scale !== 1) ctx.scale(scale, scale);
  if (disabled) ctx.globalAlpha = 0.72;

  const half = size / 2;
  const rad = Math.max(9, size * 0.22);
  const lip = Math.max(3, size * 0.055);

  // 奶油瓷块底部立体厚边
  roundRectPath(ctx, -half, -half + lip * 0.5, size, size - lip * 0.5, rad);
  ctx.fillStyle = pressed ? '#F2CE9D' : THEME.tileDepth;
  ctx.fill();

  // 瓷块正面
  roundRectPath(ctx, -half, -half, size, size - lip, rad);
  ctx.fillStyle = pressed ? THEME.tilePressedBg : THEME.tileFace;
  ctx.fill();

  // 轻微内高光面
  roundRectPath(ctx, -half + 3, -half + 2.5, size - 6, (size - lip) * 0.42, Math.max(6, rad - 3));
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // 瓷块边框
  roundRectPath(ctx, -half, -half, size, size - lip, rad);
  ctx.strokeStyle = pressed ? THEME.tilePressedBorder : THEME.tileBorder;
  ctx.lineWidth = pressed ? 2.5 : 1.5;
  ctx.stroke();

  drawFruitIcon(ctx, 0, -lip * 0.15, size * 0.34, fruitType);
  ctx.restore();
}

export function drawCapsuleButton(ctx, app, rect, label, opts) {
  const primary = !!(opts && opts.primary);
  const disabled = !!(opts && opts.disabled);
  const pressed = !!(opts && opts.pressed);
  const reducedMotion = !!(opts && opts.reducedMotion);
  const fontSize = (opts && opts.fontSize) || 26;
  const minFontSize = (opts && opts.minFontSize) || 17;
  const w = rect.right - rect.left;
  const h = rect.bottom - rect.top;
  const rad = h / 2;
  const lip = pressed ? 1.5 : 4;

  ctx.save();
  if (pressed && !disabled && !reducedMotion) {
    ctx.translate(rect.left + w / 2, rect.top + h / 2);
    ctx.scale(0.96, 0.96);
    ctx.translate(-(rect.left + w / 2), -(rect.top + h / 2));
  }
  if (disabled) ctx.globalAlpha = 0.45;

  // 底部立体厚边
  roundRectPath(ctx, rect.left, rect.top + 3, w, h - 1, rad);
  ctx.fillStyle = primary ? THEME.signalPrimaryShadow : THEME.btnSecondaryShadow;
  ctx.fill();

  // 按钮主体
  roundRectPath(ctx, rect.left, rect.top + (pressed ? 2 : 0), w, h - lip, rad);
  ctx.fillStyle = primary
    ? (pressed ? THEME.signalPrimaryPressed : THEME.signalPrimary)
    : (pressed ? THEME.btnSecondaryPressed : THEME.btnSecondaryBg);
  ctx.fill();

  if (primary && !pressed) {
    // 顶部柔和亮带
    roundRectPath(ctx, rect.left + 12, rect.top + 4, w - 24, (h - lip) * 0.28, rad / 2);
    ctx.fillStyle = THEME.signalPrimaryHighlight;
    ctx.fill();
  }

  roundRectPath(ctx, rect.left, rect.top + (pressed ? 2 : 0), w, h - lip, rad);
  ctx.strokeStyle = primary ? THEME.signalPrimaryShadow : THEME.btnSecondaryBorder;
  ctx.lineWidth = primary ? 1.5 : 2;
  ctx.stroke();

  ctx.fillStyle = primary ? '#FFFFFF' : THEME.inkPrimary;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  app.drawFittedText(ctx, label, rect.left + w / 2, rect.top + (h - lip) / 2 + (pressed ? 2 : 0), w - 24, h - 18, {
    fontSize,
    minFontSize,
    maxLines: 1,
    fontWeight: '700',
    fontFamily: app.font,
  });
  ctx.restore();
}

export function drawFruitIcon(ctx, cx, cy, r, type) {
  ctx.save();
  ctx.translate(cx, cy);

  // 极淡暖底投影，让水果像手工糖果一样落在瓷块上
  ctx.fillStyle = 'rgba(138, 98, 62, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.92, r * 0.64, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  if (type === 0) {
    // 草莓：深红底影 + 饱满红果肉 + 柔光颊 + 细腻金籽 + 双层绿叶冠
    ctx.beginPath();
    ctx.moveTo(0, r * 1.0);
    ctx.bezierCurveTo(-r * 0.98, r * 0.5, -r * 1.0, -r * 0.56, -r * 0.42, -r * 0.76);
    ctx.quadraticCurveTo(0, -r * 0.9, r * 0.42, -r * 0.76);
    ctx.bezierCurveTo(r * 1.0, -r * 0.56, r * 0.98, r * 0.5, 0, r * 1.0);
    ctx.closePath();
    ctx.fillStyle = '#C71D3D';
    ctx.fill();

    // 亮面果肉
    ctx.beginPath();
    ctx.moveTo(-r * 0.04, r * 0.88);
    ctx.bezierCurveTo(-r * 0.88, r * 0.44, -r * 0.92, -r * 0.5, -r * 0.38, -r * 0.72);
    ctx.quadraticCurveTo(0, -r * 0.84, r * 0.36, -r * 0.7);
    ctx.bezierCurveTo(r * 0.86, -r * 0.5, r * 0.82, r * 0.4, -r * 0.04, r * 0.88);
    ctx.closePath();
    ctx.fillStyle = '#F02E52';
    ctx.fill();

    // 左上高光颊与圆润高光点
    ctx.fillStyle = '#FF7A94';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.24, r * 0.28, r * 0.2, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD1DC';
    ctx.beginPath();
    ctx.arc(-r * 0.36, -r * 0.34, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // 细腻籽点
    ctx.fillStyle = '#FFF0B8';
    const seeds = [[-0.4, -0.14], [-0.04, -0.06], [0.34, -0.16], [-0.26, 0.24], [0.22, 0.24], [-0.02, 0.54]];
    for (let i = 0; i < seeds.length; i++) {
      ctx.beginPath();
      ctx.ellipse(seeds[i][0] * r, seeds[i][1] * r, r * 0.058, r * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 双层绿叶冠 + 短蒂
    ctx.fillStyle = '#2FA85B';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.48);
    ctx.lineTo(-r * 0.6, -r * 0.82);
    ctx.lineTo(-r * 0.18, -r * 0.78);
    ctx.lineTo(0, -r * 1.08);
    ctx.lineTo(r * 0.18, -r * 0.78);
    ctx.lineTo(r * 0.6, -r * 0.82);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#5CD67D';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(-r * 0.42, -r * 0.82);
    ctx.lineTo(-r * 0.1, -r * 0.78);
    ctx.lineTo(0, -r * 0.98);
    ctx.lineTo(r * 0.12, -r * 0.78);
    ctx.lineTo(r * 0.42, -r * 0.82);
    ctx.closePath();
    ctx.fill();
  } else if (type === 1) {
    // 柠檬：明黄饱满果身 + 暖金底影 + 亮黄果颊 + 圆润高光 + 双叶
    ctx.save();
    ctx.rotate(-0.34);
    ctx.beginPath();
    ctx.moveTo(-r * 1.06, 0);
    ctx.bezierCurveTo(-r * 0.82, -r * 0.82, r * 0.82, -r * 0.82, r * 1.06, 0);
    ctx.bezierCurveTo(r * 0.82, r * 0.82, -r * 0.82, r * 0.82, -r * 1.06, 0);
    ctx.closePath();
    ctx.fillStyle = '#D99E08';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-r * 1.0, -r * 0.04);
    ctx.bezierCurveTo(-r * 0.76, -r * 0.78, r * 0.76, -r * 0.78, r * 1.0, -r * 0.04);
    ctx.bezierCurveTo(r * 0.72, r * 0.68, -r * 0.76, r * 0.68, -r * 1.0, -r * 0.04);
    ctx.closePath();
    ctx.fillStyle = '#F5BE14';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-r * 0.08, -r * 0.14, r * 0.66, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE252';
    ctx.fill();

    ctx.fillStyle = '#FFFBE0';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.26, r * 0.11, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 细腻果皮小点
    ctx.fillStyle = '#E0A80B';
    const dots = [[0.28, 0.22], [0.44, 0.08], [0.12, 0.32]];
    for (let i = 0; i < dots.length; i++) {
      ctx.beginPath();
      ctx.arc(dots[i][0] * r, dots[i][1] * r, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }

    // 自然双叶
    ctx.fillStyle = '#2FA85B';
    ctx.beginPath();
    ctx.ellipse(r * 0.66, -r * 0.56, r * 0.32, r * 0.15, -0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5CD67D';
    ctx.beginPath();
    ctx.ellipse(r * 0.62, -r * 0.59, r * 0.24, r * 0.1, -0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (type === 2) {
    // 葡萄：柔和藤蔓 + 小叶 + 6 颗饱满双层紫果粒 + 晶莹高光
    ctx.strokeStyle = '#5B8A3C';
    ctx.lineWidth = Math.max(2.2, r * 0.16);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.58);
    ctx.quadraticCurveTo(r * 0.14, -r * 1.04, r * 0.42, -r * 0.94);
    ctx.stroke();

    ctx.fillStyle = '#45B863';
    ctx.beginPath();
    ctx.ellipse(-r * 0.26, -r * 0.84, r * 0.26, r * 0.13, 0.35, 0, Math.PI * 2);
    ctx.fill();

    const berries = [
      [-0.42, -0.32], [0, -0.36], [0.42, -0.32],
      [-0.22, 0.12], [0.22, 0.12],
      [0, 0.56],
    ];
    const br = r * 0.34;
    for (let i = 0; i < berries.length; i++) {
      const bx = berries[i][0] * r;
      const by = berries[i][1] * r;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = '#6222B8';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(bx - br * 0.08, by - br * 0.1, br * 0.84, 0, Math.PI * 2);
      ctx.fillStyle = '#7B35D6';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(bx - br * 0.16, by - br * 0.18, br * 0.56, 0, Math.PI * 2);
      ctx.fillStyle = '#A362F5';
      ctx.fill();

      ctx.fillStyle = '#EFE0FF';
      ctx.beginPath();
      ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 3) {
    // 橙子：饱满圆橘 + 深橘底影 + 亮橘果颊 + 细孔纹路 + 木蒂双叶
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = '#D45B08';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-r * 0.03, r * 0.02, r * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = '#F27416';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-r * 0.12, -r * 0.08, r * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#FF9B38';
    ctx.fill();

    ctx.fillStyle = '#FFE4BA';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.28, r * 0.23, r * 0.13, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // 橙皮细孔
    ctx.fillStyle = '#D9640E';
    const pores = [[0.36, 0.22], [0.46, 0.02], [0.22, 0.42], [0.42, 0.38]];
    for (let i = 0; i < pores.length; i++) {
      ctx.beginPath();
      ctx.arc(pores[i][0] * r, pores[i][1] * r, r * 0.038, 0, Math.PI * 2);
      ctx.fill();
    }

    // 果蒂与双叶
    ctx.fillStyle = '#5C3B1E';
    roundRectPath(ctx, -r * 0.07, -r * 0.96, r * 0.14, r * 0.28, r * 0.06);
    ctx.fill();

    ctx.fillStyle = '#2FA85B';
    ctx.beginPath();
    ctx.ellipse(r * 0.36, -r * 0.8, r * 0.36, r * 0.17, -0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5CD67D';
    ctx.beginPath();
    ctx.ellipse(r * 0.32, -r * 0.83, r * 0.26, r * 0.11, -0.34, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 猕猴桃切面：暖棕绒皮 + 翡翠外肉 + 浅绿内肉 + 放射果脉 + 乳白心 + 黑籽
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fillStyle = '#8E5B32';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = '#4CA829';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.fillStyle = '#8AE04C';
    ctx.fill();

    // 放射浅色果肉纹路
    ctx.strokeStyle = 'rgba(247, 255, 214, 0.55)';
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r * 0.2, Math.sin(ang) * r * 0.2);
      ctx.lineTo(Math.cos(ang) * r * 0.6, Math.sin(ang) * r * 0.6);
      ctx.stroke();
    }

    // 乳白果心
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.24, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#F7FFD6';
    ctx.fill();

    // 放射黑籽
    ctx.fillStyle = '#212B1A';
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + Math.PI / 8;
      ctx.beginPath();
      ctx.ellipse(Math.cos(ang) * r * 0.45, Math.sin(ang) * r * 0.45, r * 0.072, r * 0.042, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
