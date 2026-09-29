# 05 Practice Exercises

*Time: about 90 minutes.*

These exercises use only files and identifiers that exist in this project. Work in a disposable copy or keep the existing test fixture isolated through `RAP_DATA_DIRECTORY`. Do not edit canonical data. Run everything from the **project root** (one level above this folder).

**Before you run anything**, for each exercise write down three things:

1. **Who may act** — which user ids should be allowed and which denied, and from which field of which record you know that.
2. **What `currentStepIndex` is** — and which approval `sequence` that makes current.
3. **What the database should look like afterwards** — specifically, whether the serialized database should be byte-identical to the snapshot you took before the call.

Then run the test and compare. The answers are in `06-SOLUTIONS-AND-REVIEW.md`; do not open it until your predictions are written down. A prediction you get wrong teaches more than one you get right, so write it down even when you are unsure.

**Exercise 1 — current actor matrix.** In `tests/service-layer.test.ts`, extend the `workflow actions bind to the current assignment and reject retries` test. The purchase manager step is delegated: Marcus is the original assignee, Sam is the active delegate, and Fiona holds the finance approval at sequence one. Predict, for each of Marcus, Sam and Fiona, whether `canTakeWorkflowAction` returns true while `currentStepIndex` is zero — then predict how each answer changes after the manager step is approved. Assert your predictions, taking a serialized snapshot around every denial. Finally, predict what a second Fiona attempt does once the request is terminal.

**Exercise 2 — DTO filtering.** In the internal-comments test, add an internal comment to `req-policy-1` as `user-marcus`, who has the MANAGER role and is also the requester of that request. Predict, before running: can he add it? Can he read it back from `detail.comments`? From `detail.timeline`? Can an operational reader (`user-ian`) see it in either? Write the four answers down, then assert them. If any prediction was wrong, find the line that decides it before moving on — this exercise exists to show why role-only filtering is insufficient.

**Exercise 3 — runtime contracts.** Add cases to `request ids, intents, actions, and resubmissions are validated before writes`. Pass `requestId: ""`, a request type cast from the string `UNKNOWN`, and an intent cast from `publish`. For each, predict *which kind* of failure you expect — malformed input or not-found — and whether the rejection happens before or after `updateDatabase` is called. Serialize `readDatabase` before each call and compare afterwards. Then clear `riskMitigation` through `updateDatabase` and predict whether resubmit rejects before or after approvals are rebuilt.

**Exercise 4 — admin candidates.** In the admin validation test, try `slaHours: "24" as never`, `slaHours: 1e300`, duplicate step IDs, a nonexistent delegator, and an end date before the start date. For each, predict which error category the service should use — and predict which of the five would stop being caught if the finite-number check ran *after* the due-date arithmetic instead of before. Keep every call inside the isolated store and verify the complete database snapshot after the candidate failures.

**Exercise 5 — status mapping (stretch).** `src/app/api/requests/[id]/status/route.ts` answers `400` for authentication failures, permission failures, not-found *and* validation failures alike. Predict what each of those four ought to return, then say what would have to change in the services for the route to tell them apart — today they throw plain `Error` objects with no type or code. Sketch the smallest change that makes the mapping possible without the route string-matching on error messages. The last section of `04-TESTING-AND-DEBUGGING.md` sets this up.

## Running the exercises

```bash
npm test          # tsx --test tests/*.test.ts — expect 16 tests, 16 pass, 0 fail
npm run typecheck
npm run lint
```

A passing exercise needs a concrete positive assertion **and** a negative no-write assertion. If an exercise fails, inspect the request's `currentStepIndex`, then the assignment sequence and identity fields, before changing any production code.
