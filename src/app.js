/* ===== Yardımcılar ===== */
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const IC={film:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',crop:'<path d="M7 2v15h15M2 7h15v15"/>',speed:'<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',color:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 8h7M12 12h9M12 16h7"/>',layer:'<path d="m12 3 9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>',canvas:'<rect x="7" y="7" width="10" height="10"/><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/>',open:'<path d="M3 19V5h6l2 3h10v11z"/>',image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5-5 3 3 4-4 4 4"/>',rec:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8"/><circle cx="12" cy="10.5" r="2.5"/>',undo:'<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3"/>',redo:'<path d="m16 5 5 5-5 5M21 10H10a6 6 0 0 0 0 12h3"/>',play:'<path d="M7 4v16l13-8z" fill="currentColor"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="4" stroke-linecap="butt"/>',prev:'<path d="M18 5v14l-9-7zM6 5v14"/>',next:'<path d="M6 5v14l9-7zM18 5v14"/>',theme:'<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01"/>',text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',box:'<rect x="4" y="6" width="16" height="12"/>',arrow:'<path d="M5 19 19 5M9 5h10v10"/>',hide:'<path d="M3 3l18 18M6 7c-2 1.3-3 3-4 5 2 4 6 7 10 7 1.7 0 3.3-.5 4.7-1.3M10 5.2c.6-.1 1.3-.2 2-.2 4 0 8 3 10 7-.6 1.2-1.4 2.3-2.3 3.3"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',up:'<path d="m6 14 6-6 6 6"/>',cw:'<path d="M20 4v6h-6M20 10a8 8 0 1 0 1 5"/>',ccw:'<path d="M4 4v6h6M4 10a8 8 0 1 1-1 5"/>',fh:'<path d="M12 3v18M9 7 3 17h6zM15 7l6 10h-6z"/>',fv:'<path d="M3 12h18M7 9l10-6v6zM7 15l10 6v-6z"/>',save:'<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const fmtB=b=>b>=1048576?(b/1048576).toFixed(b>=1e8?0:1).replace('.',',')+' MB':Math.max(1,Math.round(b/1024))+' KB';
const fmtT=s=>{s=Math.max(0,s);const m=Math.floor(s/60);return m+':'+(s-m*60).toFixed(2).padStart(5,'0').replace('.',',');};
const mk=(w,h,rf)=>{const c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);return[c,c.getContext('2d',rf?{willReadFrequently:true}:undefined)];};
const store={get(k){try{return JSON.parse(localStorage.getItem('gifatolyesi.'+k));}catch(e){return null;}},set(k,v){try{localStorage.setItem('gifatolyesi.'+k,JSON.stringify(v));}catch(e){}}};
const NATIVE=typeof Neutralino!=='undefined';
function toast(m,err){const t=$('toast');t.textContent=m;t.className=err?'err':'';t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,err?7000:3500);}
function busy(t,v,cancel){$('busy').hidden=t==null;$('busyX').hidden=!cancel;$('busyX').onclick=cancel||null;if(t!=null){$('busyT').textContent=t;v==null?$('busyP').removeAttribute('value'):$('busyP').value=v;}}

/* ===== Durum ===== */
const S={src:null,doc:null,hist:[],redo:[],base:'',seq:[],pos:0,playing:false,tool:'src',sel:null,fsel:new Set(),fanchor:0,assets:new Map(),aid:0,out:null,view:'edit',exp:null,est:null,selMs:300};
const XDEF={fmt:'gif',colors:256,dither:'hq',palette:'global',lossy:20,tol:12,diff:true,loop:0,target:0,webpq:75,mp4q:'mid',imgf:'png',jpgq:92,dest:'dir',allf:true};
const X=Object.assign({},XDEF,store.get('cikti')||{});
const newDoc=()=>({a:0,b:0,fps:10,speed:1,mode:'normal',delay:null,nth:1,edits:null,ek:'',crop:null,ratio:'',rot:0,fh:false,fv:false,w:null,h:null,lock:true,
  fx:{b:100,c:100,s:100,hue:0,bl:0,g:0,se:0,inv:0},pad:{t:0,r:0,b:0,l:0,ratio:'',color:'#000000',tr:false},layers:[]});
const vid=document.createElement('video'),vid2=document.createElement('video');for(const v of[vid,vid2]){v.muted=true;v.playsInline=true;v.preload='auto';}

/* ===== Geometri ===== */
const ratioOf=s=>{const[a,b]=s.split(':').map(Number);return a/b;};
const MAXE=4096;
function geom(d,k=1){
  const s=S.src,q=d.rot%180!==0,OW=q?s.h:s.w,OH=q?s.w:s.h,c=d.crop||{x:0,y:0,w:1,h:1};
  const cw=Math.max(2,Math.round(c.w*OW)),ch=Math.max(2,Math.round(c.h*OH)),cx=clamp(Math.round(c.x*OW),0,OW-cw),cy=clamp(Math.round(c.y*OH),0,OH-ch);
  let w,h;if(d.w){w=d.w;h=d.lock||!d.h?w*ch/cw:d.h;}else{w=cw;h=ch;}
  const lim=Math.min(1,MAXE/Math.max(w,h));w=Math.max(4,Math.round(w*lim*k));h=Math.max(4,Math.round(h*lim*k));
  let{t,r,b,l}=d.pad;t=Math.round(t*k);r=Math.round(r*k);b=Math.round(b*k);l=Math.round(l*k);
  if(d.pad.ratio){const R=ratioOf(d.pad.ratio),W=w+l+r,H=h+t+b;if(W/H<R){const x=Math.round(H*R)-W;l+=x>>1;r+=x-(x>>1);}else{const x=Math.round(W/R)-H;t+=x>>1;b+=x-(x>>1);}}
  return{OW,OH,cx,cy,cw,ch,w,h,t,l,W:w+l+r,H:h+t+b};
}
function orient(x,d){const s=S.src,q=d.rot%180!==0,OW=q?s.h:s.w,OH=q?s.w:s.h;x.translate(OW/2,OH/2);x.scale(d.fh?-1:1,d.fv?-1:1);x.rotate(d.rot*Math.PI/180);x.translate(-s.w/2,-s.h/2);}
function fxStr(f,w){const t=[];if(f.b!=100)t.push(`brightness(${f.b}%)`);if(f.c!=100)t.push(`contrast(${f.c}%)`);if(f.s!=100)t.push(`saturate(${f.s}%)`);if(f.hue)t.push(`hue-rotate(${f.hue}deg)`);if(f.g)t.push(`grayscale(${f.g}%)`);if(f.se)t.push(`sepia(${f.se}%)`);if(f.inv)t.push(`invert(${f.inv}%)`);if(f.bl)t.push(`blur(${f.bl*w/1000}px)`);return t.join(' ')||'none';}
/* Tek render yolu: önizleme, tahmin ve dışa aktarma aynı fonksiyonu kullanır. */
function render(x,im,d,g,info){
  x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.filter='none';x.clearRect(0,0,g.W,g.H);
  if(!d.pad.tr&&(g.W!==g.w||g.H!==g.h)){x.fillStyle=d.pad.color;x.fillRect(0,0,g.W,g.H);}
  x.save();x.imageSmoothingQuality='high';x.beginPath();x.rect(g.l,g.t,g.w,g.h);x.clip();x.filter=fxStr(d.fx,g.w);
  x.translate(g.l,g.t);x.scale(g.w/g.cw,g.h/g.ch);x.translate(-g.cx,-g.cy);orient(x,d);x.drawImage(im,0,0,S.src.w,S.src.h);x.restore();
  for(const l of d.layers)if(!l.hide&&info.time>=l.from-1e-6&&(l.to==null||info.time<=l.to+1e-6))drawLayer(x,l,g.W,g.H,info);
}
/* Zaman etiketi: biçimler ve hazır görünümler */
const isT=l=>l.type==='text'||l.type==='time',wide=l=>l.look==='strip'||l.look==='prog'||l.look==='ruler';
const TF={s0:'12 sn',s1:'12,3 sn',sn:'12,34 sn',s3:'12,345 sn',ms:'12345 ms',dk:'00:12,34',dkm:'00:12,345',sd:'00:00:12',sdm:'00:00:12,345',tc:'00:00:12:08 (kare kodu)',kare:'Kare 12 / 90',pct:'%41',saat:'14:05:32 (gerçek saat)',saatm:'14:05:32,120 (gerçek saat)',tarih:'30.12.2026 14:05:32'};
const isClk=l=>/^(saat|saatm|tarih)$/.test(l.fmt);
const z2=(n,k=2)=>String(n).padStart(k,'0'),locISO=d=>`${d.getFullYear()}-${z2(d.getMonth()+1)}-${z2(d.getDate())}T${z2(d.getHours())}:${z2(d.getMinutes())}:${z2(d.getSeconds())}`;
function timeText(l,info){
  if(l.fmt==='kare')return l.pre+`Kare ${info.i+1} / ${info.n}`;if(l.fmt==='pct')return l.pre+'%'+Math.round(info.n>1?info.i/(info.n-1)*100:100);
  const src=l.base==='src';let v=(src?info.src:info.time)+(+l.off||0);
  if(isClk(l)){const D=new Date((Date.parse(l.clk||'2026-01-01T12:00:00')||0)+Math.round(v*1000)),h=`${z2(D.getHours())}:${z2(D.getMinutes())}:${z2(D.getSeconds())}`;return l.pre+(l.fmt==='tarih'?`${z2(D.getDate())}.${z2(D.getMonth()+1)}.${D.getFullYear()} ${h}`:l.fmt==='saatm'?h+','+z2(D.getMilliseconds(),3):h);}
  if(l.rev)v=(src&&isVid()?S.src.dur:info.total)-(src?info.src:info.time)+(+l.off||0);
  let s,neg=v<0;const a=Math.abs(v),dec=k=>a.toFixed(k).replace('.',',')+' sn',hms=(q)=>`${z2(Math.floor(q/3600))}:${z2(Math.floor(q/60)%60)}:${z2(q%60)}`;
  switch(l.fmt){
    case's0':s=Math.floor(a+1e-4)+' sn';break;case's1':s=dec(1);break;case's3':s=dec(3);break;case'ms':s=Math.round(a*1000)+' ms';break;
    case'dk':{const c=Math.round(a*100);s=`${z2(Math.floor(c/6000))}:${z2(Math.floor(c/100)%60)},${z2(c%100)}`;break;}
    case'dkm':{const c=Math.round(a*1000);s=`${z2(Math.floor(c/60000))}:${z2(Math.floor(c/1000)%60)},${z2(c%1000,3)}`;break;}
    case'sdm':{const c=Math.round(a*1000);s=hms(Math.floor(c/1000))+','+z2(c%1000,3);break;}
    case'sd':s=hms(Math.floor(a+1e-4));break;
    case'tc':{const f=S.src.fps||info.n/Math.max(.01,info.total),e=a+.1/f,q=Math.floor(e);s=hms(q)+':'+z2(Math.min(Math.ceil(f)-1,Math.floor((e-q)*f)));break;}
    default:s=dec(2);}
  if(!/[1-9]/.test(s))neg=false;return l.pre+(neg?'−':l.sign?'+':'')+s;
}
const TLOOK={font:'Consolas',bold:true,size:6,color:'#ffffff',ow:0,oc:'#000000',bg:false,bgc:'#111827',look:'text',pre:'',ttl:'',rad:false,sign:false,op:100};
const TS={kutu:['Kutu',{bg:true,fmt:'sn'}],kontur:['Kontur',{font:'Arial',size:8,color:'#ffe14d',ow:6,fmt:'dk'}],kamera:['Kamera',{look:'cam',size:5.5,ow:3,fmt:'tc'}],test:['T+ sayaç',{pre:'T',sign:true,bg:true,bgc:'#ffffff',color:'#111827',fmt:'s3'}],serit:['Alt şerit',{look:'strip',size:5,bgc:'#111827',fmt:'dk'}],cubuk:['İlerleme',{look:'prog',size:4.5,color:'#ffffff',bgc:'#2563eb',ow:4,fmt:'dk'}],
  lcd:['Dijital',{look:'lcd',size:8,color:'#ff4438',bg:true,bgc:'#14181f',fmt:'dk'}],hap:['Rozet',{font:'Segoe UI',bg:true,rad:true,bgc:'#2563eb',fmt:'dk'}],cift:['Başlıklı',{look:'two',font:'Segoe UI',ttl:'Test süresi',size:7,bg:true,fmt:'s3'}],
  halka:['Halka',{look:'ring',font:'Segoe UI',size:5.5,bg:true,bgc:'#111827',color:'#ffffff',oc:'#3b82f6',fmt:'s1'}],cetvel:['Cetvel',{look:'ruler',size:4,bgc:'#111827',oc:'#ffb020',fmt:'s1'}],saat:['Tarih saat',{size:5,ow:5,fmt:'tarih'}]};
const newTime=()=>({type:'time',...TLOOK,...TS.kutu[1],sty:'kutu',base:'out',off:0,rev:false,clk:locISO(new Date(S.src&&S.src.file&&S.src.file.lastModified||Date.now())),x:.5,y:.5});
/* Genişlik, rakamlar değişince oynamasın diye en uzun hâle göre sabitlenir. */
function timeInfo(x,l,W,H,info){
  const fs=l.size/100*H,s=timeText(l,info);x.font=`${l.bold?'700 ':''}${fs}px "${l.font}",monospace`;
  if(wide(l))return{fs,s,w:W,h:fs*({prog:2.1,ruler:2.9}[l.look]||1.7),p:fs*.6};
  const m=t=>x.measureText(t.replace(/\d/g,'0')).width,tw=Math.max(m(s),m(timeText(l,{...info,time:info.total,src:Math.max(info.src,info.total),i:info.n-1}))),p=l.bg?fs*.4:fs*.1,dot=l.look==='cam'?fs*3.1:0;
  if(l.look==='lcd'){const w=Math.max(lcdW(s),lcdW(timeText(l,{...info,time:info.total,src:Math.max(info.src,info.total),i:info.n-1})))*fs;return{fs,s,w:w+fs*.9,h:fs*1.7};}
  if(l.look==='ring'){const q=Math.max(fs*4,tw*1.45);return{fs,s,w:q,h:q,tw};}
  if(l.look==='two'){x.font=`400 ${fs*.55}px "${l.font}",sans-serif`;const w=Math.max(tw,x.measureText(l.ttl||'').width);x.font=`${l.bold?'700 ':''}${fs}px "${l.font}",sans-serif`;return{fs,s,w:w+fs*1.1,h:fs*2.35,tw};}
  return{fs,s,tw,dot,p,w:tw+dot+2*p,h:fs*(l.bg?1.5:1.25)};
}
/* Yedi parçalı rakamlar */
const SEG={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
const lcdS=s=>s.replace(/[^0-9:,.+−%]/g,''),lcdW=s=>[...lcdS(s)].reduce((a,c)=>a+(/[:,.]/.test(c)?.3:.72),0);
function drawLcd(x,s,X,Y,h,color){
  const w=h*.52,t=h*.15,g=t*.12;x.lineCap='butt';x.lineWidth=t;x.strokeStyle=x.fillStyle=color;const a0=x.globalAlpha;
  const L={a:[0,0,1,0],b:[1,0,1,.5],c:[1,.5,1,1],d:[0,1,1,1],e:[0,.5,0,1],f:[0,0,0,.5],g:[0,.5,1,.5]};
  for(const c of lcdS(s)){
    if(/[:]/.test(c)){for(const q of[.3,.7])x.fillRect(X+h*.06,Y+h*q-t/2,t,t);X+=h*.3;continue;}if(/[,.]/.test(c)){x.fillRect(X+h*.06,Y+h-t,t,t*1.1);X+=h*.3;continue;}
    const on=c==='−'?'g':c==='+'?'g':SEG[c]||'';for(const k in L){const[p,q,r,u]=L[k],hz=q===u;x.globalAlpha=on.includes(k)?a0:a0*.1;if(on.includes(k)||/\d/.test(c)){x.beginPath();x.moveTo(X+p*w+(hz?g+t/2:t/2*(1-2*p)+(p?t/2:-t/2)),Y+q*(h-t)+t/2+(hz?0:g));x.lineTo(X+r*w-(hz?g+t/2:0)+(hz?0:t/2*(1-2*r)+(r?t/2:-t/2)),Y+u*(h-t)+t/2-(hz?0:g));x.stroke();}}
    if(c==='+'){x.globalAlpha=a0;x.beginPath();x.moveTo(X+w/2,Y+h*.3);x.lineTo(X+w/2,Y+h*.7);x.stroke();}x.globalAlpha=a0;X+=h*.72;
  }
}
const boxFill=(x,X,Y,w,h,r)=>{x.beginPath();x.roundRect(X,Y,w,h,r);x.fill();};
function drawTime(x,l,W,H,info){
  const t=timeInfo(x,l,W,H,info),fs=t.fs,cy=l.y*H,L=wide(l)?0:l.x*W-t.w/2,T=cy-t.h/2;x.textBaseline='middle';x.lineJoin='round';
  const put=(s,X,Y,c=l.color)=>{if(l.ow>0){x.lineWidth=fs*l.ow/50;x.strokeStyle=l.oc;x.strokeText(s,X,Y);}x.fillStyle=c;x.fillText(s,X,Y);};
  x.textAlign='left';
  if(l.look==='strip'){x.fillStyle=l.bgc;x.fillRect(0,T,W,t.h);put(t.s,t.p,cy);if(l.fmt!=='kare'){x.textAlign='right';put(`Kare ${info.i+1} / ${info.n}`,W-t.p,cy);}return;}
  if(l.look==='prog'){const bh=Math.max(2,fs*.3),y=T+t.h-bh;put(t.s,t.p,T+fs*.8);x.fillStyle='#0008';x.fillRect(0,y,W,bh);x.fillStyle=l.bgc;x.fillRect(0,y,W*(info.n>1?info.i/(info.n-1):1),bh);return;}
  const fr=info.n>1?info.i/(info.n-1):1;
  if(l.look==='ruler'){ /* tüm süre üzerinde geçerli an */
    const T1=Math.max(.01,info.total),st=[.1,.2,.5,1,2,5,10,15,30,60,120,300,600].find(q=>T1/q<=12)||Math.ceil(T1/10),P=t.p,w=W-2*P,y0=T+t.h*.62;x.fillStyle=l.bgc;x.globalAlpha*=.82;x.fillRect(0,T,W,t.h);x.globalAlpha/=.82;x.strokeStyle=x.fillStyle=l.color;x.lineWidth=Math.max(1,fs*.07);x.textAlign='center';
    const f0=x.font;x.font=f0.replace(/[\d.]+px/,fs*.62+'px');x.beginPath();x.moveTo(P,y0);x.lineTo(P+w,y0);for(let i=0;i*st/5<=T1+1e-6;i++){const X=P+w*i*st/5/T1,b=i%5===0;x.moveTo(X,y0);x.lineTo(X,y0-fs*(b?.42:.2));if(b)x.fillText(String(+(i*st/5).toFixed(1)).replace('.',','),X,y0+fs*.52);}x.stroke();x.font=f0;
    const X=P+w*fr;x.fillStyle=l.oc;x.beginPath();x.moveTo(X,y0);x.lineTo(X-fs*.28,y0-fs*.62);x.lineTo(X+fs*.28,y0-fs*.62);x.fill();x.font=f0.replace(/[\d.]+px/,fs*.9+'px');const tw=x.measureText(t.s).width;x.fillText(t.s,clamp(X,P+tw/2,W-P-tw/2),T+fs*.55);return;}
  if(l.look==='ring'){const r=t.w/2,cx=L+r,lw=t.w*.075;if(l.bg){x.fillStyle=l.bgc;x.globalAlpha*=.8;x.beginPath();x.arc(cx,cy,r,0,7);x.fill();x.globalAlpha/=.8;}x.lineWidth=lw;x.lineCap='round';const a0=x.globalAlpha;x.strokeStyle=l.oc;x.globalAlpha=a0*.28;x.beginPath();x.arc(cx,cy,r-lw,0,7);x.stroke();x.globalAlpha=a0;x.beginPath();x.arc(cx,cy,r-lw,-Math.PI/2,-Math.PI/2+Math.max(.001,l.rev?1-fr:fr)*Math.PI*2);x.stroke();x.fillStyle=l.color;x.textAlign='center';x.fillText(t.s,cx,cy);return;}
  if(l.bg){x.fillStyle=l.bgc;boxFill(x,L,T,t.w,t.h,l.rad?t.h/2:0);}
  if(l.look==='lcd'){drawLcd(x,t.s,L+fs*.45+fs*.06,T+fs*.35,fs,l.color);return;}
  if(l.look==='two'){const f0=x.font;x.font=`400 ${fs*.55}px "${l.font}",sans-serif`;put(l.ttl||'',L+fs*.55,T+fs*.62);x.font=f0;put(t.s,L+fs*.55,T+fs*1.5);return;}
  if(l.look==='cam'){const r=fs*.32;x.beginPath();x.arc(L+t.p+r,cy,r,0,7);if(l.ow>0){x.lineWidth=fs*l.ow/50;x.strokeStyle=l.oc;x.stroke();}x.fillStyle='#e5262b';x.fill();put('REC',L+t.p+r*2+fs*.3,cy);}
  put(t.s,L+t.p+t.dot,cy);
}
function textInfo(x,l,H,info){
  const fs=l.size/100*H,lines=l.text.replace(/\{sn\}/g,info.time.toFixed(2).replace('.',',')).replace(/\{kare\}/g,info.i+1).replace(/\{toplam\}/g,info.n).split('\n');
  x.font=`${l.bold?'700 ':''}${fs}px "${l.font}",sans-serif`;let w=0;for(const t of lines)w=Math.max(w,x.measureText(t).width);
  const p=l.bg?fs*.35:fs*.08;return{fs,lines,w:w+2*p,h:lines.length*fs*1.2+(l.bg?fs*.2:0)};
}
function drawLayer(x,l,W,H,info){
  x.save();x.globalAlpha=(l.op??100)/100;
  if(l.type==='text'){const t=textInfo(x,l,H,info),cx=l.x*W,cy=l.y*H;
    if(l.bg){x.fillStyle=l.bgc;x.fillRect(cx-t.w/2,cy-t.h/2,t.w,t.h);}
    x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';
    t.lines.forEach((s,i)=>{const y=cy+(i-(t.lines.length-1)/2)*t.fs*1.2;if(l.ow>0){x.lineWidth=t.fs*l.ow/50;x.strokeStyle=l.oc;x.strokeText(s,cx,y);}x.fillStyle=l.color;x.fillText(s,cx,y);});
  }else if(l.type==='time')drawTime(x,l,W,H,info);
  else if(l.type==='image'){const a=S.assets.get(l.asset);if(a)x.drawImage(a,(l.x-l.w/2)*W,(l.y-l.h/2)*H,l.w*W,l.h*H);}
  else if(l.type==='arrow'){const x1=l.x1*W,y1=l.y1*H,x2=l.x2*W,y2=l.y2*H,t=Math.max(1,l.th/200*H),a=Math.atan2(y2-y1,x2-x1),L=Math.min(Math.hypot(x2-x1,y2-y1),t*4.5);
    x.strokeStyle=x.fillStyle=l.color;x.lineWidth=t;x.beginPath();x.moveTo(x1,y1);x.lineTo(x2-Math.cos(a)*L*.8,y2-Math.sin(a)*L*.8);x.stroke();
    x.beginPath();x.moveTo(x2,y2);for(const s of[-1,1])x.lineTo(x2-Math.cos(a+s*.45)*L*1.1,y2-Math.sin(a+s*.45)*L*1.1);x.fill();
  }else{const X0=(l.x-l.w/2)*W,Y0=(l.y-l.h/2)*H,w=l.w*W,h=l.h*H;
    if(l.type==='rect'){if(l.fill){x.fillStyle=l.color;x.fillRect(X0,Y0,w,h);}else{x.strokeStyle=l.color;x.lineWidth=Math.max(1,l.th/200*H);x.strokeRect(X0,Y0,w,h);}}
    else{const a=Math.round(clamp(X0,0,W)),b=Math.round(clamp(Y0,0,H)),c=Math.round(clamp(X0+w,0,W))-a,e=Math.round(clamp(Y0+h,0,H))-b;
      if(c>0&&e>0){if(l.cm==='solid'){x.fillStyle=l.color;x.fillRect(a,b,c,e);}
        else{const bs=Math.max(2,l.str/100*Math.min(W,H)*.25),sw=Math.max(1,Math.round(c/bs)),sh=Math.max(1,Math.round(e/bs)),[t,tx]=mk(sw,sh);tx.imageSmoothingQuality='high';tx.drawImage(x.canvas,a,b,c,e,0,0,sw,sh);x.globalAlpha=1;x.imageSmoothingEnabled=l.cm==='blur';x.drawImage(t,0,0,sw,sh,a,b,c,e);}}}
  }
  x.restore();
}

/* ===== Kare dizisi ===== */
const isVid=()=>S.src&&S.src.kind==='video';
const baseKey=d=>[d.a,d.b,d.fps,d.speed,d.nth].join('|');
function baseSeq(d){
  const o=[];
  if(isVid()){const fps=clamp(d.fps,.1,50),n=Math.max(1,Math.round((d.b-d.a)/d.speed*fps));for(let k=0;k<n;k++)o.push({k,t:d.a+k*d.speed/fps,d:1000/fps});}
  else{let last=null,sk=0;for(let k=d.a;k<d.b;k++){const dl=(d.delay||S.src.frames[k].d)/d.speed;if(last&&((k-d.a)%d.nth||last.d<19.5)){last.d+=dl;continue;}last={k,t:k,d:dl};o.push(last);}}
  return o;
}
function buildSeq(d=S.doc){
  let s=baseSeq(d);
  if(d.edits){if(d.ek!==baseKey(d)){d.edits=null;d.ek='';if(d===S.doc)toast('Zaman ayarı değiştiği için kare düzenlemeleri sıfırlandı. Geri al ile dönebilirsiniz.');}
    else{const m=new Map(s.map(e=>[e.k,e]));s=d.edits.map(e=>({...m.get(e.k),d:e.d}));}}
  if(d.mode==='reverse')s.reverse();else if(d.mode==='boomerang'&&s.length>2)s=s.concat(s.slice(1,-1).reverse().map(e=>({...e})));
  let t=0;for(const e of s){e.at=t/1000;t+=e.d;}
  return s;
}
const total=s=>s.length?s[s.length-1].at+s[s.length-1].d/1000:0;
const info=(s,i)=>({i,n:s.length,time:s[i].at,src:isVid()?s[i].t:s[i].at,total:total(s)});

/* Dosyadaki döndürme bilgisini uygular */
function upright(s){const r=s.rot||0;if(!r)return im=>im;const[c,x]=mk(s.w,s.h),q=r%180,w=q?s.h:s.w,h=q?s.w:s.h;return im=>{x.save();x.translate(s.w/2,s.h/2);x.rotate(r*Math.PI/180);x.drawImage(im,-w/2,-h/2,w,h);x.restore();return c;};}
/* Önizleme kare önbelleği: gezinirken ve yeniden oynatırken aynı kare ikinci kez çözülmez */
const FC=new Map();let fcBytes=0;
function fcClear(){for(const b of FC.values())if(b.close)b.close();FC.clear();fcBytes=0;}
function fcPut(k,b){if(FC.has(k)){if(b.close)b.close();return FC.get(k);}FC.set(k,b);fcBytes+=b.width*b.height*4;
  for(const[q,x]of FC){if(fcBytes<4e8)break;if(x===curIm||x===b)continue;FC.delete(q);fcBytes-=x.width*x.height*4;if(x.close)x.close();}return b;}
function pvMode(){const g=geom(S.doc),v=pvGeom();return v.cssW*(cropMode()?1:g.w/g.W)/(cropMode()?g.OW:g.cw)*Math.min(2,devicePixelRatio||1)<=.5?2:0;}
const fcKey=(t,m)=>Math.round(t*1e4)+(m?'y':'t');
/* Çizim sırası korunur; iptal edilen istek "iptal" hatasıyla döner */
function ffFrame(s,t,mode=0,op='at'){
  const k=fcKey(t,mode),c=op==='at'&&FC.get(k);if(c){FC.delete(k);FC.set(k,c);return Promise.resolve(c);}
  return s.ff[op](t,mode).then(im=>{if(S.src!==s){im.close();throw new Error('kapatıldı');}if(s.rot){const[c2,x]=mk(...(s.rot%180?[im.height,im.width]:[im.width,im.height]));x.translate(c2.width/2,c2.height/2);x.rotate(s.rot*Math.PI/180);x.drawImage(im,-im.width/2,-im.height/2);im.close();im=c2;}return op==='at'?fcPut(k,im):im;});
}
/* t'den önceki son anahtar kare (bilinmiyorsa t) */
function keyT(s,t){const K=s.keys;if(!K||!K.length)return t;let a=0,b=K.length-1;if(K[0]>t)return t;while(a<b){const m=(a+b+1)>>1;K[m]<=t+.002?a=m:b=m-1;}return Math.max(0,K[a]);}
/* Örnekleme için i. kareye yakın ama ucuza çözülen kare: anahtar kareden en çok max sn uzakta */
function itemNear(items,i,max){const s=S.src;if(!s.keys||!s.keys.length||!isVid())return i;const t=items[i].e.t,k=keyT(s,t);if(t-k<=max)return i;const w=k+max;let b=i,bd=1e9;for(let q=0;q<items.length;q++){const d=Math.abs(items[q].e.t-w);if(d<bd){bd=d;b=q;}}return b;}
/* Kaynaktan kareleri verilen sırayla dolaşır; bellekte yalnız birkaç kare tutar. */
async function iterate(list,cb,stop,opt){
  const s=S.src;
  if(s.kind!=='video'){for(let j=0;j<list.length;j++){if(stop&&stop())return;await cb(s.frames[list[j].k].im,j);if(j%8===7)await tick();}return;}
  const prov=async(ts,f)=>{
    let j0=0,n2=0;
    if(s.mp4){try{const[c,x]=s.mp4.rot?mk(s.w,s.h):[];
        await decodeMp4(s.mp4,ts,(fr,j)=>{if(c){x.save();x.translate(s.w/2,s.h/2);x.rotate(s.mp4.rot*Math.PI/180);const q=s.mp4.rot%180,w=q?s.h:s.w,h=q?s.w:s.h;x.drawImage(fr,-w/2,-h/2,w,h);x.restore();return f(c,j);}return f(fr,j);},stop);return;
      }catch(e){if(e.fatal)throw e;console.warn('WebCodecs bırakıldı:',e);s.mp4=null;j0=e.at||0;}}
    if(s.ff&&!s.ff2){const d=new FFDecoder(s.file);await d.open();if(S.src!==s){d.close();return;}s.ff2=new FFPool(s.file,d);}
    if(s.ff2){const up=upright(s);try{await s.ff2.each(ts.slice(j0),async(im,j)=>{await f(im.buf?im:up(im),j+j0);n2=j+1;},stop,opt);return;}
      catch(e){if(e.fatal||s.ff||S.src!==s)throw e;console.warn('ff bırakıldı:',e);s.ff2.close();s.ff2=null;j0+=n2;}}
    await grabByVideo(vid2,ts.slice(j0),s.fps,(v,j)=>f(v,j+j0),stop);
  };
  let mono=true;for(let i=1;i<list.length;i++)if(list[i].t<list[i-1].t){mono=false;break;}
  const guard=f=>async(...a)=>{try{await f(...a);}catch(e){if(typeof e==='object')e.fatal=true;throw e;}};cb=guard(cb);
  if(mono)return prov(list.map(e=>e.t),cb);
  const M=Math.max(8,Math.floor(5e8/(s.w*s.h*4)));
  for(let p=0;p<list.length;p+=M){if(stop&&stop())return;
    if(opt)opt={mode:opt.mode};const win=list.slice(p,p+M),ts=[...new Set(win.map(e=>e.t))].sort((a,b)=>a-b),bm=new Map();
    try{await prov(ts,async(im,j)=>{const[c,x]=mk(s.w,s.h);x.drawImage(im,0,0,s.w,s.h);bm.set(ts[j],c);});
      for(let i=0;i<win.length;i++){if(stop&&stop())return;const b=bm.get(win[i].t);if(b)await cb(b,p+i);}
    }finally{bm.forEach(b=>{b.width=b.height=0;});}}
}

/* ===== Kaynak yükleme ===== */
function setSource(src,init){
  stopPlay();cancelExport();if(S.src){if(S.src.url)URL.revokeObjectURL(S.src.url);if(S.src.ff)S.src.ff.close();if(S.src.ff2)S.src.ff2.close();}fcClear();curIm=null;
  S.src=src;S.doc=Object.assign(newDoc(),init);S.seq=buildSeq();curIm=null;S.hist=[];S.redo=[];S.sel=null;S.fsel.clear();S.pos=0;openStore(src);setOut(null);$('resD').hidden=true;S.base=JSON.stringify(S.doc);
  document.body.classList.add('has');$('empty').hidden=true;$('stage').hidden=false;for(const e of document.querySelectorAll('[data-need]'))e.classList.remove('off');
  $('fname').textContent=src.name;S.seq=buildSeq();setTool('src');onDoc();strip();
}
function once(el,a){return new Promise((r,j)=>{const ok=()=>{c();r();},no=()=>{c();j(new Error('Video tarayıcıda açılamadı.'));},c=()=>{el.removeEventListener(a,ok);el.removeEventListener('error',no);};el.addEventListener(a,ok);el.addEventListener('error',no);});}
const snap=f=>{for(const x of[23.976,24,25,29.97,30,48,50,59.94,60,120])if(Math.abs(f-x)/x<.0009)return x;return+f.toFixed(3);};
function detectFps(v){return new Promise(res=>{if(!v.requestVideoFrameCallback)return res(null);const t=[];let done=false;
  const fin=()=>{if(done)return;done=true;clearTimeout(to);v.pause();const d=[];for(let i=1;i<t.length;i++)if(t[i]-t[i-1]>1e-4)d.push(t[i]-t[i-1]);d.sort((a,b)=>a-b);
    let r=null;if(d.length>2){const f=1/d[Math.floor(d.length/4)];r=[23.976,24,25,29.97,30,48,50,59.94,60,120].reduce((a,b)=>Math.abs(b-f)<Math.abs(a-f)?b:a);if(Math.abs(r-f)/f>.03)r=+f.toFixed(2);}res(r);};
  const cb=(n,m)=>{if(done)return;t.push(m.mediaTime);t.length>=24?fin():v.requestVideoFrameCallback(cb);};const to=setTimeout(fin,2500);v.addEventListener('ended',fin,{once:true});v.requestVideoFrameCallback(cb);v.play().catch(fin);});}
/* Tarayıcının kendi açamadığı uzantılar doğrudan gömülü çözücüye gider */
const FFX=/\.(avi|divx|wmv|asf|flv|f4v|mpg|mpeg|mpe|m1v|m2v|vob|dat|mod|tod|ts|mts|m2ts|m2t|dv|dif|mxf|cine|rm|rmvb|wtv|dvr-ms|nut|y4m|nsv|gxf|amv|ivf|h264|264|h265|265|hevc|avc|mjpg|mjpeg|xvid)$/i,VX=/\.(mp4|m4v|webm|mov|qt|mkv|ogv|ogm|ogg|3gp|3g2)$/i,IX=/\.(jpe?g|jfif|png|bmp|webp|avif|ico|svg|tiff?|psd|jp2|j2k|jpf|ppm|pgm|pnm|dpx|pcx|exr|apng|heic|heif)$/i;
const ffErr=(e,n)=>{const m=String(e&&e.message||e);if(m.startsWith('codec:'))return`"${n}" içindeki görüntü biçimi (${m.slice(6)}) desteklenmiyor.`;if(m.startsWith('görüntü yok'))return`"${n}" içinde görüntü yok.`;return`"${n}" açılamadı. Dosya bozuk ya da desteklenmeyen bir biçimde olabilir.`;};
async function loadFF(file){
  busy('Video açılıyor…');const d=new FFDecoder(file);
  try{
    const i=await d.open(),q=i.rot%180;if(!(i.dur>0))i.dur=1/(i.fps||25);
    let fps=i.fps>0&&i.fps<=1000?snap(i.fps):25;const src={kind:'video',file,name:file.name||'video',size:file.size,w:q?i.h:i.w,h:q?i.w:i.h,dur:i.dur,fps,rot:i.rot,ff:d,keys:i.keys};
    stopPlay();vid.removeAttribute('src');vid2.removeAttribute('src');vid.load();vid2.load();setSource(src,{b:i.dur,fps:Math.min(50,fps)});return true;
  }catch(e){d.close();console.warn('ff:',e);toast(ffErr(e,file.name),true);}finally{busy(null);}
}
async function loadVideo(file){
  if(FFX.test(file.name||''))return loadFF(file);
  busy('Video açılıyor…');let own=false;
  try{
    const url=URL.createObjectURL(file);stopPlay();const p=Promise.all([once(vid,'loadeddata'),once(vid2,'loadeddata')]);vid.src=url;vid2.src=url;await p;
    if(!isFinite(vid.duration)){const f=v=>new Promise(r=>{const t=setTimeout(r,3000);v.addEventListener('durationchange',function h(){if(isFinite(v.duration)){clearTimeout(t);v.removeEventListener('durationchange',h);r();}});v.currentTime=1e8;});await Promise.all([f(vid),f(vid2)]);await seekTo(vid,0);await seekTo(vid2,0);}
    if(!isFinite(vid.duration)||!vid.videoWidth)throw new Error('Videonun süresi veya boyutu okunamadı.');
    let mp4=null;try{mp4=await demuxMp4(file);}catch(e){console.warn(e);}
    /* MP4/MOV değilse kareler gömülü çözücüyle okunur: oynatarak yakalamaktan hızlı ve kesindir */
    let ff2=null;if(!mp4){ff2=new FFDecoder(file);try{const i=await ff2.open();if(i.w<1)throw 0;}catch(e){console.warn('ff:',e);ff2.close();ff2=null;}}
    const fi=ff2&&ff2.info,fps=mp4?snap(mp4.fps):fi&&fi.fps>0&&fi.fps<=240?snap(fi.fps):await detectFps(vid2);
    setSource({kind:'video',file,url,name:file.name||'ekran-kaydi.webm',size:file.size,w:vid.videoWidth,h:vid.videoHeight,dur:vid.duration,fps,mp4,ff2:ff2&&new FFPool(file,ff2),rot:fi?fi.rot:0,keys:mp4?mp4.keys.map(k=>mp4.samples[k].pts):fi?fi.keys:null,pts:mp4?mp4.samples.map(x=>x.pts).sort((a,b)=>a-b):null},{b:vid.duration,fps:Math.min(50,fps||15)});
  }catch(e){console.warn(e);own=true;}finally{busy(null);}
  if(own)return loadFF(file);
}
/* Hareketli WebP / PNG / AVIF. Hareketsizse false döner. */
async function loadAnim(file){
  if(!window.ImageDecoder)return false;const n=file.name.toLowerCase(),type=n.endsWith('.webp')?'image/webp':n.endsWith('.avif')?'image/avif':'image/png';let d=null;
  try{d=new ImageDecoder({data:await file.arrayBuffer(),type});await d.tracks.ready;await d.completed;const t=d.tracks.selectedTrack;if(!t||t.frameCount<2)return false;
    busy('Hareketli görsel okunuyor…');const frames=[];let w,h;for(let i=0;i<t.frameCount;i++){const{image:f}=await d.decode({frameIndex:i});w=f.displayWidth;h=f.displayHeight;frames.push({im:await createImageBitmap(f),d:Math.max(20,(f.duration||1e5)/1000)});f.close();}
    setSource({kind:'gif',name:file.name,size:file.size,w,h,frames,alpha:type!=='image/avif',fps:null},{b:frames.length});return true;
  }catch(e){console.warn(e);return false;}finally{if(d)try{d.close();}catch(e){}busy(null);}
}
/* Görseli tarayıcıyla, olmazsa <img> (SVG) ya da gömülü çözücüyle (TIFF, PSD…) açar */
async function anyImage(f){
  try{return await createImageBitmap(f);}catch(e){}
  if(/svg/.test(f.type)||/\.svg$/i.test(f.name)){const u=URL.createObjectURL(f);try{const i=new Image();i.src=u;await i.decode();const w=i.naturalWidth||800,h=i.naturalHeight||600,k=Math.max(1,800/Math.max(w,h)),[c,x]=mk(Math.round(w*k),Math.round(h*k));x.drawImage(i,0,0,c.width,c.height);return createImageBitmap(c);}finally{URL.revokeObjectURL(u);}}
  const d=new FFDecoder(f);try{await d.open(true);return await d.at(0);}finally{d.close();}
}
async function loadGif(file){
  busy('GIF okunuyor…');await tick();
  try{const u=new Uint8Array(await file.arrayBuffer()),W=u[6]|u[7]<<8,H=u[8]|u[9]<<8,fr=Core.parseGIF(u),frames=[];let alpha=false;
    for(let i=0;i<fr.length;i++){const f=fr[i];if(!alpha){const d=f.img.data;for(let p=3;p<d.length;p+=4)if(d[p]<128){alpha=true;break;}}frames.push({im:await createImageBitmap(f.img),d:f.d});fr[i]=null;}
    setSource({kind:'gif',name:file.name,size:file.size,w:W,h:H,frames,alpha,fps:null},{b:frames.length});
  }catch(e){toast(e.message||String(e),true);}finally{busy(null);}
}
async function loadImages(files){
  files=[...files].sort((a,b)=>a.name.localeCompare(b.name,'tr',{numeric:true}));busy('Görseller açılıyor…');
  try{const ims=[];for(const f of files)try{ims.push({im:await anyImage(f),name:f.name});}catch(e){toast(/\.hei[cf]$/i.test(f.name)?'HEIC fotoğraflar desteklenmiyor. JPG olarak kaydedip deneyin.':`"${f.name}" açılamadı.`,true);}
    if(!ims.length)return;const w=ims[0].im.width,h=ims[0].im.height;
    const s={kind:'images',name:ims.length+' görsel',size:files.reduce((a,f)=>a+f.size,0),w,h,raw:ims,fit:'contain',bg:'#ffffff',frames:[],alpha:false,fps:null};fitImages(s);setSource(s,{b:ims.length,delay:500});
  }finally{busy(null);}
}
function fitImages(s){s.frames=s.raw.map(({im})=>{const[c,x]=mk(s.w,s.h);x.imageSmoothingQuality='high';x.fillStyle=s.bg;x.fillRect(0,0,s.w,s.h);
  if(s.fit==='stretch')x.drawImage(im,0,0,s.w,s.h);else{const k=(s.fit==='contain'?Math.min:Math.max)(s.w/im.width,s.h/im.height);x.drawImage(im,(s.w-im.width*k)/2,(s.h-im.height*k)/2,im.width*k,im.height*k);}return{im:c,d:500};});}
function openFiles(fs){fs=[...fs];if(!fs.length)return;const f=fs[0],n=f.name.toLowerCase();
  if(f.type==='image/gif'||n.endsWith('.gif'))return loadGif(f);
  const im=fs.filter(f=>IX.test(f.name)||f.type.startsWith('image/'));
  if(im.length&&!FFX.test(n)&&!VX.test(n)){if(im.length===1&&/\.(webp|a?png|avif)$/.test(n))return loadAnim(im[0]).then(r=>r||loadImages(im));return loadImages(im);}
  if(f.type.startsWith('audio/'))return toast('Bu bir ses dosyası. Video veya görsel seçin.',true);
  return f.type.startsWith('video/')||VX.test(n)?loadVideo(f):loadFF(f);}
let rec=null;
async function screenRec(){
  if(rec){rec.stop();return;}
  try{const st=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:30},audio:false}),ch=[];rec=new MediaRecorder(st,{videoBitsPerSecond:8e6});
    rec.ondataavailable=e=>e.data.size&&ch.push(e.data);
    rec.onstop=()=>{st.getTracks().forEach(t=>t.stop());rec=null;$('recStop').hidden=true;loadVideo(new File(ch,'ekran-kaydi.webm',{type:'video/webm'}));};
    st.getVideoTracks()[0].onended=()=>rec&&rec.stop();rec.start(500);$('recStop').hidden=false;
  }catch(e){rec=null;if(e.name!=='NotAllowedError')toast('Ekran kaydı başlatılamadı: '+e.message,true);}
}

/* ===== Belge değişimi, geri al ===== */
function commit(){if(!S.doc)return;const j=JSON.stringify(S.doc);if(j===S.base)return;S.hist.push(S.base);if(S.hist.length>200)S.hist.shift();S.base=j;S.redo=[];hist();}
function hist(){$('undo').disabled=!S.hist.length;$('redo').disabled=!S.redo.length;}
function travel(from,to){if(!from.length)return;to.push(S.base);S.base=from.pop();S.doc=JSON.parse(S.base);if(!S.doc.layers.some(l=>l.id===S.sel))S.sel=null;S.fsel.clear();onDoc(true);}
function onDoc(rebuild=true){
  if(!S.src)return;
  S.seq=buildSeq();S.pos=clamp(S.pos,0,S.seq.length-1);
  if(S.view==='out')setView('edit');
  if(S.playing&&rebuild)restartPlay();else if(!S.playing)show();
  sync();trimUI();hist();if(S.tool==='frames')frameGrid();if(S.tool==='layer')layerList();queueEst();
}
const get=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o),put=(o,p,v)=>{const k=p.split('.'),l=k.pop();get(o,k.join('.')||'')[l]=v;};
const objOf=e=>e.dataset.b?[S.doc,e.dataset.b]:e.dataset.x?[X,e.dataset.x]:[selLayer(),e.dataset.l];
get.root=1;
function readEl(e){if(e.type==='checkbox')return e.checked;if(e.dataset.num!=null||e.type==='number'||e.type==='range'){const v=parseFloat(e.value);if(isNaN(v))return e.dataset.nul!=null?null:undefined;return clamp(v,e.min===''?-1e9:+e.min,e.max===''?1e9:+e.max);}return e.value;}
function setP(o,p,v){const k=p.split('.');let x=o;while(k.length>1)x=x[k.shift()];x[k[0]]=v;}
function sync(){
  const g=S.src&&geom(S.doc);
  for(const e of document.querySelectorAll('[data-b],[data-x],[data-l]')){const[o,p]=objOf(e);if(!o||p==='a'||p==='b')continue;let v=get(o,p);if(v===undefined)continue;
    if(e.classList.contains('seg')){for(const b of e.children){b.classList.toggle('on',String(b.dataset.v)===String(v));b.setAttribute('aria-pressed',String(b.dataset.v)===String(v));}continue;}
    if(e===document.activeElement&&e.type!=='range'&&e.type!=='checkbox')continue;
    if(e.type==='checkbox')e.checked=!!v;else e.value=v==null?'':typeof v==='number'?+v.toFixed(3):v;}
  if(g){if(document.activeElement!==$('oW'))$('oW').value=g.w;if(document.activeElement!==$('oH'))$('oH').value=g.h;
    qSync();$('meta').textContent=`${g.W}×${g.H} · ${S.seq.length} kare · ${fmtT(total(S.seq))}`;}
  for(const e of document.querySelectorAll('[data-fmt]'))e.hidden=!e.dataset.fmt.split(' ').includes(X.fmt);
  const v=S.src&&isVid();for(const e of document.querySelectorAll('[data-kind]'))e.hidden=!S.src||(e.dataset.kind==='video')!==v&&e.dataset.kind!==S.src.kind;
}
document.addEventListener('input',e=>{const t=e.target;if(!t.dataset||!(t.dataset.b||t.dataset.x||t.dataset.l))return;const[o,p]=objOf(t),v=readEl(t);if(!o||v===undefined)return;
  if(t.dataset.b&&/^(a|b)$/.test(p)){return;}
  setP(o,p,v);if(t.dataset.x)onX();else{if(p==='pad.ratio')0;onDoc();}
  if(t.type==='range')for(const n of document.querySelectorAll('[data-b],[data-x],[data-l]'))if(n!==t&&n.dataset.b===t.dataset.b&&n.dataset.x===t.dataset.x&&n.dataset.l===t.dataset.l)n.value=v;});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&(t.dataset.b||t.dataset.l)){
  if(/^(a|b)$/.test(t.dataset.b||'')){const v=readEl(t);if(v!=null)setTrim(t.dataset.b,isVid()?v:t.dataset.b==='a'?Math.round(v)-1:Math.round(v));}commit();sync();if(S.src)trimUI();}else if(t.dataset&&t.dataset.x)sync();});
document.addEventListener('click',e=>{const b=e.target.closest('.seg[data-b] button,.seg[data-x] button,.seg[data-l] button');if(!b)return;const s=b.parentNode,[o,p]=objOf(s);if(!o)return;let v=b.dataset.v;if(s.dataset.num!=null)v=+v;setP(o,p,v);if(s.dataset.x)onX();else{onDoc();commit();}});
function onX(){store.set('cikti',X);sync();queueEst();$('expL').textContent={gif:'GIF oluştur',webp:'WebP oluştur',mp4:'MP4 oluştur',avi:'AVI oluştur',png:X.dest==='dir'?'Kareleri klasöre kaydet':'ZIP oluştur'}[X.fmt];$('jq').hidden=X.imgf!=='jpg';if(S.src)fselUI();}

/* ===== Önizleme ===== */
const cv=$('cv'),cx=cv.getContext('2d');let curIm=null,showing=false,want=false;
function cropMode(){return S.tool==='crop'&&S.view==='edit';}
function pvGeom(){ /* önizleme ölçeği: sahneye sığan çözünürlük */
  const v=$('view').getBoundingClientRect(),d=S.doc;let W,H;
  if(cropMode()){const g=geom(d);W=g.OW;H=g.OH;}else{const g=geom(d);W=g.W;H=g.H;}
  const f=Math.min((v.width-28)/W,(v.height-8)/H,1.0*Math.max(1,320/Math.max(W,H))),dpr=Math.min(2,devicePixelRatio||1);
  return{W,H,cssW:Math.max(20,W*f),cssH:Math.max(20,H*f),k:Math.min(1,f*dpr)};
}
function paint(im){
  if(!S.src||!im)return;curIm=im;const p=pvGeom(),d=S.doc,st=$('stage');st.style.width=p.cssW+'px';st.style.height=p.cssH+'px';
  if(cropMode()){const w=Math.round(p.W*p.k),h=Math.round(p.H*p.k);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,w,h);cx.save();cx.filter=fxStr(d.fx,w);cx.scale(w/p.W,h/p.H);orient(cx,d);cx.drawImage(im,0,0,S.src.w,S.src.h);cx.restore();}
  else{const g=geom(d,p.k);if(cv.width!==g.W||cv.height!==g.H){cv.width=g.W;cv.height=g.H;}render(cx,im,d,g,info(S.seq,S.pos));}
  overlay();playhead();
}
let lastPos=0;
async function show(){ /* duraklatılmışken geçerli kareyi göster (istekler birleştirilir) */
  if(!S.src)return;if(showing){want=true;if(S.src.ff)S.src.ff.cancel();return;}showing=true;
  try{do{want=false;const e=S.seq[S.pos],s=S.src;
    if(s.ff){try{await showFF(s,e);}catch(x){if(x.message!=='iptal'&&x.message!=='kapatıldı')throw x;}}
    else if(isVid()){await seekTo(vid,Math.min(e.t+.002,S.src.dur-.001));if(!S.playing)paint(vid);}else paint(S.src.frames[e.k].im);}while(want&&S.src);
  }catch(e){toast('Kare okunamadı: '+e.message,true);}finally{showing=false;}
}
let ffLast=0;
async function showFF(s,e){
  const t=Math.min(e.t,s.dur),m=pvMode(),put=im=>{if(!S.playing&&S.src===s)paint(im);},hit=FC.has(fcKey(t,m)),f=1/(s.fps||25),back=lastPos-S.pos;lastPos=S.pos;
  if(!hit){
    const k=keyT(s,t),from=ffLast<=t+f/2?Math.max(k,ffLast):k;
    /* Uzaksa önce en yakın anahtar kare gösterilir, tam kare arkasından gelir */
    if(t-from>12*f&&!(back>0&&back<=10)){const im=await ffFrame(s,k,m,'key');ffLast=k;const old=curIm;put(im);if(want){return;}if(old&&old!==im&&old.width&&![...FC.values()].includes(old)&&old.close)old.close();}
    /* Geri adımlarken önceki kareler de tek geçişte alınır */
    if(back>0&&back<=10&&s.keys&&s.keys.length&&t-k>2*f){const a=[];for(let i=Math.max(0,S.pos-24);i<S.pos;i++){const q=S.seq[i];if(q.t>=k-f&&q.t<t)a.push(ffFrame(s,q.t,m));}a.forEach(p=>p.catch(()=>{}));}
  }
  const im=await ffFrame(s,t,m);ffLast=t;put(im);
}
function playhead(){const s=S.src,e=S.seq[S.pos];if(!e)return;const f=isVid()?e.t/s.dur:(e.k+.5)/s.frames.length;$('ph').style.left=clamp(f*100,0,100)+'%';
  $('tNow').innerHTML=`<b>${fmtT(e.at)}</b> / ${fmtT(total(S.seq))}`;$('tFr').textContent=`Kare ${S.pos+1} / ${S.seq.length}`;
  if(S.tool==='frames'){const g=$('fr');if(g){const o=g.querySelector('.cur'),n=g.children[S.pos];if(o!==n){o&&o.classList.remove('cur');if(n&&S.doc.mode==='normal')n.classList.add('cur');}}}}
let raf=0,ptm=0,ptok=0;
const linear=()=>isVid()&&!S.doc.edits&&S.doc.mode==='normal'&&S.doc.speed>=.0625&&S.doc.speed<=16;
async function startPlay(){
  if(!S.src||S.seq.length<2)return;S.playing=true;$('play').innerHTML=ic('pause');$('play').title='Duraklat (Boşluk)';const tok=++ptok;
  if(linear()&&S.src.ff){
    /* Saat esaslı oynatma: çözücü yetişemezse yavaşlamak yerine kare atlanır */
    const s=S.src,m=pvMode(),Q=new Map(),ask=i=>{if(!Q.has(i)){const p=ffFrame(s,S.seq[i].t,m);p.catch(()=>{});Q.set(i,p);}return Q.get(i);};s.ff.cancel();
    if(S.pos>=S.seq.length-1)S.pos=0;let due=0,step=1,ok=0;
    const f=async()=>{if(tok!==ptok)return;const p=S.pos,N=S.seq.length;for(let k=0;k<6;k++)if(p+k*step<N)ask(p+k*step);let im;try{im=await ask(p);}catch(e){if(tok===ptok){stopPlay();show();}return;}
      Q.delete(p);if(tok!==ptok)return;ffLast=S.seq[p].t;lastPos=p;paint(im);const n=performance.now(),d=S.seq[p].d;if(!due||n-due>700)due=n;const late=n-due;
      if(late>d*1.5&&step<8){step++;ok=0;}else if(late<d*.3&&step>1&&++ok>45){step--;ok=0;}
      due+=d*step;ptm=setTimeout(()=>{if(tok!==ptok)return;if(p+step>=S.seq.length){S.pos=0;due=0;Q.clear();}else S.pos=p+step;f();},Math.max(0,due-n));};f();
  }else if(linear()){
    if(S.pos>=S.seq.length-1)S.pos=0;await seekTo(vid,S.seq[S.pos].t+.002);if(tok!==ptok)return;vid.playbackRate=S.doc.speed;vid.play().catch(()=>{});let last=-1;
    const f=()=>{if(tok!==ptok)return;const d=S.doc,t=vid.currentTime;if((t>=d.b-.005||vid.ended)&&!vid.seeking){vid.currentTime=d.a+.002;vid.play().catch(()=>{});}
      else if(!vid.seeking){const p=clamp(Math.floor((t-d.a)/d.speed*clamp(d.fps,.1,50)+.01),0,S.seq.length-1);if(p!==last){last=p;S.pos=p;paint(vid);}}raf=requestAnimationFrame(f);};f();
  }else{
    const v=isVid();if(v&&(!await needFrames(true)||tok!==ptok)){if(tok===ptok)stopPlay();return;}
    let due=performance.now();const get=p=>v?ST.image(srcIdx(S.seq[p].t)):Promise.resolve(S.src.frames[S.seq[p].k].im);
    const f=async()=>{if(tok!==ptok)return;const N=S.seq.length,p=S.pos;if(v)for(let k=1;k<5;k++)get((p+k)%N).catch(()=>{});let im;try{im=await get(p);}catch(e){if(tok===ptok){stopPlay();show();}return;}if(tok!==ptok)return;
      paint(im);due+=S.seq[p].d;const n=performance.now();if(n-due>300)due=n;ptm=setTimeout(()=>{if(tok!==ptok)return;S.pos=(p+1)%S.seq.length;f();},Math.max(0,due-n));};f();
  }
}
function stopPlay(){if(!S.playing&&vid.paused)return;S.playing=false;ptok++;cancelAnimationFrame(raf);clearTimeout(ptm);vid.pause();$('play').innerHTML=ic('play');$('play').title='Oynat (Boşluk)';if(S.src&&S.src.ff)S.src.ff.cancel();}
function restartPlay(){clearTimeout(restartPlay.t);ptok++;vid.pause();clearTimeout(ptm);restartPlay.t=setTimeout(()=>S.playing&&startPlay(),160);if(curIm&&!isVid())paint(S.src.frames[S.seq[S.pos].k].im);else if(curIm===vid||curIm&&S.src.ff)paint(curIm);}
function togglePlay(){if(S.view==='out')setView('edit');S.playing?(stopPlay(),show()):startPlay();}
function go(p){if(!S.src)return;stopPlay();if(S.view==='out')setView('edit');S.pos=clamp(p,0,S.seq.length-1);show();}

/* ===== Kare deposu =====
   Kareler videodaki gerçek kare numarasıyla saklanır. Aralık, hız veya kare hızı değişince yalnız eksik olanlar çıkarılır;
   son 3 dosyanın deposu oturum boyunca durur. */
const STORES=new Map();let ST=null,pxJob=null;
function openStore(src){
  if(pxJob){pxJob.stop=true;pxJob=null;busy(null);}if(ST)ST.shrink();S.fxStop=false;if(src.kind!=='video'){ST=null;return;}
  const id=[src.name,src.size,src.file&&src.file.lastModified,src.w].join('|');let t=STORES.get(id);STORES.delete(id);t=t||new FrameStore(src);STORES.set(id,t);while(STORES.size>3)STORES.delete(STORES.keys().next().value);ST=t;
}
class FrameStore{
  constructor(s){const n=s.dur*(s.fps||25),L=n<=1500?1600:n<=4000?1120:640,f=Math.min(1,L/Math.max(s.w,s.h));this.w=Math.max(8,Math.round(s.w*f));this.h=Math.max(8,Math.round(s.h*f));this.m=new Map();this.bm=new Map();}
  has(i){return this.m.has(i);}
  shrink(){for(const p of this.bm.values())p.then(b=>b!==curIm&&b.close(),()=>{});this.bm.clear();}
  /* Tam boy önizleme karesi; son kullanılanlar açık tutulur */
  image(i){let p=this.bm.get(i);if(p){this.bm.delete(i);this.bm.set(i,p);return p;}const b=this.m.get(i);if(!b)return Promise.reject(new Error('kare yok'));
    p=createImageBitmap(b);p.catch(()=>{});this.bm.set(i,p);const max=Math.max(12,Math.min(80,Math.floor(3e8/(this.w*this.h*4))));if(this.bm.size>max){const[k,q]=this.bm.entries().next().value;this.bm.delete(k);q.then(x=>x!==curIm&&x.close(),()=>{});}return p;}
}
/* Zamanı kaynaktaki kare numarasına çevirir */
function srcIdx(t){const s=S.src,P=s.pts;if(!P)return Math.floor((t+.0015)*(s.fps||25));let a=0,b=P.length-1;while(a<b){const m=(a+b+1)>>1;P[m]<=t+.0015?a=m:b=m-1;}return a;}
function missing(){const u=new Map();for(const e of baseSeq(S.doc)){const i=srcIdx(e.t);if(!ST.has(i)&&!u.has(i))u.set(i,e.t);}return u;}
/* Eksik kareleri çıkarır. force: kullanıcı iptal ettiyse yeniden başlat. Tamamlandıysa true döner. */
async function needFrames(force){
  if(!ST)return true;if(force)S.fxStop=false;const src=S.src,st=ST,u=missing();
  if(pxJob){if([...u.keys()].every(i=>pxJob.want.has(i))&&pxJob.want.size-pxJob.done<=u.size+8)return pxJob.p;pxJob.stop=true;await pxJob.p;if(S.src!==src)return false;return needFrames(force);}
  if(!u.size)return true;if(S.fxStop)return false;
  const L=[...u].map(([i,t])=>({i,t,k:i})).sort((a,b)=>a.t-b.t),n=L.length,job=pxJob={stop:false,want:new Set(u.keys()),done:0},live=new Set();
  const dead=()=>job.stop||S.src!==src,cancel=()=>{job.stop=true;S.fxStop=true;};
  job.p=(async()=>{await tick();
    try{await iterate(L,async(im,j)=>{const[c,x]=mk(st.w,st.h);x.imageSmoothingQuality='high';x.drawImage(im,0,0,st.w,st.h);
        const p=toBlob(c,'image/jpeg',.9).then(b=>{st.m.set(L[j].i,b);job.done++;}).finally(()=>live.delete(p));p.catch(()=>{});live.add(p);while(live.size>=6)await Promise.race(live);
        if(j%4===0&&!dead()){busy(`Kareler çıkarılıyor ${j+1} / ${n}`,(j+1)/n,cancel);if(j%16===0)gridPaint();}},dead,{mode:st.w<=src.w/2?2:0});}
    catch(e){if(!dead()){S.fxStop=true;toast('Kareler çıkarılamadı: '+e.message,true);}}
    await Promise.allSettled([...live]);if(pxJob===job){pxJob=null;busy(null);}if(S.src===src){gridPaint();fxBar();}return !dead()&&!S.fxStop;})();
  fxBar();return job.p;
}

/* ===== Zaman çizelgesi ===== */
async function strip(){
  const c=$('sc'),r=$('strip').getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),s=S.src;if(!s)return;c.width=r.width*dpr;c.height=r.height*dpr;const x=c.getContext('2d'),tw=Math.max(24*dpr,c.height*s.w/s.h),n=Math.max(1,Math.min(24,Math.ceil(c.width/tw))),W=c.width/n;
  const list=Array.from({length:n},(_,i)=>isVid()?{t:s.dur*(i+.5)/n*.999}:{k:Math.min(s.frames.length-1,Math.floor((i+.5)/n*s.frames.length))});
  const my=strip.t={},dead=()=>strip.t!==my||S.src!==s,put=(im,j)=>{const k=Math.max(W/s.w,c.height/s.h),w=s.w*k,h=s.h*k;x.save();x.beginPath();x.rect(j*W,0,W,c.height);x.clip();x.drawImage(im,j*W+(W-w)/2,(c.height-h)/2,w,h);x.restore();};
  try{
    const putT=(im,j)=>{put(im,j);if(isVid())addTh(s,list[j].t,im);};if(!s.ff&&!s.ff2)return await iterate(list,putT,dead);
    /* Önce anahtar kareler (anında), sonra gerekiyorsa boşta tam kareler */
    const up=upright(s),K=list.map(e=>keyT(s,e.t));let im=null,last=null;for(let j=0;j<n;j++){if(dead())break;if(K[j]!==last){if(im)im.close();im=s.ff2?await s.ff2.key(K[j],2):await s.ff.key(K[j],2);last=K[j];}const q=up(im);put(q,j);addTh(s,K[j],q);}if(im)im.close();
    const f=s.fps||25;if(dead()||list.every((e,j)=>e.t-K[j]<3/f)||s.dur*f>3000)return;
    strip.busy=true;const quiet=()=>dead()||!!S.exp||S.playing||!!pxJob;await new Promise(r=>setTimeout(r,1500));while(!dead()&&(S.exp||S.playing||pxJob||estRun||S.est==null))await new Promise(r=>setTimeout(r,400));if(!dead())await iterate(list,putT,quiet);
  }catch(e){if(!dead())console.warn(e);}finally{if(!dead())strip.busy=false;}
}
const span=()=>isVid()?S.src.dur:S.src.frames.length;
function trimUI(){const d=S.doc,n=span(),a=d.a/n*100,b=d.b/n*100;$('tA').style.left=a+'%';$('tB').style.left=b+'%';$('d1').style.cssText=`left:0;width:${a}%`;$('d2').style.cssText=`left:${b}%;right:0`;$('trr').style.cssText=`left:${a}%;width:${b-a}%`;
  $('tl0').textContent=isVid()?'0:00,00':'Kare 1';$('tl1').textContent=isVid()?fmtT(n):'Kare '+n;$('tlm').textContent=isVid()?`Seçili ${fmtT(d.a)} – ${fmtT(d.b)}`:`Seçili ${d.a+1} – ${d.b}`;
  const A=document.querySelectorAll('[data-b=a]'),B=document.querySelectorAll('[data-b=b]');A.forEach(e=>{if(e!==document.activeElement)e.value=isVid()?+d.a.toFixed(3):d.a+1;});B.forEach(e=>{if(e!==document.activeElement)e.value=isVid()?+d.b.toFixed(3):d.b;});}
function setTrim(w,v){const d=S.doc,m=isVid()?Math.min(.05,span()):1;if(!isVid())v=Math.round(v);if(w==='a')d.a=clamp(v,0,d.b-m);else d.b=clamp(v,d.a+m,span());onDoc();}
function nearPos(v){let b=0,bd=1e9;S.seq.forEach((e,i)=>{const x=Math.abs((isVid()?e.t:e.k)-v);if(x<bd){bd=x;b=i;}});return b;}
$('strip').addEventListener('pointerdown',e=>{if(!S.src)return;e.preventDefault();const r=$('strip').getBoundingClientRect(),h=e.target.closest('.th'),val=ev=>clamp((ev.clientX-r.left)/r.width,0,1)*span();
  stopPlay();if(S.view==='out')setView('edit');const mv=ev=>{const v=val(ev);if(h){setTrim(h.id==='tA'?'a':'b',v);S.pos=S.doc.mode==='normal'?(h.id==='tA'?0:S.seq.length-1):0;show();}else{S.pos=nearPos(isVid()?v:Math.floor(v));show();}};mv(e);drag(mv,()=>{if(h)commit();});});
function drag(mv,end){const u=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',u);removeEventListener('pointercancel',u);end&&end();};addEventListener('pointermove',mv);addEventListener('pointerup',u);addEventListener('pointercancel',u);}

/* ===== Sahne üstü kutular ===== */
const selLayer=()=>S.doc&&S.doc.layers.find(l=>l.id===S.sel);
const HD={nw:[0,0],n:[.5,0],ne:[1,0],e:[1,.5],se:[1,1],s:[.5,1],sw:[0,1],w:[0,.5]},CUR={nw:'nwse',se:'nwse',ne:'nesw',sw:'nesw',n:'ns',s:'ns',e:'ew',w:'ew'};
function lbox(l){if(l.type==='time'){const g=geom(S.doc),t=timeInfo(mbx,l,g.W,g.H,info(S.seq,S.pos)),w=t.w/g.W;return{x:wide(l)?0:l.x-w/2,y:l.y-t.h/g.H/2,w,h:t.h/g.H};}if(l.type==='text'){const g=geom(S.doc),t=textInfo(mbx,l,g.H,info(S.seq,S.pos));return{x:l.x-t.w/g.W/2,y:l.y-t.h/g.H/2,w:t.w/g.W,h:t.h/g.H};}if(l.type==='arrow')return{x:Math.min(l.x1,l.x2),y:Math.min(l.y1,l.y2),w:Math.abs(l.x1-l.x2),h:Math.abs(l.y1-l.y2)};return{x:l.x-l.w/2,y:l.y-l.h/2,w:l.w,h:l.h};}
const mbx=mk(4,4)[1];
function overlay(){
  const o=$('ovl');let h='';const P=v=>(v*100).toFixed(3)+'%',hd=(a)=>a.map(k=>`<i class="hd" data-h="${k}" style="left:${HD[k][0]*100}%;top:${HD[k][1]*100}%;cursor:${CUR[k]}-resize"></i>`).join('');
  if(!S.playing||cropMode()){
    if(cropMode()){const c=S.doc.crop||{x:0,y:0,w:1,h:1};h=`<i class="shade" style="left:0;top:0;right:0;height:${P(c.y)}"></i><i class="shade" style="left:0;top:${P(c.y+c.h)};right:0;bottom:0"></i><i class="shade" style="left:0;top:${P(c.y)};width:${P(c.x)};height:${P(c.h)}"></i><i class="shade" style="left:${P(c.x+c.w)};top:${P(c.y)};right:0;height:${P(c.h)}"></i><div class="ov crop" style="left:${P(c.x)};top:${P(c.y)};width:${P(c.w)};height:${P(c.h)}">${hd(Object.keys(HD))}</div>`;}
    else{const l=S.tool==='layer'&&selLayer();if(l&&!l.hide){const b=lbox(l);
      if(l.type==='arrow')h=`<i class="hd" data-h="p1" style="left:${P(l.x1)};top:${P(l.y1)};cursor:move"></i><i class="hd" data-h="p2" style="left:${P(l.x2)};top:${P(l.y2)};cursor:move"></i>`;
      else h=`<div class="ov" style="left:${P(b.x)};top:${P(b.y)};width:${P(b.w)};height:${P(b.h)}">${hd(isT(l)||l.type==='image'?['nw','ne','se','sw']:Object.keys(HD))}</div>`;}}
  }
  if(o._h!==h){o._h=h;o.innerHTML=h;}
}
function resizeBox(b,k,dx,dy,R){ /* R: normalleştirilmiş w/h oranı ya da 0 */
  let x0=b.x,y0=b.y,x1=b.x+b.w,y1=b.y+b.h;if(k.includes('w'))x0=clamp(x0+dx,0,x1-.02);if(k.includes('e'))x1=clamp(x1+dx,x0+.02,1);if(k.includes('n'))y0=clamp(y0+dy,0,y1-.02);if(k.includes('s'))y1=clamp(y1+dy,y0+.02,1);
  if(R){let w=x1-x0,h=y1-y0;if(k==='n'||k==='s')w=h*R;else h=w/R;const mw=k.includes('w')?x1:1-x0,mh=k.includes('n')?y1:1-y0,f=Math.min(1,mw/w,mh/h);w*=f;h*=f;if(k.includes('w'))x0=x1-w;else x1=x0+w;if(k.includes('n'))y0=y1-h;else y1=y0+h;}
  return{x:x0,y:y0,w:x1-x0,h:y1-y0};
}
$('stage').addEventListener('pointerdown',e=>{
  if(!S.src||S.view!=='edit')return;const r=$('stage').getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height,h=e.target.dataset&&e.target.dataset.h,D=ev=>[(ev.clientX-e.clientX)/r.width,(ev.clientY-e.clientY)/r.height],d=S.doc;
  if(cropMode()){e.preventDefault();const g=geom(d),R=d.ratio?ratioOf(d.ratio)*g.OH/g.OW:0,c=d.crop||{x:0,y:0,w:1,h:1},o={...c},ins=e.target.closest('.ov');
    if(!h&&(!ins||(c.w>.995&&c.h>.995))){const s={x:clamp(px,0,.98),y:clamp(py,0,.98)};drag(ev=>{const[dx,dy]=D(ev);if(Math.abs(dx)+Math.abs(dy)<.01)return;const k=(dy<0?'n':'s')+(dx<0?'w':'e');d.crop=resizeBox({x:s.x,y:s.y,w:0,h:0},k,dx,dy,R);cropLive();},()=>{onDoc();commit();});return;}
    drag(ev=>{const[dx,dy]=D(ev);d.crop=h?resizeBox(o,h,dx,dy,R):{...o,x:clamp(o.x+dx,0,1-o.w),y:clamp(o.y+dy,0,1-o.h)};cropLive();},()=>{onDoc();commit();});return;}
  const hit=()=>{for(let i=d.layers.length-1;i>=0;i--){const l=d.layers[i],b=lbox(l),t=info(S.seq,S.pos).time,m=l.type==='arrow'?.02:.004;if(!l.hide&&t>=l.from-1e-6&&(l.to==null||t<=l.to+1e-6)&&px>=b.x-m&&px<=b.x+b.w+m&&py>=b.y-m&&py<=b.y+b.h+m)return l;}};
  let l=h?selLayer():(e.target.closest('.ov')?selLayer():hit());if(!l){if(S.sel){S.sel=null;if(S.tool==='layer')layerList();overlay();}return;}
  e.preventDefault();stopPlay();if(S.sel!==l.id||S.tool!=='layer'){S.sel=l.id;S.tool!=='layer'?setTool('layer'):layerList();overlay();}
  const o=JSON.parse(JSON.stringify(l)),b=lbox(l);
  drag(ev=>{let[dx,dy]=D(ev);
    if(l.type==='arrow'){if(h!=='p2'){l.x1=clamp(o.x1+dx,0,1);l.y1=clamp(o.y1+dy,0,1);}if(h!=='p1'){l.x2=clamp(o.x2+dx,0,1);l.y2=clamp(o.y2+dy,0,1);}}
    else if(!h){let x=clamp(o.x+dx,0,1),y=clamp(o.y+dy,0,1);if(Math.abs(x-.5)<.012)x=.5;if(Math.abs(y-.5)<.012)y=.5;l.x=x;l.y=y;}
    else if(isT(l)){const s=wide(l)?1+(h.includes('s')?dy:-dy)*2/b.h:1+(h.includes('e')?dx:-dx)*2/b.w;l.size=clamp(o.size*s,1.5,60);}
    else{const n=resizeBox(b,h,dx,dy,l.type==='image'?b.w/b.h:0);l.x=n.x+n.w/2;l.y=n.y+n.h/2;l.w=n.w;l.h=n.h;}
    show2();},()=>{onDoc();commit();});
});
const cropLive=()=>{overlay();sync();},show2=()=>{if(curIm)paint(curIm);sync();};

/* ===== Araç panelleri ===== */
const sl=(b,t,a,z,st=1,k='b')=>`<div class="f"><label for="${k+b}">${t}</label><input class="g" type="range" data-${k}="${b}" min="${a}" max="${z}" step="${st}" aria-label="${t}"><input class="s" id="${k+b}" type="number" data-${k}="${b}" min="${a}" max="${z}" step="${st}"></div>`;
const seg=(b,o,k='b',num)=>`<div class="seg g" data-${k}="${b}"${num?' data-num':''}>${o.map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('')}</div>`;
const col=(b,t,k='b')=>`<div class="f"><label for="${k+b}">${t}</label><input id="${k+b}" type="color" data-${k}="${b}"></div>`;
const sel=(b,t,o,k='b')=>`<div class="f"><label for="${k+b}">${t}</label><select class="g" id="${k+b}" data-${k}="${b}">${o.map(([v,x])=>`<option value="${v}">${x}</option>`).join('')}</select></div>`;
const RAT=['1:1','4:3','3:2','16:9','2:1','3:4','4:5','9:16'];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PN={
src(){const s=S.src,v=isVid();return`<h2 class="t">Kaynak</h2><div class="sec"><dl class="kv"><dt>Dosya</dt><dd title="${esc(s.name)}">${esc(s.name)}</dd><dt>Boyut</dt><dd>${fmtB(s.size)}</dd><dt>Çözünürlük</dt><dd>${s.w}×${s.h}</dd>${v?`<dt>Süre</dt><dd>${fmtT(s.dur)}</dd><dt>Kare hızı</dt><dd>${s.fps?String(s.fps).replace('.',',')+' fps':'okunamadı'}</dd><dt>Okuma</dt><dd>${s.ff?`${s.ff.info.codec} (gömülü çözücü)`:s.mp4?'Hızlı (WebCodecs)':s.ff2?`${s.ff2.info.codec} (gömülü çözücü)`:'Oynatarak'}</dd>`:`<dt>Kare</dt><dd>${s.frames.length}</dd>`}</dl></div>
<div class="sec"><h3>Aralık</h3><div class="f"><label for="ba">Başlangıç${v?' (sn)':''}</label><input class="g" id="ba" type="number" data-b="a" step="${v?.1:1}" min="${v?0:1}"><button class="b" data-act="in" title="Geçerli konumu başlangıç yap (I)">Şu an</button></div>
<div class="f"><label for="bb">Bitiş${v?' (sn)':''}</label><input class="g" id="bb" type="number" data-b="b" step="${v?.1:1}" min="${v?0:1}"><button class="b" data-act="out" title="Geçerli konumu bitiş yap (O)">Şu an</button></div><button class="b w" data-act="full">Tamamını seç</button></div>
${s.kind==='images'?`<div class="sec"><h3>Görseller</h3><div class="f"><span class="l">Yerleşim</span><select class="g" id="imFit"><option value="contain">Sığdır</option><option value="cover">Doldur</option><option value="stretch">Esnet</option></select></div><div class="f"><span class="l">Boşluk rengi</span><input type="color" id="imBg" value="${s.bg}"></div><p class="h">Sırayı ve tek tek kare sürelerini Kareler aracından değiştirebilirsiniz.</p></div>`:''}`;},
crop(){return`<h2 class="t">Kırp ve döndür</h2><div class="sec"><h3>En boy oranı</h3><div class="r3">${[['','Serbest'],...RAT.map(r=>[r,r])].map(([v,t])=>`<button class="b ${S.doc.ratio===v?'on':''}" data-act="ratio" data-v="${v}">${t}</button>`).join('')}</div><p class="h">Görüntü üzerindeki çerçeveyi veya tutamaçları sürükleyin.</p></div>
<div class="sec"><div class="r"><button class="b" data-act="bars">Siyah kenarları bul</button><button class="b" data-act="nocrop">Sıfırla</button></div></div>
<div class="sec"><h3>Yön</h3><div class="r2"><button class="b" data-act="ccw">${ic('ccw')}90° sola</button><button class="b" data-act="cw">${ic('cw')}90° sağa</button><button class="b" data-act="fh">${ic('fh')}Yatay çevir</button><button class="b" data-act="fv">${ic('fv')}Dikey çevir</button></div></div>`;},
time(){const v=isVid();return`<h2 class="t">Hız ve yön</h2><div class="sec">${sl('speed','Hız (×)',.1,8,.05)}<div class="r">${[.5,1,1.5,2,4].map(x=>`<button class="b" data-act="speed" data-v="${x}">${String(x).replace('.',',')}×</button>`).join('')}</div></div>
<div class="sec"><h3>Oynatma yönü</h3>${seg('mode',[['normal','İleri'],['reverse','Geri'],['boomerang','İleri-geri']])}</div>
${v?`<div class="sec"><p class="h" style="margin:0">Kare hızını Çıktı bölümünden ayarlayın. Hızlandırınca çıktı kare hızı aynı kalır.</p></div>`:`<div class="sec"><h3>Kare süresi</h3><div class="f"><label for="bdelay">Tümü (ms)</label><input class="g" id="bdelay" type="number" data-b="delay" data-nul min="20" max="60000" step="10" placeholder="özgün"></div>${sel('nth','Seyreltme',[[1,'Tüm kareler'],[2,'2 karede 1'],[3,'3 karede 1'],[4,'4 karede 1']]).replace('<select','<select data-num')}</div>`}`;},
frames(){return`<h2 class="t">Kareler</h2><div class="sec"><div id="fxr" hidden style="margin-bottom:10px"><p class="h" id="fxt" style="margin:0 0 6px"></p><button class="b w" data-act="fxgo">Çıkarmaya devam et</button></div><div class="fr" id="fr"></div><p class="h">Ctrl ile çoklu, Shift ile aralık seçin.</p></div><div class="sec" id="fsel"><h3 id="fsN">Seçilen kareler</h3><button class="b w" data-act="fsave">${ic('save')}Seçilenleri görsel olarak kaydet</button><button class="b w" data-act="fgif" style="margin-top:6px">${ic('film')}<span id="fsG">Seçilenlerden GIF oluştur</span></button><div class="f"><label for="fsMs">Kare süresi (ms)</label><input class="g" id="fsMs" type="number" min="20" max="60000" step="10" placeholder="özgün"></div><p class="h">Süre yalnız yeni GIF için geçerlidir. Zaman etiketleri karenin özgün anını gösterir.</p></div><div class="sec"><div class="r2"><button class="b" data-act="fall">Tümünü seç</button><button class="b" data-act="finv">Tersini seç</button><button class="b" data-act="fdel">Sil</button><button class="b" data-act="fdup">Çoğalt</button><button class="b" data-act="fl">Öne taşı</button><button class="b" data-act="fr">Arkaya taşı</button></div>
<div class="f"><label for="fms">Süre (ms)</label><input class="g" id="fms" type="number" min="20" max="60000" step="10" value="100"><button class="b" data-act="fms">Uygula</button></div><div class="r"><button class="b" data-act="fkeep">Yalnız seçilenleri tut</button><button class="b" data-act="freset">Sıfırla</button></div></div>`;},
color(){return`<h2 class="t">Renk ve efekt</h2><div class="sec"><div class="r3">${Object.keys(FX).map(k=>`<button class="b" data-act="fx" data-v="${k}">${k}</button>`).join('')}</div></div><div class="sec">${sl('fx.b','Parlaklık',0,200)}${sl('fx.c','Kontrast',0,200)}${sl('fx.s','Doygunluk',0,300)}${sl('fx.hue','Renk tonu',-180,180)}${sl('fx.g','Gri',0,100)}${sl('fx.se','Sepya',0,100)}${sl('fx.inv','Negatif',0,100)}${sl('fx.bl','Bulanıklık',0,30,.5)}</div>`;},
layer(){return`<h2 class="t">Katmanlar</h2><div class="sec"><div class="r2"><button class="b" data-act="add" data-v="text">${ic('text')}Metin</button><button class="b" data-act="add" data-v="time">${ic('speed')}Zaman</button><button class="b" data-act="add" data-v="image">${ic('image')}Resim</button><button class="b" data-act="add" data-v="arrow">${ic('arrow')}Ok</button><button class="b" data-act="add" data-v="rect">${ic('box')}Kutu</button><button class="b" data-act="add" data-v="censor">${ic('hide')}Sansür</button></div></div><div id="lyr"></div>`;},
canvas(){return`<h2 class="t">Tuval</h2><div class="sec"><h3>En boy oranına tamamla</h3>${sel('pad.ratio','Oran',[['','Kapalı'],...RAT.map(r=>[r,r])])}</div><div class="sec"><h3>Kenar boşluğu (px)</h3><div class="r2">${[['t','Üst'],['b','Alt'],['l','Sol'],['r','Sağ']].map(([k,t])=>`<div class="f" style="margin:0"><label for="p${k}" style="flex:0 0 28px">${t}</label><input id="p${k}" type="number" data-b="pad.${k}" min="0" max="800"></div>`).join('')}</div></div><div class="sec">${col('pad.color','Renk')}<label class="ck"><input type="checkbox" data-b="pad.tr">Saydam (GIF, WebP, PNG)</label></div>`;}
};
const FX={'Özgün':{},'Gri':{g:100},'Sepya':{se:75,c:105},'Canlı':{s:145,c:108},'Kontrast':{c:140},'Soluk':{s:65,b:108,c:90},'Sıcak':{se:28,s:125},'Soğuk':{hue:12,s:85,b:103},'Negatif':{inv:100}};
function setTool(t){S.tool=t;for(const b of $('rail').children){b.classList.toggle('on',b.dataset.t===t);b.setAttribute('aria-pressed',b.dataset.t===t);}if(!S.src)return;
  $('panel').innerHTML=PN[t]();$('panel').scrollTop=0;if(t==='layer')layerList();if(t==='frames')frameGrid(true);if($('oQ'))qSync();if($('imFit')){$('imFit').value=S.src.fit;$('imFit').onchange=$('imBg').onchange=()=>{S.src.fit=$('imFit').value;S.src.bg=$('imBg').value;fitImages(S.src);onDoc();strip();};}
  if(S.view==='out')setView('edit');sync();if(S.doc)trimUI();if(!S.playing)show();else if(curIm)paint(curIm);}
const LN={text:'Metin',time:'Zaman etiketi',image:'Resim',arrow:'Ok',rect:'Kutu',censor:'Sansür'};
function layerList(){
  const h=$('lyr');if(!h)return;const d=S.doc,l=selLayer(),ae=document.activeElement;if(ae&&h.contains(ae)&&ae.dataset.l&&h._sel===S.sel){const n=h.querySelector('.ly.on span');if(n&&l.type==='text')n.textContent=l.text;return;}h._sel=S.sel;
  let s=d.layers.length?`<div class="sec">${[...d.layers].reverse().map(l=>`<div class="ly ${l.id===S.sel?'on':''}" data-act="lsel" data-v="${l.id}"><span>${LN[l.type]}${l.type==='text'?': '+esc(l.text):l.type==='time'&&TS[l.sty]?': '+TS[l.sty][0]:''}</span><button class="b ic q" data-act="lup" data-v="${l.id}" title="Üste taşı" aria-label="Üste taşı">${ic('up')}</button><button class="b ic q" data-act="ldup" data-v="${l.id}" title="Çoğalt" aria-label="Çoğalt">${ic('copy')}</button><button class="b ic q" data-act="ldel" data-v="${l.id}" title="Sil" aria-label="Sil">${ic('x')}</button></div>`).join('')}</div>`:`<div class="sec"><p class="h" style="margin:0">Bir katman ekleyin, sonra görüntü üzerinde sürükleyip boyutlandırın.</p></div>`;
  if(l){const o=sl('op','Opaklık',5,100,1,'l');s+=`<div class="sec"><h3>${LN[l.type]}</h3>`;
    if(l.type==='text')s+=`<textarea data-l="text" aria-label="Metin">${esc(l.text)}</textarea><p class="h">{sn} geçen süre, {kare} kare no, {toplam} toplam kare</p>${sel('font','Yazı tipi',['Segoe UI','Arial','Verdana','Georgia','Consolas','Impact'].map(f=>[f,f]),'l')}${sl('size','Boyut (%)',1.5,60,.5,'l')}<label class="ck"><input type="checkbox" data-l="bold">Kalın</label>${col('color','Renk','l')}${sl('ow','Kontur',0,20,1,'l')}${col('oc','Kontur rengi','l')}<label class="ck"><input type="checkbox" data-l="bg">Arka plan kutusu</label>${col('bgc','Kutu rengi','l')}${o}${POS}`;
    if(l.type==='time')s+=`<div class="r3 tsty">${Object.entries(TS).map(([k,[t]])=>`<button class="b ${l.sty===k?'on':''}" data-act="tsty" data-v="${k}" aria-pressed="${l.sty===k}"><canvas width="152" height="86" data-ts="${k}"></canvas>${t}</button>`).join('')}</div>${sel('fmt','Biçim',Object.entries(TF),'l')}${isClk(l)?`<div class="f"><label for="lclk">${isVid()&&l.base==='src'?'Video başı':'İlk kare'}</label><input class="g" id="lclk" type="datetime-local" step="1" data-l="clk"></div>`:''}${isVid()?`<div class="f"><span class="l">Süre</span>${seg('base',[['out','Çıktıdaki'],['src','Videodaki']],'l')}</div>`:''}<button class="b w" data-act="tzero" title="Sayaç bu karede sıfır olur, öncesi eksi görünür">Bu kareyi sıfır anı yap</button><label class="ck"><input type="checkbox" data-l="rev">Geri say</label>${l.look==='two'?'<div class="f"><label for="lttl">Başlık</label><input class="g" id="lttl" type="text" data-l="ttl" maxlength="60"></div>':''}<div class="f"><label for="loff">Kaydır (sn)</label><input class="g" id="loff" type="number" data-l="off" step="any" title="Örneğin -10 yazarsanız sayaç -10'dan başlar"></div><div class="f"><label for="lpre">Ön yazı</label><input class="g" id="lpre" type="text" data-l="pre" maxlength="40"></div><label class="ck"><input type="checkbox" data-l="sign">Artı işareti göster</label>${POS}<details><summary>Görünüm</summary>${sel('font','Yazı tipi',['Consolas','Segoe UI','Arial','Verdana','Georgia','Impact'].map(f=>[f,f]),'l')}${sl('size','Boyut (%)',1.5,60,.5,'l')}<label class="ck"><input type="checkbox" data-l="bold">Kalın</label>${col('color','Yazı rengi','l')}${sl('ow','Kontur',0,20,1,'l')}${col('oc','Kontur rengi','l')}${wide(l)?'':'<label class="ck"><input type="checkbox" data-l="bg">Arka plan kutusu</label><label class="ck"><input type="checkbox" data-l="rad">Köşeleri yuvarla</label>'}${col('bgc',l.look==='prog'?'Çubuk rengi':'Zemin rengi','l')}${o}</details>`;
    if(l.type==='image')s+=o;
    if(l.type==='arrow')s+=col('color','Renk','l')+sl('th','Kalınlık',.5,20,.5,'l')+o;
    if(l.type==='rect')s+=col('color','Renk','l')+sl('th','Kalınlık',.5,20,.5,'l')+`<label class="ck"><input type="checkbox" data-l="fill">İçini doldur</label>`+o;
    if(l.type==='censor')s+=seg('cm',[['pixel','Piksel'],['blur','Bulanık'],['solid','Düz']],'l')+sl('str','Güç',5,100,1,'l')+col('color','Düz renk','l');
    s+=`</div><div class="sec"><h3>Görünme zamanı (sn)</h3><div class="f"><label for="lfrom">Başlangıç</label><input class="g" id="lfrom" type="number" data-l="from" min="0" step="0.1"><button class="b" data-act="lin">Şu an</button></div><div class="f"><label for="lto">Bitiş</label><input class="g" id="lto" type="number" data-l="to" data-nul min="0" step="0.1" placeholder="sona kadar"><button class="b" data-act="lout">Şu an</button></div></div>`;}
  const dt=h.querySelector('details'),op=dt&&dt.open;h.innerHTML=s;if(op){const n=h.querySelector('details');if(n)n.open=true;}sync();
  for(const c of h.querySelectorAll('[data-ts]')){const x=c.getContext('2d'),t={...newTime(),...TLOOK,...TS[c.dataset.ts][1]};x.fillStyle='#7b8794';x.fillRect(0,0,152,86);const i={i:11,n:20,time:12.34,src:12.34,total:20};if(t.fmt==='tc'||t.fmt==='s3')t.fmt='sn';if(t.fmt==='tarih')t.fmt='saat';if(t.look==='two')t.ttl='Süre';if(wide(t)){t.size=19;t.y=t.look==='prog'?.79:t.look==='ruler'?.7:.83;if(t.look==='strip')t.fmt='kare';}else{t.size=20;const q=timeInfo(x,t,152,86,i);t.size*=Math.min(1.5,136/q.w,78/q.h);}
    drawLayer(x,t,152,86,i);}
}
function addLayer(l){l={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),x:.5,y:.5,op:100,from:0,to:null,...l};S.doc.layers.push(l);S.sel=l.id;stopPlay();if(S.tool!=='layer')setTool('layer');onDoc();commit();}
async function addImageLayer(f){try{const im=await anyImage(f),id=++S.aid,g=geom(S.doc),k=Math.min(.35*g.W/im.width,.35*g.H/im.height);S.assets.set(id,im);addLayer({type:'image',asset:id,w:im.width*k/g.W,h:im.height*k/g.H,x:.78,y:.78});}catch(e){toast('Resim açılamadı.',true);}}
const POS=`<div class="f" style="align-items:flex-start"><span class="l">Konum</span><div class="pos" role="group" aria-label="Konum">${['Sol üst','Üst','Sağ üst','Sol','Orta','Sağ','Sol alt','Alt','Sağ alt'].map((t,i)=>`<button data-act="lpos" data-v="${i%3},${Math.floor(i/3)}" title="${t}" aria-label="${t}"></button>`).join('')}</div></div>`;
const TXT={type:'text',text:'Metin',font:'Segoe UI',bold:true,size:9,color:'#ffffff',ow:4,oc:'#000000',bg:false,bgc:'#111827',y:.86};

/* kare ızgarası */
let fio=null;
const gridWait=new Set();
function gridPaint(){
  const g=$('fr');if(!g||!g._c)return;const{s,d,gk}=g._c;
  for(const el of[...gridWait]){const e=s[+el.dataset.i];if(!e||!el.isConnected){gridWait.delete(el);continue;}
    const go=im=>{const c=el.firstChild;c.width=gk.W;c.height=gk.H;render(c.getContext('2d'),im,d,gk,info(s,+el.dataset.i));};
    if(!isVid()){gridWait.delete(el);go(S.src.frames[e.k].im);continue;}
    const b=ST.m.get(srcIdx(e.t));if(!b)continue;gridWait.delete(el);createImageBitmap(b,{resizeWidth:Math.min(ST.w,240)}).then(im=>{if(el.isConnected&&g._c.s===s)go(im);im.close();},()=>{});}
}
function fxBar(){const b=$('fxr');if(!b||!ST)return;const n=missing().size;b.hidden=!(S.fxStop&&n);$('fxt').textContent=`${n} kare henüz çıkarılmadı.`;}
let fgT=0;
function frameGrid(now){
  clearTimeout(fgT);if(now!==true){fgT=setTimeout(()=>frameGrid(true),90);return;}const g=$('fr');if(!g||!S.src)return;
  const s=normSeq(),d=S.doc,g0=geom(d),gk=geom(d,Math.min(1,150/Math.max(g0.W,g0.H)));g._c={s,d,gk};fselUI();gridWait.clear();if(fio)fio.disconnect();
  fio=new IntersectionObserver(es=>{for(const e of es)e.isIntersecting?gridWait.add(e.target):gridWait.delete(e.target);for(const e of es)if(e.isIntersecting)fio.unobserve(e.target);gridPaint();},{root:g,rootMargin:'200px'});
  const top=g.scrollTop;g.replaceChildren(...s.map((e,i)=>{const b=document.createElement('button');b.dataset.k=e.k;b.dataset.i=i;b.className=(S.fsel.has(i)?'on ':'')+(i===S.pos&&S.doc.mode==='normal'?'cur':'');b.innerHTML=`<canvas width="1" height="44"></canvas>${i+1} · ${Math.round(e.d)} ms`;return b;}));g.scrollTop=top;[...g.children].forEach(b=>fio.observe(b));
  if(isVid()){fxBar();needFrames();}
}
document.addEventListener('click',e=>{const b=e.target.closest('#fr button');if(!b)return;const i=+b.dataset.i;
  if(e.shiftKey){const[a,z]=[S.fanchor,i].sort((a,b)=>a-b);for(let k=a;k<=z;k++)S.fsel.add(k);}else if(e.ctrlKey||e.metaKey){S.fsel.has(i)?S.fsel.delete(i):S.fsel.add(i);S.fanchor=i;}else{S.fsel=new Set([i]);S.fanchor=i;}
  [...$('fr').children].forEach((x,k)=>x.classList.toggle('on',S.fsel.has(k)));fselUI();if(S.doc.mode==='normal')go(i);});
function fselUI(){const n=S.fsel.size,b=$('fsel');if(!b)return;$('fsN').textContent=n?n+' kare seçili':'Kare seçilmedi';b.querySelectorAll('button').forEach(x=>x.disabled=!n);$('fsG').textContent=`Seçilenlerden ${{webp:'WebP',mp4:'MP4',avi:'AVI'}[X.fmt]||'GIF'} oluştur`;const m=$('fsMs');m.value=S.selMs||'';m.onchange=()=>{const v=parseFloat(m.value);S.selMs=v?clamp(v,20,60000):null;m.value=S.selMs||'';};}
function editFrames(fn,need=true){const d=S.doc;if(need&&!S.fsel.size)return toast('Önce kare seçin.');const cur=buildSeq({...d,mode:'normal'}).map((e,i)=>({k:e.k,d:e.d,s:S.fsel.has(i)}));const n=fn(cur);if(!n.length)return toast('En az bir kare kalmalı.',true);S.fsel=new Set();n.forEach((e,i)=>e.s&&S.fsel.add(i));d.edits=n.map(({k,d})=>({k,d}));d.ek=baseKey(d);onDoc();commit();}
const shift=(a,dir)=>{a=a.slice();const n=a.length;for(let q=0;q<n;q++){const i=dir>0?n-1-q:q,j=i+dir;if(a[i].s&&j>=0&&j<n&&!a[j].s)[a[i],a[j]]=[a[j],a[i]];}return a;};

async function findBars(){
  const im=curIm;if(!im)return;const s=S.src,q=S.doc.rot%180,OW=q?s.h:s.w,OH=q?s.w:s.h,f=Math.min(1,400/Math.max(OW,OH)),w=Math.round(OW*f),h=Math.round(OH*f),[c,x]=mk(w,h,true);x.scale(w/OW,h/OH);orient(x,S.doc);x.drawImage(im,0,0,s.w,s.h);const d=x.getImageData(0,0,w,h).data;
  const dk=(a,b)=>{const o=(b*w+a)*4;return Math.max(d[o],d[o+1],d[o+2])<30;},row=y=>{let n=0;for(let i=0;i<w;i++)n+=dk(i,y);return n>=w*.98;},cl=a=>{let n=0;for(let i=0;i<h;i++)n+=dk(a,i);return n>=h*.98;};
  let t=0,b=h-1,l=0,r=w-1;while(t<b&&row(t))t++;while(b>t&&row(b))b--;while(l<r&&cl(l))l++;while(r>l&&cl(r))r--;
  if(!t&&!l&&b===h-1&&r===w-1)return toast('Siyah kenar bulunamadı.');if(b-t<h*.1||r-l<w*.1)return toast('Bu kare neredeyse tamamen siyah. Başka bir karede deneyin.');
  const e=n=>n?1:0;t+=e(t);l+=e(l);b-=e(h-1-b);r-=e(w-1-r);S.doc.ratio='';S.doc.crop={x:l/w,y:t/h,w:(r-l+1)/w,h:(b-t+1)/h};onDoc();commit();setTool('crop');
}
function rotate(q){const d=S.doc,c=d.crop;d.rot=(d.rot+(q>0?90:270))%360;[d.fh,d.fv]=[d.fv,d.fh];if(c)d.crop=q>0?{x:1-c.y-c.h,y:c.x,w:c.h,h:c.w}:{x:c.y,y:1-c.x-c.w,w:c.h,h:c.w};if(d.ratio){const[a,b]=d.ratio.split(':');d.ratio=RAT.includes(b+':'+a)?b+':'+a:'';}if(d.w){const g=geom(d);const o=d.w;d.w=Math.round(o*g.cw/g.ch)||null;}d.h=null;d.lock=true;}
function flip(k){const d=S.doc,c=d.crop;d[k]=!d[k];if(c)d.crop=k==='fh'?{...c,x:1-c.x-c.w}:{...c,y:1-c.y-c.h};}
const PRE={'Dengeli':{fmt:'gif',w:640,fps:15,colors:256,dither:'hq',lossy:20,tol:12,target:0},'Yüksek kalite':{fmt:'gif',w:null,fps:'src',colors:256,dither:'hq',lossy:0,tol:4,target:0},'Küçük dosya':{fmt:'gif',w:480,fps:10,colors:96,dither:'bayer',lossy:45,tol:20,target:0},'Sunum':{fmt:'gif',w:960,fps:15,colors:256,dither:'hq',lossy:20,tol:10,target:0},'E-posta':{fmt:'gif',w:640,fps:12,colors:128,dither:'hq',lossy:35,tol:14,target:8}};
const A={
  in(){setTrim('a',isVid()?S.seq[S.pos].t:S.seq[S.pos].k);S.pos=0;show();commit();},out(){setTrim('b',isVid()?S.seq[S.pos].t+1/S.doc.fps:S.seq[S.pos].k+1);S.pos=S.doc.mode==='normal'?S.seq.length-1:0;show();commit();},
  full(){S.doc.a=0;S.doc.b=span();onDoc();commit();},
  ratio(v){const d=S.doc;d.ratio=v;if(v){d.crop=null;const g=geom(d),R=ratioOf(v)*g.OH/g.OW;let w=1,h=1/R;if(h>1){h=1;w=R;}d.crop={x:(1-w)/2,y:(1-h)/2,w,h};}onDoc();commit();setTool('crop');},
  bars:findBars,nocrop(){S.doc.crop=null;S.doc.ratio='';onDoc();commit();setTool('crop');},
  cw(){rotate(1);onDoc();commit();setTool('crop');},ccw(){rotate(-1);onDoc();commit();setTool('crop');},fh(){flip('fh');onDoc();commit();},fv(){flip('fv');onDoc();commit();},
  speed(v){S.doc.speed=+v;onDoc();commit();},fx(v){S.doc.fx={...newDoc().fx,...FX[v]};onDoc();commit();},
  fall(){normSeq().forEach((_,i)=>S.fsel.add(i));frameGrid();},finv(){const s=new Set();[...$('fr').children].forEach((_,i)=>!S.fsel.has(i)&&s.add(i));S.fsel=s;frameGrid();},
  fdel(){editFrames(a=>a.filter(e=>!e.s));},fkeep(){editFrames(a=>a.filter(e=>e.s));},fdup(){editFrames(a=>a.flatMap(e=>e.s?[e,{...e,s:false}]:[e]));},fl(){editFrames(a=>shift(a,-1));},fr(){editFrames(a=>shift(a,1));},
  fms(){const v=clamp(+$('fms').value||100,20,60000);editFrames(a=>a.map(e=>e.s?{...e,d:v}:e));},freset(){S.doc.edits=null;S.doc.ek='';S.fsel.clear();onDoc();commit();},
  add(v){if(v==='text'){addLayer({...TXT});const t=document.querySelector('#lyr textarea');if(t){t.focus();t.select();}}else if(v==='time'){addLayer(newTime());A.lpos('0,0');}else if(v==='image')pick('image/*',f=>addImageLayer(f[0]));else if(v==='arrow')addLayer({type:'arrow',x1:.3,y1:.7,x2:.5,y2:.5,color:'#e5262b',th:3});else if(v==='rect')addLayer({type:'rect',w:.3,h:.3,color:'#e5262b',th:2,fill:false});else addLayer({type:'censor',w:.25,h:.2,cm:'pixel',str:25,color:'#000000'});},
  fxgo(){needFrames(true);},
  qsize(v){const d=S.doc;d.h=null;d.lock=true;d.w=null;const g=geom(d);v=+v;if(v&&v<Math.min(g.cw,g.ch))d.w=Math.round(g.cw*v/Math.min(g.cw,g.ch));onDoc();commit();},
  tzero(){const l=selLayer(),i=info(S.seq,S.pos);l.rev=false;l.off=-+(l.base==='src'?i.src:i.time).toFixed(3);onDoc();commit();},
  lsel(v){S.sel=v;layerList();overlay();},ldel(v){S.doc.layers=S.doc.layers.filter(l=>l.id!==v);if(S.sel===v)S.sel=null;onDoc();commit();},ldup(v){const l=S.doc.layers.find(l=>l.id===v),n={...l,id:undefined};delete n.id;if(n.type==='arrow'){n.x1=clamp(n.x1+.04,0,1);n.x2=clamp(n.x2+.04,0,1);}else{n.x=clamp(n.x+.04,0,1);n.y=clamp(n.y+.04,0,1);}addLayer(n);},
  lup(v){const a=S.doc.layers,i=a.findIndex(l=>l.id===v);if(i<a.length-1){[a[i],a[i+1]]=[a[i+1],a[i]];onDoc();commit();}},lpos(v){const l=selLayer(),b=lbox(l),g=geom(S.doc),[i,j]=v.split(',').map(Number),m=.025*Math.min(g.W,g.H),mx=m/g.W,my=wide(l)?0:m/g.H;l.x=[mx+b.w/2,.5,1-mx-b.w/2][i];l.y=[my+b.h/2,.5,1-my-b.h/2][j];onDoc();commit();},
  tsty(v){const l=selLayer(),was=wide(l);Object.assign(l,TLOOK,TS[v][1],{sty:v});if(isClk(l)&&isVid())l.base='src';if(wide(l))A.lpos('1,2');else if(was)A.lpos('0,0');else{const b=lbox(l);l.x=clamp(l.x,Math.min(.5,b.w/2+.01),Math.max(.5,.99-b.w/2));l.y=clamp(l.y,b.h/2+.01,.99-b.h/2);onDoc();commit();}},
  fsave(){doExport({fmt:'png',sel:true});},fgif(){doExport({fmt:X.fmt==='png'?'gif':X.fmt,sel:true});},
  lin(){selLayer().from=+S.seq[S.pos].at.toFixed(2);onDoc();commit();},lout(){const l=selLayer();l.to=Math.max(l.from,+S.seq[S.pos].at.toFixed(2));onDoc();commit();},
  preset(v){const{w,fps,...o}=PRE[v],d=S.doc;Object.assign(X,o,{palette:'global',diff:true});d.w=null;d.h=null;d.lock=true;const g=geom(d);d.w=w&&w<g.w?w:null;if(isVid())d.fps=Math.min(50,fps==='src'?S.src.fps||15:Math.min(fps,S.src.fps||fps));onX();onDoc();commit();toast(`"${v}" ayarları uygulandı.`);},
  fpsrc(){S.doc.fps=Math.min(50,S.src.fps||15);onDoc();commit();},wsrc(){S.doc.w=S.doc.h=null;S.doc.lock=true;onDoc();commit();}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&S.src&&A[b.dataset.act]){e.stopPropagation();A[b.dataset.act](b.dataset.v);}});
function qSync(){const q=$('oQ'),g=geom(S.doc),m=Math.min(g.cw,g.ch),c=Math.min(g.w,g.h);for(const o of q.options)if(+o.value)o.hidden=o.disabled=+o.value>=m;q.value=!S.doc.w?'0':[...q.options].some(o=>+o.value===c)?String(c):'';}
function outDim(k){const v=parseInt($(k==='w'?'oW':'oH').value);if(!v||v<4)return;const d=S.doc,g=geom(d);if(k==='w'){d.w=Math.min(MAXE,v);if(!d.lock)d.h=d.h||g.h;}else if(d.lock)d.w=Math.max(4,Math.round(Math.min(MAXE,v)*g.cw/g.ch));else{d.w=d.w||g.w;d.h=Math.min(MAXE,v);}if(d.lock)d.h=null;onDoc();}

/* ===== Tahmin ve dışa aktarma ===== */
const FL=f=>f==='mp4'||f==='avi';
const opts=d=>({...X,colors:+X.colors,loop:Math.max(0,Math.round(X.loop||0)),fps:S.seq.length/Math.max(.02,total(S.seq)),flat:FL(X.fmt),alpha:!FL(X.fmt)&&!!(S.src.alpha||(d.pad.tr&&(d.pad.t||d.pad.r||d.pad.b||d.pad.l||d.pad.ratio)))});
function makeSink(W,H,o){return new({gif:GifSink,webp:WebpSink,mp4:Mp4Sink,avi:AviSink,png:FrameSink}[o.fmt])(W,H,o);}
/* Bir işin karelerini render edip havuza verir */
async function run(list,d,k,o,sink,stop,prog,fulls){
  const g=geom(d,k);if(FL(o.fmt)){g.W&=~1;g.H&=~1;}const[c,x]=mk(g.W,g.H,true),[c2,x2]=o.flat||o.imgf==='jpg'&&o.fmt==='png'?mk(g.W,g.H):[];
  const s=S.src,same=!s.rot&&!c2&&!sink.noPixels&&o.fmt!=='mp4'&&g.w===s.w&&g.h===s.h&&g.W===g.w&&g.H===g.h&&g.cw===s.w&&g.ch===s.h&&!d.rot&&!d.fh&&!d.fv&&fxStr(d.fx,g.w)==='none'&&!d.layers.some(l=>!l.hide);
  const opt={mode:g.w/g.cw<=.5&&g.h/g.ch<=.5?2:0,raw:same};
  await iterate(list.map(e=>e.e),async(im,j)=>{const it=list[j];
    if(im.buf){await sink.add(new ImageData(new Uint8ClampedArray(im.buf),im.w,im.h),it.e.d,fulls&&fulls(j),null);if(prog)await prog(j);return;}
    render(x,im,d,g,it.info);let cc=c;if(c2){x2.fillStyle='#fff';x2.fillRect(0,0,g.W,g.H);x2.drawImage(c,0,0);cc=c2;}
    await sink.add(sink.noPixels?null:x.getImageData(0,0,g.W,g.H),it.e.d,fulls&&fulls(j),cc);if(prog)await prog(j);},stop,opt);
}
/* Renk örnekleri. Palet tüm aralığı temsil etmeli; şerit için çözülmüş kareler yeterince yayılmışsa video yeniden çözülmez. */
function addTh(s,t,im){if(S.src!==s)return;s.th=s.th||new Map();const k=Math.round(t*1000);if(s.th.has(k))return;const f=Math.min(1,480/Math.max(s.w,s.h)),[c,x]=mk(Math.round(s.w*f),Math.round(s.h*f));x.imageSmoothingEnabled=false;x.drawImage(im,0,0,c.width,c.height);s.th.set(k,{t,im:c});}
async function sampleColors(items,d,k,o,stop,near){
  const s=S.src,g0=geom(d,k),n=Math.min(items.length,16);let pick=null,g=g0;
  if(isVid()&&s.th&&items.length>32){let a=1e9,b=-1;for(const e of items){a=Math.min(a,e.e.t);b=Math.max(b,e.e.t);}
    const c=[...s.th.values()].filter(e=>e.t>=a-.01&&e.t<=b+.01).sort((x,y)=>x.t-y.t);let gap=0;for(let i=1;i<c.length;i++)gap=Math.max(gap,c[i].t-c[i-1].t);
    if(c.length>=6&&Math.max(gap,c[0].t-a,b-c[c.length-1].t)<=(b-a)/4){g=geom(d,k*Math.min(1,480/Math.max(g0.W,g0.H)));pick=c.map(e=>({im:e.im,info:items.reduce((p,q)=>Math.abs(q.e.t-e.t)<Math.abs(p.e.t-e.t)?q:p).info}));}}
  const [c,x]=mk(g.W,g.H,true),m0=pick?pick.length:n,per=Math.floor(160000/m0),out=new Uint32Array(m0*(per+2));let m=0;
  const take=(im,inf)=>{render(x,im,d,g,inf);const p=x.getImageData(0,0,g.W,g.H).data,N=g.W*g.H,st=Math.max(1,Math.floor(N/per))|1;for(let i=0;i<N&&m<out.length;i+=st){const q=i*4;if(p[q+3]<128)continue;out[m++]=p[q]<<16|p[q+1]<<8|p[q+2];}};
  if(pick)for(const e of pick)take(e.im,e.info);
  else{const L=Array.from({length:n},(_,i)=>{const q=Math.floor((i+.5)*items.length/n);return near?itemNear(items,q,.8):q;}).filter((v,i,a)=>a.indexOf(v)===i).map(i=>items[i]).sort((a,b)=>a.e.t-b.e.t);
    await iterate(L.map(e=>e.e),(im,j)=>{if(isVid())addTh(s,L[j].e.t,im);take(im,L[j].info);},stop);}
  return m?out.slice(0,m):new Uint32Array([0]);
}
const itemsOf=s=>s.map((e,i)=>({e,info:info(s,i)}));
/* Seçili aralıkta videonun gerçekte içerdiği her kare; hız, yön ve çıktı kare hızından bağımsız. */
function sourceItems(d){
  const s=S.src;let ts;
  if(s.mp4){ts=s.mp4.samples.map(x=>x.pts).filter(t=>t>=d.a-.0015&&t<d.b-.0015).sort((a,b)=>a-b);if(!ts.length)ts=[d.a];}
  else{const f=s.fps||30,n=Math.max(1,Math.round((d.b-d.a)*f));ts=Array.from({length:n},(_,i)=>d.a+i/f);}
  return ts.map((t,i)=>({e:{k:i,t,d:1000/(s.fps||30)},info:{i,n:ts.length,time:Math.max(0,t-d.a)/d.speed,src:t,total:(d.b-d.a)/d.speed}}));
}
/* Kareler panelinde seçilenler: her kare kendi zamanını ve numarasını korur. */
const normSeq=()=>S.doc.mode==='normal'?S.seq:buildSeq({...S.doc,mode:'normal'});
function selItems(o){const s=normSeq(),ms=o.fmt==='png'?null:S.selMs;return[...S.fsel].filter(i=>i<s.length).sort((a,b)=>a-b).map(i=>({e:{...s[i],d:ms||s[i].d},info:info(s,i)}));}
const exportItems=(d,o)=>o.sel?selItems(o):o.fmt==='png'&&o.allf&&isVid()?sourceItems(d):itemsOf(S.seq);
async function estimate(items,d,k,o,stop,exact){
  const g=geom(d,k),n=items.length;if(o.fmt==='mp4')return Mp4Sink.bitrate(g.W,g.H,o.fps,o.mp4q)/8*n/o.fps*.8;
  estimate.rough=false;const P=Math.min(n-1,n>400?6:4),list=[],full=new Set();
  if(n<3)list.push(...items);else for(let i=0;i<P;i++){const q0=Math.floor((i+.5)*(n-1)/P),p=Math.min(n-2,exact?q0:itemNear(items,q0,.35+i*.05));if(p<q0-3)estimate.rough=true;full.add(list.length);list.push(items[p],items[p+1]);}
  const sink=makeSink(g.W,g.H,o);if(o.fmt==='gif')await sink.init(o.palette==='global'?await sampleColors(items,d,k,o,stop,!exact):null);else await sink.init();if(stop())return 0;
  if(sink.recs){const sz=[];const add=sink.add.bind(sink);sink.add=async(im,dl,f,c)=>{const b=sink.recs.length;await add(im,dl,f,c);sz.push(sink.recs.length>b?sink.recs.length-1:-1);};
    await run(list,d,k,o,sink,stop,null,j=>full.has(j));if(stop())return 0;await sink.settle();const S1=sz.map(i=>i<0?0:sink.recs[i].data.length+22);if(n<3||o.alpha||!o.diff&&o.fmt==='gif')return 900+S1.reduce((a,b)=>a+b,0)/S1.length*n;
    let F=0,D=0;S1.forEach((v,j)=>full.has(j)?F+=v:D+=v);return 900+F/P+D/P*(n-1);}
  await run(list,d,k,o,sink,stop);if(stop())return 0;await sink.settle();return sink.bytes/list.length*n;
}
let estTok=0,estRun=null;
function queueEst(){clearTimeout(queueEst.t);estTok++;S.est=null;if(!S.src||S.exp)return;$('estB').textContent='Hesaplanıyor…';$('estH').textContent='';queueEst.t=setTimeout(doEst,500);}
async function doEst(fine){
  fine=fine===true;if(S.playing||pxJob||estRun||showing||fine&&strip.busy){queueEst.t=setTimeout(()=>doEst(fine),500);return;}
  const tok=estTok,stop=()=>tok!==estTok||!!S.exp||fine&&(S.playing||showing);if(!S.src)return;let again=false;
  estRun=(async()=>{try{const d=S.doc,o=opts(d),items=exportItems(d,o),b=await estimate(items,d,1,o,stop,fine);if(stop()){again=fine&&tok===estTok&&!S.exp;return;}
      S.est=b;$('estB').textContent='≈ '+fmtB(b);const g=geom(d);$('estH').textContent=`${g.W}×${g.H} · ${items.length} kare`+(X.target&&/gif|webp/.test(X.fmt)&&b>X.target*1048576?` · hedef ${X.target} MB'a küçültülecek`:'');
      again=!fine&&estimate.rough&&items.length<=3000;}   /* ilk tahmin hızlı, boşta kesinleşir */
    catch(e){if(!stop()){console.warn(e);if(!fine){$('estB').textContent='Hesaplanamadı';$('estH').textContent=e.message||'';}}}})();
  await estRun;estRun=null;if(again)queueEst.t=setTimeout(()=>doEst(true),1200);
}
function cancelExport(){if(S.exp)S.exp.stop=true;}
/* Kullanıcıya klasör sordurur, içinde yeni bir alt klasör açar. Var olan klasörün üstüne yazmaz. */
async function pickDir(name){
  if(NATIVE){
    const N=Neutralino,root=await N.os.showFolderDialog('Karelerin kaydedileceği yeri seçin');if(!root)return null;
    const base=root.replace(/[\\/]+$/,'')+'/',has=p=>N.filesystem.getStats(p).then(()=>true,()=>false);let nm=name;for(let i=2;await has(base+nm);i++)nm=name+'_'+i;
    const path=base+nm;await N.filesystem.createDirectory(path);
    return{name:nm,path,write:async(f,b)=>N.filesystem.writeBinaryFile(path+'/'+f,await b.arrayBuffer())};
  }
  let root;try{root=await showDirectoryPicker({id:'kareler',mode:'readwrite'});}catch(e){if(e.name==='AbortError')return null;throw e;}
  const has=async n=>{try{await root.getDirectoryHandle(n);return true;}catch(e){if(e.name==='NotFoundError')return false;if(e.name==='TypeMismatchError')return true;throw e;}};
  let nm=name;for(let i=2;await has(nm);i++)nm=name+'_'+i;
  const h=await root.getDirectoryHandle(nm,{create:true});
  return{name:nm,label:root.name+' / '+nm,write:async(f,b)=>{const w=await(await h.getFileHandle(f,{create:true})).createWritable();await w.write(b);await w.close();}};
}
/* over: tek seferlik ayarlar ("Tüm kareleri klasöre kaydet" düğmesi) */
async function doExport(over){
  if(!S.src||doExport.ask)return;over=over&&over.fmt?over:{};if(S.exp){if(!over.fmt)cancelExport();return;}
  if(over.sel){if(!S.fsel.size)return toast('Önce kare seçin.');if(over.fmt==='png'&&S.fsel.size===1)return saveFrame([...S.fsel][0]);}
  const frames=(over.fmt||X.fmt)==='png';let dir=null;
  if(frames&&(over.dest||X.dest)==='dir'){
    if(!NATIVE&&!window.showDirectoryPicker)toast('Bu tarayıcı klasöre yazamıyor, kareler ZIP olarak hazırlanıyor.');
    else{doExport.ask=true;try{dir=await pickDir(baseName().replace(/[. ]+$/,'')+(over.sel?'_secilen_kareler':'_kareler'));}catch(e){toast('Klasör açılamadı: '+(e.message||e.code||e),true);}finally{doExport.ask=false;}if(!dir||!S.src)return;}
  }
  stopPlay();commit();$('resD').hidden=true;$('frB').disabled=true;const job=S.exp={stop:false};let sinkF=null;estTok++;$('expB').classList.remove('p');$('expL').textContent='İptal';$('prog').hidden=false;if(!dir)$('res').hidden=true;
  const st=(t,v)=>{$('pgT').textContent=t;v==null?$('pgB').removeAttribute('value'):$('pgB').value=v;};st('Hazırlanıyor…');
  const stop=()=>job.stop,d=JSON.parse(JSON.stringify(S.doc)),t0=performance.now();
  try{
    if(estRun)await estRun;
    const o=Object.assign(opts(d),over),items=exportItems(d,o),n=items.length;o.dir=dir;o.count=n;if(over.sel){o.nums=items.map(e=>e.info.i+1);o.count=Math.max(...o.nums);o.fps=n*1000/items.reduce((a,e)=>a+e.e.d,0);o.flat=FL(o.fmt);o.alpha=o.alpha&&!o.flat;}if(o.fmt==='png'&&n>65535&&!dir)throw new Error('ZIP en çok 65.535 kare alır. Klasöre kaydedin.');const tgt=/gif|webp/.test(o.fmt)&&o.target>0?o.target*1048576:0;let k=1,blob=null;
    if(tgt){st('Hedef boyut için ayar aranıyor…');for(let i=0;i<4;i++){const e=await estimate(items,d,k,o,stop,true);if(stop())throw 0;if(e<=tgt*.95)break;if(i===0&&o.fmt==='gif')o.lossy=Math.max(o.lossy,35);k=Math.max(.12,k*Math.min(.95,Math.sqrt(tgt*.9/e)));}}
    for(let tryN=0;tryN<4;tryN++){
      const g=geom(d,k),sink=makeSink(FL(o.fmt)?g.W&~1:g.W,FL(o.fmt)?g.H&~1:g.H,o);if(dir)sinkF=sink;st(o.fmt==='gif'?'Renk paleti çıkarılıyor…':'Hazırlanıyor…');
      await sink.init(o.fmt==='gif'&&o.palette==='global'?await sampleColors(items,d,k,o,stop):undefined);if(stop())throw 0;
      const t1=performance.now();let last=0;await run(items,d,k,o,sink,stop,async j=>{const t=performance.now();if(t-last>120){last=t;const r=(t-t1)/(j+1)*(n-j-1)/1000;st(`Kare ${j+1} / ${n}${j>8?` · kalan ${r<60?Math.ceil(r)+' sn':Math.ceil(r/60)+' dk'}`:''}`,(j+1)/n);await tick();}});
      if(stop())throw 0;st('Dosya yazılıyor…');blob=await sink.finish();if(!tgt||blob.size<=tgt||k<=.12)break;k=Math.max(.12,k*Math.min(.95,Math.sqrt(tgt*.93/blob.size)));st('Hedefin üstünde kaldı, yeniden küçültülüyor…');
    }
    if(dir){dirDone(dir,geom(d,k),n,sinkF.bytes,(performance.now()-t0)/1000);return;}
    const g=geom(d,k);setOut({blob,fmt:o.fmt,w:FL(o.fmt)?g.W&~1:g.W,h:FL(o.fmt)?g.H&~1:g.H,n,sec:(performance.now()-t0)/1000,miss:tgt&&blob.size>tgt,k,sel:!!over.sel});
    if(o.fmt!=='png'&&o.fmt!=='avi')setView('out');
  }catch(e){if(sinkF)await sinkF.settle().catch(()=>{});const left=sinkF&&sinkF.n?` Yazılan ${sinkF.n} kare "${dir.name}" klasöründe kaldı.`:'';if(e===0||job.stop)toast('İptal edildi.'+left);else{console.error(e);toast('Oluşturulamadı: '+(e.message||e.code||e)+'.'+left,true);}}
  finally{S.exp=null;$('prog').hidden=true;$('expB').classList.add('p');$('frB').disabled=false;onX();}
}
function dirDone(dir,g,n,bytes,sec){S.dir=dir;$('resD').hidden=false;$('dirB').textContent=n+' kare kaydedildi';$('dirH').textContent=`${dir.path||dir.label} · ${g.W}×${g.H} · ${fmtB(bytes)} · ${sec.toFixed(1).replace('.',',')} sn`;$('dirO').hidden=!dir.path;}
function setOut(r){if(S.out)URL.revokeObjectURL(S.out.url);S.out=r;$('res').hidden=!r;$('vOut').disabled=!r||r.fmt==='png'||r.fmt==='avi';if(!r){if(S.view==='out')setView('edit');return;}
  r.url=URL.createObjectURL(r.blob);const p=S.src.size?r.blob.size/S.src.size:0;$('resB').textContent=fmtB(r.blob.size);$('resH').textContent=`${r.w}×${r.h} · ${r.n} kare · ${r.sec.toFixed(1).replace('.',',')} sn sürdü${p?` · kaynağın ${p>=10?Math.round(p):p.toFixed(1).replace('.',',')} katı`:''}${r.miss?' · hedef boyuta inilemedi':''}`;}
function setView(v){S.view=v;$('vEdit').classList.toggle('on',v==='edit');$('vOut').classList.toggle('on',v==='out');$('stage').hidden=!S.src||v!=='edit';const h=$('outV');h.hidden=v!=='out';h.replaceChildren();
  if(v==='out'){stopPlay();const o=S.out,e=document.createElement(o.fmt==='mp4'?'video':'img');e.src=o.url;e.className='out chk';if(o.fmt==='mp4'){e.controls=e.loop=e.autoplay=e.muted=true;}else e.alt='Oluşturulan çıktı';h.append(e);}else if(S.src&&curIm)show();}
async function saveBlob(blob,name){
  if(NATIVE){try{const ext=name.split('.').pop();let p=await Neutralino.os.showSaveDialog('Kaydet',{defaultPath:name,filters:[{name:ext.toUpperCase(),extensions:[ext]}]});if(!p)return;if(!p.toLowerCase().endsWith('.'+ext))p+='.'+ext;
      const C=4194304;for(let o=0;o<blob.size;o+=C){const b=await blob.slice(o,o+C).arrayBuffer();o?await Neutralino.filesystem.appendBinaryFile(p,b):await Neutralino.filesystem.writeBinaryFile(p,b);if(blob.size>C)busy('Kaydediliyor…',Math.min(1,(o+C)/blob.size));}
      toast('Kaydedildi: '+p);}catch(e){toast('Kaydedilemedi: '+(e.message||e.code||e),true);}finally{busy(null);}return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
}
const baseName=()=>S.src.name.replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]/g,'_')||'cikti';
function saveOut(){if(S.out)saveBlob(S.out.blob,baseName()+(S.out.sel?'_secim':'')+(S.out.fmt==='png'?'_kareler.zip':'.'+S.out.fmt));}
async function saveFrame(i){if(!S.src)return;stopPlay();const s=i==null?S.seq:normSeq(),p=i??S.pos,jpg=i!=null&&X.imgf==='jpg',d=S.doc,g=geom(d),[c,x]=mk(g.W,g.H);
  try{await iterate([s[p]],im=>{render(x,im,d,g,info(s,p));if(jpg){x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,g.W,g.H);x.globalCompositeOperation='source-over';}});
    await saveBlob(await toBlob(c,jpg?'image/jpeg':'image/png',jpg?X.jpgq/100:undefined),`${baseName()}_kare_${String(p+1).padStart(4,'0')}.${jpg?'jpg':'png'}`);}catch(e){toast('Kare kaydedilemedi: '+(e.message||e),true);}}

/* ===== Bağlantılar ===== */
function pick(ac,cb,mult){const i=document.createElement('input');i.type='file';i.accept=ac;i.multiple=!!mult;i.id='pickF';i.hidden=true;i.onchange=()=>{if(i.files.length)cb(i.files);i.remove();};document.querySelectorAll('#pickF').forEach(e=>e.remove());document.body.append(i);i.click();}
const openAny=()=>pick('video/*,image/*,'+(FFX.source+'|'+VX.source+'|'+IX.source).match(/[a-z0-9-]{2,}/g).map(x=>'.'+x).join()+',.jpg,.tif,.png',openFiles,true);
document.querySelectorAll('[data-i]').forEach(e=>{e.insertAdjacentHTML('afterbegin',ic(e.dataset.i));});
$('open').onclick=$('eOpen').onclick=openAny;$('eRec').onclick=$('mRec').onclick=$('recStop').onclick=()=>{$('more').hidden=true;screenRec();};
$('moreB').onclick=e=>{e.stopPropagation();$('more').hidden=!$('more').hidden;};document.addEventListener('click',()=>$('more').hidden=true);$('mFrame').onclick=()=>saveFrame();$('mHelp').onclick=$('help').onclick=()=>$('dlg').showModal();$('dlgX').onclick=()=>$('dlg').close();
$('undo').onclick=()=>travel(S.hist,S.redo);$('redo').onclick=()=>travel(S.redo,S.hist);
$('play').onclick=togglePlay;$('prev').onclick=()=>go(S.pos-1);$('next').onclick=()=>go(S.pos+1);
$('rail').onclick=e=>{const b=e.target.closest('button');if(b)setTool(b.dataset.t);};
$('oQ').onchange=()=>A.qsize($('oQ').value);$('expB').onclick=()=>doExport();$('frB').onclick=()=>doExport({fmt:'png',dest:'dir',allf:true});$('dirO').onclick=()=>Neutralino.os.open(S.dir.path).catch(e=>toast('Klasör açılamadı: '+(e.message||e.code||e),true));$('save').onclick=saveOut;$('vEdit').onclick=()=>setView('edit');$('vOut').onclick=()=>S.out&&setView('out');
for(const k of['w','h']){const e=$(k==='w'?'oW':'oH');e.oninput=()=>outDim(k);e.onchange=()=>{outDim(k);commit();sync();};}
$('theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;store.set('tema',t);};
addEventListener('dragover',e=>{e.preventDefault();$('empty').classList.add('dg');});addEventListener('dragleave',e=>{if(!e.relatedTarget)$('empty').classList.remove('dg');});
addEventListener('drop',e=>{e.preventDefault();$('empty').classList.remove('dg');const f=e.dataTransfer.files;if(!f.length)return;if(S.src&&S.tool==='layer'&&f[0].type.startsWith('image/')&&f[0].type!=='image/gif')addImageLayer(f[0]);else openFiles(f);});
addEventListener('paste',e=>{const f=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));if(f)S.src?addImageLayer(f):loadImages([f]);});
addEventListener('keydown',e=>{
  if($('dlg').open)return;const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase(),t=e.target,txt=t.matches&&t.matches('textarea,input[type=text],input[type=number],select');
  if(c&&k==='o'){e.preventDefault();openAny();return;}if(c&&(k==='e'||k==='enter')){e.preventDefault();doExport();return;}if(c&&k==='s'){e.preventDefault();saveOut();return;}
  if(txt||!S.src)return;if(c&&k==='z'){e.preventDefault();e.shiftKey?travel(S.redo,S.hist):travel(S.hist,S.redo);}else if(c&&k==='y'){e.preventDefault();travel(S.redo,S.hist);}
  else if(c&&k==='d'&&S.sel&&S.tool==='layer'){e.preventDefault();A.ldup(S.sel);}else if(c)return;
  else if(k===' '){e.preventDefault();togglePlay();}else if(k==='arrowleft'||k==='arrowright'){if(t.type==='range')return;e.preventDefault();go(S.pos+(k==='arrowleft'?-1:1)*(e.shiftKey?10:1));}
  else if(k==='home')go(0);else if(k==='end')go(S.seq.length-1);else if(k==='i')A.in();else if(k==='o')A.out();else if(k==='?')$('dlg').showModal();
  else if(k==='delete'||k==='backspace'){if(S.tool==='layer'&&S.sel)A.ldel(S.sel);else if(S.tool==='frames'&&S.fsel.size)A.fdel();}
  else if(k==='escape'){S.sel=null;if(S.tool==='layer')layerList();overlay();}
});
addEventListener('keyup',e=>{if(e.key===' '&&e.target.tagName==='BUTTON')e.preventDefault();});
let rz;new ResizeObserver(()=>{if(!S.src)return;if(curIm&&!$('stage').hidden)paint(curIm);clearTimeout(rz);rz=setTimeout(strip,300);}).observe($('view'));
if(NATIVE)try{Neutralino.init();Neutralino.events.on('windowClose',()=>Neutralino.app.exit());}catch(e){}
onX();hist();setTool('src');
(window.requestIdleCallback||setTimeout)(()=>ffModule().catch(()=>{}));
