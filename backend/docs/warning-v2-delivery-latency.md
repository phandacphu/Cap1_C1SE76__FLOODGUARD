# Warning V2 delivery latency and rollout

## Evidence before this change

Render was initially configured with both V2 event and push workers disabled. After
both were enabled in **test** mode and the resident account was allowlisted, real
notifications arrived. In the supplied Android log, FCM callback -> successful
local notify took 1.840 s (18:23:33.310 -> 18:23:35.150), 6.396 s
(18:24:39.183 -> 18:24:45.579), 1.667 s (18:27:44.034 -> 18:27:45.701),
and 1.717 s (18:28:58.068 -> 18:28:59.785). These are different messages; old
logs lack IDs, so do not assign them to alert IDs or treat them as full latency.
Screenshots show roughly 1-3 minute delays and out-of-creation-order arrival.
There is no measured pre-change backend-to-FCM split.

Verified structural contributors: both schedulers wait 15 s **after** a complete
sweep; scans paginate by document ID, not creation order; general fan-out awaited
each user transaction; sender scans awaited each job/target. Active general events
continue scanning for newly eligible residents and jobs outside a test allowlist
remain pending. Thus a new item can wait behind old work and scan cursors.
These are verified queue design properties, not proof that every observed second
was caused by this code. FCM transport, API preflight and OS scheduling remain.

## Change and preservation

- After successful create/deactivate commit, an in-process hint wakes the event
  scheduler. Replay also hints the same durable event, without recreating it.
- Up to 20 distinct hint IDs per scheduler are coalesced. New event/job IDs bypass
  advanced scan cursors. New eligible general jobs hand off precise target IDs to
  dispatch, which still executes the original ownership, permission, token claim,
  active-alert, transaction and lease checks.
- A busy scheduler finishes its current sweep and runs one immediate follow-up;
  ticks never overlap. Shutdown unsubscribes, clears timers and waits for work.
- General user fan-out and each sender scan use at most four independent tasks.
  A failed task does not advance the cursor until all siblings have drained.
  Retry/Retry-After, timeout/unknown terminal outcomes and lease recovery are
  unchanged. Unknown provider outcomes are NOT blindly resent.
- Hints are not a queue. Periodic 15 s sweeps are retained for restarts, missed
  hints, pagination, new devices/users and writes made by another API instance.
- `general` has no GPS requirement. `near`/`inside` retain fresh evaluation checks.
- No migration, index, public endpoint, FCM payload or Android behavior changes.

## Timing and ordering

Production logs use `[WarningV2Timing]` with UTC `at` and alert/event/target IDs:
`alert_created` includes authoritative Firestore `alertCreatedAt`;
`general_prepared` includes processing duration and count;
`provider_started` and `provider_result` include job/alert creation times,
provider result and provider call duration. `worker_scan`/`sender_scan` identify
slow phases. Tokens, recipient IDs, GPS, alert text and raw errors are excluded.
Tracing failures never change committed delivery results. `provider_result` is
logged before recording its outcome: FCM acceptance is not device delivery and
not proof that the result write committed.

For a fresh test account with no pending location work, create ONE uniquely named
test bulletin, capture backend records by alert ID and the Android callback/
`LOCAL_POST_ACCEPTED` timestamps. Test sequentially so the current Android debug
logs (which lack IDs) can be matched unambiguously; repeat with app foreground,
Home/background, locked screen, then offline/reconnect. Record raw times, not just
"a few seconds". Align clock offsets between phone and server; cross-clock deltas
are estimates without synchronized clocks. A screenshot proves display, not sound.
Do not call `provider_result:accepted` "received". A later instrumentation change
can add alert IDs to mobile callback logs; it is not required by this backend PR.

No strict FIFO guarantee is made: document cursors, bounded parallelism, retries,
FCM and Android can reorder independent messages. Do not discard an older bulletin
just because a newer one arrived. The app list already sorts by bulletin startAt.
Recommended future notification UI: show bulletin creation time and stable sort
keys, retaining separate IDs; Android/OEM ranking can still override visual order.
Do not serialize all recipients to emulate FIFO: it worsens latency and cannot
force FCM/OS delivery order.

## Firestore impact

No smaller polling interval, Firestore listeners, new collections or additional
per-notification timing writes. Idle periodic scans keep their previous cadence.
Concurrency reduces serial latency, NOT billed read count; transaction conflicts
may add retries/reads. Four is the cap **per process and per phase**; multiple
instances multiply load, and event/sender workers can each have four tasks active.

Hints add bounded work during activity: at most 20 hinted event/job lookups per
tick, plus existing fan-out/eligibility transactions for their pages (20 users or
devices maximum per page). Woken ticks also execute ordinary recovery scans, so
activity can increase read count and repeat a page. If 20 hints overflow, omitted
IDs are still recovered periodically. A burst is coalesced into at most one
follow-up, but continuous new activity can keep sweeps busy. Do NOT claim unchanged
production billing. Check Firestore Usage before/after the controlled sample and
review transaction retries/scan durations; stop a test burst if load grows.

## Safe rollout and real verification (pending until recorded)

1. Verify actual Render service and release SHA, with both worker flags true,
   `FLOOD_WARNING_V2_PUSH_MODE=test` and only the authorized resident IDs in
   `FLOOD_WARNING_V2_TEST_RECIPIENT_IDS`. Do not print other env values/credentials.
   Do not switch to live. Enabling workers may drain existing allowed test work.
2. Run all backend unit tests; run guarded demo-only Firestore emulator tests.
   All automated provider calls are fakes. No real FCM or production DB in tests.
3. Review diff/CI, merge PR and verify Render deployed exactly that merge commit.
4. Open the resident app with Internet and verify `BOUND; pushEligible=true`.
   Wait for old test work, then perform the sequential uniquely named samples
   above. User must operate their physical Android device; cloud shell cannot.
5. Save a table: alertId, title, alertCreatedAt, general_prepared.at,
   provider_started.at, provider_result.at/status, phone FCM time, local notify
   time, visible title and device state. Repeat across more than one sample.
6. Inspect new `[WarningV2Timing]` and existing scan failure logs; compare usage.
   No successful post-deploy live timing is claimed until these are supplied.

To roll back, redeploy the previous known-good commit in Render (or revert this
PR through a new tested commit), leaving the test audience unchanged. Do not reset
receipts, target statuses, leases or Firestore cursors to force a resend.

Phone force-stop, disabled notifications, offline devices, stale GPS for location
messages and sleeping/unavailable API hosts remain limits. No 100% immediate
or exactly-once user-visible delivery promise is possible.

## Automated validation in the implementation workspace

- Base: `ac6157da18ed7321e04f863b9c74b4cf5d25a258`.
- Before change: warning suite 121 pass, 5 guarded emulator tests skipped.
- After change without emulator: 129 pass, 5 skipped.
- After change with Firestore Emulator 1.19.8, demo project only: **134 pass,
  0 fail, 0 skipped**, ~47.2 s. FCM provider is mocked, not production.
- Focused worker/sender/scheduler/latency suite: **62 pass**, ~1.13 s.
- Syntax and `git diff --check`: pass.
- Broad `tests/*.test.js` includes additional test harnesses/integration scripts;
  a 60 s bounded run did not complete cleanly (5 fail, 40 cancelled before timeout).
  The identical command on unmodified `ac6157d` also produced 5 fail and
  40 cancelled; the failing-file sets are identical. Modified run adds 8 passing
  tests (191 vs 183). This is NOT a full-backend pass; these broader harness
  failures/timeouts are pre-existing in this environment.
- Production Render configuration/deployment and physical phone timing remain
  unverified by this workspace. No live FCM test was sent from here.
