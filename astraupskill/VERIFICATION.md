# Verification and repeatable setup

*Time: about 15 minutes.*

Run from the z1 project root with Node22.16 or a compatible Node22 environment. The existing package scripts resolve the installed TypeScript test runner, compiler, ESLint and Next builder. No parent audit folder or Python runner is needed to reproduce the project checks.

```powershell
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

The [final service test log](evidence/z1-tests-final-03.log) reports sixteen tests, sixteen passes and zero failures. It exercises the production request/workflow/admin services and file-backed JSON store. Each case chooses a unique directory under the OS temporary folder through RAP_DATA_DIRECTORY and removes that owned directory in finally. No canonical request database is reset. The fixture activates delegation dates relative to today where necessary so an expired static seed interval does not invalidate the intended actor scenario.

Tests cover positive submission, delegation, sequential approvals, resubmission, reassignment, comments, admin rules and reporting. New rejection assertions cover future approvers, terminal retries, malformed or missing update IDs, invalid type/intent/action, incomplete resubmissions, unsafe reassignment targets, invalid rule candidates and overlapping delegations. Internal-note markers are checked in both comments and timeline DTOs, including a manager who is also the requester. Serialized before/after values demonstrate unchanged persisted state following these rejected operations.

The [typecheck](evidence/root-typecheck-final-02.log), [full lint](evidence/root-lint-final-02.log) and [production build](evidence/z1-build-final-01.log) passed. The build preceded the final test-only assertion additions; production source did not change afterward. Typecheck and lint were repeated against the final test source. [results.json](evidence/results.json) lists the exact labels; metadata and logs are copied locally beside it. The original changed files have exact byte snapshots, and generated tsbuildinfo content is restored before delivery. Dependencies and build output are excluded.

The JSON store clones before invoking a queued callback and persists only after success. That protects these single-process rejection scenarios; it is not a crash-safe filesystem transaction or a lock across server processes. A clone may have been modified and discarded, so value equality is not proof that no in-memory mutation occurred. Service errors here are plain Error objects: the suite does not establish an HTTP status mapping, cookie authentication, browser behavior or external identity integration. Requester exclusion also applies to admin/support requesters, while internal-note creation retains its existing role permission. The full regression suite lives at [tests/service-layer.test.ts](../tests/service-layer.test.ts); [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md) walks through its three key patterns and every exercise answer. Read the suite there rather than from a copy, so what you study is what actually runs.
