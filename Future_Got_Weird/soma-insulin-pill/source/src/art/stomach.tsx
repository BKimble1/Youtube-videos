// The stomach, drawn once in ORGAN SPACE: 1 unit = 1 px at the hook's close-up scale, the device's contact point is
// the origin, and the device is drawn at SOMA_S px per device unit (about 420 px across). The organ is a frontal
// section (J-shaped: fundus top-right of screen, cardia and oesophagus entering top-centre, antrum and pylorus to the
// left). The wall is layered (mucosa, submucosa, two muscle layers, serosa) at the same scale as the device, so the
// camera can pull back from the needle to the whole organ in one continuous move.
import React from 'react';
import {K} from './palette';
import {hash, noise1} from '../lib';

export const SOMA_S = 4.2;
export const R_FLOOR = 4000; // radius of the greater curvature at the device
export const LAYERS = {mucosa: 63, sub: 59, musIn: 50, musOut: 42, serosa: 13};
export const WALL = LAYERS.mucosa + LAYERS.sub + LAYERS.musIn + LAYERS.musOut + LAYERS.serosa;
/** height of the inner floor above the device's contact point at horizontal offset x (concave bowl) */
export const floorY = (x: number) => -R_FLOOR + Math.sqrt(R_FLOOR * R_FLOOR - x * x);

export const LUMEN =
  'M -2600 -960 A 4000 4000 0 0 0 2400 -800 C 3400 -1400 3600 -3600 2800 -4950 C 2250 -5800 1150 -5900 720 -5050 L 700 -7600 L 250 -7600 L 250 -4950 ' +
  'C 120 -3600 -300 -2750 -950 -2560 C -1650 -2380 -2450 -2700 -3050 -2950 L -3500 -3150 L -4400 -3150 L -4400 -2550 L -3650 -2550 C -3200 -2150 -3000 -1350 -2600 -960 Z';

/** the rugae: long soft folds on the back wall, following the organ's long axis */
const RUGAE: string[] = (() => {
  const out: string[] = [];
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    // fold i runs from the fundus side down along the body into the antrum
    const off = -900 + u * 1900;
    const pts: string[] = [];
    for (let j = 0; j <= 24; j++) {
      const v = j / 24;
      // centreline of the organ body (approx.) from fundus (2100,-4600) to antrum (-2700,-2100)
      const cx = 2100 - 4900 * v + 600 * Math.sin(v * Math.PI) * 0.4;
      const cy = -4600 + 3200 * Math.sin(v * Math.PI * 0.62) + 1100 * v * v;
      const nx = 0.55, ny = 0.83; // normal direction for the offset
      const w = 220 * noise1(v * 4 + i * 3.1, i) + 90 * Math.sin(v * 9 + i * 1.7);
      pts.push(`${(cx + nx * (off + w)).toFixed(0)},${(cy + ny * (off + w) * 0.9).toFixed(0)}`);
    }
    out.push('M ' + pts.join(' L '));
  }
  return out;
})();

export const Organ: React.FC<{id: string; detail?: number; glintT?: number}> = ({id, detail = 1, glintT = 0}) => {
  const L = LAYERS;
  const w0 = WALL; // stroke half widths, outer first
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-lum`} gradientUnits="userSpaceOnUse" cx={600} cy={-2600} r={4300}>
          <stop offset="0" stopColor="#7E2C33" />
          <stop offset="0.6" stopColor="#9A3A3E" />
          <stop offset="0.9" stopColor="#B4504E" />
          <stop offset="1" stopColor="#C8655E" />
        </radialGradient>
        <clipPath id={`${id}-lc`}><path d={LUMEN} /></clipPath>
        <filter id={`${id}-fb`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id={`${id}-fs`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26" /></filter>
      </defs>
      {/* wall layers as concentric strokes around the lumen; the lumen fill covers their inner halves */}
      <path d={LUMEN} fill="none" stroke={K.ink} strokeWidth={2 * (w0 + 10)} strokeLinejoin="round" />
      <path d={LUMEN} fill="none" stroke={K.serosa} strokeWidth={2 * w0} strokeLinejoin="round" />
      <path d={LUMEN} fill="none" stroke={K.muscleDark} strokeWidth={2 * (w0 - L.serosa)} strokeLinejoin="round" />
      <path d={LUMEN} fill="none" stroke={K.muscle} strokeWidth={2 * (L.mucosa + L.sub + L.musIn)} strokeLinejoin="round" />
      <path d={LUMEN} fill="none" stroke={K.submucosa} strokeWidth={2 * (L.mucosa + L.sub)} strokeLinejoin="round" />
      <path d={LUMEN} fill="none" stroke={K.mucosa} strokeWidth={2 * L.mucosa} strokeLinejoin="round" />
      {/* the lumen: the back wall seen through the section */}
      <path d={LUMEN} fill={`url(#${id}-lum)`} />
      <g clipPath={`url(#${id}-lc)`}>
        {RUGAE.map((d, i) => (
          <g key={i}>
            <path d={d} fill="none" stroke="#6A2229" strokeWidth={300} strokeLinecap="round" strokeLinejoin="round" opacity={0.3} transform="translate(40 90)" filter={`url(#${id}-fb)`} />
            <path d={d} fill="none" stroke={K.rugae} strokeWidth={260} strokeLinecap="round" strokeLinejoin="round" opacity={0.35} filter={`url(#${id}-fs)`} />
            <path d={d} fill="none" stroke={K.mucosaLight} strokeWidth={70} strokeLinecap="round" strokeLinejoin="round" opacity={0.16} filter={`url(#${id}-fs)`} transform="translate(-22 -30)" />
          </g>
        ))}
        {/* soft darkening toward the floor so the device and the cut edge separate from the folds */}
        <path d={`M -5000 -1400 L 5000 -1400 L 5000 400 L -5000 400 Z`} fill="#4A141B" opacity={0.0} />
        {/* the inner rim (the mucosa edge seen in section) catches light */}
        <path d={LUMEN} fill="none" stroke={K.mucus} strokeWidth={10} opacity={0.55} />
        {/* gastric fluid film along the floor */}
        <path d={`M -2400 ${floorY(-2400)} A 4000 4000 0 0 0 2200 ${floorY(2200)}`} fill="none" stroke={K.fluid} strokeWidth={46} opacity={0.32} />
      </g>
    </g>
  );
};

/** the oesophagus continuation above the organ (for the torso view): a tube rising from the cardia */
export const Oesophagus: React.FC<{len: number}> = ({len}) => (
  <g>
    <path d={`M 475 -7600 L 475 ${-7600 - len}`} fill="none" stroke={K.ink} strokeWidth={450 + 2 * 120 + 20} />
    <path d={`M 475 -7600 L 475 ${-7600 - len}`} fill="none" stroke={K.muscle} strokeWidth={450 + 2 * 120} />
    <path d={`M 475 -7600 L 475 ${-7600 - len}`} fill="none" stroke={K.mucosa} strokeWidth={450 + 2 * 50} />
    <path d={`M 475 -7600 L 475 ${-7600 - len}`} fill="none" stroke="#8E3238" strokeWidth={450} />
  </g>
);

/** close-range wall patch around the device: the same layers re-drawn with local deformation (the base presses a
 *  shallow dent; the needle drags the layer boundaries down beside it), gastric pits, submucosal capillaries,
 *  muscle striations. Drawn on top of the organ near x in [-span, span]. */
export const WallPatch: React.FC<{id: string; dent: number; drag: number; span?: number; needleX?: number; hiLining?: number}> = ({id, dent, drag, span = 1100, needleX = 0, hiLining = 0}) => {
  const N = 90;
  const L = LAYERS;
  const bounds = [0, L.mucosa, L.mucosa + L.sub, L.mucosa + L.sub + L.musIn, WALL - L.serosa, WALL];
  const def = (x: number, k: number) => {
    // dent under the base (wide, shallow), drag beside the needle (narrow), fading with depth
    const base = dent * Math.exp(-Math.pow(x / 150, 4));
    const nd = drag * Math.exp(-Math.pow((x - needleX) / 26, 2)) * Math.max(0, 1 - k / 3);
    return base * (1 - k * 0.15) + nd;
  };
  const line = (k: number, dir: 1 | -1) => {
    const pts: string[] = [];
    for (let i = 0; i <= N; i++) {
      const u = dir === 1 ? i / N : 1 - i / N;
      const x = -span + 2 * span * u;
      const y = floorY(x) + bounds[k] + def(x, k);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' L ');
  };
  const fade = `${id}-pf`;
  const cols = [K.mucosa, K.submucosa, K.muscle, K.muscleDark, K.serosa];
  return (
    <g mask={`url(#${fade})`}>
      <defs>
        <linearGradient id={`${fade}-g`} x1={-span} x2={span} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.18" stopColor="#FFF" />
          <stop offset="0.82" stopColor="#FFF" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id={fade}><rect x={-span} y={-1000} width={2 * span} height={2000} fill={`url(#${fade}-g)`} /></mask>
        <linearGradient id={`${id}-muc`} x1="0" x2="0" y1="0" y2={L.mucosa} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={K.mucosaLight} />
          <stop offset="0.35" stopColor={K.mucosa} />
          <stop offset="1" stopColor={K.mucosaDark} />
        </linearGradient>
      </defs>
      {cols.map((c, k) => (
        <path key={k} d={`M ${line(k, 1)} L ${line(k + 1, -1)} Z`} fill={k === 0 ? `url(#${id}-muc)` : c} />
      ))}
      {/* lining highlight */}
      {hiLining > 0 && <path d={`M ${line(0, 1)} L ${line(1, -1)} Z`} fill="#FFE2C8" opacity={0.35 * hiLining} />}
      {/* gastric pits: short vertical grooves in the mucosa */}
      {Array.from({length: 60}, (_, i) => {
        const x = -span + 40 + i * ((2 * span - 80) / 59) + (hash(i) - 0.5) * 12;
        const y0 = floorY(x) + def(x, 0) + 3;
        const h = 26 + hash(i + 7) * 18;
        return <path key={i} d={`M ${x} ${y0} q ${(hash(i + 3) - 0.5) * 6} ${h / 2} 0 ${h}`} stroke={K.mucosaDark} strokeWidth={4} fill="none" opacity={0.55} strokeLinecap="round" />;
      })}
      {/* boundary lines */}
      {[1, 2, 3, 4].map((k) => (
        <path key={k} d={`M ${line(k, 1)}`} fill="none" stroke={K.ink} strokeWidth={2.2} opacity={0.35} />
      ))}
      <path d={`M ${line(0, 1)}`} fill="none" stroke={K.ink} strokeWidth={3} opacity={0.6} />
      <path d={`M ${line(0, 1)}`} fill="none" stroke={K.mucus} strokeWidth={5} opacity={0.65} transform="translate(0 -3)" />
      {/* submucosal capillaries */}
      {Array.from({length: 9}, (_, i) => {
        const x = -span + 120 + i * ((2 * span - 240) / 8) + (hash(i + 30) - 0.5) * 60;
        const y = floorY(x) + L.mucosa + 18 + hash(i + 40) * 26 + def(x, 1);
        const l = 90 + hash(i + 50) * 80;
        return (
          <g key={i}>
            <path d={`M ${x - l / 2} ${y} c ${l * 0.3} -10 ${l * 0.6} 10 ${l} 0`} stroke={K.capillary} strokeWidth={9} fill="none" strokeLinecap="round" />
            <path d={`M ${x - l / 2} ${y - 2} c ${l * 0.3} -10 ${l * 0.6} 10 ${l} 0`} stroke="#F07A78" strokeWidth={2.5} fill="none" strokeLinecap="round" opacity={0.8} />
          </g>
        );
      })}
      {/* muscle striations */}
      {Array.from({length: 44}, (_, i) => {
        const x = -span + i * (2 * span / 43);
        const y0 = floorY(x) + bounds[2] + 6 + def(x, 2);
        return <path key={i} d={`M ${x} ${y0} l 18 ${L.musIn - 12}`} stroke={K.muscleDark} strokeWidth={3} opacity={0.45} />;
      })}
      {Array.from({length: 30}, (_, i) => {
        const x = -span + i * (2 * span / 29);
        const y = floorY(x) + bounds[3] + 10 + (i % 3) * 10 + def(x, 3);
        return <path key={i} d={`M ${x} ${y} l 60 0`} stroke="#6E1F24" strokeWidth={3} opacity={0.4} strokeLinecap="round" />;
      })}
    </g>
  );
};
