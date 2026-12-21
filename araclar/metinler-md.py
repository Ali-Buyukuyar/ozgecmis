"""METINLER.md onay listesini assets/js/metinler.js ve assets/ses/sesler.json'dan yeniden yazar.
Kullanım (depo kökünden): python araclar/metinler-md.py"""
import importlib.util
import json
import os

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(KOK, 'assets', 'js', 'metinler.js'), encoding='utf-8').read()
m = json.loads(s[s.index('{', s.index('window.METINLER')):s.rindex('}') + 1])
yol = os.path.join(KOK, 'assets', 'ses', 'sesler.json')
man = json.load(open(yol, encoding='utf-8')) if os.path.exists(yol) else {'satirlar': {}}
SES = man.get('satirlar', {})
S = {x['id']: x for x in m['satirlar']}
IFADE = {'mutlu': 'gülümseyerek', 'dusunceli': 'düşünceli', 'saskin': 'şaşkın'}

out = []
w = out.append
w('# Harflerden yüz · konuşma metinleri (onay listesi)\n')
w('Ali, rehber yüzün söylediği her satır aşağıda, sayfadaki yerine göre sıralı. **Görünen** balonda yazan metin, '
  '**Okunan** sesli anlatımda okunan metin (yalnız farklıysa yazılı).\n')
w('Bütün bilgiler sitedeki metinlerden alındı; yeni bilgi eklenmedi. Bilgi taşımayan, yalnız ton ve kişilik veren satırlar '
  '**[ALİ ONAYLAMALI]** ile işaretli.\n')
w('**Hitap:** Ziyaretçi soruları "sen" diliyle soruyor ("Ne iş yapıyorsun?"), yüz de "sen" diye cevaplıyor. '
  '"Siz" istersen satırları ona göre çeviririm. **[ALİ ONAYLAMALI]**\n')
w('**Ses:** Microsoft\'un Türkçe erkek sinir ağı sesi `tr-TR-AhmetNeural` (edge-tts ile üretildi; metinler Microsoft\'un '
  'çevrimiçi okuma servisine gönderilir, yalnız sitedeki açık metinler). Ses varsayılan olarak kapalı; ziyaretçi "Ses" '
  'düğmesine basınca yüklenir. Balonun yazması ve ağız hareketi servisin verdiği kelime zamanlarıyla eş gider.\n')
w('**Değiştirmek için:** `assets/js/metinler.js` içindeki satırı düzelt, sonra depo kökünden `python araclar/ses-uret.py` ve '
  '`python araclar/metinler-md.py` çalıştır; yalnız değişen satırların sesi yeniden üretilir (internet gerekir).\n')
w('**Sayılar:** "43 sistem, 34\'ü 2026\'da", "en çok Python" sayfadaki projelerden hesaplanan değerlerle aynı; '
  'proje eklenip çıkınca bu satırları da güncelle.\n')


def satir(i):
    x = S[i]
    on = ' **[ALİ ONAYLAMALI]**' if x.get('onay') else ''
    bilgi = SES.get(i, {})
    d = f' · {bilgi["sure"]:.1f} sn' if bilgi.get('sure') else ''
    w(f'- `{i}`{on}{d}  ')
    w(f'  **Görünen:** {x["metin"]}  ')
    okunan = bilgi.get('okunan') or x.get('soz') or x['metin']
    if okunan.strip() != x['metin'].strip():
        w(f'  **Okunan:** {okunan}  ')
    if x.get('ifade'):
        w(f'  *Konuşurken {IFADE.get(x["ifade"], x["ifade"])}.*  ')
    w('')


YER = {
    'giris': 'Giriş (sayfa açılınca)', 'yillar': 'Yıllara göre projeler', 'profil': 'Profil', 'deneyim': 'Deneyim',
    'projeler': 'Projeler', 'merkez': 'Öne çıkan proje: FİMAK Merkez', 'merkez-moduller': "FİMAK Merkez · Merkez'in içinde",
    'gorev': 'İş-Görev Takip Sistemi', 'diger': 'Diğer uygulamalar ve raporlar', 'tezgah': 'Kişisel projeler · Tezgâh Yazılım',
    'onceki': 'Önceki projeler', 'yetkinlik': 'Yetkinlikler', 'iletisim': 'İletişim',
}
w('\n## 1. Bölüm anlatımı (kaydırınca, her bölümde bir kez)\n')
for k, ids in m['bolumler'].items():
    if k.startswith('p-'):
        baslik = '2026 projeleri · ' + S[ids[0]]['yer'].split('·')[-1].strip()
    else:
        baslik = YER.get(k, k)
    w(f'\n### {baslik}\n')
    for i in ids:
        satir(i)
w('\n## 2. Bana sor\n')
w('\n### Liste açılınca\n')
satir('sor-giris')
for q in m['sorular']:
    w(f'\n### Soru: "{q["soru"]}"\n')
    for i in q['cevap']:
        satir(i)
w('\n## 3. Tepkiler\n')
w('\n### Yüze tıklayınca (sırayla döner)\n')
for i in m['tepkiler']['tik']:
    satir(i)
w('\n### 25 saniye hiçbir şey yapılmayınca (en çok dakikada bir)\n')
for i in dict.fromkeys(m['tepkiler']['bos'].values()):
    satir(i)
w('\n## Okunuş düzeltmeleri\n')
w('Ses balonda yazan metni okur. Türkçe sesin yanlış okuyabileceği birkaç İngilizce sözcük ve kısaltma için yalnız okunan '
  'metinde şu karşılıklar kullanılıyor (`araclar/ses-uret.py` içindeki OKUNUS tablosu):\n')
_sp = importlib.util.spec_from_file_location('ses_uret', os.path.join(KOK, 'araclar', 'ses-uret.py'))
_m = importlib.util.module_from_spec(_sp)
_sp.loader.exec_module(_m)
for a, b in _m.OKUNUS:
    w(f'- {a} → {b}')
w('- e-posta adresi ve telefon → okunmuyor; balonda yazıyor, ses "burada yazıyor" diyor')
w('\nKulakla dinleyemediğim için her satırın süresi ve kelime zamanları kontrol edildi; son kulak kontrolü senin: '
  '`assets/ses/` klasöründeki mp3 dosyaları doğrudan açılabilir.')
open(os.path.join(KOK, 'araclar', 'METINLER.md'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('araclar/METINLER.md yazıldı')
