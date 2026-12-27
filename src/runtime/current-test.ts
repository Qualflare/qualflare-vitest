import type { AsyncLocalStorage } from 'node:async_hooks';

/** The part of Vitest's running task that the metadata API writes to. */
interface RunningTest {
  meta: object;
  concurrent?: boolean;
  result?: { startTime?: number; duration?: number };
}

type Tests = AsyncLocalStorage<RunningTest | undefined>;

/** What this file uses of Vitest's test runner class. */
interface TestRunnerClass {
  prototype: {
    onBeforeRunTask?(test: RunningTest, ...rest: unknown[]): unknown;
    onBeforeRunSuite?(...args: unknown[]): unknown;
    [TESTS]?: Tests;
  };
  getCurrentTest?(): RunningTest | undefined;
}

// True in the CommonJS build only, see tsup.config.ts and vitest.config.ts.
declare const __CJS__: boolean;

// On the class, so that every copy of this module finds the same one: the ES
// module, the CommonJS build and a copy that Vite bundled.
const TESTS = Symbol.for('@qualflare/vitest/tests');

/**
 * Which test is running? Vitest keeps one variable for that, so with
 * `test.concurrent` it names whichever test started last. Node's
 * AsyncLocalStorage follows each test's own chain of async work instead: hooks,
 * fixtures, helpers, timers. It only has to be told when a test starts.
 *
 * That happens in the runner, not in a `beforeEach` of ours. A hook would run
 * inside the customer's tests: it makes Vitest set up automatic fixtures early
 * and under other time limits, and `{ task }` can be a fixture of theirs.
 */
function trackTests(runner: TestRunnerClass['prototype'], storage: Tests): void {
  const { onBeforeRunTask, onBeforeRunSuite } = runner;

  // The first thing Vitest calls for a test, ahead of all hooks and fixtures.
  // `enterWith` keeps the value for the rest of the test.
  runner.onBeforeRunTask = function (test, ...rest) {
    storage.enterWith(test);
    return onBeforeRunTask?.call(this, test, ...rest);
  };

  // A `describe` that starts next to concurrent tests is not part of them.
  runner.onBeforeRunSuite = function (...args) {
    storage.enterWith(undefined);
    return onBeforeRunSuite?.call(this, ...args);
  };
}

/** False as soon as the test is over: after all attempts, hooks and callbacks. */
function isRunning({ result }: RunningTest): boolean {
  // `duration` is set last. Vitest 3.0 leaves it out for a test that skipped
  // itself, and replaces the result by one without `startTime`.
  return result?.startTime !== undefined && result.duration === undefined;
}

let tests: Tests | undefined;

/** Vitest's own function for it, since 4.1. */
let getCurrentTest: (() => RunningTest | undefined) | undefined;

/**
 * The runner class before Vitest 4.1: `VitestTestRunner` from `vitest/runners`.
 *
 * Never write the name of an old entry (`vitest/runners`, `vitest/suite`) in an
 * import, not even a dynamic one. Vitest 5 dropped them, and Vite looks up every
 * name it can read when it bundles a config file or prepares browser mode, and
 * fails there.
 */
async function oldTestRunner(): Promise<TestRunnerClass> {
  const entry = ['vitest', 'runners'].join('/');
  const load = (id: string): Promise<{ VitestTestRunner: TestRunnerClass }> =>
    import(/* @vite-ignore */ id);
  try {
    return (await load(entry)).VitestTestRunner;
  } catch (error) {
    const here: string | undefined = import.meta.url;
    if (!here) {
      throw error;
    }
    // Vitest 4.0 takes the name for a path when it runs this file through Vite
    // in a VM pool, as it does with a linked package. It needs the full address.
    const { createRequire } = await import('node:module');
    const { pathToFileURL } = await import('node:url');
    const path = createRequire(here).resolve(entry);
    return (await load(pathToFileURL(path).href)).VitestTestRunner;
  }
}

/** Since 4.1 the class is `TestRunner` from `vitest`. */
async function load(): Promise<void> {
  // Vitest 3 throws here when a config file loads it. No test runs there.
  const { TestRunner } = (await import('vitest')) as unknown as { TestRunner?: TestRunnerClass };
  getCurrentTest = TestRunner?.getCurrentTest;

  // Browsers have no AsyncLocalStorage.
  if (!globalThis.process?.versions?.node) {
    return;
  }
  const { AsyncLocalStorage: Storage } = await import('node:async_hooks');
  const { prototype: runner } = TestRunner ?? (await oldTestRunner());

  tests = runner[TESTS];
  if (!tests) {
    tests = new Storage<RunningTest | undefined>();
    Object.defineProperty(runner, TESTS, { value: tests });
    trackTests(runner, tests);
  }
}

const loaded = load().catch(() => {
  // `vitestsOwnAnswer` still works.
});

// The metadata API is synchronous, so the import waits until it can answer.
// CommonJS cannot wait; there it is ready before the first test starts, unless a
// test loads this package itself.
if (!__CJS__) {
  await loaded;
}

/** Right for tests that run one after the other. */
function vitestsOwnAnswer(): RunningTest | undefined {
  if (getCurrentTest) {
    return getCurrentTest();
  }
  // Vitest 3.0 to 4.0 sets `current` in the worker's state around every test, in
  // Node and in browser mode. Between tests it is the suite or the file.
  const { __vitest_worker__: worker } = globalThis as {
    __vitest_worker__?: { current?: RunningTest & { type?: string } };
  };
  return worker?.current?.type === 'test' ? worker.current : undefined;
}

/**
 * The running test, or undefined outside one (module scope, a config file, a
 * `globalSetup`).
 *
 * @throws when it may be the wrong one of several concurrent tests: metadata on
 * the wrong test is worse than none.
 */
export function currentTest(): RunningTest | undefined {
  const tracked = tests?.getStore();
  // A server or a timer that a finished test left behind still carries that
  // test. What it does now belongs to the test that is running.
  if (tracked && isRunning(tracked)) {
    return tracked;
  }
  const test = vitestsOwnAnswer();
  if (test?.concurrent) {
    throw new Error('concurrent tests cannot be told apart here, see docs/LIMITATIONS.md');
  }
  return test;
}
