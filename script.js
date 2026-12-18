// ---------- the book: cover.pdf is the cover, prototype.pdf pages are the inside ----------
(async function initBook() {
  const bookEl = document.getElementById('book');
  const loadingEl = document.getElementById('loading');
  const errorEl = document.getElementById('error');
  const prevBtn = document.getElementById('prev');
  const nextBtn = document.getElementById('next');
  const counter = document.getElementById('counter');
  const FLIP_MS = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--flip')) * 1000 || 1100;

  function fail() {
    loadingEl.hidden = true;
    errorEl.hidden = false;
    document.getElementById('controls').hidden = true;
  }

  if (!window.pdfjsLib) return fail();
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

  const opts = (s) => ({ ...(typeof s === 'string' ? { url: s } : s), disableFontFace: true });
  const fromEmbedded = (key) => {                       // base64 copy shipped in files/pdf-data.js
    const bin = atob(window.PDF_DATA[key]);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    return { data };
  };
  const loadEmbedded = () => new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = 'files/pdf-data.js'; el.onload = res; el.onerror = rej;
    document.head.appendChild(el);
  });

  let coverDoc, protoDoc;
  try {
    [coverDoc, protoDoc] = await Promise.all([
      pdfjsLib.getDocument(opts('files/cover.pdf')).promise,
      pdfjsLib.getDocument(opts('files/prototype.pdf')).promise,
    ]);
  } catch (err) {
    try {                                               // opened from disk (file://): fetching is blocked, so use the embedded copy
      await loadEmbedded();
      [coverDoc, protoDoc] = await Promise.all([
        pdfjsLib.getDocument(opts(fromEmbedded('cover'))).promise,
        pdfjsLib.getDocument(opts(fromEmbedded('prototype'))).promise,
      ]);
    } catch (err2) {
      console.error(err, err2);
      return fail();
    }
  }

  // Page geometry (points). The cover PDF is a wraparound spread: back cover | front cover.
  // The crop marks sit outside this trim box, so cropping to it removes them.
  const PAGE_W = 400, PAGE_H = 620;
  document.documentElement.style.setProperty('--ar', (PAGE_H / PAGE_W).toFixed(4));
  const COVER_TRIM = { x: 212, y: 86, w: 800, h: 620 };

  // Build the list of single pages: each source page is a spread (two pages) or a single page.
  // jobs: where each face gets painted from
  const faces = [{ kind: 'cover', job: { doc: coverDoc, page: 1, crop: { ...COVER_TRIM, x: COVER_TRIM.x + PAGE_W, w: PAGE_W } } },
                 { kind: 'blank' }];
  let pageNo = 0;
  for (let n = 1; n <= protoDoc.numPages; n++) {
    const pg = await protoDoc.getPage(n);
    const v = pg.getViewport({ scale: 1 });
    if (v.width > v.height) {            // spread: left page + right page
      const half = v.width / 2, sx = (v.width - 2 * half) / 2;
      const crop = (i) => ({ x: sx + i * half, y: (v.height - PAGE_H * (half / PAGE_W)) / 2, w: half, h: PAGE_H * (half / PAGE_W) });
      faces.push({ kind: 'page', num: ++pageNo, job: { doc: protoDoc, page: n, crop: crop(0), spread: true } });
      faces.push({ kind: 'page', num: ++pageNo, job: { doc: protoDoc, page: n, crop: crop(1), spread: true } });
    } else {                             // single page
      faces.push({ kind: 'page', num: ++pageNo, job: { doc: protoDoc, page: n, crop: { x: 0, y: 0, w: v.width, h: v.height } } });
    }
  }
  const total = pageNo;
  if ((faces.length + 2) % 2) faces.push({ kind: 'blank' });
  faces.push({ kind: 'blank' });
  faces.push({ kind: 'endcover', job: { doc: coverDoc, page: 1, crop: { ...COVER_TRIM, w: PAGE_W } } });

  const leafCount = faces.length / 2;
  const leaves = [];

  function makeFace(f, side) {
    const el = document.createElement('div');
    el.className = 'face ' + side + ' ' + f.kind;
    if (f.job) {
      f.canvas = document.createElement('canvas');
      el.appendChild(f.canvas);
    }
    f.el = el;
    return el;
  }

  for (let k = 0; k < leafCount; k++) {
    const leaf = document.createElement('div');
    leaf.className = 'leaf';
    leaf.appendChild(makeFace(faces[2 * k], 'front'));
    leaf.appendChild(makeFace(faces[2 * k + 1], 'back'));
    leaf.addEventListener('click', () => {
      if (k === cur) go(cur + 1);
      else if (k === cur - 1) go(cur - 1);
    });
    bookEl.appendChild(leaf);
    leaves.push(leaf);
  }

  // ---------- turning ----------
  let cur = 0;          // number of leaves turned
  let zTimer;

  function setZ() {
    leaves.forEach((leaf, k) => { leaf.style.zIndex = k < cur ? k : leafCount - k; });
  }

  function label() {
    if (cur === 0) return 'Cover';
    if (cur === leafCount) return 'Back cover';
    const nums = [faces[2 * cur - 1], faces[2 * cur]].filter((f) => f.kind === 'page').map((f) => f.num);
    if (!nums.length) return 'Inside cover';
    return 'Page ' + nums.join('–') + ' / ' + total;
  }

  function go(n) {
    n = Math.max(0, Math.min(leafCount, n));
    if (n === cur) return;
    const lo = Math.min(n, cur), hi = Math.max(n, cur);
    for (let k = lo; k < hi; k++) {
      const leaf = leaves[k];
      leaf.style.zIndex = leafCount + 5;   // moving leaves stay on top
      leaf.classList.remove('turning');
      void leaf.offsetWidth;               // restart the shading animation
      leaf.classList.add('turning');
      setTimeout(() => leaf.classList.remove('turning'), FLIP_MS);
    }
    cur = n;
    leaves.forEach((leaf, k) => leaf.classList.toggle('flipped', k < cur));
    bookEl.classList.toggle('open', cur > 0 && cur < leafCount);
    bookEl.classList.toggle('end', cur === leafCount);
    counter.textContent = label();
    prevBtn.disabled = cur === 0;
    nextBtn.disabled = cur === leafCount;
    clearTimeout(zTimer);
    zTimer = setTimeout(setZ, FLIP_MS * 0.5);
  }

  prevBtn.addEventListener('click', () => go(cur - 1));
  nextBtn.addEventListener('click', () => go(cur + 1));
  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(cur + 1);
    if (e.key === 'ArrowLeft') go(cur - 1);
  });

  // swipe
  let sx = null;
  bookEl.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 60) go(cur + (dx < 0 ? 1 : -1));
  });

  setZ();
  counter.textContent = label();
  loadingEl.hidden = true;
  bookEl.classList.add('ready');

  // open the cover on its own once the book scrolls into view
  new IntersectionObserver((entries, obs) => {
    if (entries[0].isIntersecting) { obs.disconnect(); setTimeout(() => go(1), 900); }
  }, { threshold: 0.6 }).observe(document.getElementById('stage'));

  // ---------- paint the pages ----------
  const SCALE = 2;
  const rendered = new Map();   // one full render per source page, reused for both halves of a spread
  async function fullRender(doc, pageNum) {
    const key = doc === coverDoc ? 'c' + pageNum : 'p' + pageNum;
    if (rendered.has(key)) return rendered.get(key);
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: SCALE });
    const c = document.createElement('canvas');
    c.width = Math.ceil(viewport.width); c.height = Math.ceil(viewport.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    rendered.set(key, c);
    return c;
  }
  async function paint(f) {
    const { doc, page, crop, spread } = f.job;
    const src = await fullRender(doc, page);
    if (spread && !src.masked) {   // erase the fold/crop ticks at the gutter, top and bottom
      const ctx = src.getContext('2d');
      ctx.fillStyle = '#fff';
      const mid = src.width / 2, w = 5 * SCALE;
      ctx.fillRect(mid - w, 0, 2 * w, 50 * SCALE);
      ctx.fillRect(mid - w, src.height - 50 * SCALE, 2 * w, 50 * SCALE);
      src.masked = true;
    }
    const cv = f.canvas;
    cv.width = PAGE_W * SCALE; cv.height = PAGE_H * SCALE;
    cv.getContext('2d').drawImage(src, crop.x * SCALE, crop.y * SCALE, crop.w * SCALE, crop.h * SCALE, 0, 0, cv.width, cv.height);
    cv.classList.add('done');
    cv.parentElement.classList.add('ready');
  }
  for (const f of faces) {
    if (f.kind === 'cover' || f.kind === 'endcover') await paint(f);
  }
  for (const f of faces) {
    if (f.job && f.kind !== 'cover' && f.kind !== 'endcover') await paint(f);
  }
})();
