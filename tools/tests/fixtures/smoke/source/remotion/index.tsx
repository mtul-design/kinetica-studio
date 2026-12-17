import React from 'react';
import { AbsoluteFill, Composition, interpolate, registerRoot, useCurrentFrame } from 'remotion';

const Card: React.FC = () => {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 11], [40, 260], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: '#0B0F17' }}>
      <div style={{ position: 'absolute', left: 24, top: 26, width: 272, height: 128, borderRadius: 18, background: '#141A26', border: '2px solid #263042' }} />
      <div style={{ position: 'absolute', left: x, top: 66, width: 44, height: 44, borderRadius: 22, background: '#4D8DFF' }} />
      <div style={{ position: 'absolute', left: 44, top: 44, color: '#F3F5F9', fontFamily: 'Arial, sans-serif', fontSize: 24, fontWeight: 700 }}>KINETICA</div>
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition id="SmokeCard" component={Card} durationInFrames={12} fps={24} width={320} height={180} />
);
registerRoot(Root);
