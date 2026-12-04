// Vercel serverless function: today's Ahmedabad gold & silver rates (per gram, without GST),
// read from goodreturns.in's Ahmedabad pages. Indicative retail rates, updated by them during the day.
// GET /api/ahmedabad -> { source, date, gold24, gold22, silver }   (₹ per gram)

const PAGES = {
  gold: 'https://www.goodreturns.in/gold-rates/ahmedabad.html',
  silver: 'https://www.goodreturns.in/silver-rates/ahmedabad.html',
};

async function text(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (rate widget)', Accept: 'text/html' } });
  if (!r.ok) throw new Error(url + ' ' + r.status);
  return (await r.text())
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#8377;|&#x20b9;/gi, '₹').replace(/\s+/g, ' ');
}
const num = (s) => Number(String(s).replace(/[^0-9.]/g, ''));

module.exports = async function handler(req, res) {
  try {
    const [g, s] = await Promise.all([text(PAGES.gold), text(PAGES.silver)]);
    const g24 = g.match(/₹\s*([\d,]+(?:\.\d+)?)\s*per gram for 24 karat/i);
    const g22 = g.match(/₹\s*([\d,]+(?:\.\d+)?)\s*per gram for 22 karat/i);
    const sg = s.match(/silver in Ahmedabad today is\s*₹\s*([\d,]+(?:\.\d+)?)\s*per gram/i);
    const date = (g.match(/Price on (\d{1,2} [A-Za-z]+ \d{4})/) || [])[1] || '';
    const out = { source: 'goodreturns.in (Ahmedabad)', date, gold24: g24 && num(g24[1]), gold22: g22 && num(g22[1]), silver: sg && num(sg[1]), fetchedAt: new Date().toISOString() };
    if (!(out.gold24 > 0 && out.gold22 > 0 && out.silver > 0)) throw new Error('parse');
    res.setHeader('Cache-Control', 's-maxage=10800, stale-while-revalidate=3600'); // fetched from the source at most every 3 hours
    res.status(200).json(out);
  } catch (e) {
    res.status(502).json({ error: 'rates unavailable' });
  }
};
