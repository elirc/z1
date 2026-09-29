# 01 Codebase Map

*Time: about 25 minutes.*

## How a request moves

The request approval flow is intentionally service-first. A route parses a request and calls the service; the service owns the business decision and writes through the JSON store. [src/lib/data/store.ts](../src/lib/data/store.ts) chooses `RAP_DATA_DIRECTORY` when present, reads the seed-shaped database, deep-clones it before invoking an update callback, and writes the clone only after the callback succeeds. This is why a rejected callback leaves the file unchanged in the test harness.

Read it as one line: **HTTP route → session → service → `updateDatabase(callback)` → clone mutated → written only on success.**

## The domain vocabulary

The domain vocabulary lives in [src/lib/domain/types.ts](../src/lib/domain/types.ts): `RequestRecord` carries status and `currentStepIndex`, while `ApprovalAssignment` carries both `originalAssigneeId` and `assignedToUserId`. [src/lib/services/workflow-service.ts](../src/lib/services/workflow-service.ts) turns a `WorkflowRule` into ordered pending assignments. `getCurrentAssignment` now looks up the request step index and selects a pending assignment at that sequence. That function is a key seam: [src/lib/auth/policy.ts](../src/lib/auth/policy.ts) uses it to answer whether an actor may act, and `request-service.ts` uses it again before mutating the approval.

## Reads and writes

For reads, `getRequestDetail` in `request-service.ts` first applies `canViewRequest`, then creates public DTO collections. The `canReadInternal` flag is deliberately contextual: the requester is excluded even if their role normally permits operational notes. The same flag filters `comments` and `timeline`, preventing a UI omission from becoming a data disclosure. For writes, `saveRequest` validates the request type and intent before choosing create or update semantics. An omitted ID means create; a supplied blank ID is malformed; a supplied unknown ID fails.

## Where the tests live

The test entry point is [tests/service-layer.test.ts](../tests/service-layer.test.ts). `withIsolatedStore` sets a unique `RAP_DATA_DIRECTORY`, runs one serial test, and removes it in `finally`. Read the tests beside each service because the assertions show actors, fixture IDs, request payloads, and serialized before/after evidence. The admin service validates workflow steps and delegations before entering `updateDatabase`, preserving the clone-before-write boundary.

## There is no database — don't go looking for one

`package.json` lists `@prisma/client` and `prisma` as dependencies, but **this project has no Prisma schema and no Prisma code**: there is no `prisma/` directory, no `schema.prisma`, and nothing under `src/` imports either package. You can check both claims in a few seconds:

```bash
ls prisma                  # no such file or directory
grep -rn "@prisma/client" src   # no matches
```

The only persistence layer is [src/lib/data/store.ts](../src/lib/data/store.ts) reading and writing a JSON file. The Prisma entries are leftovers from a planned migration, and `02-CONCEPTS.md` refers to that migration as a future possibility, not a present fact. When 02 says "a future database migration must preserve these business rules", the point is that none of the rules you are about to study live in a database constraint today — every one of them is a line of TypeScript that runs before a write.
