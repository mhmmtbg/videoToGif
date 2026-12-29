/* GIF Atölyesi kod çözücüsü: FFmpeg üzerinde yalnızca "dosyayı aç, konuma git, sıradaki kareyi RGBA ver". */
#include <emscripten.h>
#include <libavcodec/avcodec.h>
#include <libavformat/avformat.h>
#include <libavutil/display.h>
#include <libavutil/imgutils.h>
#include <libavutil/pixdesc.h>
#include <libswscale/swscale.h>

EM_JS(int, js_read, (double pos, uint8_t *buf, int n), { return Module.readAt(pos, buf, n); });

static AVFormatContext *fc; static AVCodecContext *cc; static AVFrame *fr, *cur; static AVPacket *pk; static struct SwsContext *sw;
static double curT, nxtT; static int have, more, bad;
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
  fc = avformat_alloc_context(); fc->pb = avio_alloc_context(av_malloc(65536), 65536, 0, NULL, rd, NULL, sk); fc->flags |= AVFMT_FLAG_CUSTOM_IO | AVFMT_FLAG_GENPTS;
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
static void step(void) { av_frame_unref(cur); av_frame_move_ref(cur, fr); curT = nxtT; have = 1; more = next_(); if (more) nxtT = last; }
static int restart(double t) { have = more = 0; av_frame_unref(fr); if (seek_(t) < 0) return 0; if (!(more = next_())) return 0; nxtT = last; step(); return 1; }
/* t anında ekranda olan kareyi hazırlar (zamanı t'den büyük olmayan son kare). */
EMSCRIPTEN_KEEPALIVE int ff_at(double t) {
  const double E = .0015;
  if (!have || t < curT - E || (more && t > nxtT + 2 && !bad)) {
    int ok = 0; double b[3] = {t, t - 5, 0};
    for (int i = bad || t < .001 ? 2 : 0; i < 3; i++) { if (i == 1 && b[1] <= 0) continue; ok = restart(b[i]); if (ok && !(bad && i < 2) && curT <= t + E) break; }
    if (!ok) return 0;
  }
  while (more && nxtT <= t + E) step();
  return have;
}
/* AVI gösterim zamanı saklamaz: B-kareli videoda ilk karenin çözücü gecikmesi kadar kayma olur, burada giderilir. */
EMSCRIPTEN_KEEPALIVE void ff_align(void) {
  double f = fps_(); if (strcmp(fc->iformat->name, "avi") || f <= 0 || !restart(0)) return;
  int late = curT > 0; for (int i = 0; i < 30 && more; i++) step();
  if (late) t0 += cc->has_b_frames / f; have = 0;
}
/* Süresi yazılmamış dosyalar için paketleri tarar. */
EMSCRIPTEN_KEEPALIVE double ff_scan(void) {
  double m = 0, f = fps_(); int n = 0; if (f <= 0) f = 25;
  while (av_read_frame(fc, pk) >= 0) { if (pk->stream_index == vs) { n++; int64_t p = pk->pts != AV_NOPTS_VALUE ? pk->pts : pk->dts; if (p != AV_NOPTS_VALUE) { double x = p * av_q2d(st->time_base) - t0 + 1 / f; if (x > m) m = x; } } av_packet_unref(pk); }
  have = 0; return m > 0 && m < 1e6 ? m : n / f;
}
EMSCRIPTEN_KEEPALIVE uint8_t *ff_rgba(int fast) {
  static int sfast = -1;
  if (!sw || sfast != fast || sfmt != cur->format || sw_w != cur->width || sw_h != cur->height) {
    enum AVPixelFormat f = cur->format; int full = cur->color_range == AVCOL_RANGE_JPEG;
    switch (f) { case AV_PIX_FMT_YUVJ420P: f = AV_PIX_FMT_YUV420P; full = 1; break; case AV_PIX_FMT_YUVJ422P: f = AV_PIX_FMT_YUV422P; full = 1; break; case AV_PIX_FMT_YUVJ444P: f = AV_PIX_FMT_YUV444P; full = 1; break; case AV_PIX_FMT_YUVJ440P: f = AV_PIX_FMT_YUV440P; full = 1; break; default: break; }
    sws_freeContext(sw); sw = sws_getContext(cur->width, cur->height, f, W, H, AV_PIX_FMT_RGBA, fast ? SWS_FAST_BILINEAR : SWS_BICUBIC | SWS_ACCURATE_RND, NULL, NULL, NULL); if (!sw) return NULL;
    int m = cur->colorspace == AVCOL_SPC_BT709 ? SWS_CS_ITU709 : cur->colorspace == AVCOL_SPC_BT2020_NCL ? SWS_CS_BT2020 : cur->colorspace == AVCOL_SPC_UNSPECIFIED && cur->height >= 720 ? SWS_CS_ITU709 : SWS_CS_ITU601;
    sws_setColorspaceDetails(sw, sws_getCoefficients(m), full, sws_getCoefficients(SWS_CS_ITU601), 1, 0, 1 << 16, 1 << 16); sfmt = cur->format; sfast = fast; sw_w = cur->width; sw_h = cur->height;
  }
  uint8_t *d[4] = {out}; int l[4] = {W * 4}; sws_scale(sw, (const uint8_t *const *)cur->data, cur->linesize, 0, cur->height, d, l); return out;
}
