// Общий вход студии (remotion studio src/index.ts): сам подхватывает все проекты из projects/*/Video.tsx.
// Длительность, fps и размер берутся из projects/<имя>/project.json; для старых проектов без него —
// прежние значения по умолчанию (900 кадров, 60 fps, ориентация из экспорта vertical).
import React from 'react';
import { Composition } from 'remotion';
import { Video as TemplateVideo } from '../../projects/_template/Video';
import templateProject from '../../projects/_template/project.json';

declare const require: {
  context(dir: string, useSubdirectories: boolean, regExp: RegExp): { keys(): string[]; (id: string): Record<string, unknown> };
};

type ProjectConfig = {
  width?: number;
  height?: number;
  fps?: number;
  durationInFrames?: number;
};

const projectVideos = require.context('../../projects', true, /\/Video\.tsx$/);
const projectConfigs = require.context('../../projects', true, /\/project\.json$/);

const toId = (folder: string) =>
  folder
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

function configFor(folder: string): ProjectConfig | null {
  const key = `./${folder}/project.json`;
  if (!projectConfigs.keys().includes(key)) return null;
  return projectConfigs(key) as ProjectConfig;
}

export const RemotionRoot: React.FC = () => {
  const projects = projectVideos
    .keys()
    .filter((key) => !key.startsWith('./_'))
    .map((key) => {
      const folder = key.split('/')[1];
      const mod = projectVideos(key) as { Video?: React.FC; vertical?: boolean };
      if (!mod.Video) return null;
      const cfg = configFor(folder);
      const vertical = mod.vertical === true;
      return {
        folder,
        Component: mod.Video,
        width: cfg?.width ?? (vertical ? 1080 : 1920),
        height: cfg?.height ?? (vertical ? 1920 : 1080),
        fps: cfg?.fps ?? 60,
        durationInFrames: cfg?.durationInFrames ?? 900,
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  return (
    <>
      <Composition
        id="TemplatePreview"
        component={TemplateVideo}
        durationInFrames={templateProject.durationInFrames}
        fps={templateProject.fps}
        width={templateProject.width}
        height={templateProject.height}
      />
      {projects.map((p) => (
        <Composition
          key={p.folder}
          id={toId(p.folder)}
          component={p.Component}
          durationInFrames={p.durationInFrames}
          fps={p.fps}
          width={p.width}
          height={p.height}
        />
      ))}
    </>
  );
};
