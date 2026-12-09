import { useEffect, useRef } from 'react';

interface MeteorShowerOverlayProps {
  intensity: 'subtle' | 'shower';
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  color: string;
  width: number;
}

interface SparkleDust {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  color: string;
}

export function MeteorShowerOverlay({ intensity }: MeteorShowerOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const meteors: Meteor[] = [];
    let sparkles: SparkleDust[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const dustCount = intensity === 'shower' ? 56 : 22;
      const palette = ['#fef08a', '#bae6fd', '#e0e7ff', '#ffffff'];
      sparkles = Array.from({ length: dustCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.4 + 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.02 + Math.random() * 0.025,
        color: palette[Math.floor(Math.random() * palette.length)],
      }));
    };

    resize();
    window.addEventListener('resize', resize);

    const spawnMeteor = () => {
      const isGold = Math.random() < 0.48;
      const speed = intensity === 'shower' ? 7 + Math.random() * 6 : 5.5 + Math.random() * 4;
      const angle = (22 + Math.random() * 16) * (Math.PI / 180);
      meteors.push({
        x: Math.random() * width * 0.9 - width * 0.1,
        y: Math.random() * height * 0.48 - 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: intensity === 'shower' ? 90 + Math.random() * 95 : 70 + Math.random() * 55,
        life: 0,
        maxLife: 38 + Math.floor(Math.random() * 28),
        color: isGold ? '253, 224, 71' : '186, 230, 253',
        width: isGold ? 2.1 : 1.6,
      });
    };

    // Kick off 1-2 meteors right away in shower mode for immediate delight
    if (intensity === 'shower') {
      spawnMeteor();
      setTimeout(spawnMeteor, 450);
    }

    let tick = 0;
    const render = () => {
      tick += 1;
      ctx.clearRect(0, 0, width, height);

      // Ambient twinkling starlight dust above map
      for (const s of sparkles) {
        const a = (intensity === 'shower' ? 0.55 : 0.25) * (0.45 + 0.55 * Math.sin(tick * s.speed + s.phase));
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const spawnChance = intensity === 'shower' ? 0.048 : 0.011;
      const maxMeteors = intensity === 'shower' ? 8 : 2;
      if (Math.random() < spawnChance && meteors.length < maxMeteors) {
        spawnMeteor();
      }

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.x += m.vx;
        m.y += m.vy;
        m.life += 1;

        const progress = m.life / m.maxLife;
        const alpha = Math.sin(progress * Math.PI) * (intensity === 'shower' ? 0.92 : 0.65);
        const speedMag = Math.hypot(m.vx, m.vy) || 1;
        const tailX = m.x - (m.vx / speedMag) * m.length;
        const tailY = m.y - (m.vy / speedMag) * m.length;

        const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
        grad.addColorStop(0.22, `rgba(${m.color}, ${alpha * 0.85})`);
        grad.addColorStop(1, `rgba(${m.color}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = m.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        // Blazing head glow
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.width * 1.15, 0, Math.PI * 2);
        ctx.fill();

        if (m.life >= m.maxLife || m.x > width + 120 || m.y > height + 120) {
          meteors.splice(i, 1);
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[15]"
      aria-hidden="true"
    />
  );
}
