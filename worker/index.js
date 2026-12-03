// Relays homepage visit pings to ntfy. The topic lives in the NTFY_TOPIC secret.
const SITE = 'https://alex-broughton.github.io';
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|embedly|python|curl|wget/i;
const CORS = { 'Access-Control-Allow-Origin': SITE };

export default {
  async fetch(request, env) {
    if (request.method !== 'POST' || request.headers.get('Origin') !== SITE) {
      return new Response(null, { status: 403 });
    }
    const ua = request.headers.get('User-Agent') || '';
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (BOTS.test(ua)) return new Response(null, { status: 204, headers: CORS });

    const perIp = await env.PER_IP.limit({ key: ip });
    const global = await env.GLOBAL.limit({ key: 'all' });
    if (!perIp.success || !global.success) {
      return new Response(null, { status: 429, headers: CORS });
    }

    const referrer = (await request.text()).slice(0, 200) || 'direct';
    const cf = request.cf || {};
    const place = [cf.city, cf.region, cf.country].filter(Boolean).join(', ') || 'Unknown location';
    const lines = [place, cf.asOrganization, 'Referrer: ' + referrer, ua];
    const headers = { Title: 'Website visit', Tags: 'eyes' };
    if (env.NTFY_TOKEN) headers.Authorization = 'Bearer ' + env.NTFY_TOKEN;
    const res = await fetch('https://ntfy.sh/' + env.NTFY_TOPIC, {
      method: 'POST',
      headers,
      body: lines.filter(Boolean).join('\n'),
    });
    if (!res.ok) console.log('ntfy error', res.status, await res.text());
    return new Response(null, { status: 204, headers: CORS });
  },
};
