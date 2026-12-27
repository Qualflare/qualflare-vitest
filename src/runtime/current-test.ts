/** The part of Vitest's running task that the metadata API writes to. */
interface RunningTest {
  meta: object;
}

type FindRunningTest = () => RunningTest | undefined;

// True in the CommonJS build only, see tsup.config.ts and vitest.config.ts.
declare const __CJS__: boolean;

/**
 * Finding the running test, by Vitest version:
 *
 *   4.1 and later   `TestRunner.getCurrentTest()` from `vitest`
 *   3.0 to 4.0      `current` in the worker's state, which Vitest sets around
 *                   every test, in Node and in browser mode
 *
 * Do not import `vitest/suite`, the older home of `getCurrentTest`. Vitest 5
 * dropped it, and a static import of a missing entry stops the whole module,
 * including `qualflareReporter()` in a config file. A dynamic one is no way
 * out: Vite resolves it when it bundles a config file or prepares browser mode,
 * and fails there. Vitest 4.1 prints a deprecation warning for it besides.
 */
let getCurrentTest: FindRunningTest | undefined;

const loaded = import('vitest').then(
  (vitest) => {
    getCurrentTest = (vitest as { TestRunner?: { getCurrentTest?: FindRunningTest } }).TestRunner
      ?.getCurrentTest;
  },
  () => {
    // Vitest 3 throws when a config file loads it. No test runs there.
  },
);

// The metadata API is synchronous, so the function has to be there before the
// first test runs. CommonJS cannot wait while it loads; until the import is done
// it reads the worker's state.
if (!__CJS__) {
  await loaded;
}

/** The running test, or undefined outside one (module scope, a config file, a
 * `globalSetup`). */
export function currentTest(): RunningTest | undefined {
  if (getCurrentTest) {
    return getCurrentTest();
  }
  // Between tests this is the suite or the file.
  const { __vitest_worker__: worker } = globalThis as {
    __vitest_worker__?: { current?: RunningTest & { type?: string } };
  };
  return worker?.current?.type === 'test' ? worker.current : undefined;
}
