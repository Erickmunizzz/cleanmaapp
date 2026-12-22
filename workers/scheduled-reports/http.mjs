import { createServer } from 'node:http';
import { runReportRequest } from '../../server/standalone-reports.mjs';

const port = Number(process.env.CLEANMA_REPORT_PORT ?? 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid report worker port');
const bind = process.env.CLEANMA_REPORT_BIND ?? '127.0.0.1';
const server = createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (req, res) => {
  req.resume();
  const result = req.url !== '/run'
    ? {status:404,body:{error:'NOT_FOUND'}}
    : await runReportRequest({method:req.method,authorization:req.headers.authorization}).catch(()=>({status:500,body:{error:'WORKER_ERROR'}}));
  res.statusCode=result.status;
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(result.status===405) res.setHeader('Allow','POST');
  res.end(JSON.stringify(result.body));
});
server.listen(port,bind);
