# GIF Atölyesi (videotogif)

Çevrimdışı çalışan **video → GIF / WebP / MP4** düzenleyici. Tek HTML dosyası; sunucu, kurulum ve internet gerektirmez. Windows için yaklaşık 2,6 MB'lık bir `.exe` sürümü de vardır.

## Kullanım

- **Tarayıcıda:** `gif-atolyesi.html` dosyasını Chrome ile açın.
- **Windows:** `releases/GifAtolyesi.exe` dosyasına çift tıklayın. *Microsoft Edge WebView2 Runtime* gerekir (Windows 11'de ve güncel Windows 10'da hazır gelir).

## Özellikler

- **Kaynak:** video, GIF, birden çok görsel, ekran kaydı. Çözünürlük, süre ve kare hızı dosyadan okunur.
- **Tahribatsız düzenleme:** kırpma, döndürme, hız, ters / ileri-geri oynatma, kare silme-taşıma-çoğaltma, renk ve efekt, tuval. Her ayar sonradan değiştirilebilir; sınırsıza yakın geri al / yinele.
- **Katmanlar:** metin, zaman etiketi (6 stil, 7 biçim, başlangıç kaydırma), resim, ok, kutu, sansür. Görüntü üzerinde sürüklenir, görünme zamanı verilir.
- **Çıktı:** GIF, animasyonlu WebP, MP4 (H.264, sessiz), tüm kareler tek tek PNG/JPG olarak (klasöre veya ZIP). Katmanlar ve zaman etiketleri karelere de işlenir. Kareler panelinde seçilenler ayrı kaydedilebilir veya yeni bir GIF yapılabilir. Dışa aktarmadan önce örnek karelerden boyut tahmini; hedef boyuta (MB) otomatik küçültme; GIF için kayıplı sıkıştırma.
- **Bellek:** kareler sırayla işlenir, tümü RAM'e alınmaz. Kare sayısı sınırı yoktur. En büyük kenar 1920 pikseldir.

## Sınırlar

- MP4/MOV dosyaları WebCodecs ile hızlı okunur; WebM ve bölümlü MP4'ler oynatılarak okunur, bu yüzden daha yavaştır.
- AVI, WMV, FLV ve MKV'nin çoğu açılmaz. Ses hiçbir çıktıya aktarılmaz.
- GIF en fazla 50 fps destekler.

## Yapı

```
src/                       kaynak: index.html, style.css, core.js (GIF çekirdeği), engine.js (kod çözme/yazma), app.js (arayüz)
src/build.py               kaynakları tek HTML'de birleştirir
gif-atolyesi.html          derlenmiş uygulama
releases/GifAtolyesi.exe   Windows sürümü (Neutralino + WebView2)
desktop/                   exe projesi
icon/                      ikon
```

## Derleme

```bash
python3 src/build.py
cd desktop
npx @neutralinojs/neu build --release --embed-resources
cp dist/GifAtolyesi/GifAtolyesi-win_x64.exe ../releases/GifAtolyesi.exe
```

`desktop/bin/neutralino-win_x64.exe` ikonu işlenmiş hâldedir. Yenilenirse ikon `desktop/tools/set_icon.js` ile yeniden eklenir (`npm i resedit`).
