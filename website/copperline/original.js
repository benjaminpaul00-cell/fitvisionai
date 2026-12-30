
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const [plate,film,scene,signA,signB,wall,zone,plans,hero,s1,s2,arrows,dots,modal]=['#plate','#film','.scene','#signA','#signB','#wall','#zone','#plans','#hero','#s1','#s2','#arrows','#dots','dialog'].map($)
const cards=all('.plan'),elite=cards[2],reduced=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),lin=(t,a,b)=>clamp((t-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t
const easeOut=x=>1-(1-x)**3,easeIn=x=>x**3,easeIO=x=>x<.5?4*x**3:1-(-2*x+2)**3/2
function show(el,op,tr,blur=0){
 Object.assign(el.style,{opacity:op,visibility:op<.01?'hidden':'visible',transform:tr,filter:blur>.01?'blur('+blur+'px)':'none'})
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
 show(el,clamp(fade)*(1-lin(s,5.5,9)),'translate('+x+'px,'+y+'px) translate(-50%,-50%) scale('+s+')',Math.max(0,s-2.6)*1.6/s)
}
function compose(){
 const fade=easeIn(lin(T,.1,1.35))
 show(hero,1-fade,'translateY('+fade*90+'px) scale('+(1+fade*.16)+')',fade*8)
 turn=easeIO(lin(T,2.8,4.3))
 placeSign(signA,easeIn(lin(T,0,1.65))*.93,-70,34,1)
 placeSign(signB,mix(-1.4,.93,easeIn(lin(T,1.5,3.4))),-60,30,lin(T,1.5,1.9))
 const wi=easeOut(lin(T,3.3,4.2)),wo=easeIn(lin(T,6,6.6))
 show(wall,wi*(1-wo)*.92,'translate('+(fx(1040,wall.offsetWidth)-wo*420+(1-wi)*260)+'px,175px) perspective(900px) rotateY(-10deg)',(1-wi)*6+wo*8)
 const zi=easeOut(lin(T,3.95,4.3)),zo=lin(T,5.95,6.3),z=zi*(1-zo)
 show(zone,z,'translate('+(fx(170,330)-zo*160)+'px,'+(narrow?390:330)+'px) perspective(1000px) rotateY(16deg) scale('+(.94+.06*zi)+')',(1-zi)*10+zo*12)
 zone.style.pointerEvents=z>.5?'auto':'none';zone.inert=z<=.5
 if(z<=.5)zone.classList.remove('open')
 const out=easeIn(lin(T,7.35,7.95)),pw=tight?440:692,fit=Math.min(1,(VW-100)/pw)
 plans.style.visibility=T>6.15&&T<7.95?'visible':'hidden'
 plans.style.transform='translate('+(fx(250,pw*fit,20)-out*40)+'px,'+(250+out*60+(1-fit)*120)+'px) scale('+(fit*(1-out*.45))+')'
 const live=T>6.4&&T<7.4;plans.style.pointerEvents=live?'auto':'none';plans.inert=!live
 if(!live)elite.classList.remove('lift')
 cards.forEach((card,i)=>{
 const start=[6.15,6.35,6.75][i],k=easeOut(lin(T,start,start+.3))
 show(card,k*(1-lin(T,7.6,7.95)),'perspective(1200px) rotateY(-16deg) translateY('+((1-k)*30)+'px) scale('+[.78,.89,1][i]+')',(1-k)*12)
 })
 const oi=easeOut(lin(T,7.7,8.1)),auto=lin(T,8.85,9.3)
 if(T<8.8)slideManual=null
 const goal=slideManual??auto
 slideMix+=(goal-slideMix)*(slideManual===null||reduced.matches?1:.12)
 if(Math.abs(goal-slideMix)<.001)slideMix=goal
 const sm=slideMix
 show(s1,oi*(1-sm),'translateY(-50%) scale('+(1.25-.25*oi)+')',(1-oi)*14+sm*10)
 show(s2,oi*sm,'translateY(-50%)',(1-sm)*10)
 ;[s1,s2].forEach((el,i)=>{el.inert=oi<.5||i!==Number(sm>=.5);el.style.pointerEvents=el.inert?'none':'auto'})
 arrows.style.opacity=lin(T,8.75,9);arrows.inert=T<8.8
 for(const a of arrows.children)a.style.pointerEvents=arrows.inert?'none':'auto'
 dots.style.opacity=oi;[...dots.children].forEach((d,i)=>d.classList.toggle('active',i===Number(sm>=.5)))
}
const KEYS=[[0,0],[4.3,3.62],[6,3.95],[7,4.3],[7.6,4.45],[8.6,5.96],[9.8,6.12]]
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
function paint(){
 if(!n)return
 const x=clamp(filmTime(T)*fps,0,n-1),a=Math.floor(x),b=Math.min(n-1,a+1)
 if(x!==cursor)dir=x>cursor?1:-1
 cursor=x
 bitmap(a);bitmap(b)
 for(let j=-2;j<=6;j++)bitmap(a+j*dir)
 if(!cache.has(a))return
 const alpha=cache.has(b)?x-a:0,id=a+':'+alpha.toFixed(4)
 if(id===key)return
 key=id;ctx.drawImage(cache.get(a),0,0)
 if(alpha){ctx.globalAlpha=alpha;ctx.drawImage(cache.get(b),0,0);ctx.globalAlpha=1}
 if(first){first=false;film.style.opacity=1;if(reduced.matches)plate.hidden=true;else film.ontransitionend=()=>plate.hidden=true}
}
let raf=0,last=0,layout=true
function wake(){if(!raf)raf=requestAnimationFrame(loop)}
function loop(now){
 raf=0;const dt=Math.min(.05,(now-last)/1000);last=now
 const old=p;p=reduced.matches?target:p+(target-p)*(1-Math.exp(-dt*7))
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
zone.onmouseenter=zone.onfocusin=()=>zone.classList.add('open')
zone.onmouseleave=()=>zone.classList.remove('open')
elite.onmouseenter=elite.onfocusin=()=>{if(T>6.4&&T<7.4)elite.classList.add('lift')}
elite.onmouseleave=elite.onfocusout=()=>elite.classList.remove('lift')
;[...arrows.children].forEach((b,i)=>b.onclick=()=>{slideManual=i;wake()})
function go(t){modal.close();scrollTo(0,range()*t/9.8)}
$('.dot').onclick=()=>go([1.5,3.4,5,7.15,8.7,9.8].find(t=>t>T+.08)??0)
all('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go))
const stops={'Home':0,'Training floor':2,'Strength zone':5,'Membership plans':7.15,'Gym overview':8.7,'Free tour':9.8}
const menus={Training:[1,2,3],Zones:[2,4],Membership:[3],Visit:[4,5],Search:[0,1,2,3,4,5]}
const content=$('#content')
function dialog(title){$('dialog h3').textContent=title;content.replaceChildren();if(!modal.open)modal.showModal()}
function menu(title){
 dialog(title)
 if(title==='Search'){const input=document.createElement('input');input.type='search';input.placeholder='Search the gym';content.append(input);input.oninput=()=>content.querySelectorAll('button').forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(input.value.toLowerCase()));input.focus()}
 menus[title].forEach(i=>{const b=document.createElement('button');b.textContent=Object.keys(stops)[i];b.onclick=()=>go(stops[b.textContent]);content.append(b)})
}
all('[data-menu]').forEach(b=>{b.onclick=()=>menu(b.dataset.menu);if(!b.classList.contains('search'))b.insertAdjacentHTML('beforeend','<svg viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>')})
$('.close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
$('#explore').onclick=()=>menu('Training')
all('[data-info]').forEach(b=>b.onclick=()=>{
 const name=b.dataset.info;dialog(name)
 const copy={Login:'This fictional gym has no live member accounts.',Coaches:'Certified coaches are on the strength floor every hour. Live bookings are unavailable in this demo.',Visit:'Explore the gym at your own pace. This virtual tour does not create a reservation.'}
 content.textContent=copy[name]||b.closest('article').querySelector('p').textContent+' This is a demo. No membership or charge will be created.'
 const action=document.createElement('button');action.textContent='Restart virtual tour';action.onclick=()=>go(0);content.append(action)
})
async function decode(){
 if(!window.VideoDecoder||!window.OffscreenCanvas||!window.createImageBitmap)return
 const lib='mp4.js',buf=await (await fetch('/copperline/film.mp4')).arrayBuffer()
 const worker=new Worker('/copperline/worker.js')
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
