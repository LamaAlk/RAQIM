import { useEffect, useRef } from 'react';
import type React from 'react';

/** The line-art book whose pages keep turning, with the percentage inside its spine.
 * The pages turn faster as loading goes on. Pass `progress` (0–1) when the real progress is known;
 * otherwise the percentage advances on its own and slows near the end, never reaching 100 by itself.
 * Adapted from the owner's book loader; original inspiration: https://codepen.io/aaroniker/pen/zYOewEP
 * size: px per «ch» unit (10 = the full loader; below 7 the percentage is hidden, too small to read). Colour follows the text colour unless given. */
export function BookLoader({ size = 10, color = 'currentColor', label, progress, className = '' }: {
  size?: number; color?: string; label?: string; progress?: number; className?: string;
}) {
  const pages = useRef<(HTMLDivElement | null)[]>([]);
  const percent = useRef<HTMLSpanElement>(null);
  const target = useRef(progress);
  target.current = progress;

  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let last = start, phase = .35, shown = 0, frame = 0;
    let known = target.current, knownAt = start;
    const tick = (now: number) => {
      const dt = Math.min(.1, (now - last) / 1000);
      last = now;
      const real = target.current;
      if (real !== known) { known = real; knownAt = now; }
      // the goal: the real progress plus a little creep while waiting for the next step, or a soft curve when unknown
      const since = (now - knownAt) / 1000;
      const goal = real == null
        ? .95 * (1 - Math.exp(-(now - start) / 2600))
        : Math.min(.99, Math.max(0, real) + (real >= 1 ? 0 : .09 * (1 - Math.exp(-since / 1.4))));
      shown += (Math.max(shown, goal) - shown) * Math.min(1, dt * 6);
      if (percent.current) percent.current.textContent = Math.round(shown * 100).toLocaleString('ar-EG') + '٪';
      // pages turn every ~0.9 s at the start and every ~0.35 s near the end
      phase += dt / (.9 - .55 * shown);
      if (!still) pages.current.forEach((page, i) => {
        if (!page) return;
        const t = (((phase - i / 4) % 1) + 1) % 1;
        const eased = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        page.style.transform = `rotate(${-180 * eased}deg)`;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="raqim-book-loader-frame" style={{ fontSize: size, '--loader-color': color } as React.CSSProperties}>
        <div className="raqim-book-loader" aria-hidden="true">
          <div className="spine" />
          {[0, 1, 2, 3].map(i => <div key={i} ref={el => { pages.current[i] = el; }} className="page driven" />)}
          <div className="page static right" /><div className="page static left" />
        </div>
        {size >= 7 && <span ref={percent} className="raqim-book-loader-percent">٠٪</span>}
      </div>
      {label ? <span className="text-xs">{label}</span> : <span className="sr-only">جارٍ التحميل</span>}
    </div>
  );
}
