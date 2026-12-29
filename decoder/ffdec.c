/* GIF Atölyesi kod çözücüsü: FFmpeg üzerinde yalnızca "dosyayı aç, konuma git, sıradaki kareyi RGBA ver". */
#include <emscripten.h>
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libavutil/display.h>
#include <libavutil/imgutils.h>
#include <libavutil/pixdesc.h>
#include <libswscale/swscale.h>
#include <wasm_simd128.h>

EM_JS(int, js_read, (double pos, uint8_t *buf, int n), { return Module.readAt(pos, buf, n); });

static AVFormatContext *fc; static AVCodecContext *cc; static AVFrame *fr, *cur; static AVPacket *pk; static struct SwsContext *sw;
static double curT, nxtT; static int have, more, bad, noskip;
static AVStream *st; static int vs, eof, W, H, sfmt = -1, sw_w, sw_h; static uint8_t *out; static double size_, pos_, last, t0; static char err[256], desc[256];

static int rd(void *o, uint8_t *b, int n) { if (pos_ >= size_) return AVERROR_EOF; int r = js_read(pos_, b, n); if (r <= 0) return AVERROR_EOF; pos_ += r; return r; }
static int64_t sk(void *o, int64_t p, int w) {
  if (w & AVSEEK_SIZE) return (int64_t)size_;
  w &= ~AVSEEK_FORCE; if (w == SEEK_CUR) p += (int64_t)pos_; else if (w == SEEK_END) p += (int64_t)size_;
  if (p < 0) return AVERROR(EINVAL); pos_ = p; return p;
}
static int fail(int r, const char *w) { char e[128]; av_strerror(r, e, sizeof e); snprintf(err, sizeof err, "%s: %s", w, e); return r < 0 ? r : -1; }
static double fps_(void) { AVRational r = av_guess_frame_rate(fc, st, NULL); return r.num && r.den ? av_q2d(r) : 0; }

EMSCRIPTEN_KEEPALIVE const char *ff_err(void) { return err; }
EMSCRIPTEN_KEEPALIVE const char *ff_desc(void) { return desc; }
EMSCRIPTEN_KEEPALIVE int ff_w(void) { return W; }
EMSCRIPTEN_KEEPALIVE int ff_h(void) { return H; }
EMSCRIPTEN_KEEPALIVE double ff_fps(void) { return fps_(); }
EMSCRIPTEN_KEEPALIVE double ff_time(void) { return curT; }
EMSCRIPTEN_KEEPALIVE int ff_rot(void) {
  const AVPacketSideData *s = av_packet_side_data_get(st->codecpar->coded_side_data, st->codecpar->nb_coded_side_data, AV_PKT_DATA_DISPLAYMATRIX);
  if (!s) return 0; double a = -av_display_rotation_get((int32_t *)s->data); if (a != a) return 0; return ((int)(a / 90 + (a < 0 ? -.5 : .5)) * 90 % 360 + 360) % 360;
}
EMSCRIPTEN_KEEPALIVE double ff_dur(void) {
  double d = st->duration > 0 ? st->duration * av_q2d(st->time_base) : 0;
  if (d <= 0 && fc->duration > 0) d = fc->duration / (double)AV_TIME_BASE;
  if (d <= 0 && st->nb_frames > 0 && fps_() > 0) d = st->nb_frames / fps_();
  return d;
}
EMSCRIPTEN_KEEPALIVE double ff_frames(void) { return (double)st->nb_frames; }
EMSCRIPTEN_KEEPALIVE int ff_open(double size) {
  int r; const AVCodec *c = NULL; av_log_set_level(AV_LOG_QUIET); size_ = size; pos_ = 0;
  fc = avformat_alloc_context(); fc->pb = avio_alloc_context(av_malloc(65536), 65536, 0, NULL, rd, NULL, sk); fc->flags |= AVFMT_FLAG_CUSTOM_IO | AVFMT_FLAG_GENPTS; fc->probesize = 3000000; fc->max_analyze_duration = 1500000;
  if ((r = avformat_open_input(&fc, NULL, NULL, NULL)) < 0) return fail(r, "biçim");
  for (unsigned i = 0; i < fc->nb_streams; i++) if (fc->streams[i]->codecpar->codec_type != AVMEDIA_TYPE_VIDEO) fc->streams[i]->discard = AVDISCARD_ALL;
  if ((r = avformat_find_stream_info(fc, NULL)) < 0) return fail(r, "akış");
  if ((vs = av_find_best_stream(fc, AVMEDIA_TYPE_VIDEO, -1, -1, NULL, 0)) < 0) return fail(vs, "görüntü yok");
  for (unsigned i = 0; i < fc->nb_streams; i++) if ((int)i != vs) fc->streams[i]->discard = AVDISCARD_ALL;
  st = fc->streams[vs]; const AVCodecDescriptor *cd = avcodec_descriptor_get(st->codecpar->codec_id);
  snprintf(desc, sizeof desc, "%s|%s", fc->iformat->name, cd ? cd->name : "?");
  if (!(c = avcodec_find_decoder(st->codecpar->codec_id))) { snprintf(err, sizeof err, "codec:%s", cd ? cd->name : "?"); return -2; }
  cc = avcodec_alloc_context3(c); avcodec_parameters_to_context(cc, st->codecpar); cc->pkt_timebase = st->time_base;
  if ((r = avcodec_open2(cc, c, NULL)) < 0) return fail(r, "çözücü");
  W = cc->width; H = cc->height; AVRational a = av_guess_sample_aspect_ratio(fc, st, NULL);
  if (a.num > 0 && a.den > 0) { double q = av_q2d(a); if (q > 1.001 && q < 5) W = (int)(W * q + .5); else if (q < .999 && q > .2) H = (int)(H / q + .5); }
  if (W < 1 || H < 1) { snprintf(err, sizeof err, "boyut okunamadı"); return -3; }
  t0 = st->start_time != AV_NOPTS_VALUE ? st->start_time * av_q2d(st->time_base) : 0; last = -1;
  fr = av_frame_alloc(); cur = av_frame_alloc(); pk = av_packet_alloc(); out = av_malloc((size_t)W * H * 4 + 64); return out ? 0 : -4;
}
static int seek_(double t) {
  int r; if (t < 0) t = 0;
  /* MPEG türü akışlarda zamana göre başa dönmek ilk anahtar kareyi atlayabilir */
  if (t == 0 && (fc->iformat->flags & (AVFMT_TS_DISCONT | AVFMT_NOTIMESTAMPS | AVFMT_GENERIC_INDEX)) && !(fc->iformat->flags & AVFMT_NO_BYTE_SEEK)) r = av_seek_frame(fc, -1, 0, AVSEEK_FLAG_BYTE); else r = -1;
  if (r >= 0) ; else if (t == 0) { r = av_seek_frame(fc, vs, st->start_time != AV_NOPTS_VALUE ? st->start_time : 0, AVSEEK_FLAG_BACKWARD); if (r < 0) r = av_seek_frame(fc, -1, 0, AVSEEK_FLAG_BYTE); }
  else r = av_seek_frame(fc, vs, (int64_t)((t + t0) / av_q2d(st->time_base)), AVSEEK_FLAG_BACKWARD);
  if (r < 0) return r; avcodec_flush_buffers(cc); eof = 0; last = t == 0 ? -1 : -2; return 0;
}
/* 1: kare hazır, 0: son */
static int next_(void) {
  for (;;) {
    int r = avcodec_receive_frame(cc, fr);
    if (!r) {
      double f = fps_(); int64_t p = fr->best_effort_timestamp; if (p == AV_NOPTS_VALUE && last == -2) bad = 1;
      if (p == AV_NOPTS_VALUE && !eof && last > 0) noskip = 1;   /* zamanı sayarak bulunan akışta kare atlanamaz */
      double t = p != AV_NOPTS_VALUE ? p * av_q2d(st->time_base) - t0 : last >= 0 ? last + 1 / (f > 0 ? f : 25) : 0;
      if (t < 0 && last == -1) t = 0;
      if (last >= 0 && t <= last) t = last + (f > 0 ? .5 / f : .02); last = t; return 1;
    }
    if (r == AVERROR_EOF || eof > 1) return 0;
    if (eof) { eof = 2; if (r != AVERROR(EAGAIN)) return 0; continue; }
    while ((r = av_read_frame(fc, pk)) >= 0 && pk->stream_index != vs) av_packet_unref(pk);
    if (r < 0) { eof = 1; avcodec_send_packet(cc, NULL); continue; }
    avcodec_send_packet(cc, pk); av_packet_unref(pk);   /* bozuk paketler atlanır */
  }
}
/* Şu anki konumla t arasında anahtar kare varsa atlamak kazandırır; dizin yoksa atla. */
static int keyAfter(double t) {
  if (avformat_index_get_entries_count(st) < 2) return 1; const AVIndexEntry *e = avformat_index_get_entry_from_timestamp(st, (int64_t)((t + t0) / av_q2d(st->time_base)), AVSEEK_FLAG_BACKWARD);
  return !e || e->timestamp * av_q2d(st->time_base) - t0 > nxtT + .001;
}
static void step(void) { av_frame_unref(cur); av_frame_move_ref(cur, fr); curT = nxtT; have = 1; more = next_(); if (more) nxtT = last; }
static int restart(double t) { have = more = 0; av_frame_unref(fr); if (seek_(t) < 0) return 0; if (!(more = next_())) return 0; nxtT = last; step(); return 1; }
/* t anında ekranda olan kareyi hazırlar (zamanı t'den büyük olmayan son kare).
   budget: bir çağrıda en çok kaç kare çözüleceği. 1 hazır, 2 devam et (yeniden çağır), 0 hata. */
EMSCRIPTEN_KEEPALIVE int ff_at(double t, int budget) {
  static double pend = -1; int same = pend == t; pend = -1;   /* yarım kalan istek: yeniden atlama yapılmaz */
  const double E = .0015; double f = fps_(), far = (8 + 2 * cc->has_b_frames) / (f > 0 ? f : 25);
  if (!have || t < curT - E || (!same && more && t > nxtT + 2 && !bad && keyAfter(t))) {
    int ok = 0; double b[3] = {t, t - 5, 0};
    for (int i = bad || t < .001 ? 2 : 0; i < 3; i++) { if (i == 1 && b[1] <= 0) continue; ok = restart(b[i]); if (ok && !(bad && i < 2) && curT <= t + E) break; }
    if (!ok) return 0;
  }
  while (more && nxtT <= t + E) {
    if (budget-- <= 0) { pend = t; return 2; }
    cc->skip_frame = !noskip && !(fc->iformat->flags & AVFMT_NOTIMESTAMPS) && t - nxtT > far ? AVDISCARD_NONREF : AVDISCARD_DEFAULT;   /* hedefe uzakken başka kareye temel olmayan kareler çözülmez */
    step();
  }
  cc->skip_frame = AVDISCARD_DEFAULT; return have;
}
/* t'den önceki anahtar kareyi verir: küçük resim ve örnekleme için ucuz erişim */
EMSCRIPTEN_KEEPALIVE int ff_key(double t) { if (restart(t) && curT <= t + 1) return 1; return ff_at(t, 1 << 30); }
EMSCRIPTEN_KEEPALIVE int ff_nkeys(void) { int n = avformat_index_get_entries_count(st), k = 0; for (int i = 0; i < n; i++) if (avformat_index_get_entry(st, i)->flags & AVINDEX_KEYFRAME) k++; return k; }
EMSCRIPTEN_KEEPALIVE void ff_keys(double *o) {
  int n = avformat_index_get_entries_count(st); double f = fps_(), d = strcmp(fc->iformat->name, "avi") == 0 && f > 0 && t0 > 0 ? cc->has_b_frames / f : 0;
  for (int i = 0; i < n; i++) { const AVIndexEntry *e = avformat_index_get_entry(st, i); if (e->flags & AVINDEX_KEYFRAME) *o++ = e->timestamp * av_q2d(st->time_base) - t0 + d; }
}
/* AVI gösterim zamanı saklamaz: B-kareli videoda ilk karenin çözücü gecikmesi kadar kayma olur, burada giderilir. */
EMSCRIPTEN_KEEPALIVE void ff_align(void) {
  double f = fps_(); if (strcmp(fc->iformat->name, "avi") || f <= 0 || !restart(0)) return;
  if (curT <= 0) return; for (int i = 0; i < 30 && more; i++) step();
  t0 += cc->has_b_frames / f; have = 0;
}
/* Süresi yazılmamış dosyalar için paketleri tarar. */
EMSCRIPTEN_KEEPALIVE double ff_scan(void) {
  double m = 0, f = fps_(); int n = 0; if (f <= 0) f = 25;
  while (av_read_frame(fc, pk) >= 0) { if (pk->stream_index == vs) { n++; int64_t p = pk->pts != AV_NOPTS_VALUE ? pk->pts : pk->dts; if (p != AV_NOPTS_VALUE) { double x = p * av_q2d(st->time_base) - t0 + 1 / f; if (x > m) m = x; } } av_packet_unref(pk); }
  have = 0; return m > 0 && m < 1e6 ? m : n / f;
}
/* 8 bit YUV (4:2:0 / 4:2:2 / 4:4:4) -> RGBA, SIMD. half: yarı boy (yalnız önizleme). */
static int oW, oH;
EMSCRIPTEN_KEEPALIVE int ff_ow(void) { return oW; }
EMSCRIPTEN_KEEPALIVE int ff_oh(void) { return oH; }
static int fastyuv(int half) {
  int f = cur->format, sx = 1, sy = 1, full = cur->color_range == AVCOL_RANGE_JPEG;
  switch (f) { case AV_PIX_FMT_YUVJ420P: full = 1; case AV_PIX_FMT_YUV420P: break; case AV_PIX_FMT_YUVJ422P: full = 1; case AV_PIX_FMT_YUV422P: sy = 0; break; case AV_PIX_FMT_YUVJ444P: full = 1; case AV_PIX_FMT_YUV444P: sx = sy = 0; break; default: return 0; }
  if (cur->width != W || cur->height != H || W < 16 || H < 4 || cur->colorspace == AVCOL_SPC_RGB || cur->colorspace == AVCOL_SPC_YCGCO || cur->linesize[0] < 0) return 0;
  double kr = .299, kb = .114; if (cur->colorspace == AVCOL_SPC_BT709 || (cur->colorspace == AVCOL_SPC_UNSPECIFIED && cur->height >= 720)) kr = .2126, kb = .0722; else if (cur->colorspace == AVCOL_SPC_BT2020_NCL) kr = .2627, kb = .0593;
  double ys = full ? 1 : 255. / 219, cs = full ? 1 : 255. / 224, kg = 1 - kr - kb;   /* katsayılar 6 bit kesirli */
  static uint8_t ub[2][8300], *U, *V; U = ub[0]; V = ub[1];
  const v128_t cy = wasm_i32x4_splat((int)(ys * 8192 + .5) | (4096 << 16)), one = wasm_i16x8_splat(1);
  const v128_t rv = wasm_i16x8_splat((int)(2 * (1 - kr) * cs * 8192 + .5)), bu = wasm_i16x8_splat((int)(2 * (1 - kb) * cs * 8192 + .5)), gu = wasm_i16x8_splat((int)(-2 * kb * (1 - kb) / kg * cs * 8192 - .5)), gv = wasm_i16x8_splat((int)(-2 * kr * (1 - kr) / kg * cs * 8192 - .5));
  const v128_t yo = wasm_i16x8_splat(full ? 0 : 16), co = wasm_i16x8_splat(128), a = wasm_i8x16_splat(-1); (void)one;
  oW = half ? W >> 1 : W; oH = half ? H >> 1 : H;
  for (int y = 0; y < oH; y++) {
    int Y = half ? y * 2 : y, cw = AV_CEIL_RSHIFT(W, sx), ch = AV_CEIL_RSHIFT(H, sy), c0 = Y >> sy, c1 = sy ? (Y & 1 ? c0 + 1 : c0 - 1) : c0; if (c1 < 0) c1 = 0; if (c1 >= ch) c1 = ch - 1; if (half) c1 = c0;
    static uint8_t yb[8300]; const uint8_t *yp = cur->data[0] + Y * (ptrdiff_t)cur->linesize[0];
    if (half) { const uint8_t *q = yp + cur->linesize[0]; for (int x = 0; x < oW; x++) yb[x] = (yp[x * 2] + yp[x * 2 + 1] + q[x * 2] + q[x * 2 + 1] + 2) >> 2; yp = yb; }
    for (int k = 0; k < 2; k++) {   /* renk düzlemi: dikeyde 3:1, yatayda doğrusal büyütme */
      const uint8_t *p = cur->data[k + 1] + c0 * (ptrdiff_t)cur->linesize[k + 1], *q = cur->data[k + 1] + c1 * (ptrdiff_t)cur->linesize[k + 1]; uint8_t *o = ub[k];
      if (half) { if (sx) for (int x = 0; x < oW; x++) o[x] = p[x]; else for (int x = 0; x < oW; x++) o[x] = p[x * 2]; continue; }
      if (!sx) { for (int x = 0; x < W; x++) o[x] = p[x]; continue; }
      static uint8_t t[4200]; for (int x = 0; x < cw; x++) t[x] = (3 * p[x] + q[x] + 2) >> 2; t[cw] = t[cw - 1];
      for (int x = 0; x < cw; x++) { o[x * 2] = t[x]; o[x * 2 + 1] = (t[x] + t[x + 1] + 1) >> 1; }
    }
    uint8_t *o = out + (size_t)y * oW * 4;
    for (int x = 0; x < oW; x += 8) {
      if (x + 8 > oW) x = oW - 8;
      v128_t yy = wasm_i16x8_sub(wasm_u16x8_load8x8(yp + x), yo), u = wasm_i16x8_sub(wasm_u16x8_load8x8(U + x), co), v = wasm_i16x8_sub(wasm_u16x8_load8x8(V + x), co);
      v128_t yl = wasm_i32x4_dot_i16x8(wasm_i16x8_shuffle(yy, one, 0, 8, 1, 9, 2, 10, 3, 11), cy), yh = wasm_i32x4_dot_i16x8(wasm_i16x8_shuffle(yy, one, 4, 12, 5, 13, 6, 14, 7, 15), cy);
#define CH(e1, e2) wasm_i16x8_narrow_i32x4(wasm_i32x4_shr(wasm_i32x4_add(yl, e1), 13), wasm_i32x4_shr(wasm_i32x4_add(yh, e2), 13))
      v128_t r = CH(wasm_i32x4_extmul_low_i16x8(v, rv), wasm_i32x4_extmul_high_i16x8(v, rv)), b = CH(wasm_i32x4_extmul_low_i16x8(u, bu), wasm_i32x4_extmul_high_i16x8(u, bu));
      v128_t g = CH(wasm_i32x4_add(wasm_i32x4_extmul_low_i16x8(u, gu), wasm_i32x4_extmul_low_i16x8(v, gv)), wasm_i32x4_add(wasm_i32x4_extmul_high_i16x8(u, gu), wasm_i32x4_extmul_high_i16x8(v, gv)));
      v128_t rg = wasm_u8x16_narrow_i16x8(r, g), ba = wasm_u8x16_narrow_i16x8(b, b); rg = wasm_i8x16_shuffle(rg, rg, 0, 8, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15); ba = wasm_i8x16_shuffle(ba, a, 0, 16, 1, 17, 2, 18, 3, 19, 4, 20, 5, 21, 6, 22, 7, 23);
      wasm_v128_store(o + x * 4, wasm_i16x8_shuffle(rg, ba, 0, 8, 1, 9, 2, 10, 3, 11)); wasm_v128_store(o + x * 4 + 16, wasm_i16x8_shuffle(rg, ba, 4, 12, 5, 13, 6, 14, 7, 15));
    }
  }
  return 1;
}
EMSCRIPTEN_KEEPALIVE uint8_t *ff_rgba(int fast) {
  static int sfast = -1; if (W < 8200 && fastyuv(fast == 2 && W >= 640)) return out; oW = W; oH = H; fast = fast > 0;
  if (!sw || sfast != fast || sfmt != cur->format || sw_w != cur->width || sw_h != cur->height) {
    enum AVPixelFormat f = cur->format; int full = cur->color_range == AVCOL_RANGE_JPEG;
    switch (f) { case AV_PIX_FMT_YUVJ420P: f = AV_PIX_FMT_YUV420P; full = 1; break; case AV_PIX_FMT_YUVJ422P: f = AV_PIX_FMT_YUV422P; full = 1; break; case AV_PIX_FMT_YUVJ444P: f = AV_PIX_FMT_YUV444P; full = 1; break; case AV_PIX_FMT_YUVJ440P: f = AV_PIX_FMT_YUV440P; full = 1; break; default: break; }
    sws_freeContext(sw); sw = sws_getContext(cur->width, cur->height, f, W, H, AV_PIX_FMT_RGBA, fast ? SWS_FAST_BILINEAR : SWS_BICUBIC | SWS_ACCURATE_RND, NULL, NULL, NULL); if (!sw) return NULL;
    int m = cur->colorspace == AVCOL_SPC_BT709 ? SWS_CS_ITU709 : cur->colorspace == AVCOL_SPC_BT2020_NCL ? SWS_CS_BT2020 : cur->colorspace == AVCOL_SPC_UNSPECIFIED && cur->height >= 720 ? SWS_CS_ITU709 : SWS_CS_ITU601;
    sws_setColorspaceDetails(sw, sws_getCoefficients(m), full, sws_getCoefficients(SWS_CS_ITU601), 1, 0, 1 << 16, 1 << 16); sfmt = cur->format; sfast = fast; sw_w = cur->width; sw_h = cur->height;
  }
  uint8_t *d[4] = {out}; int l[4] = {W * 4}; sws_scale(sw, (const uint8_t *const *)cur->data, cur->linesize, 0, cur->height, d, l); return out;
}
