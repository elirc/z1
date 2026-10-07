# How To Study This Codebase

## Recommended method

1. Start with the architecture docs before reading implementation files.
2. Understand the domain language before focusing on frameworks.
3. Trace one user action end to end, such as "submit purchase request".
4. Notice where validation, permissions, workflow transitions, persistence and UI responsibilities
   are separated.
5. Compare what was built with the rejected options in the architecture notes.

## Step 3, worked: submitting a purchase request

| Step | File:line | What happens |
| --- | --- | --- |
| Route | `src/app/api/requests/route.ts:6-18` | resolves the user (throws "Unauthorized" if no cookie), passes the JSON body to `saveRequest`; any error becomes a 400 with the message |
| Whitelists | `src/lib/services/request-service.ts:277-280` | request type and intent must be known values |
| Field validation | `request-service.ts:283-285` -> `:105-129` | title and required fields present; purchase amount a positive number |
| Write section | `request-service.ts:287` -> `src/lib/data/store.ts:38-55` | queued behind earlier writes; works on a deep clone |
| Edit or create | `request-service.ts:289-337` | an existing id must be editable by its requester in DRAFT or CHANGES_REQUESTED (`src/lib/auth/policy.ts:28-30`) |
| Routing | `request-service.ts:353-366` | active rule for the type, status IN_REVIEW, step index 0, SLA due date, old PENDING approvals removed, new ones built |
| Assignees | `src/lib/services/workflow-service.ts:68-93` | manager step uses `requester.managerId`; role step uses the first user with that role; missing -> first SUPPORT or ADMIN; then delegation |
| Side effects | `request-service.ts:368-382` | `REQUEST_SUBMITTED` audit, notification to the requester, notification to the first assignee |

Then trace what the first approver can do: `actOnRequest` (`request-service.ts:388-513`) checks
`canTakeWorkflowAction` (`policy.ts:44-56`), takes the current pending assignment, and either moves
to the next step, finishes as APPROVED, REJECTED, or CHANGES_REQUESTED.

## Questions to ask while studying — and where the answers are

- **Where does a request change state?** Only in `saveRequest`, `actOnRequest` and
  `applyTerminalStatus` (`workflow-service.ts:152-163`).
- **Where does the system decide who can act?** `src/lib/auth/policy.ts`; every service calls it.
- **Where are audit events created?** `appendAuditEvent` (`src/lib/services/activity-service.ts:4-13`),
  called from the services inside the same `updateDatabase` callback as the change.
- **Which files are orchestration versus domain logic?** Routes orchestrate HTTP; services
  orchestrate state; `workflow-service.ts` and `policy.ts` hold reusable rules.
- **What would I have done differently?** One candidate: identity is a cookie holding a raw user id
  (`src/lib/auth/session.ts:12`, `:43`), so any client can claim any user — acceptable for a demo,
  not for real use.

## Exercise

**Goal:** trace a rejection without reading the UI.
**Check:** write the sequence for a finance approver rejecting at step 2 of a purchase, ending
with the request status, `currentStepIndex`, the audit action and who is notified
(`REJECTED`, `null`, `REQUEST_REJECTED`, the requester — `request-service.ts:478-495`).
