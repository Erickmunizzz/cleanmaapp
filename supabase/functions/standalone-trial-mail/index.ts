// @ts-types="npm:@types/nodemailer@8.0.2"
import nodemailer from "npm:nodemailer@10.6.1";
import { timingSafeEqual } from "node:crypto";
import { smtpDiagnostic, zohoHost } from "../cleaner-mail/smtp-diagnostics.ts";
import { welcomeMail } from "./message.ts";

const encoder = new TextEncoder();
const result = (status: number, message: string) =>
  Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

Deno.serve(async (request) => {
  if (request.method !== "POST") return result(405, "METHOD_NOT_ALLOWED");
  const key = Deno.env.get("CLEANMA_INVITE_MAIL_SECRET")?.trim() ?? "";
  const provided = request.headers.get("X-CleanMa-Mail-Key") ?? "";
  const expectedKey = encoder.encode(key), actualKey = encoder.encode(provided);
  if (!/^[A-Za-z0-9_-]{43,}$/.test(key) || expectedKey.length !== actualKey.length ||
      !timingSafeEqual(expectedKey, actualKey)) return result(401, "MAIL_BRIDGE_UNAUTHORIZED");

  const host = zohoHost(Deno.env.get("CLEANMA_ZOHO_SMTP_HOST"));
  const user = Deno.env.get("CLEANMA_ZOHO_SMTP_USER")?.trim();
  const pass = Deno.env.get("CLEANMA_ZOHO_SMTP_PASSWORD");
  if (!host || !user || !pass) return result(503, "MAIL_UNCONFIGURED");
  let mail: ReturnType<typeof welcomeMail>;
  try {
    const text = await request.text();
    if (encoder.encode(text).length > 2048) return result(413, "INVALID_MAIL");
    mail = welcomeMail(JSON.parse(text), user);
  } catch {
    return result(400, "INVALID_MAIL");
  }
  if (!mail) return result(400, "INVALID_MAIL");
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  try {
    transport = nodemailer.createTransport({
      host, port: 465, secure: true, auth: { user, pass },
      dnsTimeout: 3000, connectionTimeout: 3500, greetingTimeout: 3500, socketTimeout: 5000,
      tls: { minVersion: "TLSv1.2", servername: host, rejectUnauthorized: true },
      logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
    });
    const info = await transport.sendMail(mail);
    if (info.accepted.length !== 1 || info.rejected.length) return result(502, "SMTP_REJECTED");
    return result(200, "ACCEPTED_BY_SMTP");
  } catch (error) {
    const { category } = smtpDiagnostic(error);
    console.warn(JSON.stringify({ event: "standalone_trial_mail_failed", category }));
    return result(502, category);
  } finally {
    transport?.close();
  }
});
