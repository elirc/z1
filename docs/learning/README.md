# Learning Documentation

This folder exists so the request-approval platform (`package.json:2`, `request-approval-platform`)
can be studied, reviewed, and revisited later.

Use these docs to answer questions like:

- How should I read this codebase without getting lost?
- Which files matter most?
- Where does business logic belong?
- How do I review a change in a workflow-heavy application?
- What should I pay attention to as a junior engineer?

## What the app is, in one paragraph

Employees create requests of four types (software access, purchase, onboarding, policy exception;
`src/lib/config/request-types.ts:38-138`), save them as drafts, and submit them. Submission looks up
the active workflow rule for the type, creates one approval assignment per step — usually the
requester's manager, then a role pool such as Finance or IT — applies any active delegation, and
sets an SLA due date (`src/lib/services/request-service.ts:353-385`,
`src/lib/services/workflow-service.ts:68-124`). Approvers approve, reject or request changes;
requesters resubmit. Every change writes an audit event and usually a notification. All data lives
in one JSON file rewritten under a per-process write queue (`src/lib/data/store.ts:38-55`).

## Recommended starting points

- [how-to-study-this-codebase.md](how-to-study-this-codebase.md) — a method, with one trace worked through.
- [file-reading-order.md](file-reading-order.md) — the files in a useful order, with what to look for in each.
- [build-journal.md](build-journal.md) — how the build progressed.
- [pr-slices.md](pr-slices.md) — the work broken into reviewable slices.
- [feature-slices.md](feature-slices.md) — each feature mapped to the files that implement it.
- [how-a-junior-should-review-this-project.md](how-a-junior-should-review-this-project.md) — review questions with concrete examples from this code.

The deeper, exercise-driven course is in `astraupskill/` at the repository root.

## Running the checks

```
npm test        # tsx --test tests/*.test.ts  (package.json:11)
npm run typecheck
npm run lint
```

The test file runs every case against a fresh JSON store in a temporary directory
(`withIsolatedStore`, `tests/service-layer.test.ts:39-56`), so it never touches `data/mock-db.json`.
