import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { smtpDiagnostic, zohoHost } from "./smtp-diagnostics.ts";

Deno.test("normalizes the configured Zoho host without guessing a region or port", () => {
  equal(zohoHost(" SMTP.ZOHO.EU "), "smtp.zoho.eu");
  equal(zohoHost("smtppro.zoho.com"), "smtppro.zoho.com");
  for (const val of ["", "smt.zoho.com", "smtp.zoho.com:587", "https://smtp.zoho.com",
    "smtp.zoho.com.other.test", "smtp.zoho.com@other.test", "127.0.0.1"]) equal(zohoHost(val), undefined);
});

Deno.test("keeps the actual DNS, socket and TLS codes when Nodemailer wraps them", () => {
  const dns = smtpDiagnostic({ code: "EDNS", originalCode: "ENOTFOUND", syscall: "getaddrinfo", command: "CONN" });
  equal(dns.category, "MAIL_SMTP_CONNECTION_FAILED");
  equal(dns.systemCode, "ENOTFOUND");
  equal(dns.syscall, "getaddrinfo");
  const tcp = smtpDiagnostic({ code: "ESOCKET", errors: [{ code: "ECONNREFUSED", syscall: "connect" }] });
  equal(tcp.systemCode, "ECONNREFUSED");
  const tls = smtpDiagnostic({ code: "ESOCKET", cause: { code: "ERR_TLS_CERT_ALTNAME_INVALID" } });
  equal(tls.systemCode, "ERR_TLS_CERT_ALTNAME_INVALID");
  equal(smtpDiagnostic({ code: "ETIMEDOUT", timeoutType: "GREETING_TIMEOUT" }).timeout, "GREETING_TIMEOUT");
});

Deno.test("reports SMTP phase and numeric reply, never raw socket/server or AUTH data", () => {
  const sample = "sensitive-fixture";
  const detail = smtpDiagnostic({ code: "EAUTH", command: "AUTH " + sample, responseCode: 535,
    response: "535 " + sample, message: sample, originalCode: sample, stack: sample });
  deepStrictEqual(JSON.parse(JSON.stringify(detail)),
    { category: "MAIL_SMTP_AUTH_FAILED", code: "EAUTH", command: "AUTH", responseCode: 535 });
  ok(!JSON.stringify(detail).includes(sample));
  equal(smtpDiagnostic({ code: "EENVELOPE", command: "RCPT TO", responseCode: 450 }).category, "MAIL_SMTP_REJECTED");
});
