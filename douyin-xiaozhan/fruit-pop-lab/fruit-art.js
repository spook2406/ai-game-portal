// Canvas 2D 矢量水果绘制（草莓、柠檬、葡萄、橙子、猕猴桃）与离屏精灵缓存（零每帧渐变对象，无原生宿主透明串扰）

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

export function drawTile(ctx, x, y, size, fruitType, opts) {
  const pressed = !!(opts && opts.pressed);
  const disabled = !!(opts && opts.disabled);
  const scale = pressed ? 0.91 : 1;
  const cx = x + size / 2;
  const cy = y + size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  if (scale !== 1) ctx.scale(scale, scale);
  if (disabled) ctx.globalAlpha = 0.78;

  const half = size / 2;
  const rad = Math.max(8, size * 0.19);

  // 深蓝底格 + 底部微阴影 + 顶部玻璃高光（全实色叠层，避免跨宿主渐变透明继承）
  roundRectPath(ctx, -half, -half, size, size, rad);
  ctx.fillStyle = '#253658';
  ctx.fill();

  // 内层亮面
  roundRectPath(ctx, -half + 2, -half + 2, size - 4, size - 6, Math.max(6, rad - 2));
  ctx.fillStyle = '#31456e';
  ctx.fill();

  // 顶部高光弧条
  roundRectPath(ctx, -half + size * 0.12, -half + size * 0.06, size * 0.76, size * 0.24, size * 0.12);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();

  roundRectPath(ctx, -half, -half, size, size, rad);
  ctx.strokeStyle = pressed ? '#ffd76d' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = pressed ? 3 : 1.5;
  ctx.stroke();

  drawFruitIcon(ctx, 0, size * 0.03, size * 0.33, fruitType);
  ctx.restore();
}

export function drawFruitIcon(ctx, cx, cy, r, type) {
  ctx.save();
  ctx.translate(cx, cy);

  if (type === 0) {
    // 草莓：饱满红果体 + 亮面 + 籽点 + 绿叶冠
    ctx.beginPath();
    ctx.moveTo(0, r * 1.02);
    ctx.bezierCurveTo(-r * 0.98, r * 0.52, -r * 1.02, -r * 0.58, -r * 0.42, -r * 0.78);
    ctx.quadraticCurveTo(0, -r * 0.92, r * 0.42, -r * 0.78);
    ctx.bezierCurveTo(r * 1.02, -r * 0.58, r * 0.98, r * 0.52, 0, r * 1.02);
    ctx.closePath();
    ctx.fillStyle = '#eb2f55';
    ctx.fill();

    // 左上高光
    ctx.fillStyle = '#ff6b8b';
    ctx.beginPath();
    ctx.ellipse(-r * 0.26, -r * 0.28, r * 0.28, r * 0.2, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // 籽点
    ctx.fillStyle = '#ffe99e';
    const seeds = [[-0.36, -0.18], [0, -0.08], [0.36, -0.18], [-0.24, 0.25], [0.24, 0.25], [0, 0.56]];
    for (let i = 0; i < seeds.length; i++) {
      ctx.beginPath();
      ctx.ellipse(seeds[i][0] * r, seeds[i][1] * r, r * 0.065, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // 绿叶冠
    ctx.fillStyle = '#4ad66d';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.52);
    ctx.lineTo(-r * 0.55, -r * 0.88);
    ctx.lineTo(-r * 0.18, -r * 0.84);
    ctx.lineTo(0, -r * 1.12);
    ctx.lineTo(r * 0.18, -r * 0.84);
    ctx.lineTo(r * 0.55, -r * 0.88);
    ctx.closePath();
    ctx.fill();
  } else if (type === 1) {
    // 柠檬：明黄微斜椭圆 + 高光 + 小叶
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(-r * 1.06, 0);
    ctx.bezierCurveTo(-r * 0.82, -r * 0.84, r * 0.82, -r * 0.84, r * 1.06, 0);
    ctx.bezierCurveTo(r * 0.82, r * 0.84, -r * 0.82, r * 0.84, -r * 1.06, 0);
    ctx.closePath();
    ctx.fillStyle = '#f5c418';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-r * 0.06, -r * 0.12, r * 0.68, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe359';
    ctx.fill();

    ctx.fillStyle = '#fff8c9';
    ctx.beginPath();
    ctx.ellipse(-r * 0.24, -r * 0.3, r * 0.32, r * 0.13, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ad66d';
    ctx.beginPath();
    ctx.ellipse(r * 0.62, -r * 0.58, r * 0.32, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 2) {
    // 葡萄：倒三角紫果串 + 高光点 + 绿梗
    ctx.strokeStyle = '#52c468';
    ctx.lineWidth = Math.max(2, r * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.18, -r * 1.06, r * 0.44, -r * 0.94);
    ctx.stroke();

    const berries = [
      [-0.44, -0.34], [0, -0.38], [0.44, -0.34],
      [-0.24, 0.1], [0.24, 0.1],
      [0, 0.56],
    ];
    const br = r * 0.35;
    for (let i = 0; i < berries.length; i++) {
      const bx = berries[i][0] * r;
      const by = berries[i][1] * r;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = '#7e33d1';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(bx - br * 0.12, by - br * 0.12, br * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = '#a35ef0';
      ctx.fill();

      ctx.fillStyle = '#e7ceff';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 3) {
    // 橙子：饱满圆橘 + 亮面 + 绿叶
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.9, 0, Math.PI * 2);
    ctx.fillStyle = '#e86f0c';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-r * 0.08, -r * 0.02, r * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = '#ff942e';
    ctx.fill();

    ctx.fillStyle = '#ffd599';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.26, r * 0.25, r * 0.14, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5c3c1e';
    ctx.fillRect(-r * 0.07, -r * 0.98, r * 0.14, r * 0.28);

    ctx.fillStyle = '#4ad66d';
    ctx.beginPath();
    ctx.ellipse(r * 0.36, -r * 0.82, r * 0.36, r * 0.18, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 猕猴桃切面：棕皮 + 翡翠果肉 + 浅黄心 + 放射黑籽
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.fillStyle = '#8b5a2b';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = '#5cb82e';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = '#8be04e';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.26, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f2ffcf';
    ctx.fill();

    ctx.fillStyle = '#1e2718';
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.ellipse(Math.cos(ang) * r * 0.48, Math.sin(ang) * r * 0.48, r * 0.075, r * 0.045, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
