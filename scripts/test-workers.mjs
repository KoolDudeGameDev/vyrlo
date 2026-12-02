// Runs the Python worker tests (workers/test_*.py) with the app's own Python; `npm test` runs this after the Node tests.
// Without that Python (npm run setup makes it) the run fails rather than skipping, so a green `npm test` covers both.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';
import {ROOT,PYTHON,localEnv} from '../server/config.mjs';

if(!fs.existsSync(PYTHON)){console.error(`Python worker tests need the app's Python at ${PYTHON}. Run "npm run setup" first.`);process.exit(1);}
const modules=fs.readdirSync(path.join(ROOT,'workers')).filter(f=>/^test_.*\.py$/.test(f)).sort().map(f=>`workers.${f.slice(0,-3)}`);
if(!modules.length){console.error('No Python worker tests found in workers/.');process.exit(1);}
const r=spawnSync(PYTHON,['-m','unittest','-v',...modules],{cwd:ROOT,env:localEnv(),stdio:'inherit'});
process.exit(r.status??1);
