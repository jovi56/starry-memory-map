import { useEffect, useRef } from 'react';
import { useAppTheme } from '../utils/theme';

interface Particle {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  hue: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

export function StarryCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useAppTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { effect, nebula1, nebula2, particles: hues, streakColor } = theme.canvas;
    const isLight = theme.mode === 'light';

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let items: Particle[] = [];
    const shooters: ShootingStar[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const density =
        effect === 'petals' ? 17000 : effect === 'bokeh' ? 24000 : effect === 'dust' ? 14000 : 6500;
      const cap = effect === 'bokeh' ? 42 : effect === 'petals' ? 70 : effect === 'dust' ? 90 : 210;
      const count = Math.min(cap, Math.max(24, Math.floor((width * height) / density)));

      items = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r:
          effect === 'bokeh'
            ? Math.random() * 14 + 6
            : effect === 'petals'
              ? Math.random() * 4.5 + 2.5
              : effect === 'dust'
                ? Math.random() * 2.2 + 0.7
                : Math.random() * 1.5 + 0.35,
        baseAlpha:
          effect === 'bokeh'
            ? Math.random() * 0.14 + 0.05
            : effect === 'dust'
              ? Math.random() * 0.35 + 0.14
              : effect === 'petals'
                ? Math.random() * 0.55 + 0.25
                : Math.random() * 0.65 + 0.2,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.015 + 0.005,
        vx:
          effect === 'petals'
            ? -(Math.random() * 0.45 + 0.15)
            : effect === 'dust'
              ? (Math.random() - 0.5) * 0.22
              : effect === 'bokeh'
                ? (Math.random() - 0.5) * 0.18
                : 0,
        vy:
          effect === 'petals'
            ? Math.random() * 0.55 + 0.25
            : effect === 'dust'
              ? -(Math.random() * 0.2 + 0.06)
              : effect === 'bokeh'
                ? -(Math.random() * 0.16 + 0.05)
                : 0,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.03,
        hue: hues[Math.floor(Math.random() * hues.length)],
      }));
    };

    resize();
    window.addEventListener('resize', resize);

    let tick = 0;
    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Ambient atmospheric nebula / sunlit clouds
      const g1 = ctx.createRadialGradient(
        width * 0.2,
        height * 0.18,
        10,
        width * 0.2,
        height * 0.18,
        width * 0.48
      );
      g1.addColorStop(0, nebula1);
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * 0.82,
        height * 0.72,
        10,
        width * 0.82,
        height * 0.72,
        width * 0.5
      );
      g2.addColorStop(0, nebula2);
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Flowing Aurora Borealis ribbons in Aurora theme
      if (effect === 'aurora') {
        ctx.save();
        for (let band = 0; band < 2; band++) {
          const yBase = height * (0.2 + band * 0.14);
          const grad = ctx.createLinearGradient(0, yBase - 80, width, yBase + 90);
          grad.addColorStop(0, 'rgba(52, 211, 153, 0)');
          grad.addColorStop(0.32, band === 0 ? 'rgba(52, 211, 153, 0.11)' : 'rgba(45, 212, 191, 0.09)');
          grad.addColorStop(0.68, band === 0 ? 'rgba(139, 92, 246, 0.09)' : 'rgba(52, 211, 153, 0.08)');
          grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, yBase);
          for (let x = 0; x <= width; x += 60) {
            const wave =
              Math.sin(x * 0.004 + tick * 0.012 + band * 1.8) * 34 +
              Math.cos(x * 0.0022 - tick * 0.008) * 20;
            ctx.lineTo(x, yBase + wave);
          }
          ctx.lineTo(width, yBase + 115);
          ctx.lineTo(0, yBase + 115);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Render theme particles
      for (const p of items) {
        if (effect === 'petals') {
          p.x += p.vx + Math.sin(tick * 0.018 + p.phase) * 0.35;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.y > height + 12) {
            p.y = -10;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 10;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.baseAlpha * (0.72 + 0.28 * Math.sin(tick * p.speed + p.phase));
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.15, p.r * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effect === 'bokeh' || effect === 'dust') {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -20) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;

          const alpha = p.baseAlpha * (0.7 + 0.3 * Math.sin(tick * p.speed + p.phase));
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Twinkling stars (Starry & Aurora)
          const alpha = p.baseAlpha * (0.65 + 0.35 * Math.sin(tick * p.speed + p.phase));
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Occasional shooting star in dark sky themes
      if (!isLight && Math.random() < 0.004 && shooters.length < 2) {
        shooters.push({
          x: Math.random() * width * 0.8 + width * 0.1,
          y: Math.random() * height * 0.35,
          vx: 4 + Math.random() * 3,
          vy: 2 + Math.random() * 2,
          len: 55 + Math.random() * 45,
          life: 0,
          maxLife: 45,
        });
      }

      for (let i = shooters.length - 1; i >= 0; i--) {
        const sh = shooters[i];
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.life += 1;
        const opacity = Math.sin((sh.life / sh.maxLife) * Math.PI) * 0.72;
        const grad = ctx.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 8, sh.y - sh.vy * 8);
        grad.addColorStop(0, `rgba(${streakColor}, ${opacity})`);
        grad.addColorStop(1, `rgba(${streakColor}, 0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 8, sh.y - sh.vy * 8);
        ctx.stroke();

        if (sh.life >= sh.maxLife) {
          shooters.splice(i, 1);
        }
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 opacity-90"
      aria-hidden="true"
    />
  );
}
