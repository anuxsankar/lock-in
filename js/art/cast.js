/* The grown-ups and the goat, in the same loose ink as the kids. Uses the drawing tools and poses from line.js.
   Same units: feet at y 0, up is negative. Everyone faces right; flip the canvas to face left. */
const Cast=(()=>{
const T0=Line.tools,{P,INK,REST,CLAIM,GAIT,base}=Line;let D;
const WHO={
 farmer:{name:'Goat farmer',leg:66,tor:58,arm:56,sh:17,skin:'#d9935f',cuff:'#ff831e',wrist:15},
 keeper:{name:'Lighthouse keeper',leg:80,tor:62,arm:60,sh:14,skin:'#f0b98d',cuff:'#ffbd45',wrist:15},
 baker:{name:'Baker',leg:62,tor:54,arm:50,sh:15,skin:'#a4623c',cuff:'#ff9ecb',wrist:11},
 money:{name:'Sonny Fairweather',leg:88,tor:60,arm:60,sh:16,skin:'#f3cfae',cuff:'#5b4a86',wrist:11},
 pickles:{name:'Mr. Pickles',leg:58,tor:54,arm:52,sh:15,skin:'#efc09a',cuff:'#6f9e3c',wrist:12},
 gang:{name:'The muscle',leg:72,tor:52,arm:52,sh:15,skin:'#c98a5c',cuff:'#4f7d3a',wrist:12},
 books:{as:'gang',name:'The books',leg:54,tor:46,arm:45,sh:13,skin:'#f0c3a0',cuff:'#4f7d3a',wrist:12},
 door:{as:'gang',name:'The door',leg:88,tor:56,arm:58,sh:16,skin:'#8f5636',cuff:'#4f7d3a',wrist:12}};
const mood=(mouth,brow=0,up=0,o={})=>({mouth,brow,up,look:0,lid:0,wide:0,...o});
const B={...base,wind:.1};
Object.assign(REST,{
 farmer:{...B,lean:.02,hf:[.5,.12],toolF:1,tool:.03,hn:[-.2,.62],ff:[13,0,0],fn:[-13,0,0],mood:mood('flat',-.7,.6)},
 keeper:{...B,lean:.13,tilt:.02,hf:[.6,.3],toolF:1,hn:[-.12,.96],ff:[9,0,0],fn:[-8,0,0],mood:mood('flat',-.4,0,{lid:1})},
 baker:{...B,lean:-.04,tilt:.03,hf:[.72,.1],toolF:1,hn:[-.1,.56],ff:[11,0,0],fn:[-10,0,0],mood:mood('grin',-.3,1)},
 money:{...B,lean:.06,tilt:.06,hf:[.62,.1],toolF:1,tool:.04,pull:0,hn:[-.34,.62],ff:[13,0,0],fn:[-7,0,0],mood:mood('grin',-.5,1.2)},
 pickles:{...B,lean:.1,tilt:.04,hf:[.5,.5],hn:[-.02,-.1],ff:[13,0,0],fn:[-12,0,0],mood:mood('teeth',1.1,-.4,{look:.7})},
 gang:{...B,lean:.04,hf:[-.1,.36],of:1,hn:[.34,.42],ff:[12,0,0],fn:[-12,0,0],mood:mood('flat',.7,0,{lid:1})},
 books:{...B,lean:.04,tilt:.04,hf:[.6,.24],toolF:1,hn:[.36,.3],gn:'point',ff:[9,0,0],fn:[-9,0,0],mood:mood('flat',.3,.6,{lid:1})},
 door:{...B,lean:-.03,tilt:.03,hf:[.14,.8],toolF:1,gf:'grip',hn:[-.06,.97],ff:[14,0,0],fn:[-13,0,0],mood:mood('flat',.2,0,{lid:1})}});
/* what stays in hand while they walk. s swings with the stride, d bobs twice per stride */
const CARRY={farmer:(s,d)=>({hf:[.56+.1*s,.16],toolF:1,tool:.05+.07*s}),keeper:(s,d)=>({hf:[.56,.34+.03*d],toolF:1}),baker:(s,d)=>({hf:[.7,.12+.03*d],toolF:1}),
 money:(s,d)=>({hf:[.5,.2+.03*d],toolF:1,tool:.05,hn:[-.2+.16*s,.66],umb:-.1-.22*s}),pickles:(s,d)=>({hn:[-.02,-.1],hf:[.35-.3*s,.62]})};
CARRY.books=(s,d)=>({hf:[.56,.24+.03*d],toolF:1});CARRY.door=s=>({hf:[-.2*s,.93],toolF:1});
for(const k in CARRY)REST[k].carry=CARRY[k];
Object.assign(CLAIM,{
 farmer:{pel:[0,0],lean:-.05,tilt:-.1,hf:[.6,-.3],tool:.16,hn:[-.72,-.42],mood:mood('yell',-.8,2)},
 keeper:{pel:[0,.03],lean:.2,tilt:-.1,hf:[.6,-.62],hn:[-.3,.8],mood:mood('yell',-.6,1.4)},
 baker:{pel:[1,.01],lean:.09,tilt:-.05,hf:[.94,-.14],hn:[-.74,-.3],mood:mood('grin',-.5,2)},
 money:{pel:[4,.05],lean:.2,tilt:-.08,hf:[.86,-.34],tool:-.05,pull:1,hn:[-.5,.55],ff:[22,0,0],mood:mood('grin',-.3,2)},
 pickles:{pel:[0,-.12],lean:.26,tilt:-.14,hf:[.72,-.55],hn:[0,-.14],ff:[20,-16,-.1],fn:[-16,-9,.6],mood:mood('yell',1.2,.6)},
 books:{lean:.12,tilt:-.04,hf:[.8,-.1],hn:[.52,.3],gn:'point',mood:mood('yell',.6,1)},
 door:{lean:.08,hf:[.86,.14],toolF:0,gf:'open',hn:[-.1,.94],mood:mood('grin',.3,1)},
 gang:{pel:[2,.03],lean:.1,tilt:-.04,hf:[.95,-.1],of:0,gf:'point',hn:[-.16,.56],on:1,ff:[18,0,0],mood:mood('yell',1,0)}});
Object.assign(GAIT,{farmer:{step:18,rate:1.2,lean:.03,bob:.03,arm:.3,lift:8},keeper:{step:16,rate:1,lean:.14,bob:.015,arm:.15,lift:5},baker:{step:17,rate:1.5,lean:0,bob:.03,arm:.3,lift:8},money:{step:24,rate:1.1,lean:.06,bob:.015,arm:.2,lift:9},pickles:{step:19,rate:2,lean:.2,bob:.05,arm:.5,lift:14},gang:{step:20,rate:1.5,lean:.08,bob:.03,arm:.4,lift:9},books:{step:15,rate:2,lean:.06,bob:.02,arm:.2,lift:7},door:{step:24,rate:1.05,lean:.02,bob:.03,arm:.35,lift:9}});

/* ---- faces ---- */
function face(k,S,q,id){const{fill,flat,line,curve,disc,poly,ink,c}=D,m=q.mood,w=q.wind;
 const jaw={farmer:[[-14,-38,12],[15,-38,12],[17,-12,12],[11,2,10],[-6,2,10],[-15,-12,10]],keeper:[[-12,-42,10],[12,-42,10],[14,-14,10],[9,3,9],[-4,3,8],[-12,-10,9]],baker:[[-15,-36,14],[16,-36,14],[18,-12,13],[11,0,12],[-6,0,12],[-15,-11,12]],money:[[-12,-42,8],[14,-42,8],[15,-14,6],[12.6,3,5],[-1,4,6],[-12,-10,8]],pickles:[[-13,-38,10],[14,-38,10],[15.6,-10,9],[8,3,9],[-3,3,9],[-14,-8,10]],gang:[[-13,-40,8],[14,-40,8],[15.6,-10,7],[12,2,6],[-6,2,7],[-13,-10,8]]}[k];
 if(k=='baker'){D.blob(INK,[[-13,-26,7],[-16,-17,6.4],[-13,-9,5.4]])}
 fill(S,jaw);
 disc(S,-9,-16,4.2,5.4);curve([-10.2,-18],[-7,-17.6],[-8.8,-13.6],1.5);
 if(k=='baker')disc(P.yellow,-9.4,-8.6,2.3);
 const ey=-19,E=[3,11.4];if(k=='gang'){fill(INK,[[-13,-24,2],[16.6,-24,2],[16.8,-14,3],[8,-15,3],[1,-13,3],[-13,-17,2]]);for(const x of E)disc('#fff',x+.4,ey,3.6,3.2,0,0)}
 for(const x of E){if(m.shut)curve([x-2.4,ey],[x,ey+2.4],[x+2.4,ey],2);else{c.beginPath();c.arc(x+m.look,ey,1.7,0,7);c.fillStyle=INK;c.fill();if(m.lid)line([[x-3,ey-2.2],[x+3,ey-2.2]],1.7)}}
 /* tired eyes for the ones who work for a living */
 if(k=='keeper'||k=='farmer')for(const x of E)curve([x-2.4,ey+4],[x,ey+5.4],[x+2.4,ey+4],1.2);
 if(k=='money')for(const[x,d]of[[-2.4,1],[16,-1]])curve([x,ey+1],[x-1.4*d,ey+3],[x,ey+5.4],1.2);
 if(k=='pickles'&&m.sweat){const y=-36+(q.t*13%9);if(q.t%3<2)fill(P.sky,[[-17,y+5,2],[-15,y,.4],[-13,y+5,2],[-15,y+8,2]])}
 const by=-25,b=m.brow*.7,wh=k=='farmer'||k=='keeper';for(const[x0,x1,d]of[[-.6,5.4,1],[8.6,14,-1]]){const L=[[x0,by-b*1.5*d-m.up],[x1,by+b*1.5*d-m.up]];if(k=='gang');else if(wh){line(L,5);c.strokeStyle='#fff';c.lineWidth=2.6/1.15;c.stroke()}else line(L,k=='pickles'?3:2.1)}
 const M=m.mouth,open=M=='yell'||M=='grin';
 const mouth=(x,y,W,h)=>{const p=[[x,y,.6],[x+W,y-.6,.6],[x+W-1.6,y+h,4],[x+2,y+h,4]];poly(p,3);c.fillStyle='#8f1f35';c.fill();c.save();poly(p,3);c.clip();flat('#fff',[[x-1,y-2],[x+W+1,y-2],[x+W+1,y+2],[x-1,y+2.2]]);if(k=='money')flat(P.yellow,[[x+W*.55,y-2],[x+W*.8,y-2],[x+W*.8,y+2.2],[x+W*.55,y+2.2]]);c.restore();poly(p,3);ink(1.8)};
 const say=(x,y,W)=>open?mouth(x,y,W,M=='yell'?7:4.4):M=='smirk'?curve([x+1,y+2],[x+W*.6,y+4],[x+W,y-1],1.9):line([[x+2,y+2],[x+W-1,y+1.6]],1.9);
 if(k=='farmer'){fill('#fff',[[-11,-16,3],[-5,-10,4],[4,-13,3],[17,-13,3],[18,2,6],[12+w*2,15,5],[5+w*3,19,3],[-3+w*2,13,5],[-11,2,6]]);say(3,-6,10);fill('#fff',[[-1,-7,3],[4,-13,4],[8,-11,2],[12,-13,4],[18,-7,3],[8,-7.4,2]])}
 if(k=='keeper'){say(3,-5,8);fill('#fff',[[-3,-3,3],[2,-11,4],[8,-9,2],[14,-11,4],[18,-3,3],[8,-5.4,2]])}
 if(k=='baker'){flat('#d9785a',[[-3,-13],[2,-13],[2,-10],[-3,-10]],2);say(2.4,-9,10.6)}
 if(k=='money'){say(1,-7,12.4);curve([-1.4,-9.4],[-2.6,-7],[-1,-4.6],1.3)}
 if(k=='gang')say(2.4,-7,9);
 if(k=='pickles'){if(M=='teeth'){const p=[[1,-5.6,1],[13,-6,1],[12,-.6,2],[2,-.4,2]];poly(p);c.fillStyle='#fff';c.fill();ink(1.8);for(const x of[4.4,7.4,10.4])line([[x,-5.6],[x,-.8]],1.2)}else say(2,-5.6,10);fill(INK,[[7,-12,2],[13,-11,2],[21,-12,.6],[15,-6.6,3],[7,-8.4,2],[-1,-6.6,3],[-6.6,-12,.6],[1,-11,2]]);curve([20,-11.6],[25,-14],[22,-17.4],2.4);curve([-5.6,-11.6],[-10.6,-14],[-7.6,-17.4],2.4)}
 /* noses */
 if(k=='farmer')disc('#e07c5b',9.4,-14,4.4,3.8);
 if(k=='keeper'){poly([[6,-20,1],[10,-19,1],[21,-12,3],[17,-8.6,3],[6,-9.6,2]]);c.fillStyle='#eba883';c.fill();ink(1.9)}
 if(k=='baker')curve([7,-17],[13,-12.6],[7,-12],1.9);
 if(k=='money'||k=='gang')curve([7.4,-18],[13,-12.4],[7.4,-11.6],1.9);if(k=='pickles')disc('#e58f78',9.6,-14.4,4,3.6)
 /* hats */
 if(k=='farmer'){fill('#fff',[[-15,-32,2],[-14.6,-16,3],[-9,-20,2],[-8,-32,2]]);fill('#7fa650',[[-17,-30,4],[-16,-44,9],[4,-47,10],[17,-40,6],[17,-32,2]]);fill('#7fa650',[[2,-36,3],[17,-37,4],[27,-30,3],[14,-29,3]]);line([[3,-46],[4,-42]],1.6)}
 if(k=='keeper'){fill('#fff',[[-13,-34,2],[-13,-14,4],[-7,-18,2],[-6,-34,2]]);fill(P.yellow,[[-12,-34,1],[-11,-50,8],[1,-55,9],[12,-50,8],[13,-35,1]]);fill(P.yellow,[[-28-w*4,-18,3],[-14,-38,7],[13,-39,7],[21,-32,3],[12,-31,5],[-10,-29,6]]);line([[-10,-39],[11,-40]],1.6)}
 if(k=='baker'){flat(INK,[[-15,-34],[15,-34],[14,-27],[3,-31],[-8,-25],[-14,-20]],3);fill('#fff',[[-15,-42,6],[-22-w*2,-52,7],[-12-w*2,-64,8],[0-w*2,-60,4],[10-w*2,-65,8],[21-w,-52,7],[15,-42,6]]);fill('#fff',[[-15,-44,2],[15,-45,2],[16,-34,2],[-15,-32,2]]);curve([-6,-46],[-8,-51],[-6,-55],1.5);curve([6,-46],[8,-52],[6,-56],1.5)}
 if(k=='money'){fill('#d9d6e3',[[-14,-22,1.4],[-16.4,-36,6],[-12,-46,8],[2,-55-w*2,9],[17,-52-w*2,8],[18,-42,6],[11,-38,4],[-3,-36,5],[-8,-31,3],[-9.4,-23,1.4]]);curve([-9,-38],[-2,-47],[11,-47],1.5);curve([-12,-31],[-8,-40],[0,-42],1.3)}
 if(id=='books'){fill('#c9c6d2',[[-14,-22,2],[-16,-36,8],[-8,-47,9],[8,-47,9],[16,-36,8],[15,-30,2],[2,-34,6],[-7,-22,2]]);disc('#c9c6d2',-9,-50,7,6.4);curve([-12,-50],[-9,-54],[-6,-51],1.3);line([[14,-41],[-2,-61]],3+3);D.c.strokeStyle=P.yellow;D.c.lineWidth=3;D.c.stroke();fill('#7fb04a',[[-15,-36,1],[14,-39,1],[26,-31,3],[14,-31,2],[-15,-31,1]])}
 if(id=='door'){fill('#4f7d3a',[[-15,-33,2],[-14,-47,10],[1,-51,11],[14,-46,9],[15,-34,2]]);fill('#7fb04a',[[-12,-38,2],[-28,-34,3],[-28,-30,3],[-12,-31,2]]);disc('#7fb04a',1,-50,2.4,1.8);poly([[6,-6,2],[13,-6,2],[12,3,4],[5,3,4]]);fill(INK,[[4,-1,2],[12,-1,2],[11,5,3],[5,5,3]])}
 if(id=='gang'){fill('#4f7d3a',[[-15,-34,2],[-14,-50,10],[2,-55,11],[15,-49,10],[16,-34,2]]);fill('#7fb04a',[[-16,-37,2],[17,-38,2],[17,-29,2],[-16,-28,2]])}
 if(k=='pickles'){D.blob(INK,[[-13.6,-27,4],[-14.4,-20,3.6]]);fill('#4a6b2a',[[-13,-36,1],[-12,-50,9],[1,-55,10],[13,-50,9],[14,-36,1]]);flat(P.yellow,[[-12.4,-41],[13.4,-41],[13.6,-37],[-12.6,-37]]);line([[-12.4,-41.4],[13.4,-41.4]],1.6);fill('#4a6b2a',[[-19,-39,3],[20,-40,3],[22,-35,3],[-20,-33.6,3]])}}

/* ---- things they carry ---- */
function prop(k,h,q,t){const{fill,flat,line,curve,disc,ink,frame,c}=D;
 if(k=='farmer')frame(h[0],h[1],q.tool,()=>{const r=()=>{c.beginPath();c.moveTo(0,-h[1]);c.lineTo(0,-62);c.bezierCurveTo(0,-84,24,-84,22,-66);c.quadraticCurveTo(20,-56,12,-60)};r();ink(8.6);c.strokeStyle='#b06f3a';c.lineWidth=4.6;c.stroke()});
 if(k=='keeper')frame(h[0],h[1],Math.sin(t*2)*.07+q.wind*.1,()=>{c.beginPath();c.arc(0,9,7,Math.PI,0);ink(2);fill(P.blue,[[-8,8],[8,8],[10,13],[-10,13]],1);fill('#fff3a8',[[-8,13],[8,13],[8,32],[-8,32]],1);const f=Math.sin(t*13);fill(P.orange,[[-3.6,30,3],[-3,22,3],[f,15,1],[3.4,23,3],[3.4,30,3]]);line([[-8,13],[-8,32]],1.6);line([[8,13],[8,32]],1.6);fill(P.blue,[[-10,31],[10,31],[10,36],[-10,36]],1)});
 /* the books: a calculator that prints your bill as it goes. the door: a case that is always locked */
 if(k=='books')frame(h[0]+3,h[1]-4,.06,()=>{const n=.5+.5*Math.sin(t*1.3),L=20+n*16,x=Math.sin(t*2)*2;fill('#fff',[[8,-8],[18,-8],[18+x,-8-L*.5],[24+x,-8-L],[14+x,-8-L],[8+x,-8-L*.5]],2);for(let y=5;y<L-3;y+=5)line([[11+x*y/L,-8-y],[16+x*y/L,-8-y]],1.2);fill('#2f3b2a',[[-4,-9],[22,-9],[22,9],[-4,9]],2);flat('#d8f5a8',[[-1,-6],[19,-6],[19,-1],[-1,-1]],1);for(let i=0;i<8;i++)disc(i==7?P.red:'#fff',1+i%4*5.4,2.4+(i>3)*3.8,1.4,1.2,0,0)});
 if(k=='door')frame(h[0],h[1],q.wind*.1,()=>{D.c.beginPath();D.c.arc(0,5,6,Math.PI,0);ink(4);fill('#a8612f',[[-21,6],[21,6],[21,35],[-21,35]],3);line([[-21,17],[21,17]],1.7);fill(P.yellow,[[-4,14],[4,14],[4,21],[-4,21]],1);fill(P.cream,[[8,23],[17,22],[17,30],[8,31]],1)});
 if(k=='baker')frame(h[0]+8,h[1]-5,0,()=>{for(const[x,y]of[[-12,-6],[4,-7],[19,-6],[-4,-14],[12,-14]]){disc('#e6963f',x,y,8.6,6.4);curve([x-3.6,y-2.6],[x-1,y-5],[x+2.4,y-4],1.4)}fill('#c9ccd6',[[-24,-2],[31,-2],[28,3],[-21,3]],1.4);for(let i=0;i<2;i++){const u=(t*.4+i/2)%1;c.save();c.globalAlpha=1-u;curve([i*13-4,-23-u*14],[i*13+2,-28-u*14],[i*13-3,-34-u*14],1.6);c.restore()}});
 /* the contract: pull 0 is one page, pull 1 rolls all the way to the floor */
 if(k=='money')frame(h[0],h[1],q.tool*(1-q.pull),()=>{const p=Math.max(0,q.pull),L=30+p*(-h[1]-44),n=18,A=[],R=[];for(let i=0;i<=n;i++){const u=i/n,y=-10+u*L,x=Math.sin(u*4+t*2.4)*3.4*u*p;A.push([x-10,y]);R.unshift([x+14,y])}const all=A.concat(R);c.beginPath();all.forEach((v,i)=>c[i?'lineTo':'moveTo'](...v));c.closePath();c.fillStyle='#fff';c.fill();ink();for(let y=-3,i=0;y<L-20;y+=5,i++){const u=(y+10)/L,x=Math.sin(u*4+t*2.4)*3.4*u*p;line([[x-6,y],[x+(i%4==3?2:10),y]],i?1.1:2.2)}const e=A[n];disc('#fff',e[0]+12,e[1]+1,14,4.4);line([[e[0]+4,e[1]+1],[e[0]+18,e[1]+1]],1.3);line([[A[n][0]+4,e[1]-9],[A[n][0]+17,e[1]-9]],1.7);c.strokeStyle=P.red;c.beginPath();c.moveTo(e[0]+3,e[1]-15);c.lineTo(e[0]+8,e[1]-9);c.moveTo(e[0]+8,e[1]-15);c.lineTo(e[0]+3,e[1]-9);c.lineWidth=1.8;c.stroke()})}

/* ---- the whole person ---- */
function draw(ctx,id,q,t=0){D=T0(ctx);const k=WHO[id].as||id;const{fill,flat,line,curve,disc,poly,ink,frame,limb,path,cutPath,joint,reach,to,hand,inside,elbow,grip}=D,c=ctx,K=WHO[id],S=K.skin,L=K.leg,T=K.tor,A=K.arm,wn=q.wind,a=q.lean;
 const pel=[q.pel[0],-L+q.pel[1]*L],N=to(pel,a,0,-T),b=(x,y)=>to(N,a,x,y),sN=b(-K.sh+1,10),sF=b(K.sh-3,9);
 const HN=reach(sN,[sN[0]+q.hn[0]*A,sN[1]+q.hn[1]*A],A*.99),HF=reach(sF,[sF[0]+q.hf[0]*A,sF[1]+q.hf[1]*A],A*.99),eN=elbow(sN,HN,A,0,q.on),eF=elbow(sF,HF,A,1,q.of);
 const trouser={farmer:'#7566a8',keeper:'#4456b8',baker:'#5a4a5e',money:'#5b4a86',pickles:'#4a6b2a',gang:'#4f7d3a'}[k],boot={farmer:'#7a4526',keeper:'#2f3b6e',baker:'#ff5a5a',money:INK,pickles:INK,gang:'#ffffff'}[k],lw={farmer:17,keeper:13,baker:14,money:12.4,pickles:13,gang:14}[k];
 const leg=(h,f,side)=>{const ft=[f[0]*L/60,f[1]*L/60],an=to(ft,f[2],-1,-8),e0=reach(h,an,L*.99-4),j=joint(h,e0,(L-8)*.5,(L-8)*.5,side),p=path(h,j,e0,.3),e=p.at(-1),F=[e[0]+ft[0]-an[0],e[1]+ft[1]-an[1]];
  limb(trouser,p,lw,lw-1.4);if(k=='gang'){c.beginPath();p.forEach((v,i)=>c[i?'lineTo':'moveTo'](v[0]+1,v[1]));c.strokeStyle='#fff';c.lineWidth=2;c.stroke()}const m=cutPath(p,.5,.6);line([to(m[2],0,3,0),to(m[14],0,-2,0)],1.7);
  frame(F[0],F[1],f[2],()=>{if(k=='farmer'||k=='keeper'){fill(boot,[[-8,-22,1],[7.6,-22,1],[8,-9,2],[17,-7,5],[18,0,1],[-8.4,0,1]]);line([[-8,-3],[18,-3]],1.6)}else if(k=='money'||k=='pickles'){fill(INK,[[-7,-9,2],[4,-9,2],[22,-3,1],[22,0,1],[-7.6,0,1]]);line([[3,-7],[10,-5]],1.5);c.strokeStyle='#fff';c.stroke()}else{fill(boot,[[-7,-9,3],[5,-9,3],[15,-6,5],[16,0,1],[-7.6,0,1]]);line([[-7,-2.6],[15.6,-2.6]],1.6)}})};
 const arm=(s,e,h,far)=>{const p=path(s,e,h,.26),ha=Math.atan2(h[1]-e[1],h[0]-e[0]),up=k=='farmer'||k=='baker';if(far&&k=='money')prop(id,h,q,t);
  if(up){limb(S,p,10,8);limb(K.cuff,cutPath(p,0,.5),17,16);limb(k=='baker'?'#fff':'#d9641a',cutPath(p,.44,.55),17,17,0)}
  else{limb(K.cuff,cutPath(p,0,.94),16,k=='keeper'?17:12.6);if(k=='money'||k=='pickles')limb('#fff',cutPath(p,.9,.97),10.4,10.4,0);if(k=='gang'){c.beginPath();p.slice(0,-3).forEach((v,i)=>c[i?'lineTo':'moveTo'](v[0],v[1]));c.strokeStyle='#fff';c.lineWidth=2;c.stroke()}const m=cutPath(p,.36,.46);line([to(m[0],0,-2,0),to(m[16],0,2,0)],1.7)}
  if(far&&k!='money'&&(k!='gang'||q.toolF))prop(id,h,q,t);frame(h[0],h[1],ha,()=>{c.scale(1.22,1.22);hand(S,[0,0],0,!far&&(k=='money'||k=='pickles')?'grip':grip(q,far,far?q.hf:q.hn))});
  /* his umbrella: he lends it on sunny days */
  if(!far&&k=='money')frame(h[0],h[1],(q.umb??-.12),()=>{const g=Math.min(-h[1]-2,96);line([[0,2],[0,g]],4);fill('#ffbd45',[[-4.6,8,1],[4.6,8,1],[2,g-10,1],[-2,g-10,1]]);line([[1.6,10],[.4,g-14]],1.3);c.beginPath();c.moveTo(0,8);c.lineTo(0,-7);c.bezierCurveTo(0,-15,-12,-15,-11,-6);ink(6.6);c.strokeStyle='#a8612f';c.lineWidth=3;c.stroke();c.scale(1.22,1.22);hand(S,[0,0],1.2,'grip')})};
 if(k=='pickles')frame(sN[0]-19,sN[1]+18,-.1+q.wind*.12,()=>{fill('#c79a63',[[8,-34,3],[19,-33,3],[15,-22,3],[25,2,14],[15,26,14],[-15,28,16],[-27,6,16],[-8,-20,6]]);line([[3,-23],[17,-22]],3);fill(P.cream,[[-18,8],[-8,5],[-6,15],[-16,17]],1);line([[-15,9],[-14,14]],1.3);line([[-10,8],[-9,12]],1.3);disc(INK,-9,24,2.4,2,0,0)}),[P.red,P.sky,P.yellow].forEach((m,i)=>{const u=(t*.8+i/3)%1,y0=sN[1]+44;disc(m,sN[0]-30-u*16,Math.min(-4,y0+u*u*150),4)});
 arm(sF,eF,HF,1);/* a little sun: everyone who owes him wears one */
 const sun=(x,y,k)=>{for(let i=0;i<8;i++){const a=i*Math.PI/4;line([[x+2.6*k*Math.cos(a),y+2.6*k*Math.sin(a)],[x+4.6*k*Math.cos(a),y+4.6*k*Math.sin(a)]],1.3)}disc(P.yellow,x,y,2.6*k)};
 const hN=[pel[0]-7,pel[1]],hF=[pel[0]+7,pel[1]];leg(hF,q.ff,q.kf);leg(hN,q.fn,q.kn);
 frame(N[0],N[1],a,()=>{fill(S,[[-5,-9],[6,-9],[7,6],[-7,6]],1);
  if(k=='farmer'){const s=[[-8,-1,4],[9,-1,4],[19,6,8],[23,34,14],[19,T+4,4],[-20,T+4,4],[-23,32,14],[-19,6,8]];fill(P.orange,s);inside(s,6,()=>{c.strokeStyle='#d9641a';c.lineWidth=2.6;c.beginPath();for(let x=-20;x<24;x+=9){c.moveTo(x,-4);c.lineTo(x,T+6)}for(let y=5;y<T;y+=9){c.moveTo(-26,y);c.lineTo(26,y)}c.stroke()});
   const d=trouser;fill(d,[[-12,19,3],[14,19,3],[15,32,4],[23,37,5],[20,T+10,4],[-21,T+10,4],[-23,36,5],[-13,32,4]]);for(const[x,X]of[[-9,-10],[10,11]]){line([[x,-.5],[X,22]],8);c.strokeStyle=d;c.lineWidth=4.4;c.stroke();disc(P.yellow,X,23,2.8)}poly([[-6,30],[8,30],[8,41],[-6,41]],3);ink(1.7);line([[-19,T-1],[-12,T-1]],1.7)}
  if(k=='keeper'){const s=[[-8,-1,4],[8,-1,4],[15,6,8],[17,T*.6,8],[20+wn*3,T+34,3],[-21+wn*2,T+34,3],[-17,T*.6,8],[-15,6,8]];fill(P.yellow,s);line([[4,6],[5+wn*2,T+33]],1.9);for(const y of[16,33,50,67])disc(P.blue,9,y,2.4);line([[-13,T-2],[-4,T-1]],2);line([[-20,T+27],[4,T+28]],1.4);fill(P.yellow,[[-9,-5,3],[10,-5,3],[12,5,3],[4,10,2],[-11,6,4]]);line([[4,-4],[4,9]],1.7)}
  if(k=='baker'){const s=[[-8,-1,4],[9,-1,4],[16,6,8],[19,T*.6,12],[20,T+12,4],[-20,T+12,4],[-19,T*.6,12],[-16,6,8]];fill(P.pink,s);fill('#fff',[[-8,14,3],[13,14,3],[14,30,4],[20,36,4],[21,T+24,5],[-12,T+24,5],[-13,34,4]]);line([[-7,15],[-5,0]],5.6);c.strokeStyle='#fff';c.lineWidth=2.4;c.stroke();line([[12,15],[8,0]],5.6);c.strokeStyle='#fff';c.lineWidth=2.4;c.stroke();line([[-19,34],[20,34]],2);poly([[-3,T-10],[14,T-10],[13,T+5],[-2,T+5]],4);ink(1.7);disc('#e6963f',2,23,2.2,1.6,0,0);disc('#e6963f',8,26,1.7,1.3,0,0)}
  if(k=='money'){const s=[[-7,-1,2],[8,-1,2],[18,3,3],[14,T*.6,8],[15,T+12,2],[-15-wn*3,T+16,2],[-13,T*.6,8],[-18,3,3]];fill('#5b4a86',s);inside(s,2,()=>{c.strokeStyle='#8a77bd';c.lineWidth=1.4;c.beginPath();for(let x=-22;x<24;x+=6){c.moveTo(x,-4);c.lineTo(x*.8,T+20)}c.stroke()});
   fill('#fff',[[-3,-2],[8,-2],[4.6,30]],.6);fill(P.yellow,[[1,1,1],[6,1,1],[5,5,.6],[7,20,1],[4.6,26,.6],[2,20,1],[2.4,5,.6]]);fill('#5b4a86',[[-7,-3,1],[-1,-2,1],[4.6,31,.6],[-7,17,1],[-3.6,13,.6],[-9.6,9,1]]);fill('#5b4a86',[[7.6,-3,1],[11,8,1],[8,12,.6],[11,16,1],[4.6,31,.6]]);disc(P.yellow,3.4,38,2);disc(P.yellow,3.4,47,2);sun(-9.4,20,1.5)}
  if(k=='pickles'){const s=[[-8,-1,4],[9,-1,4],[16,6,7],[18,T*.6,12],[17,T+9,3],[-18-wn*4,T+15,3],[-18,T*.6,12],[-16,6,7]];fill('#6f9e3c',s);inside(s,6,()=>{for(const[x,y]of[[-10,16],[-13,34],[-6,48],[12,22],[13,44],[-3,28],[-14,56]])disc('#567f2b',x,y,2.2,2.2,0,0)});fill('#fff',[[-3,-2],[8,-2],[5,20]],.6);fill('#567f2b',[[-7,-3,1],[-2,-2,1],[5,21,1],[-9,12,2]]);fill('#567f2b',[[8,-3,1],[12,10,2],[5,21,1]]);fill(P.red,[[-3.6,0,1],[2.6,2.4,1],[8.6,0,1],[8.6,7,1],[2.6,4.6,1],[-3.6,7,1]]);line([[5,21],[5,T+10]],1.7);disc(P.yellow,8,30,2);disc(P.yellow,8,41,2)}
  if(k=='gang'){const s=[[-8,-1,4],[9,-1,4],[16,6,8],[16,T+6,4],[-16,T+6,4],[-16,6,8]];fill('#4f7d3a',s);line([[3,2],[3,T+5]],1.8);line([[-15,T],[15,T]],1.6);fill('#7fb04a',[[-8,-5,3],[9,-5,3],[10,4,3],[3,8,2],[-9,4,3]]);disc('#a7d36a',10,17,3.4,5.2,.3);line([[9.4,15],[9.6,16]],1.3)}
  if(k=='farmer')sun(-15.6,14,1.2);if(k=='keeper')sun(-8,18,1.3);if(k=='baker')sun(13.6,9,1.2);});
 const H=b(1,-4),r=a*.35+q.tilt;frame(H[0],H[1],r,()=>{D.zoom(1.15);c.scale(1.15,1.15);face(k,S,{...q,t},id);D.zoom(1)});arm(sN,eN,HN,0);return{head:[H[0],H[1],r]}}

/* the goat eats whatever is put in front of it, mostly paperwork */
function goat(ctx,t=0,o={}){D=T0(ctx);const{fill,line,curve,disc,poly,ink,frame,limb,path,flat}=D,c=ctx,w='#fff',b=Math.sin(t*2)*.8,ch=Math.sin(t*11),st=o.walk?Math.sin(t*9)*7:0;
 for(const[x,d]of[[-17,-1],[19,1]]){limb('#d9d3cf',[[x,-28],[x+d*st*.5,-15],[x+d*st,-5]],8,6.4);fill('#7a4526',[[x-3.6+d*st,-6],[x+3.6+d*st,-6],[x+5+d*st,0],[x-4+d*st,0]],1)}
 const T=[[-29,-46,3],[-38,-58+b*2,2],[-33,-60+b*2,2],[-24,-50,3]];fill(w,T);fill(w,[[-30,-48+b,8],[-8,-51+b,8],[22,-50+b,9],[29,-36+b,9],[22,-22+b,9],[-22,-21+b,10],[-32,-32+b,8]]);
 disc('#c98a5c',-12,-40+b,9,6,.2,0);disc('#c98a5c',8,-31+b,5,4,0,0);
 for(const[x,d]of[[-24,1],[13,-1]]){limb(w,[[x,-30],[x+d*st*.5,-15],[x+d*st,-5]],9,7);fill('#7a4526',[[x-4+d*st,-6],[x+4+d*st,-6],[x+5.4+d*st,0],[x-4.4+d*st,0]],1)}
 limb(w,[[20,-42+b],[25,-52+b],[30,-62+b]],16,14);
 frame(31,-66+b,Math.sin(t*1.6)*.05,()=>{for(const x of[-2,5]){c.beginPath();c.moveTo(x,-8);c.bezierCurveTo(x-1,-20,x-9,-26,x-16,-23);ink(7.6);c.strokeStyle='#b9a58f';c.lineWidth=3.8;c.stroke()}
  /* paper, going in */
  frame(24,8+ch*.5,.15+ch*.06,()=>{fill('#fff',[[-2,-5],[18,-7],[19,8],[13,6],[8,10],[-1,7]],.6);line([[2,-2],[14,-3]],1.5);line([[2,2],[11,1]],1.3)});
  fill(w,[[4,4+ch,2],[25,7+ch*1.4,3],[22,13+ch*1.6,4],[8,11+ch,4]]);fill(w,[[-9,-6,7],[4,-11,7],[14,-7,5],[29,2,4],[28,9,4],[10,8,6],[-7,7,6]]);fill('#c98a5c',[[-8,-3,2],[-24,2,4],[-20,8,4],[-6,4,2]]);disc(P.yellow,8,-2,3.6);line([[5.6,-2],[10.4,-2]],2);line([[25.4,3],[26,5]],1.8);poly([[10,12+ch],[19,13+ch],[14,24+ch]],1);c.fillStyle=w;c.fill();ink(1.8)})}
return{WHO,draw,goat}})();
