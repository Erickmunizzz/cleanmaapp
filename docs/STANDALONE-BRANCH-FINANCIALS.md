# Advanced Multi-branch financials

This is an owner-only branch management view, not accounting, payroll or a Stripe feed. Records and plans are independent of Starter, base subscriptions and day-to-day branch scheduling.

- Choose a month and a branch. Enter **actual received/recognised revenue consistently**, actual labour time and its real hourly cost, and other actual costs in GBP. Record the amounts on a consistent basis for all branches; the system does not infer or import them. Do not count labour twice as another cost. There is no tax treatment or payroll calculation.
- Set the monthly cost budget, revenue target and margin target separately. These figures never increase recorded revenue or costs.
- Net is recorded revenue minus labour and other costs. Margin is net divided by recorded revenue. Both stay blank until the owner checks that the month's records are complete (including any genuinely zero categories). With zero revenue, profit/loss can still be calculated once reviewed, but margin is not applicable.
- Adding a new entry or voiding an entry reopens that branch/month’s review. Corrections only void the original; the private record is retained. Retry with the same request ID will not duplicate a recorded entry.
- Direct table access is blocked; the authenticated SQL interface additionally requires a verified active owner, an independent Advanced Multi-branch entitlement and an enabled branch. Branch-manager guests get no finance view or write access.

Validation: `npm test -- --run src/test/branch-financials.test.tsx` and `PGLITE_MODULE=/path/to/@electric-sql/pglite/dist/index.js node tests/standalone-branch-financials.pg.mjs`. Use disposable local records and an isolated staging review before a production migration. No prior finance records are backfilled.
