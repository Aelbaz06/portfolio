// ---------- scroll reveal ----------
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// ---------- typing intro: types the name, then cycles through lines, deleting each like a doc ----------
(function typing() {
  const name = document.getElementById('type-name'), line = document.getElementById('type-line');
  const cn = document.getElementById('caret-name'), cl = document.getElementById('caret-line');
  if (!name || !line) return;
  const NAME = 'Astrid Diaz';
  name.textContent = ''; line.textContent = '';
  const LINES = ["I'm a designer.", "I'm a creative.", "I'm a builder."];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = (ms) => ms + Math.random() * ms * 0.5;      // human-ish rhythm
  (async () => {
    cn.classList.add('on');
    await wait(500);
    for (const ch of NAME) { name.textContent += ch; await wait(jitter(95)); }
    await wait(450);
    cn.classList.remove('on'); cl.classList.add('on');
    let i = 0;
    for (;;) {
      const text = LINES[i % LINES.length];
      for (const ch of text) { line.textContent += ch; await wait(jitter(65)); }
      await wait(1500);
      while (line.textContent.length) { line.textContent = line.textContent.slice(0, -1); await wait(28); }
      await wait(380);
      i++;
    }
  })();
})();

// ---------- stippled rings (a nod to reflection.ai), drawn in the page colors ----------
(function drawDots() {
  const cv = document.getElementById('dots');
  if (!cv) return;
  const stops = [[255, 61, 154], [255, 138, 61], [255, 217, 61], [61, 240, 255], [139, 92, 255], [255, 61, 154]];
  const colorAt = (t) => {
    const p = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p)), f = p - i;
    return stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
  };
  function paint() {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const x = cv.getContext('2d'); x.scale(dpr, dpr); x.clearRect(0, 0, W, H);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // same pattern every load
    const ring = (cx, cy, rx, ry, band, n, a) => {
      for (let i = 0; i < n; i++) {
        const th = rnd() * Math.PI * 2, d = Math.pow(rnd(), 1.7);          // denser toward the outer edge
        const k = 1 - d * band, px = cx + Math.cos(th) * rx * k, py = cy + Math.sin(th) * ry * k;
        const [r, g, b] = colorAt(((th / (Math.PI * 2)) + 0.12) % 1);
        x.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (a * (1 - d * 0.7)) + ')';
        x.beginPath(); x.arc(px, py, 0.9 + rnd() * 1.1, 0, 7); x.fill();
      }
      const gr = x.createLinearGradient(cx - rx, 0, cx + rx, 0);
      gr.addColorStop(0, 'rgba(255,61,154,.35)'); gr.addColorStop(0.5, 'rgba(61,240,255,.35)'); gr.addColorStop(1, 'rgba(139,92,255,.35)');
      x.strokeStyle = gr; x.lineWidth = 1.2; x.beginPath(); x.ellipse(cx, cy, rx * (1 - band), ry * (1 - band), 0, 0, 7); x.stroke();
    };
    ring(W * 0.5, H * 0.78, W * 0.62, H * 0.62, 0.2, Math.round(W * 7), 0.9);
    ring(W * 0.5, H * 1.02, W * 0.46, H * 0.42, 0.2, Math.round(W * 3.4), 0.7);
  }
  paint();
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(paint, 150); });
  addEventListener('scroll', () => { cv.style.transform = 'translateY(' + (scrollY * 0.25) + 'px)'; }, { passive: true });
})();

// ---------- scroll progress line ----------
const bar = document.getElementById('progress');
function updateProgress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = 'scaleX(' + (max > 0 ? scrollY / max : 0) + ')';
}
addEventListener('scroll', updateProgress, { passive: true });
addEventListener('resize', updateProgress);
updateProgress();

// ---------- load the big PDFs only when they scroll into view ----------
const lazy = new IntersectionObserver((entries, obs) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.src = e.target.dataset.src; obs.unobserve(e.target); }
  });
}, { rootMargin: '300px' });
document.querySelectorAll('embed[data-src]').forEach((el) => lazy.observe(el));

