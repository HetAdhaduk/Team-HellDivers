// Minimal stand-in for Three.js r128 so game logic runs headless. Real vector maths, no rendering.
(function(){
class Vector3{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} copy(v){this.x=v.x;this.y=v.y;this.z=v.z;return this;} clone(){return new Vector3(this.x,this.y,this.z);}
 add(v){this.x+=v.x;this.y+=v.y;this.z+=v.z;return this;} sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this;}
 multiplyScalar(s){this.x*=s;this.y*=s;this.z*=s;return this;} addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this;}
 length(){return Math.hypot(this.x,this.y,this.z);} normalize(){const l=this.length()||1;return this.multiplyScalar(1/l);}
 dot(v){return this.x*v.x+this.y*v.y+this.z*v.z;} distanceTo(v){return Math.hypot(this.x-v.x,this.y-v.y,this.z-v.z);}
 crossVectors(a,b){const x=a.y*b.z-a.z*b.y,y=a.z*b.x-a.x*b.z,z=a.x*b.y-a.y*b.x;this.x=x;this.y=y;this.z=z;return this;}
 lerpVectors(a,b,t){this.x=a.x+(b.x-a.x)*t;this.y=a.y+(b.y-a.y)*t;this.z=a.z+(b.z-a.z)*t;return this;}
 applyQuaternion(q){const {x,y,z}=this,{x:qx,y:qy,z:qz,w:qw}=q;const ix=qw*x+qy*z-qz*y,iy=qw*y+qz*x-qx*z,iz=qw*z+qx*y-qy*x,iw=-qx*x-qy*y-qz*z;
  this.x=ix*qw+iw*-qx+iy*-qz-iz*-qy;this.y=iy*qw+iw*-qy+iz*-qx-ix*-qz;this.z=iz*qw+iw*-qz+ix*-qy-iy*-qx;return this;}
 applyEuler(e){return this.applyQuaternion(new Quaternion().setFromEuler(e));}}
class Euler{constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} copy(e){this.x=e.x;this.y=e.y;this.z=e.z;return this;}}
class Quaternion{constructor(x=0,y=0,z=0,w=1){this.x=x;this.y=y;this.z=z;this.w=w;}
 setFromEuler(e){const c1=Math.cos(e.x/2),c2=Math.cos(e.y/2),c3=Math.cos(e.z/2),s1=Math.sin(e.x/2),s2=Math.sin(e.y/2),s3=Math.sin(e.z/2);
  this.x=s1*c2*c3+c1*s2*s3;this.y=c1*s2*c3-s1*c2*s3;this.z=c1*c2*s3+s1*s2*c3;this.w=c1*c2*c3-s1*s2*s3;return this;}
 invert(){this.x=-this.x;this.y=-this.y;this.z=-this.z;return this;}
 setFromUnitVectors(a,b){let r=a.dot(b)+1;if(r<1e-6){this.x=0;this.y=0;this.z=1;this.w=0;return this;}
  const c=new Vector3().crossVectors(a,b);this.x=c.x;this.y=c.y;this.z=c.z;this.w=r;const l=Math.hypot(this.x,this.y,this.z,this.w);this.x/=l;this.y/=l;this.z/=l;this.w/=l;return this;}}
const attr=n=>({array:new Float32Array(n*3),setXYZ(i,x,y,z){this.array.set([x,y,z],i*3);},needsUpdate:false});
class BufferGeometry{constructor(){this.attributes={};} setAttribute(n,a){this.attributes[n]=a.setXYZ?a:attr(a.count||0);return this;} setFromPoints(p){this.points=p;this.attributes.position=attr(p.length);return this;} dispose(){}}
class Float32BufferAttribute{constructor(a,n){this.count=a.length/n;}}
class Obj{constructor(){this.position=new Vector3();this.scale=Object.assign(new Vector3(1,1,1),{setScalar(s){this.x=this.y=this.z=s;return this;}});this.rotation=new Euler();this.quaternion=new Quaternion();this.children=[];this.visible=true;this.parent=null;}
 add(...c){c.forEach(x=>{x.parent=this;this.children.push(x);});return this;} remove(...c){c.forEach(x=>{x.parent=null;this.children=this.children.filter(y=>y!==x);});return this;} lookAt(){}}
class Material{constructor(o={}){Object.assign(this,o);this.color={v:o.color,set(v){this.v=v;}};this.opacity=o.opacity===undefined?1:o.opacity;}}
const geo=()=>class extends BufferGeometry{};
const THREE={Vector3,Euler,Quaternion,BufferGeometry,Float32BufferAttribute,Group:Obj,Scene:class extends Obj{constructor(){super();window.__scene=this;}},Mesh:class extends Obj{constructor(g,m){super();this.geometry=g||new BufferGeometry();this.material=m;}},
 Line:class extends Obj{constructor(g,m){super();this.geometry=g;this.material=m;}},Points:class extends Obj{constructor(g,m){super();this.geometry=g;this.material=m;}},
 Sprite:class extends Obj{constructor(m){super();this.material=m;}},
 SphereGeometry:geo(),ConeGeometry:geo(),CylinderGeometry:geo(),BoxGeometry:geo(),RingGeometry:geo(),
 MeshBasicMaterial:Material,MeshPhongMaterial:Material,LineBasicMaterial:Material,PointsMaterial:Material,SpriteMaterial:Material,
 CanvasTexture:class{constructor(c){this.image=c;}},TextureLoader:class{load(){}},
 DirectionalLight:class extends Obj{},AmbientLight:class extends Obj{},
 AdditiveBlending:2,BackSide:1,DoubleSide:2,
 PerspectiveCamera:class extends Obj{constructor(){super();this.zoom=1;this.aspect=1;window.__cam=this;} updateProjectionMatrix(){} setViewOffset(...a){this.offset=a;} clearViewOffset(){this.offset=null;}},
 WebGLRenderer:class{constructor(){this.domElement=document.createElement('canvas');this.frames=0;} setSize(w,h){this.domElement.width=w;this.domElement.height=h;} render(){this.frames++;}},
 QuadraticBezierCurve3:class{constructor(a,b,c){this.a=a;this.b=b;this.c=c;} getPoint(t){const u=1-t;return new Vector3(u*u*this.a.x+2*u*t*this.b.x+t*t*this.c.x,u*u*this.a.y+2*u*t*this.b.y+t*t*this.c.y,u*u*this.a.z+2*u*t*this.b.z+t*t*this.c.z);}
  getTangent(t){return this.getPoint(Math.min(1,t+1e-3)).sub(this.getPoint(Math.max(0,t-1e-3))).normalize();}}};
window.THREE=THREE;})();
