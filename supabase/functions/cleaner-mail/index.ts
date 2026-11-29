// @ts-types="npm:@types/nodemailer@8.0.2"
import nodemailer from "npm:nodemailer@10.6.1";
import { timingSafeEqual } from "node:crypto";

const encoder = new TextEncoder();
const mailbox = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const fields = ["from", "to", "messageId", "subject", "text", "html"] as const;
const result = (status: number, message: string) =>
  Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return result(405, "METHOD_NOT_ALLOWED");
  const secret = Deno.env.get("CLEANMA_INVITE_MAIL_SECRET")?.trim() || "";
  const provided = req.headers.get("X-CleanMa-Mail-Key") || "";
  const a = encoder.encode(secret), b = encoder.encode(provided);
  if (!/^[A-Za-z0-9_-]{43,}$/.test(secret) || a.length !== b.length || !timingSafeEqual(a, b)) {
    return result(401, "MAIL_BRIDGE_UNAUTHORIZED");
  }

  const host = Deno.env.get("CLEANMA_ZOHO_SMTP_HOST");
  const user = Deno.env.get("CLEANMA_ZOHO_SMTP_USER");
  const pass = Deno.env.get("CLEANMA_ZOHO_SMTP_PASSWORD");
  if (!host || !user || !pass) return result(503, "MAIL_UNCONFIGURED");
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
  const transport = nodemailer.createTransport({
    host, port: 465, secure: true, auth: { user, pass },
    connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 6000,
    tls: { minVersion: "TLSv1.2", servername: host, rejectUnauthorized: true },
    disableFileAccess: true, disableUrlAccess: true,
  });
  try {
    const info = await transport.sendMail({
      from: { name: from?.[1]?.trim() || "", address },
      to: { name: "", address: mail.to },
      subject: mail.subject, text: mail.text, html: mail.html,
      messageId: `<${mail.messageId}@cleanmaapp.com>`,
    });
    if (info.accepted.length !== 1 || info.rejected.length) return result(502, "MAIL_SMTP_REJECTED");
    return result(200, "ACCEPTED_BY_SMTP");
  } catch (error) {
    const smtp = error as { code?: string; responseCode?: number };
    const code = smtp?.code;
    const status = smtp?.responseCode;
    const failure = code === "EAUTH" || status === 535 ? "MAIL_SMTP_AUTH_FAILED"
      : code === "EENVELOPE" || typeof status === "number" && status >= 500 ? "MAIL_SMTP_REJECTED"
      : ["ECONNECTION", "ESOCKET", "ETIMEDOUT", "EDNS", "ETLS"].includes(code ?? "") ? "MAIL_SMTP_CONNECTION_FAILED"
      : "MAIL_DELIVERY_FAILED";
    // Do not log errors containing SMTP payload, addresses or credentials.
    console.warn(failure);
    return result(502, failure);
  } finally {
    transport.close();
  }
});
