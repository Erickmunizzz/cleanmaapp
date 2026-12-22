import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

const db = supabase as unknown as SupabaseClient;
const categoryNames = { contract: "Contract", certificate: "Certificate", invoice: "Invoice", other: "Other" };
type DocumentRecord = { id: string; title: string; category: keyof typeof categoryNames; created_at: string };
async function rpc<T>(action: string, data: Record<string, string>) {
  const result = await db.rpc(action, data);
  if (result.error) throw result.error;
  return result.data as T;
}
const maxPdf = 2_097_152;
async function encodePdf(file: File) {
  if (file.type !== "application/pdf" || file.size < 6 || file.size > maxPdf) {
    throw new Error("Choose a PDF no larger than 2 MB.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") throw new Error("The file is not a PDF.");
  let binary = "";
  for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  return btoa(binary);
}

export function OwnerPortalDocuments({ companyId, customers }: { companyId: string; customers: { id: string; name: string }[] }) {
  const [customer, setCustomer] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmRemoval, setConfirmRemoval] = useState("");
  const docs = useQuery({
    queryKey: ["standalone-owner-documents", companyId, customer], enabled: !!customer,
    queryFn: () => rpc<DocumentRecord[]>("cleanma_standalone_portal_owner_documents", {customer}),
  });
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !customer) return;
    const element = event.currentTarget;
    const data = new FormData(element);
    const file = data.get("pdf");
    if (!(file instanceof File) || !file.size) { setMessage("Choose the PDF you want to share."); return; }
    setBusy(true);
    setMessage("");
    try {
      const written = await rpc<string>("cleanma_standalone_portal_upload_document", {
        customer, document_title: String(data.get("title") ?? "").trim(),
        document_category: String(data.get("category") ?? ""), pdf_base64: await encodePdf(file),
      });
      if (!written) throw new Error("Document not stored");
      element.reset();
      await docs.refetch();
      setMessage("PDF shared with this customer.");
    } catch {
      setMessage("The PDF could not be shared. Check its size, type and the sharing limit.");
    } finally { setBusy(false); }
  }
  async function remove(document: string) {
    if (busy) return;
    setBusy(true);
    try {
      if (!await rpc<boolean>("cleanma_standalone_portal_remove_document", {document})) throw new Error();
      setConfirmRemoval("");
      await docs.refetch();
      setMessage("PDF removed from the portal. Copies already downloaded are unaffected.");
    } catch { setMessage("The PDF could not be removed."); }
    finally { setBusy(false); }
  }
  if (!customers.length) return null;
  return <section className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5" aria-label="Share documents in the client portal">
    <h3 className="font-semibold text-slate-950">Document centre</h3>
    <p className="text-sm text-slate-600">Share a contract, certificate or invoice PDF with one customer. Anyone with that customer’s active portal link can download shared files.</p>
    <label className="block text-sm font-medium">Document customer
      <select value={customer} onChange={event => { setCustomer(event.target.value); setMessage(""); setConfirmRemoval(""); }} disabled={busy}
        className="mt-1 block w-full rounded-xl border bg-white px-3 py-2">
        <option value="">Select a customer</option>
        {customers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    {customer && <form key={customer} onSubmit={event => void upload(event)} className="grid gap-3 rounded-xl bg-blue-50/70 p-3 sm:grid-cols-2">
      <label className="text-sm font-medium">Document title<Input name="title" required maxLength={120} /></label>
      <label className="text-sm font-medium">Category<select name="category" className="h-9 w-full rounded-md border bg-white px-2">
        {Object.entries(categoryNames).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label className="text-sm font-medium sm:col-span-2">PDF file (up to 2 MB)<Input name="pdf" type="file" accept="application/pdf,.pdf" required /></label>
      <Button type="submit" disabled={busy}>Share PDF</Button>
    </form>}
    {docs.isError && <p role="alert" className="text-sm">The document list could not be loaded.</p>}
    {!!docs.data?.length && <ul className="divide-y rounded-xl border px-3">{docs.data.map(item =>
      <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={item.id}>
        <span className="min-w-0 break-words"><strong>{item.title}</strong> · {categoryNames[item.category]}</span>
        {confirmRemoval === item.id ? <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void remove(item.id)}>Confirm removal</Button>
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setConfirmRemoval("")}>Keep PDF</Button>
        </div> : <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setConfirmRemoval(item.id)}>Remove</Button>}
      </li>,
    )}</ul>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </section>;
}

export function ClientPortalDocuments({ token }: { token: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const docs = useQuery({
    queryKey: ["standalone-client-documents", token], refetchInterval: 30_000,
    queryFn: () => rpc<DocumentRecord[] | null>("cleanma_standalone_portal_client_documents", {access_token:token}),
  });
  async function download(document: string) {
    if (busy !== null) return;
    setBusy(document);
    setNotice("");
    try {
      const result = await rpc<{ title: string; contents: string } | null>("cleanma_standalone_portal_download_document", {access_token:token,document});
      if (!result) throw new Error("Not available");
      const bytes = Uint8Array.from(atob(result.contents), char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type:"application/pdf"}));
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = (result.title.replace(/[^a-z0-9 _-]/gi,"_").trim() || "CleanMa document") + ".pdf";
      window.document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setNotice("This document could not be downloaded. It may no longer be shared."); }
    finally { setBusy(null); }
  }
  if (docs.isError || !docs.data) return null;
  return <section className="space-y-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm sm:p-5" aria-label="Document centre">
    <h3 className="flex items-center gap-2 font-semibold text-slate-950"><FolderOpen className="size-5 text-blue-700" aria-hidden="true" /> Document centre</h3>
    {docs.data.length ? <ul className="divide-y rounded-xl border px-3">{docs.data.map(item =>
      <li className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" key={item.id}>
        <span className="min-w-0 break-words"><strong>{item.title}</strong> · {categoryNames[item.category]}</span>
        <Button type="button" size="sm" variant="outline" disabled={busy !== null}
          aria-label={"Download " + item.title + " PDF"}
          onClick={() => void download(item.id)}>{busy === item.id ? "Preparing…" : "Download PDF"}</Button>
      </li>,
    )}</ul> : <p className="text-sm text-slate-600">No documents have been shared with this portal.</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </section>;
}
