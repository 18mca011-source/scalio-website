// Vercel serverless function: today's Ahmedabad gold & silver rates (without GST) from
// All India Bullion's Ahmedabad page (allindiabullion.com/gold-rate/gujarat/ahmedabad).
// The page carries its rates as structured data (schema.org Dataset), which is what is read here.
// GET /api/ahmedabad -> { source, date, updatedAt, gold24, gold22, silver }   (₹ per gram)

const PAGE = 'https://allindiabullion.com/gold-rate/gujarat/ahmedabad';

module.exports = async function handler(req, res) {
  try {
    const r = await fetch(PAGE, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'en-IN,en;q=0.9' } });
    if (!r.ok) throw new Error('AIB ' + r.status);
    const html = await r.text();
    let ds = null;
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { const d = JSON.parse(m[1]); if (d['@type'] === 'Dataset' && Array.isArray(d.variableMeasured)) { ds = d; break; } } catch (e) {}
    }
    if (!ds) throw new Error('no dataset');
    const find = (re) => { const v = ds.variableMeasured.find((x) => re.test(x.name)); return v ? Number(v.value) : 0; };
    const g24 = find(/^24K gold rate/i), g22 = find(/^22K gold rate/i), ag = find(/^Silver 999/i); // ₹/10 g, ₹/10 g, ₹/kg
    if (!(g24 > 0 && g22 > 0 && ag > 0)) throw new Error('parse');
    const at = ds.dateModified ? new Date(ds.dateModified) : null;
    const date = at ? at.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    res.setHeader('Cache-Control', 's-maxage=10800, stale-while-revalidate=3600'); // fetched from the source at most every 3 hours
    res.status(200).json({
      source: 'All India Bullion (Ahmedabad)', date, updatedAt: ds.dateModified || '',
      gold24: g24 / 10, gold22: g22 / 10, silver: ag / 1000, fetchedAt: new Date().toISOString(),
    });
  } catch (e) {
    res.status(502).json({ error: 'rates unavailable', detail: String(e && e.message || e).slice(0, 80) });
  }
};
