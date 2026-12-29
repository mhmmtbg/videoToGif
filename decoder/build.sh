#!/bin/bash
# FFmpeg (LGPL 2.1+) kod çözücülerini tek WebAssembly modülüne derler.
# Kullanım: build.sh <FFmpeg n7.1 kaynak klasörü> <zlib.h ve emcc ile derlenmiş libz.a klasörü>
set -e
D=$(cd "$(dirname "$0")" && pwd); S=$(cd "$1" && pwd); Z=$(cd "$2" && pwd); B=$S/../build-wasm; mkdir -p "$B"; cd "$B"
DEM=avi,asf,flv,live_flv,matroska,mov,mpegts,mpegps,mpegvideo,m4v,h264,hevc,h263,vc1,ogg,dv,mxf,rm,nut,ivf,yuv4mpegpipe,cine,mjpeg,mpjpeg,wtv,nsv,gxf,amv,avs2,r3d,ffm,image_tiff_pipe,image_psd_pipe,image_j2k_pipe,image_ppm_pipe,image_pgm_pipe,image_dpx_pipe,image_pcx_pipe,image_exr_pipe
DEC=h264,hevc,mpeg4,msmpeg4v1,msmpeg4v2,msmpeg4v3,h261,h263,h263i,h263p,flv,vp3,vp5,vp6,vp6a,vp6f,vp8,vp9,theora,mjpeg,mjpegb,amv,ljpeg,rawvideo,wmv1,wmv2,wmv3,vc1,mpegvideo,mpeg1video,mpeg2video,dvvideo,cinepak,indeo2,indeo3,indeo4,indeo5,msvideo1,msrle,huffyuv,ffvhuff,ffv1,utvideo,lagarith,magicyuv,prores,dnxhd,cfhd,qtrle,rpza,smc,svq1,svq3,rv10,rv20,rv30,rv40,v210,v210x,v308,v408,v410,yuv4,r210,r10k,y41p,cyuv,cljr,asv1,asv2,vcr1,fraps,mss1,mss2,tscc,tscc2,cscd,zmbv,mszh,zlib,png,bmp,jpeg2000,tiff,psd,ppm,pgm,dpx,pcx,exr,flashsv,flashsv2,speedhq,hap,aic,truemotion1,truemotion2
PAR=h264,hevc,mpeg4video,mpegvideo,h263,h261,vc1,vp3,vp8,vp9,mjpeg,dvd_nav,rv34,jpeg2000,png,bmp
F="-O3 -msimd128 -I$Z"
[ -f ffbuild/config.mak ] || emconfigure "$S/configure" --cc=emcc --cxx=em++ --ar=emar --ranlib=emranlib --nm=emnm --objcc=emcc --dep-cc=emcc --target-os=none --arch=x86_32 --enable-cross-compile \
  --disable-everything --disable-asm --disable-inline-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --disable-pthreads --disable-network \
  --disable-avdevice --disable-avfilter --disable-swresample --disable-postproc --enable-zlib --enable-demuxer=$DEM --enable-decoder=$DEC --enable-parser=$PAR --enable-bsf=mpeg4_unpack_bframes,vp9_superframe_split \
  --extra-cflags="$F" --extra-ldflags="-O3 -L$Z"
emmake make -j$(nproc) libavcodec/libavcodec.a libavformat/libavformat.a libavutil/libavutil.a libswscale/libswscale.a > make.log 2>&1 || { tail -30 make.log; exit 1; }
emcc $F -I. -I"$S" "$D/ffdec.c" -Llibavformat -Llibavcodec -Llibswscale -Llibavutil -lavformat -lavcodec -lswscale -lavutil "$Z/libz.a" -lm -o "$D/ffdec.js" \
  -sMODULARIZE=1 -sEXPORT_NAME=FFDec -sENVIRONMENT=worker -sALLOW_MEMORY_GROWTH=1 -sEXPORTED_FUNCTIONS=_malloc,_free -sINITIAL_MEMORY=33554432 -sMAXIMUM_MEMORY=2147483648 -sTOTAL_STACK=2097152 -sFILESYSTEM=0 -sEXPORTED_RUNTIME_METHODS=ccall,UTF8ToString,HEAPU8 -sASSERTIONS=0 -sINVOKE_RUN=0
gzip -9 -c "$D/ffdec.wasm" > "$D/ffdec.wasm.gz"; ls -l "$D"
