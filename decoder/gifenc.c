/* GIF kodlayıcının sıcak döngüleri: kare farkı, renk indirgeme (dither) ve kayıplı LZW. Kütüphanesiz wasm. */
#include <stdint.h>
#include <wasm_simd128.h>
#define X(n) __attribute__((export_name(#n)))
extern uint8_t __heap_base; typedef uint8_t u8;
static u8 pal[768]; static int pn; static int16_t lut[262144]; static uint16_t dist[65536];
static int32_t e0[3 * 8200], e1[3 * 8200]; static int box[4];
#define HS 16384
static uint32_t hk[HS]; static uint16_t hv[HS], gen[HS]; static int16_t child[4096], sib[4096]; static u8 suf[4096]; static uint16_t g;
void *memset(void *d, int c, __SIZE_TYPE__ n) { __builtin_memset(d, c, n); return d; }

static int16_t P16[3][256] __attribute__((aligned(16)));
X(base) int base(void) { return ((int)&__heap_base + 63) & ~63; }
X(palptr) int palptr(void) { return (int)pal; }
X(boxptr) int boxptr(void) { return (int)box; }
X(setpal) void setpal(int n) {
  pn = n; for (int c = 0; c < 3; c++) for (int i = 0; i < 256; i++) P16[c][i] = i < n ? pal[i * 3 + c] : 512; /* boş yuvalar asla en yakın olmaz */
  for (int i = 0; i < 262144; i++) lut[i] = -1;
  for (int a = 0; a < n; a++) for (int b = 0; b < n; b++) { int r = pal[a * 3] - pal[b * 3], q = pal[a * 3 + 1] - pal[b * 3 + 1], c = pal[a * 3 + 2] - pal[b * 3 + 2], d = 2 * r * r + 4 * q * q + 3 * c * c; dist[a << 8 | b] = d > 65535 ? 65535 : d; }
}
/* cur ile ref farkı. Değişmeyen pikseller (clear ise) saydamlaşır, değişenler ref'e yazılır. */
X(diff) int diff(uint32_t *a, uint32_t *b, int W, int H, int tol, int clear) {
  int x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (int y = 0; y < H; y++, a += W, b += W) {
    int lo = W, hi = -1, x = 0; const v128_t T = wasm_i32x4_splat(tol), RGB = wasm_i32x4_splat(0xffffff);
    for (; x + 4 <= W; x += 4) {
      v128_t p = wasm_v128_load(a + x), q = wasm_v128_load(b + x), d = wasm_v128_and(wasm_v128_or(wasm_u8x16_sub_sat(p, q), wasm_u8x16_sub_sat(q, p)), RGB);
      v128_t m = wasm_i32x4_gt(wasm_u32x4_extadd_pairwise_u16x8(wasm_u16x8_extadd_pairwise_u8x16(d)), T); int k = wasm_i32x4_bitmask(m);
      if (k) { wasm_v128_store(b + x, wasm_v128_bitselect(p, q, m)); if (lo == W) lo = x + __builtin_ctz(k); hi = x + 31 - __builtin_clz(k); }
      if (clear) wasm_v128_store(a + x, wasm_v128_and(p, m));
    }
    for (; x < W; x++) {
      uint32_t p = a[x], q = b[x];
      if (p != q) {
        int d = (int)(p & 255) - (int)(q & 255), t = d < 0 ? -d : d; d = (int)(p >> 8 & 255) - (int)(q >> 8 & 255); t += d < 0 ? -d : d; d = (int)(p >> 16 & 255) - (int)(q >> 16 & 255); t += d < 0 ? -d : d;
        if (t > tol) { b[x] = p; if (lo == W) lo = x; hi = x; continue; }
      }
      if (clear) a[x] = 0;
    }
    if (hi >= 0) { if (lo < x0) x0 = lo; if (hi > x1) x1 = hi; if (y0 == H) y0 = y; y1 = y; }
  }
  if (x1 < 0) return 0; box[0] = x0; box[1] = y0; box[2] = x1 - x0 + 1; box[3] = y1 - y0 + 1; return 1;
}
static int search(int r, int gg, int b) {
  v128_t R = wasm_i16x8_splat(r), G = wasm_i16x8_splat(gg), B = wasm_i16x8_splat(b), best = wasm_i32x4_splat(0x7fffffff), id = wasm_i32x4_make(0, 1, 2, 3), four = wasm_i32x4_splat(4);
  for (int i = 0; i < pn; i += 8) {
    v128_t x = wasm_i16x8_sub(R, wasm_v128_load(P16[0] + i)), y = wasm_i16x8_sub(G, wasm_v128_load(P16[1] + i)), z = wasm_i16x8_sub(B, wasm_v128_load(P16[2] + i));
#define HALF(w) do { v128_t c = w(z, z), d = wasm_i32x4_add(wasm_i32x4_shl(w(x, x), 1), wasm_i32x4_add(wasm_i32x4_shl(w(y, y), 2), wasm_i32x4_add(c, wasm_i32x4_shl(c, 1)))); best = wasm_i32x4_min(best, wasm_v128_or(wasm_i32x4_shl(d, 8), id)); id = wasm_i32x4_add(id, four); } while (0)
    HALF(wasm_i32x4_extmul_low_i16x8); HALF(wasm_i32x4_extmul_high_i16x8);
  }
  int m = 0x7fffffff, a[4]; wasm_v128_store(a, best); for (int i = 0; i < 4; i++) if (a[i] < m) m = a[i]; return m & 255;
}
static inline int near_(int r, int gg, int b) { int k = (r >> 2) << 12 | (gg >> 2) << 6 | b >> 2, v = lut[k]; if (v < 0) lut[k] = v = search(r, gg, b); return v; }
static inline int c8(int v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
/* mode: 0 yok, 1 bayer (spread*16), 2 Floyd-Steinberg */
X(quant) void quant(const u8 *d, u8 *o, int w, int h, int mode, int spread, int tr, int ox, int oy) {
  if (mode == 2) {
    int32_t *a = e0, *b = e1; for (int i = 0; i < (w + 2) * 3; i++) a[i] = 0;
    for (int y = 0; y < h; y++) {
      int r7 = 0, g7 = 0, b7 = 0; for (int i = 0; i < 6; i++) b[i] = 0;
      for (int x = 0; x < w; x++, d += 4, o++) {
        int32_t *p = a + (x + 1) * 3, *q = b + (x + 1) * 3; q[3] = q[4] = q[5] = 0;
        if (d[3] < 128) { *o = tr; r7 = g7 = b7 = 0; continue; }
        int r = c8(d[0] + ((p[0] + r7 + 8) >> 4)), gg = c8(d[1] + ((p[1] + g7 + 8) >> 4)), bb = c8(d[2] + ((p[2] + b7 + 8) >> 4)), i = near_(r, gg, bb); *o = i;
        int R = r - pal[i * 3], G = gg - pal[i * 3 + 1], B = bb - pal[i * 3 + 2]; r7 = 7 * R; g7 = 7 * G; b7 = 7 * B;
        q[-3] += 3 * R; q[-2] += 3 * G; q[-1] += 3 * B; q[0] += 5 * R; q[1] += 5 * G; q[2] += 5 * B; q[3] = R; q[4] = G; q[5] = B;
      }
      int32_t *t = a; a = b; b = t;
    }
    return;
  }
  static const u8 B4[64] = {0,32,8,40,2,34,10,42,48,16,56,24,50,18,58,26,12,44,4,36,14,46,6,38,60,28,52,20,62,30,54,22,3,35,11,43,1,33,9,41,51,19,59,27,49,17,57,25,15,47,7,39,13,45,5,37,63,31,55,23,61,29,53,21};
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++, d += 4, o++) {
    if (d[3] < 128) { *o = tr; continue; }
    int f = mode ? ((B4[((y + oy) & 7) << 3 | ((x + ox) & 7)] * 2 - 63) * spread) / 2016 : 0; *o = near_(c8(d[0] + f), c8(d[1] + f), c8(d[2] + f));
  }
}
/* LZW + 255'lik alt bloklar. Yazılan bayt sayısını döndürür. */
X(lzw) int lzw(const u8 *in, int n, int mc, int thr, u8 *out) {
  const int clear = 1 << mc; int size = mc + 1, next = clear + 2, sh = 0, blk = 0; uint32_t cur = 0; u8 *o = out, *len; *o++ = mc; len = o++;
#define EMIT(c) do { cur |= (uint32_t)(c) << sh; sh += size; while (sh >= 8) { *o++ = cur; cur >>= 8; sh -= 8; if (++blk == 255) { *len = 255; len = o++; blk = 0; } } } while (0)
#define RESET() do { if (++g == 0) { for (int i = 0; i < HS; i++) gen[i] = 0; g = 1; } if (thr) for (int i = 0; i < 4096; i++) child[i] = -1; } while (0)
  RESET(); EMIT(clear); int ib = in[0];
  for (int i = 1; i < n; i++) {
    int k = in[i]; uint32_t key = (uint32_t)ib << 8 | k; int h = (key * 2654435761u) >> 18, f = -1;
    while (gen[h] == g) { if (hk[h] == key) { f = hv[h]; break; } h = (h + 1) & (HS - 1); }
    if (f < 0 && thr && k < pn) { int bd = thr + 1, lim = 48; const uint16_t *D = dist + (k << 8); for (int c = child[ib]; c >= 0 && lim--; c = sib[c]) { int s = suf[c]; if (s < pn && D[s] < bd) { bd = D[s]; f = c; } } }
    if (f >= 0) { ib = f; continue; }
    EMIT(ib);
    if (next == 4096) { EMIT(clear); size = mc + 1; next = clear + 2; RESET(); }
    else { if (next >= 1 << size) size++; hk[h] = key; hv[h] = next; gen[h] = g; if (thr) { sib[next] = child[ib]; child[ib] = next; suf[next] = k; } next++; }
    ib = k;
  }
  EMIT(ib); EMIT(clear + 1); if (sh > 0) { *o++ = cur; if (++blk == 255) { *len = 255; len = o++; blk = 0; } }
  if (blk) { *len = blk; *o++ = 0; } else *len = 0;
  return o - out;
}
