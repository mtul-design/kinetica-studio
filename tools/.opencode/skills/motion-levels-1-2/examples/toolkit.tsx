/**
 * Проверенные вызовы библиотек сборки (см. ../TOOLMAP.md).
 * Показывают КАК вызвать библиотеку. Это не сцены: вид, раскладку, цвета и тексты в ролик не копировать.
 */
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { fitText } from '@remotion/layout-utils';
import { evolvePath, getLength, getPointAtLength } from '@remotion/paths';
import { noise2D } from '@remotion/noise';
import { makeCircle, makePie } from '@remotion/shapes';
import { loadFont } from '@remotion/google-fonts/Manrope';

const { fontFamily } = loadFont('normal', { weights: ['800'], subsets: ['cyrillic', 'latin'] });
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = Easing.bezier(0.45, 0, 0.15, 1);

/* 1. @remotion/layout-utils: заголовок ровно в заданную ширину. */
export const FitHeadline: React.FC = () => {
  const text = 'СЛИШКОМ РАНО';
  const { fontSize } = fitText({ text, withinWidth: 1600, fontFamily, fontWeight: '800' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', background: '#12202B' }}>
      <div style={{ fontFamily, fontWeight: 800, fontSize, lineHeight: 1, color: '#F3F5F9', whiteSpace: 'nowrap' }}>{text}</div>
    </AbsoluteFill>
  );
};

/* 2. @remotion/paths: линия рисуется, точка держится на кончике. */
const CURVE = 'M 200 800 C 600 780 900 300 1700 260';
export const DrawLine: React.FC = () => {
  const f = useCurrentFrame();
  const p = interpolate(f, [0, 60], [0, 1], { ...clamp, easing: ease });
  const { strokeDasharray, strokeDashoffset } = evolvePath(p, CURVE);
  const tip = getPointAtLength(CURVE, getLength(CURVE) * p) ?? { x: 200, y: 800 };
  return (
    <AbsoluteFill style={{ background: '#F4F1EA' }}>
      <svg width={1920} height={1080}>
        <path d={CURVE} fill="none" stroke="#2563EB" strokeWidth={14} strokeLinecap="round" strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} />
        <circle cx={tip.x} cy={tip.y} r={24} fill="#2563EB" />
      </svg>
    </AbsoluteFill>
  );
};

/* 3. @remotion/noise: живой дрейф без повторов, одинаковый для каждого кадра. */
export const NoiseDrift: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#12202B' }}>
      {Array.from({ length: 30 }, (_, i) => {
        const x = ((i * 197) % 1920) + noise2D(`x${i}`, f / 90, 0) * 80;
        const y = ((i * 311) % 1080) + noise2D(`y${i}`, f / 90, 0) * 80;
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: 18, height: 18, borderRadius: 9, background: '#7DD3C0', opacity: 0.5 }} />;
      })}
    </AbsoluteFill>
  );
};

/* 4. @remotion/shapes: доля круга растёт (makePie), поверх круг-кромка (makeCircle). */
export const PieGrow: React.FC = () => {
  const f = useCurrentFrame();
  const p = interpolate(f, [5, 65], [0, 0.9], { ...clamp, easing: ease });
  const pie = makePie({ radius: 260, progress: Math.max(0.001, p), closePath: true });
  const ring = makeCircle({ radius: 260 });
  return (
    <AbsoluteFill style={{ background: '#0B0F17', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={560} height={560} viewBox="-20 -20 560 560">
        <path d={ring.path} fill="#141A26" stroke="#263042" strokeWidth={6} />
        <path d={pie.path} fill="#FFB020" />
      </svg>
    </AbsoluteFill>
  );
};
