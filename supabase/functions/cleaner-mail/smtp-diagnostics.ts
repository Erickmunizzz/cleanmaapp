// Only fixed vocabulary and numeric SMTP replies cross the logging boundary.
const transportCodes = new Set([
  "EDNS", "ECONNECTION", "ESOCKET", "ETIMEDOUT", "ETLS", "EPROTOCOL",
  "EAUTH", "EENVELOPE", "EMESSAGE", "ESTREAM", "ERR_ACCESS_DENIED",
]);
const systemCodes = new Set([
  "ENOTFOUND", "EAI_AGAIN", "EAI_FAIL", "ENODATA", "ECONNREFUSED", "ECONNRESET",
  "ECONNABORTED", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT", "EPIPE", "EACCES",
  "EPERM", "ERR_ACCESS_DENIED", "ERR_NOT_IMPLEMENTED", "ERR_TLS_CERT_ALTNAME_INVALID",
  "ERR_TLS_HANDSHAKE_TIMEOUT", "ERR_SSL_WRONG_VERSION_NUMBER", "ERR_SSL_SSLV3_ALERT_HANDSHAKE_FAILURE",
  "ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION", "CERT_HAS_EXPIRED", "CERT_NOT_YET_VALID",
  "DEPTH_ZERO_SELF_SIGNED_CERT", "SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
]);
const phases = new Set(["CONN", "EHLO", "HELO", "STARTTLS", "AUTH", "MAIL FROM", "RCPT TO", "DATA", "API"]);
const timeouts = new Set(["CONNECT_TIMEOUT", "GREETING_TIMEOUT", "UPGRADE_TIMEOUT", "SOCKET_TIMEOUT"]);
const syscalls = new Set(["getaddrinfo", "getnameinfo", "connect", "read", "write", "queryA", "queryAaaa"]);

const known = (set: Set<string>, value: unknown) =>
  typeof value === "string" && set.has(value) ? value : undefined;
type SmtpError = {
  code?: unknown; originalCode?: unknown; responseCode?: unknown; command?: unknown;
  timeoutType?: unknown; syscall?: unknown; message?: unknown; cause?: SmtpError; errors?: SmtpError[];
};

export function zohoHost(value: string | undefined) {
  const host = value?.trim().toLowerCase();
  return host && /^smtp(?:pro)?\.zoho\.(?:com|eu|in|com\.au|jp|ca|sa|com\.cn|ae|uk)$/.test(host)
    ? host : undefined;
}

export function smtpDiagnostic(error: unknown) {
  const smtp = (error ?? {}) as SmtpError;
  const code = known(transportCodes, smtp.code);
  const command = known(phases, typeof smtp.command === "string" && smtp.command.startsWith("AUTH ")
    ? "AUTH" : smtp.command);
  const responseCode = typeof smtp.responseCode === "number" && Number.isInteger(smtp.responseCode) &&
      smtp.responseCode >= 400 && smtp.responseCode <= 599 ? smtp.responseCode : undefined;
  const parts = [smtp, smtp.cause, ...(Array.isArray(smtp.errors) ? smtp.errors.slice(0, 4) : [])];
  const systemCode = parts.map((part) => known(systemCodes, part?.originalCode) ??
      known(systemCodes, part?.code)).find(Boolean) ??
    (typeof smtp.message === "string"
      ? known(systemCodes, smtp.message.match(/^[A-Z][A-Z0-9_]+(?=\s|:)/)?.[0])
      : undefined);
  const syscall = parts.map((part) => known(syscalls, part?.syscall)).find(Boolean);
  const timeout = known(timeouts, smtp.timeoutType);
  const category = code === "EAUTH" || command === "AUTH" || responseCode === 535
    ? "MAIL_SMTP_AUTH_FAILED"
    : ["MAIL FROM", "RCPT TO", "DATA"].includes(command ?? "") || code === "EENVELOPE"
    ? "MAIL_SMTP_REJECTED"
    : ["EDNS", "ECONNECTION", "ESOCKET", "ETIMEDOUT", "ETLS", "EPROTOCOL", "ERR_ACCESS_DENIED"].includes(code ?? "") || systemCode
    ? "MAIL_SMTP_CONNECTION_FAILED"
    : responseCode && responseCode >= 500
    ? "MAIL_SMTP_REJECTED"
    : "MAIL_DELIVERY_FAILED";
  return { category, code, systemCode, command, responseCode, timeout, syscall };
}
