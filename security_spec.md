# Security Specification - Vitalis AI

## Data Invariants
- An appointment cannot exist without a valid patient ID (matching the auth user) and a valid doctor ID.
- Patients can only read their own user profile, appointments, and chat history.
- Doctors data is public (read-only for patients).
- Appointments status can only be 'pending' upon creation.
- immutable fields: `uid` on users, `patientId` on appointments.

## The Dirty Dozen Payloads (Rejection Tests)
1. **Identity Spoofing**: Attempt to create a user with a different UID than `request.auth.uid`.
2. **Privilege Escalation**: Attempt to set `role: 'admin'` on self-signup.
3. **Orphaned Write**: Create appointment with non-existent doctor ID (checked via `exists`).
4. **Identity Poisoning**: Use a 2KB string as `patientId`.
5. **State Shortcut**: Create appointment with `status: 'confirmed'`.
6. **Immutable Violation**: Update `patientId` in an existing appointment.
7. **Cross-User Leak**: Read another user's chat history.
8. **Shadow Field**: Add `verified: true` to a doctor record.
9. **Timestamp Spoofing**: Provide a client-side `createdAt` that doesn't match `request.time`.
10. **Query Scraping**: Attempt to list all users without a `where` clause on `uid`.
11. **PII Leak**: Read `users/{otherUserId}` directly.
12. **Status Lock Bypass**: Change appointment status from 'completed' to 'pending'.

## The Test Runner
(A separate test file `firestore.rules.test.ts` will be created to verify these).
