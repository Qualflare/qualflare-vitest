# Changelog

## 0.4.4

### Fixed

- **Concurrent tests keep their own metadata.** With `test.concurrent`, labels, steps, links and
  attachments could end up on whichever test had started last, or get lost. Each call now goes to the
  test that made it, also from its hooks and helpers. You do not have to change your tests.
- In browser mode, concurrent tests cannot be told apart. Their `qualflare` calls are now skipped with
  a warning instead of landing on the wrong test. See [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md).

## 0.4.3

### Fixed

- **Works with Vitest 5.** Vitest 5 removed the `vitest/suite` entry that this package imported. With
  `qualflareReporter()` in the config, Vitest did not start; with the reporter's name in the config,
  every test file that imports `qualflare` failed. The metadata API now finds the running test through
  Vitest's current API, and in another way on 3.0 to 4.0. Nothing changes in how you use it.

### Changed

- Vitest 4.1 no longer prints `Importing from "vitest/suite" is deprecated` because of this package.

## 0.4.2

Package metadata only — no code change, and nothing to do if you are already on
0.4.1.

`homepage` now points at https://qualflare.com/vitest-test-reporting/ instead of
falling back to the GitHub README, `description` says what the reporter actually
captures rather than naming the platform, and `keywords` matches the rest of the
reporter family. The eight Qualflare reporters had drifted apart on all three,
so a search that found one would miss the others.

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 0.4.1

### Fixed

- **`maxTotalAttachmentBytes` is charged in encoded bytes, not raw.** An attachment contributes its
  base64 to the report, which is 4/3 larger than the source, so the cap admitted a third more than it
  said: a fully-spent 10,000,000-byte budget produced 13,333,336 bytes of content against
  `/collect`'s 10,485,760-byte body limit. The configured number now means what it says. Set it from
  the raw size you expect and it will no longer overshoot; a run that was quietly near the limit may
  now warn and skip an attachment it previously included.
  `maxAttachmentBytes` is unchanged and still measures the source file.

- **A relative `outputDir` sent screenshots to a different directory than the report.** It was
  resolved against the Vitest project root when writing the JSON report, but against the process CWD
  when writing images. With a config whose root is a subdirectory, the report landed in one place and
  every screenshot in another, so `localImagePath` — which is relative to the report — pointed at a
  file that was not there. Nothing failed: the report was written and the path looked plausible.
  `outputDir` is now resolved once, at init.

### Changed

- The npm `homepage` now points at the repository README rather than the Qualflare site root, so the
  package page links somewhere with install and configuration instructions.

## 0.4.0

### Changed

- **Screenshots are written into `outputDir` and referenced by `localImagePath`, instead of being
  base64-inlined into the report.** They now travel the same way videos and traces already did: the
  report file carries no image bytes, and the CLI uploads them out of band rather than sending them
  inside `/collect`'s request body.

  Narrower than the other three, deliberately. Vitest has no framework-level screenshot capture —
  browser-mode artifacts come through `TestCase.artifacts()`, which is experimental and 4.x-only and
  not read yet — so there is no automatic per-failure screenshot to displace. What this covers is
  the metadata API and Vitest annotations, both of which can carry a path or a body. The gain is
  contract uniformity; when `artifacts()` stabilises, the route is already here.

  **Requires `@qualflare/cli` v0.1.24+.** An older CLI does not read the field, and because such an
  attachment carries neither content nor a storage key the server records it from its name alone —
  an undownloadable placeholder. Upgrade the CLI first.

- Screenshots upload by default on the CLI side; video and traces remain opt-in. Named kinds are
  *added* to that default, so `--upload-artifacts=video` no longer turns screenshots off. The new
  `--upload-artifacts=none` declines every kind, screenshots included.

### Fixed

- `attachment-reader.ts` said `maxTotalAttachmentBytes` "defaults to 750KB precisely to stay clear
  of" `/collect`'s 10MB body limit. It has defaulted to 10MB since the caps were raised.
- `docs/CONFIGURATION.md` listed only videos and traces as exempt from the attachment budget.
  Screenshots are exempt now too.

## 0.3.2

### Added

- Per-attempt retry history. A retried test now sends `Case.attempts`, recording what each attempt
  did, so a report can answer "what failed on the first try?" — which `retryCount` and `isFlaky`,
  both aggregates, cannot. This brings the reporter in line with the Playwright, Cypress and
  CucumberJS reporters, which have sent it since their 0.5/0.6 releases.

  Vitest exposes no per-attempt array and no retry-level `Reporter` hook, so the history is
  reconstructed from `result.errors`, which accumulates across attempts in order. The boundaries are
  pinned by counting: every non-final attempt failed, because a pass ends the retry loop, so the
  error count is exactly `retryCount` when the last attempt passed and `retryCount + 1` when it
  failed. Verified against vitest 3.0.9, 3.2.7 and 4.1.10.

  **Requires `@qualflare/cli` v0.1.23+.** Earlier versions discard `attempts` while decoding the
  report, so the history is written to the file but never reaches the server.

### Fixed

- `LIMITATIONS.md` claimed per-attempt history was impossible for this reporter. It is not, and the
  entry now describes the two things that genuinely are unavailable rather than the whole feature.

### Known limitations

- No per-attempt `duration` or `startedAt`: `diagnostic()` reports run-wide aggregates only. Those
  fields are left unset rather than filled with the total, which would claim every attempt took the
  whole run.
- A test using `expect.soft()` reports no attempt history at all. Soft assertions let one attempt
  contribute several errors, so the count no longer pins the boundaries — three errors over two
  attempts could be 2+1 or 1+2, and nothing says which. `attempts` is omitted rather than guessed
  at; the case still carries `retryCount` and the combined error text.

## 0.3.1

### Fixed

- `docs/METADATA-API.md` still described `masked` as "a display hint for the UI only... do not pass a
  real secret expecting it to be protected". That was the behaviour the previous release replaced —
  the value is redacted before the report is written and never reaches the server. The API reference
  is what people read to learn the option, and it said the opposite of what the code does.
- `docs/CONFIGURATION.md` still advertised `maxAttachmentBytes` as `1500000` and
  `maxTotalAttachmentBytes` as `750000`. The previous release raised them to 5MB and 10MB, so the
  options table understated the real defaults by 6x and 13x.

### Changed

- Known limitations no longer lists the attachment caps or the masking behaviour. Both are things
  this reporter does on purpose — one configurable, one a feature — rather than gaps. What survives
  in `LIMITATIONS.md` is the part that constrains you: the caps require `@qualflare/cli` v0.1.22+.

## 0.3.0

### Changed

- **`{ masked: true }` now redacts the value instead of only hinting at it.** The real value used to
  be sent, stored server-side in plaintext and readable back through the API, while only the UI drew
  dots over it — anyone who trusted the name got no protection. The value is now dropped before the
  report is written, so the secret never leaves the machine. Inside a step the parameter travels as
  `{ name, masked: true }`; outside one it becomes `••••••` in the case's `properties`.

  **A masked value is now unrecoverable.** That is the point, but it is not a display toggle you can
  undo later.

- **Attachment caps raised** — `maxAttachmentBytes` 1.5MB → 5MB, `maxTotalAttachmentBytes`
  750KB → 10MB. They were tight because every attachment was base64-inlined into `/collect`'s 10MB
  body; `@qualflare/cli` v0.1.22+ uploads them out of band, so these now only bound the report file
  on disk.

  **Requires `@qualflare/cli` v0.1.22 or newer.** An older CLI still inlines, and these limits would
  push the request past the server's body limit and fail the whole launch.

- **`outputDir` no longer needs clearing between runs.** `qf collect` (v0.1.21+) uploads the run
  that just finished and leaves an older one on disk rather than refusing the upload.

- Known limitations now lists only what this reporter limits. Configurable defaults and things the
  underlying framework does not do moved out — the latter to "Not limitations of this reporter".

## 0.2.1

### Changed

- Documentation only; no code change. The limitations list now separates what *this reporter* does
  not do from what **Vitest** does not do — per-attempt retry history, the three missing statuses
  and video are properties of Vitest, not gaps here, and listing them as limitations implied we
  were withholding something. They now sit under "Not limitations of this reporter".
- The `parameter()` masking caveat and the attachment-cap consequence are surfaced in the README
  rather than only in `docs/LIMITATIONS.md`.

## 0.2.0

### Added

- `metadata.runId` on every report, plus a `runId` option (`QUALFLARE_RUN_ID`) to set it
  explicitly. Every shard of one CI run resolves the same value (`GITHUB_RUN_ID`,
  `CI_PIPELINE_ID`, and so on); outside CI it is a per-process UUID.

  This is what lets `qf collect` tell the shards of the current run apart from a file left behind
  by an earlier one. Until now a stale report sitting in `outputDir` was merged into the launch
  silently — the launch looked entirely plausible and contained results nobody ran, which corrupts
  the history flaky-detection is built on. Requires `@qualflare/cli` v0.1.19 or newer, which
  refuses the merge and names the offending files; older CLIs ignore `runId` and merge as before.

### Changed

- The stale-file caveat in `README.md` and `docs/LIMITATIONS.md` documents what now actually
  happens, instead of asking you to remember to clear the directory.

## 0.1.0

Initial public release.

### Why this exists

Vitest results previously reached Qualflare only through the Jest-compatible JSON file, which the
CLI parses with its Jest parser. That path carries pass/fail and duration and nothing else — no
retry counts, no flakiness, no attachments, no labels, links, steps or parameters. Flaky-test
detection, one of Qualflare's headline features, did not work for Vitest users at all.

### Behavior worth knowing

- `qualflare.attachment()`, `qualflare.attachmentFromFile()` and Vitest's own annotations all draw on
  the same `maxAttachmentBytes` per-attachment cap and run-wide `maxTotalAttachmentBytes` budget. An
  attachment over either limit is skipped with a warning rather than inlined. This matters because
  `/collect` rejects a request body over 10MB outright, and a rejected request loses the **entire**
  launch — not just the oversized attachment.

### Added

- Native Vitest reporter: suite/case results, retry counts, flakiness, assertion diffs, and nested
  steps via `parentIndex`.
- Writes one uniquely-named report per process into `outputDir` (default `./qualflare-results`) and
  makes **zero network calls**; `qf collect <outputDir>` uploads the result. CI asserts this by
  grepping the built bundle for an HTTP client, rather than trusting a mock server.
- Automatic shard support. Vitest exposes `--shard i/N` on its resolved config, so each case is
  stamped with the shard that ran it with no configuration — converting Vitest's 1-based index to
  Qualflare's 0-based one.
- Author-facing `qualflare` metadata API: `label`, `link`, `tag`, `description`, `priority`,
  `parameter`, `attachment`, `attachmentFromFile`, `step`. Messages travel on `task.meta`, so the
  calls are synchronous with nothing to await.
- Native `task.annotate()` annotations carrying an attachment are captured automatically
  (Vitest 3.2+).
- `qualflareReporter()` typed registration helper, since Vitest types a custom reporter's options as
  `Record<string, unknown>`.

### Notes

- Requires `@qualflare/cli >= v0.1.18` — the first release that recognises `vitest` as a framework.
  An older CLI silently labels the suites `generic`. This also required an api-service migration
  adding `vitest` to the `test_type` enum, so a self-hosted Qualflare must be current too.
- Requires `vitest >= 3.0.0`. The reporter is built on the Reported Tasks API
  (`onTestCaseResult`, `onTestRunEnd`, `TestCase`), which does not exist in Vitest 2 — that version's
  reporter interface cannot supply a retry count, a flaky flag, or annotations at all.
- Native annotations require Vitest 3.2+ (`TestCase.annotations()` does not exist before that). On
  3.0/3.1 the reporter reads none rather than refusing to install; `qualflare.attachment()` works
  throughout. CI runs a 3.0 leg specifically to prove the unguarded call would have thrown.
- No video: Vitest records none. Browser-mode artifacts (`TestCase.artifacts()`) are 4.x-only and
  experimental, and deliberately not read yet.
- Steps exist in Qualflare only. Vitest has no `test.step()` to delegate to, unlike the sibling
  Playwright reporter.
