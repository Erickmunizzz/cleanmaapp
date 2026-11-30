// @ts-types="npm:@types/nodemailer@8.0.2"
import nodemailer from "npm:nodemailer@10.6.1";
import { timingSafeEqual } from "node:crypto";
import { smtpDiagnostic, zohoHost } from "./smtp-diagnostics.ts";

const encoder = new TextEncoder();
const mailbox = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const fields = ["from", "to", "messageId", "subject", "text", "html"] as const;
const result = (status: number, message: string, diagnostic?: object) =>
  Response.json({ message, ...(diagnostic ? { diagnostic } : {}) }, { status, headers: { "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return result(405, "METHOD_NOT_ALLOWED");
  const secret = Deno.env.get("CLEANMA_INVITE_MAIL_SECRET")?.trim() || "";
  const provided = req.headers.get("X-CleanMa-Mail-Key") || "";
  const a = encoder.encode(secret), b = encoder.encode(provided);
  if (!/^[A-Za-z0-9_-]{43,}$/.test(secret) || a.length !== b.length || !timingSafeEqual(a, b)) {
    return result(401, "MAIL_BRIDGE_UNAUTHORIZED");
  }

  const hostValue = Deno.env.get("CLEANMA_ZOHO_SMTP_HOST");
  const host = zohoHost(hostValue);
  const user = Deno.env.get("CLEANMA_ZOHO_SMTP_USER")?.trim();
  const pass = Deno.env.get("CLEANMA_ZOHO_SMTP_PASSWORD");
  if (!hostValue?.trim() || !user || !pass) return result(503, "MAIL_UNCONFIGURED");
  if (!host) {
    console.warn(JSON.stringify({ event: "cleaner_mail_config_invalid", field: "CLEANMA_ZOHO_SMTP_HOST" }));
    return result(503, "MAIL_SMTP_HOST_INVALID");
  }
  let mail: Record<(typeof fields)[number], string>;
  try {
    const raw = await req.text();
    if (encoder.encode(raw).length > 24000) return result(413, "INVALID_MAIL");
    const parsed = JSON.parse(raw);
    if (!parsed || fields.some((key) => typeof parsed[key] !== "string")) return result(400, "INVALID_MAIL");
    mail = parsed;
  } catch {
    return result(400, "INVALID_MAIL");
  }

  const from = /^(?:([^<>\r\n]+)\s+<([^<>]+)>|([^<>]+))$/.exec(mail.from.trim());
  const address = (from?.[2] || from?.[3] || "").trim();
  if (!mailbox.test(address) || !mailbox.test(mail.to) || /[\r\n]/.test(mail.subject) ||
    !/^cleaner-(invite|accepted)-[a-f0-9-]{36}$/.test(mail.messageId)) {
    return result(400, "INVALID_MAIL");
  }
  const route = { host, port: 465, security: "IMPLICIT_TLS" };
  const started = performance.now();
  const traceId = crypto.randomUUID();
  const fail = (error: unknown) => {
    const { category, ...details } = smtpDiagnostic(error);
    const diagnostic = { traceId, ...route, ...details, elapsedMs: Math.round(performance.now() - started) };
    console.warn(JSON.stringify({ event: "cleaner_mail_smtp_failed", category, ...diagnostic }));
    return result(502, category, diagnostic);
  };
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  try {
    transport = nodemailer.createTransport({
      host, port: route.port, secure: true, auth: { user, pass },
      dnsTimeout: 3500, connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 6000,
      tls: { minVersion: "TLSv1.2", servername: host, rejectUnauthorized: true },
      logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
    });
    const info = await transport.sendMail({
      from: { name: from?.[1]?.trim() || "", address },
      to: { name: "", address: mail.to },
      subject: mail.subject, text: mail.text, html: mail.html,
      messageId: `<${mail.messageId}@cleanmaapp.com>`,
    });
    if (info.accepted.length !== 1 || info.rejected.length) return fail({ code: "EENVELOPE", command: "RCPT TO" });
    return result(200, "ACCEPTED_BY_SMTP");
  } catch (error) {
    return fail(error);
  } finally {
    transport?.close();
  }
});
