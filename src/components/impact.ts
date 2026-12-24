// Draw a tapered cut and directional fragments in the target's local space.
export function drawImpact(ctx: CanvasRenderingContext2D, x: number, y: number,
  direction: number, progress: number, color: string, heavy: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction, 1);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = (1 - progress) ** 2;
  ctx.rotate(-0.72);
  const radius = (heavy ? 108 : 78) * (0.45 + progress);
  const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  bloom.addColorStop(0, '#fffce7');
  bloom.addColorStop(0.28, color + 'a0');
  bloom.addColorStop(1, color + '00');
  ctx.fillStyle = bloom;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.fillStyle = color;
  for (let i = 0; i < (heavy ? 19 : 11); i++) {
    ctx.save();
    ctx.rotate(2.4 * i);
    const distance = (1 - (1 - progress) ** 3) * (48 + i * 33 % 64);
    ctx.beginPath();
    ctx.moveTo(distance, -2);
    ctx.lineTo(distance + (12 + i * 17 % 35) * (1 - progress), 0);
    ctx.lineTo(distance, 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#fffcec';
  ctx.beginPath();
  ctx.moveTo(-radius * 1.6, 10);
  ctx.quadraticCurveTo(0, -18, radius * 1.6, 4);
  ctx.quadraticCurveTo(0, -2, -radius * 1.6, 10);
  ctx.fill();
  ctx.restore();
}
