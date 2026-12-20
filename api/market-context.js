const markets = new Set(['GB','US','ES','IT','FR','DE','PL','CH','DK','NL']);

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    return res.end();
  }
  const value = req.headers['x-vercel-ip-country'];
  const country = typeof value === 'string' && markets.has(value) ? value : null;
  res.statusCode = 200;
  return res.end(req.method === 'HEAD' ? undefined : JSON.stringify({country}));
}
