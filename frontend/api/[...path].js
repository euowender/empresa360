const BACKEND = 'https://fuzzy-rotary-phone-r4r9qgprvgp9hwpr7-8080.app.github.dev';

export default async function handler(req, res) {
  const path = req.url.replace(/^\/api/, '');
  const target = `${BACKEND}/api${path}`;
  const headers = {
    'Content-Type': req.headers['content-type'] || 'application/json',
    'X-Tunnel-Skip-AntiPhishing-Page': 'true',
  };
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;
  const init = { method: req.method, headers };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
  }
  try {
    const upstream = await fetch(target, init);
    const text = await upstream.text();
    const ct = upstream.headers.get('content-type');
    if (ct) res.setHeader('Content-Type', ct);
    const cd = upstream.headers.get('content-disposition');
    if (cd) res.setHeader('Content-Disposition', cd);
    res.status(upstream.status).send(text);
  } catch (e) {
    res.status(502).json({ erro: 'Backend indisponivel', detalhe: String(e) });
  }
}
