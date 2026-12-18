# Security Specification — MOVE SMKN 1 Geger

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied read and write access.
2. **PII Isolation**: User email, phone, and address are isolated in `/users/{userId}/private/{docId}` and readable/writable only by `userId == request.auth.uid` or verified Admins.
3. **No Self-Assigned Escalation**: Self-registering users on `/users/{userId}` can ONLY create a profile with `role == 'siswa'` and `uid == request.auth.uid`. Elevated roles (`guru_pembimbing`, `waka_kurikulum`, `kepala_sekolah`, `admin_sekolah`, `super_admin`) can ONLY be granted by verified Admins.
4. **Master Gate on Subcollections**: `/projects/{projectId}/members`, `/phase_records`, `/journals`, and `/assessments` fetch parent `/projects/{projectId}` via `get()` to verify active project membership, supervising teacher status, or admin authority.
5. **Terminal State Locking**: Projects with `status == 'published'` and Community Requests with `status == 'completed'` cannot be modified by non-admins.
6. **Immutable Audit Logs**: `/audit_logs/{logId}` is append-only (`allow update, delete: if false;`) and strictly enforces `actorUid == request.auth.uid` and `createdAt == request.time`.
7. **Individual Rubric Integrity**: Only verified Admins or the assigned project `supervisorUid` can create or update `/projects/{projectId}/assessments/{assessmentId}`; students can only read their own individual assessment (`resource.data.studentUid == request.auth.uid`).
8. **Strict Timestamp & Key Hygiene**: Every create enforces `createdAt == request.time`, `hasAll`, and `hasOnly`. Every update enforces `isValid[Entity](incoming())`, immutable `createdAt`, `updatedAt == request.time`, and action-scoped `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Role Self-Escalation**: Non-admin creates `/users/{uid}` with `{"role": "super_admin"}`.
2. **Ghost Field Shadow Update**: Project leader updates `/projects/{id}` with extra field `{"isVerifiedOverride": true}`.
3. **Spoofed Unverified Email**: Request with `email == 'ihsan.nurkhakim@gmail.com'` and `email_verified == false`.
4. **Cross-User PII Read**: Authenticated student reads `/users/{otherUid}/private/info`.
5. **Blanket Unscoped List Scrape**: Non-staff user runs `list` on `/users` or `/audit_logs`.
6. **Student Self-Grading**: Student writes to `/projects/{id}/assessments/{assessmentId}` attempting to set `finalScore: 4.0`.
7. **Path ID Poisoning**: Attacker writes document with 200-char ID or invalid characters `../../admins/me`.
8. **Backdated Timestamp Forgery**: Client sends `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`.
9. **Terminal Project Tampering**: Student edits a project whose `status == 'published'`.
10. **Audit Log Deletion / Alteration**: Authenticated user attempts `update` or `delete` on `/audit_logs/{logId}`.
11. **Orphaned Journal Creation**: Attacker creates `/projects/nonexistent_id/journals/j1` without an existing parent project.
12. **Unbounded Array / Payload Bloat**: Attacker submits `memberUids` with 50 entries or `title` exceeding 180 characters.
