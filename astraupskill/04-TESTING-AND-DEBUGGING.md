# 04 Testing and Debugging

*Time: about 45 minutes.*

## The harness

The real harness is Node's test runner, not a toy in-memory fake. Each test calls `withIsolatedStore`, which creates a unique temp directory, sets `process.env.RAP_DATA_DIRECTORY`, awaits the callback, and removes the directory in `finally`. This isolates the JSON file while exercising the same `readDatabase` and `updateDatabase` modules consumed by the app. If a test only asserts that `every` returned true on an empty list, it could pass without checking behavior; these tests locate concrete seed users, requests, approvals, comments, and audit events with `assert.ok` before acting.

## Asserting a rejection properly

For a rejection, take an independent serialized snapshot after the fixture is prepared and before the call:

```ts
const beforeResubmit = JSON.stringify(await readDatabase());
await assert.rejects(
  actOnRequest(marcus, { requestId: "req-policy-1", action: "resubmit" }),
  /risk mitigation|required/i,
);
assert.equal(JSON.stringify(await readDatabase()), beforeResubmit);
```

This catches persisted changes after a rejected operation. The store clones state first, so a callback could mutate that private clone before throwing and still leave the persisted file unchanged; snapshot equality does not prove that every check preceded in-memory mutation. The runtime-contract test similarly checks an unknown action, an unsupported request type, an unsupported intent, a blank ID, and a missing nonblank ID. The admin test checks strict SLA types, an unrepresentable due date, duplicate step IDs, missing users, and reversed dates.

## Running the checks

Run from the project root:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

The test command executes the existing service fixture through the installed TypeScript runner (`tsx --test tests/*.test.ts`). No parent audit workspace or Python script is required. A successful exit alone is insufficient: confirm the Node summary reports the expected **sixteen tests, sixteen passes and zero failures**. Do not add the number of typechecks or builds to the test count. The logs from the delivered run are in `evidence/` beside `evidence/results.json`, and you can regenerate every one of them yourself with the four commands above.

Note for Windows `cmd.exe` users: the `tests/*.test.ts` glob in the `test` script is expanded by `tsx`, not by the shell, so `npm test` works the same on Windows, macOS and Linux. If you invoke `tsx --test` yourself with a glob, quote it.

## Debugging what a test is really telling you

When something fails, classify it before you edit anything:

- **Wrong actor** — check `currentStepIndex` on the request, then the `sequence` on each approval, then `assignedToUserId` and `originalAssigneeId`. Most authorization surprises are one of those four values, not a bug in the policy.
- **Wrong fixture** — an `assert.ok(...)` on a seed lookup failing means a seed id changed, not that the service broke.
- **A rejection that persisted something** — the snapshot comparison failed: find the first mutation in the callback and move the validation above it.
- **A test that passes for no reason** — an assertion over an empty collection (`.every(...)` on `[]` is `true`). Add a length assertion first.

## Exercise: the status mapping the tests do not cover

Open `src/app/api/requests/[id]/status/route.ts`. Its entire error handling is:

```ts
} catch (error) {
  return NextResponse.json(
    { error: error instanceof Error ? error.message : "Unable to update request." },
    { status: 400 },
  );
}
```

Four very different failures land in that one branch: the caller is not signed in (`requireAuthenticatedApiUser` throws), the caller is signed in but not the current approver, the request id does not exist, and the payload fails validation. All four answer **400**, and the client is left to parse an English error message to tell them apart.

This is why `VERIFICATION.md` says the suite "does not establish an HTTP status mapping" — the service layer is well tested, and the layer above it throws that guarantee away. A junior-appropriate fix is a small hierarchy of error classes in the services (`AuthorizationError`, `NotFoundError`, `ValidationError`, each extending `Error`), and a single `mapError` helper in the route:

```ts
if (error instanceof AuthorizationError) return NextResponse.json({ error: error.message }, { status: 403 });
if (error instanceof NotFoundError)      return NextResponse.json({ error: error.message }, { status: 404 });
if (error instanceof ValidationError)    return NextResponse.json({ error: error.message }, { status: 422 });
return NextResponse.json({ error: "Unable to update request." }, { status: 500 });
```

Two rules worth internalizing from this. Never string-match on error messages to decide a status code — messages are for humans and change without warning. And never return the raw `error.message` for an unexpected error, because that is how internal details leak to clients; the last line above deliberately does not.

Exercise 5 in `05-PRACTICE.md` asks you to do this, and the natural test is a route-level one: call the route handler with an unauthenticated session and assert `401`, then with a wrong-actor session and assert `403`, then with a bogus id and assert `404`. That test does not exist today.
