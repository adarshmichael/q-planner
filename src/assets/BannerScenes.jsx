import React from 'react';

export const BANNER_SCENES = [
  {
    id: 'auto',
    label: 'Live sky',
    description: 'Cherry landscape synced to time of day',
  },
  {
    id: 'morning',
    label: 'Morning',
    description: 'Soft dawn blush & rising sun',
  },
  {
    id: 'afternoon',
    label: 'Cherry blossom',
    description: 'Clear spring sky, Fuji & calm lake',
  },
  {
    id: 'night',
    label: 'Night moon',
    description: 'Quiet twilight sky, stars & glowing moon',
  },
  {
    id: 'lake',
    label: 'Misty lake',
    description: 'Calm morning water & pale clouds',
  },
  {
    id: 'lavender',
    label: 'Lavender dusk',
    description: 'Evening hills framed by blossom mist',
  },
];

export function resolveTimeOfDay(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'afternoon';
  return 'night';
}

export function resolveActiveScene(scenePref = 'auto', now = new Date()) {
  if (!scenePref || scenePref === 'auto' || scenePref === 'cherry') {
    return resolveTimeOfDay(now);
  }
  return scenePref;
}

const SKY_PALETTES = {
  morning: {
    sky0: '#C9DFEE',
    sky1: '#F9E6EA',
    sky2: '#FDE7DF',
    orbColor: '#FFF3CC',
    orbHalo: '#FFE4B5',
    orbX: 820,
    orbY: 138,
    orbR: 44,
    fuji0: '#C1CEDF',
    fuji1: '#EADAE5',
    snow: '#FFF9FA',
    treeline: '#F9CAD8',
    bank: '#C4DCB0',
    water0: '#CFE1ED',
    water1: '#EEDCE6',
    reflect: '#FFEBD0',
    trunk: '#6B4749',
    bloomA: '#F9C4D6',
    bloomB: '#F7B0C7',
    bloomC: '#FCD5E1',
    bloomD: '#FDE1E9',
    bloomE: '#F0A4BE',
    grass0: '#BBD4A2',
    grass1: '#98B77C',
    cloud: '#FFFFFF',
    cloudOpacity: 0.78,
    isNight: false,
  },
  afternoon: {
    sky0: '#CDE2F0',
    sky1: '#EDE8F1',
    sky2: '#FBE3EB',
    orbColor: '#FFFADB',
    orbHalo: '#FFF6C2',
    orbX: 888,
    orbY: 118,
    orbR: 46,
    fuji0: '#C5D1E1',
    fuji1: '#E0D9E6',
    snow: '#FFFFFF',
    treeline: '#F8C6D6',
    bank: '#CBE0B6',
    water0: '#D4E4EE',
    water1: '#DCE8F0',
    reflect: '#FADCE5',
    trunk: '#6E4A4B',
    bloomA: '#F8BDD0',
    bloomB: '#F6B0C6',
    bloomC: '#FACAD9',
    bloomD: '#FCD8E3',
    bloomE: '#F4A5BE',
    grass0: '#B8D09E',
    grass1: '#96B57B',
    cloud: '#FFFFFF',
    cloudOpacity: 0.72,
    isNight: false,
  },
  night: {
    sky0: '#211B36',
    sky1: '#3C284B',
    sky2: '#6B3657',
    orbColor: '#FFF5DA',
    orbHalo: '#E6D6F5',
    orbX: 892,
    orbY: 102,
    orbR: 38,
    fuji0: '#352B4A',
    fuji1: '#563E62',
    snow: '#DCE0F0',
    treeline: '#8E5673',
    bank: '#384844',
    water0: '#2D2948',
    water1: '#493152',
    reflect: '#F5E4C8',
    trunk: '#3B252E',
    bloomA: '#AD6986',
    bloomB: '#9E5977',
    bloomC: '#BE7A96',
    bloomD: '#C98AA4',
    bloomE: '#844663',
    grass0: '#3C4F43',
    grass1: '#2B3B33',
    cloud: '#7D668E',
    cloudOpacity: 0.34,
    isNight: true,
  },
};

const NIGHT_STARS = [
  { x: 180, y: 42, r: 1.6, o: 0.85 },
  { x: 264, y: 74, r: 1.1, o: 0.65 },
  { x: 356, y: 36, r: 1.8, o: 0.9 },
  { x: 448, y: 66, r: 1.2, o: 0.7 },
  { x: 528, y: 28, r: 1.5, o: 0.8 },
  { x: 632, y: 52, r: 1.1, o: 0.65 },
  { x: 742, y: 34, r: 1.9, o: 0.95 },
  { x: 816, y: 62, r: 1.2, o: 0.6 },
  { x: 984, y: 44, r: 1.6, o: 0.85 },
  { x: 1068, y: 30, r: 1.3, o: 0.75 },
  { x: 412, y: 102, r: 1.0, o: 0.55 },
  { x: 760, y: 94, r: 1.2, o: 0.6 },
];

/**
 * Pure SVG layered parallax hero landscape with dynamic morning/afternoon/night skies,
 * moon & stars at night, drifting clouds, cherry trees, Fuji-style peak, lake, grass & flowers.
 */
export function HeroBannerArt({ scene = 'afternoon', parallax = { x: 0, y: 0 }, animate = true }) {
  const px = parallax?.x || 0;
  const py = parallax?.y || 0;

  if (scene === 'lake') {
    return (
      <div className="hero-art-layers" aria-hidden="true">
        <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" className="hero-art-svg">
          <defs>
            <linearGradient id="lakeSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#DCECF5" />
              <stop offset="56%" stopColor="#EDF5F9" />
              <stop offset="100%" stopColor="#FBEFF3" />
            </linearGradient>
            <linearGradient id="lakeWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B8D5E3" />
              <stop offset="100%" stopColor="#E4EFF4" />
            </linearGradient>
          </defs>
          <rect width="1200" height="320" fill="url(#lakeSky)" />
          <g style={{ transform: `translate3d(${px * 8}px, ${py * 5}px, 0)` }}>
            <circle cx="880" cy="116" r="42" fill="#FFF8E1" opacity="0.92" />
          </g>
          <g className={animate ? 'cloud-drift-slow' : ''} opacity="0.72">
            <path d="M520 94 Q555 72 595 88 Q625 68 665 92 Q688 94 690 104 L505 104 Z" fill="#FFFFFF" />
          </g>
          <g className={animate ? 'cloud-drift-med' : ''} opacity="0.62">
            <path d="M960 120 Q992 100 1028 114 Q1058 96 1094 118 L948 124 Z" fill="#FFFFFF" />
          </g>
          <g style={{ transform: `translate3d(${px * 10}px, ${py * 4}px, 0)` }}>
            <path d="M0 218 Q190 162 410 198 Q660 148 920 194 Q1070 172 1200 202 L1200 245 L0 245 Z" fill="#CADCE8" opacity="0.7" />
            <path d="M0 226 Q260 190 520 218 Q790 182 1200 222 L1200 250 L0 250 Z" fill="#BDD2DF" opacity="0.75" />
          </g>
          <rect x="0" y="228" width="1200" height="92" fill="url(#lakeWater)" />
          <g stroke="#FFFFFF" strokeLinecap="round" opacity="0.58">
            <line x1="650" y1="248" x2="770" y2="248" strokeWidth="2.5" />
            <line x1="820" y1="258" x2="960" y2="258" strokeWidth="3" />
            <line x1="420" y1="268" x2="540" y2="268" strokeWidth="2" />
            <line x1="740" y1="280" x2="880" y2="280" strokeWidth="2.5" />
          </g>
          <g style={{ transform: `translate3d(${px * -10}px, ${py * -4}px, 0)` }}>
            <path d="M0 278 Q240 264 520 286 Q880 272 1200 294 L1200 320 L0 320 Z" fill="#DCE9D2" opacity="0.75" />
            <path d="M1070 318 Q1068 258 1094 218" stroke="#6E8A6A" strokeWidth="2" fill="none" opacity="0.55" />
            <path d="M1112 318 Q1122 254 1148 228" stroke="#6E8A6A" strokeWidth="2" fill="none" opacity="0.45" />
          </g>
        </svg>
      </div>
    );
  }

  if (scene === 'lavender') {
    return (
      <div className="hero-art-layers" aria-hidden="true">
        <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" className="hero-art-svg">
          <defs>
            <linearGradient id="lavSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E8DFF1" />
              <stop offset="52%" stopColor="#F5E6F0" />
              <stop offset="100%" stopColor="#FBEFF3" />
            </linearGradient>
          </defs>
          <rect width="1200" height="320" fill="url(#lavSky)" />
          <g style={{ transform: `translate3d(${px * 8}px, ${py * 5}px, 0)` }}>
            <circle cx="910" cy="112" r="46" fill="#FFF6DE" opacity="0.92" />
          </g>
          <g className={animate ? 'cloud-drift-slow' : ''} opacity="0.56">
            <path d="M490 96 Q530 72 574 90 Q608 70 648 94 L478 98 Z" fill="#FFFFFF" />
          </g>
          <g style={{ transform: `translate3d(${px * 10}px, ${py * 4}px, 0)` }}>
            <path d="M0 218 Q240 156 510 198 Q780 144 1020 192 Q1120 176 1200 186 L1200 320 L0 320 Z" fill="#D5C4E0" opacity="0.62" />
            <path d="M0 242 Q310 198 640 228 Q940 192 1200 226 L1200 320 L0 320 Z" fill="#C4AFD4" opacity="0.6" />
          </g>
          <path d="M0 264 Q360 242 740 266 Q990 250 1200 268 L1200 320 L0 320 Z" fill="#F2DCE7" opacity="0.88" />
          <g fill="#9F88B0" opacity="0.45" style={{ transform: `translate3d(${px * -6}px, 0, 0)` }}>
            <path d="M982 184 L992 148 L1002 184 Z" />
            <path d="M1006 190 L1018 142 L1030 190 Z" />
            <path d="M1038 192 L1046 160 L1054 192 Z" />
            <path d="M1080 188 L1092 146 L1104 188 Z" />
          </g>
          <g style={{ transform: `translate3d(${px * -12}px, ${py * -5}px, 0)` }}>
            <path d="M1200 44 Q1120 68 1030 62" stroke="#7D5870" strokeWidth="3.5" fill="none" opacity="0.6" />
            <circle cx="1060" cy="60" r="14" fill="#F6B7C9" opacity="0.7" />
            <circle cx="1032" cy="62" r="10" fill="#FADCE5" opacity="0.85" />
            <circle cx="1115" cy="58" r="16" fill="#F6B7C9" opacity="0.65" />
            <circle cx="1165" cy="48" r="12" fill="#E8DFF1" opacity="0.85" />
          </g>
        </svg>
      </div>
    );
  }

  const p = SKY_PALETTES[scene] || SKY_PALETTES.afternoon;
  const gradId = `sky_${scene}`;
  const fujiId = `fuji_${scene}`;
  const waterId = `water_${scene}`;
  const grassId = `grass_${scene}`;

  return (
    <div className="hero-art-layers" aria-hidden="true">
      <svg viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid slice" className="hero-art-svg">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.sky0} />
            <stop offset="52%" stopColor={p.sky1} />
            <stop offset="100%" stopColor={p.sky2} />
          </linearGradient>
          <linearGradient id={fujiId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.fuji0} />
            <stop offset="100%" stopColor={p.fuji1} />
          </linearGradient>
          <linearGradient id={waterId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.water0} />
            <stop offset="100%" stopColor={p.water1} />
          </linearGradient>
          <linearGradient id={grassId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={p.grass0} />
            <stop offset="100%" stopColor={p.grass1} />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect width="1200" height="320" fill={`url(#${gradId})`} />

        {/* Night stars */}
        {p.isNight && (
          <g>
            {NIGHT_STARS.map((s, i) => (
              <circle
                key={i}
                cx={s.x}
                cy={s.y}
                r={s.r}
                fill="#FFF8EC"
                opacity={s.o}
                className={animate ? 'star-twinkle' : ''}
                style={{ animationDelay: `${(i % 5) * 0.9}s` }}
              />
            ))}
          </g>
        )}

        {/* Sun / Moon with soft halo (distant parallax layer) */}
        <g style={{ transform: `translate3d(${px * 6}px, ${py * 4}px, 0)`, transition: 'transform 160ms ease-out' }}>
          <circle cx={p.orbX} cy={p.orbY} r={p.orbR + 18} fill={p.orbHalo} opacity={p.isNight ? 0.16 : 0.25} />
          <circle cx={p.orbX} cy={p.orbY} r={p.orbR} fill={p.orbColor} opacity="0.96" />
          {p.isNight && (
            <circle cx={p.orbX + 14} cy={p.orbY - 8} r={p.orbR - 6} fill={p.sky0} opacity="0.88" />
          )}
        </g>

        {/* Slow drifting clouds */}
        <g className={animate ? 'cloud-drift-slow' : ''} opacity={p.cloudOpacity}>
          <path
            d="M490 98 Q528 74 566 92 Q606 68 650 92 Q682 94 690 108 L478 108 Z"
            fill={p.cloud}
          />
          <path
            d="M196 122 Q226 102 256 116 Q284 100 314 122 L182 124 Z"
            fill={p.cloud}
            opacity="0.72"
          />
        </g>
        <g className={animate ? 'cloud-drift-med' : ''} opacity={p.cloudOpacity * 0.92}>
          <path
            d="M956 134 Q992 110 1030 126 Q1068 108 1104 134 L942 138 Z"
            fill={p.cloud}
          />
        </g>

        {/* Mount Fuji (mid parallax layer) */}
        <g style={{ transform: `translate3d(${px * 10}px, ${py * 4}px, 0)`, transition: 'transform 180ms ease-out' }}>
          <path
            d="M310 228 Q470 196 586 108 L694 108 Q812 196 980 228 Z"
            fill={`url(#${fujiId})`}
          />
          <path
            d="M586 108 L694 108 Q728 136 754 152 L720 146 L694 160 L668 144 L640 162 L612 145 L582 154 L546 144 Q566 126 586 108 Z"
            fill={p.snow}
            opacity="0.92"
          />
        </g>

        {/* Far horizon cherry treeline */}
        <g fill={p.treeline} opacity="0.92" style={{ transform: `translate3d(${px * 6}px, 0, 0)`, transition: 'transform 200ms ease-out' }}>
          {[290, 334, 380, 426, 472, 518, 568, 616, 664, 714, 760, 810, 856, 906, 954].map((cx, i) => (
            <circle key={cx} cx={cx} cy={i % 2 === 0 ? 222 : 216} r={i % 3 === 0 ? 27 : 23} />
          ))}
        </g>

        {/* Green bank behind lake */}
        <rect x="0" y="226" width="1200" height="14" fill={p.bank} opacity="0.9" />

        {/* Calm lake */}
        <rect x="0" y="238" width="1200" height="58" fill={`url(#${waterId})`} />
        <path
          d="M500 244 Q640 250 780 244"
          stroke={p.reflect}
          strokeWidth="6"
          opacity={p.isNight ? 0.25 : 0.62}
          strokeLinecap="round"
        />
        {p.isNight && (
          <g stroke={p.reflect} strokeLinecap="round" opacity="0.38">
            <line x1="850" y1="248" x2="932" y2="248" strokeWidth="3" />
            <line x1="864" y1="258" x2="918" y2="258" strokeWidth="2" />
            <line x1="876" y1="268" x2="906" y2="268" strokeWidth="1.5" />
          </g>
        )}

        {/* Foreground cherry trees + meadow (opposite subtle parallax for real depth) */}
        <g style={{ transform: `translate3d(${px * -10}px, ${py * -4}px, 0)`, transition: 'transform 200ms ease-out' }}>
          {/* Left cherry blossom tree */}
          <path d="M126 312 Q122 260 112 214 Q98 188 78 176" stroke={p.trunk} strokeWidth="14" strokeLinecap="round" fill="none" />
          <path d="M118 238 Q144 210 176 202" stroke={p.trunk} strokeWidth="8" strokeLinecap="round" fill="none" />
          <g>
            <circle cx="62" cy="186" r="56" fill={p.bloomA} />
            <circle cx="118" cy="166" r="62" fill={p.bloomB} />
            <circle cx="176" cy="186" r="52" fill={p.bloomC} />
            <circle cx="90" cy="154" r="44" fill={p.bloomD} opacity="0.9" />
            <circle cx="148" cy="152" r="38" fill={p.bloomE} opacity="0.7" />
          </g>

          {/* Right cherry blossom tree */}
          <path d="M1118 312 Q1122 252 1106 208 Q1090 182 1068 170" stroke={p.trunk} strokeWidth="15" strokeLinecap="round" fill="none" />
          <path d="M1112 232 Q1074 202 1038 198" stroke={p.trunk} strokeWidth="8" strokeLinecap="round" fill="none" />
          <g>
            <circle cx="1044" cy="188" r="52" fill={p.bloomA} />
            <circle cx="1102" cy="168" r="64" fill={p.bloomB} />
            <circle cx="1166" cy="184" r="56" fill={p.bloomC} />
            <circle cx="1082" cy="148" r="40" fill={p.bloomD} opacity="0.88" />
            <circle cx="1142" cy="156" r="36" fill={p.bloomE} opacity="0.68" />
          </g>

          {/* Delicate top-right hanging branch */}
          <path d="M1200 58 Q1122 80 1040 84 Q1000 84 972 78" stroke={p.trunk} strokeWidth="4.5" strokeLinecap="round" fill="none" opacity="0.8" />
          <circle cx="1028" cy="84" r="10" fill={p.bloomB} />
          <circle cx="998" cy="82" r="8" fill={p.bloomC} />
          <circle cx="972" cy="78" r="6" fill={p.bloomB} />
          <circle cx="1058" cy="82" r="12" fill={p.bloomA} />
          <circle cx="1102" cy="76" r="11" fill={p.bloomB} />

          {/* Meadow grass foreground */}
          <path
            d="M-30 282 Q150 264 330 280 Q610 296 890 278 Q1060 266 1230 280 L1230 326 L-30 326 Z"
            fill={`url(#${grassId})`}
          />
          {/* Grass blades & wildflowers */}
          <g stroke={p.isNight ? '#5C7761' : '#7C9E62'} strokeWidth="2" strokeLinecap="round" opacity="0.72">
            <line x1="68" y1="308" x2="64" y2="294" />
            <line x1="74" y1="308" x2="78" y2="292" />
            <line x1="210" y1="306" x2="206" y2="292" />
            <line x1="948" y1="308" x2="942" y2="292" />
            <line x1="956" y1="308" x2="962" y2="294" />
            <line x1="1062" y1="306" x2="1066" y2="290" />
          </g>
          <circle cx="182" cy="296" r="3.5" fill={p.isNight ? '#E7CD91' : '#F7D969'} />
          <circle cx="242" cy="302" r="3" fill={p.isNight ? '#E8DFF1' : '#FFF8E2'} />
          <circle cx="990" cy="298" r="3.5" fill={p.isNight ? '#E7CD91' : '#F7D969'} />
          <circle cx="1044" cy="304" r="3" fill={p.bloomC} />
          <circle cx="118" cy="302" r="3" fill={p.bloomC} />
        </g>
      </svg>
    </div>
  );
}

/**
 * Tiny falling sakura petals layered gently over the cherry blossom banner.
 */
export function FloatingPetals({ enabled = true, isNight = false }) {
  if (!enabled) return null;
  const petals = [
    { left: '18%', top: '6%', dur: '11s', delay: '0s', size: 7 },
    { left: '34%', top: '2%', dur: '14s', delay: '2.5s', size: 6 },
    { left: '50%', top: '8%', dur: '12s', delay: '4.8s', size: 8 },
    { left: '66%', top: '4%', dur: '15s', delay: '1.2s', size: 6 },
    { left: '82%', top: '10%', dur: '10.5s', delay: '3.6s', size: 7 },
    { left: '12%', top: '14%', dur: '13s', delay: '6.2s', size: 6 },
    { left: '74%', top: '16%', dur: '16s', delay: '5.1s', size: 5.5 },
  ];
  return (
    <div className="hero-petals" aria-hidden="true">
      {petals.map((p, idx) => (
        <span
          key={idx}
          className="blossom-petal"
          style={{
            position: 'absolute',
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size * 0.65}px`,
            borderRadius: '60% 40% 60% 40%',
            background: isNight
              ? (idx % 2 === 0 ? '#D996B2' : '#E8C5D6')
              : (idx % 2 === 0 ? '#F6B7C9' : '#FADCE5'),
            opacity: isNight ? 0.6 : 0.85,
            animationDuration: p.dur,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}
