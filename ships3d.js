// Hybrid 3D ships: raw WebGL overlay synced to the 2D ocean canvas.
// Geometry groups: base + m0..m4 (fore->aft), so fallen masts just don't draw.
(function(){
let data=null, loading=false, gl=null, prog=null, overlay=null;
let geomCache={}, texCache={}; const ctxCaches=new WeakMap();
function useCtx(c){ if(!ctxCaches.has(c)) ctxCaches.set(c,{g:{},t:{}}); const cc=ctxCaches.get(c); geomCache=cc.g; texCache=cc.t; }
function b64buf(s){ const bin=atob(s), u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i); return u.buffer; }
function load(cb){
  if(data){ cb&&cb(); return; }
  if(loading) return; loading=true;
  const s=document.createElement('script'); s.src='ships3d-data.js?v=20270102z';
  s.onload=()=>{ const s2=document.createElement('script'); s2.src='ships3d-rv-data.js?v=20270102z';
    s2.onload=s2.onerror=()=>{ data=window.SHIPS3D; cb&&cb(); if(window.draw) draw(); };
    document.head.appendChild(s2); };
  document.head.appendChild(s);
}
function initGL(cv){
  const g=cv.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!g) return null;
  const vs=`attribute vec3 p; attribute vec2 uv; uniform mat4 m; varying vec2 v;
    void main(){ v=uv; gl_Position=m*vec4(p,1.0); }`;
  const fs=`precision mediump float; uniform sampler2D t; uniform float a; varying vec2 v;
    void main(){ vec4 c=texture2D(t,v); gl_FragColor=vec4(c.rgb,c.a*a); }`;
  function sh(type,src){ const s=g.createShader(type); g.shaderSource(s,src); g.compileShader(s); return s; }
  const pr=g.createProgram();
  g.attachShader(pr,sh(g.VERTEX_SHADER,vs)); g.attachShader(pr,sh(g.FRAGMENT_SHADER,fs));
  g.linkProgram(pr); g.useProgram(pr);
  g.enable(g.DEPTH_TEST); g.depthFunc(g.LESS); g.clearDepth(1); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
  return {g,pr,loc:{p:g.getAttribLocation(pr,'p'),uv:g.getAttribLocation(pr,'uv'),
    m:g.getUniformLocation(pr,'m'),t:g.getUniformLocation(pr,'t'),a:g.getUniformLocation(pr,'a')}};
}
function geom(type){
  if(geomCache[type]) return geomCache[type];
  const d=data.geom[type], g=gl.g;
  function buf(arr){ const b=g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER,b);
    g.bufferData(g.ARRAY_BUFFER,arr,g.STATIC_DRAW); return b; }
  const pos=new Float32Array(b64buf(d.pos)), uv=new Float32Array(b64buf(d.uv));
  const groups={};
  for(const k in d.groups){
    const idx=new Uint32Array(b64buf(d.groups[k]));
    const b=g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,b);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER,idx,g.STATIC_DRAW);
    groups[k]={buf:b,count:idx.length};
  }
  return geomCache[type]={pos:buf(pos),uv:buf(uv),groups,center:d.center,ext:d.ext};
}
function tex(id){
  if(texCache[id]) return texCache[id];
  const g=gl.g, t=g.createTexture(), img=new Image();
  const entry={t,ready:false}; texCache[id]=entry;
  img.onload=()=>{ g.bindTexture(g.TEXTURE_2D,t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
    entry.ready=true; if(window.draw) draw(); };
  img.src=data.atlases[id];
  return texCache[id];
}
// column-major mat4 helpers
function mul(a,b){ const o=new Float32Array(16);
  for(let c=0;c<4;c++) for(let r=0;r<4;r++){
    let s=0; for(let k=0;k<4;k++) s+=a[k*4+r]*b[c*4+k]; o[c*4+r]=s; } return o; }
const I=()=>new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
function trans(x,y,z){ const m=I(); m[12]=x;m[13]=y;m[14]=z; return m; }
function scale(s){ const m=I(); m[0]=s;m[5]=s;m[10]=s; return m; }
function rotX(a){ const m=I(),c=Math.cos(a),s=Math.sin(a); m[5]=c;m[6]=s;m[9]=-s;m[10]=c; return m; }
function rotZ(a){ const m=I(),c=Math.cos(a),s=Math.sin(a); m[0]=c;m[1]=s;m[4]=-s;m[5]=c; return m; }
function ortho(w,h){ const m=I(); m[0]=2/w;m[5]=-2/h;m[10]=-0.001;m[12]=-1;m[13]=1; return m; }

function drawShipGL(id,mastsUp,matrix,alpha,skipBase){
  const type=data.types[id]; if(!type) return false;
  const gm=geom(type), tx=tex(id); if(!tx.ready) return false;
  const g=gl.g;
  g.bindBuffer(g.ARRAY_BUFFER,gm.pos); g.enableVertexAttribArray(gl.loc.p);
  g.vertexAttribPointer(gl.loc.p,3,g.FLOAT,false,0,0);
  g.bindBuffer(g.ARRAY_BUFFER,gm.uv); g.enableVertexAttribArray(gl.loc.uv);
  g.vertexAttribPointer(gl.loc.uv,2,g.FLOAT,false,0,0);
  g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D,tx.t);
  g.uniform1i(gl.loc.t,0); g.uniform1f(gl.loc.a,alpha);
  const m=mul(matrix,mul(trans(-gm.center[0],-gm.center[1],-gm.center[2]),I()));
  g.uniformMatrix4fv(gl.loc.m,false,m);
  const drawGroup=k=>{ const gr=gm.groups[k]; if(!gr) return;
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,gr.buf);
    g.drawElements(g.TRIANGLES,gr.count,g.UNSIGNED_INT,0); };
  if(!skipBase) drawGroup('base');
  mastsUp.forEach((up,i)=>{ if(up) drawGroup('m'+i); });
  return true;
}
window.Ships3D={
  get ready(){ return !!data; },
  load,
  // ships: [{id,x,y,heading,len,mastsUp,alpha}] in world coords
  drawOcean(oceanCanvas,cam,ships){
    load(); if(!data) return false;
    if(!overlay){
      overlay=document.createElement('canvas');
      overlay.style.cssText='position:absolute;inset:0;pointer-events:none;';
      oceanCanvas.parentElement.style.position='relative';
      oceanCanvas.parentElement.appendChild(overlay);
      gl=initGL(overlay); if(!gl) return false; useCtx(gl);
      gl.g.getExtension('OES_element_index_uint');
    }
    const w=oceanCanvas.clientWidth,h=oceanCanvas.clientHeight;
    const DPR=Math.min(devicePixelRatio||1,1.5);
    if(overlay.width!==Math.round(w*DPR)){ overlay.width=w*DPR; overlay.height=h*DPR;
      overlay.style.width=w+'px'; overlay.style.height=h+'px'; }
    const g=gl.g; g.viewport(0,0,overlay.width,overlay.height);
    g.clearColor(0,0,0,0); g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    let ok=true;
    for(const s of ships){
      const _f=cam.flip?-1:1; const sx=w/2+_f*(s.x-cam.x)*cam.scale, sy=h/2+_f*(s.y-cam.y)*cam.scale;
      const gm=data.geom[data.types[s.id]]; if(!gm){ ok=false; continue; }
      const sc=(s.len*1.3*cam.scale)/gm.ext*DPR;
      // camera tilt in screen space: ocean plane foreshortened, masts lean up-screen
      const T=40*Math.PI/180, cT=Math.cos(T), sT=Math.sin(T);
      const _hd=s.heading+(cam.flip?Math.PI:0); const ch=Math.cos(_hd), sh=Math.sin(_hd);
      // basis columns: bow x, width y, up z -> screen px (x right, y down), depth z
      const basis=new Float32Array([
        ch*sc, sh*cT*sc, -sh*sT*sc, 0,
        -sh*sc, ch*cT*sc, -ch*sT*sc, 0,
        0, -sT*sc, cT*sc, 0,
        sx*DPR, sy*DPR, 0, 1]);
      let m=mul(ortho(overlay.width,overlay.height),basis);
      if(!drawShipGL(s.id,s.mastsUp,m,s.alpha)) ok=false;
    }
    return ok;
  },
  // builder preview: one ship, drag to rotate
  preview(cv,id,mastsUp,highlight){
    load(); if(!data){ setTimeout(()=>this.preview(cv,id,mastsUp,highlight),300); return; }
    if(!cv._gl){ cv._gl=initGL(cv); cv._az=-0.6; cv._el=-0.9;
      let drag=null;
      cv.addEventListener('pointerdown',e=>{ drag={x:e.clientX,y:e.clientY}; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove',e=>{ if(!drag) return;
        cv._az+=(e.clientX-drag.x)*0.01; cv._el+=(e.clientY-drag.y)*0.01;
        cv._el=Math.max(-1.5,Math.min(-0.1,cv._el)); drag={x:e.clientX,y:e.clientY};
        this.preview(cv,cv._id); });
      cv.addEventListener('pointerup',()=>drag=null);
    }
    cv._id=id;
    const saveGl=gl; gl=cv._gl; useCtx(gl); gl.g.getExtension('OES_element_index_uint');
    const DPR=Math.min(devicePixelRatio||1,2);
    const w=cv.clientWidth||300,h=cv.clientHeight||220;
    cv.width=w*DPR; cv.height=h*DPR;
    const g=gl.g; g.viewport(0,0,cv.width,cv.height);
    g.clearColor(0,0,0,0); g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    const gm=data.geom[data.types[id]];
    const sc=(Math.min(w,h)*0.92*DPR*(cv._zoom||1))/gm.ext;
    let m=ortho(cv.width,cv.height);
    m=mul(m,trans(cv.width/2,cv.height/2,0));
    const flip=I(); flip[0]=-1; flip[5]=-1; m=mul(m,flip);
    m=mul(m,scale(sc));
    m=mul(m,rotX(cv._el));
    m=mul(m,rotZ(cv._az));
    const masts={one_mast:1,two_mast:2,three_mast:3,three_large:3,four_mast:4,five_mast:5,
      schooner_2:2,schooner_3:3,schooner_4:4,blockade_runner:2,galley_2:2,galley_3:3}[data.types[id]]
      || Object.keys(gm.groups||{}).filter(k=>/^m\d+$/.test(k)).length || 1;
    const drawn=drawShipGL(id,mastsUp||Array(masts).fill(true),m,1);
    if(!drawn) setTimeout(()=>this.preview(cv,id,mastsUp,highlight),250);
    if(highlight!=null){ const only=Array(masts).fill(false); only[highlight]=true;
      const big=mul(m,scale(1.22)); drawShipGL(id,only,big,1,true); drawShipGL(id,only,mul(m,scale(1.1)),0.55,true); }
    gl=saveGl; if(gl) useCtx(gl);
    return drawn;
  }
};
})();
