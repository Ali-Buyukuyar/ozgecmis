"""Harflerden yüz · seslendirme üretici (Microsoft Türkçe sinir ağı sesi: tr-TR-AhmetNeural).

Kullanım (depo kökünden):  python araclar/ses-uret.py      (yalnız değişen satırlar)
                           python araclar/ses-uret.py --hepsi

assets/js/metinler.js içindeki her satır edge-tts ile okutulur:
  assets/ses/<id>.mp3     mono MP3 (24 kHz, 48 kbps)
  assets/ses/sesler.json  süre, ağız zarfı ve kelime zamanları (balonun yazması ve ağız sesle eş gider)

Okunan metin, görünen metinden kurulur. Türkçe ses için riskli birkaç İngilizce/kısaltma sözcüğü
OKUNUS tablosuyla değiştirilir (balonda yazılan değişmez). Satırda "soz" alanı varsa (e-posta/telefon
gibi okunmayacak bilgiler) doğrudan o okunur.

Not: edge-tts metni Microsoft'un çevrimiçi okuma servisine gönderir. Yalnız sitedeki açık metinler gönderilir.
Yalnız değişen satırlar yeniden üretilir; hepsi için:  python ses-uret.py --hepsi

"""
import asyncio
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import wave

import edge_tts
import numpy as np

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # depo kökü (araclar/..)
SES = "tr-TR-AhmetNeural"
HIZ = "+0%"
KLASOR = os.path.join(KOK, "assets", "ses")
ZARF_HZ = 40

# Türkçe sesin yanlış okuyabileceği sözcükler: (görünen, okunan)
OKUNUS = [
    ("B2B", "bi tu bi"),
    ("SQL", "es kü el"),
    ("VBA", "vi bi ey"),
    (".NET", "dot net"),
    ("React", "riekt"),
    ("TypeScript", "tayp skript"),
    ("Python", "paytın"),
    ("GitHub", "git hab"),
    ("AYD Automotive", "a ye de otomotiv"),
    ("IBAKTECH", "ibaktek"),
]


def metinleri_oku():
    with open(os.path.join(KOK, "assets", "js", "metinler.js"), encoding="utf-8") as f:
        s = f.read()
    bas = s.index("{", s.index("window.METINLER"))
    son = s.rindex("}")
    return json.loads(s[bas : son + 1])


def okunus_kur(metin):
    """Görünen metinden okunacak metni kurar; okunan karakter aralıklarını görünen aralıklara eşler."""
    desen = re.compile("|".join(re.escape(a) for a, _ in sorted(OKUNUS, key=lambda x: -len(x[0]))))
    tablo = dict(OKUNUS)
    okunan = []
    esler = []  # (okunan_bas, okunan_son, gorunen_bas, gorunen_son)
    i = 0
    o = 0
    for m in desen.finditer(metin):
        if m.start() > i:
            parca = metin[i : m.start()]
            esler.append((o, o + len(parca), i, m.start(), True))
            okunan.append(parca)
            o += len(parca)
        yeni = tablo[m.group(0)]
        esler.append((o, o + len(yeni), m.start(), m.end(), False))
        okunan.append(yeni)
        o += len(yeni)
        i = m.end()
    if i < len(metin):
        esler.append((o, o + len(metin) - i, i, len(metin), True))
        okunan.append(metin[i:])
    return "".join(okunan), esler


def gorunene(okunan_konum, esler):
    for ob, osn, gb, gs, birebir in esler:
        if ob <= okunan_konum <= osn:
            if birebir:
                return gb + (okunan_konum - ob)
            return gs if okunan_konum > ob else gb
    return esler[-1][3] if esler else okunan_konum


async def oku(metin, hedef):
    c = edge_tts.Communicate(metin, SES, rate=HIZ, boundary="WordBoundary")
    ses = bytearray()
    kelimeler = []
    async for parca in c.stream():
        if parca["type"] == "audio":
            ses += parca["data"]
        elif parca["type"] == "WordBoundary":
            kelimeler.append((parca["offset"] / 1e4, parca["duration"] / 1e4, parca["text"]))
    with open(hedef, "wb") as f:
        f.write(ses)
    return kelimeler


def wav_oku(yol):
    with wave.open(yol, "rb") as w:
        n = w.getnframes()
        sr = w.getframerate()
        veri = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    return veri, sr


def zarf(veri, sr):
    adim = int(sr / ZARF_HZ)
    k = len(veri) // adim
    if k == 0:
        return ""
    rms = np.sqrt((veri[: k * adim].reshape(k, adim) ** 2).mean(1))
    tepe = np.percentile(rms, 97) + 1e-6
    v = np.clip(rms / tepe, 0, 1) ** 0.7
    return "".join(str(int(round(x * 9))) for x in v)


def kucuk(s):
    """Uzunluğu değiştirmeyen küçültme: "İ".lower() iki karakter verir ve sonraki konumları kaydırır."""
    return s.replace("İ", "i").lower()


def eslestir(kelimeler, okunan, esler, gorunen_uzunluk):
    """Her kelime sınırını görünen metindeki karakter aralığına bağlar: [baş_ms, son_ms, kar_baş, kar_son]."""
    sonuc = []
    imlec = 0
    alt = kucuk(okunan)
    for bas, sure, yazi in kelimeler:
        k = alt.find(kucuk(yazi), imlec)
        if k < 0:
            continue
        imlec = k + len(yazi)
        g0 = gorunene(k, esler)
        g1 = gorunene(k + len(yazi), esler)
        sonuc.append([round(bas), round(bas + sure), int(g0), int(max(g1, g0 + 1))])
    # kelime aralarındaki noktalama da yazılsın: her kelime bir sonrakinin başına kadar uzar
    for i in range(len(sonuc) - 1):
        sonuc[i][3] = max(sonuc[i][3], sonuc[i + 1][2])
    if sonuc:
        sonuc[-1][3] = gorunen_uzunluk
    return sonuc


def main():
    hepsi = "--hepsi" in sys.argv
    m = metinleri_oku()
    os.makedirs(KLASOR, exist_ok=True)
    yol_manifest = os.path.join(KLASOR, "sesler.json")
    eski = {}
    if os.path.exists(yol_manifest) and not hepsi:
        with open(yol_manifest, encoding="utf-8") as f:
            eski = json.load(f).get("satirlar", {})
    yeni = {"ses": SES, "zarfHz": ZARF_HZ, "satirlar": {}}
    uyarilar = []
    for s in m["satirlar"]:
        if s.get("soz"):
            okunan, esler = s["soz"], None
        else:
            okunan, esler = okunus_kur(s["metin"])
        ozet = hashlib.sha1((SES + HIZ + "|" + okunan + "|" + s["metin"]).encode("utf-8")).hexdigest()[:12]
        hedef = os.path.join(KLASOR, s["id"] + ".mp3")
        onceki = eski.get(s["id"])
        if onceki and onceki.get("ozet") == ozet and os.path.exists(hedef):
            yeni["satirlar"][s["id"]] = onceki
            continue
        for deneme in range(3):
            try:
                kelimeler = asyncio.run(oku(okunan, hedef))
                break
            except Exception as e:  # ağ hatası: tekrar dene
                if deneme == 2:
                    raise
                print("tekrar:", s["id"], e)
        with tempfile.TemporaryDirectory() as td:
            # sondaki uzun sessizliği kırp (son kelime + 0,3 sn); kelime zamanları değişmez
            if kelimeler:
                son_sn = (kelimeler[-1][0] + kelimeler[-1][1]) / 1000 + 0.3
                ham = os.path.join(td, "ham.mp3")
                shutil.move(hedef, ham)
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", ham, "-t", f"{son_sn:.3f}", "-af", "afade=t=out:st=" + f"{max(son_sn - 0.12, 0):.3f}" + ":d=0.12",
                                "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k", hedef], check=True)
            w = os.path.join(td, "k.wav")
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", hedef, "-ac", "1", "-ar", "24000", w], check=True)
            veri, sr = wav_oku(w)
        bilgi = {"sure": round(len(veri) / sr, 3), "zarf": zarf(veri, sr), "ozet": ozet, "okunan": okunan}
        if esler is not None:
            bilgi["kelimeler"] = eslestir(kelimeler, okunan, esler, len(s["metin"]))
            if len(bilgi["kelimeler"]) < len(kelimeler):
                uyarilar.append(f"{s['id']}: {len(kelimeler) - len(bilgi['kelimeler'])} kelime eşlenemedi")
        yeni["satirlar"][s["id"]] = bilgi
        harf = len(re.sub(r"\W", "", okunan))
        oran = bilgi["sure"] / max(harf, 1)
        if oran < 0.04 or oran > 0.14:
            uyarilar.append(f"{s['id']}: harf başına {oran:.3f} sn")
        print(f"{s['id']}: {bilgi['sure']} sn, {len(kelimeler)} kelime")
    for ad in os.listdir(KLASOR):
        if ad.endswith(".mp3") and ad[:-4] not in yeni["satirlar"]:
            os.remove(os.path.join(KLASOR, ad))
    with open(yol_manifest, "w", encoding="utf-8") as f:
        json.dump(yeni, f, ensure_ascii=False, separators=(",", ":"))
    toplam = sum(os.path.getsize(os.path.join(KLASOR, a)) for a in os.listdir(KLASOR))
    print(f"tamam · {len(m['satirlar'])} satır · {SES} · {toplam // 1024} KB")
    for u in uyarilar:
        print("UYARI", u)


if __name__ == "__main__":
    main()
