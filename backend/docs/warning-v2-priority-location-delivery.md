# Warning V2 priority delivery and Android notification wording

## Observed production sample (before this change)

Base: `c917c23` (PR #180). The controlled test audience was one Resident ID,
with both workers enabled and push mode `test`.

For `TEST-LATENCY-20261129-02`, alert `wr1bLNsNfkzonIt9s4L5`:

| Stage | UTC on 2026-11-29 |
| --- | --- |
| Alert committed | 12:31:25.902 |
| Recipient job committed | 12:31:35.444 |
| Provider call started | 12:31:46.982 |
| Provider accepted | 12:31:47.066 |
| Phone work enqueued (phone clock converted to UTC) | 12:31:47.021 |
| Local notify accepted (phone clock converted to UTC) | 12:31:48.580 |

The server-side duration was 21.164 s, including 84 ms for the provider call.
Phone enqueue -> local notify was 1.559 s. The estimated combined duration was
22.678 s; cross-clock differences do not establish FCM transit latency. The old
phone logs had no alert IDs, so this sample was matched by the single sequential
test and screenshot, not by exact mobile correlation.

The earlier test bulletin's `near` job existed at 12:30:56.377 and was accepted by
FCM at 12:32:19.827: 83.450 s after job creation. This is not a measurement from
the moment GPS first became eligible. The notification shade showed separate
`general` and `near` notifications with identical bulletin title/body, which made
the distinct kinds look like duplicate delivery.

## Changes

- A successful GPS upload hints its committed durable location event. Replay is
  safe; rejected uploads/rolled-back transactions cannot hint new work.
- General and location fan-out hint each exact delivery job immediately after its
  own transaction commits. A slow sibling or page-cursor failure no longer holds
  back a job that already exists durably.
- Schedulers expose a bounded synchronous hint drain to their current tick.
  Event workers check between recovery items and device-alert transactions;
  senders check between groups of four recovery items. New work does not need to
  wait for every scan phase to finish. There is still only one tick per scheduler.
- At most 20 distinct hinted items are handled in one tick. Remaining queued IDs
  trigger a follow-up; overflow and cross-process writes retain periodic recovery.
  Recovery cursors advance only after all relevant work has drained successfully.
- Hinted sender jobs run up to four at a time, with each job's target dispatch
  sequential. Recovery groups finish before hinted work starts, preserving an
  overall maximum of four provider calls for that sender instance.
- Android distinguishes location notifications in their title and body. The
  region wording uses the freshly verified evaluation's matched groups, never
  the old push body. Missing, stale, unrelated or mismatched evaluations cannot
  generate location wording. General bulletin content still comes from GET detail.
- Debug Android logs under `FloodWarningTiming` include alert ID, event ID, kind,
  UTC time and monotonic elapsed time for FCM callback, work enqueue, worker start,
  preflight, notify and worker outcome. They exclude tokens, account IDs, bindings,
  GPS and bulletin text. Release logging remains disabled.

Transactions, leases, audience allowlist, token claims, eligibility, consumed-kind
receipts, retry/backoff, unknown-outcome handling and local receipt claiming remain
in place. No public API/push schema, Firestore collection, index or migration changes.

## Operational limits

The 15 s recovery interval is unchanged. No production credentials or live FCM
are used by automated tests. Hints can add reads during activity, especially GPS
uploads, and early job handoff can contend with fan-out transactions. The budget
is per tick/process, not a global Firestore billing cap. Consumed hints do not
trigger a redundant immediate full sweep. Check Usage and transaction retries
during the controlled rollout; do not claim unchanged billing.

An in-flight operation/page may still block a checkpoint. Hints are process-local,
not a durable queue. FCM/Android can reorder independent notifications; no strict
FIFO, delivery deadline or exactly-once visible delivery is promised. Provider
acceptance and local notify acceptance are not proof of display or sound.

## Validation and rollout

Run the Warning V2 suite with no credentials, then against the guarded demo-only
Firestore Emulator. Added cases cover blocked siblings, partial-page failure,
mid-tick hints, location upload -> worker -> sender, replay/deduplication, shutdown,
hint budgets and the shared four-provider cap. The real Emulator push test also
exercises exact location-event and job hints with a fake provider.

Android tests cover fresh location wording, expired/wrong context rejection and
privacy-safe correlation logs. In this environment the Gradle wrapper could not
download its distribution (`Network is unreachable`); Android build and
Robolectric execution are pending on the Windows Android development machine.
Kotlin syntax parsing alone is not an Android compilation or test pass.

Recorded automated results: Warning V2 suite **142 passed, 0 failed, 0 skipped**
with the demo-only Emulator (48.3 s), including all five guarded Emulator tests.
Without the Emulator the suite has 137 passing tests and five guarded skips.
JavaScript syntax and `git diff --check` pass; Kotlin syntax parses for all six
changed/new Kotlin files. Broader backend integration harnesses outside Warning V2
and the full Android build are not claimed as passing.

Before merging, run from `mobile` on the Android development machine:

```powershell
.\gradlew.bat :app:testDebugUnitTest :app:assembleDebug
```

After validation, review/merge and verify the deployed merge SHA in Render while
retaining `test` mode and the existing authorized recipient list. Install the new
Android build for the new wording and timing logs. Repeat one uniquely named
sample at a time in foreground, background, locked screen and offline/reconnect.
Record raw backend and mobile logs by alert ID/kind and synchronize clocks before
comparing systems. No post-change physical-phone result is claimed here.

Rollback by reverting the change or redeploying the preceding known-good commit
and reinstalling the previous Android build. Do not clear receipts, leases or
cursors to force a resend.
