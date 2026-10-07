# How A Junior Should Review This Project

When reviewing this codebase, do not only ask "does it work?" Also ask the questions below. Each
one has a real example in this code to practise on.

| Question | Where to practise it |
| --- | --- |
| Is business logic hidden in the wrong place? | Routes should only parse and delegate. `src/app/api/requests/[id]/status/route.ts` does; compare `src/app/api/requests/[id]/attachments/route.ts:26-34`, which writes the file to disk before the service checks the caller may view the request (`src/lib/services/request-service.ts:568-570`). |
| Is permission logic duplicated? | `src/app/api/attachments/[id]/route.ts:28-36` re-implements `canViewRequest` (`src/lib/auth/policy.ts:32-42`) inline instead of calling it. |
| Does this change make future request types harder to add? | A new type needs an entry in `src/lib/config/request-types.ts`, a default rule there, and the `RequestTypeKey` union (`src/lib/domain/types.ts:10-14`) — plus the hard-coded lists in `request-service.ts:57-62`, `admin-service.ts:11-13` and `reporting-service.ts:28`. |
| Are statuses and transitions explicit? | `actOnRequest` (`request-service.ts:388-513`) encodes transitions as branches; there is no single transition table. |
| Are side effects handled consistently? | Submit removes only PENDING approvals (`request-service.ts:363-365`); resubmit removes **all** approvals for the request (`:413`), erasing earlier decisions from the approvals list. |
| Can I trace this feature without reading the whole app? | Try reassignment: route -> `reassignCurrentApproval` -> policy -> audit and notification. |

## Common junior review mistakes

- Focusing on component styling and too little on business rules.
- Approving complex status logic without asking for transition tests.
- Missing duplicated permission checks because they "look small".
- Not asking how a feature behaves when requirements change.
- Not reading the error path. Example: `src/app/api/requests/[id]/reassign/route.ts:16-20` returns
  a redirect from `finally`, which swallows every error — a SUPPORT user and an EMPLOYEE get the
  same response whether the reassignment happened or not.

## What stronger reviewers notice

- Whether the change preserves architectural boundaries.
- Whether naming communicates intent.
- Whether domain concepts leak into generic utilities.
- Whether future maintenance cost is quietly increasing.
- Whether trust boundaries hold: the session cookie stores a raw user id
  (`src/lib/auth/session.ts:12`, `:43`) and the demo login accepts any existing id
  (`src/app/api/auth/login/route.ts:9-15`), so identity is only as strong as "the client says so".
- Whether privileged roles can approve their own work: `canTakeWorkflowAction` lets any ADMIN or
  SUPPORT user act on any IN_REVIEW request (`policy.ts:49-51`), including one they submitted.

## Exercise

**Goal:** turn one observation into a review comment.
**Check:** write a comment on the reassign route that names the line, the consequence (errors are
invisible to the caller and the UI) and a fix (catch, then redirect with an error parameter or
return a 4xx).
