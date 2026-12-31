
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const [plate,film,scene,signA,signB,wall,zone,plans,hero,s1,s2,arrows,dots,modal]=['#plate','#film','.scene','#signA','#signB','#wall','#zone','#plans','#hero','#s1','#s2','#arrows','#dots','dialog'].map($)
const cards=all('.plan'),elite=cards[2],reduced=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lin=(t,a,b)=>clamp((t-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
const easeOut=x=>1-(1-x)**3,easeIn=x=>x**3,easeIO=x=>x<.5?4*x**3:1-(-2*x+2)**3/2
function show(el,op,tr){
 Object.assign(el.style,{opacity:op,visibility:op<.01?'hidden':'visible',transform:tr,filter:'none'})
}
let S,VW,VX0,narrow,tight,target=0,p=0,T=0,turn=0,slideMix=0,slideManual=null
const fx=(x,w,pad=24)=>Math.min(Math.max(x,VX0+pad),VX0+VW-w-pad)
function resize(){
 S=Math.max(innerWidth/1600,innerHeight/900);VW=innerWidth/S;VX0=800-VW/2;narrow=VW<760;tight=VW<560
 scene.style.transform='translate('+(-800*S)+'px,'+(-450*S)+'px) scale('+S+')'
 plans.classList.toggle('tight',tight);readScroll()
}
function placeSign(el,q,yoff,base,fade){
 const s=1/Math.max(.06,1-q),x=800+turn*900,y=455+yoff*s
 el.style.fontSize=base+'px'
 show(el,clamp(fade)*(1-lin(s,5.5,9)),'translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+s+')')
}
const studio=$('#studio'),room=$('#room'),pair=$('#pair')
function compose(){
 $('.progress i').style.transform='scaleX('+p+')'

 sections.forEach((b,i)=>b.classList.toggle('active',T>3.5&&i===(T<6.15?0:T<7.85?1:T<9.32?2:3)))
 const fade=easeIn(lin(T,.1,1.35))
 show(hero,1-fade,'translateY('+fade*90+'px) scale('+(1+fade*.16)+')')
 turn=easeIO(lin(T,2.8,4.3))
 placeSign(signA,easeIn(lin(T,0,1.65))*.93,-70,34,1)
 placeSign(signB,mix(-1.4,.93,easeIn(lin(T,1.5,3.4))),-60,30,lin(T,1.5,1.9))
 const wi=easeOut(lin(T,3.3,4.2)),wo=easeIn(lin(T,6,6.6))
 show(wall,wi*(1-wo)*.92,'translate('+(fx(1040,wall.offsetWidth)-wo*420+(1-wi)*260)+'px,175px) perspective(900px) rotateY(-10deg)')
 const zi=easeOut(lin(T,3.95,4.3)),zo=lin(T,5.95,6.3),z=zi*(1-zo)
 show(zone,z,'translate('+(fx(170,330)-zo*160)+'px,'+(narrow?390:330)+'px) perspective(1000px) rotateY(16deg) scale('+(.94+.06*zi)+')')
 zone.style.pointerEvents=z>.5?'auto':'none';zone.inert=z<=.5
 if(z<=.5)zone.classList.remove('open')
 const out=easeIn(lin(T,7.35,7.95)),pw=tight?440:692,fit=Math.min(1,(VW-100)/pw)
 plans.style.visibility=T>6.15&&T<7.95?'visible':'hidden'
 plans.style.transform='translate('+(fx(250,pw*fit,20)-out*40)+'px,'+(250+out*60+(1-fit)*120)+'px) scale('+(fit*(1-out*.45))+')'
 const live=T>6.4&&T<7.4;plans.style.pointerEvents=live?'auto':'none';plans.inert=!live
 if(!live)cards.forEach(c=>c.classList.remove('lift','front'))
 cards.forEach((card,i)=>{
 const start=[6.15,6.35,6.75][i],k=easeOut(lin(T,start,start+.3))
 show(card,k*(1-lin(T,7.6,7.95)),'perspective(1200px) rotateY(-16deg) translateY('+((1-k)*30)+'px) scale('+[.78,.89,1][i]+')')
 })
 const smooth=x=>x*x*(3-2*x)
 const arrival=smooth(lin(T,7.36,8.68)),exit=smooth(lin(T,8.91,9.75))
 const distance=1-arrival-exit
 const lift=arrival*(1-exit)
 studio.style.transform='translate3d('+distance*112+'%,0,0)'
 room.style.transform='translateX('+(-distance*innerWidth*.18)+'px) scale('+(1+.065*lift)+')'
 pair.style.transform='translateX('+distance*innerWidth*.23+'px) scale('+(1-.12*Math.abs(distance))+')'
 for(const el of [film,plate])el.style.transform='translate(-50%,-50%) translateX('+((exit>0?1:-1)*lift*innerWidth*.69)+'px) scale('+(1+lift*.34)+')'
 const advice=smooth(lin(T,8.28,8.68))*(1-smooth(lin(T,8.94,9.26)))
 const progress=smooth(lin(T,9.41,9.78))
 $('#over').classList.toggle('mentoring',T<9.32)
 show(s2,advice,'translateY(-50%) translateX('+(-24*(1-advice))+'px)')
 show(s1,progress,'translateY(-50%) scale('+(1.1-.1*progress)+')')
 for(const [el,v] of [[s2,advice],[s1,progress]]){
   el.inert=v<.65;el.style.pointerEvents=el.inert?'none':'auto'
 }
 const oi=Math.max(advice,progress),sm=progress
 const labels=sections.map(btn=>btn.textContent)
 arrows.children[0].setAttribute('aria-label',labels[T<9.32?1:2])
 arrows.children[1].setAttribute('aria-label',labels[3])
 arrows.children[1].hidden=T>=9.32
 arrows.style.opacity=oi;arrows.inert=oi<.6
 for(const a of arrows.children)a.style.pointerEvents=arrows.inert?'none':'auto'
 dots.style.opacity=oi;[...dots.children].forEach((d,i)=>d.classList.toggle('active',i===Number(sm>=.5)))
}
const KEYS=[[0,0],[4.3,3.62],[6,3.95],[7,4.3],[7.6,4.45],[8.6,4.65],[9.05,5.1],[9.8,6.12]]
function filmTime(t){
 for(let i=1;i<KEYS.length;i++){
 const [a,b]=KEYS[i-1],[c,d]=KEYS[i]
 if(t<=c)return mix(b,d,lin(t,a,c))
 }return 6.12
}
const frames=[],cache=new Map(),pending=new Set(),ctx=film.getContext('2d',{alpha:false})
let n=0,fps=25,cursor=0,dir=1,key='',first=true
function bitmap(i){
 if(i<0||i>=n||pending.has(i)||!frames[i])return
 if(cache.has(i)){const b=cache.get(i);cache.delete(i);cache.set(i,b);return}
 pending.add(i)
 createImageBitmap(frames[i]).then(b=>{
 cache.set(i,b)
 if(cache.size>36){
 let far=-1,dist=-1
 for(const k of cache.keys())if(Math.abs(k-cursor)>dist){dist=Math.abs(k-cursor);far=k}
 cache.get(far).close();cache.delete(far)
 }
 }).catch(()=>{}).finally(()=>{pending.delete(i);wake()})
}
const previews=['/copperline/plate.webp','/floor95.webp','/floor149.webp'].map(src=>{
 const img=new Image();img.onload=wake;img.src=src;return img
})
function preview(){
 const i=T<3.55?0:T<8.8?1:2,img=previews[i]
 if(!img.naturalWidth||key==='preview'+i)return
 if(i===0&&first)return
 ctx.drawImage(img,0,0,1280,720);key='preview'+i;film.style.opacity=1
}
function paint(){
 if(!n)return preview()
 const x=clamp(filmTime(T)*fps,0,n-1),a=Math.floor(x),b=Math.min(n-1,a+1)
 if(x!==cursor)dir=x>cursor?1:-1
 cursor=x
 bitmap(a);bitmap(b)
 for(let j=-2;j<=6;j++)bitmap(a+j*dir)
 if(!cache.has(a)){if(!frames[a])preview();return}
 // Narrow the crossfade during motion and settle on one sharp frame.
 const fraction=x-a
 const blend=lin(fraction,.23,.77)
 const alpha=!cache.has(b)?0:p===target?Math.round(fraction):blend*blend*(3-2*blend)
 const id=a+':'+alpha.toFixed(4)
 if(id===key)return
 key=id;ctx.drawImage(cache.get(alpha===1?b:a),0,0)
 if(alpha>0&&alpha<1){ctx.globalAlpha=alpha;ctx.drawImage(cache.get(b),0,0);ctx.globalAlpha=1}
 if(first){first=false;film.style.opacity=1;if(reduced.matches)plate.hidden=true;else film.ontransitionend=()=>plate.hidden=true}
}
let raf=0,last=0,layout=true
function wake(){if(!raf)raf=requestAnimationFrame(loop)}
function loop(now){
 raf=0;const dt=Math.min(.05,(now-last)/1000);last=now
 const old=p
 const speed=(p>.724 || (p>.65 && target>.76)) ? .095 : 2
 const delta=(target-p)*(1-Math.exp(-dt*7))
 p=reduced.matches?target:p+clamp(delta,-dt*speed,dt*speed)
 if(!reduced.matches&&old<.729&&p>.729)p=.729
 if(Math.abs(p-target)<.00001)p=target
 T=p*9.8
 if(layout||p!==old||slideManual!==null){compose();layout=false}
 paint()
 if(p!==target||slideManual!==null&&slideManual!==slideMix)wake()
}
const range=()=>document.documentElement.scrollHeight-innerHeight
function readScroll(){target=clamp(scrollY/range());layout=true;wake()}
addEventListener('scroll',readScroll,{passive:true});addEventListener('resize',resize);resize()
document.fonts.ready.then(resize)

function selectMeal(card){
 cards.forEach(c=>c.classList.toggle('front',tight&&c===card))
}
cards.forEach(card=>{
 card.addEventListener('click',()=>selectMeal(card))
 card.onfocusin=()=>selectMeal(card)
})
elite.onmouseenter=()=>{if(!tight&&T>6.4&&T<7.4)elite.classList.add('lift')}
elite.onmouseleave=()=>elite.classList.remove('lift')
const demo=$('#demo'),help=$('#help'),sections=all('.links [data-go]')
function go(t){
 slideManual=null
 scrollTo(0,range()*t/9.8)
 readScroll()
}
all('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go))

;[...arrows.children].forEach((b,i)=>b.onclick=()=>go(i?9.8:(T<9.32?7.15:8.72)))
$('[data-help]').onclick=()=>help.showModal()
for(const d of [demo,help]){
 d.querySelector('.close').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d)d.close()}
}
let model,loading
function three(){
 if(!loading)loading=new Promise((resolve,reject)=>{
 const script=document.createElement('script');script.src='/three.min.js';script.onload=resolve;script.onerror=reject;document.head.append(script)
 })
 return loading
}
async function openDemo(index){
 demo.showModal()
 try{await three();if(!model)model=showModel(window.THREE);model(index)}
 catch(e){$('#scene').innerHTML='<img alt="FitVisionAI" style="width:46%" src="/screen.webp">'}
}
all('[data-demo]').forEach(b=>b.onclick=()=>openDemo(+b.dataset.demo))
function anchors(){
 const id=location.hash.slice(1)
 const ids={accueil:0,entrainement:5,fonctionnalites:5,nutrition:7.15,suivi:9.8,dashboard:9.8,coach:8.72}
 if(Object.hasOwn(ids,id))go(ids[id])
 if(id==='questions')help.showModal()
 if(id==='appli')openDemo(0)
}
addEventListener('hashchange',anchors);anchors()
async function decode(){
 if(!window.VideoDecoder||!window.OffscreenCanvas||!window.createImageBitmap)return
 const lib='mp4.js',buf=await (await fetch('/copperline/film.mp4')).arrayBuffer()
 const worker=new Worker('/copperline/worker.js?v=94')
 function finish(){worker.terminate()}
 worker.onerror=finish
 worker.onmessage=({data:d})=>{
 if(d.meta){n=d.n;fps=d.fps}
 if(d.blob){frames[d.i]=d.blob;wake()}
 if(d.done||d.error){if(d.error)console.warn(d.error);finish()}
 }
 worker.postMessage({buf,lib},[buf])
}
requestAnimationFrame(()=>requestAnimationFrame(decode))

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
 L('Hydration','Hydratation','Hidratación'),L('Today','Aujourd’hui','Hoy'),L('My coach','Mon coach','Mi coach')]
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
 caption.textContent=String(i+1).padStart(2,'0')+' / 11   '+names[i].toUpperCase()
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
 }else if(i===10){
 box(16,149,328,112,'white')
 txt(L('Example plan','Exemple de séance','Ejemplo de rutina'),32,194,21)
 txt('30 min   •   '+L('Dumbbells','Haltères','Mancuernas'),32,234,19,green)
 ;[L('Floor press','Développé au sol','Press de suelo'),L('Around the world','Tour du monde','Vuelta al mundo'),L('Sit-up','Redressement assis','Abdominales')].forEach((name,j)=>{
 const y=277+j*102;box(16,y,328,92,'#ffffffee');photo([assets.lift0,assets.lift1,assets.exercise][j],26,y+9,72,74)
 txt(name,109,y+39,18);txt(j===2?'3 × 12':'3 × 10',109,y+69,17,green)})
 action(L('Start workout','Lancer la séance','Iniciar rutina'))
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
 tabs.forEach((s,j)=>{if(j===(i<4||i===10?2:i<8?1:0))box(5+j*120,698,110,54,'#c8f6e7',27);txt(s,60+j*120,731,17,j===(i<4||i===10?2:i<8?1:0)?green:ink,'center')})
 box(127,766,106,5,ink,3);tex.needsUpdate=true
 }
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()||1)
 const display=plate(1.972,4.273,.205,0,.177,new T.MeshBasicMaterial({map:tex}))
 plate(1.98,4.28,.21,0,.18,new T.MeshPhysicalMaterial({transparent:true,opacity:.041,roughness:.1,clearcoat:1}))
 plate(.077,.077,.038,0,.184,black,0,2.026)
 let k=0,velocity=0
 function draw(now){
 if(!demo.open){raf=0;return}
 raf=0
 const dt=last?Math.min(.25,(now-last)/1000):0;last=now
 if(!stopped)t+=dt
 const i=Math.floor(t/duration)%names.length,u=t/duration%1
 paint(i,u)
 const target=still?0:(u>.2&&u<.73?[.77,.6,.48,.54,.86,.66,.9,.46,.58,.68,.58][i]:0)
 if(!stopped)for(let d=dt;d>0;d-=.012){const h=Math.min(.012,d);velocity+=((target-k)*65-14*velocity)*h;k+=velocity*h}
 const a=still?0:1-k
 phone.rotation.set(.092*Math.cos(t*.92)*a,(-.13+.41*Math.sin(t*1.15))*a-.08,(-.055+.11*Math.sin(t*.83))*a)
 phone.scale.setScalar(1.125+.75*k)
 phone.position.y=.104*Math.sin(t*1.5)*a-[.12,.72,.05,.56,.40,.06,.40,.04,.1,.42,.1][i]*k
 if(renderer)renderer.render(world,cam)
 else panel.style.transform='translateY('+(-phone.position.y*13)+'%) rotate('+phone.rotation.z+'rad) scale('+phone.scale.x/1.125+')'
 if(!stopped)tick()}
 function tick(){if(!raf)raf=requestAnimationFrame(draw)}
 host.append(renderer?.domElement||panel);host.style.background='none';document.querySelector('#controls').hidden=false
 if(renderer)new ResizeObserver(()=>{const w=Math.min(1220,host.clientWidth*Math.min(devicePixelRatio,2));if(w)renderer.setSize(w,w,false);tick()}).observe(host)
 function label(){pause.textContent=stopped?'▷':'Ⅱ';pause.setAttribute('aria-label',stopped?L('Resume','Reprendre','Reanudar'):L('Pause','Pause','Pausa'))}
 label();pause.onclick=()=>{stopped=!stopped;last=0;label();tick()}
 for(const file of ['exercise','oats','icon','meal','barcode','lentils','rice','muscles','lift0','lift1','lift2','lift3','lift4']){
 const img=assets[file]=new Image();img.onload=()=>{dirty=true;tick()};img.src='/'+file+'.webp'}
 document.addEventListener('visibilitychange',()=>{last=0})
 return index=>{stopped=false;last=0;t=index*duration;velocity=k=0;dirty=true;label();tick()}
}


all('.stores .play-store').forEach(button=>{
 button.onclick=()=>window.location.assign('https://play.google.com/store/apps/details?id=com.androidbmw.fitvision_ai')
})
all('.stores .ios-store').forEach(button=>{
 button.onclick=()=>{
  const label=button.querySelector('span')
  label.textContent='Coming soon'
  button.classList.add('soon')
  clearTimeout(button.resetBadge)
  button.resetBadge=setTimeout(()=>{
   button.classList.remove('soon')
   label.textContent=''
  },3000)
 }
})