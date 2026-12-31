// A small, polite look at a running copy: ordinary page requests only, one host, once each, clearly identified.
// It never logs in, never sends attack input, never retries hard, and never runs without the owner naming the host.
import net from 'node:net';
import dns from 'node:dns/promises';

const UA = 'Ravenkeep/1.0 (owner-confirmed security check)';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LOOP = /^(localhost|127\.\d+\.\d+\.\d+|::1|\[::1\])$/i;

const PROBES = [
  ['/.env', (t) => /^\s*[A-Z0-9_]+\s*=/m.test(t) && !/<html/i.test(t), 'critical', 'The settings file with passwords can be downloaded'],
  ['/.git/HEAD', (t) => /^ref: refs\//.test(t), 'high', 'The git folder is public, so the source code can be rebuilt'],
  ['/phpinfo.php', (t) => /phpinfo\(\)|PHP Version/i.test(t), 'medium', 'A page shows the full server configuration'],
  ['/server-status', (t) => /Apache Server Status/i.test(t), 'medium', 'The server status page is public'],
  ['/package.json', (t) => /"dependencies"\s*:/.test(t) && !/<html/i.test(t), 'low', 'The project manifest is served to visitors'],
];

export async function liveCheck(url, confirmedHost) {
  const u = new URL(url);
  if (!/^https?:$/.test(u.protocol)) throw new Error('only http and https addresses');
  if (u.username || u.password) throw new Error('take the user name and password out of the address');
  const host = u.hostname.toLowerCase();
  const local = LOOP.test(host);
  if (!local && String(confirmedHost || '').toLowerCase() !== host) {
    throw new Error(`not started: ${host} is a live address. Ask the user to confirm that they own it or may test it, then add --owner-confirmed ${host}`);
  }
  if (!local) {
    const ips = net.isIP(host.replace(/[[\]]/g, '')) ? [{ address: host.replace(/[[\]]/g, '') }] : await dns.lookup(host, { all: true });
    if (ips.some((i) => /^169\.254\.|^fe80:|^fd00:ec2:/i.test(i.address))) throw new Error('refused: that address belongs to the cloud machine itself, not to a site');
  }
  const get = async (path, base = u.origin) => {
    const res = await fetch(new URL(path, base), { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(10_000) });
    let body = '';
    if (res.body) {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      while (body.length < 4096) { const { done, value } = await reader.read(); if (done) break; body += dec.decode(value, { stream: true }); }
      reader.cancel().catch(() => {});
    }
    return { status: res.status, headers: res.headers, body };
  };
  const notes = [];
  const add = (severity, title, detail) => notes.push({ severity, title, detail });
  const page = await get(u.pathname + u.search);
  const h = page.headers;
  const isHtml = /html/i.test(h.get('content-type') || '');
  if (u.protocol === 'https:') { if (!h.get('strict-transport-security')) add('low', 'Browsers are not told to always use the secure address', 'Strict-Transport-Security header is missing'); }
  else if (!local) add('high', 'The site answers without encryption', 'The address given uses http, so anyone on the network can read or change the traffic');
  if (!/nosniff/i.test(h.get('x-content-type-options') || '')) add('low', 'Browsers may guess file types', 'X-Content-Type-Options: nosniff is missing');
  const csp = h.get('content-security-policy') || '';
  if (isHtml && !csp) add('medium', 'No content security policy', 'There is no second line of defence if a script is injected into a page');
  if (isHtml && !/frame-ancestors/i.test(csp) && !h.get('x-frame-options')) add('low', 'Other sites can show this site in a frame', 'Neither frame-ancestors nor X-Frame-Options is set');
  if (h.get('x-powered-by')) add('low', 'The server names its software', 'X-Powered-By header is sent');
  if (h.get('access-control-allow-origin') === '*' && /true/i.test(h.get('access-control-allow-credentials') || '')) add('medium', 'Cross-site access is set too wide', 'Any origin is allowed together with credentials');
  for (const c of h.getSetCookie?.() || []) {
    const name = c.split('=')[0];
    const miss = [!/;\s*httponly/i.test(c) && 'HttpOnly', u.protocol === 'https:' && !/;\s*secure/i.test(c) && 'Secure', !/;\s*samesite/i.test(c) && 'SameSite'].filter(Boolean);
    if (miss.length) add(/sess|auth|token|sid|jwt/i.test(name) ? 'medium' : 'low', `Cookie "${name.slice(0, 40)}" lacks protection`, `Missing: ${miss.join(', ')}`);
  }
  let requests = 1;
  for (const [path, looksReal, severity, title] of PROBES) {
    await wait(local ? 20 : 700);
    requests++;
    try { const r = await get(path); if (r.status === 200 && looksReal(r.body)) add(severity, title, `${path} answers with the real file (its content was not saved)`); }
    catch (e) { add('low', 'One request got no answer', `${path}: ${e.name}`); }
  }
  return { target: u.origin, when: new Date().toISOString(), requests, first_answer: page.status, notes };
}
