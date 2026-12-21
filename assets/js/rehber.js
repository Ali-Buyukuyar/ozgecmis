/* Rehber · Ali'yi temsil eden harflerden yüz
   Girişte büyük çizilir, kaydırınca sağdaki şeride (dar ekranda köşedeki yuvarlak yüze) yerleşir ve sayfayı anlatır.
   Balon yazarken ağız harfe göre biçim alır; ses açıksa (yapay ses, varsayılan kapalı) ağız canlı ses düzeyiyle,
   balon kelime zamanlarıyla eş gider. Bana sor: hazır sorular, hazır cevaplar (yapay zekâ yok).
   Tepkiler: gözler imleci (dokunmada son dokunuşu) izler, doğal göz kırpma, ifadeler, tıklayınca kısa şaşkınlık ve gülümseme,
   25 sn sessizlikte kısa bir söz. İmlecin altında hiçbir şey dağılmaz. */
(function () {
  'use strict';
  const html = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const norm = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
  const sstep = (t) => t * t * (3 - 2 * t);
  const easeIn = (p) => p * p;
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const ara = (a, b) => a + (b - a) * Math.random();
  const simdi = () => performance.now() / 1000;

  const AZ = html.classList.contains('az');
  const MET = window.METINLER || { satirlar: [], bolumler: {}, sorular: [], tepkiler: { tik: [], bos: {} } };
  const SATIR = new Map(MET.satirlar.map((s) => [s.id, s]));
  const Site = window.Site || {};
  let genis = innerWidth >= 1100;
  if (!window.YuzCizer) return;

  /* ------------------------------------------------------------------ */
  /* Öğeler                                                               */
  /* ------------------------------------------------------------------ */
  const buyukKap = $('#yuzBuyuk');
  const kucukKap = $('#yuzKucuk');
  const girisYuz = $('#girisYuz');
  const rehber = $('#rehber');
  const balon = $('#balon');
  const balonMetin = $('.balon-metin', balon);
  const balonSira = $('.balon-sira', balon);
  const cubuklar = $$('.balon-cubuk i', balon);
  const canli = $('#canli');
  const sorPanel = $('#sor');
  const perde = $('.sor-perde');
  const sesDugmeleri = $$('.ses-dugme');

  /* ------------------------------------------------------------------ */
  /* Yüz durumu (ifade, göz kırpma, bakış, ağız)                          */
  /* ------------------------------------------------------------------ */
  const IFADELER = ['notr', 'mutlu', 'dusunceli', 'saskin'];
  const Y = {
    temel: 'notr', konusIfade: null, gecici: [], geciciBas: 0,
    ag: { notr: 1, mutlu: 0, dusunceli: 0, saskin: 0 },
    hiz: { notr: 0, mutlu: 0, dusunceli: 0, saskin: 0 },
    kb: { faz: 'bekle', sonraki: simdi() + ara(1.2, 3), bas: 0, kapan: 0.1, tut: 0.03, acil: 0.18, cift: false },
    kirpZorla: null,
    gozX: 0, gozY: 0, basX: 0, basY: 0, sakX: 0, sakY: 0, sakZaman: 0, onceki: [0, 0],
    agiz: { acik: 0, yuvarlak: 0, genis: 0.5, kapali: 0 },
  };
  const D = {
    t: 0, dt: 0, bakX: 0, bakY: 0, basX: 0, basY: 0, kirp: 0, nefes: 0,
    ifade: Y.ag, agiz: Y.agiz, konusuyor: false, metin: '', yazilan: 0, giris: AZ ? 1 : 0,
  };

  function kirpBaslat(t, cift) {
    const b = Y.kb;
    b.faz = 'kirp'; b.bas = t;
    b.kapan = ara(0.09, 0.13); b.tut = ara(0.02, 0.045); b.acil = ara(0.15, 0.22);
    b.cift = cift === undefined ? Math.random() < 0.16 : cift;
  }
  function kirpGuncelle(t) {
    const b = Y.kb; let v = 0;
    if (b.faz === 'bekle' && t >= b.sonraki) kirpBaslat(t);
    if (b.faz === 'kirp') {
      const e = t - b.bas;
      if (e < 0) v = 0;
      else if (e < b.kapan) v = easeIn(e / b.kapan);
      else if (e < b.kapan + b.tut) v = 1;
      else if (e < b.kapan + b.tut + b.acil) v = 1 - easeOut((e - b.kapan - b.tut) / b.acil);
      else {
        v = 0;
        if (b.cift) { b.cift = false; kirpBaslat(t + ara(0.08, 0.14), false); }
        else { b.faz = 'bekle'; b.sonraki = t + ara(2.4, 6); }
      }
    }
    return Y.kirpZorla != null ? Math.max(Y.kirpZorla, v) : v;
  }
  function geciciKur(liste) { Y.gecici = liste; Y.geciciBas = simdi(); }
  function ifadeHedef(t) {
    while (Y.gecici.length) {
      const g = Y.gecici[0];
      if (t < Y.geciciBas + g.sure) return [g.ad, g.guc || 1];
      Y.geciciBas += g.sure; Y.gecici.shift();
    }
    if (Y.konusIfade) return Y.konusIfade;
    return [Y.temel, 1];
  }

  /* Türkçe harf → ağız biçimi (açıklık, yuvarlaklık, genişlik, kapalılık) */
  function vizem(ch) {
    const c = (ch || ' ').toLocaleLowerCase('tr');
    if (c === 'a' || c === 'â') return [1, 0, 0.62, 0];
    if (c === 'e') return [0.74, 0, 0.9, 0];
    if (c === 'ı' || c === 'i' || c === 'î') return [0.46, 0, 1, 0];
    if (c === 'o' || c === 'ö') return [0.82, 1, 0.1, 0];
    if (c === 'u' || c === 'ü' || c === 'û') return [0.55, 1, 0, 0];
    if (c === 'm' || c === 'b' || c === 'p') return [0.05, 0.25, 0.45, 1];
    if (c === 'f' || c === 'v') return [0.16, 0, 0.6, 0.6];
    if (/[\s.,;:!?…'’·-]/.test(c)) return [0, 0, 0.5, 0];
    return [0.36, 0.08, 0.58, 0];
  }

  /* ------------------------------------------------------------------ */
  /* Çiziciler: büyük (giriş) ve küçük (şerit ya da köşe)                 */
  /* ------------------------------------------------------------------ */
  function cizimKur(kap, sec) {
    const cv = $('canvas', kap);
    return { kap, cv, c: cv.getContext('2d'), cizer: window.YuzCizer(sec), w: 0, h: 0, dpr: 1, alfa: 0 };
  }
  const kucukSec = () => (genis ? { oran: 46, enAz: 3.6, enCok: 6.2 } : { oran: 19, enAz: 2.6, enCok: 4.4, yakin: true });
  const buyuk = cizimKur(buyukKap, { oran: 62, enAz: 4.6, enCok: 7.6 });
  let kucuk = cizimKur(kucukKap, kucukSec());

  function boyutla(z, w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (w === z.w && h === z.h && dpr === z.dpr) return;
    z.w = w; z.h = h; z.dpr = dpr;
    z.cv.width = Math.round(w * dpr); z.cv.height = Math.round(h * dpr);
    z.cizer.boyut(w, h, dpr);
  }
  function ciz(z) {
    z.c.setTransform(z.dpr, 0, 0, z.dpr, 0, 0);
    z.c.clearRect(0, 0, z.w, z.h);
    z.cizer.ciz(z.c, D);
  }

  /* ------------------------------------------------------------------ */
  /* Ses (yalnız açılınca yüklenir)                                       */
  /* ------------------------------------------------------------------ */
  const Ses = {
    acik: false, ctx: null, analiz: null, veri: null, kaynak: null, bas: 0, sure: 0, man: null, manSoz: null, tampon: new Map(),
    manifest() {
      if (!this.manSoz) this.manSoz = fetch('assets/ses/sesler.json').then((r) => (r.ok ? r.json() : null)).then((m) => (this.man = m)).catch(() => null);
      return this.manSoz;
    },
    async ac() {
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          this.ctx = new AC();
          this.analiz = this.ctx.createAnalyser();
          this.analiz.fftSize = 1024;
          this.analiz.smoothingTimeConstant = 0.1;
          const k = this.ctx.createGain(); k.gain.value = 0.95;
          this.analiz.connect(k); k.connect(this.ctx.destination);
          this.veri = new Float32Array(this.analiz.fftSize);
        }
        if (this.ctx.state !== 'running') await this.ctx.resume();
        this.manifest();
        return this.ctx.state === 'running';
      } catch (e) { return false; }
    },
    al(id) {
      if (!this.ctx) return Promise.resolve(null);
      if (!this.tampon.has(id)) {
        this.tampon.set(id, fetch(`assets/ses/${id}.mp3`).then((r) => { if (!r.ok) throw new Error('ses'); return r.arrayBuffer(); })
          .then((ab) => new Promise((ok, red) => this.ctx.decodeAudioData(ab, ok, red))).catch(() => null));
      }
      return this.tampon.get(id);
    },
    oynat(buf, bitince) {
      this.dur();
      const s = this.ctx.createBufferSource();
      s.buffer = buf; s.connect(this.analiz);
      s.onended = () => { if (this.kaynak === s) { this.kaynak = null; if (bitince) bitince(); } };
      s.start();
      this.kaynak = s; this.bas = this.ctx.currentTime; this.sure = buf.duration;
      if (window.__rehber) window.__rehber.olaylar.push({ id: this.sonId, t: performance.now() });
    },
    dur() {
      if (this.kaynak) { const s = this.kaynak; this.kaynak = null; try { s.onended = null; s.stop(); } catch (e) { /* yok */ } try { s.disconnect(); } catch (e) { /* yok */ } }
    },
    zaman() { return this.ctx && this.kaynak ? this.ctx.currentTime - this.bas : 0; },
    rms() {
      if (!this.analiz || !this.kaynak) return 0;
      this.analiz.getFloatTimeDomainData(this.veri);
      let t = 0; for (let i = 0; i < this.veri.length; i++) t += this.veri[i] * this.veri[i];
      return Math.sqrt(t / this.veri.length);
    },
  };

  /* ------------------------------------------------------------------ */
  /* Anlatıcı: balon, yazma, ses, ağız                                    */
  /* ------------------------------------------------------------------ */
  const B = { x: 0, y: 0, ilk: true, mod: null, olcu: null };
  const Anl = {
    kuyruk: [], i: 0, aktif: null, son: null, tur: null, bitti: null,
    durum: 'bos', yazilan: 0, hiz: 30, tut: 0, harfler: [], sesli: false, sesBitti: false, kelimeler: null,
    seviye: 0, harf: ' ', jit: 0, sonBitis: 0, gorunur: false, satirNo: 0,

    soyle(ids, tur = 'bolum', sec = {}) {
      const liste = ids.map((id) => SATIR.get(id)).filter(Boolean);
      if (!liste.length) return;
      this.kuyruk = liste; this.i = 0; this.tur = tur; this.bitti = sec.bitti || null;
      this.baslat(liste[0]);
    },
    baslat(satir) {
      Ses.dur();
      const no = ++this.satirNo;
      this.aktif = satir; this.son = satir;
      this.durum = 'bekliyor'; this.yazilan = 0; this.tut = 0; this.jit = 0; this.sesli = false; this.sesBitti = false;
      const bilgi = Ses.man && Ses.man.satirlar && Ses.man.satirlar[satir.id];
      this.kelimeler = bilgi && bilgi.kelimeler ? bilgi.kelimeler : null;
      this.metinKur(satir);
      canli.textContent = satir.metin;
      Y.konusIfade = satir.ifade ? [satir.ifade, satir.ifade === 'mutlu' ? 0.55 : 0.8] : null;
      D.metin = satir.metin;
      this.goster();
      balon.classList.remove('bitti');
      if (AZ) { this.yazilan = this.harfler.length; this.harfler.forEach((h) => h.classList.add('g')); }
      const sonra = this.kuyruk[this.i + 1];
      if (Ses.acik && Ses.ctx) {
        let karar = false;
        const zaman = setTimeout(() => { if (!karar && this.satirNo === no) { karar = true; this.hiz = 30; this.durum = 'yaziyor'; } }, 1800);
        Promise.all([Ses.manifest(), Ses.al(satir.id)]).then(([, buf]) => {
          if (karar || this.satirNo !== no) return;
          karar = true; clearTimeout(zaman);
          const b2 = Ses.man && Ses.man.satirlar && Ses.man.satirlar[satir.id];
          this.kelimeler = b2 && b2.kelimeler ? b2.kelimeler : null;
          if (buf && Ses.acik) {
            Ses.sonId = satir.id;
            Ses.oynat(buf, () => { if (this.satirNo === no) { this.sesli = false; this.sesBitti = true; } });
            this.sesli = true;
            this.hiz = this.harfler.length / Math.max(0.6, buf.duration * 0.92);
          } else this.hiz = 30;
          this.durum = 'yaziyor';
        });
        if (sonra) Ses.al(sonra.id);
      } else {
        this.hiz = genis ? 32 : 30;
        this.durum = 'yaziyor';
      }
    },
    metinKur(satir) {
      balonMetin.textContent = '';
      balonMetin.classList.remove('tamam');
      this.harfler = [];
      for (const p of satir.metin.split(/(\s+)/)) {
        if (!p) continue;
        if (/^\s+$/.test(p)) { balonMetin.appendChild(document.createTextNode(' ')); continue; }
        const k = document.createElement('span'); k.style.whiteSpace = 'nowrap';
        for (const ch of p) { const h = document.createElement('span'); h.className = 'h'; h.textContent = ch; k.appendChild(h); this.harfler.push(h); }
        balonMetin.appendChild(k);
      }
      balonSira.textContent = '';
      if (this.kuyruk.length > 1) this.kuyruk.forEach((_, i) => { const d = document.createElement('i'); if (i <= this.i) d.className = 'on'; balonSira.appendChild(d); });
      B.olcu = null;
    },
    goster() { if (this.gorunur) return; this.gorunur = true; balon.classList.add('is-acik'); },
    gizle() { if (!this.gorunur) return; this.gorunur = false; balon.classList.remove('is-acik'); },
    sonraki() {
      this.i++;
      if (this.i < this.kuyruk.length) { this.baslat(this.kuyruk[this.i]); return; }
      this.durum = 'bos'; this.aktif = null; this.sonBitis = simdi();
      Y.konusIfade = null;
      balon.classList.add('bitti');
      balonMetin.classList.add('tamam');
      const tur = this.tur; this.tur = null;
      if (!AZ && (tur === 'soru' || tur === 'bolum') && !Y.gecici.length && Y.temel === 'notr') geciciKur([{ ad: 'mutlu', sure: 1.3, guc: 0.7 }]);
      const cb = this.bitti; this.bitti = null;
      if (cb) cb(tur);
    },
    durdur() {
      Ses.dur();
      this.satirNo++;
      this.durum = 'bos'; this.aktif = null; this.kuyruk = []; this.tur = null; this.bitti = null; this.sesli = false;
      Y.konusIfade = null;
    },
    konusuyor() { return this.durum === 'yaziyor' || (this.sesli && !!Ses.kaynak); },
    bosMu() { return this.durum === 'bos'; },
    // her kare: yazma ilerler, ağız düzeyi ve söylenen harf hesaplanır
    kare(dt) {
      if (this.durum === 'yaziyor') {
        const once = Math.floor(this.yazilan);
        if (this.sesli && Ses.kaynak) {
          const ms = Ses.zaman() * 1000;
          let hedef = 0;
          if (this.kelimeler) {
            for (const k of this.kelimeler) {
              if (ms < k[0]) break;
              hedef = ms >= k[1] ? k[3] : k[2] + (k[3] - k[2]) * clamp((ms - k[0]) / Math.max(1, k[1] - k[0]), 0, 1);
            }
          } else hedef = this.harfler.length * clamp(ms / (Ses.sure * 920), 0, 1);
          this.yazilan = Math.max(this.yazilan, Math.min(this.harfler.length, hedef));
        } else if (this.sesBitti) this.yazilan = this.harfler.length;
        else this.yazilan = Math.min(this.harfler.length, this.yazilan + this.hiz * dt);
        const n = Math.floor(this.yazilan);
        for (let i = once; i < n; i++) this.harfler[i] && this.harfler[i].classList.add('g');
        if (this.yazilan >= this.harfler.length) {
          this.durum = 'tutuyor';
          const kelime = (this.aktif && this.aktif.metin.split(/\s+/).length) || 6;
          this.tut = this.sesli ? 0.7 + Math.min(1.4, kelime * 0.05) : clamp(kelime * 0.28, 1.8, 5);
        }
      } else if (this.durum === 'tutuyor') {
        if (!(this.sesli && Ses.kaynak)) this.tut -= dt;
        if (this.tut <= 0) this.sonraki();
      }
      let h = 0; let harf = ' ';
      const metin = this.aktif ? this.aktif.metin : '';
      if (this.sesli && Ses.kaynak) {
        const r = Ses.rms();
        h = clamp((r - 0.012) * 4.4, 0, 1);
        if (r < 1e-5 && Ses.man && this.aktif) {
          const z = Ses.man.satirlar[this.aktif.id];
          if (z) { const f = Ses.zaman() * Ses.man.zarfHz; const i = Math.floor(f); h = Math.pow(lerp(+z.zarf[i] || 0, +z.zarf[i + 1] || 0, f - i) / 9, 1.15); }
        }
        harf = this.aktif && this.aktif.soz ? 'a' : (metin[Math.floor(this.yazilan)] || ' ');
      } else if (this.durum === 'yaziyor' && !AZ) {
        const i = Math.floor(this.yazilan);
        harf = metin[i] || ' ';
        this.jit += dt;
        const v = vizem(harf);
        h = v[0] > 0 ? (0.55 + 0.45 * v[0]) * (0.82 + 0.18 * Math.sin(this.jit * 31 + i)) : 0.05;
      }
      this.seviye = h;
      this.harf = harf;
    },
  };

  /* ------------------------------------------------------------------ */
  /* İmleç, dokunma, bakış                                                */
  /* ------------------------------------------------------------------ */
  const FARE = { x: innerWidth * 0.5, y: innerHeight * 0.4, t: -99, tur: 'fare', ic: false };
  let sonEtkin = simdi();
  const etkin = () => { sonEtkin = simdi(); };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; FARE.x = e.clientX; FARE.y = e.clientY; FARE.t = simdi(); FARE.tur = 'fare'; FARE.ic = true; etkin(); }, { passive: true });
  addEventListener('pointerdown', (e) => { FARE.x = e.clientX; FARE.y = e.clientY; FARE.t = simdi(); FARE.tur = e.pointerType === 'touch' ? 'dokunma' : 'fare'; FARE.ic = true; etkin(); }, { passive: true });
  html.addEventListener('pointerleave', () => { if (FARE.tur === 'fare') FARE.ic = false; });
  addEventListener('blur', () => { FARE.ic = false; });
  addEventListener('scroll', etkin, { passive: true });
  addEventListener('keydown', etkin);
  const fareEtkin = (t) => FARE.ic && t - FARE.t < (FARE.tur === 'dokunma' ? 8 : 5);

  let bakHedefEl = null;
  function bakisGuncelle(t, dt, merkez) {
    let hx; let hy;
    if (fareEtkin(t)) {
      const dx = FARE.x - merkez.x; const dy = FARE.y - merkez.y; const Dd = 380;
      hx = dx / Math.hypot(dx, Dd); hy = dy / Math.hypot(dy, Dd);
    } else if (bakHedefEl && Anl.konusuyor()) {
      const r = bakHedefEl.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) {
        const dx = r.left + r.width / 2 - merkez.x; const dy = r.top + r.height * 0.45 - merkez.y; const Dd = 380;
        hx = dx / Math.hypot(dx, Dd) + Y.sakX * 0.15; hy = dy / Math.hypot(dy, Dd) + Y.sakY * 0.15;
      }
    }
    if (hx === undefined) {
      if (t >= Y.sakZaman) {
        if (Math.random() < 0.62 || Anl.konusuyor()) { Y.sakX = ara(-0.14, 0.14); Y.sakY = ara(-0.1, 0.08); }
        else { Y.sakX = ara(-0.65, 0.65); Y.sakY = ara(-0.4, 0.32); }
        Y.sakZaman = t + ara(1.1, 3.4);
      }
      hx = Y.sakX; hy = Y.sakY;
    }
    const dus = clamp(Y.ag.dusunceli, 0, 1);
    hx = lerp(hx, 0.58, dus * 0.72); hy = lerp(hy, -0.6, dus * 0.72);
    const sicrama = Math.hypot(hx - Y.onceki[0], hy - Y.onceki[1]);
    if (sicrama > 0.55 && Y.kb.faz === 'bekle' && Math.random() < 0.35) kirpBaslat(t + 0.02, false);
    Y.onceki[0] = hx; Y.onceki[1] = hy;
    Y.gozX = damp(Y.gozX, hx, 22, dt); Y.gozY = damp(Y.gozY, hy, 22, dt);
    Y.basX = damp(Y.basX, hx * 0.5, 3.4, dt); Y.basY = damp(Y.basY, hy * 0.42, 3.4, dt);
    const sal = 0.035 * Math.sin(t * 0.37) + 0.02 * Math.sin(t * 0.91);
    const salY = 0.025 * Math.sin(t * 0.53);
    D.bakX = Y.gozX; D.bakY = Y.gozY;
    D.basX = Y.basX + sal; D.basY = Y.basY + salY;
  }

  function yuzGuncelle(t, dt, merkez) {
    D.t = t; D.dt = dt;
    const [hedef, guc] = ifadeHedef(t);
    for (const ad of IFADELER) {
      const h = ad === hedef ? guc : ad === 'notr' ? 1 - guc : 0;
      if (AZ) { Y.ag[ad] = h; continue; }
      const w = ad === 'saskin' && h ? 22 : 13; const z = 0.78;
      const a = w * w * (h - Y.ag[ad]) - 2 * z * w * Y.hiz[ad];
      Y.hiz[ad] += a * dt;
      Y.ag[ad] = clamp(Y.ag[ad] + Y.hiz[ad] * dt, -0.08, 1.12);
    }
    D.kirp = AZ ? (Y.kirpZorla || 0) : kirpGuncelle(t);
    if (!AZ) bakisGuncelle(t, dt, merkez);
    D.nefes = AZ ? 0 : Math.sin(t * Math.PI * 2 * 0.19);
    const ag = Y.agiz;
    const konus = Anl.konusuyor();
    D.konusuyor = konus;
    if (konus) {
      const v = vizem(Anl.harf);
      const s = Anl.seviye;
      let acik = s * (0.28 + 0.72 * v[0]);
      if (v[3]) acik *= 1 - 0.8 * v[3];
      const yuv = v[1] * clamp(s * 2.4, 0, 1);
      if (AZ) { ag.acik = 0.25; ag.yuvarlak = 0; ag.genis = 0.5; ag.kapali = 0; }
      else {
        ag.acik = damp(ag.acik, acik, acik > ag.acik ? 34 : 17, dt);
        ag.yuvarlak = damp(ag.yuvarlak, yuv, 14, dt);
        ag.genis = damp(ag.genis, v[2], 12, dt);
        ag.kapali = damp(ag.kapali, v[3], 20, dt);
      }
      D.yazilan = Anl.yazilan;
    } else if (AZ) { ag.acik = 0; ag.yuvarlak = 0; ag.genis = 0.5; ag.kapali = 0; }
    else {
      ag.acik = damp(ag.acik, 0, 14, dt); ag.yuvarlak = damp(ag.yuvarlak, 0, 10, dt);
      ag.genis = damp(ag.genis, 0.5, 8, dt); ag.kapali = damp(ag.kapali, 0, 10, dt);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Yerleşme: girişten şeride (köşeye) uçuş ve balonun yeri              */
  /* ------------------------------------------------------------------ */
  const F = { p: 0, ilk: true };
  let dok = null;
  let sorAcik = false;
  const AV = { x: 0, y: 0 };

  function balonOlc() {
    if (!B.olcu) B.olcu = { w: balon.offsetWidth, h: balon.offsetHeight };
    return B.olcu;
  }
  function balonModu(mod) {
    if (mod === B.mod) return;
    B.mod = mod; B.ilk = true; B.olcu = null;
    const serbest = mod !== 'serit';
    balon.classList.toggle('balon--serbest', serbest);
    balon.classList.remove('kuyruk-alt', 'kuyruk-ust', 'kuyruk-sag');
    if (!serbest) {
      balon.style.transform = ''; balon.style.visibility = '';
      balon.style.removeProperty('--kuyruk-x');
      if (balon.parentElement !== rehber) rehber.insertBefore(balon, $('.rehber-dugmeler', rehber));
    } else if (balon.parentElement !== document.body) document.body.appendChild(balon);
    if (!AZ && Anl.gorunur && balon.animate) balon.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
  }

  function yerlestir(dt) {
    const vh = innerHeight; const vw = innerWidth;
    const hr = girisYuz.getBoundingClientRect();
    const Yk = scrollY;
    const hedefP = AZ ? (Yk > vh * 0.4 ? 1 : 0) : sstep(norm(Yk, vh * (genis ? 0.05 : 0.08), vh * (genis ? 0.72 : 0.55)));
    F.p = F.ilk || AZ ? hedefP : damp(F.p, hedefP, 9, dt);
    F.ilk = false;
    const p = F.p;
    const dokSimdi = p > 0.62;
    if (dokSimdi !== dok) { dok = dokSimdi; html.classList.toggle('dok', dok); }

    boyutla(buyuk, hr.width, hr.height);
    // telefonda Bana sor açıkken köşe yüzü sayfanın üst kenarına geçer
    if (!genis) {
      let ax = 0; let ay = 0;
      if (sorAcik) {
        const sr = sorPanel.getBoundingClientRect();
        ax = 16 + 37 - (vw - 14 - 37); ay = sr.top - 10 - (vh - 14 - 37);
      }
      AV.x = AZ ? ax : damp(AV.x, ax, 10, dt); AV.y = AZ ? ay : damp(AV.y, ay, 10, dt);
      const yakin = Math.abs(AV.x) < 0.5 && Math.abs(AV.y) < 0.5;
      rehber.style.translate = yakin ? '' : `${AV.x.toFixed(1)}px ${AV.y.toFixed(1)}px`;
      rehber.style.zIndex = sorAcik || !yakin ? '75' : '';
    }
    const kr = kucukKap.getBoundingClientRect();

    const e = AZ ? (p > 0.5 ? 1 : 0) : p;
    const hedefW = genis ? kr.width : kr.width * 1.9;
    const s = lerp(1, hedefW / Math.max(1, hr.width), e);
    const kx = genis ? kr.left : kr.left + kr.width / 2 - hr.width * s / 2;
    const ky = genis ? kr.top : kr.top + kr.height * 0.5 - hr.height * 0.52 * s;
    const x = lerp(hr.left, kx, e); const y = lerp(hr.top, ky, e);
    buyukKap.style.width = hr.width + 'px'; buyukKap.style.height = hr.height + 'px';
    buyukKap.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
    buyuk.alfa = AZ ? (p > 0.5 ? 0 : 1) : 1 - sstep(norm(p, genis ? 0.72 : 0.55, genis ? 0.96 : 0.85));
    kucuk.alfa = AZ ? (p > 0.5 ? 1 : 0) : sstep(norm(p, genis ? 0.66 : 0.5, genis ? 0.92 : 0.8));
    buyukKap.style.opacity = buyuk.alfa.toFixed(3);
    buyukKap.style.visibility = buyuk.alfa < 0.01 ? 'hidden' : '';
    kucuk.cv.style.opacity = kucuk.alfa.toFixed(3);
    boyutla(kucuk, kucukKap.clientWidth, kucukKap.clientHeight);

    const fr = { left: x, top: y, width: hr.width * s, height: hr.height * s };
    const merkez = buyuk.alfa >= kucuk.alfa
      ? { x: fr.left + fr.width * 0.5, y: fr.top + fr.height * 0.42, r: fr }
      : { x: kr.left + kr.width / 2, y: kr.top + kr.height * (genis ? 0.42 : 0.5), r: kr };

    const mod = buyuk.alfa > 0.5 ? 'buyuk' : genis ? 'serit' : 'kose';
    balonModu(mod);
    if (mod !== 'serit') {
      const { w: bw, h: bh } = balonOlc();
      let bx; let by; let kuyruk; let kx2 = null; let ky2 = null;
      if (mod === 'buyuk') {
        const agizX = fr.left + fr.width * 0.5;
        bx = genis ? agizX - bw * 0.18 : vw - bw - 16;
        by = fr.top + fr.height * (genis ? 0.735 : 0.72);
        bx = clamp(bx, 16, vw - bw - 16);
        by = clamp(by, 70, vh - bh - 12);
        kuyruk = 'kuyruk-ust';
        kx2 = clamp(agizX - bx, 26, bw - 26);
      } else if (sorAcik) {
        // Bana sor açıkken: sayfanın üstündeki yüzün üstünde
        const ar = kucukKap.getBoundingClientRect();
        bx = 14; by = Math.max(70, ar.top - bh - 14);
        kuyruk = 'kuyruk-alt';
        kx2 = clamp(ar.left + ar.width / 2 - bx, 26, bw - 26);
      } else {
        // köşe: yuvarlak yüzün solunda, alt kenara yaslı; okunan yeri değil ekranın altını kaplar
        const ar = kucukKap.getBoundingClientRect();
        bx = Math.max(10, ar.left - bw - 12);
        by = Math.max(70, ar.bottom - bh);
        kuyruk = 'kuyruk-sag';
        ky2 = clamp(ar.top + ar.height / 2 - by, 22, bh - 22);
      }
      if (!balon.classList.contains(kuyruk)) { balon.classList.remove('kuyruk-alt', 'kuyruk-ust', 'kuyruk-sag'); balon.classList.add(kuyruk); B.olcu = null; }
      if (kx2 != null) balon.style.setProperty('--kuyruk-x', kx2.toFixed(1) + 'px');
      if (ky2 != null) balon.style.setProperty('--kuyruk-y', ky2.toFixed(1) + 'px');
      if (B.ilk || AZ) { B.x = bx; B.y = by; B.ilk = false; } else { B.x = damp(B.x, bx, 14, dt); B.y = damp(B.y, by, 14, dt); }
      balon.style.transform = `translate3d(${B.x.toFixed(1)}px, ${B.y.toFixed(1)}px, 0)`;
      balon.style.visibility = mod === 'buyuk' && hr.bottom < 90 ? 'hidden' : '';
    }
    return merkez;
  }

  /* ------------------------------------------------------------------ */
  /* Bölüm anlatımı                                                       */
  /* ------------------------------------------------------------------ */
  const anlatEl = $$('[data-anlat]');
  const anlatilan = new Set();
  let bolumAktif = null; let bolumAday = null; let adayT = 0; let bekleyen = null; let acilisBitti = false;
  function bolumBul() {
    const vh = innerHeight;
    let b = null;
    for (const el of anlatEl) {
      const r = el.getBoundingClientRect();
      if (r.top < vh * 0.6 && r.bottom > vh * 0.32) b = el;
    }
    return b;
  }
  function bakHedefi(el) { return el.matches('[data-bak]') ? el : $('[data-bak]', el); }
  function anlat(el) {
    const k = el.dataset.anlat;
    const ids = MET.bolumler[k];
    if (!ids || anlatilan.has(k)) return;
    anlatilan.add(k);
    if (Anl.tur === 'soru' && !Anl.bosMu()) { bekleyen = { el, ids }; return; }
    // konuşan cümleyi yarıda kesme: o satır bitince en son gelinen bölüme geç,
    // atlanan bölüm geri dönülünce yine anlatılabilsin
    if (Anl.tur === 'bolum' && Anl.konusuyor()) {
      if (sonrakiBolum) anlatilan.delete(sonrakiBolum.el.dataset.anlat);
      sonrakiBolum = { el, ids };
      Anl.kuyruk = Anl.kuyruk.slice(0, Anl.i + 1);
      Anl.bitti = bolumSirasi;
      return;
    }
    bakHedefEl = bakHedefi(el);
    Anl.soyle(ids, 'bolum', { bitti: bekleyeniCal });
  }
  let sonrakiBolum = null;
  function bolumSirasi() {
    if (!sonrakiBolum) { bekleyeniCal(); return; }
    const { el, ids } = sonrakiBolum; sonrakiBolum = null;
    bakHedefEl = bakHedefi(el);
    Anl.soyle(ids, 'bolum', { bitti: bekleyeniCal });
  }
  function bekleyeniCal() {
    if (!bekleyen) return;
    const { el, ids } = bekleyen; bekleyen = null;
    if (el === bolumAktif) { bakHedefEl = bakHedefi(el); Anl.soyle(ids, 'bolum'); }
  }

  /* ------------------------------------------------------------------ */
  /* Bana sor                                                             */
  /* ------------------------------------------------------------------ */
  const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
  const sorListe = $('#sorular');
  MET.sorular.forEach((q, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'soru'; b.dataset.soru = q.id; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="soru-no" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="soru-metin"></span><span class="soru-ok">${OK}</span>`;
    $('.soru-metin', b).textContent = q.soru;
    b.addEventListener('click', () => soruSor(q.id));
    li.appendChild(b); sorListe.appendChild(li);
  });
  function soruSor(id) {
    const q = MET.sorular.find((s) => s.id === id);
    if (!q) return;
    $$('.soru').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.soru === id)));
    bekleyen = null;
    if (sonrakiBolum) { anlatilan.delete(sonrakiBolum.el.dataset.anlat); sonrakiBolum = null; }
    Anl.durdur();
    bakHedefEl = id === 'ulas' ? $('.eposta') : null;
    if (!AZ) geciciKur([{ ad: 'dusunceli', sure: 0.5, guc: 0.8 }]);
    const no = Anl.satirNo;
    setTimeout(() => {
      if (Anl.satirNo !== no) return;
      Anl.soyle(q.cevap, 'soru', { bitti: () => { $$('.soru').forEach((b) => b.setAttribute('aria-pressed', 'false')); bekleyeniCal(); } });
    }, AZ ? 0 : 420);
  }
  let sorAcan = null;
  function sorAc(e) {
    if (sorAcik) { sorKapat(); return; }
    sorAcik = true;
    sorAcan = e && e.currentTarget;
    if (Site.menuKur) Site.menuKur(false);
    sorPanel.hidden = false; perde.hidden = false;
    html.classList.add('sor-acik');
    $$('[data-sor-ac]').forEach((b) => b.setAttribute('aria-expanded', 'true'));
    if (!genis && Site.lenis) Site.lenis.stop();
    if (!AZ && sorPanel.animate) {
      sorPanel.animate(genis ? [{ opacity: 0, transform: 'translateY(14px) scale(0.985)' }, { opacity: 1, transform: 'none' }] : [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: genis ? 420 : 520, easing: 'cubic-bezier(.16,1,.3,1)' });
      $$('.soru', sorPanel).forEach((b, i) => b.animate([{ opacity: 0, transform: 'translateX(18px)' }, { opacity: 1, transform: 'none' }], { duration: 640, delay: 80 + i * 45, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
      if (!genis && perde.animate) perde.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    }
    setTimeout(() => { const b = $('.soru', sorPanel); if (b) b.focus({ preventScroll: true }); }, 60);
    if (acilisBitti && (Anl.bosMu() || Anl.tur === 'bolum' || Anl.tur === 'tepki')) { Anl.durdur(); bakHedefEl = null; Anl.soyle(['sor-giris'], 'tepki'); }
  }
  function sorKapat() {
    if (!sorAcik) return;
    sorAcik = false;
    html.classList.remove('sor-acik');
    $$('[data-sor-ac]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (Site.lenis) Site.lenis.start();
    const bitir = () => { if (!sorAcik) { sorPanel.hidden = true; perde.hidden = true; sorPanel.style.translate = ''; } };
    if (!AZ && sorPanel.animate) {
      const a = sorPanel.animate(genis ? [{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px)' }] : [{ transform: 'none' }, { transform: 'translateY(105%)' }], { duration: genis ? 220 : 360, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
      a.onfinish = () => { a.cancel(); bitir(); };
    } else bitir();
    if (sorAcan && sorAcan.focus && sorAcan.isConnected) sorAcan.focus({ preventScroll: true });
  }
  $$('[data-sor-ac]').forEach((b) => b.addEventListener('click', sorAc));
  $$('[data-sor-kapat]').forEach((b) => b.addEventListener('click', sorKapat));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sorAcik) sorKapat(); });
  (() => {
    let y0 = null; let dy = 0;
    [$('.sor-tutamak', sorPanel), $('.sor-ust', sorPanel)].forEach((el) => {
      el.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
      el.addEventListener('touchmove', (e) => { if (y0 === null || genis) return; dy = Math.max(0, e.touches[0].clientY - y0); sorPanel.style.translate = `0 ${dy}px`; }, { passive: true });
      el.addEventListener('touchend', () => { if (y0 === null) return; y0 = null; if (dy > 80) sorKapat(); else sorPanel.style.translate = ''; });
    });
  })();

  /* ------------------------------------------------------------------ */
  /* Tepkiler                                                             */
  /* ------------------------------------------------------------------ */
  let tikI = 0; let sonBos = -999;
  function tepki(soz = true) {
    if (!AZ) { geciciKur([{ ad: 'saskin', sure: 0.5 }, { ad: 'mutlu', sure: 1.4, guc: 0.85 }]); kirpBaslat(simdi() + 0.42, false); }
    if (!soz || !acilisBitti) return;
    if (Anl.tur === 'soru' && !Anl.bosMu()) return;
    const liste = MET.tepkiler.tik;
    if (liste.length) { Anl.durdur(); bakHedefEl = null; Anl.soyle([liste[tikI++ % liste.length]], 'tepki', { bitti: bekleyeniCal }); }
  }
  buyukKap.addEventListener('click', () => tepki(true));
  kucukKap.addEventListener('click', (e) => {
    if (!genis) { tepki(false); sorAc(e); return; }
    tepki(true);
  });
  const etiketKur = () => kucukKap.setAttribute('aria-label', genis ? 'Rehber yüz: tıklayınca selam verir' : 'Bana sor');
  etiketKur();

  /* ------------------------------------------------------------------ */
  /* Ses düğmesi                                                          */
  /* ------------------------------------------------------------------ */
  async function sesAcKapa() {
    if (!Ses.acik) Ses.acik = await Ses.ac();
    else { Ses.acik = false; Ses.dur(); if (Anl.sesli) { Anl.sesli = false; Anl.sesBitti = true; } }
    sesDugmeleri.forEach((b) => b.setAttribute('aria-pressed', String(Ses.acik)));
    html.classList.toggle('ses-acik', Ses.acik);
    if (Ses.acik) {
      await Ses.manifest();
      const s = Anl.aktif || Anl.son;
      if (s) {
        if (!Anl.aktif) { Anl.kuyruk = [s]; Anl.i = 0; Anl.tur = 'tepki'; Anl.bitti = null; }
        Anl.baslat(s);
      }
    }
  }
  sesDugmeleri.forEach((b) => b.addEventListener('click', sesAcKapa));

  /* ------------------------------------------------------------------ */
  /* Açılış: yüz yukarıdan aşağı basılır, gözler açılır, selam            */
  /* ------------------------------------------------------------------ */
  const ACILIS = { bas: simdi(), sure: 1.55 };
  function acilisBasla() {
    if (AZ) { D.giris = 1; acilisBitti = true; bolumAktif = $('#giris'); bolumAday = bolumAktif; anlatilan.add('giris'); Anl.soyle(MET.bolumler.giris || [], 'bolum', { bitti: bekleyeniCal }); return; }
    Y.kirpZorla = 1;
    ACILIS.bas = simdi();
    setTimeout(() => { Y.kirpZorla = null; kirpBaslat(simdi() - 0.11, false); }, 1450);
    setTimeout(() => {
      acilisBitti = true; bolumAktif = $('#giris'); bolumAday = bolumAktif; anlatilan.add('giris');
      if (scrollY < innerHeight * 0.4) { geciciKur([{ ad: 'mutlu', sure: 0.9, guc: 0.6 }]); Anl.soyle(MET.bolumler.giris || [], 'bolum', { bitti: bekleyeniCal }); }
    }, 1800);
  }

  /* ------------------------------------------------------------------ */
  /* Her kare                                                             */
  /* ------------------------------------------------------------------ */
  let ftop = 0; let fsay = 0; let sonDusur = 0; let azImza = '';
  function kare(dt) {
    if (document.hidden) return;
    const t = simdi();
    if (!AZ && D.giris < 1) D.giris = clamp((t - ACILIS.bas) / ACILIS.sure, 0, 1);
    const merkez = yerlestir(dt);
    if (acilisBitti) {
      const b = bolumBul();
      if (b !== bolumAday) { bolumAday = b; adayT = t; }
      if (bolumAday && bolumAday !== bolumAktif && t - adayT > 0.55) { bolumAktif = bolumAday; anlat(bolumAktif); }
    }
    if (acilisBitti && !AZ && t - sonEtkin > 25 && t - sonBos > 60 && Anl.bosMu()) {
      sonBos = t;
      const bos = MET.tepkiler.bos || {};
      const id = sorAcik ? bos.sor : scrollY < innerHeight * 0.5 ? bos.giris : bos.genel;
      geciciKur([{ ad: 'dusunceli', sure: 0.9, guc: 0.7 }]);
      bakHedefEl = null;
      if (id) setTimeout(() => { if (Anl.bosMu()) Anl.soyle([id], 'tepki', { bitti: bekleyeniCal }); }, 700);
    }
    if (!genis && dok && !sorAcik && Anl.bosMu() && Anl.gorunur && t - Anl.sonBitis > 3.5) Anl.gizle();
    if (!Anl.bosMu() && !Anl.gorunur) Anl.goster();

    Anl.kare(dt);
    yuzGuncelle(t, dt, merkez);
    html.classList.toggle('konusuyor', D.konusuyor);
    cubuklar.forEach((c, k) => {
      const v = D.konusuyor ? clamp(0.25 + Anl.seviye * (0.9 - k * 0.15) + 0.18 * Math.sin(t * (9 + k * 3)), 0.2, 1) : 0.25;
      c.style.transform = `scaleY(${v.toFixed(3)})`;
    });

    const hr = buyukKap.getBoundingClientRect();
    const buyukGorunur = buyuk.alfa > 0.01 && hr.bottom > 0 && hr.top < innerHeight;
    const kucukGorunur = kucuk.alfa > 0.01;
    if (AZ) {
      const imza = [Math.round(D.yazilan), D.konusuyor, buyuk.w, kucuk.w, buyukGorunur, kucukGorunur].join('|');
      if (imza === azImza) return;
      azImza = imza;
    }
    if (buyukGorunur) ciz(buyuk);
    if (kucukGorunur) ciz(kucuk);

    // uyarlanır kalite: ortalama kare süresi uzunsa hücreler büyür
    if (!AZ) {
      ftop += dt; fsay++;
      if (fsay >= 90) {
        const ort = ftop / fsay;
        if (ort > 0.026 && t - sonDusur > 3 && document.visibilityState === 'visible') {
          const z = buyukGorunur ? buyuk : kucuk;
          if (z.cizer.kaliteDusur()) sonDusur = t;
        }
        ftop = 0; fsay = 0;
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Kurulum                                                              */
  /* ------------------------------------------------------------------ */
  function kur() {
    if (Site.her) Site.her(kare);
    else { let son = performance.now(); const d = (x) => { kare(Math.min(0.05, (x - son) / 1000)); son = x; requestAnimationFrame(d); }; requestAnimationFrame(d); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { buyuk.cizer.yaziHazir(); kucuk.cizer.yaziHazir(); });
    acilisBasla();
  }
  let rz = null;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      const yeni = innerWidth >= 1100;
      if (yeni !== genis) {
        genis = yeni;
        kucuk = cizimKur(kucukKap, kucukSec());
        etiketKur();
        if (sorAcik) sorKapat();
        rehber.style.translate = ''; rehber.style.zIndex = ''; AV.x = 0; AV.y = 0;
      }
      B.olcu = null; B.mod = null;
    }, 140);
  });

  window.__rehber = {
    soruSor, sorAc: () => sorAc(), sorKapat, tepki: () => tepki(true), sesAcKapa,
    durum: () => ({ p: F.p, dok, genis, ses: Ses.acik, aktif: Anl.aktif && Anl.aktif.id, tur: Anl.tur, konusuyor: D.konusuyor, yazilan: Anl.yazilan, anlatilan: [...anlatilan], sorAcik, giris: D.giris }),
    konus: (ids) => { Anl.durdur(); Anl.soyle(ids, 'tepki'); },
    ifade: (ad) => { Y.temel = ad; },
    olaylar: [],
  };
  kur();
})();
