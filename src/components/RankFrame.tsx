// Rank emblem around the profile picture: metal ring, crown spikes, laurels and a banner with the level,
// more ornate with each tier (Voimo colours). Level 40 is holographic foil. Pure SVG so it is crisp at any size.
import { useId } from 'react';
import type { FrameId } from '../lib/levels';

type Tier = { metal: [string, string, string]; gem: [string, string]; glow: string; spikes: number; laurel?: [string, string]; flame?: boolean };
const TIERS: Record<Exclude<FrameId, 'plain'>, Tier> = {
  bronze: { metal: ['#f2bd8a', '#b06d36', '#6e3f1b'], gem: ['#e08a4f', '#8a4a20'], glow: 'rgba(224,138,79,.45)', spikes: 0 },
  silver: { metal: ['#ffffff', '#b9c0c8', '#6c737b'], gem: ['#7aa7d6', '#3d5f86'], glow: 'rgba(190,210,230,.5)', spikes: 3, laurel: ['#eef2f5', '#8d959d'] },
  gold: { metal: ['#fff3c4', '#e7b23b', '#9c6a12'], gem: ['#ff8a3d', '#c4461a'], glow: 'rgba(255,190,70,.6)', spikes: 5, laurel: ['#ffe9a3', '#b98317'] },
  steel: { metal: ['#ffffff', '#9aa5b0', '#46505a'], gem: ['#e0412b', '#8a1c10'], glow: 'rgba(255,120,80,.55)', spikes: 5, laurel: ['#f4f7f9', '#7c8792'] },
  titanium: { metal: ['#f0f8ff', '#9db6d6', '#4c6584'], gem: ['#5fd2ff', '#1f6fa8'], glow: 'rgba(110,200,255,.7)', spikes: 7, laurel: ['#e6f4ff', '#7d97ba'] },
  ember: { metal: ['#ffe08a', '#ff7a2a', '#a8240b'], gem: ['#ffcf4a', '#ff3d12'], glow: 'rgba(255,110,40,.8)', spikes: 7, laurel: ['#ffd27a', '#c2410f'], flame: true },
  foil: { metal: ['#ff9ec4', '#8fffc9', '#7cc8ff'], gem: ['#c39bff', '#ff9ec4'], glow: 'rgba(200,160,255,.75)', spikes: 9, laurel: ['#ffe07a', '#8fd3ff'] },
};

const R = 31; // avatar radius (viewBox units); the emblem is drawn around it
const rad = (d: number) => (d * Math.PI) / 180;
const xy = (r: number, deg: number): [number, number] => [+(r * Math.cos(rad(deg))).toFixed(2), +(r * Math.sin(rad(deg))).toFixed(2)];
const pt = (r: number, deg: number) => xy(r, deg).join(' ');

/** The emblem. `center` is the initial or level shown inside; `level` goes on the banner. */
export function RankFrame({ tier, size = 76, center, level, fx = true, glow = true }: { tier: FrameId; size?: number; center: string; level?: number; fx?: boolean; glow?: boolean }) {
  const id = useId().replace(/:/g, '') + tier;
  if (tier === 'plain') {
    return <div className="avatar" style={{ width: size * 0.62, height: size * 0.62, fontSize: size * 0.24 }} aria-hidden="true">{center}</div>;
  }
  const t = TIERS[tier];
  const foil = tier === 'foil';
  const metal = `url(#m${id})`;
  const spikes = Array.from({ length: t.spikes }, (_, i) => -90 + (i - (t.spikes - 1) / 2) * (t.spikes > 7 ? 19 : t.spikes > 5 ? 22 : 27));
  const leaves = t.laurel ? [112, 126, 140, 154, 168, 182] : [];
  return (
    <div className={'rank rank-' + tier} style={{ width: size, height: size * (128 / 116) }} aria-hidden="true">
      {fx && foil && <span className="fx-rays" />}
      <svg viewBox="-58 -58 116 128" width={size} height={size * (128 / 116)}>
        <defs>
          <linearGradient id={'m' + id} x1="0" y1="0" x2="1" y2="1">
            {foil ? (<>
              <stop offset="0" stopColor="#ff9ec4" /><stop offset=".25" stopColor="#ffe07a" /><stop offset=".5" stopColor="#8fffc9" /><stop offset=".75" stopColor="#7cc8ff" /><stop offset="1" stopColor="#c39bff" />
              <animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="5s" repeatCount="indefinite" />
            </>) : (<><stop offset="0" stopColor={t.metal[0]} /><stop offset=".5" stopColor={t.metal[1]} /><stop offset="1" stopColor={t.metal[2]} /></>)}
          </linearGradient>
          <linearGradient id={'g' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.gem[0]} /><stop offset="1" stopColor={t.gem[1]} />
            {foil && <animate attributeName="x2" values="0;1;0" dur="4s" repeatCount="indefinite" />}</linearGradient>
          {t.laurel && <linearGradient id={'l' + id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.laurel[0]} /><stop offset="1" stopColor={t.laurel[1]} /></linearGradient>}
          <radialGradient id={'a' + id}><stop offset=".62" stopColor={t.glow} stopOpacity=".55" /><stop offset=".8" stopColor={t.glow} stopOpacity=".22" /><stop offset="1" stopColor={t.glow} stopOpacity="0" /></radialGradient>
          <linearGradient id={'c' + id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--accent-2)" /><stop offset="1" stopColor="var(--accent)" /></linearGradient>
        </defs>
        {/* glow aura */}
        {glow && <circle r="49" fill={`url(#a${id})`} className="rank-glow" />}
        {/* laurel branches: pointed leaves on both sides, alternating inside / outside the stem */
        }{t.laurel && [1, -1].map((side) => (
          <g key={side} transform={side < 0 ? 'scale(-1 1)' : undefined}>
            <path d={`M${pt(42.5, 100)} A42.5 42.5 0 0 1 ${pt(42.5, 190)}`} fill="none" stroke={`url(#l${id})`} strokeWidth="1.6" strokeLinecap="round" />
            {leaves.map((deg, i) => {
              const [x, y] = xy(i % 2 ? 46.5 : 38.5, deg);
              return <path key={deg} d="M0 -8 Q4.2 -1 0 8 Q-4.2 -1 0 -8Z" fill={`url(#l${id})`} stroke="rgba(0,0,0,.35)" strokeWidth=".55"
                transform={`translate(${x} ${y}) rotate(${deg + (i % 2 ? 40 : -40) + 90})`} />;
            })}
          </g>
        ))}
        {/* crown spikes (flame-shaped for ember) */}
        {spikes.map((deg, i) => {
          const tip = 52 + (i === (spikes.length - 1) / 2 ? 4 : 0);
          return t.flame
            ? <path key={deg} d={`M${pt(35, deg - 10)} Q${pt(44, deg - 2)} ${pt(tip + 3, deg + 5)} Q${pt(45, deg + 4)} ${pt(35, deg + 9)}Z`} fill={metal} stroke="rgba(80,10,0,.5)" strokeWidth=".7" />
            : <g key={deg}><path d={`M${pt(35, deg - 9)} L${pt(tip, deg)} L${pt(35, deg + 9)}Z`} fill={metal} stroke="rgba(0,0,0,.45)" strokeWidth=".8" strokeLinejoin="round" />
                <path d={`M${pt(36, deg)} L${pt(tip - 1.5, deg)} L${pt(36, deg + 8)}Z`} fill="rgba(0,0,0,.22)" /></g>;
        })}
        {/* banner with the level */}
        {level !== undefined && <>
          <path d="M-17 30 L17 30 L17 52 L0 63 L-17 52Z" fill={`url(#g${id})`} stroke={metal} strokeWidth="3" strokeLinejoin="round" />
          <path d="M-13 33 L13 33 L13 37 L-13 37Z" fill="rgba(255,255,255,.25)" />
        </>}
        {/* metal ring */}
        <circle r={R + 4} fill="none" stroke={metal} strokeWidth="8" />
        <circle r={R + 8.2} fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".8" />
        <circle r={R + 0.3} fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="1.2" />
        {/* the picture */}
        <circle r={R} fill={`url(#c${id})`} />
        <text y="1" textAnchor="middle" dominantBaseline="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="26" fill="var(--accent-ink)">{center}</text>
        {level !== undefined && <text y="47" textAnchor="middle" dominantBaseline="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="13" fill="#fff" stroke="rgba(0,0,0,.35)" strokeWidth=".6" paintOrder="stroke">{level}</text>}
      </svg>
      {fx && tier === 'ember' && <span className="fx-embers">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} />)}</span>}
      {fx && foil && <span className="fx-stars">{[0, 1, 2, 3, 4].map((i) => <i key={i}>✦</i>)}</span>}
    </div>
  );
}
