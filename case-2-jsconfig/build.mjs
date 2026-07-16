// dist/ is a gitignored build artifact, so it is rebuilt before knip runs.
// This fixture's source is already valid JS, so the "build" is a copy.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const shared = join(dirname(fileURLToPath(import.meta.url)), 'packages', 'shared');

mkdirSync(join(shared, 'dist'), { recursive: true });
copyFileSync(join(shared, 'src', 'index.js'), join(shared, 'dist', 'index.js'));

console.log('built packages/shared/dist/index.js');
