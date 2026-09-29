# z1 Request Approval Training Lab

This course follows the real Next.js and TypeScript code in this project. Start with `src/lib/domain/types.ts`, then read `src/lib/data/store.ts`, `src/lib/services/workflow-service.ts`, `src/lib/auth/policy.ts`, and finally `src/lib/services/request-service.ts`. The admin path is in `src/lib/services/admin-service.ts`; the executable regression harness is `tests/service-layer.test.ts`. The order matters because a request is a typed record, persisted through a cloned JSON database, assigned by a workflow rule, and then authorized against the current approval.

The feature slice fixes four production-facing boundaries. A future approver cannot act on the first pending record merely because their own record is pending. An original assignee remains eligible when a delegation is active, but only for the current step. Request detail output filters internal notes for the requester in both the comments collection and the derived timeline. Runtime input is checked even when TypeScript callers have been bypassed: request IDs, request types, intents, actions, required resubmission fields, workflow candidates, and delegation intervals all receive service-layer validation. The tests compare serialized database snapshots after rejected operations so a failure is demonstrated as a no-write result.

## Prerequisites

You should be comfortable with TypeScript (interfaces, `async`/`await`, type assertions) and able to read a React/Next.js file without fear. No prior knowledge of approval workflows, delegation or DTO design is assumed. If you have never used Node's built-in test runner (`node --test` / `tsx --test`), chapter 04 introduces it.

## Reading order and time

| Chapter | Time |
|---|---|
| [01-CODEBASE-MAP.md](01-CODEBASE-MAP.md) | 25 min |
| [02-CONCEPTS.md](02-CONCEPTS.md) | 40 min |
| [03-WORKED-CHANGE.md](03-WORKED-CHANGE.md) | 45 min |
| [04-TESTING-AND-DEBUGGING.md](04-TESTING-AND-DEBUGGING.md) | 45 min |
| [05-PRACTICE.md](05-PRACTICE.md) | 90 min |
| [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md) | 40 min |
| [07-TRACE-LAB.md](07-TRACE-LAB.md) | 40 min |
| [VERIFICATION.md](VERIFICATION.md) | 15 min |

## Setup and commands

Run these from the **project root — one level above this folder** (`astraupskill/` has no `package.json`). Node 22.16 or another Node 22 build; no database and no environment variables are needed.

```bash
npm ci
npm test          # tsx --test tests/*.test.ts — expect 16 tests, 16 pass, 0 fail
npm run typecheck
npm run lint
npm run build
npm run dev       # optional: the app at http://localhost:3000, log in as a demo user
```

The service tests create a unique directory under the operating system temp folder through `RAP_DATA_DIRECTORY` and remove it in `finally`; no canonical JSON is edited. Read [03-WORKED-CHANGE.md](03-WORKED-CHANGE.md) before attempting [05-PRACTICE.md](05-PRACTICE.md), then use [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md) to compare behavior and [07-TRACE-LAB.md](07-TRACE-LAB.md) to trace one request end to end. [VERIFICATION.md](VERIFICATION.md) records the delivered commands and evidence labels.

The course also calls out a deliberate asymmetry: a manager requester may write an internal note when `canAddInternalComment` permits it, yet that same requester cannot read the note from their own request because request context is applied at the response boundary. An admin or support role keeps the existing operational override for other requesters. This is a concrete policy choice, covered by the service test, and should be revisited only with a changed product requirement.

## Glossary

- **Request** — the thing being approved (`RequestRecord`): a typed record with a `status` and a `currentStepIndex`.
- **Workflow rule** — the per-request-type configuration that says which steps exist, in order, and who staffs each one.
- **Approval / assignment** (`ApprovalAssignment`) — one step's row for one request. It carries a `sequence` (its position in the workflow) and *two* identities: `originalAssigneeId` and `assignedToUserId`.
- **`currentStepIndex`** — the request's pointer at the step that is actionable right now. The invariant "only one step is actionable" is stored twice — here and in each assignment's `sequence` — and `getCurrentAssignment` joins the two.
- **Delegation** — identity substitution: the delegate's id goes into `assignedToUserId` while `originalAssigneeId` keeps the person the work really belongs to. Both may act.
- **Role pool** — a step staffed by "whoever holds role X" rather than a named person.
- **DTO** — the shape returned to a caller, as opposed to what is stored. Filtering happens here, on the server, not in the UI.
- **Internal note vs requester-visible comment** — the two comment visibilities; internal notes must never reach the requester's response.
- **Timeline** — the derived, merged view of comments and audit events. It needs the same filter as `comments`, or the filter is pointless.
- **Clone-before-write** — `updateDatabase` deep-clones the JSON database, hands the clone to your callback, and writes it only if the callback returns. A throw means nothing is persisted.
- **`RAP_DATA_DIRECTORY`** — the environment variable that points the store at a throwaway directory, which is how the tests avoid touching the seeded data.
- **No-write assertion** — comparing `JSON.stringify(await readDatabase())` before and after a rejected call, to show that the rejection persisted nothing.
- **Resubmission** — returning a changes-requested request to the workflow, which rebuilds its approvals.
- **SLA hours** — how long a step has before it is late; validated strictly because the computed due date must be a representable `Date`.

## Course navigation

- [01-CODEBASE-MAP.md](01-CODEBASE-MAP.md)
- [02-CONCEPTS.md](02-CONCEPTS.md)
- [03-WORKED-CHANGE.md](03-WORKED-CHANGE.md)
- [04-TESTING-AND-DEBUGGING.md](04-TESTING-AND-DEBUGGING.md)
- [05-PRACTICE.md](05-PRACTICE.md)
- [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md)
- [07-TRACE-LAB.md](07-TRACE-LAB.md)
- [VERIFICATION.md](VERIFICATION.md)
