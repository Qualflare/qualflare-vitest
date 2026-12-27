import { createRequire } from 'node:module';

import { expect, it } from 'vitest';

const { qualflare } = createRequire(import.meta.url)(
  '../../../../../dist/index.cjs',
) as typeof import('../../../../../dist/index.js');

it.concurrent('records metadata through the CommonJS build', () => {
  qualflare.label('build', 'cjs');
  expect(1).toBe(1);
});
