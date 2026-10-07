# File Reading Order

The implementation exists; read it in this order. Paths are relative to the repository root.

| # | File | What to look for |
| --- | --- | --- |
| 1 | [`docs/architecture/00-project-goals.md`](../architecture/00-project-goals.md) | the scope the code was built against |
| 2 | [`docs/architecture/01-major-decisions-log.md`](../architecture/01-major-decisions-log.md) | why a modular monolith and a JSON store |
| 3 | [`docs/architecture/03-domain-model-notes.md`](../architecture/03-domain-model-notes.md) | the vocabulary: request, workflow rule, approval assignment, delegation |
| 4 | [`src/lib/domain/types.ts`](../../src/lib/domain/types.ts) | the real shapes: five request statuses (lines 16-21), six approval statuses (23-29), `MockDatabase` (152-166) |
| 5 | [`src/lib/config/request-types.ts`](../../src/lib/config/request-types.ts) | per-type form fields (38-138) and default two-step workflows with SLA hours (170-229) |
| 6 | [`src/lib/services/request-service.ts`](../../src/lib/services/request-service.ts) | `saveRequest` (273-386), `actOnRequest` (388-513), `addComment` (515-552), `reassignCurrentApproval` (593-658) |
| 7 | [`src/lib/services/workflow-service.ts`](../../src/lib/services/workflow-service.ts) | `getCurrentAssignment` (34-46), assignee and delegation resolution (52-93), assignment building (95-119) |
| 8 | [`src/lib/auth/policy.ts`](../../src/lib/auth/policy.ts) | every permission rule in one file; note `canTakeWorkflowAction` (44-56) |
| 9 | [`src/lib/data/store.ts`](../../src/lib/data/store.ts) | `updateDatabase` (38-55): read, deep-clone, mutate, write, serialized by `writeQueue` |
| 10 | [`src/lib/auth/session.ts`](../../src/lib/auth/session.ts) | identity: the cookie holds a user id (10-20, 42-52) |
| 11 | [`src/app/api/requests/[id]/status/route.ts`](../../src/app/api/requests/[id]/status/route.ts) | how thin a route is: parse, call the service, map any error to 400 |
| 12 | [`src/components/request-form.tsx`](../../src/components/request-form.tsx) | how the type definitions drive the form |
| 13 | [`src/app/(app)/requests/[id]/page.tsx`](../../src/app/(app)/requests/[id]/page.tsx) | the detail page consuming `getRequestDetail` |
| 14 | [`src/components/workflow-rule-editor.tsx`](../../src/components/workflow-rule-editor.tsx) | the admin editor that posts to `/api/admin/workflow-rules/[id]` |
| 15 | [`tests/service-layer.test.ts`](../../tests/service-layer.test.ts) | 16 serial tests on a fresh store each |
| 16 | [`src/app/(app)/reports/page.tsx`](../../src/app/(app)/reports/page.tsx) | read-side aggregation, scoped by `canViewRequest` |

## Why this order

- Starting with pages or components first often hides the real architecture.
- In enterprise apps the durable value sits in the business rules, not the view layer.
- Types (4) and configuration (5) before services (6-7) means every service line reads as a
  transformation of shapes you already know.
- Policy (8) after the services, because you will have seen every call site that uses it.

## Exercise

**Goal:** confirm the reading order matches the call graph.
**Check:** starting from `src/app/api/requests/route.ts:10`, list the files a submit touches in
order (route -> `saveRequest` -> `assertRequestTypeKey`/`validateRequestFields` -> `updateDatabase`
-> `getWorkflowRuleForRequestType` -> `buildAssignmentsForSubmission` -> `appendAuditEvent` /
`createNotification` -> `notifyCurrentAssignee`) and confirm each appears above.
