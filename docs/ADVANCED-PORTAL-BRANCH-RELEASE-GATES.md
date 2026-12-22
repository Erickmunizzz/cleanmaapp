# CleanMa standalone expansion: acceptance before production

The batch sits on top of production commit `4230430` and includes the previous unpublished portal draft. Keep the baseline app/Starter, subscription prices, checkout terms, Cleaner reminders and support flows working. Do not merge or promote the batch solely because synthetic tests pass.

## Advanced Multi-branch

- **Finance:** owner reviews actual entries before recording a month as complete. Profit/margin are not inferred from budgets or empty ledgers. Compare reviewed periods, and explicitly identify missing labour rates/costs and zero versus unknown amounts. Finance never creates payroll, payments or taxes.
- **Staffing:** confirm no-check-in and overtime warnings are based on the published visit/check-in data and configured contractual hours. They are in-app notices, not automatic staff notifications. Verify suggestions exclude unavailable/busy workers and a confirmed single-visit assignment does not transfer staff permanently or bypass manager scope.
- **Governance:** verify an invited manager sees only assigned branches, cannot exercise revoked actions or call original ungated routines, and activity entries cover only implemented actions. Expense/leave/change approval records a decision; it does not launch funds, create an absence or edit a rota automatically.
- **Operations:** verify non-negative stock and retry-safe transfers, actual inspection entries and postcode territory uniqueness. Branch stock is independent of Starter inventory. Franchise management is a private agreement and fee register, not billing, deductions, payouts or franchise login.
- **Comparison and routes:** central overview counts all qualifying branch-linked visits, separately marks known duration and recorded attendance, and uses explicit UK date windows. Geographic route suggestions use available site coordinates, preserve the first stop, compare against rota order, and never modify visits. They are approximate straight-line ordering, not road/time optimisation or driving directions.
- **Weekly report:** verify owner-only opt-in, exact previous UK week, data scope, permission and one durable submission. No changes to Cleaner reminders or automatic dispatch until worker and relay are authorised and tested.

## Branded Client Portal

- Use the trusted CleanMa domain for payment and verified signer access. Check shared/revoked customer links, current Stripe account mapping, paid/unpaid/cancelled scenarios, refunds, stale checkout handling, exact GBP amount and canonical same-account settlement in test mode before any live switch. Do not advertise automatic refunds or dispute reconciliation until implemented. Bespoke CSS/service buttons remain off without approved scope/prices and fulfilment.
- A visit acknowledgment requires the separately designated, verified customer account and explicit consent. It is not a qualified electronic signature. Customer identity provisioning and verification must be decided and tested independently; do not put customers through Owner sign-up.
- Custom portal hostnames stay off until separate managed ingress, TLS, DNS proof and lease renewal are validated end to end. Never proxy general app/API traffic or credential entry through a customer domain. Leave the canonical domain unaffected.
- Verify month boundaries, branded output and customer visibility. The default browser report and the scheduled worker must not silently imply that a monthly email has been configured or received. Verify worker opt-in, recipient approval/identity, idempotent relay, stop/revoke and duplicate protections with synthetic records and a permitted sandbox before enabling.
- Do not claim live customer receipts, settled invoices, or DNS from synthetic tests. A deployment with these features untested/disabled is not fulfilment of a request to publish the full reviewed batch.

Use the existing responsive CleanMa web app. Nothing in the scope requires a separate mobile deployment or changes to the existing PWA manifests.
