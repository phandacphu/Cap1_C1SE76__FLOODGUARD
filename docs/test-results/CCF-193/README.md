# CCF-193 — SYS-TEST-01: Run Full API Regression Testing

## Execution context

- Tester: Pham Ngoc Tu
- Test date: 2026-11-30 (UTC+7)
- Source SHA: 8ed8a60244005a698ebab5e347ef5d581c8a7050
- Branch: test/CCF-193-api-regression
- Node.js: v24.21.0
- npm: 11.19.0
- Live API: https://floodguard-backend-demo.onrender.com
- Deployed SHA: NOT VERIFIED
- Overall task status: IN PROGRESS — final coverage and deployment confirmation pending.

## Local automated regression results

All runs below exited with code 0 and reported zero failures and skips.

| Run | Reported passed tests | Evidence |
|---|---:|---|
| SOS direct rescue | 51 | sos-regression.log |
| SOS SMS | 14 | sos-sms-regression.log |
| Flood Warning V2 Phase 5 | 141 | flood-warning-v2-regression.log |
| Flood map and area types | 16 | flood-map-area-types-regression.log |
| Safe location catalogue | 26 | safe-location-regression.log |
| Admin user management | 1 | admin-user-regression.log |
| Warning audience and latency | 11 | warning-audience-latency-regression.log |
| Forecast and upstream resilience | 29 | forecast-regression.log |
| Public flood history | 3 | flood-history-regression.log |
| Admin flood history | 1 | admin-flood-history-regression.log |
| Rescue routing | 45 | rescue-route-regression.log |
| Notification services and scheduler | 3 | notification-regression.log |

Counts are Node test-runner totals per run. Some entries represent test files with multiple internal assertions. Runs may overlap; these counts must not be presented as a unique test-case total.

These checks use mocks, in-memory substitutes, stubbed providers and repository fixtures. They do not establish live Firebase, SMS, FCM, ORS or weather-provider delivery.

## Executed live API checks

| Scenario | Observed result | Status |
|---|---|---|
| Health endpoint | HTTP 200; success=true | PASS |
| Safe location list without GPS | HTTP 200; array containing 34 entries | PASS |
| Safe location detail without GPS | Correct ID; distanceKm=null | PASS |
| Safe location list with GPS | 34 entries; non-negative distances; nearest-first order | PASS |
| Invalid latitude 91 | HTTP 400; INVALID_SAFE_LOCATION_QUERY | PASS |
| SOS list without token | HTTP 401 | PASS |
| SOS list with invalid token | HTTP 401 | PASS |
| Resident, Rescue and Admin login | Correct roles; tokens returned | PASS |
| Resident SOS list | 4 entries; all belong to authenticated Resident | PASS |
| Resident SOS detail and history | Correct request and owner; matching history counts | PASS |
| Invalid SOS status filter | HTTP 400; INVALID_RESCUE_REQUEST_FILTER | PASS |
| Assisted SOS filter | Correct 4 IDs; correct statuses and ownership | PASS |
| Nonexistent SOS detail | HTTP 404 | PASS |
| Rescue SOS detail and list | Correct known request; list contained 48 entries | PASS |
| Admin SOS list | Known request present; list contained 48 entries | PASS |
| Admin flood-history access | Resident 403; Rescue 403; Admin 200 | PASS |
| Create TEST SOS | HTTP 201; correct owner; submitted | PASS |
| Replay identical SOS creation | Same request ID; one initial history record | PASS |
| Update TEST GPS | HTTP 200; latest GPS updated; initial GPS unchanged | PASS |
| Rescue confirms completion | HTTP 200; assisted/rescued; correct actor and completion time | PASS |
| Repeat completion | HTTP 409; STATUS_TRANSITION_CONFLICT | PASS |
| Resident verifies final persisted data | Two history records; one completion; completion time and GPS unchanged | PASS |

Live TEST request ID: aKUMMg3aYbxhKlftZWOu

Per-scenario evidence is stored in the accompanying live-*.json files. Login evidence contains summaries only, without tokens or passwords.

## Remaining coverage and limitations

| Item | Current status |
|---|---|
| Confirm deployed SHA and reconcile with tested source SHA | NOT VERIFIED |
| Confirm final integrated module and endpoint coverage with project owner | PENDING |
| Direct live denial of another Resident's SOS detail/history | NOT TESTED |
| Live concurrent creation/completion and transaction-failure scenarios | NOT TESTED; local automated coverage only |
| Live SMS intake and cross-channel replay | NOT TESTED; local automated coverage only |
| Real FCM delivery and provider failure/retry behaviour | NOT TESTED in this execution |
| Real ORS and weather-provider integration | NOT TESTED in this execution |
| Live Admin create/update/delete operations | NOT TESTED in this execution |
| Other unlisted API scenarios | No execution claim; confirm against agreed scope |

No functional failure was observed in the executed checks. No product fix or product-fix retest was performed during this execution.

The completed live SOS flow establishes the tested API behaviour on the demo deployment. It does not establish full system acceptance or prove that Render runs the pinned source SHA.
