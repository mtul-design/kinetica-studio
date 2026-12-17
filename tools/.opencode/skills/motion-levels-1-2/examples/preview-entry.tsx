import React from 'react';
import { Composition, registerRoot } from 'remotion';
import * as T from './toolkit';

const Root: React.FC = () => (
  <>
    {Object.entries(T).map(([name, C]) => (
      <Composition key={name} id={`Tool-${name}`} component={C as React.FC} durationInFrames={90} fps={60} width={1920} height={1080} />
    ))}
  </>
);
registerRoot(Root);
