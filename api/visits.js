// סיכום ספירת ביקורים לווידג'ט: רק מספרים מצטברים, בלי פרטי מבקרים.
const URL = 'https://anghaickxsvaaolyhrfn.supabase.co/rest/v1/rpc/site_visits_widget';
const KEY = 'sb_publishable_ycCvowToga_n6XJ0K1geOA_Kt12hIwL';

module.exports = async (req, res) => {
  try {
    const r = await fetch(URL, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' });
    if (!r.ok) throw new Error('upstream ' + r.status);
    const d = await r.json();
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=60');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.status(200).json(d);
  } catch (e) {
    res.status(502).json({ error: 'unavailable' });
  }
};
