import React from 'react';

/* ١. مسارات SVG المرسومة بلا خلفية وقابلة للتلوين بالكامل لجميع الأرقام والرموز */
export const CALLIGRAPHIC_GLYPHS: Record<string, { w: number; d: string }> = {
  '0': {
    w: 58,
    d: 'M29 36 C36 44 43 50 49 54 C42 60 35 67 29 74 C23 67 16 60 9 54 C15 50 22 44 29 36 Z',
  },
  '1': {
    w: 44,
    d: 'M25 6 C29 19 32 45 33 78 C27 85 23 93 20 100 C18 76 13 48 6 32 C14 23 20 14 25 6 Z',
  },
  '2': {
    w: 68,
    d: 'M20 6 C26 24 38 35 51 35 C60 35 64 26 65 11 L67 11 C67 36 57 59 38 61 C31 62 25 59 21 56 C25 70 29 82 32 90 C28 95 25 100 22 106 C19 80 12 49 4 31 C11 22 16 14 20 6 Z',
  },
  '3': {
    w: 78,
    d: 'M18 6 C23 23 32 33 43 33 C53 33 59 24 62 11 L64 11 C63 18 62 24 64 28 C67 33 73 33 76 11 L78 11 C78 36 69 57 54 58 C47 58 42 54 39 48 C34 55 27 59 19 59 C15 59 12 58 9 56 C14 71 19 84 22 93 C18 98 15 102 13 107 C10 81 5 51 1 30 C8 22 13 14 18 6 Z',
  },
  '4': {
    w: 66,
    d: 'M54 10 L49 34 C31 35 16 40 13 46 C12 49 22 52 46 52 L44 66 C23 67 11 72 10 78 C9 83 22 85 45 83 C51 82 57 81 62 79 L62 81 C54 85 49 91 48 98 C40 102 31 103 23 102 C11 101 5 94 6 84 C7 76 12 70 22 66 C13 62 9 56 10 47 C12 31 30 14 54 10 Z',
  },
  '5': {
    w: 68,
    d: 'M34 22 C52 22 64 41 64 66 C64 87 52 101 34 101 C16 101 4 87 4 66 C4 41 16 22 34 22 Z M34 42 C18 42 8 50 7 61 C8 73 19 80 35 80 C50 80 60 74 62 65 C60 51 49 42 34 42 Z',
  },
  '6': {
    w: 64,
    d: 'M12 10 C28 13 44 13 58 10 C54 29 55 56 62 74 C55 81 50 90 48 100 L46 100 C40 82 39 54 44 33 C32 37 19 37 8 34 L12 10 Z',
  },
  '7': {
    w: 68,
    d: 'M16 12 C23 26 30 47 35 68 C41 47 48 26 55 12 L57 12 C57 22 59 31 62 39 C51 54 41 75 35 96 L33 96 C26 75 16 54 6 41 C9 31 13 21 16 12 Z',
  },
  '8': {
    w: 68,
    d: 'M34 12 C41 33 51 54 62 67 C59 77 55 87 52 96 C45 82 38 61 33 40 C27 61 20 82 13 96 L11 96 C11 86 9 77 6 69 C17 54 27 33 34 12 Z',
  },
  '9': {
    w: 66,
    d: 'M27 10 C42 10 51 24 61 52 L65 65 C58 76 56 89 58 102 C50 84 42 63 36 41 C33 31 27 25 18 24 C10 23 6 29 6 36 C6 44 14 48 28 48 C34 48 39 47 43 46 C37 51 34 57 34 64 C27 65 20 65 14 62 C5 58 2 49 2 38 C2 22 13 10 27 10 Z',
  },
  ':': {
    w: 22,
    d: 'M11 36 L16 42 L11 48 L6 42 Z M11 66 L16 72 L11 78 L6 72 Z',
  },
  '-': {
    w: 36,
    d: 'M6 52 L30 50 L28 58 L4 60 Z',
  },
  '+': {
    w: 40,
    d: 'M17 34 L23 34 L23 51 L35 51 L35 57 L23 57 L23 74 L17 74 L17 57 L5 57 L5 51 L17 51 Z',
  },
};

export function normalizeDigits(str: string | number): string {
  return String(str)
    .replace(/[٠-٩]/g, (d) => '0123456789'['٠١٢٣٤٥٦٧٨٩'.indexOf(d)])
    .replace(/[۰-۹]/g, (d) => '0123456789'['۰۱۲۳۴۵۶۷۸۹'.indexOf(d)]);
}

export const SvgDigits: React.FC<{ value: string | number; scaleMultiplier?: number }> = ({
  value,
  scaleMultiplier = 1.25,
}) => {
  const clean = normalizeDigits(value);
  const chars = clean.split('');
  const gap = 3;
  let x = 0;
  const items: { d: string; x: number; key: string }[] = [];

  chars.forEach((ch, idx) => {
    const g = CALLIGRAPHIC_GLYPHS[ch];
    if (!g) return;
    items.push({ d: g.d, x, key: `${idx}_${ch}` });
    x += g.w + gap;
  });

  const vw = Math.max(18, x - gap);

  return (
    <span
      className="rd-svg-glyph-run is-num"
      style={{ fontSize: `${scaleMultiplier}em` }}
      aria-label={clean}
    >
      <svg
        viewBox={`0 0 ${vw} 110`}
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {items.map((it) => (
          <path key={it.key} d={it.d} transform={`translate(${it.x}, 0)`} />
        ))}
      </svg>
    </span>
  );
};

export const SvgRichText: React.FC<{ text: string; scaleMultiplier?: number }> = ({
  text,
  scaleMultiplier = 1.25,
}) => {
  const normalized = normalizeDigits(text);
  const parts = normalized.split(/([0-9]+(?::[0-9]+)?)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^[0-9]+(?::[0-9]+)?$/.test(part)) {
          return <SvgDigits key={idx} value={part} scaleMultiplier={scaleMultiplier} />;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

export const SvgDialGlyphGroup: React.FC<{
  asciiStr: string;
  cx: number;
  cy: number;
  baseHeight: number;
  fill: string;
  opacity?: number;
  shrinkMinutes?: boolean;
}> = ({ asciiStr, cx, cy, baseHeight, fill, opacity = 1, shrinkMinutes = true }) => {
  const clean = normalizeDigits(asciiStr);
  const chars = clean.split('');
  const gap = 3;
  const colonIdx = chars.indexOf(':');

  const items = chars
    .map((ch, idx) => {
      const g = CALLIGRAPHIC_GLYPHS[ch];
      if (!g) return null;
      const isColon = ch === ':';
      const isMinDigit = shrinkMinutes && colonIdx !== -1 && idx > colonIdx;
      const scaleFactor = isColon ? 0.88 : isMinDigit ? 0.84 : 1.0;
      return { ch, idx, g, scaleFactor, w: g.w * scaleFactor };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (items.length === 0) return null;

  const totalUnitW = items.reduce((acc, it) => acc + it.w, 0) + gap * (items.length - 1);
  const unitScale = baseHeight / 100;
  const totalPxW = totalUnitW * unitScale;

  let cursorX = cx - totalPxW / 2;

  return (
    <g fill={fill} fillOpacity={opacity.toFixed(2)}>
      {items.map((it) => {
        const s = unitScale * it.scaleFactor;
        const yOffset = cy - 56 * s;
        const xPos = cursorX;
        cursorX += (it.w + gap) * unitScale;
        return (
          <path
            key={`${it.idx}_${it.ch}`}
            d={it.g.d}
            transform={`translate(${xPos.toFixed(2)}, ${yOffset.toFixed(2)}) scale(${s.toFixed(4)})`}
          />
        );
      })}
    </g>
  );
};
