// Emblemas de los clanes en 3D: se calca la silueta de cada logo y se le da grosor
import * as T from './three/three.js';
const Z={sirius:2.5,arturo:3.9,vega:2.5,antares:3.7};
async function trace(n){
 const im=new Image();im.src='/assets/logos/'+n+'-transparent.webp';await im.decode();
 const N=560,k=document.createElement('canvas');k.width=k.height=N;const x=k.getContext('2d',{willReadFrequently:true}),w=N*Z[n]*.97;x.drawImage(im,(N-w)/2,(N-w)/2,w,w);const d=x.getImageData(0,0,N,N).data;
 const loops=on=>{const at=(i,j)=>i>=0&&j>=0&&i<N&&j<N&&on((j*N+i)*4),E=new Map(),add=(p,q)=>{const K=p[0]+','+p[1];(E.get(K)||E.set(K,[]).get(K)).push(q)};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(at(i,j)){if(!at(i,j-1))add([i,j],[i+1,j]);if(!at(i+1,j))add([i+1,j],[i+1,j+1]);if(!at(i,j+1))add([i+1,j+1],[i,j+1]);if(!at(i-1,j))add([i,j+1],[i,j])}
  const out=[];while(E.size){const K=E.keys().next().value;let p=K.split(',').map(Number);const L=[];for(;;){const k2=p[0]+','+p[1],l=E.get(k2);if(!l)break;const q=l.pop();if(!l.length)E.delete(k2);L.push(p);p=q}out.push(L)}
  return out.map(L=>{const n=L.length,W=4;let P=L.map((_,i)=>{let a=0,b=0,c=0;for(let o=-W;o<=W;o++){const g=Math.exp(-o*o/6),v=L[(i+o+n)%n];a+=v[0]*g;b+=v[1]*g;c+=g}return[a/c,b/c]});
   const rdp=(p,e)=>{if(p.length<3)return p;const[A,B]=[p[0],p.at(-1)];let m=0,mi=0;const l=Math.hypot(B[0]-A[0],B[1]-A[1])||1e-6;p.forEach((v,i)=>{const h=Math.abs((B[0]-A[0])*(A[1]-v[1])-(A[0]-v[0])*(B[1]-A[1]))/l;if(h>m){m=h;mi=i}});return m>e?[...rdp(p.slice(0,mi+1),e).slice(0,-1),...rdp(p.slice(mi),e)]:[A,B]};
   const h=P.length>>1;P=[...rdp(P.slice(0,h+1),.55).slice(0,-1),...rdp([...P.slice(h),P[0]],.55).slice(0,-1)];
   return P.map(v=>[(v[0]-N/2)/(N/2),(N/2-v[1])/(N/2)])}).map(p=>({p,a:area(p)})).filter(o=>Math.abs(o.a)>.0025)};
 const solid=loops(i=>d[i+3]>190&&Math.max(d[i],d[i+1],d[i+2])>150),full=loops(i=>d[i+3]>190);
 const big=l=>l.slice().sort((a,b)=>Math.abs(b.a)-Math.abs(a.a)),S0=big(solid),F0=big(full),out=S0[0],sg=Math.sign(out.a);
 return{outer:F0[0].p,solid:S0.filter(o=>Math.sign(o.a)===sg).map(o=>o.p),holes:S0.filter(o=>Math.sign(o.a)!==sg).map(o=>o.p)}}
const area=p=>{let s=0;p.forEach((v,i)=>{const w=p[(i+1)%p.length];s+=v[0]*w[1]-w[0]*v[1]});return s/2};
const cen=p=>{const A=area(p);let x=0,y=0;p.forEach((v,i)=>{const w=p[(i+1)%p.length],c=v[0]*w[1]-w[0]*v[1];x+=(v[0]+w[0])*c;y+=(v[1]+w[1])*c});return[x/6/A,y/6/A]};
const inside=(q,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=[p[i],p[j]];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const shp=(p,h=[])=>{const s=new T.Shape(p.map(v=>new T.Vector2(...v)));s.holes=h.map(q=>new T.Path(q.map(v=>new T.Vector2(...v))));return s};
export async function silhouettes(names){return Object.fromEntries(await Promise.all(names.map(async n=>[n,await trace(n)])))}
// sweep va de 0 a 1: la luz recorre el emblema en diagonal y lo deja encendido
export function emblem(tr,color){const g=new T.Group(),sweep={value:0},power={value:1};
 const mat=new T.MeshPhysicalMaterial({color:new T.Color(color).multiplyScalar(.5),metalness:.85,roughness:.32,clearcoat:.6,clearcoatRoughness:.3,emissive:color,emissiveIntensity:1});
 mat.onBeforeCompile=s=>{s.uniforms.uS=sweep;s.uniforms.uP=power;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>','#include <begin_vertex>\nvO=position;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vO;uniform float uS,uP;').replace('#include <emissivemap_fragment>','float e=(vO.x+vO.y*.6+1.5)/3.,k=smoothstep(e-.02,e+.1,uS*1.25-.06);float band=exp(-pow((uS*1.25-.06-e)*16.,2.))*step(uS,.995);totalEmissiveRadiance*=(k*(.16+.2*smoothstep(-.9,.9,vO.y))+band*3.)*uP;')};
 for(const p of tr.solid){const h=tr.holes.filter(q=>inside(q[0],p)),m=new T.Mesh(new T.ExtrudeGeometry(shp(p,h),{depth:.16,bevelEnabled:true,bevelSize:.035,bevelOffset:-.035,bevelThickness:.05,bevelSegments:5}),mat);g.add(m)}
 return Object.assign(g,{sweep,power,mat})}
