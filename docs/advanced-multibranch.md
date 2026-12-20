# Advanced Multi-branch / scoped scheduling

## Installation and limits

Apply the shared add-on entitlement migration (20261220060000) before
`20261220060200_advanced_multibranch.sql`. The latter calls the private
`company_addon_quantity_unchecked(uuid,text)` for `advanced_multibranch`.
Do not run against production until staging signs off both migrations together.
One unit permits one branch in addition to the existing company workspace;
when quantity decreases, only the oldest purchased slots stay usable. Jobs are
not deleted by a downgrade or access revocation.

## Owner
Open **Branches & Teams**, create a branch and its teams, assign the existing
customers and staff, and grant a separate verified branch-manager account ID.
Each customer belongs to at most one branch. Owners see all of the company's
branches and projected counts and can use the same scheduling UI. Newly scheduled
visits are real Jobs and appear in the existing Owner and assigned Cleaner flows;
existing jobs are not automatically moved into a branch.

## Manager
Go to `/admin/branch-manager`, create a separate account and verify its email.
Copy the ID shown after signing in and give that ID (not the password) to the
company owner. The confirmation redirect must be allowed for the intended host in
the Auth redirect settings. No invitation email is sent by the add-on itself.
The dashboard has no access to subscriptions, payroll, raw customer records or
another branch without a separate explicit grant.

## Verification before launch
The disposable test uses PostgreSQL PGlite and fixture roles, not a production
connection. See the invocation comment in `tests/multibranch-db.mjs`. Stage
tests for an actual owner, manager and cleaner against a disposable Supabase
project with both migrations and application settings. Do not use an ordinary
Vercel preview for auth smoke testing unless it has been configured against an
isolated database; the existing application client defaults to production.
Validate the manager confirmation callback and test both direct and proxied
paths. The foundation is not a migration tool for existing jobs, an automated
manager invitation service, or a branch-specific payroll/invoicing feature.
