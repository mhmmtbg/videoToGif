"""src/ dosyalarını tek HTML'de birleştirir: gif-atolyesi.html ve desktop/resources/index.html"""
import base64, pathlib
S = pathlib.Path(__file__).resolve().parent; R = S.parent
rd = lambda n: (S / n).read_text(encoding='utf-8')
icon = 'data:image/png;base64,' + base64.b64encode((R / 'icon' / 'icon-96.png').read_bytes()).decode()
out = rd('index.html').replace('%%CSS%%', rd('style.css')).replace('%%JS%%', ''.join(rd(n) for n in ('core.js', 'engine.js', 'app.js'))).replace('%%ICON%%', icon) \
    .replace('%%GIFWASM%%', base64.b64encode((R / 'decoder' / 'gifenc.wasm').read_bytes()).decode()) \
    .replace('%%FFJS%%', (R / 'decoder' / 'ffdec.js').read_text(encoding='utf-8')) \
    .replace('%%FFWASM%%', base64.b64encode((R / 'decoder' / 'ffdec.wasm.gz').read_bytes()).decode())
for p in (R / 'gif-atolyesi.html', R / 'desktop' / 'resources' / 'index.html'):
    p.write_text(out, encoding='utf-8')
print('tamam', len(out) // 1024, 'KB')
