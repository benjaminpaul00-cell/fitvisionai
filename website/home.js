const screenImage=document.querySelector('.screens img');
document.querySelectorAll('.features details').forEach((el,i)=>el.addEventListener('toggle',()=>{
 if(el.open){
  screenImage.src='/'+['06','03','08','01'][i]+'.webp';
  screenImage.alt=el.querySelector('summary').textContent.slice(4);
 }
}));
function showModel(T){
 const host=document.querySelector('#scene'),zoom=document.querySelector('#zoom'),pause=document.querySelector('#pause')
 if(!T)return
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 const world=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,40),phone=new T.Group()
 cam.position.z=10;world.add(phone)
 const studio=document.createElement('canvas');studio.width=512;studio.height=256
 const ctx=studio.getContext('2d')
 ctx.fillStyle='#252930';ctx.fillRect(0,0,512,256)
 for(const [x,y,w,h,c] of [[0,10,512,25,'white'],[50,45,26,170,'#daff64'],[130,70,65,130,'#eefaff'],[325,30,18,201,'white'],[435,89,55,125,'#cbff46']]){
 ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 const env=new T.CanvasTexture(studio);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;world.environment=env
 function light(color,n,x,y,z){const l=new T.DirectionalLight(color,n);l.position.set(x,y,z);world.add(l)}
 light(0xd2ff44,7,3,1,-2);light(0xdeefff,4,-4,3,1);light(0xbafa40,4,-3,-2,-1)
 const metal=new T.MeshStandardMaterial({color:0x969ca1,metalness:.95,roughness:.21,envMapIntensity:2})
 const black=new T.MeshPhysicalMaterial({color:0x060709,roughness:.24,clearcoat:.7,metalness:.6})
 function plate(w,h,r,d,z,m,x=0,y=0){
 const a=w/2,b=h/2,s=new T.Shape()
 s.moveTo(a-r,b);s.lineTo(-a+r,b);s.absarc(-a+r,b-r,r,Math.PI/2,Math.PI);s.absarc(-a+r,-b+r,r,Math.PI,1.5*Math.PI);s.absarc(a-r,-b+r,r,1.5*Math.PI,2*Math.PI);s.absarc(a-r,b-r,r,0,Math.PI/2)
 const bevel=Math.min(.034,d*.25)
 const g=d?new T.ExtrudeGeometry(s,{depth:d,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:12}):new T.ShapeGeometry(s,16)
 if(!d){let {position:p,uv}=g.attributes;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5)}
 const obj=new T.Mesh(g,m);obj.position.set(x,y,z);phone.add(obj);return obj}
 plate(2.08,4.42,.26,.22,-.14,metal)
 plate(2.048,4.39,.243,.054,.106,black)
 for(const [y,h] of [[.87,.61],[.02,.36]])plate(.065,h,.031,.072,-.06,metal,1.077,y)
 const tex=new T.TextureLoader().load('/screen.webp',start)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 plate(1.972,4.273,.205,0,.177,new T.MeshBasicMaterial({map:tex}))
 plate(1.98,4.28,.21,0,.18,new T.MeshPhysicalMaterial({transparent:true,opacity:.041,roughness:.1,clearcoat:1}))
 plate(.077,.077,.038,0,.184,black,0,2.026)
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 let stopped=still,macro=false,drag=null,angle=0,t=0,last=0,raf=0
 const state=[still?1:.7,still?-.34:-1,0],vel=[0,0,0]
 function draw(now){
 raf=0;const dt=Math.min(.032,(now-last)/1000);last=now
 if(!stopped)t+=dt
 const targets=[1,macro?0:-.34+angle,macro?1:0]
 let active=false
 targets.forEach((goal,i)=>{
 let e=goal-state[i];vel[i]+=(155*e-18*vel[i])*dt
 if(stopped||Math.abs(e)+Math.abs(vel[i])<.0002){state[i]=goal;vel[i]=0}
 else{state[i]+=vel[i]*dt;active=true}})
 const [scale,y,k]=state
 phone.rotation.set(.065*(1-k),y+.052*Math.sin(t)*(1-k),(-.156+.018*Math.sin(t*.8))*(1-k))
 phone.scale.setScalar(scale+1.19*k)
 phone.position.y=.065*Math.sin(t*1.5)*(1-k)-1.6*k
 renderer.render(world,cam)
 if(active||(!stopped&&!macro))tick()}
 function tick(){if(!raf)raf=requestAnimationFrame(draw)}
 function start(){
 host.append(renderer.domElement);host.style.background='none';document.querySelector('#controls').hidden=false
 new ResizeObserver(()=>{const w=Math.min(1600,host.clientWidth*Math.min(devicePixelRatio,2));renderer.setSize(w,w,false);tick()}).observe(host)
 tick()}
 function toggle(){macro=!macro;angle=0;zoom.textContent=macro?'−':'+';zoom.setAttribute('aria-pressed',macro);tick()}
 zoom.onclick=toggle
 function label(){pause.textContent=stopped?'▷':'Ⅱ';pause.setAttribute('aria-label',({fr:['Pause','Reprendre'],es:['Pausa','Reanudar']}[document.documentElement.lang.slice(0,2)]||['Pause','Resume'])[+stopped])}
 label();pause.onclick=()=>{stopped=!stopped;label();tick()}
 host.onpointerdown=e=>{drag=e.clientX;host.setPointerCapture(e.pointerId)}
 host.onpointermove=e=>{if(drag!==null&&!macro){angle=T.MathUtils.clamp((e.clientX-drag)*.009,-.87,1.55);tick()}}
 host.onpointerup=e=>{if(drag!==null&&Math.abs(e.clientX-drag)<6)toggle();drag=null;angle=0;tick()}
 host.onpointercancel=()=>{drag=null;angle=0;tick()}
 host.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle()}if(e.key==='ArrowRight'||e.key==='ArrowLeft'){angle=T.MathUtils.clamp(angle+(e.key==='ArrowRight'?.25:-.25),-.87,1.55);tick()}}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&macro)toggle()})
}
try{showModel(window.THREE)}catch(error){console.warn(error)}
function openFeature(){
 const item=document.getElementById(location.hash.slice(1));
 if(item?.tagName==='DETAILS')item.open=true
}
window.addEventListener('hashchange',openFeature);openFeature();
