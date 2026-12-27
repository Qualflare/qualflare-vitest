import { EventEmitter } from 'node:events';

import * as vitest from 'vitest';
import { beforeAll, describe, expect, it } from 'vitest';

import { qualflare } from '../../../../../dist/index.js';

describe('a fixture of the customer named task', () => {
  let setups = 0;
  const withTask = it.extend<{ task: { title: string } }>({
    // eslint-disable-next-line no-empty-pattern
    task: async ({}, use) => {
      setups++;
      await use({ title: 'todo' });
    },
  });

  withTask('is not set up by the reporter', () => {
    qualflare.label('own', 'fixture');
    expect(setups).toBe(0);
  });
});

describe('something a test leaves running', () => {
  const emitter = new EventEmitter();
  let timer: ReturnType<typeof setInterval>;

  it('starts it', ({ skip }) => {
    timer = setInterval(() => emitter.emit('tick'), 5);
    // Vitest 3.0 records the end of a skipped test differently.
    skip();
  });

  it('writes to the test that uses it', async () => {
    await new Promise<void>((resolve) => {
      emitter.once('tick', () => {
        qualflare.label('from', 'later test');
        resolve();
      });
    });
    clearInterval(timer);
  });
});

describe.concurrent('when concurrent tests fail', () => {
  for (const [name, ms] of [
    ['first', 20],
    ['second', 5],
  ] as const) {
    it(`onTestFailed of ${name}`, { retry: 0 }, async ({ onTestFailed }) => {
      onTestFailed(() => {
        qualflare.label('failed', name);
      });
      await new Promise((resolve) => setTimeout(resolve, ms));
      throw new Error(`${name} fails by design`);
    });
  }
});

// Vitest 4.1 and later.
const { aroundEach } = vitest as unknown as {
  aroundEach?: (
    hook: (runTest: () => Promise<void>, context: { task: { name: string } }) => unknown,
  ) => void;
};

describe.runIf(aroundEach).concurrent('around concurrent tests', () => {
  aroundEach?.(async (runTest, { task }) => {
    qualflare.label('before', task.name);
    await runTest();
    qualflare.label('after', task.name);
  });
  for (const [name, ms] of [
    ['around one', 20],
    ['around two', 5],
  ] as const) {
    it(name, () => new Promise((resolve) => setTimeout(resolve, ms)));
  }
});

describe.concurrent('next to a describe', () => {
  it('has no label', () => new Promise((resolve) => setTimeout(resolve, 20)));

  describe('nested', () => {
    beforeAll(() => {
      qualflare.label('made', 'outside a test');
    });
    it('runs', () => {});
  });
});
