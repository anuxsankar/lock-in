/* Clean-line kids. Flat colour, one even outline, normal builds. Each kid is a skeleton with clothes drawn on top.
   Units: feet at y 0, up is negative. Ash is about 176 units tall. */
const Line=(()=>{
const INK='#1f1f1f',LW=2,TAU=Math.PI*2,lerp=(a,b,k)=>a+(b-a)*k;
const P={red:'#ff5a5a',green:'#12c97b',lime:'#e4ffab',purple:'#a078ff',lilac:'#d3bfff',yellow:'#ffbd45',orange:'#ff831e',blue:'#5a78ff',sky:'#67d3ff',pink:'#ff9ecb',white:'#ffffff',cream:'#fff3d6',grey:'#dedbd8'};
let c,Z=1,loose=0;
/* ---- drawing tools ---- */
const ink=(w=LW)=>{c.lineWidth=w/Z;c.strokeStyle=INK;c.lineCap=c.lineJoin='round';c.stroke()};
const poly=(pts,r=3)=>{const n=pts.length,m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];c.beginPath();c.moveTo(...m(pts[n-1],pts[0]));pts.forEach((p,i)=>{const q=pts[(i+1)%n],o=pts[(i+n-1)%n],R=Math.min(p[2]??r,Math.hypot(p[0]-q[0],p[1]-q[1])/2,Math.hypot(p[0]-o[0],p[1]-o[1])/2);c.arcTo(p[0],p[1],q[0],q[1],Math.max(.01,R*corner(o,p,q)))});c.closePath()};
/* keep a rounded corner from eating past the middle of its sides */
const corner=(o,p,q)=>{const a=Math.atan2(o[1]-p[1],o[0]-p[0]),b=Math.atan2(q[1]-p[1],q[0]-p[0]);let d=Math.abs(a-b);if(d>Math.PI)d=TAU-d;return Math.min(1,Math.tan(d/2))};
const fill=(col,pts,r)=>{poly(pts,r);c.fillStyle=col;c.fill();ink()};
const flat=(col,pts,r=0)=>{poly(pts,r);c.fillStyle=col;c.fill()};
const line=(pts,w)=>{c.beginPath();pts.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));ink(w)};
const curve=(a,j,b,w)=>{c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...j,...b);ink(w)};
const disc=(col,x,y,rx,ry=rx,a=0,o=1)=>{c.beginPath();c.ellipse(x,y,rx,ry,a,0,TAU);c.fillStyle=col;c.fill();if(o)ink()};
/* clip: paint a pattern only inside the shape just drawn */
const inside=(pts,r,fn)=>{c.save();poly(pts,r);c.clip();fn();c.restore();poly(pts,r);ink()};
/* a limb with a soft bend and changing width. open: leave off the line at the start, so it grows out of the clothes */
const path=(a,j,b,soft=.45,n=8)=>{const u=[lerp(j[0],a[0],soft),lerp(j[1],a[1],soft)],v=[lerp(j[0],b[0],soft),lerp(j[1],b[1],soft)],o=[];for(let i=0;i<4;i++)o.push([lerp(a[0],u[0],i/4),lerp(a[1],u[1],i/4)]);for(let i=0;i<=n;i++){const t=i/n;o.push([lerp(lerp(u[0],j[0],t),lerp(j[0],v[0],t),t),lerp(lerp(u[1],j[1],t),lerp(j[1],v[1],t),t)])}for(let i=1;i<=4;i++)o.push([lerp(v[0],b[0],i/4),lerp(v[1],b[1],i/4)]);return o};
const cutPath=(p,k0,k1)=>{const L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const T=L.at(-1),at=s=>{let i=1;while(i<L.length-1&&L[i]<s)i++;const k=(s-L[i-1])/((L[i]-L[i-1])||1);return[lerp(p[i-1][0],p[i][0],k),lerp(p[i-1][1],p[i][1],k)]},o=[];for(let i=0;i<=16;i++)o.push(at(T*lerp(k0,k1,i/16)));return o};
const limb=(col,p,w0,w1,open=1)=>{if(loose){w0*=1.12;w1*=1.12}const A=[],B=[],n=p.length;p.forEach((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,w=lerp(w0,w1,i/(n-1))/2,x=-(b[1]-a[1])/d*w,y=(b[0]-a[0])/d*w;A.push([q[0]+x,q[1]+y]);B.unshift([q[0]-x,q[1]-y])});const all=A.concat(B);c.beginPath();all.forEach((q,i)=>c[i?'lineTo':'moveTo'](...q));if(!open)c.closePath();c.fillStyle=col;c.fill();if(open){const s=p[0];c.save();c.beginPath();c.arc(...s,w0/2-.6,0,TAU);c.fillStyle=col;c.fill();c.restore();c.beginPath();all.forEach((q,i)=>c[i?'lineTo':'moveTo'](...q))}ink();return all};
const joint=(a,b,la,lb,side)=>{const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.max(.01,Math.min(Math.hypot(dx,dy),la+lb-.05)),D=Math.hypot(dx,dy)||1,q=(la*la-lb*lb+d*d)/(2*d),h=Math.sqrt(Math.max(0,la*la-q*q))*side;return[a[0]+dx/D*q-dy/D*h,a[1]+dy/D*q+dx/D*h]};
/* An arm is solved in depth, then flattened: the elbow hangs back and down when the hand is low, down when it reaches
   forward, and outwards when it goes up. It swings round smoothly, so it never pops through or bends the wrong way.
   far 1 = the arm on the right of the picture. out 1 = elbow pushed out to the side, for a hand on the hip */
const elbow=(s,h,l,far,out=0)=>{const dx=h[0]-s[0],dy=h[1]-s[1],d=Math.max(.01,Math.min(Math.hypot(dx,dy),l*.995)),D=Math.hypot(dx,dy)||1,ax=[dx/D,dy/D],up=Math.max(0,Math.min(1,(.55-dy/l)/1.1)),X=far?lerp(lerp(-1,1,up*up*(3-2*up)),1.2,out):-1-out*.3,p=[X,far?.8-out*.4:.8,.55],k=p[0]*ax[0]+p[1]*ax[1],v=[p[0]-k*ax[0],p[1]-k*ax[1],p[2]],m=Math.hypot(...v),e=Math.sqrt(Math.max(0,l*l/4-d*d/4));return[s[0]+ax[0]*d/2+v[0]/m*e,s[1]+ax[1]*d/2+v[1]/m*e]};
const reach=(a,b,l)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return d<=l?b:[a[0]+(b[0]-a[0])*l/d,a[1]+(b[1]-a[1])*l/d]};
const frame=(x,y,a,fn)=>{c.save();c.translate(x,y);c.rotate(a);fn();c.restore()};
const to=(o,a,x,y)=>[o[0]+x*Math.cos(a)-y*Math.sin(a),o[1]+x*Math.sin(a)+y*Math.cos(a)];
const blob=(col,L)=>{for(const[x,y,r]of L){c.beginPath();c.arc(x,y,r+LW/2/Z,0,TAU);c.fillStyle=INK;c.fill()}for(const[x,y,r]of L){c.beginPath();c.arc(x,y,r-LW/2/Z,0,TAU);c.fillStyle=col;c.fill()}};

/* ---- who they are: heights, builds, clothes ---- */
const KIDS={
 avi:{name:'Avi',leg:49,tor:37,arm:41,skin:'#d9935f',hair:'#33242b'},
 meera:{name:'Meera',leg:55,tor:37,arm:42,skin:'#b9754a',hair:'#231c26'},
 ash:{name:'Ash',leg:64,tor:41,arm:47,skin:'#e6ab78',hair:'#4a2f2a'},
 kabir:{name:'Kabir',leg:41,tor:33,arm:36,skin:'#a4623c',hair:'#231c26'}};

/* ---- faces: same construction, different attitude ---- */
function face(k,K,q,t){const m=q.mood,S=K.skin,w=q.wind;
 const jaw=loose?[[-14,-39,15],[15,-39,15],[16.4,-12,13],[10,-1.4,11],[-6,-1.4,11],[-14,-12,12]]:[[-13,-39,13],[14,-39,13],[15.5,-15,10],[8,-2,7],[-4,-2,8],[-13,-13,9]];
 /* behind the head */
 if(k=='meera'){const p=path([-11,-31],[-27-w*4,-32],[-25-w*9,-7+Math.abs(w)*-6]);limb(K.hair,p,9,13,0);const e=p.at(-1);disc(K.hair,e[0],e[1],6.2,6.2,0,0);disc(P.yellow,-13.6,-31,3,4.4,.2)}
 if(k=='kabir')fill(K.hair,[[-15,-31,2],[-15.5,-8,5],[-9,-7,3],[-4,-30,2]]);
 fill(S,jaw);
 if(k!='meera'||1){disc(S,-9.6,-16.5,4.1,5);curve([-10.8,-18.6],[-7.6,-18],[-9.4,-14.6],1.5)}
 /* eyes and brows carry the attitude */
 const E=[[2.6,-18.6],[11.2,-18.8]],shut=m.shut;
 if(k=='ash'){for(const[x,y]of E){c.beginPath();c.roundRect(x-5,y-4.8,9.4,9.4,2.6);c.fillStyle='#fff';c.fill();ink(2)}line([[-2.4,-19.4],[-8,-19.6]],2);line([[7,-19.6],[6.2,-19.6]],2)}
 for(const[x,y]of E){if(shut)curve([x-2.4,y],[x,y+2.4],[x+2.4,y],2);else{c.beginPath();c.ellipse(x+m.look,y+(k=='ash'?.2:0),1.6,loose?1.6:m.wide?3:2.5,0,0,TAU);c.fillStyle=INK;c.fill();if(m.lid&&!loose)line([[x-3,y-2.4],[x+3,y-2.4]],1.9)}}
 const by=k=='ash'?-26.2:loose?-23.6:-24.6,b=loose?m.brow*.6:m.brow,bw=loose?1.9:2.5;line([[-.4,by-b*1.4-m.up],[5,by+b*1.2-m.up]],bw);line([[9.4,by+b*1.2-m.up*1.7],[14,by-b*1.6-m.up*1.7]],bw);
 c.beginPath();c.moveTo(7.6,-16.4);c.quadraticCurveTo(12,-12.4,7.8,-12);ink(1.9);
 const M=m.mouth;if(M=='smirk'){c.beginPath();c.moveTo(3,-7);c.quadraticCurveTo(8,-5,11.4,-9);ink(2)}if(M=='flat')line([[4,-7],[10,-7.4]],2);
 if(M=='grin'||M=='yell'){const d=M=='yell'?7.4:4.6,pts=[[1.6,-9.4,.6],[12,-10.2,.6],[10.4,-9.6+d,4],[4,-9+d,4]];poly(pts,3);c.fillStyle='#8f1f35';c.fill();c.save();poly(pts,3);c.clip();if(M=='yell')disc(P.red,7,-9+d,4,2.6,0,0);flat('#fff',[[0,-12],[13,-12],[13,-7.9],[0,-7.2]]);if(k=='kabir')flat(INK,[[5.4,-11],[7.4,-11],[7.4,-7],[5.4,-7]]);c.restore();poly(pts,3);ink(2)}
 /* hair and hats */
 if(k=='avi'){const n=(x,y,r,z=1)=>[x-w*z*Math.max(0,(-y-30)*.1+(-x)*.06),y,r];blob(K.hair,[n(-13.6,-25,5.2),n(-15.6,-33,6),n(-11,-41,6.6),n(-2.6,-45,6.8),n(6,-44,6.4),n(13,-39,5.4),n(-6,-35,6),n(1.6,-35,5.4),n(8.6,-35.6,4.8)]);flat(K.hair,[[-13,-40],[8,-42],[8,-36],[-10,-31]],2);c.save();c.strokeStyle=loose?'#fff':'#7a5a63';c.lineWidth=1.9;for(const[x,y]of[[-12,-37],[-4,-43],[6,-42]]){c.beginPath();c.arc(x-w,y,2.8,3.3,5.4);c.stroke()}c.restore()}
 if(k=='meera'){fill(K.hair,[[-14.5,-20,2],[-16,-34,8],[-9,-44,9],[8,-44.6,10],[16.4,-36,7],[15.6,-24,1],[11.4,-31,5],[2,-34,6],[-5,-28,4],[-8.6,-21,2]]);curve([-9,-23],[-13-w*2,-12],[-10-w*3,-4],3.4);
  line([[-15.4,-33.6],[-4,-38.6]],5.4);c.strokeStyle=P.orange;c.lineWidth=2.4;c.stroke();for(const x of[1,11.4]){disc(P.orange,x,-39.4,5.8,5.4);disc(P.sky,x+.3,-39.4,3.3,3,0,1);line([[x-.8,-40.2],[x+.6,-41]],1.3)}}
 if(k=='ash'){const u=w*1.6;fill(K.hair,[[-13.6,-20,1],[-15.6,-33,4],[-17-u,-40,1.4],[-11,-42,1.5],[-8-u,-48.6,1.4],[-2,-45.4,1.5],[4-u,-50.4,1.4],[8,-45.4,1.5],[14-u*.6,-47,1.4],[14.6,-41,1.5],[18,-37,1.4],[14.8,-27.6,1],[10.6,-33,1.4],[7,-28.4,1.2],[3,-33.6,1.4],[-1.6,-28.6,1.2],[-5,-33,1.4],[-8.6,-21,1.2]])}
 if(k=='kabir')frame(0,0,-.1,()=>{fill(K.hair,[[-11,-20,1],[-12,-34,1],[12,-34,1],[12.4,-28,2],[7,-30.6,1],[3,-26.6,1.4],[-1,-30.6,1],[-6,-26,2],[-7.6,-20,1]]);fill(P.yellow,[[-13,-31,1],[-12,-46,9],[2,-49,12],[13,-46,9],[14,-31,1]]);flat(P.red,[[-12.4,-38],[13.6,-38],[14,-31.4],[-13,-31.4]]);line([[-12.6,-38],[13.4,-38]]);poly([[-24-w*.6,-29,4],[-12,-36,8],[14,-36,8],[26,-30,4],[14,-28.6,9],[-10,-27.6,9]]);c.fillStyle=P.yellow;c.fill();ink();line([[-15,-31],[-9,-31.8]],1.5);line([[15,-32],[19,-31]],1.5)})}

/* hands: a palm, fingers and a thumb drawn as one shape. +x runs along the forearm; th is the thumb side */
const HANDS={
 rest:[[[0,0],[4,0],7.4],[[4,-1],[8.4,.8],4.6],[[2,-2.4],[5.6,-4.6],3.2]],
 grip:[[[1,0],[4.4,0],9.4],[[1.6,-3.4],[5.4,-3.8],3.4]],
 open:[[[0,0],[4,0],7.6],[[4,-2.4],[10.4,-4.4],3],[[5,0],[11.8,-.2],3],[[4,2.4],[10,4],3],[[1.6,-3],[3.4,-8],3.1]],
 point:[[[0,0],[3.8,.6],8.6],[[4,-2],[13,-2.4],3.1],[[1.4,-3],[4.4,-5.6],3]]};
const hand=(S,h,a,g='rest',th=1)=>frame(h[0],h[1],a,()=>{const L=HANDS[g],go=(col,w)=>{c.strokeStyle=col;c.lineCap='round';for(const[p,q,d]of L){c.lineWidth=d+w;c.beginPath();c.moveTo(p[0],p[1]*th);c.lineTo(q[0],q[1]*th);c.stroke()}};go(INK,LW*2-.4);go(S,0);
 c.beginPath();c.lineCap='butt';c.lineWidth=5.6;c.strokeStyle=S;c.moveTo(-6,0);c.lineTo(0,0);c.stroke();
 if(g=='grip')for(const y of[-.6,2.4])line([[3.6,y*th],[8,y*th]],1.2);if(g=='point')line([[4.4,1.4*th],[7,1.4*th]],1.2);if(g=='rest')line([[5.6,1.6*th],[8.4,2*th]],1.1)});
/* which hand shape: holding something, waving, pointing, or relaxed */
const grip=(q,far,v)=>(far?q.gf:q.gn)||((far?q.toolF:q.toolN)?'grip':v[1]<-.3?'open':'rest');
function prop(k,h,q,t){
 if(k=='avi')frame(h[0],h[1],q.tool,()=>{fill('#a8612f',[[-2.6,8],[2.6,8],[4,-16],[-4,-16]],1);fill(P.cream,[[-4.6,-11],[4.6,-11],[5,-17],[-5,-17]],1);const f=Math.sin(t*11)*1.6,g=Math.sin(t*17+1)*1.2,w=-q.wind*7;fill(P.red,[[-5,-17,3],[-8,-25,5],[-4+w*.5,-32,2],[-1+w+f,-42+g,.6],[4+w*.4,-33,3],[8,-25,5],[5,-17,3]]);flat(P.yellow,[[-3,-18],[-4.4,-24],[w*.5+f*.6,-33+g],[4.4,-24],[3,-18]],2.5)});
 if(k=='meera')frame(h[0],h[1],q.tool,()=>{fill(P.grey,[[-2.4,10,2],[2.4,10,2],[2.4,-13,1],[6,-17,2],[6,-24,1.4],[2.4,-26,1],[2.4,-20,1],[-2.4,-20,1],[-2.4,-26,1],[-6,-24,1.4],[-6,-17,2],[-2.4,-13,1]])});
 if(k=='ash')frame(h[0],h[1],q.tool,()=>{fill(P.blue,[[-3,-20],[15,-20],[15,5],[-3,5]],2);fill('#fff',[[0,-18],[17,-18],[17,3],[0,3]],1.4);for(const y of[-13,-8.6,-4.2])line([[4,y],[13,y]],1.4);for(const y of[-15,-10,-5,0])line([[-3,y],[1.6,y]],1.6)});
 if(k=='kabir')frame(h[0],h[1],q.tool,()=>{c.beginPath();c.moveTo(0,8);c.lineTo(0,-5);c.moveTo(-6.6,-17);c.quadraticCurveTo(-6.6,-6,0,-5);c.quadraticCurveTo(6.6,-6,6.6,-17);ink(4.4+LW*2);c.strokeStyle='#eba44a';c.lineWidth=4.4;c.stroke()})}

const HEAD=1.2;
/* ---- the whole kid ---- */
function draw(ctx,k,q,t=0,o={}){c=ctx;loose=o.loose?1:0;const K=loose?{...KIDS[k],hair:INK}:KIDS[k],S=K.skin,L=K.leg,T=K.tor,A=K.arm;
 const pel=[q.pel[0],-L+q.pel[1]*L],a=q.lean,N=to(pel,a,0,-T),B=(x,y)=>to(N,a,x,y),wn=q.wind;
 const sN=B(-10.4,8),sF=B(9,7.4),hN=[pel[0]-5.6,pel[1]],hF=[pel[0]+5.4,pel[1]];
 const HN=reach(sN,[sN[0]+q.hn[0]*A,sN[1]+q.hn[1]*A],A*.99),HF=reach(sF,[sF[0]+q.hf[0]*A,sF[1]+q.hf[1]*A],A*.99);
 const eN=elbow(sN,HN,A,0,q.on),eF=elbow(sF,HF,A,1,q.of);
 const leg=(h,f,side)=>{const ft=[f[0]*L/55,f[1]*L/55],an=to(ft,f[2],-1,-7),j=joint(h,reach(h,an,L*.99-4),(L-7)*.5,(L-7)*.5,side),p=path(h,j,reach(h,an,L*.99-4),.3);
  const e=p.at(-1),F=[e[0]+(ft[0]-an[0]),e[1]+(ft[1]-an[1])];
  if(k=='avi'){limb(S,p,9,7);limb('#fff',cutPath(p,.74,1),8.6,8.2,0);const s=cutPath(p,0,.46);limb('#4b4f7a',s,13,14.4);shoe(F,f[2],P.white,P.red)}
  if(k=='meera'){limb('#4456b8',p,12.6,11);limb('#a9b8ff',cutPath(p,.82,.93),12.6,12.8,0);shoe(F,f[2],P.orange,INK,1)}
  if(k=='ash'){limb('#c79a63',p,12,10.6);shoe(F,f[2],P.green,P.white)}
  if(k=='kabir'){limb(S,p,8.6,6.8);limb(P.sky,cutPath(p,0,.62),13,17);sandal(F,f[2],S)}
  /* fold marks on the trousers */
  if(loose&&k!='avi'){const m=cutPath(p,k=='kabir'?.2:.42,k=='kabir'?.34:.54);line([to(m[2],0,2.4,0),to(m[14],0,-1.6,0)],1.7)}
  if(k=='avi'&&side==q.kn&&h==hN){const m=cutPath(p,.5,.62);frame(m[8][0],m[8][1],Math.atan2(m[16][1]-m[0][1],m[16][0]-m[0][0])-Math.PI/2,()=>{fill(P.pink,[[-1,-2.4],[4.6,-2.4],[4.6,2.2],[-1,2.2]],1)})}};
 const shoe=(f,r,col,sole,boot)=>frame(f[0],f[1],r,()=>{if(boot)fill(col,[[-6.4,-14,1],[5.6,-14,1],[6,-7,2],[13,-5.6,4],[14,0,1],[-6.6,0,1]]);else fill(col,[[-6,-8.6,2],[4,-8.6,2],[13,-5,5],[13.6,0,1],[-6.6,0,1]]);if(sole==INK)flat(INK,[[-7.6,-2.6],[14.8,-2.6],[15,1],[-7.6,1]],1);else{flat(sole,[[-6,-2.9],[12.8,-2.9],[12.8,-.6],[-6,-.6]]);line([[-6,-3.2],[13,-3.2]],1.6)}if(!boot)line([[3,-7.4],[5.6,-5.4]],1.6)});
 const sandal=(f,r,S)=>frame(f[0],f[1],r,()=>{fill(S,[[-4.4,-8,1],[3,-8,1],[11,-4.4,3],[11,-1.4,1],[-5,-1.4,2]]);fill('#7a4526',[[-6.4,-2.6],[13,-2.6],[13,.8],[-6.4,.8]],1.4);curve([1,-2.8],[4,-9],[8,-3.4],3);line([[-5,-6],[3,-6.6]],2.6)});
 const arm=(s,e,h,far)=>{const p=path(s,e,h,.26),ha=Math.atan2(h[1]-e[1],h[0]-e[0]);const hold=far?q.toolF:q.toolN;
  const sleeve=()=>{if(k=='avi'){limb(P.red,cutPath(p,0,.93),12,11.6);limb('#d93f49',cutPath(p,.84,.95),11.4,10.4,0)}
   if(k=='meera'){limb(S,p,8,6.6);limb(P.yellow,cutPath(p,0,.36),12,13)}
   if(k=='ash'){limb(S,p,8,6.6);limb(P.green,cutPath(p,0,.62),12.4,12.8);limb('#0b9a5e',cutPath(p,.53,.65),13.6,13.6,0)}
   if(k=='kabir'){limb(S,p,7.6,6.2);const s=cutPath(p,0,.42);limb('#fff',s,11.4,13);const z=cutPath(s,.5,.72);c.beginPath();z.forEach((q,i)=>c[i?'lineTo':'moveTo'](...q));c.strokeStyle=P.red;c.lineCap='butt';c.lineWidth=10.2;c.stroke()}};
  if(hold&&k!='ash'&&!q.over)prop(k,h,q,t);if(k=='ash'&&hold&&!far)prop(k,h,q,t);
  if(k=='ash'&&hold&&far){sleeve();prop(k,h,q,t);hand(S,h,ha,'grip');return}
  sleeve();if(loose&&(k=='avi'||k=='ash')&&!far){const m=cutPath(p,.32,.44);line([to(m[0],0,-1.4,0),to(m[16],0,1.6,0)],1.7)}hand(S,h,ha,q.pull>.5&&!far?'grip':grip(q,far,far?q.hf:q.hn));if(k=='meera'&&!far)frame(h[0],h[1],ha,()=>line([[-4,-3.4],[-4,3.4]],1.5))};
 const neckBase=B(1,2);
 /* order: far arm, bag, legs, body, head, near arm */
 if(k=='kabir'&&q.pull){/* bands drawn later */}
 if(!q.farOver)arm(sF,eF,HF,1);
 if(k=='ash')frame(...B(-13,T+3),a+q.wind*.25,()=>{for(const[x,h,col]of[[-11,-9,P.purple],[-4,-11,P.yellow]])fill(col,[[x,h],[x+7,h],[x+7,6],[x,6]],1);fill('#a8612f',[[-14,-3,3],[8,-3,3],[7,17,5],[-13,17,5]]);fill('#c98245',[[-14,-3,3],[8,-3,3],[7,7,5],[-13,7,5]]);disc(P.yellow,-3,7,1.9)});
 leg(hF,q.ff,q.kf);leg(hN,q.fn,q.kn);
 frame(N[0],N[1],a,()=>{
  const nk=[[-4,-8],[5,-8],[6,5],[-5.6,5]];fill(S,nk,1);
  if(k=='avi'){fill(P.red,[[-6,-1,3],[7,-1,3],[12.6,4,6],[13,T+4,3],[-13.4,T+4,3],[-13.6,4,6]]);flat('#d93f49',[[-13,T-1],[12.6,T-1],[12.4,T+3],[-12.8,T+3]]);line([[-13,T-1.6],[13,T-1.6]],1.8);
   fill('#d93f49',[[-9.4,-4,4],[9.6,-4,4],[8.6,4,4],[2,7.6,3],[-9,5,4]]);poly([[-4,-4],[6,-4],[3.4,2.6],[-1,2.6]],2);c.fillStyle=S;c.fill();ink(1.8);line([[1,7],[.6-wn,14]],1.7);line([[5,6.4],[5.4-wn,12.6]],1.7);line([[-5,T-3],[-3.4,T-13],[9,T-13],[10.4,T-3]],1.8)}
  if(k=='meera'){fill(P.yellow,[[-6,-1,3],[7,-1,3],[11.4,4,6],[11.6,T,3],[-11.8,T,3],[-12.2,4,6]]);const o='#4456b8';poly([[-7.4,13,2],[8.4,13,2],[9.4,22,3],[12,25,2],[12.4,T+6,3],[-12.6,T+6,3],[-12,25,2],[-8.6,22,3]]);c.fillStyle=o;c.fill();ink();line([[8,.5],[6.6,13.6]],3+LW*1.6);c.strokeStyle=o;c.lineWidth=3;c.stroke();
   line([[-7.6,.5],[-6,13.6]],3+LW*1.6);c.strokeStyle=o;c.lineWidth=3;c.stroke();disc(P.white,-5.8,15.4,1.8,1.8,0,1);disc(P.white,6.4,15.4,1.8,1.8,0,1);poly([[-4,18],[5,18],[5,25],[-4,25]],1.6);ink(1.7);fill('#7a4526',[[-13,T-5],[12.6,T-5],[12.6,T],[-13,T]],1);fill(P.orange,[[-13,T-3],[-6,T-3],[-6.4,T+8],[-12.6,T+8]],2);fill(P.yellow,[[-1.6,T-6],[3,T-6],[3,T+1],[-1.6,T+1]],1)}
  if(k=='ash'){fill(P.white,[[-6,-1,3],[7,-1,3],[11,4,6],[11,T+2,2],[-11,T+2,2],[-12,4,6]]);curve([-4.4,-.6],[1.4,5],[6,-.6],1.8);disc(P.orange,3.4,18,4.2,4.2,0,1);line([[3.4,14],[3.4,22]],1.4);
   fill(P.green,[[6,-1,2],[12.6,4,6],[14+wn,T+7,2],[8.4+wn,T+7,2],[9.4,20,3]]);fill(P.green,[[-6,-1.4,2],[-2.4,16,4],[-1.6-wn,T+7,2],[-14.4-wn,T+7,2],[-13.4,4,6]]);line([[-10.6,T-5],[-4.6,T-5]],1.8);line([[8.6,1],[-12.6,T+3]],3+LW*1.5);c.strokeStyle='#a8612f';c.lineWidth=3;c.stroke();fill('#0b9a5e',[[-6.6,-3.4,1.6],[-1,5,1],[-5.4,9.4,1],[-9.6,1,2]]);fill('#0b9a5e',[[6.6,-3.4,1.6],[10,1,2],[8.6,8,1],[5.4,4,1]])}
  if(k=='kabir'){const s=[[-6,-1,3],[7,-1,3],[11.4,4,6],[12,T+4,3],[-12.4,T+4,3],[-12.2,4,6]];fill('#fff',s);inside(s,3,()=>{for(let y=11;y<T+4;y+=10)flat(P.red,[[-15,y],[15,y],[15,y+4.8],[-15,y+4.8]])});fill(P.green,[[-8,-4,3],[9,-4,3],[9.6,3,3],[3,6,3],[-7.6,4,3]]);fill(P.green,[[3,3,2],[8,3,2],[11-wn*5,14-Math.abs(wn)*4,1],[6-wn*5,16-Math.abs(wn)*4,1]])}
 });
 const Hh=B(.6,-3);frame(Hh[0],Hh[1],a*.35+q.tilt,()=>{Z=HEAD;c.scale(Z,Z);face(k,K,q,t);Z=1});
 if(k=='kabir'&&q.pull>.02){const u=x=>to(HF,q.tool,x,-16),m=[HN[0]+4,HN[1]-1];if(q.farOver)arm(sF,eF,HF,1);c.beginPath();c.moveTo(...u(-6));c.lineTo(...m);c.lineTo(...u(6));ink(1.9)}
 else if(q.farOver)arm(sF,eF,HF,1);
 arm(sN,eN,HN,0);
 /* where things can be drawn on top: head position and tilt, and the back */
 return{head:[Hh[0],Hh[1],a*.35+q.tilt],back:[N[0],N[1],a]}}

/* ---- poses ---- */
const mood=(mouth,brow=0,up=0,o={})=>({mouth,brow,up,look:0,lid:0,wide:0,...o});
const base={pel:[0,0],lean:0,tilt:0,ff:[11,0,0],fn:[-9,0,0],kf:-1,kn:-1,hf:[.2,.96],hn:[-.12,.97],of:0,on:0,gf:'',gn:'',tool:0,wind:.12,pull:0,mood:mood('smirk')};
const REST={
 avi:{...base,pel:[-1,.015],lean:-.05,tilt:-.05,hf:[.7,-.42],toolF:1,tool:.08,hn:[.06,.62],ff:[14,0,0],fn:[-12,0,0],mood:mood('grin',.6)},
 meera:{...base,pel:[-2,.01],lean:-.03,tilt:.03,hn:[-.52,.3],toolN:1,tool:-.95,hf:[.02,.62],of:1,ff:[13,0,0],fn:[-8,0,0],mood:mood('smirk',.3,0,{lid:1})},
 ash:{...base,lean:.02,tilt:.05,hf:[.4,.34],toolF:1,farOver:1,tool:.06,hn:[.02,.97],ff:[10,0,0],fn:[-8,0,0],mood:mood('flat',0,1.2,{look:.6})},
 kabir:{...base,pel:[-3,.05],lean:-.08,tilt:-.04,hf:[.94,-.16],toolF:1,tool:.12,hn:[.22,.02],pull:1,ff:[17,0,0],fn:[-15,0,0],mood:mood('grin',.55)}};
/* each kid claims an answer in character */
const CLAIM={
 avi:{pel:[0,-.24],lean:.05,tilt:-.14,hf:[.66,-.74],hn:[-.75,-.5],ff:[17,-20,-.1],fn:[-15,-13,.7],mood:mood('yell',1,0),tool:.05},
 meera:{pel:[3,.02],lean:.07,tilt:-.03,hn:[-.55,.24],hf:[.98,-.12],of:0,gf:'point',ff:[18,0,0],fn:[-13,0,0],mood:mood('grin',.8),tool:-1},
 ash:{pel:[0,-.03],lean:0,tilt:-.1,hn:[-.34,-.93],hf:[.4,.36],ff:[7,0,.0],fn:[-7,-2,.22],mood:mood('yell',-.4,2,{wide:1})},
 kabir:{pel:[0,-.36],lean:-.06,tilt:-.12,hn:[-.6,-.78],hf:[.62,-.74],ff:[15,-26,.2],fn:[-14,-23,.5],mood:mood('yell',.7,1),tool:.3,pull:0}};
const num=(a,b,k)=>typeof a=='number'&&typeof b=='number'?lerp(a,b,k):Array.isArray(a)?a.map((v,i)=>num(v,b[i],k)):k<.5?a:b;
/* hands travel on an arc around the shoulder, never in a straight line through the body. A big swing goes round the outside */
const swing=(p,q,k,far)=>{const A=Math.atan2(p[1],p[0]),r=Math.hypot(...p);let d=Math.atan2(q[1],q[0])-A;d-=TAU*Math.round(d/TAU);if(Math.abs(d)>2.2){const m=A+d/2;if((far?-1:1)*Math.cos(m)>0)d-=Math.sign(d)*TAU}const R=Math.max(.12,lerp(r,Math.hypot(...q),k)),e=A+d*k;return[R*Math.cos(e),R*Math.sin(e)]};
const mix=(a,b,k)=>{const o={...a,...b};o.hf=swing(a.hf,b.hf||a.hf,k,1);o.hn=swing(a.hn,b.hn||a.hn,k,0);for(const n of['pel','lean','tilt','ff','fn','tool','wind','pull','of','on'])o[n]=num(a[n]??base[n],b[n]??a[n],k);o.gf=(k<.5?a:b).gf||'';o.gn=(k<.5?a:b).gn||'';o.mood=k<.5?a.mood:b.mood??a.mood;return o};
const breathe=(q,t,i)=>{const s=Math.sin(t*2.2+i),u=Math.sin(t*2.2+i-.7);return{...q,pel:[q.pel[0],q.pel[1]+.006*(1+s)],tilt:q.tilt+.015*u,hn:[q.hn[0],q.hn[1]+.01*u],hf:[q.hf[0],q.hf[1]+.012*u],wind:q.wind+.1*Math.sin(t*1.7+i),mood:(t+i*1.31)%3.7<.13?{...q.mood,shut:1}:q.mood}};
/* walk: one foot carries the weight back while the other swings through. Each kid has a gait */
const GAIT={avi:{step:19,rate:1.55,lean:.1,bob:.03,arm:.5,lift:12},meera:{step:20,rate:1.35,lean:.03,bob:.02,arm:.32,lift:8},ash:{step:23,rate:1.12,lean:.0,bob:.018,arm:.18,lift:7},kabir:{step:18,rate:1.9,lean:.08,bob:.055,arm:.55,lift:16}};
function walk(k,t){const g=GAIT[k],R=REST[k],f=o=>{const u=((t*g.rate+o)%1+1)%1;if(u<.55){const v=u/.55;return[lerp(g.step,-g.step,v),0,v<.15?lerp(-.25,0,v/.15):v>.75?lerp(0,.5,(v-.75)/.25):0]}const v=(u-.55)/.45;return[lerp(-g.step,g.step,v*v*(3-2*v)),-g.lift*Math.sin(v*Math.PI),lerp(.6,-.25,v)]};
 const s=Math.cos(t*g.rate*TAU),d=Math.cos(t*g.rate*2*TAU);const q={...base,pel:[0,.035+g.bob*d],lean:g.lean,tilt:-g.lean*.5+.02*d,ff:f(0),fn:f(.5),hn:[g.arm*s*.9,.9],hf:[-g.arm*s*.9,.9],wind:.75+.25*d,mood:R.mood};
 if(k=='avi'){q.hf=[.7+.04*s,-.4+.05*d];q.toolF=1;q.tool=.12}if(k=='meera'){q.hn=[-.5,.3+.03*d];q.toolN=1;q.tool=-.95}if(k=='ash'){q.hf=[.42,.32+.02*d];q.toolF=1;q.farOver=1;q.tool=.06}if(k=='kabir'){q.toolN=1;q.tool=2.2+.3*s}if(R.carry)Object.assign(q,R.carry(s,d));return q}
return{draw,REST,CLAIM,walk,mix,breathe,KIDS,GAIT,P,INK,base,tools:x=>(c=x,loose=1,Z=1,{c:x,zoom:z=>Z=z,fill,flat,line,curve,disc,poly,ink,frame,blob,limb,path,cutPath,joint,reach,to,hand,inside,elbow,grip})}})();
