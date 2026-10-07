# 06 Solutions and Review

*Time: about 40 minutes. Compare against the predictions you wrote in `05-PRACTICE.md`; do not read this first.*

## Expected outcomes for each exercise

Before the explanations, here is what a correct run looks like. Check your predictions against this list, then read the reasoning below.

| Exercise | Expected observations |
|---|---|
| 1 | Marcus (original assignee of the delegated current step) → **allowed**. Sam (current delegate) → **allowed**. Fiona (sequence 1, index still 0) → **denied**, and the serialized database is byte-identical after her attempt. After the manager step is approved, Fiona → **allowed**. A repeat attempt after terminal status → **denied**, database unchanged. |
| 2 | Marcus is a MANAGER *and* the requester of `req-policy-1`: his own internal marker is **absent** from both `detail.comments` and `detail.timeline`. An operational reader (Ian) sees it in **both**. |
| 3 | `requestId: ""` → rejected as malformed (not "not found"). An unknown request type or an intent of `publish` → rejected before `updateDatabase`. Resubmit with `riskMitigation` cleared → rejected before approvals are rebuilt. Serialized database equal after every rejection. |
| 4 | `slaHours: "24"` → rejected (string, not number). `slaHours: 1e300` → rejected (computed due date is unrepresentable). Duplicate step IDs, a nonexistent delegator, an end date before the start date → each rejected by its own error category, with the full database snapshot unchanged. |

## Solution to Exercise 1 — current-step authority

The authorization answer must come from `getCurrentAssignment(request.id, db)`. The correct predicate is the current assignment plus either identity field:

```ts
// src/lib/auth/policy.ts
const current = getCurrentAssignment(request.id, db);
return current !== undefined &&
  (current.assignedToUserId === user.id || current.originalAssigneeId === user.id);
```

A check over `db.approvals.some(...)` is insufficient because it admits future actors: Fiona's row is `PENDING` from the moment the request is submitted, so "has a pending approval" is true for her while the manager step is still open. A strong review looks for the whole sequence: submit creates assignments with sequence zero and one, a future-Fiona rejection leaves the serialized database value unchanged, the current actor advances sequence zero, and Fiona then acts on sequence one. A duplicate action is rejected once the request reaches a terminal state.

This is the shape the shipped test uses (`tests/service-layer.test.ts:131-139`):

```ts
assert.equal(canTakeWorkflowAction(marcus, submittedRequest, submittedDb), true);
assert.equal(canTakeWorkflowAction(sam, submittedRequest, submittedDb), true);
assert.equal(canTakeWorkflowAction(fiona, submittedRequest, submittedDb), false);
const submittedSnapshot = JSON.stringify(submittedDb);
await assert.rejects(
  actOnRequest(fiona, { requestId: "req-purchase-1", action: "approve" }),
  /permission|current/i,
);
assert.equal(JSON.stringify(await readDatabase()), submittedSnapshot);
```

Two assertions per rejection — the error *and* the no-write snapshot — is the pattern to copy.

## Solution to Exercise 2 — DTO filtering

The requester exclusion is explicit context, not a role test:

```ts
// src/lib/services/request-service.ts, inside getRequestDetail
const canReadInternal = user.id !== request.requesterId && canReadInternalComment(user);
```

The same predicate must be reused for the comments DTO **and** the timeline DTO. A reviewer should reject a solution that only hides an internal note in a React component, because the API response would still carry it — filtering in CSS or JSX is too late, the secret is already on the wire. The stored comment and the audit event remain available to authorized operational readers.

The shipped assertions (`tests/service-layer.test.ts:354-370`) test the awkward case on purpose — a manager who is also the requester:

```ts
const managerRequester = (await readDatabase()).users.find((user) => user.id === "user-marcus");
await addComment(managerRequester, "req-policy-1", "REQUESTER-MANAGER-SECRET", "INTERNAL");
const managerRequesterDetail = await getRequestDetail("req-policy-1", managerRequester);
assert.equal(managerRequesterDetail.comments.some((c) => c.body.includes("REQUESTER-MANAGER-SECRET")), false);
assert.equal(managerRequesterDetail.timeline.some((i) => i.body.includes("REQUESTER-MANAGER-SECRET")), false);
```

He is allowed to *write* the note and not allowed to *read it back* on his own request. That asymmetry is a deliberate product decision, and it is the reason the filter is contextual rather than role-only.

## Solution to Exercise 3 — runtime contracts

`saveRequest` distinguishes `input.requestId === undefined` from a provided string. An empty or whitespace ID is rejected as malformed; a non-empty unknown ID is a not-found error. Whitelist checks run before `updateDatabase`, and resubmit calls `validateRequestFields` against the normalized existing data before changing status or deleting approvals.

Serialized snapshot equality proves no *persisted* value changed in these fixtures. It does **not** prove that nothing was mutated in memory: the store hands the callback a deep clone, so a callback can mutate that clone and throw, and the file on disk is still identical. Only reading the source tells you which checks run before the first in-memory mutation. Say that out loud when you quote the test — it is the difference between "this test shows X" and "this test is consistent with X".

## Solution to Exercise 4 — admin candidates

`validateWorkflowCandidate` checks the runtime type before doing arithmetic, requires a finite positive SLA, checks the computed due date is representable, then checks non-empty unique step IDs, known roles, known assignee sources, and names. Delegation validation requires two distinct existing users, a valid ISO interval, a reason, and no overlapping active delegation for the same delegator. The callback boundary preserves the no-write failure semantics. These are bounded business validations; they do not claim process-wide locking or crash-safe filesystem commits.

Note the ordering trap: `Number.isFinite(slaHours)` must come before `new Date(now + slaHours * 3600_000)`, or `1e300` produces an `Invalid Date` that some code paths will happily persist.

## The test harness, in three excerpts

The full regression suite is `tests/service-layer.test.ts` (655 lines) — read it there rather than from a copy. Three parts of it are worth studying before you extend it.

**Isolation.** Every test owns a throwaway data directory and deletes it, so the seeded JSON in the repo is never touched (`tests/service-layer.test.ts:39-56`):

```ts
async function withIsolatedStore<T>(label: string, callback: () => Promise<T>): Promise<T> {
  const directory = path.join(os.tmpdir(), `rap-tests-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  process.env.RAP_DATA_DIRECTORY = directory;
  try {
    return await callback();
  } finally {
    delete process.env.RAP_DATA_DIRECTORY;
    await fs.rm(directory, { recursive: true, force: true });
  }
}
```

**Fixture anchoring.** Each test locates real seed records and asserts they exist *before* acting, so a renamed fixture fails loudly instead of turning the test into a vacuous pass:

```ts
const alice = dbBefore.users.find((user) => user.id === "user-alice");
const marcus = dbBefore.users.find((user) => user.id === "user-marcus");
assert.ok(alice && marcus && sam && fiona);
```

**Rejection with evidence.** Take the snapshot after the fixture is prepared and before the call, assert the error, then assert equality (`tests/service-layer.test.ts:435-440`):

```ts
const beforeResubmit = JSON.stringify(await readDatabase());
await assert.rejects(
  actOnRequest(marcus, { requestId: "req-policy-1", action: "resubmit" }),
  /risk mitigation|required/i,
);
assert.equal(JSON.stringify(await readDatabase()), beforeResubmit);
```

Extend the existing cases when practising rather than adding a second copy of the suite, which would inflate the count without adding coverage. The suite does not start a Next server, does not establish cookie authentication, and does not simulate concurrent processes.

## Red-first drill

`astraupskill/snapshots/` holds the four production files as they were before the change. Use them to see the failures the change prevents:

1. Copy `snapshots/src__lib__auth__policy.ts.before` over `src/lib/auth/policy.ts`.
2. Run `npm test`. Expect the current-step binding assertions to fail — Fiona is now authorized on a step that is not hers.
3. Restore the current file (keep a copy first, or `git checkout -- src/lib/auth/policy.ts`).
4. Repeat with `snapshots/src__lib__services__request-service.ts.before` and watch the internal-comment assertions fail instead.

Record the exact failure messages. Being able to say "this line of code is what makes test X pass" is the point of the whole exercise.

## Review checklist

A strong review asks what is absent as well as what is present: there is no HTTP status mapping (the services throw plain `Error`s — see the exercise in `04-TESTING-AND-DEBUGGING.md`), no real authentication (the `rap_session` cookie holds a raw user id, `src/lib/auth/session.ts:12` and `:43`, set by a demo login that accepts any existing id, `src/app/api/auth/login/route.ts:9-15`), no browser coverage, no cross-process locking, and no crash-safe commit. Keep those limits visible, reproduce every claim from the source and a command you ran, and state which additional test would close each gap.

## Senior-review findings outside the fixed paths

Found by reading the code during the documentation refinement; none were executed.

1. **Forgeable identity.** Setting the `rap_session` cookie to another user's id is enough to act as
   them (`src/lib/auth/session.ts:10-20`). Fine for a labelled demo; a real deployment needs a
   signed or server-side session.
2. **Privileged self-approval.** `canTakeWorkflowAction` returns true for any ADMIN or SUPPORT user
   on any IN_REVIEW request (`src/lib/auth/policy.ts:49-51`), including requests they submitted.
   Separation of duties would exclude `request.requesterId === user.id`.
3. **Swallowed reassignment errors.** `src/app/api/requests/[id]/reassign/route.ts:16-20` returns a
   redirect from `finally`, discarding any thrown error — permission refusals and "Unauthorized"
   look identical to success.
4. **Resubmit erases decision history.** Resubmit removes every approval row for the request
   (`src/lib/services/request-service.ts:413`), whereas submit removes only PENDING ones (`:363-365`).
   Earlier APPROVED and CHANGES_REQUESTED decisions survive only in audit events.
5. **Upload before authorization.** The attachments route writes the file to `uploads/<id>/` before
   `attachFileMetadata` checks `canViewRequest` (`src/app/api/requests/[id]/attachments/route.ts:26-35`,
   `request-service.ts:568-570`), so an unauthorized caller can still put files on disk; there is no
   size limit, and the directory name comes straight from the URL segment.
6. **Unvalidated comment visibility.** The comments route casts any form value to the visibility
   type (`src/app/api/requests/[id]/comments/route.ts:14-16`). Only `"INTERNAL"` is permission-checked
   (`request-service.ts:531`), so a value such as `"X"` stores a note that requesters cannot see
   (`:222` shows only `REQUESTER_VISIBLE` to them) without the internal-note permission.
7. **Unsanitized download filename.** The original upload name is placed inside
   `Content-Disposition` quotes without escaping (`src/app/api/attachments/[id]/route.ts:48`).
8. **Every route error is a 400.** Status, request and workflow-rule routes map all errors —
   including "Unauthorized" and permission refusals — to 400 (e.g.
   `src/app/api/requests/[id]/status/route.ts:25-30`); the delegation route has no `try` at all
   (`src/app/api/admin/delegations/route.ts:6-19`).
