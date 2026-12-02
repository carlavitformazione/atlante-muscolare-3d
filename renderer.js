const frontRegions=[
 [0,[[53,238],[70,237],[85,248],[91,272],[78,282],[68,267],[58,260]]],
 [1,[[74,271],[92,268],[106,317],[97,337],[86,324],[78,303]]],
 [3,[[3,245],[39,242],[63,250],[69,268],[59,289],[48,303],[27,311],[13,305],[3,290]]],
 [4,[[0,304],[18,305],[31,312],[30,344],[26,377],[20,401],[0,416]]],
 [5,[[32,306],[52,293],[65,276],[68,308],[62,331],[57,355],[61,394],[47,397],[32,390],[27,376],[33,344]]],
 [9,[[47,409],[61,421],[65,464],[62,510],[48,554],[29,573],[18,565],[13,531],[12,497],[8,475],[25,455]]],
];
const backRegions=[
 [0,[[55,231],[73,232],[87,246],[92,267],[79,278],[69,266],[52,253]]],
 [2,[[73,268],[91,262],[105,306],[111,326],[100,336],[87,312]]],
 [6,[[0,174],[15,176],[18,200],[28,217],[55,229],[60,238],[49,254],[38,262],[26,276],[14,310],[0,335]]],
 [7,[[15,314],[24,290],[40,278],[54,274],[66,280],[65,312],[59,338],[57,365],[42,382],[24,397],[13,373]]],
 [8,[[4,397],[25,387],[43,383],[59,397],[65,423],[63,450],[51,475],[33,487],[14,478],[5,458]]],
 [10,[[28,482],[50,465],[60,462],[62,488],[54,535],[46,562],[35,576],[27,563],[24,536],[24,511]]],
 [11,[[17,594],[31,583],[48,592],[51,615],[47,646],[39,670],[32,681],[22,675],[16,655],[15,630]]],
];
function inside(x,y,polygon){
 let found=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const [a,b]=polygon[i],[c,d]=polygon[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)found=!found;
 }
 return found;
}
function decode(buffer){
 const header=new DataView(buffer);
 const size=header.getUint32(12,true),start=28+size;
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,size)));
 const read=(i,Class)=>{
  const v=json.bufferViews[i];
  return new Class(buffer,start+(v.byteOffset||0),v.byteLength/4);
 };
 const xyz=read(0,Float32Array),color=read(2,Float32Array),index=read(3,Uint32Array);
 const bins=Array.from({length:13},()=>[]);
 const bounds=Array.from({length:13},()=>({min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}));
 for(let j=0;j<index.length;j+=3){
  const a=index[j]*3,b=index[j+1]*3,c=index[j+2]*3;
  const x=(xyz[a]+xyz[b]+xyz[c])/3,y=(xyz[a+1]+xyz[b+1]+xyz[c+1])/3,z=(xyz[a+2]+xyz[b+2]+xyz[c+2])/3;
  const row=748-y*640/1.72;
  const back=z < (row>390&&row<550?-.012:0);
  const region=(back?backRegions:frontRegions).find(([,points])=>inside(Math.abs(x*640/1.72),row,points));
  const k=region?region[0]+1:0;
  bins[k].push(index[j],index[j+1],index[j+2]);
  if(k)for(const v of [a,b,c])for(let t=0;t<3;t++){
   bounds[k].min[t]=Math.min(bounds[k].min[t],xyz[v+t]);
   bounds[k].max[t]=Math.max(bounds[k].max[t],xyz[v+t]);
  }
 }
 if(bins.some(bin=>!bin.length))throw Error('Zone muscolari mancanti');
 return {xyz,color,bins,bounds};
}
function renderer(canvas,mesh){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
 if(!gl)return softwareRenderer(canvas,mesh);
 const vertex=`#version 300 es
 in vec3 point;in vec3 color;out vec3 rgb;
 uniform vec2 angle,scale;uniform vec3 center;
 void main(){
  vec3 p=point-center;float c=cos(angle.x),s=sin(angle.x);
  vec3 q=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);
  c=cos(angle.y);s=sin(angle.y);vec3 r=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);
  gl_Position=vec4(r.xy*scale,-r.z*.55,1.);rgb=color;
 }`;
 const fragment=`#version 300 es
 precision highp float;in vec3 rgb;out vec4 result;uniform int mode;uniform float marker;
 void main(){
  vec3 base=pow(max(rgb,vec3(0.)),vec3(1./2.2));
  if(mode==3){result=vec4(marker/255.,0.,0.,1.);return;}
  if(mode==1)base=vec3(.04,.40,.82)*(.57+.65*max(base.r,max(base.g,base.b)));
  if(mode==2)base=mix(base,vec3(.81,.85,.89),.80);
  result=vec4(base,1.);
 }`;
 function shader(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
 }
 const prog=gl.createProgram();
 gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const locations=Object.fromEntries(['angle','scale','center','mode','marker'].map(n=>[n,gl.getUniformLocation(prog,n)]));
 for(const [name,data] of [['point',mesh.xyz],['color',mesh.color]]){
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
 }
 const elements=mesh.bins.map(bin=>{
  const b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,Uint32Array.from(bin),gl.STATIC_DRAW);return b;
 });
 gl.enable(gl.DEPTH_TEST);
 const framebuffer=gl.createFramebuffer(),pickTexture=gl.createTexture(),depth=gl.createRenderbuffer();
 let pickWidth=0,pickHeight=0;
 function draw(state,{highlight=-1,solo=false,mini=false,picking=false}={}){
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const ratio=Math.min(devicePixelRatio||1,2),w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.bindFramebuffer(gl.FRAMEBUFFER,picking?framebuffer:null);
  if(picking&&(pickWidth!==w||pickHeight!==h)){
   pickWidth=w;pickHeight=h;gl.bindTexture(gl.TEXTURE_2D,pickTexture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,pickTexture,0);
   gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
  }
  let center=[0,.86,0],height=1.89,width=.82;
  if(mini){
   const {min,max}=mesh.bounds[highlight+1];
   center=min.map((v,i)=>(v+max[i])/2);
   width=Math.hypot(max[0]-min[0],max[2]-min[2])*1.15;
   height=Math.max((max[1]-min[1])*1.25,width*.50);
  }
  const s=Math.min(2/height,2*w/(h*width))*state.zoom;
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(locations.angle,state.yaw,state.pitch);
  gl.uniform2f(locations.scale,s*h/w,s);gl.uniform3fv(locations.center,center);
  elements.forEach((element,k)=>{
   const chosen=k===highlight+1&&highlight>=0;
   if(solo&&!chosen)return;
   gl.uniform1i(locations.mode,picking?3:chosen?1:highlight>=0?2:0);
   gl.uniform1f(locations.marker,k);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,element);
   gl.drawElements(gl.TRIANGLES,mesh.bins[k].length,gl.UNSIGNED_INT,0);
  });
 }
 function pick(state,x,y,options){
  draw(state,{...options,picking:true});
  const rect=canvas.getBoundingClientRect(),data=new Uint8Array(4);
  const u=Math.floor((x-rect.left)*canvas.width/rect.width),v=canvas.height-1-Math.floor((y-rect.top)*canvas.height/rect.height);
  if(u>=0&&v>=0&&u<canvas.width&&v<canvas.height)gl.readPixels(u,v,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return data[0]-1;
 }
 return {draw,pick};
}
function softwareRenderer(canvas,mesh){
 const ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw Error('Canvas non disponibile');
 const px=new Float32Array(mesh.xyz.length/3),py=px.slice(),pz=px.slice();
 const colors=Uint8Array.from(mesh.color,c=>Math.round(255*Math.pow(Math.max(c,0),1/2.2)));
 let image,depth,ids,last='';
 function draw(state,{highlight=-1,solo=false,mini=false}={}){
  const rect=canvas.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const ratio=Math.min(1,600/rect.height,620/rect.width);
  const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);
  const key=[w,h,state.yaw,state.pitch,state.zoom,highlight,solo,mini].join('/');
  if(key===last)return;
  last=key;
  if(!image||canvas.width!==w||canvas.height!==h){
   canvas.width=w;canvas.height=h;image=ctx.createImageData(w,h);
   depth=new Float32Array(w*h);ids=new Uint8Array(w*h);
  }
  const pixels=image.data;pixels.fill(0);depth.fill(-Infinity);ids.fill(0);
  let center=[0,.86,0],height=1.89,width=.82;
  if(mini){
   const {min,max}=mesh.bounds[highlight+1];
   center=min.map((v,i)=>(v+max[i])/2);
   width=Math.hypot(max[0]-min[0],max[2]-min[2])*1.15;
   height=Math.max((max[1]-min[1])*1.25,width*.50);
  }
  const scale=Math.min(h/height,w/width)*state.zoom;
  const cy=Math.cos(state.yaw),sy=Math.sin(state.yaw),cp=Math.cos(state.pitch),sp=Math.sin(state.pitch);
  for(let i=0,v=0;i<px.length;i++,v+=3){
   const x=mesh.xyz[v]-center[0],y=mesh.xyz[v+1]-center[1],z=mesh.xyz[v+2]-center[2];
   const q=sy*x+cy*z;
   px[i]=w/2+(cy*x-sy*z)*scale;py[i]=h/2-(cp*y-sp*q)*scale;pz[i]=sp*y+cp*q;
  }
  for(let k=0;k<mesh.bins.length;k++){
   const chosen=highlight>=0&&k===highlight+1;
   if(solo&&!chosen)continue;
   const fade=highlight>=0&&!chosen,tri=mesh.bins[k];
   for(let i=0;i<tri.length;i+=3){
    const a=tri[i],b=tri[i+1],c=tri[i+2];
    const ax=px[a],ay=py[a],bx=px[b],by=py[b],cx=px[c],cy=py[c];
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(det)<.01)continue;
    const left=Math.max(0,Math.floor(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
    const top=Math.max(0,Math.floor(Math.min(ay,by,cy))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
    const au=(by-cy)/det,av=(cx-bx)/det,bu=(cy-ay)/det,bv=(ax-cx)/det;
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
     const dx=x+.5-cx,dy=y+.5-cy,u=au*dx+av*dy,v=bu*dx+bv*dy,t=1-u-v;
     if(u<0||v<0||t<0)continue;
     const pixel=y*w+x,z=pz[a]*u+pz[b]*v+pz[c]*t;
     if(z<=depth[pixel])continue;
     depth[pixel]=z;ids[pixel]=k;
     const off=pixel*4;
     const r=colors[3*a]*u+colors[3*b]*v+colors[3*c]*t;
     const g=colors[3*a+1]*u+colors[3*b+1]*v+colors[3*c+1]*t;
     const bColor=colors[3*a+2]*u+colors[3*b+2]*v+colors[3*c+2]*t;
     const light=.57+.65*Math.max(r,g,bColor)/255;
     pixels[off]=chosen?10*light:fade?165+r*.2:r;
     pixels[off+1]=chosen?102*light:fade?174+g*.2:g;
     pixels[off+2]=chosen?209*light:fade?182+bColor*.2:bColor;
     pixels[off+3]=255;
    }
   }
  }
  ctx.putImageData(image,0,0);
 }
 function pick(state,x,y,options){
  draw(state,options);
  const r=canvas.getBoundingClientRect();
  const a=Math.floor((x-r.left)*canvas.width/r.width),b=Math.floor((y-r.top)*canvas.height/r.height);
  return a>=0&&a<canvas.width&&b>=0&&b<canvas.height?ids[b*canvas.width+a]-1:-1;
 }
 return {draw,pick};
}
function zoom(state,factor){state.zoom=Math.max(.75,Math.min(3.6,state.zoom*factor));}
function gestures(canvas,state,tap){
 const points=new Map();let start=null,moved=false;
 const distance=()=>{const [a,b]=points.values();return Math.hypot(a.x-b.x,a.y-b.y);};
 function rotate(dx,dy){
  state.goal=null;state.yaw+=dx;state.pitch=Math.min(.95,Math.max(-.95,state.pitch+dy));
  if(state===view)syncViews(state.yaw);
 }
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===1){start={x:e.clientX,y:e.clientY};moved=false;}else moved=true;
 });
 canvas.addEventListener('pointermove',e=>{
  const prev=points.get(e.pointerId);if(!prev)return;
  const old=points.size===2?distance():0;
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(old){zoom(state,distance()/old);return;}
  if(points.size!==1)return;
  if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5)return;
  moved=true;rotate((e.clientX-prev.x)*.012,(e.clientY-prev.y)*.009);
 });
 canvas.addEventListener('pointerup',e=>{
  if(!points.has(e.pointerId))return;
  points.delete(e.pointerId);
  if(!moved&&points.size===0)tap?.(e.clientX,e.clientY);
 });
 canvas.addEventListener('pointercancel',e=>{points.delete(e.pointerId);moved=true;});
 canvas.addEventListener('lostpointercapture',e=>points.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(state,Math.exp(-e.deltaY*.0012));},{passive:false});
 canvas.addEventListener('keydown',e=>{
  const keys={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.15],ArrowDown:[0,.15]};
  if(keys[e.key]){e.preventDefault();rotate(...keys[e.key]);}
  if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(state,e.key==='-'?1/1.2:1.2);}
 });
 return ()=>points.size>0;
}
async function initialize(){
 try{
  const response=await fetch('modello.glb');if(!response.ok)throw Error('Modello non disponibile');
  const mesh=decode(await response.arrayBuffer()),whole=renderer($('body'),mesh),part=renderer($('mini'),mesh);
  const holding=gestures($('mini'),detail);
  gestures($('body'),view,(x,y)=>{
   const k=whole.pick(view,x,y,{highlight:viewed,solo:!quiz&&$('solo').checked});
   if(quiz)gameAnswer(k);else if(k>=0)choose(k);
  });
  const canvas=$('body');
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();location.reload();},{once:true});
  $('overlay').hidden=true;$('game').disabled=false;ready=true;
  let previous=0;
  function loop(now){
   const dt=Math.min(.06,(now-previous)/1000);previous=now;
   if(view.goal!==null){
    const difference=Math.atan2(Math.sin(view.goal-view.yaw),Math.cos(view.goal-view.yaw));
    if(Math.abs(difference)<.01){view.yaw=view.goal;view.goal=null;}else view.yaw+=difference*Math.min(1,dt*11);
   }
   const flashed=now<flashUntil&&(reduced||Math.floor(now/300)%2===0);
   whole.draw(view,{highlight:flashed?flashing:viewed,solo:!quiz&&$('solo').checked&&viewed>=0});
   if(selected>=0&&!quiz){
    if(automatic&&!holding())detail.yaw+=dt*.85;
    part.draw(detail,{highlight:selected,solo:true,mini:true});
   }
   requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
 }catch(error){$('overlay').textContent='Il modello 3D non si è aperto. Puoi usare le schede dall’elenco.';console.error(error);}
}
initialize();
