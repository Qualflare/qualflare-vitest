import { beforeEach, describe, expect, it } from 'vitest';

import { qualflare } from '../../../../../dist/index.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The three overlap: "slow" is still running when the other two have finished,
// and "last" starts after both.
describe.concurrent('at the same time', () => {
  beforeEach(({ task }) => {
    qualflare.label('hook', task.name);
  });

  it.each([
    ['slow', 60],
    ['quick', 10],
    ['last', 30],
  ])('%s', async (name, ms) => {
    qualflare.label('start', name);
    await qualflare.step(`step of ${name}`, async () => {
      await sleep(ms);
      qualflare.parameter('from', name);
    });
    qualflare.label('end', name);
    expect(name).toBeTruthy();
  });
});
