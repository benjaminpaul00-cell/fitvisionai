'use strict';
window.makeTour=function(T,canvas,refresh){
 const R=new T.WebGLRenderer({canvas,alpha:false,antialias:!matchMedia("(pointer: coarse)").matches,powerPreference:'high-performance'})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,16/9,.025,105)
 scene.background=new T.Color(0x120d09)
 scene.fog=new T.FogExp2(0x1e1007,.022)
 const PI=Math.PI,V=T.Vector3,unit=new T.BoxGeometry(),prims=new Map(),groups=new Map()
 const load=new T.TextureLoader()
 function image(path){
  const map=load.load(path,()=>{last=-1;refresh()});map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,R.capabilities.getMaxAnisotropy());return map
 }
 function surface(geo,mat,x,y,z,rx=0,ry=0,rz=0){
  const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);scene.add(o);return o
 }
 const pose=new T.Object3D()
 function add(geo,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  let mat=c.startsWith('!')?'lit':'real',id=geo.id+mat
  if(!groups.has(id))groups.set(id,{geo,mat,objects:[]})
  pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix()
  groups.get(id).objects.push([pose.matrix.clone(),new T.Color(c.replace('!',''))])
 }
 const box=(...a)=>add(unit,...a)
 function cy(c,x,y,z,r,h,rx=0,rz=0,n=16){
  if(!prims.has(n))prims.set(n,new T.CylinderGeometry(1,1,1,n))
  add(prims.get(n),c,x,y,z,r,h,r,rx,0,rz)
 }
 function texture(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'),w,h)
  const m=new T.CanvasTexture(el);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
 }
 const ink=(map,opts={})=>new T.MeshBasicMaterial({map,...opts})
 const shadow=ink(texture(128,128,c=>{const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'#000e');gr.addColorStop(.46,'#0009');gr.addColorStop(1,'#0000');c.fillStyle=gr;c.fillRect(0,0,128,128)}),{transparent:true,depthWrite:false})
 function shade(x,z,w,d,y=.009){surface(new T.PlaneGeometry(w,d),shadow,x,y,z,-PI/2)}
 const coal='#262527',steel='#56504b',edge='#a59a89',rubber='#191819',wood='#814223',glow='!#ffe2ac',warm='!#ed8433'
 const deck=texture(1536,3072,(c,w,h)=>{
  c.fillStyle='#544136';c.fillRect(0,0,w,h)
  for(let x of [225,537,999,1311])for(let y=92;y<h;y+=307){
   const g=c.createRadialGradient(x,y,1,x,y,221);g.addColorStop(0,'#dfad744f');g.addColorStop(1,'#ab794400')
   c.fillStyle=g;c.fillRect(x-221,y-221,442,442)
  }
  c.fillStyle='#130b0855';for(let x=0;x<w;x+=96)c.fillRect(x,0,1,h);for(let y=0;y<h;y+=96)c.fillRect(0,y,w,1)
  c.fillStyle='#201e1c';c.fillRect(620,130,296,2812)
  for(const x of [641,889]){c.fillStyle='#d7b78c';for(let y=145;y<2910;y+=78)c.fillRect(x,y,5,41)}
  for(let i=0;i<26;i++){c.fillStyle='#b4a997';c.font='bold 20px Arial';c.fillText(i,664,185+i*104)}
  const data=c.getImageData(0,0,w,h);for(let i=0;i<data.data.length;i+=4){let v=(Math.random()-.5)*22;for(let k=0;k<3;k++)data.data[i+k]+=v}c.putImageData(data,0,0)
 })
 surface(new T.PlaneGeometry(14,32),ink(deck),0,0,0,-PI/2)
 box(coal,0,-.17,0,14.35,.32,32.2)
 const slats=texture(1024,1024,(c,w,h)=>{
  for(let x=0;x<w;x+=32){
   c.fillStyle='hsl('+(21+Math.random()*6)+' 54% '+(21+Math.random()*13)+'%)';c.fillRect(x,0,32,h)
   c.fillStyle='#160904';c.fillRect(x,0,5,h);c.fillStyle='#dda96799';c.fillRect(x+6,0,2,h)
   for(let j=0;j<70;j++){c.fillStyle=j%2?'#ffdb9210':'#1a0a061f';c.fillRect(x+8+Math.random()*24,Math.random()*h,Math.random()*2,200)}
  }
  let g=c.createLinearGradient(0,0,0,h);for(let [p,s] of [[0,'#140900'],[.12,'#210b0266'],[.18,'#ed853653'],[.3,'#27150023'],[.78,'#0d060345'],[1,'#080403dd']])g.addColorStop(p,s)
  c.fillStyle=g;c.fillRect(0,0,w,h)
 })
 const woodmat=ink(slats)
 for(const side of [-1,1]){
  box(coal,side*7.08,2.14,0,.15,4.28,32)
  for(let z=-14;z<16;z+=4){
   surface(new T.PlaneGeometry(4,4.25),woodmat,side*6.995,2.125,z,0,-side*PI/2)
   box(steel,side*6.93,2.12,z-2,.17,4.25,.13)
   box(glow,side*6.96,3.52,z,.06,.032,3.76)
   box(warm,side*6.968,.13,z,.04,.014,3.73)
  }
  box(coal,side*7.01,4.25,0,.28,.14,32.1)
 }
 for(let x=-5.25;x<7;x+=3.5)surface(new T.PlaneGeometry(3.5,4.28),woodmat,x,2.14,-16)
 box(glow,0,3.55,-15.96,13.97,.03,.05)
 box(coal,0,4.28,-16,14.28,.18,.22)
 const ceiling=new T.Group();scene.add(ceiling)
 function roof(c,x,y,z,w,h,d){ceiling.add(surface(unit,new T.MeshBasicMaterial({color:c,transparent:true}),x,y,z));ceiling.children.at(-1).scale.set(w,h,d)}
 roof('#22130d',0,4.37,0,14.2,.16,32)
 for(let z=-15;z<16;z+=2){
  roof('#110e0c',0,4.22,z,14,.13,.09)
  for(const x of [-3.8,0,3.8])roof('#ffdfa7',x,4.14,z,3.1,.025,.05)
 }
 for(const x of [-6,-1.72,1.72,6])roof('#ffa64c',x,4.11,0,.032,.035,32)
 // Power racks, platforms, J-hooks, sleeves and rubber plates
 function rack(z){
  const x=-5.25
  shade(x,z,4.7,4.6)
  box(rubber,x,.049,z,3.02,.092,3.36);box('#9d6136',x,.098,z,2.95,.009,1.33)
  for(const k of [-1,1]){
   box(coal,x,.16,z+k*.81,2.43,.13,.105)
   for(const d of [-.78,.78]){
    box(coal,x+d,1.51,z+k*.81,.115,2.92,.11)
    box(steel,x+d+.047,1.5,z+k*.81,.029,2.89,.112)
    for(let h=.53;h<2.67;h+=.14)cy(rubber,x+d+.066,h,z+k*.81,.018,.008,0,PI/2,6)
    box(coal,x+d,2.89,z,.12,.13,1.76)
   }
   box(steel,x,2.89,z+k*.81,1.63,.14,.11)
   box(coal,x+.91,1.51,z+k*.81,.26,.08,.135)
   for(const y of [.59,1.14,1.7]){cy(edge,x-.78,y,z+k*1.09,.034,.55,PI/2)
    for(let j=0;j<3;j++)cy(j%2?coal:rubber,x-.78,y,z+k*(.95+j*.08),.224,.074,PI/2)}
   cy(edge,x+.96,1.58,z+k*1.21,.04,.57,PI/2)
   for(let j=0;j<3;j++){const a=z+k*(1.03+.094*j)
    cy(rubber,x+.96,1.58,a,.27,.085,PI/2);cy(steel,x+.96,1.58,a+k*.043,.19,.009,PI/2);cy(coal,x+.96,1.58,a+k*.05,.175,.011,PI/2)}
  }
  cy(edge,x+.96,1.58,z,.025,2.98,PI/2)
  box('#393535',x+.66,.59,z,1.92,.152,.41)
  for(let j of [0,1.35]){box(coal,x+j,.33,z,.105,.43,.12);box(steel,x+j,.14,z,.11,.08,.59)}
 }
 for(let z of [-10.5,-6,6,10.5,14])rack(z)
 function treadmill(z){
  shade(4.6,z,4.5,2.2)
  box(coal,4.65,.19,z,3,.25,1.15)
  box('#111315',4.51,.33,z,2.7,.045,.89)
  box(steel,5.89,.4,z,.51,.22,1.13)
  for(const k of [-1,1]){
   box(steel,4.58,.35,z+k*.53,2.89,.06,.075)
   box(coal,5.62,1,z+k*.51,.135,1.58,.1,0,0,-.13)
   cy(coal,5.19,1.36,z+k*.51,.054,1.04,0,PI/2)
  }
  box(coal,5.61,1.68,z,.23,.58,1.29,0,0,-.32)
  box('!#153633',5.484,1.69,z,.03,.39,.76,0,0,-.32)
  box('!#b7dc9d',5.44,1.6,z,.03,.02,.58)
 }
 for(let z=-11;z<=4;z+=1.88)treadmill(z)
 // Render the exact camera stop onto the side bay and its floor return.
 const rackMap=image('/floor95.webp'),rackMat=ink(rackMap)
 const rackGeo=new T.BufferGeometry()
 rackGeo.setAttribute('position',new T.Float32BufferAttribute([-6.98,3.8,4,-6.98,3.8,-4,-6.98,.014,4,-6.98,.014,-4,-5.72,.015,2.74,-5.72,.015,-2.74],3))
 rackGeo.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,0,.159,1,.159,0,0,1,0],2))
 rackGeo.setIndex([0,2,1,2,3,1,2,4,3,4,5,3]);rackMat.side=T.DoubleSide
 surface(rackGeo,rackMat,0,0,0)
 // Dining nook, stoneware dishes, water tumblers and pendant luminaires
 const plateMat=ink(image('/meal.webp'))
 const foodShape=new T.CircleGeometry(.172,72)
 const uv=foodShape.attributes.uv
 for(let j=0;j<uv.count;j++)uv.setXY(j,.495+(uv.getX(j)-.5)*.805,.516+(uv.getY(j)-.5)*.80)
 const grain=texture(1024,1024,(c,w,h)=>{
 c.fillStyle='#6b3921';c.fillRect(0,0,w,h)
 for(let i=0;i<9000;i++){
  c.fillStyle=i%2?'#2b120c1d':'#e48a4312';c.fillRect(Math.random()*w-180,Math.random()*h,Math.random()*490,Math.random()*3)
 }
 for(let i=0;i<9;i++){c.fillStyle='#1c0e0888';c.fillRect(0,i*128,w,2)}
 const g=c.createRadialGradient(500,500,100,500,500,550);g.addColorStop(0,'#fcac632f');g.addColorStop(1,'#13070177');c.fillStyle=g;c.fillRect(0,0,w,h)
 })
 const tableMat=ink(grain)
 for(const x of [-5,-1.7,1.7,5]){
 const z=-14.28
 shade(x,z,3.1,2.9)
 box('#824422',x,.36,-15.41,3.2,.62,.96);box('#91522e',x,1,-15.86,3.2,1.27,.22)
 for(let j=-7;j<=7;j++)box('#4c2214',x+j*.21,1.13,-15.743,.012,.94,.017)
 cy(coal,x,.42,z,.079,.83);cy(steel,x,.058,z,.43,.093)
 cy('#502914',x,.8,z,.79,.095,0,0,72)
 surface(new T.CircleGeometry(.791,80),tableMat,x,.849,z,-PI/2)
 cy(coal,x,3.41,z,.014,1.74)
 cy('#c87035',x,2.56,z,.324,.24,0,0,32);cy(glow,x,2.434,z,.319,.018,0,0,32)
 shade(x,z,.68,.60,.852)
 cy('#ddd1ba',x,.865,z,.185,.029,0,0,72)
 surface(foodShape,plateMat,x,.883,z,-PI/2)
 box('#2d3029',x+.28,.855,z,.121,.009,.34)
 for(const k of [-1,1]){
  const a=x+.28+k*.03
  box('#d6d2c8',a,.865,z+.028,.013,.008,.226)
  if(k>0)box('#dad4ca',a-.005,.868,z-.092,.025,.005,.115)
  else for(let n=-1;n<=1;n++)box(edge,a+n*.009,.866,z-.101,.004,.007,.065)
 }
 shade(x+.18,z-.29,.3,.18,.855)
 const glass=new T.MeshStandardMaterial({color:0xc3e0dd,transparent:true,opacity:.27,roughness:.18,side:T.DoubleSide})
 surface(new T.CylinderGeometry(.054,.045,.145,40),glass,x+.18,.924,z-.29)
 for(const y of [.968,.997])surface(new T.TorusGeometry(.053,.0019,4,48),new T.MeshBasicMaterial({color:0xdbcfc4}),x+.18,y,z-.29,PI/2)
 }
 // Coaching alcove. A relief mesh keeps the faces and tablet in the same space.
 const cg=new T.PlaneGeometry(4.3,2.42,96,54)
 const pos=cg.attributes.position
 for(let j=0;j<pos.count;j++){
  const u=pos.getX(j)/4.3+.5,v=pos.getY(j)/2.42+.5
  const bell=(x,y,w,h)=>Math.exp(-(((u-x)/w)**2+((v-y)/h)**2))
  const dz=.19*bell(.55,.45,.16,.58)+.20*bell(.83,.43,.17,.62)+.16*bell(.655,.31,.139,.18)
  pos.setZ(j,dz);pos.setX(j,pos.getX(j)*(1-dz/2.15));pos.setY(j,pos.getY(j)*(1-dz/2.15))
 }
 surface(cg,ink(image('/coaching.webp')),4.28,1.42,6.12)
 box('#191516',4.28,1.35,6,4.54,2.71,.2)
 box(glow,4.28,2.67,6.14,4.47,.028,.04)
 for(const x of [2.04,6.52]){box(steel,x,1.37,6.15,.14,2.74,.3);box(warm,x,1.39,6.31,.02,2.66,.02)}
 shade(4.28,6.15,6,1.3)
 for(const z of [10.6,13.8]){
 shade(4.8,z,4,2)
 box(coal,4.8,.59,z,2.3,.185,.51)
 for(const x of [3.92,5.68]){box(steel,x,.29,z,.112,.58,.11);box(coal,x,.06,z,.13,.11,.77)}
 }
 // Baked groups limit draw calls on mobile GPUs.
 scene.add(new T.HemisphereLight(0xffecd6,0x746353,1.14))
 const key=new T.DirectionalLight(0xffe4ce,1.43);key.position.set(2,6,3);scene.add(key)
 const rim=new T.DirectionalLight(0xffb469,1.8);rim.position.set(-4,2,-4);scene.add(rim)
 for(let x of [-1.7,-4,4]){const light=new T.PointLight(0xffdbc1,9,6);light.position.set(x,2.4,x===-1.7?-14.28:0);scene.add(light)}
 for(const {geo,mat,objects} of groups.values()){
  const m=mat==='lit'?new T.MeshBasicMaterial():new T.MeshStandardMaterial({metalness:.24,roughness:.51})
  const inst=new T.InstancedMesh(geo,m,objects.length)
  objects.forEach(([matrix,color],i)=>{inst.setMatrixAt(i,matrix);inst.setColorAt(i,color)})
  scene.add(inst)
 }
 // One continuous Hermite spline, including the climb and the descent.
 // x, eye height, z, yaw, pitch, vertical field of view
 const knots=[
 [5,-2.98,1.55,0,90,0,58.7155],
 [5.45,-2.87,1.56,-.09,87,-1,59],
 [6.12,-1.09,1.67,-1.52,36,-4,62],
 [6.85,-.25,1.65,-5.9,4,-4,64],
 [7.47,-.68,1.6,-10.56,15,-7,60],
 [8.1,-1.61,1.54,-12.96,12,-22,56],
 [8.73,-1.83,1.29,-13.67,0,-33,50],
 [9.15,-1.836,1.24,-13.76,0,-34,49],
 [9.64,-1.83,1.35,-13.52,2,-31,51],
 [10.44,-1.4,1.93,-11.1,5,-18,58],
 [11.32,-.45,3.31,-5.52,2,-15,61],
 [12.6,0,10.6,10.5,0,-35,62],
 [13.7,0,19,23.5,0,-41,57],
 [14.4,.1,19.3,23.6,0,-41,57],
 [15.12,1.1,14.3,20.6,-4,-43,56],
 [16.02,2.85,6.52,14.93,-8,-34,54],
 [16.81,4,2.5,10.16,-4,-15,55],
 [17.55,4.26,1.48,8.39,-.4,-1,58],
 [18,4.28,1.42,8.27,0,0,58.7155]]
 function path(t){
  let i=0;while(i<knots.length-2&&knots[i+1][0]<t)i++
  const a=knots[i],b=knots[i+1],d=b[0]-a[0],f=Math.max(0,Math.min(1,(t-a[0])/d))
  const slope=(j,k)=>{
   if(j===0||j===knots.length-1)return 0
   const p=knots[j-1],q=knots[j],r=knots[j+1]
   const l=(q[k]-p[k])/(q[0]-p[0]),h=(r[k]-q[k])/(r[0]-q[0])
   return l*h<=0?0:2*l*h/(l+h)
  }
  return a.map((v,k)=>v+(b[k]-v)*f*f*(3-2*f)+d*f*(1-f)*((1-f)*slope(i,k)-f*slope(i+1,k)))
 }
 const rad=PI/180
 let W,H,last=-1
 return t=>{
  if(W===innerWidth&&H===innerHeight&&last===t)return
  if(W!==innerWidth||H!==innerHeight){
   W=innerWidth;H=innerHeight;const scale=Math.min(devicePixelRatio,1400/Math.max(W,H),Math.sqrt((matchMedia("(pointer: coarse)").matches?650000:1100000)/(W*H)))
   R.setSize(W*scale,H*scale,false)
  }
  last=t
  const [,x,y,z,yaw,pitch,fov]=path(t)
  const ar=W/H,portrait=ar<1.15
  const smooth=(l,r)=>{let f=Math.min(1,Math.max(0,(t-l)/(r-l)));return f*f*(3-2*f)}
  const lunch=smooth(7.65,8.8)*(1-smooth(9.5,10.32)),coaching=smooth(16.2,17.9)
  cam.aspect=ar;cam.position.set(x,y,z)
  cam.fov=2*Math.atan(Math.tan(fov*rad/2)*Math.min(1,16/9/ar))/rad
  if(portrait){
   cam.position.x+=lunch*.135+coaching*.72
   cam.position.z+=lunch*.16+coaching*.23
   cam.fov+=lunch*14+coaching*9+smooth(11,13.75)*(1-smooth(14.6,16.6))*16
  }
  cam.rotation.set((pitch-(portrait?lunch*12+coaching*7:0))*rad,yaw*rad,0,'YXZ')
  cam.updateProjectionMatrix()
  const shadeRoof=1-smooth(10.86,11.42)+smooth(16.61,17.11)
  ceiling.visible=shadeRoof>0
  for(const part of ceiling.children)part.material.opacity=shadeRoof
  R.render(scene,cam)
 }
}
