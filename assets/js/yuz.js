/* Harflerden yüz · çizici (taslak A'dan uyarlandı)
   Yüz önce küçük, görünmez bir tuvale vektör olarak çizilir (kapak, kaş, dudak, burun, yaka çizgileri kırmızı kanalda;
   iris yeşil kanalda; ten maskesi mavi kanalda). Her karakter hücresinin 2×3 bölgelik kapsama vektörü DM Mono
   işaretlerinin aynı biçimde ölçülmüş vektörleriyle karşılaştırılır ve en benzer işaret seçilir: çizgiler kenarlarını
   izleyen işaretlerle çıkar. Ten, Ali'nin iş kelimeleriyle örülü yavaş dönen bir küre; konuşurken söylenen harfler
   ağzın içine safran renkte yazılır. Yüz Ali'yi temsil eder, onun portresi değildir.

   Kullanım: const y = window.YuzCizer({ oran: 62, enAz: 4.8, enCok: 7.6, yakin: false });
             y.boyut(w, h, dpr); y.ciz(ctx, durum);   (durum alanları rehber.js içinde) */
(() => {
  'use strict';
  const BEYAZ = '#f2ede4';
  const SAFRAN = '#e8a33c';
  const DOKU = 'veri·rapor·sistem·üretim·depo·satış·maliyet·pano·analiz·otomasyon·karar·süreç·plan·kalite·';
  const ASCII = [];
  for (let k = 33; k < 127; k++) ASCII.push(String.fromCharCode(k));
  const GLIFLER = Array.from(new Set((ASCII.join('') + DOKU + 'çğıöşüÇĞİÖŞÜâîû’…·').split('')));
  const GI = new Map(GLIFLER.map((g, i) => [g, i]));
  // biçim eşleştirmede yalnız işaretler: çizgiler harf gürültüsüne dönmesin
  const ESLE = Array.from('.,:;\'"`-_=~^/\\|()<>');
  const IRIS = ['.', ':', 'o', 'O', '0', '@'];
  const BASKI = Array.from('/\\|-_=+<>:;~^');
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const SX = 6; const SY = 9; // hücre başına örnek

  // DM Mono gelmeden ölçülen vektörler yanlış olur; atlas yazı tipi yüklenince yeniden kurulur
  window.YuzCizer = (sec = {}) => {
    const oran = sec.oran || 62;
    const enAz = sec.enAz || 4.8;
    const enCok = sec.enCok || 7.6;
    const yakin = !!sec.yakin;
    let atlas = null; let W = 0; let H = 0; let dpr = 1; let kalite = 1;
    let cw = 6; let ch = 10; let cwD = 12; let chD = 20;
    let kay = null; let kc = null; let cols = 0; let rows = 0;
    let gvek = null;
    const onbellek = new Map();

    function atlasKur() {
      if (!W || !H) return;
      const S = Math.min(W, H);
      const hedefCw = clamp((S / oran) * kalite, enAz, enCok * kalite);
      cwD = Math.max(4, Math.round(hedefCw * dpr));
      const fsD = cwD / 0.6;
      chD = Math.max(7, Math.round(fsD * 1.12));
      cw = cwD / dpr; ch = chD / dpr;
      atlas = document.createElement('canvas');
      atlas.width = cwD * GLIFLER.length; atlas.height = chD * 2;
      const a = atlas.getContext('2d');
      a.font = `500 ${fsD.toFixed(2)}px "DM Mono", ui-monospace, monospace`;
      a.textAlign = 'center'; a.textBaseline = 'middle';
      [BEYAZ, SAFRAN].forEach((renk, r) => {
        a.fillStyle = renk;
        GLIFLER.forEach((g, i) => a.fillText(g, i * cwD + cwD / 2, r * chD + chD * 0.55));
      });
      cols = Math.ceil(W / cw) + 1; rows = Math.ceil(H / ch) + 1;
      kay = document.createElement('canvas');
      kay.width = cols * SX; kay.height = rows * SY;
      kc = kay.getContext('2d', { willReadFrequently: true });
      vektorKur();
    }

    // her işaretin 2×3 bölgelik mürekkep vektörü
    function vektorKur() {
      const gw = 24; const gh = 40;
      const cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.font = `500 ${(gw / 0.6).toFixed(2)}px "DM Mono", ui-monospace, monospace`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const ham = ESLE.map((c) => {
        g.clearRect(0, 0, gw, gh);
        g.fillStyle = '#fff';
        g.fillText(c, gw / 2, gh * 0.55);
        const v = g.getImageData(0, 0, gw, gh).data;
        const out = [0, 0, 0, 0, 0, 0];
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
          const b = (x < gw / 2 ? 0 : 1) + 2 * Math.min(2, Math.floor((y / gh) * 3));
          out[b] += v[(y * gw + x) * 4 + 3] / 255;
        }
        const alan = (gw / 2) * (gh / 3);
        return out.map((o) => o / alan);
      });
      const enb = [0, 0, 0, 0, 0, 0];
      ham.forEach((v) => v.forEach((x, i) => { enb[i] = Math.max(enb[i], x); }));
      gvek = ham.map((v) => v.map((x, i) => x / (enb[i] || 1)));
      onbellek.clear();
    }

    function enYakin(v) {
      let m = 0; for (let i = 0; i < 6; i++) m = Math.max(m, v[i]);
      if (m <= 0) return null;
      const q = [0, 0, 0, 0, 0, 0];
      let anahtar = 0;
      for (let i = 0; i < 6; i++) {
        const x = Math.pow(v[i] / m, 1.7) * Math.min(1, m * 1.25);
        const k = Math.min(15, Math.round(x * 15));
        q[i] = k / 15; anahtar = anahtar * 16 + k;
      }
      const o = onbellek.get(anahtar);
      if (o !== undefined) return o;
      let en = Infinity; let s = null;
      for (let j = 0; j < gvek.length; j++) {
        const gv = gvek[j]; let t = 0;
        for (let i = 0; i < 6; i++) { const f = gv[i] - q[i]; t += f * f; }
        if (t < en) { en = t; s = ESLE[j]; }
      }
      let top = 0; for (let i = 0; i < 6; i++) top += q[i];
      if (top < 0.18) s = null;
      onbellek.set(anahtar, s);
      return s;
    }

    const kuyruk = [];
    const r6 = [0, 0, 0, 0, 0, 0]; const g6 = [0, 0, 0, 0, 0, 0];
    const hash = (q, r) => { const s = Math.sin(q * 127.1 + r * 311.7) * 43758.5453; return s - Math.floor(s); };

    function egri(c, f, x0, x1, y0, n = 24) {
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = -1 + (2 * i) / n;
        const x = lerp(x0, x1, (u + 1) / 2);
        if (i) c.lineTo(x, y0 + f(u)); else c.moveTo(x, y0 + f(u));
      }
    }

    function ciz(c, d) {
      if (!atlas || !gvek) atlasKur();
      if (!atlas) return;
      const S = Math.min(W, H);
      const t = d.t;
      const fi = d.ifade;
      const mut = clamp(fi.mutlu, 0, 1.1); const sas = clamp(fi.saskin, -0.05, 1.1); const dus = clamp(fi.dusunceli, 0, 1.1);
      const ag = d.agiz;
      const giris = d.giris == null ? 1 : d.giris;

      const R = S * (yakin ? 0.4 : 0.33); const RY = R * 1.2;
      const hx = W * 0.5 + d.basX * S * 0.012;
      const hy = H * (yakin ? 0.53 : 0.445) + d.nefes * S * 0.004 - sas * S * 0.006;
      const yaw = d.basX * 0.62; const pitch = d.basY * 0.45;
      const yer = (lon0, lat0, cik = 1) => {
        const lo = lon0 + yaw; const la = lat0 + pitch;
        return { x: hx + R * cik * Math.sin(lo) * Math.cos(la * 0.6), y: hy + RY * Math.sin(la), fx: Math.max(0.2, Math.cos(lo)) };
      };

      const oxD = Math.round((W * dpr - cols * cwD) / 2); const oyD = Math.round((H * dpr - rows * chD) / 2);
      const ox = oxD / dpr; const oy = oyD / dpr;

      // ---------- kaynak tuval ----------
      kc.setTransform(1, 0, 0, 1, 0, 0);
      kc.globalCompositeOperation = 'source-over';
      kc.fillStyle = '#000';
      kc.fillRect(0, 0, kay.width, kay.height);
      kc.setTransform(SX / cw, 0, 0, SY / ch, -ox * SX / cw, -oy * SY / ch);
      kc.lineCap = 'round'; kc.lineJoin = 'round';

      // ten maskesi (B): baş 255, takım 110
      const omuzY = hy + RY * 1.0;
      kc.fillStyle = 'rgb(0,0,255)';
      kc.beginPath(); kc.ellipse(hx, hy, R, RY, 0, 0, Math.PI * 2); kc.fill();
      kc.fillStyle = 'rgb(0,0,110)';
      kc.beginPath();
      kc.moveTo(hx - R * 0.26, hy + RY * 0.82);
      kc.lineTo(hx + R * 0.26, hy + RY * 0.82);
      kc.lineTo(hx + R * 0.26, omuzY);
      kc.bezierCurveTo(hx + R * 0.95, omuzY + R * 0.02, hx + R * 1.45, omuzY + R * 0.2, hx + R * 1.55, H + 20);
      kc.lineTo(hx - R * 1.55, H + 20);
      kc.bezierCurveTo(hx - R * 1.45, omuzY + R * 0.2, hx - R * 0.95, omuzY + R * 0.02, hx - R * 0.26, omuzY);
      kc.closePath(); kc.fill();

      // gözler
      const gozler = [-1, 1].map((s) => {
        const p = yer(s * 0.43, -0.06 - mut * 0.03);
        const ew = R * 0.31 * p.fx * (1 + 0.08 * sas);
        const eh = R * 0.215 * (1 + 0.4 * sas);
        const happy = clamp(mut, 0, 1) * 0.96;
        const kapan = Math.max(d.kirp, happy);
        const kemer = happy / (happy + d.kirp + 1e-4);
        const dk = dus * (s < 0 ? 0.36 : 0.14);
        const bul = (k) => lerp(eh * 0.24 * k, -eh * 0.62 * k, kemer);
        const U = (u) => { const k = Math.max(0, 1 - u * u); return lerp(-eh * Math.pow(k, 0.55) + dk * eh * k, bul(k), kapan); };
        const L = (u) => { const k = Math.max(0, 1 - u * u); return lerp(eh * 0.8 * Math.pow(k, 0.7), bul(k), kapan); };
        const ir = eh * 0.74 * (1 - 0.18 * sas);
        const ix = p.x + d.bakX * ew * 0.44; const iy = p.y + d.bakY * eh * 0.34 + kapan * eh * 0.1;
        return { s, x: p.x, y: p.y, ew, eh, U, L, ir, ix, iy, kapan };
      });
      const gozYolu = (g) => {
        kc.beginPath();
        for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; const x = g.x + u * g.ew; const y = g.y + g.U(u); if (i) kc.lineTo(x, y); else kc.moveTo(x, y); }
        for (let i = 24; i >= 0; i--) { const u = -1 + i / 12; kc.lineTo(g.x + u * g.ew, g.y + g.L(u)); }
        kc.closePath();
      };

      // ağız geometrisi
      const mp = yer(0.13 * dus, 0.43);
      const yuv = Math.max(ag.yuvarlak, clamp(sas, 0, 1));
      const mw = R * 0.31 * mp.fx * clamp(0.82 + 0.26 * ag.genis - 0.36 * ag.yuvarlak + 0.24 * mut - 0.52 * sas - 0.28 * dus, 0.22, 1.4);
      const gul = R * (0.03 + 0.085 * mut - 0.022 * dus - 0.03 * sas);
      const acik = R * (0.3 * ag.acik + 0.14 * clamp(sas, 0, 1) + 0.025 * clamp(mut, 0, 1));
      const egik = R * 0.045 * dus;
      const us = 0.5 + 0.38 * (1 - yuv);
      const orta = (u) => gul * (1 - u * u) - gul * 0.55 + egik * u;
      const E = (u) => Math.pow(Math.max(0, 1 - u * u), us);
      const MU = (u) => orta(u) - acik * 0.36 * E(u);
      const ML = (u) => orta(u) + acik * 0.64 * E(u);
      const agizYolu = () => {
        kc.beginPath();
        for (let i = 0; i <= 24; i++) { const u = -1 + i / 12; const x = mp.x + u * mw; const y = mp.y + MU(u); if (i) kc.lineTo(x, y); else kc.moveTo(x, y); }
        for (let i = 24; i >= 0; i--) { const u = -1 + i / 12; kc.lineTo(mp.x + u * mw, mp.y + ML(u)); }
        kc.closePath();
      };

      // delikler: göz içi ve ağız içi tenden temizlenir
      kc.fillStyle = '#000';
      for (const g of gozler) if (g.kapan < 0.98) { gozYolu(g); kc.fill(); }
      if (acik > 1) { agizYolu(); kc.fill(); }

      // iris + bebek (G)
      kc.globalCompositeOperation = 'lighter';
      for (const g of gozler) {
        if (g.kapan > 0.97) continue;
        kc.save();
        gozYolu(g); kc.clip();
        kc.strokeStyle = 'rgb(0,170,0)'; kc.lineWidth = g.ir * 0.34;
        kc.beginPath(); kc.ellipse(g.ix, g.iy, g.ir * 0.86, g.ir * 0.8, 0, 0, Math.PI * 2); kc.stroke();
        kc.fillStyle = 'rgb(0,255,0)';
        kc.beginPath(); kc.ellipse(g.ix, g.iy, g.ir * 0.44, g.ir * 0.42, 0, 0, Math.PI * 2); kc.fill();
        kc.restore();
      }
      kc.globalCompositeOperation = 'source-over';
      kc.fillStyle = '#000';
      for (const g of gozler) {
        if (g.kapan > 0.9) continue;
        kc.beginPath(); kc.ellipse(g.ix - g.ir * 0.2, g.iy - g.ir * 0.2, g.ir * 0.14, g.ir * 0.13, 0, 0, Math.PI * 2); kc.fill();
      }

      // beyaz çizgiler (R)
      kc.globalCompositeOperation = 'lighter';
      const cizgi = (alfa, kal) => { kc.strokeStyle = `rgba(255,0,0,${alfa})`; kc.lineWidth = kal; kc.stroke(); };
      kc.beginPath(); kc.ellipse(hx, hy, R, RY, 0, 0, Math.PI * 2); cizgi(0.5, 1.3);
      for (const g of gozler) {
        egri(kc, g.U, g.x - g.ew, g.x + g.ew, g.y); cizgi(1, 2.6);
        if (g.kapan < 0.9) { egri(kc, g.L, g.x - g.ew * 0.92, g.x + g.ew * 0.92, g.y); cizgi(0.45 * (1 - g.kapan), 1.6); }
      }
      for (const s of [-1, 1]) {
        const kalk = 0.075 * sas + 0.03 * mut + (s < 0 ? 0.08 : -0.02) * dus;
        const p = yer(s * 0.43, -0.33 - kalk);
        const bw = R * 0.27 * p.fx;
        const kavis = R * (0.05 + 0.04 * sas + 0.015 * mut + (s < 0 ? 0.03 : -0.02) * dus);
        const ic = R * (-0.014 + 0.02 * sas + (s > 0 ? 0.05 : -0.01) * dus);
        egri(kc, (u) => -kavis * (1 - u * u) + ic * (-u * s) + kavis * 0.5, p.x - bw, p.x + bw, p.y);
        cizgi(1, 3.2);
      }
      {
        const p = yer(0, 0.16, 1.12);
        const yan = clamp(-yaw * 3, -1, 1) || 0.4;
        kc.beginPath();
        kc.moveTo(p.x + R * 0.01, p.y - R * 0.12);
        kc.quadraticCurveTo(p.x + R * 0.045 * Math.sign(-yan || 1), p.y + R * 0.02, p.x + R * 0.02 * yan, p.y + R * 0.07);
        kc.lineTo(p.x - R * 0.05 * yan, p.y + R * 0.08);
        cizgi(0.55, 1.6);
      }
      if (acik > 1.2) { agizYolu(); cizgi(1, 2.4); }
      else { egri(kc, orta, mp.x - mw, mp.x + mw, mp.y); cizgi(1, 2.6); }
      {
        const yakaAlt = omuzY + R * 0.42;
        kc.beginPath();
        kc.moveTo(hx - R * 0.27, omuzY - R * 0.03); kc.lineTo(hx, yakaAlt);
        kc.lineTo(hx + R * 0.27, omuzY - R * 0.03);
        cizgi(1, 2.2);
        kc.beginPath();
        kc.moveTo(hx - R * 0.3, omuzY + R * 0.02); kc.lineTo(hx - R * 0.5, omuzY + R * 0.45); kc.lineTo(hx - R * 0.08, yakaAlt + R * 0.3);
        kc.moveTo(hx + R * 0.3, omuzY + R * 0.02); kc.lineTo(hx + R * 0.5, omuzY + R * 0.45); kc.lineTo(hx + R * 0.08, yakaAlt + R * 0.3);
        cizgi(0.42, 1.3);
        kc.beginPath();
        kc.moveTo(hx - R * 0.26, omuzY); kc.bezierCurveTo(hx - R * 0.95, omuzY + R * 0.02, hx - R * 1.45, omuzY + R * 0.2, hx - R * 1.55, H + 20);
        kc.moveTo(hx + R * 0.26, omuzY); kc.bezierCurveTo(hx + R * 0.95, omuzY + R * 0.02, hx + R * 1.45, omuzY + R * 0.2, hx + R * 1.55, H + 20);
        cizgi(0.55, 1.4);
      }
      kc.globalCompositeOperation = 'source-over';

      // ---------- hücreler ----------
      const px = kc.getImageData(0, 0, kay.width, kay.height).data;
      const kw = kay.width;
      const bolgeAlan = (SX / 2) * (SY / 3) * 255;
      kuyruk.length = 0;
      const koy = (g, renk, a, q, r) => {
        const gi = GI.get(g);
        if (gi === undefined || a <= 0.01 || q < 0 || r < 0 || q >= cols || r >= rows) return;
        kuyruk.push(gi, renk, Math.min(1, a), oxD + q * cwD, oyD + r * chD);
      };

      const metin = d.konusuyor && d.metin ? d.metin.slice(0, Math.floor(d.yazilan)) : '';
      const yaziSatir = Math.floor((mp.y + (MU(0) + ML(0)) / 2 - oy) / ch);
      const yaziHucre = [];
      const abQ = Math.round((hx + R * 0.78 - ox) / cw - 0.5); const abR = Math.round((omuzY + R * 0.55 - oy) / ch - 0.5);
      const nQ = Math.round((hx + R * 1.02 - ox) / cw - 0.5); const nR = Math.round((hy - RY * 0.74 - oy) / ch - 0.5);
      const baskiKenar = 0.09;

      for (let r = 0; r < rows; r++) {
        const cy = oy + (r + 0.5) * ch;
        for (let q = 0; q < cols; q++) {
          if (r === abR && (q === abQ || q === abQ + 1)) continue;
          // açılışta yukarıdan aşağı baskı: eşiğin hemen önündeki hücreler safran baskı kafası
          let baski = 0;
          if (giris < 1) {
            const esik = (r / rows) * 0.62 + hash(q, r) * 0.38;
            if (giris < esik - baskiKenar) continue;
            if (giris < esik) baski = 1 - (esik - giris) / baskiKenar;
          }
          r6.fill(0); g6.fill(0); let bt = 0;
          const x0 = q * SX; const y0 = r * SY;
          for (let yy = 0; yy < SY; yy++) {
            const by = Math.floor((yy / SY) * 3) * 2;
            let o = ((y0 + yy) * kw + x0) * 4;
            for (let xx = 0; xx < SX; xx++, o += 4) {
              const b = by + (xx < SX / 2 ? 0 : 1);
              r6[b] += px[o]; g6[b] += px[o + 1]; bt += px[o + 2];
            }
          }
          let rm = 0; let gm = 0; let rs = 0; let gs = 0;
          for (let i = 0; i < 6; i++) { r6[i] /= bolgeAlan; g6[i] /= bolgeAlan; rm = Math.max(rm, r6[i]); gm = Math.max(gm, g6[i]); rs += r6[i]; gs += g6[i]; }
          bt /= SX * SY * 255;
          if (baski > 0) {
            if (bt > 0.25 || rm > 0.08) koy(BASKI[Math.floor(hash(q + t * 7, r) * BASKI.length)], 1, 0.25 + 0.6 * baski, q, r);
            continue;
          }

          if (gs > rs * 1.15 && gm > 0.08) {
            const ort = gs / 6;
            koy(IRIS[Math.min(IRIS.length - 1, Math.floor(ort * 6.2))], 1, 0.5 + 0.6 * ort, q, r);
            continue;
          }
          if (rm > 0.08) {
            const g = enYakin(r6);
            if (g) { koy(g, 0, 0.3 + 0.85 * rm, q, r); continue; }
          }
          if (r === yaziSatir && metin) {
            const cx = ox + (q + 0.5) * cw; const u = (cx - mp.x) / mw;
            if (Math.abs(u) < 0.92 && MU(u) < (cy - mp.y) && (cy - mp.y) < ML(u) && ML(u) - MU(u) > ch * 0.7) { yaziHucre.push(q); continue; }
          }
          if (dus > 0.05 && r === nR && (q === nQ || q === nQ + 2 || q === nQ + 4)) {
            const k = (q - nQ) / 2;
            koy('·', 1, clamp(dus, 0, 1) * (0.3 + 0.7 * Math.max(0, Math.sin(t * 4.2 - k * 0.95))), q, r);
            continue;
          }
          if (bt > 0.72) {
            const cx = ox + (q + 0.5) * cw;
            const ny = (cy - hy) / RY; const nx = (cx - hx) / R;
            const rr = Math.min(0.999, nx * nx + ny * ny);
            const nz = Math.sqrt(1 - rr);
            const lam = clamp(-0.42 * nx - 0.5 * ny + 0.76 * nz, 0, 1);
            let hale = 1;
            for (const g of gozler) { const ddx = (cx - g.x) / (g.ew * 1.45); const ddy = (cy - g.y) / (g.eh * 2.6); hale *= 1 - Math.exp(-(ddx * ddx + ddy * ddy) * 1.6); }
            { const ddx = (cx - mp.x) / (mw * 1.5 + R * 0.06); const ddy = (cy - mp.y) / (R * 0.2 + acik); hale *= 1 - Math.exp(-(ddx * ddx + ddy * ddy) * 1.6); }
            const a = (0.035 + 0.19 * lam * lam) * Math.min(1, (bt - 0.72) / 0.2) * (0.15 + 0.85 * hale);
            const lon = Math.atan2(nx, nz) + yaw; const lat = Math.asin(clamp(ny, -1, 1)) + pitch;
            const iu = Math.round(lon * (R / cw) + t * 0.5); const iv = Math.round(lat * (RY / ch));
            const n = DOKU.length;
            const g = DOKU[(((iu + iv * 23) % n) + n) % n];
            koy(g, 0, g === '·' ? a * 0.5 : a, q, r);
          } else if (bt > 0.25) {
            const g = DOKU[(q * 7 + r * 11) % DOKU.length];
            koy(g, 0, 0.05, q, r);
          }
        }
      }

      if (yaziHucre.length && metin) {
        const n = yaziHucre.length;
        const parca = metin.slice(-n);
        const bas = n - parca.length;
        for (let j = 0; j < n; j++) {
          const k = j - bas;
          if (k < 0) continue;
          let g = parca[k];
          if (g === ' ') g = '·';
          koy(GI.has(g) ? g : '·', 1, 0.4 + 0.6 * ((j + 1) / n), yaziHucre[j], yaziSatir);
        }
      }
      if (!yakin && abR < rows && giris >= 0.98) { koy('A', 1, 0.8, abQ, abR); koy('B', 1, 0.8, abQ + 1, abR); }

      c.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < kuyruk.length; i += 5) {
        c.globalAlpha = kuyruk[i + 2];
        c.drawImage(atlas, kuyruk[i] * cwD, kuyruk[i + 1] * chD, cwD, chD, kuyruk[i + 3], kuyruk[i + 4], cwD, chD);
      }
      c.globalAlpha = 1;
    }

    return {
      boyut(w, h, p) { W = w; H = h; dpr = p; atlasKur(); },
      yaziHazir() { atlasKur(); },
      // uyarlanır kalite: hücreler büyür, işlenen hücre sayısı azalır; true dönerse düşürüldü
      kaliteDusur() { if (kalite >= 1.5) return false; kalite = Math.min(1.5, kalite + 0.25); atlasKur(); return true; },
      // yüzün tuval içindeki baş merkezi (0..1), bakış hesabı için
      merkez() { return { x: 0.5, y: yakin ? 0.5 : 0.42 }; },
      ciz,
    };
  };
})();
