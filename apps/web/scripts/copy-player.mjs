// The EZVIZ player downloads its video decoder at run time, by default from a server in China that
// can be far too slow from Indonesia. The same files ship with the package, so the app serves them.
import { cpSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const player = dirname(createRequire(import.meta.url).resolve('ezuikit-js'));
const target = join(dirname(fileURLToPath(import.meta.url)), '../public/ezuikit_static');
cpSync(join(player, 'ezuikit_static'), target, { recursive: true });
