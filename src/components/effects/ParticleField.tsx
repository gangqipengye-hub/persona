import { useEffect, useRef } from 'react';
import { useConfig } from '../../app/ConfigProvider';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

interface Mote {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  spin: number;
  angle: number;
  color: string;
  alpha: number;
}

export default function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { config } = useConfig();
  const reduced = usePrefersReducedMotion();
  const enabled = config.theme.effects.particles && !reduced;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let motes: Mote[] = [];
    let frame = 0;
    let last = performance.now();
    let visible = document.visibilityState === "visible";

    const makeMote = (randomY = true): Mote => {
      const red = Math.random() > 0.55;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : height + 20,
        size: 1 + Math.random() * (width < 720 ? 3 : 5),
        speed: 9 + Math.random() * 26,
        drift: (Math.random() - 0.5) * 16,
        spin: (Math.random() - 0.5) * 2,
        angle: Math.random() * Math.PI,
        color: red ? config.theme.colors.primary : config.theme.colors.foreground,
        alpha: 0.06 + Math.random() * 0.2,
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = width < 720 ? 14 : width < 1200 ? 26 : 38;
      motes = Array.from({ length: count }, () => makeMote());
      last = performance.now();
    };

    const draw = (time: number) => {
      frame = 0;
      if (!visible) return;
      frame = requestAnimationFrame(draw);
      if (document.documentElement.classList.contains('pc-transitioning')) {
        last = time;
        return;
      }
      const delta = Math.min(40, time - last) / 1000;
      last = time;
      const speed = config.effects.animationSpeed;
      context.clearRect(0, 0, width, height);
      for (let index = 0; index < motes.length; index += 1) {
        const mote = motes[index];
        mote.y -= mote.speed * delta * speed;
        mote.x += Math.sin(time * 0.0004 + mote.angle) * mote.drift * delta;
        mote.angle += mote.spin * delta;
        if (mote.y < -24) motes[index] = makeMote(false);
        context.save();
        context.translate(mote.x, mote.y);
        context.rotate(mote.angle);
        context.globalAlpha = mote.alpha;
        context.fillStyle = mote.color;
        context.fillRect(-mote.size / 2, -mote.size / 2, mote.size, mote.size * 1.8);
        context.restore();
      }
    };

    const onVisibility = () => {
      visible = document.visibilityState === 'visible';
      last = performance.now();
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) {
        frame = requestAnimationFrame(draw);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    if (visible) frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, config.theme.colors.primary, config.theme.colors.foreground, config.effects.animationSpeed]);

  if (!enabled) return null;
  return <canvas ref={canvasRef} className="particle-field" aria-hidden="true" />;
}
