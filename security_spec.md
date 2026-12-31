# Taz Furniture Firestore Security Spec

## 1. Data Invariants
1. **PII Isolation**: User profiles (`/users/{userId}`) contain email addresses and may only be read or modified by the matching authenticated user (`request.auth.uid == userId`) or the bootstrapped admin.
2. **Master Gate**: Every subcollection under `/workspaces/{workspaceId}` (`members`, `inventory`, `orders`, `costLogs`, `expenses`) requires verified authentication AND membership/ownership on the parent workspace (or bootstrapped admin with `email_verified == true`).
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Strict Keys & Types**: Every create enforces `keys().hasAll(...)` and `keys().hasOnly(...)`; every update enforces `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`.
5. **Orphan Prevention**: Every `costLog` must reference an existing `orders/{orderId}` document via `exists(...)`.
6. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, only a workspace admin can modify it.
7. **Self-Role Escalation Ban**: Non-admin members cannot modify `/members/{memberUid}` or grant themselves `admin` role.
8. **Path ID Hardening**: All document ID path variables on single-document operations satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. Dirty Dozen Malicious Payloads
1. **Unverified Admin Email Spoof**: Token email `kelvinkumbumsofi@gmail.com` with `email_verified: false` reading `/workspaces/taz-main`. -> MUST DENY.
2. **Shadow Field Injection (Order Create)**: Valid order plus `{ "isApproved": true }`. -> MUST DENY.
3. **Owner Spoofing (Inventory Create)**: Authenticated user sets `ownerId: "victimUid"`. -> MUST DENY.
4. **Client Timestamp Forgery**: Order create with `createdAt: Timestamp(2020-01-01)`. -> MUST DENY.
5. **ID Poisoning**: Creating `/workspaces/taz-main/orders/<2000 char string>`. -> MUST DENY.
6. **Self-Role Escalation**: `workshop` member updating their own `/members/{uid}` to `role: "admin"`. -> MUST DENY.
7. **Orphaned Cost Log**: Creating a `costLog` pointing to non-existent `orderId: "fake-order"`. -> MUST DENY.
8. **Terminal State Tampering**: Non-admin updating a `delivered` order's `salePrice`. -> MUST DENY.
9. **Value Poisoning (Order Update)**: Updating `stage` to `"hacked_stage"` or `materialCost` to `-500`. -> MUST DENY.
10. **PII Cross-User Read**: User B issuing `get` on `/users/userA`. -> MUST DENY.
11. **Blanket Workspace List**: Unauthenticated or non-owner listing all `/workspaces`. -> MUST DENY.
12. **Negative Inventory / Expense Injection**: Creating an expense with `amount: -1000`. -> MUST DENY.
