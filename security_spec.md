# MediAdmin AI Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity**: Every authenticated read or write requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Role Integrity**:
   - Users creating `/staffProfiles/{userId}` can ONLY assign `role: 'coordinator'`. Self-promotion to `admin` or `billing` is forbidden.
   - Only `isAdmin()` (verified email `bhavishking2005@gmail.com` or existing `/admins/{uid}` marker) may modify `role` on `/staffProfiles/{userId}` or write `/admins/{uid}`.
3. **Immutable Audit Trail**: `/auditLogs/{logId}` is append-only. `update` and `delete` are denied for all users (including admins).
4. **Immutable Ownership & Timestamps**: `createdByUid` and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Terminal State Locking**: Once an `/approvalTasks/{taskId}` reaches `Approved` or `Rejected`, non-admin staff cannot modify it.
6. **PII Protection**: Patient demographics and insurance IDs (`/patients/{patientId}`) are never readable by unauthenticated or unverified users; list queries enforce `isAdmin() || isStaff()`.
7. **No Unbounded Blobs or Arrays**: `/documents/{documentId}` stores metadata and summaries only (no raw PDF/image bytes), and array fields (`actionItems`, `policyFlags`) are strictly bounded to `<= 10` items.
8. **Strict Key Allowlists**: Every `create` checks `hasAll` and `hasOnly`; every `update` checks `affectedKeys().hasOnly(...)` inside named action branches.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Promotion**: User creates `/staffProfiles/{uid}` with `role: "admin"` -> EXPECTED: `PERMISSION_DENIED`.
2. **Email Spoof Attack**: Token has `email: "bhavishking2005@gmail.com"` with `email_verified: false` reading `/patients` -> EXPECTED: `PERMISSION_DENIED`.
3. **Unauthenticated Patient Scrape**: Anonymous `list` query on `/patients` -> EXPECTED: `PERMISSION_DENIED`.
4. **Owner Spoofing on Create**: User creates `/appointments/{id}` with `createdByUid: "someone-else"` -> EXPECTED: `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User updates `/patients/{id}` adding ghost field `isHipaaBypassed: true` -> EXPECTED: `PERMISSION_DENIED`.
6. **ID Poisoning**: Creating `/patients/` with a 300-character document ID containing special symbols -> EXPECTED: `PERMISSION_DENIED`.
7. **Client Timestamp Forgery**: Creating `/billingInquiries/{id}` with backdated `createdAt` != `request.time` -> EXPECTED: `PERMISSION_DENIED`.
8. **Terminal Approval Tampering**: Non-admin coordinator updates `/approvalTasks/{id}` already in status `Approved` -> EXPECTED: `PERMISSION_DENIED`.
9. **Audit Log Deletion**: Coordinator or Admin calls `delete` on `/auditLogs/{id}` -> EXPECTED: `PERMISSION_DENIED`.
10. **Audit Log Mutation**: Any user calls `update` on `/auditLogs/{id}` to rewrite history -> EXPECTED: `PERMISSION_DENIED`.
11. **Array Exhaustion**: Creating `/documents/{id}` with 25 entries in `actionItems` -> EXPECTED: `PERMISSION_DENIED`.
12. **Type Poisoning**: Updating `/billingInquiries/{id}` `amountCents` with a string `"free"` instead of an integer -> EXPECTED: `PERMISSION_DENIED`.
