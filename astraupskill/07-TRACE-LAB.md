# 07 Trace Lab: One Purchase Request

*Time: about 40 minutes.*

## Step 1: submission

Trace `req-purchase-1` through the actual services. Begin in `tests/service-layer.test.ts` and identify `user-alice` as requester, `user-marcus` as manager, and `user-fiona` as the finance actor. The test submits a complete purchase payload with item name, vendor, amount, needed-by date, and business justification. `saveRequest` validates the request type and intent, normalizes form data, finds the active PURCHASE rule, creates approvals, sets `currentStepIndex` to zero, and notifies the current assignee.

## Step 2: assignment generation

Open `src/lib/services/workflow-service.ts`. `buildAssignmentsForSubmission` maps each workflow step to a sequence. For a delegated manager step, `originalAssigneeId` is Marcus and `assignedToUserId` is Sam when the fixture delegation is active. Fiona's role-pool assignment remains sequence one. Open `src/lib/services/request-service.ts` and follow `actOnRequest`: it first validates the action, reads the request, checks policy, obtains the current assignment, and updates only that assignment. When one step completes, current step state advances; when the last step completes, terminal status is applied.

## Step 3: the authorization decision

Now open `src/lib/auth/policy.ts`. `canTakeWorkflowAction` rejects non-review requests, preserves admin/support override, and otherwise calls `getCurrentAssignment`. This means Marcus remains eligible as original assignee for the delegated current step, Sam is eligible as current delegate, and Fiona is denied before her sequence becomes current. Once the manager step is approved, Fiona becomes eligible. A repeated approval has no current pending assignment and is rejected.

## Step 4: the read path and the admin path

For a read trace, inspect `getRequestDetail`. It checks `canViewRequest`, then applies the requester-aware `canReadInternal` predicate to comments and timeline. Add a secret internal marker as Ian, read as Alice, and verify it is absent in both collections; read as Ian and verify it is present. Finally trace admin input through `src/lib/services/admin-service.ts`: candidate validation happens before the database callback, so malformed rules and delegations do not partially alter the JSON file.

## Write the trace down

Keep a five-column table as you go: **step / owner / input / output / persisted effect**. For the purchase request the first four rows are:

| Step | Owner | Input | Output | Persisted effect |
|---|---|---|---|---|
| submit | `saveRequest` | alice + purchase form | request IN_REVIEW, `currentStepIndex: 0` | request + two approvals + audit event |
| authorize | `canTakeWorkflowAction` | marcus / sam / fiona | true / true / false | none (a pure read) |
| approve step 0 | `actOnRequest` | current actor | approval 0 APPROVED, index -> 1 | one approval row + audit event |
| approve step 1 | `actOnRequest` | fiona | request terminal | one approval row + status change |

The one line worth memorizing is the join that makes row two answer `false` for Fiona:

```ts
// src/lib/services/workflow-service.ts
const currentStepIndex = request?.currentStepIndex;
return sortApprovals(db.approvals.filter((a) => a.requestId === requestId)).find(
  (approval) => approval.status === "PENDING" &&
    (currentStepIndex === null || currentStepIndex === undefined || approval.sequence === currentStepIndex),
);
```

Every authorization question in this project resolves to that `find`. If you can say, for any user and any request, what it returns and why, you have the model.

