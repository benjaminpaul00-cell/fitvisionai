const screenImage=document.querySelector('.screens img');
document.querySelectorAll('.features details').forEach((el,i)=>el.addEventListener('toggle',()=>{
 if(el.open){
  screenImage.src='/'+['06','03','08','01'][i]+'.webp';
  screenImage.alt=el.querySelector('summary').textContent.slice(4);
 }
}));
function showModel(T){
 const host=document.getElementById('scene'), controls=document.getElementById('controls'), pause=document.getElementById('pause');
 if(!T)return;
 let renderer;
 try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})}catch{return}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.1,60),body=new T.Group();
 camera.position.z=13;scene.add(body);
 const light=(color,p,x,y,z)=>{
  const l=new T.DirectionalLight(color,p);l.position.set(x,y,z);scene.add(l)
 };
 light(0xffffff,3,-4,6,3);light(0xc0ff35,6,3,4,-4);light(0xb4c6da,1.1,3,-3,1);
 scene.add(new T.HemisphereLight(0xe5edff,0x606555,.65));
 function texture(size,draw){
  const c=document.createElement('canvas');c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const tex=new T.CanvasTexture(c);tex.anisotropy=4;return tex
 }
 const grain=texture(512,(c,n)=>{
  const a=c.createImageData(n,n);
  for(let j=0;j<a.data.length;j+=4){a.data[j]=a.data[j+1]=a.data[j+2]=Math.random()*255;a.data[j+3]=255}
  c.putImageData(a,0,0)
 });
 const rubber=new T.MeshStandardMaterial({color:0x27292b,roughness:.56,bumpMap:grain,bumpScale:.008});
 const rim=new T.MeshStandardMaterial({color:0x101112,roughness:.43});
 const lime=new T.MeshStandardMaterial({color:0xb5ec0d,emissive:0x547000,roughness:.41});
 const metal=new T.MeshStandardMaterial({color:0x969994,roughness:.31,metalness:.48});
 const face=texture(1024,c=>{
  c.fillStyle='#181a19';c.fillRect(0,0,1024,1024);c.textAlign='center';
  for(let i=0;i<100;i++){
   c.save();c.translate(512,512);c.rotate(i*Math.PI/50);c.fillStyle=i%5?'#585955':'#baff32';c.fillRect(-2,37,4,i%5?13:28);c.restore()
  }
  c.fillStyle='#f5f6ec';c.font='italic 900 100px Arial';c.fillText('FitVision',474,310);
  c.fillStyle='#baff32';c.fillText('AI',731,310);
  c.font='385px Anton';c.fillText('20',512,723);
  c.font='bold 86px Arial';c.fillStyle='#f2f3eb';c.fillText('K G',512,850)
 });face.colorSpace=T.SRGBColorSpace;
 const print=new T.MeshBasicMaterial({map:face});
 function add(g,m,z,parent=body){
  const obj=new T.Mesh(g,m);obj.position.z=z;parent.add(obj);return obj
 }
 function disk(r,h,z,m,parent=body,n=96){
  const g=new T.CylinderGeometry(r,r,h,n);g.rotateX(Math.PI/2);return add(g,m,z,parent)
 }
 disk(.254,3.5,0,metal);
 for(let i=-40;i<=40;i++)disk(.261,.013,i*.031,rim);
 for(const side of [-1,1]){
  const end=new T.Group();body.add(end);if(side<0)end.rotation.y=Math.PI;
  disk(.31,.17,1.25,metal,end);disk(.38,.1,1.37,lime,end);disk(.49,.2,1.47,rim,end);
  const s=new T.Shape();
  for(let k=0;k<=12;k++){
   const t=(k+.5)*Math.PI/6;s[k?'lineTo':'moveTo'](1.31*Math.cos(t),1.31*Math.sin(t))
  }
  for(const [z,d,mat] of [[1.53,.4,rubber],[2.12,.33,rubber]]){
   add(new T.ExtrudeGeometry(s,{depth:d,bevelSegments:6,bevelSize:.09,bevelThickness:.095}),mat,z,end)
  }
  disk(1.296,.18,2.03,lime,end);
  disk(1.22,.045,2.55,rim,end);
  add(new T.TorusGeometry(1.16,.021,12,120),lime,2.579,end);
  add(new T.CircleGeometry(1.12,120),print,2.578,end);
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let stopped=reduced.matches,drag,offset=0,tilt=0,phase=0,frame,last=0,visible=true;
 function draw(){
  body.rotation.set(.54+tilt+.044*Math.sin(phase),-.75+offset+.12*Math.sin(.7*phase),-.15,'YXZ');
  body.position.set(.17,.13+.075*Math.sin(phase),0);
  renderer.render(scene,camera)
 }
 function tick(now){
  if(stopped||!visible||drag)return;
  phase+=Math.min(45,now-last)*.00085;last=now;draw();frame=requestAnimationFrame(tick)
 }
 function start(){cancelAnimationFrame(frame);frame=requestAnimationFrame(tick)}
 function resize(){const n=host.clientWidth;renderer.setSize(Math.min(1550,Math.round(n*Math.min(2,devicePixelRatio))),Math.min(1550,Math.round(n*Math.min(2,devicePixelRatio))),false);draw()}
 resize();host.append(renderer.domElement);host.style.background='none';controls.hidden=false;
 new ResizeObserver(resize).observe(host);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(host);
 function label(){pause.textContent=stopped?'▷':'Ⅱ';pause.setAttribute('aria-label',({'en':['Pause','Play'],'es':['Pausar','Reproducir'],'fr':['Pause','Lecture']})[document.documentElement.lang.slice(0,2)][Number(stopped)])}
 label();pause.onclick=()=>{stopped=!stopped;label();start()};
 host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,offset,tilt]};
 host.onpointermove=e=>{if(drag){offset=drag[2]+(e.clientX-drag[0])*.009;tilt=drag[3]+(e.clientY-drag[1])*.006;draw()}};
 host.onlostpointercapture=()=>{drag=null;start()};
 host.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){offset+=e.key==='ArrowRight'?.2:-.2;draw();e.preventDefault()}};
 renderer.domElement.addEventListener('webglcontextlost',()=>{visible=false;host.style.background='';controls.hidden=true});
}
document.fonts.ready.then(()=>showModel(window.THREE));

function openFeature(){
 const item=document.getElementById(location.hash.slice(1));
 if(item?.tagName==='DETAILS')item.open=true
}
window.addEventListener('hashchange',openFeature);openFeature();
