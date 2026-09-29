# 03 Worked Change: Current-Step Approval

*Time: about 45 minutes.*

## The bug

The vulnerable shape was a policy that searched every pending approval. Here it is exactly as it shipped, from `snapshots/src__lib__auth__policy.ts.before:43-58`:

```ts
// BEFORE
export function canTakeWorkflowAction(user: User, request: RequestRecord, db: MockDatabase): boolean {
  if (request.status !== "IN_REVIEW") return false;
  if (hasAnyRole(user, ["ADMIN", "SUPPORT"])) return true;

  return db.approvals.some(
    (approval) =>
      approval.requestId === request.id &&
      approval.status === "PENDING" &&
      (approval.assignedToUserId === user.id || approval.originalAssigneeId === user.id),
  );
}
```

Read the `some(...)` carefully. When a purchase request is submitted, **every** step's approval is created as `PENDING` at once — the manager's at sequence 0 and finance's at sequence 1. So Fiona, who is meant to act second, satisfies this predicate from the moment the request is submitted. She could approve before the manager ever looked at it, and the request would jump the queue. The bug is not a missing check; it is a check asking the wrong question — "does this person have *a* pending approval?" instead of "is this person's approval the one that is current?".

## The repair

The smallest safe repair is to reuse the workflow service's current-step query. In `src/lib/auth/policy.ts`:

```ts
// AFTER
const current = getCurrentAssignment(request.id, db);
return current !== undefined &&
  (current.assignedToUserId === user.id || current.originalAssigneeId === user.id);
```

The import is the real alias used by this project:

```ts
import { getCurrentAssignment } from "@/lib/services/workflow-service";
```

The workflow query reads the request index first:

```ts
const request = db.requests.find((candidate) => candidate.id === requestId);
const currentStepIndex = request?.currentStepIndex;
return sortApprovals(db.approvals.filter((approval) => approval.requestId === requestId)).find(
  (approval) => approval.status === "PENDING" &&
    (currentStepIndex === null || currentStepIndex === undefined ||
      approval.sequence === currentStepIndex),
);
```

Note the null/undefined branch: a legacy record with no `currentStepIndex` falls back to the lowest pending sequence, so old data keeps working. But an *explicit* index with no pending assignment at it returns `undefined` rather than skipping forward — inconsistent data must not authorize anyone.

Keeping both identity fields in the comparison is what preserves delegation: the delegate acts because their id is `assignedToUserId`, and the original assignee can still step back in because their id is `originalAssigneeId`. Neither of them can act on a step that is not current.

## Reproducing it

Use the existing setup in `tests/service-layer.test.ts`: import `readDatabase`, `saveRequest`, `actOnRequest`, and `canTakeWorkflowAction`; obtain `user-alice`, `user-marcus`, and `user-fiona`; submit `req-purchase-1` with a complete purchase form; then serialize the database. Fiona is the future finance actor, and her approval attempt must reject while the serialized database remains equal. The current actor may approve, after which Fiona may approve. A second Fiona attempt rejects after the terminal state and also leaves the file equal.

## Red-first: watch it fail before you trust it

Do this once, now, rather than reading the diff again:

1. Copy `astraupskill/snapshots/src__lib__auth__policy.ts.before` over `src/lib/auth/policy.ts` (keep a copy of the current file first, or rely on `git checkout`).
2. Run `npm test`. Write down which test names fail and what the assertion messages say.
3. Restore `src/lib/auth/policy.ts`.
4. Run `npm test` again and confirm 16 passes.

Then repeat the exercise with `snapshots/src__lib__services__request-service.ts.before` and note that a completely different set of assertions fails — the internal-comment ones. Being able to say "this line makes that assertion pass" is the difference between having read a change and having understood it.

## The companion read repair

The read repair follows the same principle. `getRequestDetail` computes:

```ts
const canReadInternal = user.id !== request.requesterId && canReadInternalComment(user);
```

and then applies that predicate to both the comments and the timeline mapping. The write side still permits an authorized manager to add an internal note; the read side decides whether that requester receives it. This separation keeps audit storage intact while protecting the response contract — and it is why the filter must be contextual rather than role-based, since the same person can be a privileged reader on one request and the requester on another.
