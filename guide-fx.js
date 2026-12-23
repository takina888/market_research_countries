(() => {
  'use strict';
  const guide = document.querySelector('[data-guide-fx]');
  if (!guide) return;
  const base = guide.dataset.guideFx;
  const config = {
    IDR: {endpoint:'https://api.frankfurter.dev/v2/providers/ecb/rate/idr/jpy'},
    VND: {endpoint:'https://api.frankfurter.dev/v2/rate/vnd/jpy'}
  }[base];
  if (!config) return;
  const number = new Intl.NumberFormat('ja-JP');
  const digits = new Intl.NumberFormat('ja-JP',{maximumFractionDigits:9});
  const amount = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
  const key = 'rice-guide-fx-v1-' + base;
  const day = () => amount.format(new Date());
  const valid = (r) => r && r.base === base && r.quote === 'JPY' &&
    /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(r.date) && r.date <= day() &&
    Number.isFinite(r.rate) && r.rate > 0.001 && r.rate < 0.1;
  let current = {base, quote:'JPY', date:guide.dataset.fxDate, rate:Number(guide.dataset.fxRate)};
  let checked = '';
  let pending = false;
  let attempted = -Infinity;
  function show(rate) {
    current = rate;
    guide.querySelector('[data-fx-date-label]').textContent = rate.date.replace(/-/g,'/');
    guide.querySelector('[data-fx-rate-label]').textContent = digits.format(rate.rate);
    guide.querySelector('[data-fx-example]').textContent = number.format(Math.round(10000 * rate.rate));
    document.querySelectorAll('#products-view [data-fx-amount]').forEach(el => {
      const source = Number(el.dataset.fxAmount);
      if (Number.isFinite(source) && source > 0) el.textContent = '約' + number.format(Math.round(source * rate.rate)) + '円';
    });
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (valid(saved?.value) && saved.value.date >= current.date) {
      show(saved.value);
      checked = saved.checked || '';
    }
  } catch {}
  async function refresh() {
    const today = day();
    if (pending || checked === today || Date.now() - attempted < 60 * 60 * 1000) return;
    attempted = Date.now();
    pending = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6500);
    try {
      const res = await fetch(config.endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});
      if (!res.ok) return;
      const rate = await res.json();
      if (!valid(rate) || rate.date < current.date) return;
      show(rate);
      // If today's rate is not published yet, retry later without replacing the last valid date.
      if (rate.date === today) checked = today;
      try { localStorage.setItem(key,JSON.stringify({value:rate,checked})); } catch {}
    } catch {
      // Embedded last verified rate and date remain visible when the feed is unreachable.
    } finally {
      clearTimeout(timer);
      pending = false;
    }
  }
  refresh();
  document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh(); });
  addEventListener('online',refresh);
  setInterval(() => { if (!document.hidden) refresh(); },60 * 60 * 1000);
})();
