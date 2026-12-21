/* Ali Büyükuyar · sayfa katmanı
   Sayılar sayfadaki projelerden hesaplanır; başlıklar harf harf basılır; ekran görüntüleri karakterlerden netleşir;
   deneyim çizgisi kaydırmayla dolar; galeri (oklar, Esc, telefonda kaydırma ve dokunarak yakınlaştırma), menü, yazdırma.
   GSAP ve Lenis gelmezse aynı şeyler yerli kodla çalışır; hareket azaltıldıysa sayfa son hâliyle durur. */
(function () {
  'use strict';
  const html = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const AZ = html.classList.contains('az');
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const touchy = matchMedia('(pointer: coarse)').matches;
  const Site = (window.Site = window.Site || {});
  const yedekMi = () => html.classList.contains('yedek');
  const hareketYok = () => AZ || yedekMi();
  const GIZ = 'Görseldeki veriler gerçek dışı örnek veridir; gerçek değerleri yansıtmaz.';

  /* ---------------- tek saat: her kare çağrılanlar ---------------- */
  const isler = [];
  Site.her = (fn) => isler.push(fn);
  let sonT = performance.now();
  function kare(t) {
    const dt = Math.min(0.05, Math.max(0, (t - sonT) / 1000)); sonT = t;
    for (let i = 0; i < isler.length; i++) isler[i](dt, t / 1000);
  }
  if (window.gsap) { window.gsap.ticker.add(() => kare(performance.now())); window.gsap.ticker.lagSmoothing(0); }
  else { const dongu = (t) => { kare(t); requestAnimationFrame(dongu); }; requestAnimationFrame(dongu); }

  /* ---------------- yumuşak kaydırma ---------------- */
  let lenis = null;
  if (!AZ && window.Lenis) {
    try {
      lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95 });
      Site.her(() => lenis.raf(performance.now()));
      if (window.ScrollTrigger) lenis.on('scroll', window.ScrollTrigger.update);
    } catch (e) { lenis = null; }
  }
  Site.lenis = lenis;
  Site.git = (hedef) => {
    const el = typeof hedef === 'string' ? $(hedef) : hedef;
    if (!el) return;
    const ust = parseFloat(getComputedStyle(html).getPropertyValue('--ust-h')) || 72;
    if (lenis) lenis.scrollTo(el, { offset: el.id === 'giris' ? 0 : -ust, duration: 1.4, easing: (x) => 1 - Math.pow(1 - x, 4) });
    else el.scrollIntoView({ behavior: AZ ? 'auto' : 'smooth' });
  };
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2 || !$(id)) return;
    e.preventDefault();
    menuKur(false);
    Site.git(id);
    if (id === '#icerik') $(id).focus({ preventScroll: true });
  }));
  $('#icerik').setAttribute('tabindex', '-1');

  /* ---------------- sayılar: sayfadaki projelerden ---------------- */
  const projeler = $('#projeler');
  const items2026 = $$('[data-tur]', projeler);
  const arsiv = $$('.kart', projeler);
  const toplam = items2026.length + arsiv.length;
  const yillar = {};
  arsiv.forEach((k) => {
    const m = (($('.kart-ust', k) || {}).textContent || '').match(/\d{4}/);
    if (m) yillar[m[0]] = (yillar[m[0]] || 0) + 1;
  });
  yillar['2026'] = items2026.length;
  const yilListe = Object.keys(yillar).sort().map((y) => ({ y, n: yillar[y] }));
  const yMax = Math.max(...yilListe.map((d) => d.n));
  const sayiYaz = (el, n) => { if (!el) return; el.dataset.count = n; el.textContent = (el.dataset.prefix || '') + n + (el.dataset.suffix || ''); };
  sayiYaz($('#sayiToplam'), toplam);
  sayiYaz($('#sayi2026'), items2026.length);

  // yıl grafiği: her proje bir karakter; sütun yukarı doğru basılır
  $('#yilGrafik').innerHTML = yilListe.map((d, b) => {
    const son = b === yilListe.length - 1;
    const kar = Array.from({ length: d.n }, (_, i) => `<span style="--i:${i}">=</span>`).join('');
    return `<li class="yc${son ? ' yc--vurgu' : ''}" style="--b:${b}"><span class="sr-only">${d.y} yılında ${d.n} proje</span><span class="yc-n" aria-hidden="true">${d.n}</span><span class="yc-sutun" aria-hidden="true" style="--n:${d.n};--m:${yMax}">${kar}</span><span class="yc-yil" aria-hidden="true">${d.y}</span></li>`;
  }).join('');
  const yilBoy = () => {
    const g = $('#yilGrafik');
    const h = Math.max(120, g.clientHeight - 64);
    // her proje bir hücre: yüzdeki karakter hücreleri gibi üst üste dizilir
    const hc = Math.max(2, h / yMax - 2);
    $$('.yc-sutun span', g).forEach((s) => { s.style.height = hc.toFixed(2) + 'px'; });
  };
  yilBoy();

  // araçlar: her proje kullandığı her araca bir kez sayılır
  const sayac = new Map();
  [...items2026, ...arsiv].forEach((o) => {
    new Set((o.dataset.arac || '').split(',').map((s) => s.trim()).filter(Boolean)).forEach((a) => sayac.set(a, (sayac.get(a) || 0) + 1));
  });
  const araclar = [...sayac.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).slice(0, 10).map(([ad, n]) => ({ ad, n }));
  const tMax = araclar.length ? araclar[0].n : 1;
  $('#araclar').innerHTML = araclar.map((t, s) => {
    const iz = Array.from({ length: t.n }, (_, i) => `<span style="--i:${i}">/</span>`).join('');
    return `<li class="arac${s === 0 ? ' arac--ilk' : ''}" style="--s:${s}"><span class="arac-ad">${t.ad}</span><span class="arac-iz" aria-hidden="true" style="--m:${tMax}">${iz}</span><span class="arac-n">${t.n}<span class="sr-only"> proje</span></span></li>`;
  }).join('');
  $('#aracNot').textContent = `Bu sayfadaki ${toplam} projenin etiketlerinden sayıldı; her proje kullandığı her araca bir kez sayılır.`;
  const aracBoy = () => {
    $$('.arac-iz').forEach((iz) => {
      const w = iz.clientWidth;
      const g = clamp(w / tMax, 6, 19);
      $$('span', iz).forEach((s) => { s.style.display = 'inline-block'; s.style.width = g.toFixed(2) + 'px'; s.style.textAlign = 'center'; });
    });
  };
  aracBoy();

  // öne çıkan projelerin sıra numarası
  const seriProjeler = $$('.seri > .proj');
  seriProjeler.forEach((p, i) => {
    const no = document.createElement('span');
    no.className = 'proj-no';
    no.setAttribute('aria-hidden', 'true');
    no.textContent = String(i + 1).padStart(2, '0');
    const meta = $('.proj-meta', p);
    if (meta) meta.prepend(no);
  });
  $('.seri-toplam').textContent = String(seriProjeler.length).padStart(2, '0');
  Site.sayilar = { toplam, y2026: items2026.length, yillar: yilListe, araclar };

  /* ---------------- yazdırma ---------------- */
  $$('[data-print]').forEach((b) => b.addEventListener('click', () => { menuKur(false); window.print(); }));
  addEventListener('beforeprint', () => {
    Site.baskida = true;
    $$('.say').forEach((n) => { n.textContent = (n.dataset.prefix || '') + n.dataset.count + (n.dataset.suffix || ''); });
    yazBitir();
  });
  addEventListener('afterprint', () => { Site.baskida = false; });

  /* ---------------- menü (dar ekran) ---------------- */
  const menuDugme = $('.menu-dugme');
  function menuKur(acik) {
    if (acik === html.classList.contains('menu-acik')) return;
    html.classList.toggle('menu-acik', acik);
    menuDugme.setAttribute('aria-expanded', String(acik));
    $('.menu-yazi').textContent = acik ? 'Kapat' : 'Menü';
    if (lenis) acik ? lenis.stop() : lenis.start();
    if (acik && !hareketYok()) $$('#menu a').forEach((a, i) => a.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 60 + i * 55, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
  }
  Site.menuKur = menuKur;
  menuDugme.addEventListener('click', () => menuKur(!html.classList.contains('menu-acik')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && html.classList.contains('menu-acik')) { menuKur(false); menuDugme.focus(); } });
  matchMedia('(min-width: 1100px)').addEventListener('change', (m) => { if (m.matches) menuKur(false); });

  /* ---------------- başlıklar: harf harf basılır ---------------- */
  const BASKI = Array.from('/\\|-_=+<>:;~^·veriraporsistemüretimdepo');
  const yazilar = [];
  function yazHazirla(el) {
    if (el.dataset.yazHazir) return;
    el.dataset.yazHazir = '1';
    const metin = el.textContent.replace(/\s+/g, ' ').trim();
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = metin;
    const harfler = [];
    // metin düğümlerini sar, iç öğeleri (span, em) koru
    const gez = (dugum) => {
      Array.from(dugum.childNodes).forEach((c) => {
        if (c.nodeType === 3) {
          const parca = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((k) => {
            if (!k) return;
            if (/^\s+$/.test(k)) { parca.appendChild(document.createTextNode(' ')); return; }
            const kel = document.createElement('span'); kel.className = 'yz-k';
            for (const ch of k) { const h = document.createElement('span'); h.className = 'yz bekle'; h.textContent = ch; kel.appendChild(h); harfler.push(h); }
            parca.appendChild(kel);
          });
          c.replaceWith(parca);
        } else if (c.nodeType === 1 && !c.classList.contains('sr-only')) gez(c);
      });
    };
    gez(el);
    // görünen (harf harf basılan) kopya tek sarmalayıcıda yardımcı teknolojiden gizlenir; ad bir kez okunur
    const gorunen = document.createElement('span');
    gorunen.className = 'yz-kap';
    gorunen.setAttribute('aria-hidden', 'true');
    while (el.firstChild) gorunen.appendChild(el.firstChild);
    el.appendChild(gorunen);
    el.prepend(sr);
    const y = { el, harfler, bas: -1, bitti: false };
    yazilar.push(y);
    return y;
  }
  function yazBaslat(y, gecikme = 0) {
    if (!y || y.bas >= 0) return;
    y.bas = performance.now() / 1000 + gecikme;
    yazAktif = true;
  }
  let yazAktif = false;
  let yazSon = 0;
  Site.her((dt, t) => {
    if (!yazAktif) return;
    const titre = t - yazSon > 0.055;
    if (titre) yazSon = t;
    let kalan = false;
    for (const y of yazilar) {
      if (y.bas < 0 || y.bitti) continue;
      kalan = true;
      const n = y.harfler.length;
      const adim = clamp(0.9 / n, 0.016, 0.045);
      let hepsi = true;
      for (let i = 0; i < n; i++) {
        const h = y.harfler[i];
        const b = y.bas + i * adim;
        const s = b + 0.28;
        if (t < b) { hepsi = false; continue; }
        if (t < s) {
          hepsi = false;
          if (h.classList.contains('bekle')) { h.classList.remove('bekle'); h.classList.add('basiyor'); }
          if (titre) h.dataset.g = BASKI[(Math.random() * BASKI.length) | 0];
        } else if (!h.dataset.son) {
          h.dataset.son = '1';
          h.classList.remove('bekle', 'basiyor');
          h.removeAttribute('data-g');
        }
      }
      if (hepsi) y.bitti = true;
    }
    if (!kalan) yazAktif = false;
  });
  function yazBitir() {
    yazilar.forEach((y) => { y.bitti = true; y.harfler.forEach((h) => { h.classList.remove('bekle', 'basiyor'); h.removeAttribute('data-g'); }); });
  }
  Site.yazBaslat = (el, g) => yazBaslat(yazilar.find((y) => y.el === el), g);

  /* ---------------- satır satır gelen cümle ---------------- */
  function satirlaraBol(el) {
    if (el._ilk == null) el._ilk = el.innerHTML; else el.innerHTML = el._ilk;
    const kelimeler = [];
    const gez = (dugum, kap) => {
      Array.from(dugum.childNodes).forEach((c) => {
        if (c.nodeType === 3) {
          c.textContent.split(/(\s+)/).forEach((k) => { if (k && !/^\s+$/.test(k)) kelimeler.push({ k, kap }); });
        } else if (c.nodeType === 1) gez(c, c.tagName.toLowerCase());
      });
    };
    gez(el, null);
    el.innerHTML = '';
    const spanlar = kelimeler.map((w) => {
      const s = document.createElement(w.kap === 'em' ? 'em' : 'span');
      s.textContent = w.k;
      el.appendChild(s); el.appendChild(document.createTextNode(' '));
      return s;
    });
    const satirlar = [];
    let ust = null;
    spanlar.forEach((s) => { if (s.offsetTop !== ust) { satirlar.push([]); ust = s.offsetTop; } satirlar[satirlar.length - 1].push(s); });
    el.innerHTML = '';
    satirlar.forEach((satir, i) => {
      const m = document.createElement('span'); m.className = 'satir-m';
      const ic = document.createElement('span'); ic.className = 'satir-i'; ic.style.setProperty('--i', i);
      satir.forEach((s, j) => { ic.appendChild(s); if (j < satir.length - 1) ic.appendChild(document.createTextNode(' ')); });
      m.appendChild(ic); el.appendChild(m);
    });
    el.classList.add('satir-hazir');
  }

  /* ---------------- sayaçlar ---------------- */
  function say(el) {
    const v = Number(el.dataset.count);
    if (hareketYok()) { el.textContent = (el.dataset.prefix || '') + v + (el.dataset.suffix || ''); return; }
    const t0 = performance.now(); const sure = 1500;
    const adim = (t) => {
      // yazdırma başladıysa yarım kalan sayaç son değerinde durur
      const k = Site.baskida ? 1 : clamp((t - t0) / sure, 0, 1);
      el.textContent = (el.dataset.prefix || '') + Math.round(v * (1 - Math.pow(1 - k, 3))) + (el.dataset.suffix || '');
      if (k < 1) requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  }

  /* ---------------- karakterden görsele: ekran görüntüleri ---------------- */
  const RAMPA = ' .,:-=+*#%@';
  const ATLAS_KAR = Array.from(RAMPA + '/\\|_~^<>;·');
  const atlaslar = new Map();
  function atlasAl(cwD, chD) {
    const k = cwD + 'x' + chD;
    if (atlaslar.has(k)) return atlaslar.get(k);
    const a = document.createElement('canvas');
    a.width = cwD * ATLAS_KAR.length; a.height = chD * 3;
    const c = a.getContext('2d');
    c.font = `500 ${(cwD / 0.6).toFixed(2)}px "DM Mono", ui-monospace, monospace`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    ['#f2ede4', '#e8a33c', '#8f877b'].forEach((renk, r) => { c.fillStyle = renk; ATLAS_KAR.forEach((g, i) => c.fillText(g, i * cwD + cwD / 2, r * chD + chD * 0.55)); });
    const o = { a, idx: new Map(ATLAS_KAR.map((g, i) => [g, i])) };
    atlaslar.set(k, o);
    return o;
  }
  class Karakterden {
    constructor(fig) {
      this.fig = fig;
      this.img = $('img', fig);
      this.kutu = $('.ekran-cerceve', fig) || fig;
      this.durum = 'bos'; this.p = 0; this.hedef = 0; this.hiz = 1;
      this.cv = null;
    }
    olc() {
      const img = this.img;
      const W = img.offsetWidth; const H = img.offsetHeight;
      if (!W || !H) return false;
      const dpr = Math.min(2, devicePixelRatio || 1);
      const cw = W < 360 ? 5 : W < 640 ? 6 : 7;
      const ch = Math.round(cw * 1.75);
      this.W = W; this.H = H; this.dpr = dpr;
      this.cols = Math.ceil(W / cw); this.rows = Math.ceil(H / ch);
      this.cwD = Math.round(cw * dpr); this.chD = Math.round(ch * dpr);
      this.cw = cw; this.ch = ch;
      if (!this.cv) {
        this.cv = document.createElement('canvas');
        this.cv.className = 'ascii';
        this.cv.setAttribute('aria-hidden', 'true');
        (this.img.parentElement).appendChild(this.cv);
      }
      const cv = this.cv;
      cv.width = Math.round(this.cols * this.cwD); cv.height = Math.round(this.rows * this.chD);
      cv.style.right = 'auto'; cv.style.bottom = 'auto';
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      cv.style.left = img.offsetLeft + 'px'; cv.style.top = img.offsetTop + 'px';
      this.c = cv.getContext('2d');
      this.atlas = atlasAl(this.cwD, this.chD);
      return true;
    }
    ornekle() {
      const { cols, rows, W, H } = this;
      const iw = this.img.naturalWidth; const ih = this.img.naturalHeight;
      if (!iw || !ih) return false;
      const o = document.createElement('canvas'); o.width = cols; o.height = rows;
      const c = o.getContext('2d', { willReadFrequently: true });
      const s = Math.max(W / iw, H / ih);
      const dw = iw * s; const dh = ih * s;
      const dx = (W - dw) / 2; const dy = 0; // kapak, üstten hizalı (CSS ile aynı)
      c.fillStyle = '#14120f'; c.fillRect(0, 0, cols, rows);
      try {
        c.drawImage(this.img, dx * (cols / W), dy * (rows / H), dw * (cols / W), dh * (rows / H));
        const v = c.getImageData(0, 0, cols, rows).data;
        const n = cols * rows;
        this.lum = new Float32Array(n); this.doy = new Uint8Array(n); this.esik = new Float32Array(n);
        let enAz = 1; let enCok = 0;
        for (let i = 0; i < n; i++) {
          const r = v[i * 4] / 255; const g = v[i * 4 + 1] / 255; const b = v[i * 4 + 2] / 255;
          const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          this.lum[i] = l; enAz = Math.min(enAz, l); enCok = Math.max(enCok, l);
          const mx = Math.max(r, g, b); const mn = Math.min(r, g, b);
          this.doy[i] = mx - mn > 0.28 && mx > 0.3 ? 1 : 0;
        }
        const ara = Math.max(0.08, enCok - enAz);
        for (let i = 0; i < n; i++) {
          this.lum[i] = (this.lum[i] - enAz) / ara;
          const x = (i % cols) / cols; const y = Math.floor(i / cols) / rows;
          const h = Math.sin(i * 12.9898) * 43758.5453;
          this.esik[i] = x * 0.6 + y * 0.22 + (h - Math.floor(h)) * 0.18;
        }
        return true;
      } catch (e) { return false; }
    }
    // p: 0 = tamamen karakter, 1 = tamamen görsel
    ciz() {
      const { c, cols, rows, cwD, chD, atlas } = this;
      const p = this.p;
      c.clearRect(0, 0, this.cv.width, this.cv.height);
      if (p >= 1.15) return;
      const ON = 0.1;
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const i = r * cols + q;
          const e = this.esik[i];
          if (p >= e + ON) continue;
          const x = q * cwD; const y = r * chD;
          c.fillStyle = '#14120f';
          c.fillRect(x, y, cwD, chD);
          let g; let renk; let a;
          if (p >= e) {
            g = ATLAS_KAR[RAMPA.length + ((Math.random() * (ATLAS_KAR.length - RAMPA.length)) | 0)];
            renk = 1; a = 0.95;
          } else {
            const l = this.lum[i];
            const k = Math.min(RAMPA.length - 1, Math.floor(l * RAMPA.length));
            g = RAMPA[k];
            if (g === ' ') continue;
            renk = this.doy[i] ? 1 : (l < 0.35 ? 2 : 0);
            a = 0.35 + 0.6 * l;
          }
          c.globalAlpha = a;
          c.drawImage(atlas.a, atlas.idx.get(g) * cwD, renk * chD, cwD, chD, x, y, cwD, chD);
          c.globalAlpha = 1;
        }
      }
    }
    async hazirla() {
      if (this.durum !== 'bos') return;
      this.durum = 'hazirlaniyor';
      try { if (!this.img.complete) await new Promise((ok, red) => { this.img.addEventListener('load', ok, { once: true }); this.img.addEventListener('error', red, { once: true }); }); await this.img.decode(); } catch (e) { this.durum = 'yok'; return; }
      yonAyarla(this.img);
      if (!this.olc() || !this.ornekle()) { this.durum = 'yok'; this.temizle(); return; }
      this.p = 0; this.ciz();
      this.fig.classList.add('ascii-bekle');
      this.durum = 'hazir';
      if (this.bekleyenOyna) { this.bekleyenOyna = false; this.oyna(); }
    }
    oyna(sure = 1.15) {
      if (this.durum === 'hazirlaniyor' || this.durum === 'bos') { this.bekleyenOyna = true; if (this.durum === 'bos') this.hazirla(); return; }
      if (this.durum !== 'hazir') return;
      this.durum = 'oynuyor'; this.hedef = 1.15; this.hiz = 1.15 / sure;
      this.fig.classList.remove('ascii-bekle');
      aktifler.add(this);
    }
    temizle() {
      this.fig.classList.remove('ascii-bekle');
      if (this.cv) { this.cv.remove(); this.cv = null; }
    }
    // sekme değişimi: görsel karakterlere döner, yeni görsel karakterlerden gelir
    async gecis(src, alt) {
      aktifler.delete(this);
      if (this.bitince) { const b = this.bitince; this.bitince = null; b(); }
      if (hareketYok() || !this.olc() || !this.ornekle()) { this.temizle(); this.img.src = src; this.img.alt = alt; return; }
      this.fig.classList.remove('ascii-bekle');
      this.durum = 'geri'; this.p = 1.15; this.hedef = 0; this.hiz = 1.15 / 0.34;
      aktifler.add(this);
      await new Promise((ok) => { this.bitince = ok; });
      this.img.src = src; this.img.alt = alt;
      try { await this.img.decode(); } catch (e) { /* yok */ }
      yonAyarla(this.img);
      if (!this.olc() || !this.ornekle()) { this.temizle(); return; }
      this.p = 0; this.ciz();
      this.durum = 'hazir';
      this.oyna(0.75);
    }
  }
  const aktifler = new Set();
  Site.her((dt) => {
    if (!aktifler.size) return;
    for (const k of aktifler) {
      const ileri = k.hedef > 0;
      k.p += (ileri ? 1 : -1) * k.hiz * dt;
      const bitti = ileri ? k.p >= k.hedef : k.p <= 0;
      if (bitti) k.p = k.hedef;
      k.ciz();
      if (bitti) {
        aktifler.delete(k);
        if (k.hedef > 0) { k.durum = 'bitti'; k.temizle(); }
        if (k.bitince) { const b = k.bitince; k.bitince = null; b(); }
      }
    }
  });
  const karakterler = new Map();
  if (!hareketYok()) {
    $$('.ekran').forEach((fig) => {
      if (fig.classList.contains('ekran--panel') || fig.classList.contains('v-mod-ekran') || !$('img', fig)) return;
      karakterler.set(fig, new Karakterden(fig));
    });
    const yakin = new IntersectionObserver((g) => g.forEach((x) => { if (x.isIntersecting) { const k = karakterler.get(x.target); if (k) k.hazirla(); yakin.unobserve(x.target); } }), { rootMargin: '400px 0px' });
    const gorunur = new IntersectionObserver((g) => g.forEach((x) => { if (x.isIntersecting) { const k = karakterler.get(x.target); if (k) k.oyna(); gorunur.unobserve(x.target); } }), { threshold: 0.4 });
    karakterler.forEach((k, fig) => { yakin.observe(fig); gorunur.observe(fig); });
  }
  Site.karakterler = karakterler;

  /* ---------------- görünür olunca ---------------- */
  function gorunceKur() {
    const io = new IntersectionObserver((g) => g.forEach((x) => {
      if (!x.isIntersecting) return;
      const el = x.target;
      io.unobserve(el);
      if (el.matches('[data-yaz]')) Site.yazBaslat(el);
      else if (el.matches('.say')) say(el);
      else el.classList.add('gor-in');
    }), { rootMargin: '0px 0px -12% 0px' });
    $$('[data-gor], [data-satir], .yil-grafik, .araclar').forEach((el) => io.observe(el));
    $$('[data-yaz]').forEach((el) => { if (el.id !== 'ad') io.observe(el); });
    $$('.say').forEach((el) => io.observe(el));
    // aynı kaptaki kardeşler sırayla gelsin
    $$('.profil-izgara, .beceriler, .baglantilar').forEach((k) => $$('[data-gor]', k).forEach((el, i) => el.style.setProperty('--gec', (i * 0.09) + 's')));
  }

  /* ---------------- proje sekmeleri ve galeri bağlantıları ---------------- */
  const galeriAl = (el) => {
    const srcs = (el.dataset.galeri || '').split('|').filter(Boolean);
    const alts = (el.dataset.alts || '').split('|');
    return srcs.map((src, i) => ({ src, alt: alts[i] || el.dataset.baslik }));
  };
  Site.galeriAl = galeriAl;
  $$('.proj').forEach((art) => {
    art._ekran = 0;
    const fig = $('.ekran', art);
    const cer = $('button.ekran-cerceve', art);
    const liste = galeriAl(art);
    const adlar = (art.dataset.sekmeler || '').split('|').filter(Boolean);
    if (fig && adlar.length > 1 && liste.length > 1) {
      const kap = document.createElement('div');
      kap.className = 'sekmeler'; kap.setAttribute('role', 'group');
      kap.setAttribute('aria-label', `${art.dataset.baslik} ekranları`);
      adlar.forEach((ad, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sekme'; b.textContent = ad;
        b.setAttribute('aria-pressed', String(i === 0));
        b.addEventListener('click', () => ekranSec(art, i));
        kap.appendChild(b);
      });
      fig.appendChild(kap);
    }
    if (cer) cer.addEventListener('click', () => galeriAc(liste, art._ekran || 0, art.dataset.baslik, art.dataset.not));
  });
  async function ekranSec(art, i) {
    if (i === art._ekran || art._mesgul) return;
    const liste = galeriAl(art);
    const s = liste[i]; if (!s) return;
    art._mesgul = true;
    art._ekran = i;
    $$('.sekme', art).forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    const fig = $('.ekran', art);
    const img = $('.ekran-img', art);
    const cer = $('button.ekran-cerceve', art);
    if (cer) cer.setAttribute('aria-label', `Görseli büyüt: ${art.dataset.baslik}, ${$$('.sekme', art)[i].textContent}`);
    const k = karakterler.get(fig);
    try {
      if (k && !hareketYok()) await k.gecis(s.src, s.alt);
      else { img.src = s.src; img.alt = s.alt; }
    } finally { art._mesgul = false; }
  }
  // dikey (telefon, tablet) görseller çerçevede gerilmez: tam boy, ortada, cihaz köşeli
  function yonAyarla(img) {
    const cer = img && img.closest('.ekran-cerceve');
    if (!cer || !img.naturalWidth || cer.closest('.app-gorsel')) return;
    cer.classList.toggle('dik', img.naturalHeight > img.naturalWidth * 1.05);
  }
  $$('.ekran-cerceve img').forEach((img) => {
    if (img.complete) yonAyarla(img);
    img.addEventListener('load', () => yonAyarla(img));
  });
  // diğer uygulamalar: küçük görsel galeriyi açar
  $$('.app[data-galeri]').forEach((a) => {
    const b = $('.app-gorsel button', a);
    if (b) b.addEventListener('click', () => galeriAc(galeriAl(a), 0, a.dataset.baslik, a.dataset.not));
  });
  // vitrin (öne çıkan proje): görseller data-galeri sırasıyla; data-gal düğmeleri galeriyi o görselden açar
  const vitrin = $('.vitrin');
  if (vitrin) {
    $$('[data-gal]', vitrin).forEach((b) => b.addEventListener('click', () => galeriAc(galeriAl(vitrin), +b.dataset.gal, vitrin.dataset.baslik, vitrin.dataset.not)));
    const n = $('.v-tumu-n', vitrin); if (n) n.textContent = galeriAl(vitrin).length;
    const mn = $('#merkezModul'); if (mn) sayiYaz(mn, $$('.v-modul', vitrin).length);
  }
  // önceki projeler
  $$('.kart').forEach((k) => {
    const ac = () => galeriAc(galeriAl(k), 0, k.dataset.baslik, k.dataset.not);
    $('.row', k).addEventListener('click', ac);
    const th = $('.row-thumb img', k);
    if (th) th.addEventListener('click', ac);
  });

  /* ---------------- galeri: oklar, Esc, kaydırarak geç, dokunarak yakınlaştır ---------------- */
  const dlg = $('#galeri');
  const lbImg = $('#lbImg'); const lbIz = $('#lbIz'); const lbSahne = $('#lbSahne');
  const lbBaslik = $('#lbBaslik'); const lbSayac = $('#lbSayac'); const lbNot = $('#lbNot'); const lbIpucu = $('#lbIpucu');
  const onceki = $('.lb-onceki'); const sonraki = $('.lb-sonraki');
  const G = { liste: [], i: 0, baslik: '' };
  const Z = { s: 1, x: 0, y: 0 };
  const YAK = 2.4;
  const zoomUygula = (anim) => {
    lbImg.classList.toggle('is-anim', !!anim);
    lbImg.style.transform = `translate3d(${Z.x.toFixed(1)}px, ${Z.y.toFixed(1)}px, 0) scale(${Z.s})`;
    lbSahne.classList.toggle('is-zoomed', Z.s > 1);
  };
  const sinir = () => {
    const w = lbImg.offsetWidth; const h = lbImg.offsetHeight;
    const W = lbSahne.clientWidth; const H = lbSahne.clientHeight;
    return { mx: Math.max(0, (w * Z.s - Math.min(W, w)) / 2), my: Math.max(0, (h * Z.s - Math.min(H, h)) / 2) };
  };
  const zoomSifir = (anim) => { Z.s = 1; Z.x = 0; Z.y = 0; zoomUygula(anim); };
  const zoomDegis = (cx, cy) => {
    if (Z.s > 1) { zoomSifir(true); return; }
    const r = lbImg.getBoundingClientRect();
    const ox = cx - (r.left + r.width / 2); const oy = cy - (r.top + r.height / 2);
    Z.s = YAK;
    const L = sinir();
    Z.x = clamp(-ox * (YAK - 1), -L.mx, L.mx);
    Z.y = clamp(-oy * (YAK - 1), -L.my, L.my);
    zoomUygula(true);
  };
  const goster = (yon) => {
    const it = G.liste[G.i];
    zoomSifir(false);
    const degis = () => {
      lbImg.src = it.src;
      lbImg.alt = it.alt || G.baslik;
      lbSayac.textContent = G.liste.length > 1 ? `${G.i + 1} / ${G.liste.length}` : '';
      onceki.disabled = G.i === 0;
      sonraki.disabled = G.i === G.liste.length - 1;
      [G.i - 1, G.i + 1].forEach((k) => { if (G.liste[k]) { const im = new Image(); im.src = G.liste[k].src; } });
    };
    if (!yon || hareketYok() || !lbIz.animate) { degis(); lbIz.style.transform = ''; return; }
    const cik = lbIz.animate([{ transform: lbIz.style.transform || 'translate3d(0,0,0)', opacity: 1 }, { transform: `translate3d(${-yon * 18}%,0,0)`, opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    cik.onfinish = () => {
      degis();
      lbIz.style.transform = '';
      const gir = () => { cik.cancel(); lbIz.animate([{ transform: `translate3d(${yon * 18}%,0,0)`, opacity: 0 }, { transform: 'translate3d(0,0,0)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' }); };
      if (lbImg.decode) lbImg.decode().then(gir, gir); else gir();
    };
  };
  const git = (d) => { const k = G.i + d; if (k < 0 || k >= G.liste.length) { geriYay(); return; } G.i = k; goster(d); };
  const geriYay = () => {
    if (!lbIz.animate) { lbIz.style.transform = ''; return; }
    const from = lbIz.style.transform || 'translate3d(0,0,0)';
    lbIz.style.transform = '';
    lbIz.animate([{ transform: from }, { transform: 'translate3d(0,0,0)' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
  };
  let lbAcan = null;
  function galeriAc(liste, i, baslik, not) {
    if (!liste.length) return;
    lbAcan = document.activeElement;
    G.liste = liste; G.i = clamp(i || 0, 0, liste.length - 1); G.baslik = baslik;
    lbBaslik.textContent = baslik;
    // not özelliği hiç yoksa FİMAK gizlilik notu; boş bırakılmışsa (kendi açık sitesi) not yok
    lbNot.textContent = not == null ? GIZ : not;
    lbNot.hidden = !lbNot.textContent;
    const cok = liste.length > 1;
    lbIpucu.textContent = touchy ? (cok ? 'Kaydırarak geçin, dokunarak yakınlaştırın.' : 'Dokunarak yakınlaştırın.') : (cok ? 'Ok tuşlarıyla geçin, tıklayarak yakınlaştırın.' : 'Tıklayarak yakınlaştırın.');
    dlg.classList.toggle('is-tek', !cok);
    goster(0);
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    html.classList.add('galeri-acik');
    if (lenis) lenis.stop();
    if (!hareketYok() && dlg.animate) dlg.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
  Site.galeriAc = galeriAc;
  dlg.addEventListener('close', () => { html.classList.remove('galeri-acik'); zoomSifir(false); if (lenis) lenis.start(); if (lbAcan && lbAcan.focus) lbAcan.focus({ preventScroll: true }); });
  $('.lb-kapat').addEventListener('click', () => dlg.close());
  onceki.addEventListener('click', () => git(-1));
  sonraki.addEventListener('click', () => git(1));
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); git(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); git(-1); }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  let P = null;
  lbSahne.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.lb-git') || e.button > 0) return;
    P = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), zx: Z.x, zy: Z.y, oynadi: false, dx: 0 };
    try { lbSahne.setPointerCapture(e.pointerId); } catch (err) { /* yok */ }
  });
  lbSahne.addEventListener('pointermove', (e) => {
    if (!P || e.pointerId !== P.id) return;
    const dx = e.clientX - P.x0; const dy = e.clientY - P.y0;
    if (Math.hypot(dx, dy) > 7) P.oynadi = true;
    if (!P.oynadi) return;
    if (Z.s > 1) {
      const L = sinir();
      Z.x = clamp(P.zx + dx, -L.mx, L.mx); Z.y = clamp(P.zy + dy, -L.my, L.my);
      zoomUygula(false);
    } else if (G.liste.length > 1) {
      const kenar = (dx > 0 && G.i === 0) || (dx < 0 && G.i === G.liste.length - 1);
      P.dx = dx;
      lbIz.style.transform = `translate3d(${(kenar ? dx * 0.3 : dx).toFixed(1)}px,0,0)`;
    }
  });
  lbSahne.addEventListener('pointerup', (e) => {
    if (!P || e.pointerId !== P.id) return;
    const dt = performance.now() - P.t0;
    if (!P.oynadi && dt < 450) zoomDegis(e.clientX, e.clientY);
    else if (Z.s === 1 && G.liste.length > 1) { if (P.dx < -56) git(1); else if (P.dx > 56) git(-1); else geriYay(); }
    P = null;
  });
  lbSahne.addEventListener('pointercancel', () => { if (P && Z.s === 1) geriYay(); P = null; });

  /* ---------------- kaydırmaya bağlı: üst şerit, menü işareti, deneyim çizgisi, seri, vitrin ---------------- */
  const roller = $('#roller');
  const rolListe = $$('.rol', roller);
  const seri = $('#seri');
  const seriNo = $('.seri-no');
  const vSahne = $('#vSahne');
  const adimlar = $$('.v-modul');
  const modCerceve = $('.v-mod-cerceve');
  const modImg = modCerceve ? $$('img', modCerceve) : [];
  const navlar = $$('#menu a[href^="#"]').map((a) => ({ a, el: $(a.getAttribute('href')) })).filter((x) => x.el);
  const V = { mx: 0, my: 0, tmx: 0, tmy: 0 };
  if (fine && vSahne && !AZ) {
    vSahne.addEventListener('pointermove', (e) => { const r = vSahne.getBoundingClientRect(); V.tmx = (e.clientX - r.left) / r.width - 0.5; V.tmy = (e.clientY - r.top) / r.height - 0.5; });
    vSahne.addEventListener('pointerleave', () => { V.tmx = 0; V.tmy = 0; });
  }
  let kaydi = null; let sonNav = null; let sonSeri = -1; let sonAdim = 0;
  Site.her(() => {
    const vh = innerHeight;
    const k = scrollY > 24;
    if (k !== kaydi) { kaydi = k; html.classList.toggle('kaydi', k); }
    // menü işareti
    let akt = null;
    for (const n of navlar) { const r = n.el.getBoundingClientRect(); if (r.top < vh * 0.45 && r.bottom > vh * 0.2) akt = n.a; }
    if (akt !== sonNav) { navlar.forEach((n) => n.a.setAttribute('aria-current', String(n.a === akt))); sonNav = akt; }
    // deneyim çizgisi
    if (roller) {
      const r = roller.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        const p = hareketYok() ? 1 : clamp((vh * 0.6 - r.top) / r.height, 0, 1);
        roller.style.setProperty('--ilerleme', p.toFixed(4));
        rolListe.forEach((rol) => rol.classList.toggle('is-gecti', hareketYok() || rol.getBoundingClientRect().top + 20 < vh * 0.6));
      }
    }
    // seri sayacı
    if (seri) {
      const r = seri.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        let i = 0;
        seriProjeler.forEach((p, j) => { if (p.getBoundingClientRect().top < vh * 0.5) i = j; });
        if (i !== sonSeri) { sonSeri = i; seriNo.textContent = String(i + 1).padStart(2, '0'); }
        seri.style.setProperty('--seri', clamp((vh * 0.5 - r.top) / r.height, 0, 1).toFixed(4));
      }
    }
    // vitrin sahnesi
    if (vSahne) {
      const r = vSahne.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) {
        const p = hareketYok() ? 1 : clamp((vh - r.top) / (vh * 0.8), 0, 1);
        V.mx += (V.tmx - V.mx) * 0.08; V.my += (V.tmy - V.my) * 0.08;
        vSahne.style.setProperty('--p', (1 - Math.pow(1 - p, 2.2)).toFixed(4));
        vSahne.style.setProperty('--mx', V.mx.toFixed(4));
        vSahne.style.setProperty('--my', V.my.toFixed(4));
      }
    }
    // yolculuk: ekranın ortasındaki adım etkin
    if (adimlar.length) {
      let i = sonAdim;
      adimlar.forEach((a, j) => { const r = a.getBoundingClientRect(); if (r.top < vh * 0.55 && r.bottom > vh * 0.3) i = j; });
      if (i !== sonAdim) {
        sonAdim = i;
        adimlar.forEach((a, j) => a.classList.toggle('is-on', j === i));
        // modülün görseli varsa o görünür; yoksa boş çerçeve modülün adını taşır
        const g = adimlar[i].dataset.gorsel;
        modImg.forEach((im) => im.classList.toggle('is-on', im.dataset.gorsel === g));
        if (modCerceve && g != null) {
          modCerceve.dataset.gal = g;
          modCerceve.setAttribute('aria-label', 'Görseli büyüt: ' + $('h5', adimlar[i]).textContent);
        }
        if (modCerceve && modCerceve.classList.contains('ekran-cerceve--bos')) {
          modCerceve.dataset.bos = $('h5', adimlar[i]).textContent;
          if (!hareketYok() && modCerceve.animate) modCerceve.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
        }
      }
    }
  });

  /* ---------------- açılış ---------------- */
  function acilis() {
    const ad = $('#ad');
    const y = yazHazirla(ad);
    html.classList.add('acildi');
    if (hareketYok()) { yazBitir(); return; }
    yazBaslat(y, 0.35);
    const parca = (sec, gec) => { const el = $(sec); if (el && el.animate) el.animate([{ opacity: 0, transform: 'translate3d(0,18px,0)' }, { opacity: 1, transform: 'none' }], { duration: 1000, delay: gec, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }); };
    parca('.unvan', 950); parca('.giris-ozet', 1080); parca('.giris-dugmeler', 1200);
    const ust = $('.ust');
    if (ust.animate) ust.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 1300, easing: 'ease-out', fill: 'backwards' });
  }

  /* ---------------- mıknatıslı düğmeler (yalnız fare) ---------------- */
  function miknatis() {
    if (!fine || hareketYok()) return;
    $$('.dugme, .ses-dugme').forEach((el) => {
      el.classList.add('miknatis');
      el.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = el.getBoundingClientRect();
        el.style.translate = `${((e.clientX - r.left - r.width / 2) * 0.2).toFixed(1)}px ${((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1)}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = ''; });
    });
  }

  /* ---------------- kurulum ---------------- */
  function kur() {
    miknatis();
    $$('[data-yaz]').forEach((el) => { if (el.id !== 'ad') yazHazirla(el); });
    if (!hareketYok()) {
      const bol = () => $$('[data-satir]').forEach(satirlaraBol);
      if (document.fonts && document.fonts.status !== 'loaded') { $$('[data-satir]').forEach((el) => el.classList.add('satir-hazir')); Promise.race([document.fonts.ready, new Promise((ok) => setTimeout(ok, 900))]).then(bol); }
      else bol();
    }
    gorunceKur();
    acilis();
    if (hareketYok()) { yazBitir(); $$('.say').forEach((n) => say(n)); }
    window.__siteHazir = true;
  }
  // yedek durumuna düşüldüyse (CDN gecikti) başlıklar gizlenmesin
  new MutationObserver(() => { if (yedekMi()) yazBitir(); }).observe(html, { attributes: true, attributeFilter: ['class'] });

  let rz = null;
  let sonGen = innerWidth;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      yilBoy(); aracBoy();
      if (innerWidth !== sonGen && !hareketYok()) $$('[data-satir]').forEach((el) => { if (el._ilk != null) satirlaraBol(el); });
      sonGen = innerWidth;
    }, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { atlaslar.clear(); aracBoy(); });
  kur();
})();
