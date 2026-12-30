const screenImage=document.querySelector('.screens img');
document.querySelectorAll('.features details').forEach((el,i)=>el.addEventListener('toggle',()=>{
 if(el.open){
  screenImage.src='/'+['06','03','08','01'][i]+'.webp';
  screenImage.alt=el.querySelector('summary').textContent.slice(4);
 }
}));
function showModel(T){
 const host=document.querySelector('#scene'),pause=document.querySelector('#pause')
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
 const ink='#112e3c',green='#007962'
 function box(x,y,w,h,col,r=19){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function txt(s,x,y,size=18,color=ink,align='left'){c.fillStyle=color;c.font='bold '+size+'px Arial';c.textAlign=align;c.fillText(s,x,y,345-x+(align==='center'?x:0))}
 function photo(img,x,y,w,h){if(!img.naturalWidth)return;c.save();c.beginPath();c.roundRect(x,y,w,h,14);c.clip();c.drawImage(img,x,y,w,h);c.restore()}
 const names=[
 L('Your workout','Ta séance','Tu rutina'),L('Target muscles','Muscles ciblés','Músculos'),
 L('Exercises','Exercices','Ejercicios'),L('Weekly progress','Progression','Progreso'),
 L('Meal camera','Photo du repas','Foto de comida'),L('Meal analysis','Analyse du repas','Análisis del plato'),
 L('Barcode scanner','Code-barres','Código de barras'),L('Daily menu','Menu du jour','Menú del día'),
 L('Hydration','Hydratation','Hidratación'),L('Today','Aujourd’hui','Hoy')]
 const assets={}
 const caption=document.querySelector('#controls span')
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches
 let stopped=false,t=0,last=0,raf=0,dirty=true,shown=-1
 const duration=4
 function paint(i,u){
 const frame=i*100+Math.floor(u*52)
 if(!dirty&&shown===frame)return
 dirty=false;shown=frame
 host.dataset.page=i
 caption.textContent=String(i+1).padStart(2,'0')+' / 10   '+names[i].toUpperCase()
 const p=Math.min(1,Math.max(0,(u-.15)*1.7)),f=1-(1-p)**3
 const grad=c.createLinearGradient(0,0,280,760);grad.addColorStop(0,'#dffbe5');grad.addColorStop(1,'#c8f1fa')
 box(0,0,360,780,grad,0);txt('9:41',22,26,14);box(302,16,30,11,ink,4)
 photo(assets.icon,17,47,34,34);txt('FitVision AI',59,72,21,green)
 c.save()
 if(!still){c.globalAlpha=Math.min(1,t<.15?1:u*12,(1-u)*14);c.translate(45*(1-c.globalAlpha)*(u<.5?1:-1),0)}
 txt(names[i],18,127,30)
 function center(s,y,size=20,col=ink){txt(s,180,y,size,col,'center')}
 function action(s){box(16,595,328,65,green,32);center(s,636,20,'white')}
 function progress(y,v){box(34,y,292,11,'#d4e9e8');if(v>0)box(34,y,292*v,11,green)}
 function scan(y,h){
 const line=y+15+(h-30)*(.5-.5*Math.cos(u*10))
 box(31,line-7,298,17,'#caff4044',7);box(31,line,298,3,'#caff40')
 }
 const kcal=' kcal'
 if(i===0){
 photo(assets.exercise,18,147,324,216)
 txt(L('3/4  Sit-up','3/4  Redressement assis','3/4  Abdominales'),18,403,23)
 box(16,428,328,139,'#ffffffdf')
 center('00:01:'+Math.floor(25+4*u),490,44)
 center((u>.55?2:1)+L(' of 3 sets',' sur 3 séries',' de 3 series'),530,20,green)
 progress(545,u>.55?2/3:1/3);action(L('Complete set','Valider la série','Completar serie'))
 }else if(i===1){
 box(16,150,328,420,'#edf9f6');photo(assets.muscles,80,159,200,401)
 c.beginPath();c.arc(180,268,43+10*Math.sin(9*u),0,Math.PI*2);c.strokeStyle='#00aa8388';c.lineWidth=3;c.stroke()
 action(L('Chest','Pectoraux','Pectorales'))
 }else if(i===2){
 const labels=[L('Floor press','Développé au sol','Press de suelo'),L('Around the world','Tour du monde','Vuelta al mundo'),L('Bench press','Développé couché','Press de banca'),L('Guillotine press','Développé guillotine','Press guillotina'),L('Incline press','Développé incliné','Press inclinado')]
 c.save();c.beginPath();c.rect(0,145,360,523);c.clip()
 labels.forEach((v,j)=>{const y=150+j*131-f*135;box(15,y,330,118,'#fffffff0');photo(assets['lift'+j],25,y+10,88,98);txt(v,125,y+49,18);txt(j<2?L('Dumbbells','Haltères','Mancuernas'):L('Barbell','Barre','Barra'),125,y+81,16,green)})
 c.restore()
 }else if(i===3){
 box(16,150,328,290,'#fff');txt(L('Training volume','Volume soulevé','Volumen de carga'),32,190,20)
 txt(Math.round(4820*f)+' kg',32,240,35,green)
 ;[74,100,49,117,82,105,142].forEach((v,j)=>box(35+j*43,412-v*f,28,Math.max(1,v*f),j===6?green:'#a5e8ce',8))
 box(16,459,328,112,'#ffffffde');center('04    /    05',513,32);center(L('Workouts','Séances','Rutinas'),544,18,green);action(L('View history','Voir l’historique','Ver historial'))
 }else if(i===4||i===6){
 photo(i===4?assets.meal:assets.barcode,16,158,328,328);scan(158,328)
 center(i===4?L('Meal scan','Scan du repas','Escaneo del plato'):L('Product scan','Scan du produit','Escaneo del producto'),541,24)
 action(u>.73?'✓  '+L('Detected','Détecté','Detectado'):L('Scanning…','Analyse…','Analizando…'))
 }else if(i===5){
 photo(assets.meal,70,146,220,220);center(L('Chicken, rice & broccoli','Poulet, riz et brocoli','Pollo, arroz y brócoli'),402,21)
 box(16,424,328,147,'white');center('≈ '+Math.round(516*f)+kcal,486,39,green)
 center(L('Protein','Protéines','Proteínas')+'  42 g',537,21);action(L('Add to diary','Ajouter au journal','Añadir al diario'))
 }else if(i===7){
 ;[assets.oats,assets.lentils,assets.rice].forEach((img,j)=>{
 const y=151+j*171;photo(img,17,y,326,117);txt([L('Oatmeal','Gruau','Avena'),L('Lentils','Lentilles','Lentejas'),L('Rice & beans','Riz et haricots','Arroz y frijoles')][j],21,y+144,19);txt([310,450,500][j]+kcal,247,y+144,17,green)})
 }else if(i===8){
 box(16,150,328,420,'#ffffffed')
 const count=3+Math.round(3*p)
 center(count*250+' ml',232,43,green)
 for(let j=0;j<8;j++){let x=49+71*(j%4),y=275+110*Math.floor(j/4);box(x,y,49,84,'#d6eefa',12);if(j<count)box(x+4,y+15,41,65,'#18b6da',9)}
 center(L('Goal','Objectif','Meta')+'  2 000 ml',533);action('+ 250 ml')
 }else{
 box(16,149,328,339,'#fff')
 for(const [v,col] of [[1,'#def3ed'],[f*.68,green]]){c.beginPath();c.arc(180,311,118,-Math.PI/2,-Math.PI/2+Math.PI*2*v);c.strokeStyle=col;c.lineWidth=21;c.lineCap='round';c.stroke()}
 center('1 260',316,42);center('kcal',351,20,green)
 center('1 500 ml   •   6 240 '+L('steps','pas','pasos'),548,22);action(L('My plan','Mon programme','Mi plan'))
 }
 c.restore()
 box(0,685,360,95,'#fff',0)
 tabs.forEach((s,j)=>{if(j===(i<4?2:i<8?1:0))box(5+j*120,698,110,54,'#c8f6e7',27);txt(s,60+j*120,731,17,j===(i<4?2:i<8?1:0)?green:ink,'center')})
 box(127,766,106,5,ink,3);tex.needsUpdate=true
 }
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()||1)
 const display=plate(1.972,4.273,.205,0,.177,new T.MeshBasicMaterial({map:tex}))
 plate(1.98,4.28,.21,0,.18,new T.MeshPhysicalMaterial({transparent:true,opacity:.041,roughness:.1,clearcoat:1}))
 plate(.077,.077,.038,0,.184,black,0,2.026)
 let k=0,velocity=0
 function draw(now){
 raf=0
 const dt=last?Math.min(.25,(now-last)/1000):0;last=now
 if(!stopped)t+=dt
 const i=Math.floor(t/duration)%names.length,u=t/duration%1
 paint(i,u)
 const target=still?0:(u>.2&&u<.73?[.77,.6,.48,.54,.86,.66,.9,.46,.58,.68][i]:0)
 if(!stopped)for(let d=dt;d>0;d-=.012){const h=Math.min(.012,d);velocity+=((target-k)*65-14*velocity)*h;k+=velocity*h}
 const a=still?0:1-k
 phone.rotation.set(.092*Math.cos(t*.92)*a,(-.13+.41*Math.sin(t*1.15))*a-.08,(-.055+.11*Math.sin(t*.83))*a)
 phone.scale.setScalar(1.125+.75*k)
 phone.position.y=.104*Math.sin(t*1.5)*a-[.12,.72,.05,.56,.40,.06,.40,.04,.1,.42][i]*k
 if(renderer)renderer.render(world,cam)
 else panel.style.transform='translateY('+(-phone.position.y*13)+'%) rotate('+phone.rotation.z+'rad) scale('+phone.scale.x/1.125+')'
 if(!stopped)tick()}
 function tick(){if(!raf)raf=requestAnimationFrame(draw)}
 host.append(renderer?.domElement||panel);host.style.background='none';document.querySelector('#controls').hidden=false
 if(renderer)new ResizeObserver(()=>{const w=Math.min(1220,host.clientWidth*Math.min(devicePixelRatio,2));renderer.setSize(w,w,false);tick()}).observe(host)
 function label(){pause.textContent=stopped?'▷':'Ⅱ';pause.setAttribute('aria-label',stopped?L('Resume','Reprendre','Reanudar'):L('Pause','Pause','Pausa'))}
 label();pause.onclick=()=>{stopped=!stopped;last=0;label();tick()}
 for(const file of ['exercise','oats','icon','meal','barcode','lentils','rice','muscles','lift0','lift1','lift2','lift3','lift4']){
 const img=assets[file]=new Image();img.onload=()=>{dirty=true;tick()};img.src='/'+file+'.webp'}
 document.addEventListener('visibilitychange',()=>{last=0})
 tick()
}
try{showModel(window.THREE)}catch(error){console.warn(error)}
function openFeature(){
 const item=document.getElementById(location.hash.slice(1));
 if(item?.tagName==='DETAILS')item.open=true
}
window.addEventListener('hashchange',openFeature);openFeature();
