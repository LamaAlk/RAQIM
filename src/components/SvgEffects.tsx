import React from 'react';

/**
 * High-End SVG Vector Effects Library for Quran KPIs & Lama Planner
 * Features:
 * - Parametric Organic Contour Waves (خطوط الكنتور الانسيابية الفاخرة)
 * - Islamic Arabesque Watermarks & Rosettes (الزخارف الهندسية والنباتية الإسلامية)
 * - Authentic Quranic Ayah Markers (علامة نهاية الآية ۞ بالرقم العربي)
 * - Ornate Surah Header Cartouche (تاج وإطار رأس السورة)
 * - 3D Tactile Beads for Misbaha (حبات السبحة المجسمة بإضاءات كروية)
 * - SVG Luminous Glow & Parchment Texture Filters (فلاتر الإضاءة النورانية وتعتيق الورق)
 */

/**
 * 1. Global SVG Filter Definitions (placed once or embedded transparently)
 */
export const SvgFilterDefs: React.FC = () => {
  return (
    <svg className="absolute w-0 h-0 pointer-events-none overflow-hidden" aria-hidden="true">
      <defs>
        {/* Soft Terracotta Glow */}
        <filter id="terracotta-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>

        {/* Spiritual Sage Glow */}
        <filter id="sage-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>

        {/* Golden Divine Halo */}
        <filter id="divine-halo" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="8" result="blur" />
          <feFlood floodColor="#E8C59A" floodOpacity="0.4" result="color" />
          <feComposite in2="blur" operator="in" result="shadow" />
          <feComposite in="SourceGraphic" in2="shadow" operator="over" />
        </filter>

        {/* Subtle Quranic Parchment / Linen Texture */}
        <filter id="paper-texture" x="0%" y="0%" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="4" result="noise" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0.98   0 0 0 0 0.96   0 0 0 0 0.94   0 0 0 0.04 0"
            result="coloredNoise"
          />
          <feBlend in="SourceGraphic" in2="coloredNoise" mode="multiply" />
        </filter>

        {/* Tactile 3D Bead Radial Shader */}
        <radialGradient id="terracotta-bead-grad" cx="35%" cy="30%" r="65%" fx="30%" fy="25%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="25%" stopColor="#9C5A4D" />
          <stop offset="70%" stopColor="#733E33" />
          <stop offset="100%" stopColor="#4A221A" />
        </radialGradient>

        <radialGradient id="sage-bead-grad" cx="35%" cy="30%" r="65%" fx="30%" fy="25%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
          <stop offset="30%" stopColor="#9DB69B" />
          <stop offset="75%" stopColor="#7A9378" />
          <stop offset="100%" stopColor="#465844" />
        </radialGradient>

        <radialGradient id="gold-bead-grad" cx="35%" cy="30%" r="65%" fx="30%" fy="25%">
          <stop offset="0%" stopColor="#FFF8E7" stopOpacity="0.95" />
          <stop offset="30%" stopColor="#E6C48B" />
          <stop offset="75%" stopColor="#C49B58" />
          <stop offset="100%" stopColor="#7A5822" />
        </radialGradient>

        {/* Smooth Drop Shadow for SVG Elements */}
        <filter id="svg-subtle-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#3A231E" floodOpacity="0.12" />
        </filter>
      </defs>
    </svg>
  );
};

/**
 * 2. Parametric Organic Topographic Contour Waves (تأثير خطوط الكنتور والانسياب الفاخر)
 */

/**
 * 3. Islamic Arabesque Rosette / Mandala Watermark (خاتم وزخرفة إسلامية هندسية)
 */

/**
 * 4. Authentic Quranic Ayah Rosette Marker (علامة نهاية الآية القرآنية ۞ مع الرقم)
 */
interface AyahRosetteProps {
  verseNumber: number;
  className?: string;
  size?: number;
  color?: string;
  badgeBg?: string;
}

export const SvgAyahRosette: React.FC<AyahRosetteProps> = ({
  verseNumber,
  className = '',
  size = 32,
  color = '#733E33',
  badgeBg = '#FAF4EE',
}) => {
  // Convert number to Arabic digits
  const arabicDigits = verseNumber
    .toString()
    .replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[parseInt(d, 10)]);

  return (
    <span
      className={`inline-flex items-center justify-center align-middle mx-1 select-none ${className}`}
      style={{ width: size, height: size }}
      title={`الآية ${verseNumber}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full shrink-0"
      >
        {/* Soft Background Rosette Fill */}
        <circle cx="20" cy="20" r="17" fill={badgeBg} />

        {/* Outer 8-lobed Islamic Scalloped Petals */}
        <path
          d="M20 3 
             C23 3 25 5 28 6 
             C30 8 33 9 34 12 
             C36 15 36 18 37 20 
             C36 22 36 25 34 28 
             C33 31 30 32 28 34 
             C25 35 23 37 20 37 
             C17 37 15 35 12 34 
             C10 32 7 31 6 28 
             C4 25 4 22 3 20 
             C4 18 4 15 6 12 
             C7 9 10 8 12 6 
             C15 5 17 3 20 3 Z"
          stroke={color}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Inner Precision Ring */}
        <circle cx="20" cy="20" r="13" stroke={color} strokeWidth="0.8" strokeDasharray="1.5 1.5" />
        <circle cx="20" cy="20" r="11" stroke={color} strokeWidth="0.6" />

        {/* Tiny Arabesque Accents at 4 Corners */}
        <circle cx="20" cy="5.5" r="0.8" fill={color} />
        <circle cx="20" cy="34.5" r="0.8" fill={color} />
        <circle cx="5.5" cy="20" r="0.8" fill={color} />
        <circle cx="34.5" cy="20" r="0.8" fill={color} />

        {/* Centered Arabic Verse Number */}
        <text
          x="20"
          y="23.5"
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fontFamily="Tajawal, sans-serif"
          fill={color}
        >
          {arabicDigits}
        </text>
      </svg>
    </span>
  );
};

/**
 * 5. Ornate Surah Header Cartouche / Banner (إطار وتاج رأس السورة القرآني الفاخر)
 */
interface SurahHeaderProps {
  surahName: string;
  versesCount: number;
  revelationType?: string; // 'مكية' | 'مدنية'
  className?: string;
}

export const SvgSurahHeader: React.FC<SurahHeaderProps> = ({
  surahName,
  versesCount,
  revelationType = 'مكية',
  className = '',
}) => {
  return (
    <div className={`relative w-full my-4 py-2 px-3 flex flex-col items-center justify-center select-none ${className}`}>
      <div className="relative w-full max-w-xl mx-auto">
        {/* Background Islamic Ornate Frame SVG */}
        <svg
          className="w-full h-auto drop-shadow-xs"
          viewBox="0 0 540 86"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="surah-border-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8C736C" stopOpacity="0.4" />
              <stop offset="25%" stopColor="#733E33" />
              <stop offset="50%" stopColor="#C99E66" />
              <stop offset="75%" stopColor="#733E33" />
              <stop offset="100%" stopColor="#8C736C" stopOpacity="0.4" />
            </linearGradient>

            <linearGradient id="surah-bg-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FAF4EF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#F5ECE5" stopOpacity="0.98" />
            </linearGradient>
          </defs>

          {/* Central Arabesque Cartouche Shape with Inset Corners */}
          <path
            d="M 30 14 
               L 60 14 C 70 8, 80 8, 90 14 
               L 450 14 C 460 8, 470 8, 480 14 
               L 510 14 C 522 14, 530 22, 530 34 
               L 530 52 C 530 64, 522 72, 510 72 
               L 480 72 C 470 78, 460 78, 450 72 
               L 90 72 C 80 78, 70 78, 60 72 
               L 30 72 C 18 72, 10 64, 10 52 
               L 10 34 C 10 22, 18 14, 30 14 Z"
            fill="url(#surah-bg-grad)"
            stroke="url(#surah-border-grad)"
            strokeWidth="2"
          />

          {/* Inner Golden Tracery Line */}
          <path
            d="M 32 18 L 508 18 C 516 18, 524 24, 524 34 L 524 52 C 524 62, 516 68, 508 68 L 32 68 C 24 68, 16 62, 16 52 L 16 34 C 16 24, 24 18, 32 18 Z"
            stroke="#C99E66"
            strokeWidth="0.8"
            strokeDasharray="4 2"
            opacity="0.8"
          />

          {/* Left Floral Palmette Wing */}
          <g transform="translate(18, 25)" stroke="#733E33" strokeWidth="1.2" fill="none">
            <path d="M 0 18 C 12 18, 18 6, 28 6 C 20 16, 24 28, 12 28 Z" fill="#F0E0D6" />
            <circle cx="12" cy="18" r="2.5" fill="#733E33" />
            <path d="M 24 18 L 36 18" strokeLinecap="round" />
          </g>

          {/* Right Floral Palmette Wing (Flipped) */}
          <g transform="translate(522, 25) scale(-1, 1)" stroke="#733E33" strokeWidth="1.2" fill="none">
            <path d="M 0 18 C 12 18, 18 6, 28 6 C 20 16, 24 28, 12 28 Z" fill="#F0E0D6" />
            <circle cx="12" cy="18" r="2.5" fill="#733E33" />
            <path d="M 24 18 L 36 18" strokeLinecap="round" />
          </g>

          {/* Central Top Mihrab Arch Accent */}
          <path
            d="M 250 14 C 255 4, 285 4, 290 14"
            stroke="#733E33"
            strokeWidth="2"
            fill="#FAF4EF"
          />
          <circle cx="270" cy="5" r="2" fill="#C99E66" />

          {/* Central Bottom Accent */}
          <path
            d="M 250 72 C 255 82, 285 82, 290 72"
            stroke="#733E33"
            strokeWidth="2"
            fill="#FAF4EF"
          />
          <circle cx="270" cy="81" r="2" fill="#C99E66" />
        </svg>

        {/* Content Over the Banner */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <h3 className="font-quran text-2xl sm:text-3xl font-black text-[#733E33] leading-none mb-1 tracking-wide">
            سُورَةُ {surahName}
          </h3>
          <div className="flex items-center gap-3 text-[11px] font-tajawal font-bold text-[#8C736C]">
            <span className="text-[#7A9378]">{revelationType}</span>
            <span className="w-1 h-1 rounded-full bg-[#C99E66]"></span>
            <span>آياتُها {versesCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 6. Tactile 3D Circular Rosary with Shaded Vector Beads (مسبحة إلكترونية ثلاثية الأبعاد بخرز متوهج)
 */

/**
 * 7. Islamic Corner Flourish (زاوية زخرفية إسلامية للبطاقات والإطارات)
 */

/**
 * 8. Dynamic Luminous Circular Progress (حلقة إنجاز متباينة مع رأس متوهج)
 */
