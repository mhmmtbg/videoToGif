/* GIF çekirdeği: hem ana iş parçacığında hem worker içinde çalışır (kendi kendine yeten tek fonksiyon) */
function gifCore(){
const BAYER=(()=>{let m=[[0]];while(m.length<8){const n=m.length,nm=[];for(let y=0;y<2*n;y++){nm.push([]);for(let x=0;x<2*n;x++){const q=[[0,2],[3,1]][y>=n?1:0][x>=n?1:0];nm[y].push(4*m[y%n][x%n]+q);}}m=nm;}
  const a=new Uint8Array(64);for(let y=0;y<8;y++)for(let x=0;x<8;x++)a[y*8+x]=m[y][x];return a;})();

/* LZW. lossy>0 ise sözlükte tam eşleşme yoksa renk olarak yakın olan dala izin verilir (kayıplı sıkıştırma). */
function lzwEncode(idx,minCode,pal,n,thr){
  const clear=1<<minCode,eoi=clear+1;let size=minCode+1,next=eoi+1;
  const HS=9973,hk=new Int32Array(HS).fill(-1),hv=new Uint16Array(HS);
  const child=thr>0?new Int16Array(4096).fill(-1):null,sib=thr>0?new Int16Array(4096):null,suf=thr>0?new Uint8Array(4096):null;
  let out=new Uint8Array(Math.max(1024,idx.length>>1)),ol=0,cur=0,sh=0;
  const emit=c=>{cur|=c<<sh;sh+=size;while(sh>=8){if(ol>=out.length){const t=new Uint8Array(out.length*2);t.set(out);out=t;}out[ol++]=cur&255;cur>>>=8;sh-=8;}};
  emit(clear);
  let ib=idx[0];
  for(let i=1;i<idx.length;i++){
    const k=idx[i],key=(ib<<8)|k;
    let h=(key*2654435761>>>0)%HS,found=-1;
    while(hk[h]!==-1){if(hk[h]===key){found=hv[h];break;}h++;if(h===HS)h=0;}
    if(found<0&&child&&k<n){
      let bd=thr+1;const r=pal[k*3],g=pal[k*3+1],b=pal[k*3+2];
      for(let c=child[ib];c>=0;c=sib[c]){const s=suf[c];if(s>=n)continue;
        const dr=r-pal[s*3],dg=g-pal[s*3+1],db=b-pal[s*3+2],d=2*dr*dr+4*dg*dg+3*db*db;if(d<bd){bd=d;found=c;}}
    }
    if(found>=0){ib=found;continue;}
    emit(ib);
    if(next===4096){emit(clear);size=minCode+1;next=eoi+1;hk.fill(-1);if(child)child.fill(-1);}
    else{if(next>=(1<<size))size++;hk[h]=key;hv[h]=next;if(child){sib[next]=child[ib];child[ib]=next;suf[next]=k;}next++;}
    ib=k;
  }
  emit(ib);emit(eoi);
  if(sh>0){if(ol>=out.length){const t=new Uint8Array(out.length+1);t.set(out);out=t;}out[ol++]=cur&255;}
  return out.subarray(0,ol);
}
function lzwDecode(minCode,data,npix){
  const clear=1<<minCode,eoi=clear+1;let size=minCode+1,mask=(1<<size)-1,next=eoi+1;
  const prefix=new Uint16Array(4096),suffix=new Uint8Array(4096),stack=new Uint8Array(4097);
  const out=new Uint8Array(npix);let op=0,bits=0,acc=0,ip=0,old=-1,first=0;
  while(op<npix){
    while(bits<size&&ip<data.length){acc|=data[ip++]<<bits;bits+=8;}
    if(bits<size)break;
    let code=acc&mask;acc>>>=size;bits-=size;
    if(code===clear){size=minCode+1;mask=(1<<size)-1;next=eoi+1;old=-1;continue;}
    if(code===eoi)break;
    if(old===-1){out[op++]=code;old=code;first=code;continue;}
    const inCode=code;let sp=0;
    if(code>=next){stack[sp++]=first;code=old;}
    while(code>=clear){stack[sp++]=suffix[code];code=prefix[code];}
    first=code;stack[sp++]=first;
    if(next<4096){prefix[next]=old;suffix[next]=first;next++;if((next&mask)===0&&next<4096){size++;mask=(1<<size)-1;}}
    old=inCode;
    while(sp>0&&op<npix)out[op++]=stack[--sp];
  }
  return out;
}
function medianCut(smp,K){
  const boxes=[{s:0,e:smp.length,rng:-1,ch:0}];
  const calc=b=>{let r0=255,r1=0,g0=255,g1=0,b0=255,b1=0;
    for(let i=b.s;i<b.e;i++){const v=smp[i],r=v>>16&255,g=v>>8&255,bl=v&255;
      if(r<r0)r0=r;if(r>r1)r1=r;if(g<g0)g0=g;if(g>g1)g1=g;if(bl<b0)b0=bl;if(bl>b1)b1=bl;}
    const dr=(r1-r0)*0.9,dg=(g1-g0)*1.1,db=(b1-b0)*0.7;
    b.ch=dr>=dg&&dr>=db?0:(dg>=db?1:2);b.rng=Math.max(dr,dg,db);};
  while(boxes.length<K){
    let bi=-1,best=0;
    for(let i=0;i<boxes.length;i++){const b=boxes[i];if(b.e-b.s<2)continue;if(b.rng<0)calc(b);
      const sc=b.rng*Math.sqrt(b.e-b.s);if(sc>best){best=sc;bi=i;}}
    if(bi<0)break;
    const b=boxes[bi],c=b.ch,sub=smp.subarray(b.s,b.e),keys=new Uint32Array(sub.length);
    for(let i=0;i<sub.length;i++){const v=sub[i],r=v>>16&255,g=v>>8&255,bl=v&255;keys[i]=c===0?v:(c===1?((g<<16)|(r<<8)|bl):((bl<<16)|(r<<8)|g));}
    keys.sort();
    for(let i=0;i<sub.length;i++){const k=keys[i],a=k>>16&255,bb=k>>8&255,cc=k&255;sub[i]=c===0?k:(c===1?((bb<<16)|(a<<8)|cc):((bb<<16)|(cc<<8)|a));}
    const m=(b.s+b.e)>>1;
    boxes.push({s:m,e:b.e,rng:-1,ch:0});b.e=m;b.rng=-1;
  }
  return boxes;
}
function kmeansRefine(pal,n,smp,iters){
  const step=Math.max(1,Math.floor(smp.length/40000));
  const sum=new Float64Array(n*3),cnt=new Int32Array(n);
  for(let it=0;it<iters;it++){
    sum.fill(0);cnt.fill(0);
    for(let j=0;j<smp.length;j+=step){const v=smp[j],r=v>>16&255,g=v>>8&255,b=v&255;let bi=0,bd=1e9;
      for(let i=0;i<n;i++){const dr=r-pal[i*3],dg=g-pal[i*3+1],db=b-pal[i*3+2];const d=2*dr*dr+4*dg*dg+3*db*db;if(d<bd){bd=d;bi=i;}}
      sum[bi*3]+=r;sum[bi*3+1]+=g;sum[bi*3+2]+=b;cnt[bi]++;}
    for(let i=0;i<n;i++)if(cnt[i]>0){pal[i*3]=Math.round(sum[i*3]/cnt[i]);pal[i*3+1]=Math.round(sum[i*3+1]/cnt[i]);pal[i*3+2]=Math.round(sum[i*3+2]/cnt[i]);}
  }
}
function buildPalette(smp,K,refine){
  if(!smp.length)return{pal:new Uint8Array(3),n:1};
  const boxes=medianCut(smp,K),n=boxes.length,pal=new Uint8Array(n*3);
  for(let k=0;k<n;k++){const b=boxes[k];let r=0,g=0,bl=0;const c=b.e-b.s;
    for(let i=b.s;i<b.e;i++){const v=smp[i];r+=v>>16&255;g+=v>>8&255;bl+=v&255;}
    pal[k*3]=Math.round(r/c);pal[k*3+1]=Math.round(g/c);pal[k*3+2]=Math.round(bl/c);}
  if(refine&&n>2)kmeansRefine(pal,n,smp,3);
  return{pal,n};
}
function makeMapper(pal,n){
  const cache=new Int16Array(262144).fill(-1);
  return(r,g,b)=>{
    const key=((r>>2)<<12)|((g>>2)<<6)|(b>>2);
    const v=cache[key];if(v>=0)return v;
    let bi=0,bd=1e9;
    for(let i=0;i<n;i++){const dr=r-pal[i*3],dg=g-pal[i*3+1],db=b-pal[i*3+2];const d=2*dr*dr+4*dg*dg+3*db*db;if(d<bd){bd=d;bi=i;if(d===0)break;}}
    cache[key]=bi;return bi;
  };
}
function bitsFor(t){let b=1;while((1<<b)<t)b++;return b;}
function quantRegion(d,W,x0,y0,bw,bh,mask,pal,n,tIdx,mode,map){
  const out=new Uint8Array(bw*bh);
  if(mode==='fs'||mode==='hq'){
    let e0=new Float32Array((bw+2)*3),e1=new Float32Array((bw+2)*3);
    for(let y=0;y<bh;y++){
      e1.fill(0);
      for(let x=0;x<bw;x++){
        const gi=(y0+y)*W+x0+x;
        if(!mask[gi]){out[y*bw+x]=tIdx;continue;}
        const o=gi*4,ex=(x+1)*3;
        let r=d[o]+e0[ex],g=d[o+1]+e0[ex+1],b=d[o+2]+e0[ex+2];
        r=r<0?0:r>255?255:r;g=g<0?0:g>255?255:g;b=b<0?0:b>255?255:b;
        const idx=map((r+.5)|0,(g+.5)|0,(b+.5)|0);
        out[y*bw+x]=idx;
        const er=r-pal[idx*3],eg=g-pal[idx*3+1],eb=b-pal[idx*3+2];
        e0[ex+3]+=er*0.4375;e0[ex+4]+=eg*0.4375;e0[ex+5]+=eb*0.4375;
        e1[ex-3]+=er*0.1875;e1[ex-2]+=eg*0.1875;e1[ex-1]+=eb*0.1875;
        e1[ex]+=er*0.3125;e1[ex+1]+=eg*0.3125;e1[ex+2]+=eb*0.3125;
        e1[ex+3]+=er*0.0625;e1[ex+4]+=eg*0.0625;e1[ex+5]+=eb*0.0625;
      }
      const t=e0;e0=e1;e1=t;
    }
  }else if(mode==='bayer'){
    const spread=204/Math.cbrt(Math.max(2,n));
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
      const gi=(y0+y)*W+x0+x;
      if(!mask[gi]){out[y*bw+x]=tIdx;continue;}
      const o=gi*4,off=(BAYER[((y0+y)&7)*8+((x0+x)&7)]/63-0.5)*spread;
      let r=d[o]+off,g=d[o+1]+off,b=d[o+2]+off;
      r=r<0?0:r>255?255:r;g=g<0?0:g>255?255:g;b=b<0?0:b>255?255:b;
      out[y*bw+x]=map((r+.5)|0,(g+.5)|0,(b+.5)|0);
    }
  }else{
    for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){
      const gi=(y0+y)*W+x0+x;
      if(!mask[gi]){out[y*bw+x]=tIdx;continue;}
      const o=gi*4;out[y*bw+x]=map(d[o],d[o+1],d[o+2]);
    }
  }
  return out;
}
function parseGIF(u8){
  if(String.fromCharCode(u8[0],u8[1],u8[2])!=='GIF')throw new Error('Geçerli bir GIF dosyası değil.');
  const u16=p=>u8[p]|(u8[p+1]<<8);
  const W=u16(6),H=u16(8),fl=u8[10];let p=13,gct=null;
  if(fl&0x80){const n=3*(2<<(fl&7));gct=u8.subarray(p,p+n);p+=n;}
  const raw=[];let gce=null;
  const skip=()=>{while(p<u8.length){const s=u8[p++];if(!s)break;p+=s;}};
  while(p<u8.length){
    const b=u8[p++];
    if(b===0x3B)break;
    if(b===0x21){const lab=u8[p++];
      if(lab===0xF9){const sz=u8[p],f=u8[p+1];gce={disp:(f>>2)&7,tr:(f&1)?u8[p+4]:-1,delay:u16(p+2)*10};p+=sz+1;skip();}
      else skip();
      continue;}
    if(b===0x2C){
      const x=u16(p),y=u16(p+2),w=u16(p+4),h=u16(p+6),f=u8[p+8];p+=9;
      let pal=gct;if(f&0x80){const n=3*(2<<(f&7));pal=u8.subarray(p,p+n);p+=n;}
      const mc=u8[p++],chunks=[];let tot=0;
      while(p<u8.length){const s=u8[p++];if(!s)break;chunks.push(u8.subarray(p,p+s));tot+=s;p+=s;}
      const data=new Uint8Array(tot);let o=0;for(const c of chunks){data.set(c,o);o+=c.length;}
      let idx=lzwDecode(mc,data,w*h);
      if(f&0x40){const out=new Uint8Array(w*h);let r=0;
        for(const[st,inc]of[[0,8],[4,8],[2,4],[1,2]])for(let y2=st;y2<h;y2+=inc){out.set(idx.subarray(r*w,(r+1)*w),y2*w);r++;}
        idx=out;}
      raw.push({x,y,w,h,pal:pal||new Uint8Array(768),idx,gce});gce=null;
    }
  }
  if(!raw.length)throw new Error('GIF içinde kare bulunamadı.');
  const buf=new Uint8ClampedArray(W*H*4),out=[];let saved=null,prev=null;
  for(const f of raw){
    if(prev){const pd=prev.gce?prev.gce.disp:0;
      if(pd===2){for(let y=0;y<prev.h;y++){const yy=prev.y+y;if(yy>=H)break;for(let x=0;x<prev.w;x++){const xx=prev.x+x;if(xx>=W)break;buf.fill(0,(yy*W+xx)*4,(yy*W+xx)*4+4);}}}
      else if(pd===3&&saved)buf.set(saved);}
    const disp=f.gce?f.gce.disp:0;if(disp===3)saved=buf.slice();
    const tr=f.gce?f.gce.tr:-1;
    for(let y=0;y<f.h;y++){const yy=f.y+y;if(yy>=H)break;
      for(let x=0;x<f.w;x++){const xx=f.x+x;if(xx>=W)break;const i=f.idx[y*f.w+x];if(i===tr)continue;
        const o=(yy*W+xx)*4,pi=i*3;buf[o]=f.pal[pi];buf[o+1]=f.pal[pi+1];buf[o+2]=f.pal[pi+2];buf[o+3]=255;}}
    let dl=f.gce?f.gce.delay:100;if(dl<=10)dl=100;
    out.push({img:new ImageData(buf.slice(),W,H),d:dl});prev=f;
  }
  return out;
}

/* Tek bölgeyi sıkıştır. rgba: alfa<128 olan pikseller saydam (değişmemiş) sayılır. */
let shared=null,fast=null,loaded=null;
function setFast(f){fast=f;}
function setPalette(p){loaded=null;shared=p?{pal:p.pal,n:p.n,map:makeMapper(p.pal,p.n)}:null;}
function encodeRegion(m){
  const d=new Uint8ClampedArray(m.buf),N=m.w*m.h,mask=new Uint8Array(N);
  for(let p=0,q=3;p<N;p++,q+=4)mask[p]=d[q]>=128?1:0;
  let P=shared;
  if(m.local){
    const step=Math.max(1,Math.floor(N/60000))|1,smp=new Uint32Array(Math.ceil(N/step)+1);let c=0;
    for(let p=0;p<N;p+=step)if(mask[p])smp[c++]=(d[p*4]<<16)|(d[p*4+1]<<8)|d[p*4+2];
    if(!c)for(let p=0;p<N;p++)if(mask[p]){smp[c++]=(d[p*4]<<16)|(d[p*4+1]<<8)|d[p*4+2];break;}
    const r=buildPalette(smp.subarray(0,c),m.K,m.mode==='hq');P={pal:r.pal,n:r.n,map:makeMapper(r.pal,r.n)};
  }
  if(fast){if(loaded!==P){fast.loadPal(P);loaded=P;}return fast.encode({...m,bits:m.local?bitsFor(P.n+(m.needT?1:0)):m.bits},P);}
  const idx=quantRegion(d,m.w,0,0,m.w,m.h,mask,P.pal,P.n,m.needT?P.n:0,m.mode,P.map);
  const bits=m.local?bitsFor(P.n+(m.needT?1:0)):m.bits,minc=Math.max(2,bits);
  const code=lzwEncode(idx,minc,P.pal,P.n,m.lossy);
  const nb=Math.ceil(code.length/255),pl=m.local?3<<bits:0,out=new Uint8Array(1+pl+1+code.length+nb+1);
  let bp=0;out[bp++]=m.local?0x80|(bits-1):0;
  if(m.local){out.set(P.pal.subarray(0,P.n*3),bp);bp+=pl;}
  out[bp++]=minc;
  for(let q=0;q<code.length;q+=255){const n=Math.min(255,code.length-q);out[bp++]=n;out.set(code.subarray(q,q+n),bp);bp+=n;}
  out[bp++]=0;
  return{data:out,tr:m.needT?P.n:0};
}
return{setFast,lzwEncode,lzwDecode,buildPalette,bitsFor,parseGIF,setPalette,encodeRegion};
}
/* Aynı işlerin SIMD'li C sürümü (decoder/gifenc.c). Yüklenemezse gifCore'daki JavaScript kullanılır. */
function gifFast(inst){
  const E=inst.exports,mem=E.memory,B=E.base();
  const need=n=>{const m=mem.buffer.byteLength;if(n>m)mem.grow(Math.ceil((n-m)/65536)+16);};
  const loadPal=p=>{new Uint8Array(mem.buffer,E.palptr(),768).set(p.pal.subarray(0,p.n*3));E.setpal(p.n);};
  let W=0,H=0,A=0,R=0,hasRef=false;
  return{
    loadPal,
    encode(m,P){
      const N=m.w*m.h,idx=B+N*4+64,out=idx+N+64;need(out+N*2+8192);const u=new Uint8Array(mem.buffer);u.set(new Uint8Array(m.buf),B);
      const bits=m.bits,tr=m.needT?P.n:0;
      E.quant(B,idx,m.w,m.h,m.mode==='bayer'?1:m.mode==='none'?0:2,Math.round(204/Math.cbrt(Math.max(2,P.n))*16),tr,m.ox|0,m.oy|0);
      const n=E.lzw(idx,N,Math.max(2,bits),m.lossy|0,out),pl=m.local?3<<bits:0,o=new Uint8Array(1+pl+n);
      o[0]=m.local?0x80|(bits-1):0;if(pl)o.set(P.pal.subarray(0,P.n*3),1);o.set(new Uint8Array(mem.buffer,out,n),1+pl);return{data:o,tr};
    },
    /* diffBox karşılığı; ref wasm belleğinde kalır */
    reset(w,h){W=w;H=h;A=B;R=B+w*h*4+64;need(R+w*h*4+64);hasRef=false;},
    diff(d,tol,clear,full){
      const u=new Uint8Array(mem.buffer);if(!hasRef||full){u.set(d,R);hasRef=true;return{x:0,y:0,w:W,h:H,buf:null};}
      u.set(d,A);if(!E.diff(A,R,W,H,tol,clear?1:0))return null;const[x,y,w,h]=new Int32Array(mem.buffer,E.boxptr(),4),r={x,y,w,h,buf:null};
      if(clear){const o=new Uint32Array(w*h),s=new Uint32Array(mem.buffer,A,W*H);for(let j=0;j<h;j++)o.set(s.subarray((y+j)*W+x,(y+j)*W+x+w),j*w);r.buf=o.buffer;}
      return r;
    }
  };
}
