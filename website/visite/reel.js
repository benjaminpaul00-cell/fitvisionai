'use strict'
// Reproject adjacent exposures with Blender's camera velocities, including on reverse scroll.
function renderer(canvas,flow){
 const gl=canvas.getContext('webgl',{alpha:false,depth:false,antialias:false,preserveDrawingBuffer:true})
 if(!gl){
  const ctx=canvas.getContext('2d',{alpha:false})
  return (a,b,i,f)=>{ctx.globalAlpha=1;ctx.drawImage(a,0,0);if(f){ctx.globalAlpha=f;ctx.drawImage(b,0,0)}}
 }
 const prog=gl.createProgram()
 function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(prog,s)
 }
 shader(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}')
 shader(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec2 uv; uniform sampler2D a,b,motion;uniform float frame,f;
 vec2 offset(float i){
  vec2 point=(vec2(mod(i,15.),floor(i/15.))+clamp(uv,vec2(.0042,.0063),vec2(.9958,.9937)))/vec2(15.,13.);
  return (texture2D(motion,point).rg*255.-128.)/vec2(1680.,1120.);
 }
 void main(){
  vec2 s=offset(frame),t=offset(frame+1.);
  vec3 before=texture2D(a,uv-f*s).rgb;
  vec3 after=texture2D(b,uv+(1.-f)*t).rgb;
  gl_FragColor=vec4(mix(before,after,smoothstep(.0,1.,f)),1.);
 }`)
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
 gl.useProgram(prog)
 const loc=name=>gl.getUniformLocation(prog,name)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
 const p=gl.getAttribLocation(prog,'p')
 gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0)
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
 const upload=['a','b','motion'].map((name,i)=>{
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.uniform1i(loc(name),i)
  for(const prop of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,prop,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  let previous
  return img=>{
   if(previous===img)return
   previous=img;gl.activeTexture(gl.TEXTURE0+i)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
  }
 })
 upload[2](flow)
 const fi=loc('frame'),fraction=loc('f')
 return (a,b,i,f)=>{
  upload[0](a);upload[1](b)
  gl.uniform1f(fi,i);gl.uniform1f(fraction,f);gl.drawArrays(gl.TRIANGLES,0,3)
 }
}
function reel(canvas,onReady){
 const blobs=[],cache=new Map(),pending=new Set(),meter=document.querySelector('#buffer')
 let draw,head=0,last=-1,loaded=0
 const flow=new Image()
 flow.src='/visite/flow.webp'
 async function init(){
  try{await flow.decode();draw=renderer(canvas,flow)}
  catch(err){
   console.warn(err)
   const copy=canvas.cloneNode();canvas.replaceWith(copy);canvas=copy
   const c=canvas.getContext('2d')
   draw=(a,b,i,f)=>{c.globalAlpha=1;c.drawImage(a,0,0);c.globalAlpha=f;c.drawImage(b,0,0)}
  }
  last=-1;onReady()
 }
 init()
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null})
 canvas.addEventListener('webglcontextrestored',init)
 function request(i){
  if(!blobs[i]||pending.has(i)||cache.has(i))return
  pending.add(i)
  const decode=async()=>{
   if(window.createImageBitmap)try{return await createImageBitmap(blobs[i])}catch{}
   const img=new Image();img.src=URL.createObjectURL(blobs[i])
   try{await img.decode();return img}finally{URL.revokeObjectURL(img.src)}
  }
  decode().then(img=>{
   cache.set(i,img)
   if(cache.size>22){
    const far=[...cache.keys()].reduce((a,b)=>Math.abs(a-head)>Math.abs(b-head)?a:b)
    cache.get(far).close?.();cache.delete(far)
   }
   onReady()
  }).finally(()=>pending.delete(i))
 }
 const label=meter.textContent;let count=0,failed=false
 async function loader(){
  while(count<23){
   const batch=count++
   try{
    const response=await fetch('/visite/m'+batch+'.bin')
    if(!response.ok)throw Error(response.status)
    const data=await response.arrayBuffer(),view=new DataView(data)
    let j=batch*8
    for(let pos=0;pos<data.byteLength;){
     const size=view.getUint32(pos,true);pos+=4
     blobs[j++]=new Blob([data.slice(pos,pos+size)],{type:'image/webp'});pos+=size
    }
    while(blobs[loaded])loaded++
    if(failed)return;meter.hidden=loaded===181
    meter.textContent=label+' '+Math.round(100*loaded/181)+' %'
    onReady()
   }catch{
    failed=true;meter.hidden=false;meter.textContent=({fr:'Réessayer',es:'Reintentar'})[document.documentElement.lang.slice(0,2)]||'Retry';meter.onclick=()=>location.reload();return
   }
  }
 }
 loader();loader()
 return value=>{
  const x=clamp(value*10,0,180),i=Math.min(179,Math.floor(x)),d=x>=head?1:-1
  head=x
  request(i);request(i+1)
  for(let j=1;j<=6;j++){request(i+d*j);if(j<=3)request(i-d*j)}
  if(!draw||!cache.has(i)||!cache.has(i+1))return false
  if(x!==last){
   draw(cache.get(i),cache.get(i+1),i,x-i)
   last=x;canvas.style.opacity=1
  }
  return true
 }
}
