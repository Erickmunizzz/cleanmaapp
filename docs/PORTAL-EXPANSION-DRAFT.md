# Branded Client Portal and professional services — private draft

Do not push this draft to a GitHub branch connected to deployment automation, merge, apply its migrations to a shared environment, or create/activate Stripe products until João expressly authorises publication. Base: `42304301ee1604e744af5baa032fbab48cf82044`.

## Working in the local draft

- Three separate, owner-only services in the standalone portal workspace: Custom Reporting, New website, Website modernisation. Typed briefs are required for all three, with a public URL also required for modernisation. No approved GBP prices were found; the payment buttons must remain disabled until the amounts, tax treatment and fulfillment owner are approved. See [Professional Services](PROFESSIONAL-SERVICES.md).
- Clients can request extra cleaning, rate a completed visit, report an issue with an optional bounded JPEG or ask to reschedule/cancel. Owner can review items in Client Inbox. Nothing cancels, rebooks or sends an email automatically.
- Visit proof is generated when an explicitly linked operational job has completed attendance records. No GPS, staff contact details or unapproved tasks are disclosed. The portal checks status from the linked operational visit every 30 seconds; only published sites can be filtered. A manually recorded visit is not proof of attendance.
- Before/after comparison uses two photos explicitly uploaded and shared by the owner for a completed visit. It does not publish staff or incident photos automatically.
- Monthly customer report is generated on demand from that customer's published visits within the selected Europe/London month, offers print/save as PDF, and does not send on a schedule. Results exceeding the report cap are not silently printed as complete.
- Issued invoice summaries appear only after explicit owner sharing. The status is from the CleanMa invoice record; it is not a Stripe receipt. Original invoice PDFs can be shared via Document Centre, along with contracts and certificates. The portal never generates a tax invoice from a summary. PDFs are owner-provided, downloaded rather than embedded, and visibility/download are separately checked against the live portal link. Limits: 2 MiB per PDF, 20 per customer, 100 per company; photos have a separate 100-pair company cap. Downloaded copies cannot be revoked.

## Not implemented in this draft

- End-client online invoice payment: the existing quick-payment API accepts an owner-entered amount and does not permanently reconcile it to a specific invoice. Do not reuse it as an unverified invoice payment link. A separate connected-merchant invoice identity and canonical payment-to-invoice reconciliation are required.
- Digital signature: expiring, shareable links verify access but not an individual signer. The printable proof of service is not a signature. Add individual signing intent and identity, immutable document/version and an audit trail before making this claim.
- Custom portal domains: requires verified per-company DNS ownership, host-to-tenant routing and certificate lifecycle, while keeping the current Vercel domains working.
- Scheduled monthly PDFs: the on-demand generator is present; there is no monthly job or unsolicited delivery.

## Before publishing

1. Review layout and copy using synthetic preview data, and do not seed or edit any real customer.
2. Validate isolated migrations together against the staging schema and its policy defaults. Test scope and revocation for every anonymous endpoint, synthetic image/PDF processing, and failed/cancelled feature states.
3. Decide and document data retention for private briefs, request photos and uploaded documents, including who may access them. Treat browser-downloadable data and shared links as bearer-accessible until revocation/expiry.
4. Keep existing Starter, trial terms, Stripe subscriptions and Zoho flows unchanged. Sandbox only for payment validation. Keep service checkout disabled if pricing and fulfillment are unresolved.
