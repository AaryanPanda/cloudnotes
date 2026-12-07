// Sends HTTP GET requests to a URL and reports status counts and latency percentiles.
// Usage:
//   node probe.js <url> steady <seconds> <intervalMs>   // one request every intervalMs (drill traffic)
//   node probe.js <url> load <total> <concurrency>       // fixed-size load test
const http = require('http');
const [url, mode, a, b] = process.argv.slice(2);

function once() {
  return new Promise((resolve) => {
    const t0 = process.hrtime.bigint();
    const req = http.get(url, { timeout: 3000 }, (res) => {
      res.resume();
      res.on('end', () => resolve({ code: res.statusCode, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', (e) => resolve({ code: 'ERR:' + (e.code || e.message), ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
  });
}

function report(results, started) {
  const codes = {};
  results.forEach((r) => (codes[r.code] = (codes[r.code] || 0) + 1));
  const ms = results.map((r) => r.ms).sort((x, y) => x - y);
  const pct = (p) => ms[Math.min(ms.length - 1, Math.floor((p / 100) * ms.length))].toFixed(1);
  const failures = results.filter((r) => r.code !== 200).length;
  console.log(`started_utc=${started}`);
  console.log(`requests=${results.length} ok_200=${codes[200] || 0} failures=${failures}`);
  console.log(`status_counts=${JSON.stringify(codes)}`);
  console.log(`latency_ms p50=${pct(50)} p95=${pct(95)} p99=${pct(99)} max=${ms[ms.length - 1].toFixed(1)}`);
}

(async () => {
  const started = new Date().toISOString();
  const results = [];
  if (mode === 'steady') {
    const end = Date.now() + Number(a) * 1000;
    while (Date.now() < end) {
      const r = await once();
      results.push(r);
      if (r.code !== 200) console.log(`${new Date().toISOString()} non-200: ${r.code}`);
      await new Promise((s) => setTimeout(s, Number(b)));
    }
  } else {
    let next = 0;
    const total = Number(a);
    const worker = async () => { while (next < total) { next++; results.push(await once()); } };
    await Promise.all(Array.from({ length: Number(b) }, worker));
  }
  report(results, started);
})();
