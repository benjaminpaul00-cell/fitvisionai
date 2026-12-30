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
 let renderer;try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}catch{host.classList.add("flat")}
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
 const lang=({fr:1,es:2})[document.documentElement.lang.slice(0,2)]||0
 const L=(...s)=>s[lang],tabs=[L('Home','Accueil','Inicio'),'Nutrition',L('Workout','Séance','Rutina')]
 if(lang===2)tabs[1]='Nutrición'
 const panel=document.createElement('canvas');panel.width=720;panel.height=1560
 const c=panel.getContext('2d');c.scale(2,2)
 const tex=new T.CanvasTexture(panel)
 const workout=new Image(),food=new Image(),logo=new Image()
 let page=2,water=750,sets=0,hold=0,next=performance.now()+4100,dirty=true,elapsed=0,previous='',slide=0
 const ink='#112e3c',green='#007962'
 function box(x,y,w,h,col,r=19){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function txt(s,x,y,size=18,color=ink,align='left'){c.fillStyle=color;c.font='bold '+size+'px Arial';c.textAlign=align;c.fillText(s,x,y,345-x+(align==='center'?x:0))}
 function photo(img,x,y,w,h){if(!img.naturalWidth)return;c.save();c.beginPath();c.roundRect(x,y,w,h,14);c.clip();c.drawImage(img,x,y,w,h);c.restore()}
 function go(i,manual=false){
 if(manual)hold=performance.now()+12000
 next=performance.now()+4100;slide=stopped?0:1;page=i;dirty=true;tick()}
 function paint(now,dt){
 if(!stopped&&drag===null&&now>=Math.max(hold,next)&&!macro)go((page+1)%3)
 if(!stopped&&page===2&&sets<3)elapsed+=dt
 const sec=Math.floor(elapsed),key=[page,water,sets,sec].join('-')
 if(!dirty&&key===previous&&!slide)return
 previous=key;dirty=false
 const grad=c.createLinearGradient(0,0,280,760);grad.addColorStop(0,'#dffbe5');grad.addColorStop(1,'#c8f1fa')
 box(0,0,360,780,grad,0);txt('9:41',22,26,14);box(302,16,30,11,ink,4)
 photo(logo,17,47,34,34);txt('FitVision AI',59,72,21,green)
 c.save();c.translate(0,slide*45);c.globalAlpha=1-.7*slide;slide=Math.max(0,slide-dt*3.7);dirty=slide===0&&c.globalAlpha<1
 txt([L('Today',"Aujourd’hui",'Hoy'),tabs[1],L('Your workout','Ta séance','Tu rutina')][page],18,126,31)
 if(page===2){
 photo(workout,18,147,324,216)
 txt(L('3/4  Sit-up','3/4  Redressement assis','3/4  Abdominales'),18,403,24)
 box(16,428,328,139,'#ffffffdf')
 txt('00:'+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'),180,495,46,ink,'center')
 txt(sets+L(' of 3 sets',' sur 3 séries',' de 3 series'),180,536,20,green,'center')
 }else{
 box(16,149,328,193,'#ffffffec')
 txt('1 260 kcal',33,200,32)
 box(33,221,294,9,'#dfefeb');box(33,221,182,9,green)
 ;[L('Protein','Protéines','Proteínas'),L('Carbs','Glucides','Carbos'),L('Fat','Lipides','Grasas')].forEach((v,i)=>{txt(v,79+101*i,268,16,ink,'center');txt([67,147,45][i]+' g',79+101*i,305,23,green,'center')})
 if(page===1){photo(food,18,365,324,141);txt(L('Apple oatmeal','Gruau aux pommes','Avena con manzana'),18,547,23)}
 else{box(16,365,328,202,'#ffffffdf');txt(L('Hydration','Hydratation','Hidratación'),34,410,22);txt(water+' ml',34,470,39,green)
 for(let i=0;i<8;i++)box(33+i*37,500,30,37,i<water/250?'#1bb8d5':'#dceff2',8)}
 }
 box(16,591,328,65,green,32)
 txt([L('Water','Eau','Agua')+'  +250 ml',L('Start workout','Lancer la séance','Iniciar rutina'),sets===3?L('Restart','Recommencer','Reiniciar'):L('Complete set','Valider la série','Completar serie')][page],180,631,21,'white','center')
 c.restore()
 box(0,685,360,95,'#fff',0)
 tabs.forEach((s,i)=>{if(i===page)box(5+i*120,698,110,54,'#c8f6e7',27);txt(s,60+i*120,731,17,i===page?green:ink,'center')})
 box(127,766,106,5,ink,3);tex.needsUpdate=true;host.dataset.page=page
 }
 function tap(e){
 const rect=host.getBoundingClientRect(),ray=new T.Raycaster()
 ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},cam)
 const r=panel.getBoundingClientRect()
 const uv=renderer?ray.intersectObject(display)[0]?.uv:{x:(e.clientX-r.left)/r.width,y:1-(e.clientY-r.top)/r.height}
 if(uv&&(uv.x<0||uv.x>=1||uv.y<0||uv.y>1))return toggle()
 if(!uv)return toggle()
 const row=780*(1-uv.y)
 if(row>678)go(Math.min(2,Math.floor(uv.x*3)),true)
 else if(row>578){
 if(page===1)go(2,true)
 else{hold=performance.now()+12000;if(page===0)water+=250;else{sets=(sets+1)%4;elapsed=0}tick()}
 }else go((page+1)%3,true)
 }

 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()||1)
 const display=plate(1.972,4.273,.205,0,.177,new T.MeshBasicMaterial({map:tex}))
 plate(1.98,4.28,.21,0,.18,new T.MeshPhysicalMaterial({transparent:true,opacity:.041,roughness:.1,clearcoat:1}))
 plate(.077,.077,.038,0,.184,black,0,2.026)
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 let stopped=still,macro=false,drag=null,angle=0,t=0,last=0,raf=0
 const state=[still?1:.7,still?-.34:-1,0],vel=[0,0,0]
 function draw(now){
 raf=0;const dt=Math.min(.05,(now-last)/1000);last=now
 if(!stopped)t+=dt;paint(now,dt)
 const targets=[1,macro?0:-.19+angle,macro?1:0]
 let active=false
 targets.forEach((goal,i)=>{
 let e=goal-state[i];vel[i]+=(155*e-18*vel[i])*dt
 if(stopped||Math.abs(e)+Math.abs(vel[i])<.0002){state[i]=goal;vel[i]=0}
 else{state[i]+=vel[i]*dt;active=true}})
 const [scale,y,k]=state
 phone.rotation.set(.115*Math.cos(t*.92)*(1-k),y+.34*Math.sin(t*1.15)*(1-k),(-.08+.106*Math.sin(t*.83))*(1-k))
 phone.scale.setScalar(scale*1.125+1.08*k)
 phone.position.y=.123*Math.sin(t*1.5)*(1-k)-1.6*k
 if(renderer)renderer.render(world,cam)
 else panel.style.transform='translateY('+(-phone.position.y*13-40*k)+'%) rotate('+phone.rotation.z+'rad) scale('+phone.scale.x/1.125+')' 
 if(active||dirty||slide||(!stopped&&!macro))tick()}
 function tick(){if(!raf)raf=requestAnimationFrame(draw)}
 function start(){
 host.append(renderer?.domElement||panel);host.style.background='none';document.querySelector('#controls').hidden=false
 if(renderer)new ResizeObserver(()=>{const w=Math.min(1220,host.clientWidth*Math.min(devicePixelRatio,2));renderer.setSize(w,w,false);tick()}).observe(host)
 tick()}
 function toggle(){macro=!macro;angle=0;zoom.textContent=macro?'−':'+';zoom.setAttribute('aria-pressed',macro);tick()}
 zoom.onclick=toggle
 function label(){pause.textContent=stopped?'▷':'Ⅱ';pause.setAttribute('aria-label',({fr:['Pause','Reprendre'],es:['Pausa','Reanudar']}[document.documentElement.lang.slice(0,2)]||['Pause','Resume'])[+stopped])}
 label();pause.onclick=()=>{stopped=!stopped;label();tick()}
 for(const [img,file] of [[workout,'exercise'],[food,'oats'],[logo,'icon']]){img.onload=()=>{dirty=true;tick()};img.src='/'+file+'.webp'}
 start()
 host.onpointerdown=e=>{drag=e.clientX;host.setPointerCapture(e.pointerId)}
 host.onpointermove=e=>{if(drag!==null&&!macro){angle=T.MathUtils.clamp((e.clientX-drag)*.009,-.87,1.55);tick()}}
 host.onpointerup=e=>{if(drag!==null&&Math.abs(e.clientX-drag)<6)tap(e);drag=null;angle=0;tick()}
 host.onpointercancel=()=>{drag=null;angle=0;tick()}
 host.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();toggle()}if(e.key==='ArrowRight'||e.key==='ArrowLeft'){go((page+(e.key==='ArrowRight'?1:2))%3,true)}}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&macro)toggle()})
}
try{showModel(window.THREE)}catch(error){console.warn(error)}
function openFeature(){
 const item=document.getElementById(location.hash.slice(1));
 if(item?.tagName==='DETAILS')item.open=true
}
window.addEventListener('hashchange',openFeature);openFeature();
