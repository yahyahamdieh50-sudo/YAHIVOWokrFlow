# Qantara Commerce OS — Firestore Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every workspace subcollection document (`products`, `campaigns`, `workflows`, `auditLogs`, `members`) belongs to a parent `/workspaces/{workspaceId}` whose `ownerId` or `/members/{uid}` membership must exist and be active.
2. **PII Isolation**: `/users/{userId}` contains private email and profile details; reads and writes are restricted strictly to `request.auth.uid == userId` or verified Super Admin (`yahyahamdieh50@gmail.com`).
3. **Immutable Audit Trail**: `/workspaces/{workspaceId}/auditLogs/{logId}` is append-only (`allow update, delete: if false;`) and enforces `actorUid == request.auth.uid` and `createdAt == request.time`.
4. **Human Approval Integrity**: Advertising campaigns cannot skip directly to `live` or `scheduled` on creation (`status` on create must be `draft` or `ai_generated`) and require explicit `approvedBy == request.auth.uid` before moving to `approved`/`scheduled`.
5. **Privilege Escalation Prevention**: Only Super Admin can write `/platformPlans/{planId}` or `/admins/{uid}`, and workspace members cannot self-promote their own `role`.
6. **Temporal & Structural Integrity**: All creates enforce `createdAt == request.time`, all updates enforce `updatedAt == request.time` with strict `affectedKeys().hasOnly(...)` allowlists, and every string/ID has strict `.size()` and regex bounds.

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get` on `/workspaces/ws-a/products/prod-1` owned by User A.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a workspace.
3. **Spoofed Super Admin**: User with `email: "yahyahamdieh50@gmail.com"` and `email_verified: false` attempts to edit `/platformPlans/starter`.
4. **Shadow Field Injection**: Workspace owner sends `{ ..., isSuperAdmin: true }` when updating `/workspaces/ws-a`.
5. **Identity Spoofing**: User A attempts to create a workspace with `ownerId: "user-b"`.
6. **Direct Live Campaign Bypass**: User creates `/workspaces/ws-a/campaigns/c1` with `status: "live"` bypassing human review.
7. **Audit Log Tampering**: Workspace owner attempts `update` or `delete` on `/workspaces/ws-a/auditLogs/log-1`.
8. **PII Blanket List**: Non-admin user attempts `list` on `/users`.
9. **ID Poisoning**: User attempts to create a product with a 200-char ID containing invalid characters (`../admin`).
10. **Client Timestamp Forgery**: User creates a product with a backdated client timestamp instead of `request.time`.
11. **Member Self-Promotion**: `support_agent` attempts to update `/workspaces/ws-a/members/{ownUid}` to `role: "business_owner"`.
12. **Oversized String DoW Attack**: User attempts to write a 50,000-character `description` on a product document.
