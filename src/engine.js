/* ===== Worker havuzu ===== */
const Core=gifCore();
const Pool=(()=>{
  let ws=null;const jobs=new Map();let id=0;const waiting=[];
  const src='('+function(make,fastOf){const C=make();onmessage=e=>{const m=e.data;try{
      if(m.op==='wasm'){C.setFast(fastOf(new WebAssembly.Instance(m.mod)));return;}
      if(m.op==='pal'){C.setPalette(m.p);return;}
      if(m.op==='build'){const r=C.buildPalette(m.smp,m.K,m.refine);postMessage({id:m.id,r});return;}
      const r=C.encodeRegion(m);postMessage({id:m.id,r},[r.data.buffer]);
    }catch(err){postMessage({id:m.id,err:String(err&&err.message||err)});}};}.toString()+')('+gifCore.toString()+','+gifFast.toString()+')';
  function start(){
    if(ws)return;ws=[];
    const n=Math.max(1,Math.min(12,(navigator.hardwareConcurrency||4)-1));
    try{const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
      for(let i=0;i<n;i++){const w=new Worker(url);w.load=0;
        w.onmessage=e=>{const j=jobs.get(e.data.id);if(!j)return;jobs.delete(e.data.id);w.load--;const f=waiting.shift();if(f)f();
          e.data.err?j.rej(new Error(e.data.err)):j.res(e.data.r);};
        w.onerror=e=>{for(const[k,j]of jobs)if(j.w===w){jobs.delete(k);j.rej(new Error(e.message||'worker'));}};
        ws.push(w);}
    }catch(e){ws=[];}
  }
  let mod=null,pal=null;
  const ready=(async()=>{try{mod=await WebAssembly.compile(Uint8Array.from(atob(document.getElementById('gifwasm').textContent.trim()),c=>c.charCodeAt(0)));start();ws.forEach(w=>w.postMessage({op:'wasm',mod}));}catch(e){console.warn('gifenc:',e);}})();
  return{
    ready,async differ(){await ready;return mod?gifFast(await WebAssembly.instantiate(mod)):null;},
    get size(){start();return Math.max(1,ws.length);},
    palette(p){start();Core.setPalette(p);ws.forEach(w=>w.postMessage({op:'pal',p}));},
    run(m,tr){start();
      if(!ws.length)return tick().then(()=>m.op==='build'?Core.buildPalette(m.smp,m.K,m.refine):Core.encodeRegion(m));
      const w=ws.reduce((a,b)=>b.load<a.load?b:a);w.load++;m.id=++id;
      return new Promise((res,rej)=>{jobs.set(m.id,{res,rej,w});w.postMessage(m,tr||[]);});},
    async slot(bytes=0){start();const max=Math.max(2,Math.min(ws.length*2,Math.floor(9e8/(bytes||1))));while(ws.length&&jobs.size>=max)await new Promise(r=>waiting.push(r));}
  };
})();
const tick=()=>new Promise(r=>setTimeout(r,0));

/* Önceki kareye göre değişen bölgeyi bulur; değişmeyen pikselleri saydam yapıp yalnız o kutuyu döndürür. */
function diffBox(d,ref,W,H,tol,clearSame){
  const a=new Uint32Array(d.buffer,d.byteOffset,W*H),b=new Uint32Array(ref.buffer,ref.byteOffset,W*H);
  let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){
    if(a[p]===b[p]){if(clearSame)a[p]=0;continue;}
    const q=p*4,df=Math.abs(d[q]-ref[q])+Math.abs(d[q+1]-ref[q+1])+Math.abs(d[q+2]-ref[q+2]);
    if(df<=tol){if(clearSame)a[p]=0;continue;}
    b[p]=a[p];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;y1=y;
  }
  return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}
function cutBox(d,W,b){
  const s=new Uint32Array(d.buffer,d.byteOffset),o=new Uint32Array(b.w*b.h);
  for(let y=0;y<b.h;y++)o.set(s.subarray((b.y+y)*W+b.x,(b.y+y)*W+b.x+b.w),y*b.w);
  return o.buffer;
}
/* Milisaniye gecikmeleri 1/100 sn'ye yuvarlarken hatayı biriktirir: toplam süre korunur. */
function toCentis(ds){let acc=0,used=0;return ds.map(d=>{acc+=d/10;const c=Math.max(2,Math.min(65535,Math.round(acc-used)));used+=c;return c;});}

/* ===== GIF yazıcı ===== */
class GifSink{
  constructor(W,H,o){Object.assign(this,{W,H,o,recs:[],n:0,ref:null,bytes:0});}
  async init(samples){this.fast=this.o.diff&&!this.o.alpha?await Pool.differ():null;if(this.fast)this.fast.reset(this.W,this.H); /* samples: Uint32Array (0xRRGGBB) */
    const o=this.o;this.needT=o.alpha||(o.diff&&!o.alpha);this.K=Math.max(2,o.colors-(this.needT?1:0));this.local=o.palette==='local';
    this.lossy=o.lossy>0?9*Math.pow(o.lossy*0.45,2):0;
    if(!this.local){const r=await Pool.run({op:'build',smp:samples,K:this.K,refine:o.dither==='hq'});
      this.pal=r;this.bits=Core.bitsFor(r.n+(this.needT?1:0));Pool.palette(r);}
  }
  async add(img,delay,full){
    const{W,H,o}=this,d=img.data;let box={x:0,y:0,w:W,h:H};
    if(this.fast){box=this.fast.diff(d,o.tol,true,full);if(!box){this.recs[this.recs.length-1].delay+=delay;this.n++;return;}}
    else if(o.diff&&!o.alpha){
      if(!this.ref||full){this.ref=new Uint8ClampedArray(d);}
      else{box=diffBox(d,this.ref,W,H,o.tol,true);if(!box){this.recs[this.recs.length-1].delay+=delay;this.n++;return;}}
    }
    const rec={box,delay};this.recs.push(rec);this.n++;
    const buf=box.buf||(box.w===W&&box.h===H?d.buffer:cutBox(d,W,box));box.buf=null;
    await Pool.slot(W*H*4);
    if(this.err)throw this.err;
    rec.job=Pool.run({buf,w:box.w,h:box.h,local:this.local,K:this.K,mode:o.dither,needT:this.needT,bits:this.bits,lossy:this.lossy,ox:box.x,oy:box.y},[buf])
      .then(r=>{rec.data=r.data;rec.tr=r.tr;this.bytes+=r.data.length+18;},e=>{this.err=e;});
  }
  async settle(){await Promise.all(this.recs.map(r=>r.job));if(this.err)throw this.err;}
  async finish(){
    await this.settle();
    const{W,H,o}=this,out=[],h=[71,73,70,56,57,97,W&255,W>>8,H&255,H>>8];
    h.push(this.local?0x70:0x80|((this.bits-1)<<4)|(this.bits-1),0,0);out.push(new Uint8Array(h));
    if(!this.local){const p=new Uint8Array(3<<this.bits);p.set(this.pal.pal.subarray(0,this.pal.n*3));out.push(p);}
    if(o.loop!==1){const v=o.loop?o.loop-1:0;out.push(new Uint8Array([0x21,0xFF,11,78,69,84,83,67,65,80,69,50,46,48,3,1,v&255,v>>8,0]));}
    const cs=toCentis(this.recs.map(r=>r.delay));
    this.recs.forEach((r,i)=>{const b=r.box;
      out.push(new Uint8Array([0x21,0xF9,4,((o.alpha?2:1)<<2)|(this.needT?1:0),cs[i]&255,cs[i]>>8,r.tr,0,0x2C,b.x&255,b.x>>8,b.y&255,b.y>>8,b.w&255,b.w>>8,b.h&255,b.h>>8]),r.data);});
    out.push(new Uint8Array([0x3B]));
    return new Blob(out,{type:'image/gif'});
  }
}

/* ===== Animasyonlu WebP ===== */
const cat=(...a)=>{let n=0;for(const x of a)n+=x.length;const o=new Uint8Array(n);n=0;for(const x of a){o.set(x,n);n+=x.length;}return o;};
const fcc=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
const le=(v,n)=>{const o=new Uint8Array(n);for(let i=0;i<n;i++){o[i]=v&255;v=Math.floor(v/256);}return o;};
const toBlob=(c,t,q)=>new Promise((r,j)=>c.toBlob(b=>b?r(b):j(new Error('Görüntü kodlanamadı.')),t,q));
class WebpSink{
  constructor(W,H,o){Object.assign(this,{W,H,o,recs:[],bytes:0});}
  async init(){this.fast=this.o.alpha?null:await Pool.differ();if(this.fast)this.fast.reset(this.W,this.H);}
  async add(img,delay,full){
    const{W,H,o}=this;let b={x:0,y:0,w:W,h:H};
    if(!o.alpha){
      if(!this.fast&&(!this.ref||full))this.ref=new Uint8ClampedArray(img.data);
      else{const x=this.fast?this.fast.diff(img.data,o.tol,false,full):diffBox(img.data,this.ref,W,H,o.tol,false);if(!x){this.recs[this.recs.length-1].delay+=delay;return;}
        const X=x.x&~1,Y=x.y&~1;b={x:X,y:Y,w:x.x+x.w-X,h:x.y+x.h-Y};}
    }
    const c=document.createElement('canvas');c.width=b.w;c.height=b.h;c.getContext('2d').putImageData(img,-b.x,-b.y);
    const u=new Uint8Array(await(await toBlob(c,'image/webp',o.webpq/100)).arrayBuffer()),parts=[];
    if(String.fromCharCode(...u.subarray(8,12))!=='WEBP')throw new Error('Bu tarayıcı WebP kodlamayı desteklemiyor.');
    for(let p=12;p+8<=u.length;){const t=String.fromCharCode(...u.subarray(p,p+4)),n=u[p+4]|u[p+5]<<8|u[p+6]<<16|u[p+7]<<24,e=p+8+n+(n&1);
      if(t==='VP8 '||t==='VP8L'||t==='ALPH')parts.push(u.subarray(p,e));p=e;}
    const data=cat(...parts);this.recs.push({b,delay,data});this.bytes+=data.length+24;
  }
  async settle(){}
  async finish(){
    const{W,H,o}=this,out=[];let n=4;const push=a=>{out.push(a);n+=a.length;};
    push(cat(fcc('VP8X'),le(10,4),new Uint8Array([o.alpha?0x12:0x02,0,0,0]),le(W-1,3),le(H-1,3)));
    push(cat(fcc('ANIM'),le(6,4),le(0,4),le(o.loop,2)));
    let acc=0,used=0;
    for(const r of this.recs){acc+=r.delay;const d=Math.max(1,Math.round(acc-used));used+=d;
      push(cat(fcc('ANMF'),le(16+r.data.length,4),le(r.b.x/2,3),le(r.b.y/2,3),le(r.b.w-1,3),le(r.b.h-1,3),le(d,3),new Uint8Array([o.alpha?3:2])));push(r.data);}
    return new Blob([fcc('RIFF'),le(n,4),fcc('WEBP'),...out],{type:'image/webp'});
  }
}

/* ===== MP4 (H.264) ===== */
const be=(v,n)=>{const o=new Uint8Array(n);for(let i=n-1;i>=0;i--){o[i]=v&255;v=Math.floor(v/256);}return o;};
const box=(t,...a)=>{const b=cat(...a);return cat(be(b.length+8,4),fcc(t),b);};
const be32s=a=>{const o=new Uint8Array(a.length*4),v=new DataView(o.buffer);a.forEach((x,i)=>v.setUint32(i*4,x));return o;};
class Mp4Sink{
  constructor(W,H,o){Object.assign(this,{W,H,o,s:[],t:0,bytes:0});}
  static bitrate(W,H,fps,q){return Math.round(Math.max(200e3,W*H*Math.max(8,fps)*({low:.05,mid:.1,high:.2}[q])));}
  async init(){
    if(!window.VideoEncoder)throw new Error('Bu tarayıcı MP4 kodlamayı desteklemiyor. GIF veya WebP seçin.');
    const{W,H,o}=this,base={width:W,height:H,bitrate:Mp4Sink.bitrate(W,H,o.fps,o.mp4q),framerate:Math.max(1,Math.round(o.fps)),avc:{format:'avc'}};let cfg=null;
    for(const codec of['avc1.640033','avc1.640034','avc1.64002a','avc1.4d002a','avc1.42e02a','avc1.42e01f'])try{const c={...base,codec};if((await VideoEncoder.isConfigSupported(c)).supported){cfg=c;break;}}catch(e){}
    if(!cfg)throw new Error('Bu bilgisayarda H.264 kodlayıcı bulunamadı. GIF veya WebP seçin.');
    this.enc=new VideoEncoder({error:e=>{this.err=e;},output:(c,m)=>{if(m&&m.decoderConfig&&m.decoderConfig.description){const x=m.decoderConfig.description;this.avcC=new Uint8Array(x.buffer?x.buffer.slice(x.byteOffset,x.byteOffset+x.byteLength):x.slice(0));}
      const u=new Uint8Array(c.byteLength);c.copyTo(u);this.s.push({u,key:c.type==='key'});this.bytes+=u.length;}});
    this.enc.configure(cfg);this.ds=[];
  }
  async add(img,delay,full,canvas){
    if(this.err)throw this.err;
    const f=new VideoFrame(canvas,{timestamp:Math.round(this.t*1000),duration:Math.round(delay*1000)});
    this.enc.encode(f,{keyFrame:this.ds.length%60===0});f.close();this.t+=delay;this.ds.push(delay);
    while(this.enc.encodeQueueSize>4&&!this.err)await new Promise(r=>setTimeout(r,3));
  }
  async settle(){await this.enc.flush();if(this.err)throw this.err;}
  async finish(){
    await this.settle();this.enc.close();
    const{W,H,s}=this,TS=90000;let acc=0,used=0;
    const du=this.ds.map(d=>{acc+=d*TS/1000;const x=Math.round(acc)-used;used+=x;return x;}),dur=used;
    const stts=[];for(const d of du){const l=stts[stts.length-1];if(l&&l[1]===d)l[0]++;else stts.push([1,d]);}
    const M=be32s([0x10000,0,0,0,0x10000,0,0,0,0x40000000]),z=n=>new Uint8Array(n),keys=[];s.forEach((x,i)=>{if(x.key)keys.push(i+1);});
    const ftyp=box('ftyp',fcc('isom'),be(512,4),fcc('isomiso2avc1mp41'));
    const avc1=box('avc1',z(6),be(1,2),z(16),be(W,2),be(H,2),be(0x480000,4),be(0x480000,4),z(4),be(1,2),z(32),be(24,2),be(65535,2),box('avcC',this.avcC));
    const moov=off=>box('moov',box('mvhd',z(12),be(TS,4),be(dur,4),be(0x10000,4),be(0x100,2),z(10),M,z(24),be(2,4)),
      box('trak',box('tkhd',be(3,4),z(8),be(1,4),z(4),be(dur,4),z(16),M,be(W*65536,4),be(H*65536,4)),
        box('mdia',box('mdhd',z(12),be(TS,4),be(dur,4),be(0x55c4,2),z(2)),box('hdlr',z(8),fcc('vide'),z(12),fcc('Video'),z(1)),
          box('minf',box('vmhd',be(1,4),z(8)),box('dinf',box('dref',z(4),be(1,4),box('url ',be(1,4)))),
            box('stbl',box('stsd',z(4),be(1,4),avc1),box('stts',z(4),be(stts.length,4),be32s(stts.flat())),box('stss',z(4),be(keys.length,4),be32s(keys)),
              box('stsc',z(4),be(1,4),be32s([1,s.length,1])),box('stsz',z(8),be(s.length,4),be32s(s.map(x=>x.u.length))),box('stco',z(4),be(1,4),be(off,4)))))));
    const len=moov(0).length,data=s.reduce((a,x)=>a+x.u.length,0);
    return new Blob([ftyp,moov(ftyp.length+len+8),be(data+8,4),fcc('mdat'),...s.map(x=>x.u)],{type:'video/mp4'});
  }
}

/* ===== AVI (Motion JPEG) ===== */
class AviSink{
  constructor(W,H,o){Object.assign(this,{W,H,o,parts:[],idx:[],off:4,t:0,n:0,bytes:0,max:0,noPixels:true});}
  async init(){this.fps=Math.max(1,this.o.fps||25);}
  async add(img,delay,full,canvas){
    const b=await toBlob(canvas,'image/jpeg',{low:.7,mid:.86,high:.95}[this.o.mp4q]);this.t+=delay;this.bytes+=b.size+24;
    /* AVI sabit kare hızlıdır: uzun duran kare tekrarlanır */
    for(const end=Math.max(this.n+1,Math.round(this.t/1000*this.fps));this.n<end;this.n++){
      const p=b.size&1;if(this.off+b.size>2.0e9)throw new Error('AVI dosyası 2 GB sınırını aşıyor. Boyutu veya kaliteyi düşürün');
      this.idx.push([this.off,b.size]);this.parts.push(cat(fcc('00dc'),le(b.size,4)),b);if(p)this.parts.push(new Uint8Array(1));this.off+=8+b.size+p;this.max=Math.max(this.max,b.size);}
  }
  async settle(){}
  async finish(){
    const{W,H,n,fps}=this,ch=(t,...a)=>{const b=cat(...a);return cat(fcc(t),le(b.length,4),b);},z=k=>new Uint8Array(k),rate=Math.round(fps*1000);
    const hdr=ch('LIST',fcc('hdrl'),ch('avih',le(Math.round(1e6/fps),4),le(Math.min(4e9,this.max*fps),4),z(4),le(0x10,4),le(n,4),z(4),le(1,4),le(this.max,4),le(W,4),le(H,4),z(16)),
      ch('LIST',fcc('strl'),ch('strh',fcc('vidsMJPG'),z(12),le(1000,4),le(rate,4),z(4),le(n,4),le(this.max,4),le(0xffffffff,4),z(4),z(4),le(W,2),le(H,2)),
        ch('strf',le(40,4),le(W,4),le(H,4),le(1,2),le(24,2),fcc('MJPG'),le(W*H*3,4),z(16))));
    const ix=new DataView(new ArrayBuffer(n*16));this.idx.forEach(([o,s],i)=>{ix.setUint32(i*16,0x30306463);ix.setUint32(i*16+4,0x10,true);ix.setUint32(i*16+8,o,true);ix.setUint32(i*16+12,s,true);});
    return new Blob([fcc('RIFF'),le(4+hdr.length+8+this.off+8+n*16,4),fcc('AVI '),hdr,fcc('LIST'),le(this.off,4),fcc('movi'),...this.parts,fcc('idx1'),le(n*16,4),ix.buffer],{type:'video/x-msvideo'});
  }
}

/* ===== Tek tek kareler (klasör veya ZIP) ===== */
const crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=crcT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
/* Kareleri tek tek PNG/JPG yazar. o.dir verilirse klasöre, verilmezse ZIP'e. Aynı anda en çok 4 kare işlenir. */
class FrameSink{
  constructor(W,H,o){Object.assign(this,{o,files:[],n:0,bytes:0,live:new Set(),noPixels:true,pad:Math.max(4,String(o.count||0).length)});}
  async init(){}
  async add(img,delay,full,canvas){
    if(this.err)throw this.err;
    const i=this.n++,jpg=this.o.imgf==='jpg',name=`kare_${String(this.o.nums?this.o.nums[i]:i+1).padStart(this.pad,'0')}.${jpg?'jpg':'png'}`;
    const p=(async()=>{const b=await toBlob(canvas,jpg?'image/jpeg':'image/png',jpg?this.o.jpgq/100:undefined);
      if(this.o.dir)await this.o.dir.write(name,b);else this.files[i]={nm:fcc(name),b,crc:crc32(new Uint8Array(await b.arrayBuffer()))};
      this.bytes+=b.size;})().catch(e=>{this.err=this.err||e;}).finally(()=>this.live.delete(p));
    this.live.add(p);while(this.live.size>=4)await Promise.race(this.live);
  }
  async settle(){await Promise.all(this.live);if(this.err)throw this.err;}
  async finish(){
    await this.settle();if(this.o.dir)return null;
    const parts=[],cen=[];let off=0;
    for(const f of this.files){const c=cat(le(f.crc,4),le(f.b.size,4),le(f.b.size,4),le(f.nm.length,2),le(0,2));
      parts.push(cat(le(0x04034b50,4),le(20,2),le(0,4),le(0,2),le(0x21,2),c,f.nm),f.b);
      cen.push(cat(le(0x02014b50,4),le(20,2),le(20,2),le(0,4),le(0,2),le(0x21,2),c,le(0,10),le(off,4),f.nm));off+=30+f.nm.length+f.b.size;}
    const cs=cen.reduce((a,x)=>a+x.length,0);
    return new Blob([...parts,...cen,cat(le(0x06054b50,4),le(0,4),le(this.n,2),le(this.n,2),le(cs,4),le(off,4),le(0,2))],{type:'application/zip'});
  }
}

/* ===== Tarayıcının açamadığı biçimler: gömülü FFmpeg çözücüsü (decoder/) ===== */
let ffMod=null;
function ffModule(){return ffMod||(ffMod=(async()=>{
  const b=Uint8Array.from(atob($('ffwasm').textContent.trim()),c=>c.charCodeAt(0));
  return WebAssembly.compile(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
})().catch(e=>{ffMod=null;throw e;}));}
const ffWorker=function(){
  let M,file,C=null,c0=0;const rd=new FileReaderSync();
  const read=(pos,p,n)=>{if(!C||pos<c0||pos>=c0+C.length){c0=pos;C=new Uint8Array(rd.readAsArrayBuffer(file.slice(pos,pos+Math.max(n,1048576))));}
    const s=C.subarray(pos-c0,pos-c0+n);M.HEAPU8.set(s,p);return s.length;};
  const str=p=>M.UTF8ToString(p);
  const cancelled=new Set(),mc=new MessageChannel();let ping=null;mc.port1.onmessage=()=>{const p=ping;ping=null;p&&p();};const breathe=()=>new Promise(r=>{ping=r;mc.port2.postMessage(0);});
  /* mode 0: tam kalite, 2: büyük videoda yarı boy (önizleme, küçültülmüş çıktı). raw: ham RGBA */
  const out=m=>{const p=M._ff_rgba(m.mode|0);if(!p)throw new Error('renk biçimi desteklenmiyor');const w=M._ff_ow(),h=M._ff_oh(),b=M.HEAPU8.slice(p,p+w*h*4).buffer;
    return m.raw?{buf:b,w,h}:createImageBitmap(new ImageData(new Uint8ClampedArray(b),w,h));};
  const ops={
    async open(m){file=m.file;M=await FFDec({readAt:read,instantiateWasm:(i,cb)=>{WebAssembly.instantiate(m.mod,i).then(x=>cb(x,m.mod));return{};}});
      const r=M._ff_open(file.size);if(r<0)throw new Error(str(M._ff_err()));
      let dur=M._ff_dur(),fps=M._ff_fps();if(!(dur>0)&&!m.still)dur=M._ff_scan();const[fmt,codec]=str(M._ff_desc()).split('|');
      M._ff_align();if(!M._ff_at(0,1e6))throw new Error('codec:'+codec);
      const n=M._ff_nkeys();let keys=[];if(n){const p=M._malloc(n*8);M._ff_keys(p);keys=Array.from(new Float64Array(M.HEAPU8.buffer,p,n));M._free(p);}
      return{w:M._ff_w(),h:M._ff_h(),fps,dur,rot:M._ff_rot(),fmt,codec,keys};},
    async at(m){let r;while((r=M._ff_at(m.t,6))===2){await breathe();if(cancelled.has(m.id))throw new Error('iptal');}if(!r)throw new Error('kare okunamadı');return out(m);},
    async key(m){if(!M._ff_key(m.t))throw new Error('kare okunamadı');return out(m);}
  };
  let chain=Promise.resolve();
  onmessage=e=>{const m=e.data;if(m.op==='cancel'){m.ids.forEach(i=>cancelled.add(i));return;}
    chain=chain.then(async()=>{try{if(cancelled.has(m.id))throw new Error('iptal');const r=await ops[m.op](m);postMessage({id:m.id,r},r instanceof ImageBitmap?[r]:r.buf?[r.buf]:[]);}catch(x){postMessage({id:m.id,err:String(x&&x.message||x)});}cancelled.delete(m.id);});};
};
class FFDecoder{
  constructor(file){this.file=file;this.jobs=new Map();this.id=0;}
  async open(still){
    const mod=await ffModule(),url=URL.createObjectURL(new Blob([$('ffglue').textContent,';(',ffWorker.toString(),')()'],{type:'text/javascript'}));
    this.w=new Worker(url);const die=m=>{for(const j of this.jobs.values())j.rej(new Error(m));this.jobs.clear();};
    this.w.onerror=e=>die(e.message||'çözücü durdu');this.w.onmessage=e=>{const j=this.jobs.get(e.data.id);if(!j)return;this.jobs.delete(e.data.id);e.data.err?j.rej(new Error(e.data.err)):j.res(e.data.r);};
    try{return this.info=await this.call({op:'open',file:this.file,mod,still});}catch(e){this.close();throw e;}finally{URL.revokeObjectURL(url);}
  }
  call(m){m.id=++this.id;return new Promise((res,rej)=>{if(this.dead)return rej(new Error('kapatıldı'));this.jobs.set(m.id,{res,rej,op:m.op});this.w.postMessage(m);});}
  at(t,mode,raw){return this.call({op:'at',t,mode,raw});}
  key(t,mode){return this.call({op:'key',t,mode});}
  /* Bekleyen kare isteklerini bırakır (kullanıcı başka yere geçti) */
  cancel(){const ids=[...this.jobs].filter(([,j])=>j.op!=='open').map(([i])=>i);if(ids.length)this.w.postMessage({op:'cancel',ids});}
  close(){this.dead=true;if(this.w)this.w.terminate();for(const j of this.jobs.values())j.rej(new Error('kapatıldı'));this.jobs.clear();}
}
/* Aynı dosyayı birden çok çekirdekte çözer: anahtar karelerden bölünen parçalar ayrı worker'lara gider, sonuç sırayla verilir. */
class FFPool{
  constructor(file,first){this.file=file;this.info=first.info;this.d=[Promise.resolve(first)];this.all=[first];this.max=clamp((navigator.hardwareConcurrency||4)>>1,1,5);}
  dec(i){return this.d[i]||(this.d[i]=(async()=>{const d=new FFDecoder(this.file);this.all.push(d);if(this.dead)d.dead=true;await d.open();return d;})());}
  async key(t,mode){return(await this.dec(0)).key(t,mode);}
  close(){this.dead=true;this.all.forEach(d=>d.close());}
  chunks(ts){
    const K=this.info.keys,o=[];let a=0,kp=-1,ki=0;
    for(let j=0;j<ts.length;j++){
      let cut;if(K.length>1){while(ki+1<K.length&&K[ki+1]<=ts[j]+.002)ki++;cut=ki!==kp&&kp>=0&&j-a>=16;if(cut||kp<0||j===a)kp=ki;}else cut=j-a>=48;
      if(cut){o.push([a,j]);a=j;kp=ki;}
    }
    o.push([a,ts.length]);return o;
  }
  async each(ts,cb,stop,{mode=0,raw=false}={}){
    const ch=this.chunks(ts),K=Math.min(this.max,ch.length),{w,h}=this.info,half=mode===2&&w>=640?4:1,ahead=Math.max(3,Math.min(K*28,Math.floor(6e8/(w*h*4/half)))),n=ts.length;let done=0,end=false,wake=[];
    const R=ts.map(()=>{const r={};r.p=new Promise((a,b)=>{r.res=a;r.rej=b;});r.p.catch(()=>{});return r;}),go=()=>{const x=wake;wake=[];x.forEach(f=>f());};
    const lane=async k=>{let d=null;const live=[];
      for(let c=k;c<ch.length;c+=K)for(let j=ch[c][0];j<ch[c][1];j++){
        while(!end&&j-done>=ahead)await new Promise(r=>wake.push(r));if(end)return;
        try{d=d||await this.dec(k);}catch(e){for(let q=j;q<n;q++)R[q].rej(e);return;}
        const p=d.at(ts[j],mode,raw);p.then(R[j].res,R[j].rej);live.push(p.catch(()=>{}));if(live.length>=3)await live.shift();
      }};
    for(let k=0;k<K;k++)lane(k);
    let j=0;try{for(;j<n;j++){if(stop&&stop())return;const im=await R[j].p;done=j+1;go();try{await cb(im,j);}finally{if(im.close)im.close();}}}
    finally{end=true;go();for(let q=j;q<n;q++)R[q].p.then(b=>b.close&&b.close(),()=>{});}
  }
}

/* ===== MP4/MOV ayrıştırıcı (WebCodecs için) ===== */
async function demuxMp4(file){
  if(!window.VideoDecoder)return null;
  let pos=0,moov=null;
  while(pos+8<=file.size){
    const h=new DataView(await file.slice(pos,pos+16).arrayBuffer());let sz=h.getUint32(0);const t=String.fromCharCode(h.getUint8(4),h.getUint8(5),h.getUint8(6),h.getUint8(7));
    if(pos===0&&!/ftyp|moov|wide|mdat|free|skip/.test(t))return null;
    if(sz===1)sz=h.getUint32(8)*4294967296+h.getUint32(12);else if(sz===0)sz=file.size-pos;
    if(sz<8)return null;
    if(t==='moov'){if(sz>2e8)return null;moov=new DataView(await file.slice(pos,pos+sz).arrayBuffer());break;}
    pos+=sz;
  }
  if(!moov)return null;
  const v=moov,ty=p=>String.fromCharCode(v.getUint8(p+4),v.getUint8(p+5),v.getUint8(p+6),v.getUint8(p+7));
  const kids=(s,e)=>{const r={};for(let p=s;p+8<=e;){const n=v.getUint32(p);if(n<8)break;const t=ty(p);(r[t]=r[t]||[]).push([p+8,Math.min(e,p+n)]);p+=n;}return r;};
  const root=kids(8,v.byteLength),mv=root.mvhd[0][0],mts=v.getUint32(mv+(v.getUint8(mv)?20:12));
  for(const tk of root.trak||[]){
    const T=kids(...tk),D=kids(...T.mdia[0]);if(v.getUint32(D.hdlr[0][0]+8)!==0x76696465)continue;
    const md=D.mdhd[0][0],ts=v.getUint32(md+(v.getUint8(md)?20:12)),B=kids(...kids(...D.minf[0]).stbl[0]);
    const g=n=>B[n]&&B[n][0][0],n=v.getUint32(g('stsz')+8),fix=v.getUint32(g('stsz')+4);if(!n)return null;
    const k0=v.getUint8(tk[0]?T.tkhd[0][0]:0),mx=T.tkhd[0][0]+(k0?52:40),a=v.getInt32(mx),b=v.getInt32(mx+4),c=v.getInt32(mx+12),d=v.getInt32(mx+16);
    const rot=a>0&&d>0&&!b&&!c?0:!a&&!d&&b>0&&c<0?90:a<0&&d<0&&!b?180:!a&&!d&&b<0&&c>0?270:-1;if(rot<0)return null;
    let shift=0;
    if(T.edts){const E=kids(...T.edts[0]);if(E.elst){const p=E.elst[0][0],v1=v.getUint8(p),cnt=v.getUint32(p+4);let q=p+8,real=0;
      for(let i=0;i<cnt;i++){const dur=v1?v.getUint32(q+4):v.getUint32(q),mt=v1?v.getInt32(q+8)*4294967296+v.getUint32(q+12):v.getInt32(q+4);
        if(mt<0)shift+=dur/mts;else{if(real++)return null;shift-=mt/ts;}q+=v1?20:12;}}}
    const S=new Array(n);let p=g('stts'),cnt=v.getUint32(p+4),i=0,dts=0;const hist=new Map();
    for(let e=0;e<cnt;e++){const c2=v.getUint32(p+8+e*8),dl=v.getUint32(p+12+e*8);hist.set(dl,(hist.get(dl)||0)+c2);for(let j=0;j<c2&&i<n;j++){S[i++]={pts:dts,off:0,size:0,key:!B.stss};dts+=dl;}}
    if(i<n)return null;
    if(B.ctts){p=g('ctts');cnt=v.getUint32(p+4);i=0;for(let e=0;e<cnt;e++){const c2=v.getUint32(p+8+e*8),o=v.getInt32(p+12+e*8);for(let j=0;j<c2&&i<n;j++)S[i++].pts+=o;}}
    for(const s of S)s.pts=s.pts/ts+shift;
    if(B.stss){p=g('stss');cnt=v.getUint32(p+4);for(let e=0;e<cnt;e++)S[v.getUint32(p+8+e*4)-1].key=true;}
    p=g('stsz');for(i=0;i<n;i++)S[i].size=fix||v.getUint32(p+12+i*4);
    const co=B.stco?g('stco'):g('co64'),nc=v.getUint32(co+4),chunk=x=>B.stco?v.getUint32(co+8+x*4):v.getUint32(co+8+x*8)*4294967296+v.getUint32(co+12+x*8);
    p=g('stsc');cnt=v.getUint32(p+4);i=0;
    for(let e=0;e<cnt;e++){const f=v.getUint32(p+8+e*12)-1,per=v.getUint32(p+12+e*12),l=e+1<cnt?v.getUint32(p+20+e*12)-1:nc;
      for(let x=f;x<l&&i<n;x++){let o=chunk(x);for(let j=0;j<per&&i<n;j++){S[i].off=o;o+=S[i].size;i++;}}}
    const sd=g('stsd')+8,ct=ty(sd),W=v.getUint16(sd+32),H=v.getUint16(sd+34),X=kids(sd+86,sd+v.getUint32(sd));
    const hx=(x,l=2)=>x.toString(16).padStart(l,'0');let codec=null,desc=null;
    const raw=t=>new Uint8Array(v.buffer.slice(...X[t][0]));
    if(X.avcC){desc=raw('avcC');codec='avc1.'+hx(desc[1])+hx(desc[2])+hx(desc[3]);}
    else if(X.hvcC){desc=raw('hvcC');let cf=(desc[2]<<24|desc[3]<<16|desc[4]<<8|desc[5])>>>0,rv=0;for(let j=0;j<32;j++){rv=(rv<<1|cf&1)>>>0;cf>>>=1;}
      const cs=[...desc.subarray(6,12)];while(cs.length&&!cs[cs.length-1])cs.pop();
      codec=`${ct}.${['','A','B','C'][desc[1]>>6]}${desc[1]&31}.${rv.toString(16)}.${desc[1]&32?'H':'L'}${desc[12]}${cs.map(x=>'.'+x.toString(16)).join('')}`;}
    else if(X.vpcC){const q=raw('vpcC');codec=`vp09.${String(q[4]).padStart(2,'0')}.${String(q[5]).padStart(2,'0')}.${String(q[6]>>4).padStart(2,'0')}`;}
    else if(X.av1C){const q=raw('av1C');codec=`av01.${q[1]>>5}.${String(q[1]&31).padStart(2,'0')}${q[2]&128?'H':'M'}.${q[2]&64?'10':'08'}`;}
    if(!codec)return null;
    const cfg={codec,codedWidth:W,codedHeight:H};if(desc)cfg.description=desc;
    /* Renk etiketi olmayan SD video BT.601'dir; çözücü aksi hâlde BT.709 varsayar */
    if(H<720&&!X.colr)cfg.colorSpace={primaries:'smpte170m',transfer:'smpte170m',matrix:'smpte170m',fullRange:false};
    try{if(!(await VideoDecoder.isConfigSupported(cfg)).supported)return null;}catch(e){return null;}
    let best=0,bn=0;for(const[dl,c2]of hist)if(c2>bn){bn=c2;best=dl;}
    const keys=[];S.forEach((s,j)=>{if(s.key)keys.push(j);});if(!keys.length)return null;
    return{file,samples:S,keys,cfg,rot,codec:ct,fps:bn/n>0.6?ts/best:n/(dts/ts)};
  }
  return null;
}
/* ts: artan sırada saniyeler. Her hedef için o anda görünen kareyi cb(VideoFrame,j) ile verir. */
async function decodeMp4(m,ts,cb,stop){
  const S=m.samples,q=[];let err=null,wake=null,flushed=false,flushing=false,j=0,prev=null;
  const poke=()=>{if(wake){const w=wake;wake=null;w();}},us=t=>Math.round(t*1e6),EPS=1500;
  const keyFor=t=>{let r=m.keys[0];for(const k of m.keys){if(us(S[k].pts)<=us(t)+EPS)r=k;else break;}return r;};
  const dec=new VideoDecoder({output:f=>{q.push(f);poke();},error:e=>{err=e;poke();}});dec.ondequeue=poke;
  dec.configure(m.cfg);
  let s=keyFor(ts[0]),bs=0,buf=null,idle=0,kbT=-1,kb=0;
  const read=async(o,n)=>{if(!buf||o<bs||o+n>bs+buf.length){bs=o;buf=new Uint8Array(await m.file.slice(o,o+Math.max(n,4194304)).arrayBuffer());}return buf.subarray(o-bs,o-bs+n);};
  try{
    while(j<ts.length){
      if(stop&&stop())return j;
      if(err)throw err;
      if(q.length){idle=0;const f=q.shift();
        while(j<ts.length&&us(ts[j])+EPS<f.timestamp){if(stop&&stop()){f.close();return j;}try{await cb(prev||f,j);}catch(e){f.close();throw e;}j++;}
        if(prev)prev.close();prev=f;continue;}
      if(flushed){if(!prev)throw new Error('kare çözülemedi');while(j<ts.length){if(stop&&stop())return j;await cb(prev,j);j++;}break;}
      if(s<S.length&&dec.decodeQueueSize<6){
        if(kbT!==j){kbT=j;kb=keyFor(ts[j]);}
        if(kb>s)s=kb;
        const x=S[s++];dec.decode(new EncodedVideoChunk({type:x.key?'key':'delta',timestamp:us(x.pts),data:await read(x.off,x.size)}));continue;}
      if(s>=S.length&&!flushing){flushing=true;dec.flush().then(()=>{flushed=true;poke();},e=>{err=err||e;poke();});}
      if(q.length||flushed||err)continue;
      await new Promise(r=>{wake=r;setTimeout(()=>{if(wake===r){wake=null;idle++;r();}},250);});
      if(idle>40)throw new Error('çözücü yanıt vermiyor');
    }
    return j;
  }catch(e){e.at=j;throw e;}
  finally{if(prev)prev.close();q.forEach(f=>f.close());q.length=0;try{if(dec.state!=='closed')dec.close();}catch(e){}}
}
function seekTo(v,t){return new Promise(res=>{if(Math.abs(v.currentTime-t)<5e-4&&v.readyState>=2&&!v.seeking)return res();let done=false;
  const f=()=>{if(done)return;done=true;v.removeEventListener('seeked',f);clearTimeout(to);res();};const to=setTimeout(f,4000);v.addEventListener('seeked',f);v.currentTime=t;});}
/* WebCodecs yoksa: <video> öğesini oynatarak ardışık yakalama, gerektiğinde arama */
async function grabByVideo(v,ts,fps,cb,stop){
  const half=0.45/(fps||30),last=Math.max(0,v.duration-0.01);let cur=-1,play=!!v.requestVideoFrameCallback;v.muted=true;
  const adv=t=>new Promise((res,rej)=>{let fin=false;const end=(ok,e)=>{if(fin)return;fin=true;clearTimeout(to);v.pause();v.removeEventListener('ended',on);ok?res():rej(e);};
    const on=()=>end(false,new Error('son'));const to=setTimeout(()=>end(false,new Error('süre')),4000);v.addEventListener('ended',on);
    const f=(n,md)=>{if(fin)return;cur=md.mediaTime;cur>=t-half?end(true):v.requestVideoFrameCallback(f);};v.requestVideoFrameCallback(f);v.play().catch(e=>end(false,e));});
  for(let j=0;j<ts.length;j++){
    if(stop&&stop())return;const t=Math.min(ts[j],last);
    let ok=false;
    if(play&&cur>=0&&t>=cur-1e-3&&t-cur<1){
      if(t<=cur+half)ok=true;else try{await adv(t);ok=cur<t+3*half;}catch(e){play=e.message==='son'?play:false;}
    }
    if(!ok){await seekTo(v,t);cur=t;}
    await cb(v,j);
  }
}
