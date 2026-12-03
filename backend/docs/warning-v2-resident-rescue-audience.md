# Warning V2: Resident and Rescue notification audience

## Behavior

New V2 bulletins create one general delivery job per active account with role
`resident` or `rescue`. Each job fans out to all eligible bound Android devices.
General bulletins do not require GPS. Admin, unknown roles and inactive accounts
are excluded. There is no hard-coded phone number or account ID.

Both roles can register, refresh and unregister their own installation binding.
Proof, token ownership, binding revision, account/session identity, leases,
transactions, retries and delivery receipts remain enforced. The stored field
`residentId` remains a legacy account-ID field, also for Rescue; no collection
rename, index or data migration is needed.

Android device runtime, FCM intake, WorkManager envelope, fresh detail preflight,
receipt claiming and local posting support both roles. Tapping a Rescue general
notification opens the Rescue warning-detail route. Resident opens Resident detail.
Android 13+ offers notification permission after either supported role logs in.
Permission denial is respected; delivery still requires Internet, permission and
a successfully registered current FCM token. Installing without an eligible login
does not subscribe a device, and device/OS/network restrictions still apply.

Existing Resident near/inside behavior is retained. Rescue general delivery does
not invoke Resident GPS APIs or start the Resident location runtime. Private GPS
upload/evaluation and location warning display remain Resident-only. Administrative
create/edit/deactivate permissions are unchanged.

The `test`/`live` audience policy is unchanged. Code deployment alone does not
remove the existing recipient allowlist or start public broadcast.

## Controlled rollout

1. Build/test the new Android code; deploy the reviewed backend change and confirm
   its merge SHA is live. Keep the current `test` configuration during preparation.
2. In Admin, deactivate the old TEST bulletins through their normal UI, preserving
   receipts/leases/cursors. Pending general jobs for other accounts were retained
   during test mode: activating live can also send still-active older bulletins.
   Review all active bulletins before expanding the audience.
3. Update both settings together in Render and save/redeploy:

   ```text
   FLOOD_WARNING_V2_PUSH_MODE=live
   FLOOD_WARNING_V2_TEST_RECIPIENT_IDS=
   ```

   The second variable must be empty or removed. A nonempty list with `live`
   intentionally fails configuration validation. Keep both existing worker flags
   (`FLOOD_WARNING_V2_EVENT_WORKER_ENABLED` and `FLOOD_WARNING_V2_PUSH_ENABLED`) true.
4. Install the new APK on both test phones, reopen and sign in separately as
   Resident and Rescue. Allow notifications and verify device binding is eligible.
   Rescue needs this Android update; older APKs only register Resident sessions.
5. Create one clearly marked, appropriate test bulletin for the approved live
   audience and correlate both phones by alert ID/kind. Verify tap opens the right
   role's detail. Also verify logout/account switch prevents old-account display.
   A live test bulletin reaches all eligible supported accounts, not only the two
   validation phones. Keep this scope explicit before creating it.
6. Review Firestore usage and worker failure logs during the broader fan-out.

If rolling back, return to `test` with the intended allowlist together, rather than
leaving an invalid mixed configuration. Reverting backend support after Rescue
bindings have registered will stop their deliveries. Do not reset receipts or
force resends. No strict ordering or guaranteed immediate device delivery is added.

## Verification

New automated cases cover multi-device Resident/Rescue general fan-out, no Admin
or inactive delivery, unchanged test filtering, Rescue proof-bound registration,
forbidden GPS/admin endpoints, same-device account switch and late old targets.
The real Firestore Emulator push test runs Rescue registration/general/control,
then explicitly switches to Resident for its existing GPS segment. All providers
are fakes; automated tests never send production FCM.

Android tests cover Rescue notification text permissions, session-bound open and
work-envelope checks, general/control preflight without Resident GPS, and captured
authorization for detail reads. Full Android Gradle build/Robolectric verification
must run on the developer's Android environment before merge; syntax parsing is
not a substitute. No live notification or Render environment change is performed
from the implementation workspace.

Recorded results in the implementation environment: **146 passed, 0 failed,
0 skipped** with guarded Firestore Emulator (52.4 s). Without the Emulator:
141 passed and five guarded skips. JavaScript syntax and diff checks pass.
Android full build and on-device verification remain pending; do not count syntax
parsing as a successful APK build or as proof of real recipient delivery.
