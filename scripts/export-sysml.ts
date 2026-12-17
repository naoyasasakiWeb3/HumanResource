import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { toSysML } from '../src/export/sysml';

const out = resolve(process.cwd(), 'model-export/hr-activation.sysml');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, toSysML());
console.log(`wrote ${out}`);
