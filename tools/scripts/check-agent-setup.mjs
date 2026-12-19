// Read-only unless --link is requested. Resolve paths from this script, independent of the caller's cwd.
import {existsSync, readFileSync, readdirSync, mkdirSync, symlinkSync, lstatSync} from 'node:fs';
import {dirname, resolve, relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const at = name => resolve(root, name);
let errors = 0;
const fail = msg => { console.error('ERROR', msg); errors++; };
function read(name) {
  try {
    const text = readFileSync(at(name), 'utf8');
    if (!text.trim()) fail('Empty file ' + name);
    return text;
  } catch { fail('Cannot read ' + name); return ''; }
}
const skills = 'tools/.opencode/skills/';
for (const name of ['tools/AGENTS.md','tools/docs/agents/motion-recipes.md',
  skills+'video-orchestrator/references/story.md',
  skills+'video-orchestrator/templates/scenario_template.md',
  skills+'video-orchestrator/templates/executor_task.md',
  ...['video-orchestrator','art-direction','motion-levels-1-2','unified-studio',
    'blender-motion','motion-sound-system','soundexpert','visual-critic'].map(s=>skills+s+'/SKILL.md')]) read(name);
for (const file of ['SKILL.md','references/questions.md','templates/interview.md']) {
  const original = read(skills+'video-interview/'+file);
  if (original.replaceAll('\r','') !== read('tools/skills/creative/video-interview/'+file).replaceAll('\r',''))
    fail('Interview copies differ: '+file);
}
const library = 'стили/итоговые';
{
  const index = read('AGENTS.md');
  for (const [,file] of index.matchAll(/\]\(([^)]+)\)/g))
    if (!file.includes('://') && !existsSync(at(file.split('#')[0]))) fail('Broken link '+file);
  const names = existsSync(at(library)) ? readdirSync(at(library), {withFileTypes:true}).filter(e=>e.isDirectory() && /^motion-[a-z0-9-]+$/.test(e.name)).map(e=>e.name) : [];
  if (!names.length) fail('No local styles');
  const agents = ['.agents','.claude','.github','.opencode'];
  for (const name of names) {
    const path = library+'/'+name+'/SKILL.md';
    const source = read(path);
    if (!source.split(/\r?\n/).includes('name: '+name)) fail('Skill ID '+name);
    if (index.split(']('+path+')').length!==2) fail('Expected one catalog entry for '+name);
    for (const agent of agents) {
      const file = agent+'/skills/'+name+'/SKILL.md';
      const dest = dirname(at(file));
      if (process.argv.includes('--link') && source && !lstatSync(dest,{throwIfNoEntry:false})) {
        const target = dirname(at(path));
        mkdirSync(dirname(dest),{recursive:true});
        if (process.platform === 'win32') symlinkSync(target,dest,'junction');
        else symlinkSync(relative(dirname(dest),target),dest,'dir');
      }
      if (read(file)!==source) fail('Style mismatch '+file);
    }
  }
  console.log(names.length+' styles checked across '+agents.length+' directories');
}
console.log(errors ? errors+' errors' : 'OK: agent instructions and files');
process.exitCode = errors ? 1 : 0;
