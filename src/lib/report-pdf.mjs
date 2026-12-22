// Small text-only PDF renderer shared by browser downloads and scheduled delivery.
// PDF strings use WinAnsi octal encoding and every object has an ASCII byte offset.
const localDate = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London', dateStyle:'medium', timeStyle:'short'});
const text = (value, max=160) => String(value ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
const basic = s => Array.from(text(s,400), c => {
  const n=c.codePointAt(0); return n>=160 && n<=255 ? '\\'+n.toString(8).padStart(3,'0') :
    n>=32 && n<127 ? c.replace(/[()\\]/g,'\\$&') : ({"’":"'","‘":"'","–":"-","—":"-","“":'"',"”":'"'}[c] ?? '?');
}).join('');
const sentence=(c,x,y,size=11,bold=false)=>`BT /${bold?'B':'R'} ${size} Tf ${x} ${y} Td (${basic(c)}) Tj ET\n`;
const num=n=>Number.isSafeInteger(n)&&n>=0 ? n : 0;
const clip=(v,n)=>{const a=Array.from(text(v)); return a.length<=n?a.join(''):a.slice(0,n-3).join('')+'...';};
export function reportPdf(report) {
  if(!Array.isArray(report?.rows)||report.rows.length>500||report.over_limit) throw Error('Invalid report rows');
  const portal=report.kind==='portal_monthly';
  if(!portal&&report.kind!=='branch_weekly') throw Error('Invalid report kind');
  const title=portal?'Monthly visit report':'Weekly branch report';
  const date=portal?text(report.start,7):`Week from ${text(report.start,10)} to ${text(report.end,10)} (end excluded)`;
  const colour=(/^#[a-f0-9]{6}$/i.test(report.accent??'')?report.accent:'#1356BC').slice(1).match(/../g).map(x=>(parseInt(x,16)/255).toFixed(3)).join(' ');
  const rows=portal?report.rows.map(r=>{
    const when=new Date(r.scheduled_date);
    if(!Number.isFinite(+when)||!['completed','scheduled'].includes(r.status)) throw Error('Invalid visit');
    const t=text(r.title); return [`${localDate.format(when)} | ${r.status==='completed'?'Completed':'Scheduled'}`,t.slice(0,84),t.slice(84)];
  }):report.rows.map(r=>[clip(r.name,86),
    `Assigned ${num(r.assigned)}   Completed ${num(r.completed)}   Cancelled ${num(r.cancelled)}   Open ${num(r.open)}   Other ${num(r.other)}`,'']);
  if(!rows.length) rows.push(['No visits recorded for this period.','','']);
  const done=portal?report.rows.filter(v=>v.status==='completed').length:0;
  const summary=portal?`${report.rows.length} published visits: ${done} completed, ${report.rows.length-done} scheduled.`:'Branch-linked jobs by scheduled date; statuses at generation.';
  const pages=Array.from({length:Math.ceil(rows.length/15)},(_,i)=>rows.slice(i*15,(i+1)*15));
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[];
  for(const [i,page] of pages.entries()){
    let body=`${colour} rg 38 754 519 47 re f\n1 1 1 rg\n`+sentence(clip(report.brand||'CleanMa',45),51,771,18,true)+
       '0 0 0 rg\n'+sentence(title,39,727,19,true)+sentence(date+' | UK time',40,705)+
       (portal?sentence(clip(report.customer,85),40,686):'')+sentence(summary,40,664);
    page.forEach((r,j)=>{
      const y=630-j*37;
      body+=sentence(r[0],40,y,10,true)+sentence(r[1],40,y-12,9)+(r[2]?sentence(r[2],40,y-23,9):'');
    });
    body+=sentence(`Page ${i+1} of ${pages.length}`,40,38,9);
    const pageId=objects.length+1; kids.push(`${pageId} 0 R`);
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${pageId+1} 0 R >>`,
      `<< /Length ${body.length} >>\nstream\n${body}endstream`);
  }
  objects[1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;
  let pdf='%PDF-1.4\n';
  const offsets=objects.map((v,i)=>{const o=pdf.length; pdf+=`${i+1} 0 obj\n${v}\nendobj\n`;return o;});
  const xref=pdf.length;
  pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+
    `trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
