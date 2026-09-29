# 02 Concepts: State, Policy, and DTO Boundaries

*Time: about 40 minutes.*

An approval list can contain several pending records while only one is actionable. The invariant is represented twice: the request has `currentStepIndex`, and each assignment has a `sequence`. `getCurrentAssignment` joins those values. Authorization must ask about that joined result, not about any pending row. The policy keeps the intended delegation behavior by accepting the current assignment's `assignedToUserId` or its `originalAssigneeId`. An actor on sequence two cannot skip sequence one, even when their row is pending.

Delegation is identity substitution, not ownership erasure. `buildAssignmentsForSubmission` records the original manager and resolves the active delegate into `assignedToUserId`. Keeping both values makes the audit trail understandable and lets the original assignee recover a current step. The policy does not scan all approvals, so an original assignee from a future step receives no permission early.

A DTO boundary is a security boundary. `getRequestDetail` derives `canReadInternal` from both role and request context. A manager who submitted the request is still the requester for this purpose, so the internal marker is omitted from `comments` and `timeline`. An operational reader can receive both collections. This is server-side filtering; CSS or a hidden React element would be too late because the secret would already be in the response.

Clone-before-write gives callback rejection semantics. It does not promise crash-safe filesystem transactions or multi-process locking. Tests therefore claim exactly what they prove: a service error produces no persisted change in one process and a disposable fixture. `updateDatabase` is the right seam for validations because candidate checks run before mutation. For resubmission, `validateRequestFields` runs against the normalized existing request before approvals are rebuilt. For admin rules, strict runtime checks reject `NaN`, numeric strings, duplicate step IDs, bad roles, and dates whose computed SLA due time cannot be represented.


## Work through the boundaries

Consider three records for one request. The request is IN_REVIEW with currentStepIndex 0. Approval A has sequence 0, originalAssigneeId Marcus and assignedToUserId Sam. Approval B has sequence 1 and assignee Fiona. Marcus and Sam may act on A; Fiona may view the request because she participates in it, but she cannot approve until the index advances. Visibility and mutation permission answer different questions. Admin/support override remains a separate early branch after the IN_REVIEW status guard.

If the index is absent or null, the helper falls back to the lowest pending sequence. If an explicit index has no pending assignment, it returns undefined instead of skipping forward. This preserves legacy records without allowing an inconsistent explicit index to authorize a later step. The test sequence covers ordinary advancement and retries, not every possible corrupt historical record.

For input presence, omitted requestId means create. Empty string, whitespace, null or a non-string provided value fails the runtime check. A syntactically nonblank unknown ID is a not-found service error. The service throws plain Error objects here; these tests do not establish an HTTP 404 mapping. For SLA, 24 is accepted as a number, while the string 24 is rejected. Positive finite values that overflow the JavaScript Date range are also rejected before a rule is persisted. A future database migration must preserve these business rules as well as its table types.
