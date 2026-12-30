# GIF Atölyesi (videotogif)

Çevrimdışı çalışan **video → GIF / WebP / MP4** düzenleyici. Tek HTML dosyası; sunucu, kurulum ve internet gerektirmez. Windows için yaklaşık 5,5 MB'lık bir `.exe` sürümü de vardır.

## Kullanım

- **Tarayıcıda:** `gif-atolyesi.html` dosyasını Chrome ile açın.
- **Windows:** `releases/GifAtolyesi.exe` dosyasına çift tıklayın. *Microsoft Edge WebView2 Runtime* gerekir (Windows 11'de ve güncel Windows 10'da hazır gelir).

## Özellikler

- **Kaynak:** video, GIF, birden çok görsel, ekran kaydı. Çözünürlük, süre ve kare hızı dosyadan okunur.
- **Tahribatsız düzenleme:** kırpma, döndürme, hız, ters / ileri-geri oynatma, kare silme-taşıma-çoğaltma, renk ve efekt, tuval. Her ayar sonradan değiştirilebilir; sınırsıza yakın geri al / yinele.
- **Katmanlar:** metin, zaman etiketi (12 stil, 15 biçim, geri sayım, sıfır anı, gerçek saat), resim, ok, kutu, sansür. Görüntü üzerinde sürüklenir, görünme zamanı verilir.
- **Çıktı:** GIF, animasyonlu WebP, MP4 (H.264, sessiz), AVI (Motion JPEG, sessiz), tüm kareler tek tek PNG/JPG olarak (klasöre veya ZIP). Katmanlar ve zaman etiketleri karelere de işlenir. Kareler panelinde seçilenler ayrı kaydedilebilir veya yeni bir GIF yapılabilir. Dışa aktarmadan önce örnek karelerden boyut tahmini; hedef boyuta (MB) otomatik küçültme; GIF için kayıplı sıkıştırma.
- **Bellek:** kareler sırayla işlenir, tümü RAM'e alınmaz. Kare sayısı sınırı yoktur. 4K'ya (en uzun kenar 4096 piksel) kadar desteklenir.

## Desteklenen dosyalar

- **Video:** MP4, MOV, M4V, MKV, WebM, AVI (DivX, Xvid, MJPEG, DV, Cinepak, Indeo, HuffYUV, ham…), WMV, ASF, FLV, MPG, MPEG, VOB, TS, MTS, M2TS, DV, MXF, OGV, 3GP, RM, RMVB, CINE, Y4M, ham H.264/H.265 ve diğerleri
- **Hareketli görsel:** GIF, WebP, APNG, AVIF
- **Görsel:** JPG, PNG, BMP, WebP, AVIF, ICO, SVG, TIFF, PSD, JPEG 2000, PPM, PGM, DPX, PCX, EXR
- **Çıktı:** GIF, WebP, MP4, AVI (Motion JPEG), PNG/JPG kareler

Tarayıcının açamadığı dosyalar `decoder/` altındaki gömülü FFmpeg çözücüsüyle okunur; ayrıca bir şey kurmak gerekmez.

## Sınırlar

- HEIC fotoğraflar ve şifreli/DRM korumalı videolar açılmaz. Ses hiçbir çıktıya aktarılmaz.
- GIF en fazla 50 fps destekler. AVI çıktısı en fazla 2 GB olabilir.

## Yapı

```
src/                       kaynak: index.html, style.css, core.js (GIF çekirdeği), engine.js (kod çözme/yazma), app.js (arayüz)
decoder/                   FFmpeg kod çözücüsü (C sarmalayıcı, derleme betiği, derlenmiş wasm; LGPL 2.1)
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

GIF kodlayıcının hızlı döngüleri `decoder/gifenc.c` içindedir, `decoder/build-gifenc.sh` ile derlenir (clang + wasm-ld).

Kod çözücüyü yeniden derlemek gerekirse: Emscripten, FFmpeg `n7.1.6` kaynağı ve emcc ile derlenmiş zlib ile `decoder/build.sh <ffmpeg> <zlib>`.
