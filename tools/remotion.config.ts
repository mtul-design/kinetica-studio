import fs from 'node:fs';
import { Config } from '@remotion/cli/config';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
if (fs.existsSync(chromePath)) {
  Config.setBrowserExecutable(chromePath);
}
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
Config.setChromiumOpenGlRenderer('angle');
// Кэш webpack выключен: иначе node_modules/.cache разрастается на гигабайты за несколько роликов.
Config.setCachingEnabled(false);
