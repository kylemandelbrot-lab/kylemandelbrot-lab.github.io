/* Original pixel-art world. All terrain and sprites are drawn procedurally. */
(() => {
  'use strict';
  const canvas = document.getElementById('world-canvas');
  const view = canvas.getContext('2d', { alpha: false });
  if (!view) return;
  const landscape = document.createElement('canvas');
  const g = landscape.getContext('2d');
  const depth = document.getElementById('world-depth');
  const name = document.getElementById('depth-name');
  const bar = document.getElementById('depth-fill');
  let W, V, H, surface, shale, deep, bottom, anchor, queued = false;
  let seed = 271828, clouds = [];
  const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rand = (a,b) => a + rng()*(b-a);
  const pick = a => a[Math.floor(rng()*a.length)];
  const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
  const rect = (x,y,w,h,c,ctx=g) => {ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));};
  const poly = (points,c,ctx=g) => {ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill();};
  function steppedProfile(base, amp, step, phase) {
    const p=[];
    for(let x=0;x<=W+step;x+=step) {
      const y=Math.round((base+Math.sin(x/W*7+phase)*amp+Math.sin(x/W*17+phase)*amp*.31)/3)*3;
      if(p.length) p.push([x,p[p.length-1][1]]);
      p.push([x,y]);
    }
    return p;
  }
  function fillProfile(p,c, floor=H){
    poly([...p,[W+30,floor],[0,floor]],c);
  }
  function terracedRidge(y,amp,step,color,phase) {
    const p=steppedProfile(y,amp,step,phase);fillProfile(p,color,surface+25);return p;
  }
  function groundAt(x) {
    return Math.round((surface + Math.sin(x/W*7+1.2)*9 + Math.sin(x/W*17+1.2)*3.2)/3)*3;
  }
  function tree(x,y,s,variant){
    const bark=variant?'#714a31':'#5d3e2e';
    rect(x-s,y-s*7,s*2,s*7,bark);
    rect(x,y-s*7,s*.6,s*7,'#9c7046');
    const colors=variant?['#243f39','#356449','#54835a']:['#2d5338','#43794a','#74a862'];
    for(let i=0;i<4;i++){
      const r=(4-i*.65)*s, yy=y-s*(5+i*2);
      rect(x-r,yy,2*r,s*2.6,colors[0]);
      rect(x-r+s,yy-s*.5,2*r-2*s,s*2.5,colors[1]);
      rect(x-r+s,yy-s*.5,Math.max(s,2*r-2*s),s*.5,colors[2]);
      for(let j=0;j<8;j++)rect(x+rand(-r+s,r-s),yy+rand(0,s*1.4),s*.55,s*.55,pick(colors));
    }
  }
  function grassland(){
    // Distant terraces, pine forest, foreground sod and tiny wildflowers.
    terracedRidge(surface-V*.27,V*.13,7,'#739890',1.0);
    terracedRidge(surface-V*.16,V*.09,6,'#4c7c72',2.5);
    terracedRidge(surface-V*.085,V*.055,4,'#326452',-.7);
    for(let x=5;x<W;x+=rand(10,19)){
      const y=surface-V*.09+Math.sin(x/W*7-.7)*V*.05;
      tree(x,y,rand(.75,1.25),true);
    }
    const p=steppedProfile(surface,9,6,1.2);
    fillProfile(p,'#654831',surface+25);
    // grass band follows cliff silhouette.
    const turf=p.map(([x,y])=>[x,y+5]);fillProfile(p,'#426e3a',surface+14);fillProfile(turf,'#785436',surface+18);
    for(let x=0;x<W;x+=3){
      const y=groundAt(x);
      rect(x,y-2,3,3,pick(['#83ac57','#65984a','#91b661','#5d8840']));
      if(rng()<.28){rect(x,y-5,1,4,'#497b3b');rect(x-1,y-6,2,2,pick(['#e5bd65','#e9d4a1','#f0b8a6']));}
    }
    for(let x=16;x<W;x+=rand(31,49)){
      if(x>W*.38&&x<W*.60&&rng()<.8)continue;
      tree(x,groundAt(x)-1,rand(1.6,2.5),rng()<.5);
    }
    // Stream and reeds, drawn in stepped horizontal pixel ribbons.
    const xx=W*.71, yy=groundAt(xx);
    poly([[xx-23,yy-2],[xx+12,yy-2],[xx+25,yy+7],[xx+10,yy+13],[xx-25,yy+10]],'#285d79');
    rect(xx-18,yy,27,2,'#6bbac1');rect(xx-8,yy+5,22,2,'#448da8');rect(xx-24,yy+9,14,2,'#81c3c7');
    for(let i=0;i<5;i++){rect(xx-28+i*3,yy-4,1,6,'#537a38');rect(xx-28+i*3,yy-4,2,1,'#c2a75e');}
  }
  function textures(y0,y1,palette,step,rate=1){
    for(let y=y0;y<y1;y+=step) for(let x=0;x<W;x+=step){
      if(rng()>rate)continue;
      rect(x,y,step,step,pick(palette));
      if(rng()<.66)rect(x+1,y+1,rand(1,step-1),1,pick(palette));
    }
  }
  function band(y,amount,color,phase){
    const p=steppedProfile(y,amount,7,phase);fillProfile(p,color);
  }
  function ore(x,y,c1,c2,s=1){
    for(let i=0;i<7;i++){
      const xx=x+Math.round(rand(-4,5))*s, yy=y+Math.round(rand(-4,5))*s;
      rect(xx,yy,3*s,2*s,'#1a2025');rect(xx,yy,2*s,1*s,c1);rect(xx+s,yy+s,s,s,c2);
    }
  }
  function crystals(x,y,c1,c2,s=1){
    for(let i=0;i<5;i++){
      const xx=x+i*3*s, h=rand(4,11)*s;
      poly([[xx,y],[xx,y-h+2*s],[xx+s,y-h],[xx+3*s,y-h+3*s],[xx+3*s,y]],c1);
      rect(xx+s,y-h+2*s,s,Math.max(2,h*.55),c2);
    }
  }
  function torch(x,y){
    const glow=g.createRadialGradient(x,y-5,0,x,y-5,24);
    glow.addColorStop(0,'rgba(255,193,90,.42)');glow.addColorStop(1,'rgba(255,155,56,0)');
    g.fillStyle=glow;g.fillRect(x-24,y-29,48,48);
    rect(x,y,2,7,'#754b32');rect(x-1,y-2,4,3,'#b26837');rect(x-1,y-6,4,4,'#f9bd57');rect(x,y-8,2,5,'#ffe79b');
  }
  function cave(y,phase,kind){
    // The winding tunnel is physically cut through the rock, not a crossfade.
    const top=[],bot=[];
    for(let x=-8;x<=W+8;x+=8){
      const h=V*(kind==='deep'?.13:.19);
      const mid=y+Math.sin(x/W*8+phase)*V*.07+Math.sin(x/W*21+phase)*V*.018;
      const a=Math.round((mid-h)/3)*3,b=Math.round((mid+h)/3)*3;
      if(top.length){top.push([x,top[top.length-1][1]]);bot.push([x,bot[bot.length-1][1]]);}
      top.push([x,a]);bot.push([x,b]);
    }
    const points=[...top,...bot.slice().reverse()];
    const rock=kind==='deep'?'#1d2027':'#222c2c';
    poly(points,'#141a21');
    g.save();g.beginPath();points.forEach(([x,yy],i)=>i?g.lineTo(x,yy):g.moveTo(x,yy));g.closePath();g.clip();
    // Dark recessed rock shelves.
    for(let i=0;i<80;i++){
      const xx=rand(0,W),yy=y+rand(-V*.24,V*.24);
      rect(xx,yy,rand(3,18),rand(1,6),pick([rock,'#242c31','#1b2428','#182027']));
    }
    for(let i=0;i<14;i++){
      const xx=rand(0,W),yy=y+rand(-V*.20,-V*.11),h=rand(5,22);
      poly([[xx-4,yy],[xx+5,yy],[xx+2,yy+h]],'#394044');
    }
    // Stacked foreground floor ledges.
    for(let x=0;x<W;x+=8){
      const mid=y+Math.sin(x/W*8+phase)*V*.07+Math.sin(x/W*21+phase)*V*.018;
      const floor=mid+V*(kind==='deep'?.13:.19)-6;
      rect(x,floor,8,7,kind==='deep'?'#3f3c42':'#505451');
      if(rng()<.28)rect(x+1,floor-2,3,2,'#73766b');
    }
    if(kind==='mine'){
      // Old mine gallery spanning the middle of the cavern.
      const yy=y+V*.065;
      rect(0,yy+12,W,3,'#4f3b2e');rect(0,yy+16,W,2,'#b0a293');
      for(let x=0;x<W;x+=6)rect(x,yy+10,3,10,'#76513a');
      for(let x=14;x<W;x+=Math.max(32,W/8)){
        rect(x,yy-V*.13,4,V*.13+13,'#755338');rect(x+1,yy-V*.13,1,V*.13+13,'#b28855');
        rect(x-4,yy-V*.13,30,4,'#a37949');rect(x-5,yy-V*.13+4,32,2,'#513926');torch(x+6,yy-V*.09);
      }
      // Mine cart with visible wheels and ore load.
      const cx=W*.22;rect(cx,yy+3,21,9,'#5b686c');rect(cx+2,yy+2,17,2,'#a1acad');rect(cx+3,yy+6,15,4,'#37424a');
      rect(cx+3,yy+12,4,4,'#10151b');rect(cx+14,yy+12,4,4,'#10151b');ore(cx+10,yy,'#c2ae80','#9d8052',.6);
    } else {
      for(let i=0;i<12;i++){
        const xx=rand(0,W),mid=y+Math.sin(xx/W*8+phase)*V*.07+Math.sin(xx/W*21+phase)*V*.018;
        crystals(xx,mid+V*.12,kind==='deep'?'#4e8f9b':'#2a8189',kind==='deep'?'#a6e3db':'#7fcfbc',rand(.6,1.6));
      }
      const hot=kind==='deep';
      const xx=W*.08, ww=W*.23, yy=y+V*.052;
      const water=hot?'#a64124':'#25617b',highlight=hot?'#ffbf55':'#7dd0cf',mid=hot?'#e46d2a':'#398eab';
      // Stepped pools sit in side caverns, with bright ripples and reflected light.
      const glow=g.createRadialGradient(xx+ww*.5,yy,1,xx+ww*.5,yy,ww*.75);
      glow.addColorStop(0,hot?'rgba(244,98,31,.35)':'rgba(51,171,194,.27)');glow.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=glow;g.fillRect(xx-ww*.4,yy-ww*.6,ww*1.8,ww*1.3);
      poly([[xx,yy],[xx+ww*.17,yy-3],[xx+ww*.83,yy-3],[xx+ww,yy],[xx+ww*.90,yy+10],[xx+ww*.12,yy+10]],water);
      rect(xx+ww*.17,yy-3,ww*.66,2,highlight);
      for(let j=0;j<12;j++)rect(xx+rand(3,ww*.88),yy+rand(1,8),rand(3,10),1,pick([highlight,mid]));
      if(hot){
        for(let j=0;j<6;j++){const px=xx+rand(5,ww*.9),py=yy-rand(6,35);rect(px,py,1,2,pick(['#e77d36','#ffd97a','#a95536']));}
      }
    }
    g.restore();
  }
  function cloud(x,y,s,ctx=view){
    const layers=[[-12,5,56,9],[-3,-1,44,13],[6,-9,29,17],[14,-15,15,12],[32,1,17,10]];
    for(const [a,b,w,h] of layers)rect(x+a*s,y+b*s,w*s,h*s,'#96b7c7',ctx);
    for(const [a,b,w,h] of layers)rect(x+a*s,y+(b-2)*s,w*s,h*.72*s,'#d5e3e1',ctx);
    rect(x+7*s,y-11*s,20*s,3*s,'#f1eee0',ctx);rect(x-8*s,y+1*s,17*s,3*s,'#e4e8e3',ctx);
  }
  function build(){
    seed=271828;
    const scale=innerWidth<600?2.5:3;
    W=Math.ceil(innerWidth/scale); V=Math.ceil(innerHeight/scale);
    H=Math.ceil(V*5.5);
    canvas.width=W;canvas.height=V;landscape.width=W;landscape.height=H;
    g.imageSmoothingEnabled=false;view.imageSmoothingEnabled=false;
    surface=Math.round(V*1.04);shale=Math.round(V*1.60);deep=Math.round(V*3.16);bottom=Math.round(V*4.54);
    // Sky painted in crisp bands; streaks and sun have the same pixel grid.
    const sky=['#315b7c','#37698d','#437c9f','#5592ad','#74a7b6','#8db9bd','#b1ccc5'];
    for(let i=0;i<sky.length;i++)rect(0,i*surface/sky.length,W,surface/sky.length+1,sky[i]);
    const sx=W*.78,sy=V*.18,sun=Math.max(14,V*.075);
    rect(sx-sun/2,sy-sun/2,sun,sun,'#bfcfbb');rect(sx-sun*.36,sy-sun*.36,sun*.72,sun*.72,'#f7e4ae');
    for(let i=0;i<28;i++)rect(rand(0,W),rand(10,surface*.74),rand(3,13),1,'rgba(225,238,230,.28)');
    clouds=Array.from({length:Math.max(13,Math.round(W/26))},()=>({x:rand(-40,W),y:rand(7,V*.86),s:rand(.55,1.5)}));
    // Stone begins below the turf, with irregular geological boundaries.
    rect(0,surface+8,W,H-surface-8,'#625042');
    band(shale,11,'#4e5351',1.3);
    band(shale+V*.32,9,'#40494a',2.2);
    band(deep,13,'#373a41',.5);
    band(bottom,10,'#22252d',4.5);
    textures(surface+22,shale-12,['#71543c','#654a37','#7e5d42','#5a432f','#8a6348'],8,.83);
    textures(shale+12,deep-14,['#4e5553','#414847','#535958','#3b4446','#616460'],9,.77);
    textures(deep+13,bottom-10,['#373b44','#41424a','#2d333c','#44434e','#34383f'],8,.87);
    textures(bottom+14,H,['#242831','#373a43','#171b24','#42434b','#2c3039'],7,.96);
    // Scattered pebbles, roots, ore clusters and faults.
    for(let i=0;i<W*.52;i++){
      const x=rand(0,W),y=rand(surface+24,shale-6);
      rect(x,y,rand(1,5),2,pick(['#997052','#4b3a2c','#b08a63']));
      if(i%8===0){rect(x,y,2,rand(5,15),'#4c3526');rect(x-3,y+6,5,2,'#4c3526');}
    }
    for(let i=0;i<W*.24;i++){
      const y=rand(shale+35,bottom-15),x=rand(0,W);
      const p=y<deep?pick([['#9c795c','#c7a084'],['#b9a46b','#e8cb7e'],['#263031','#141d22']]):pick([['#8f5c48','#dc8a62'],['#5c969b','#9dd6ce'],['#73688e','#b8a7db']]);
      ore(x,y,p[0],p[1],rand(.65,1.15));
    }
    grassland();
    // Exposed roots and buried fossil silhouettes add texture to the shallow earth.
    for(let i=0;i<W*.24;i++){
      const x=rand(0,W),y=rand(surface+29,shale-10);
      rect(x,y,rand(2,6),2,pick(['#9b7955','#b4976d','#4c382d','#5b4535']));
      if(i%17===0){rect(x,y,10,2,'#b8a081');for(let k=0;k<4;k++)rect(x+k*2,y-3,1,7,'#b8a081');}
    }
    cave(V*2.04,1.4,'mine');cave(V*2.83,4.4,'water');cave(V*3.65,2.2,'deep');cave(V*4.25,5.1,'deep');
    // Solid bottom cap with fractured blocks, magma hairlines and embedded minerals.
    for(let i=0;i<W*.55;i++){
      const x=rand(0,W),y=rand(bottom+22,H-4);
      rect(x,y,rand(3,9),2,pick(['#55525b','#171b23','#44424a']));
      if(i%22===0){rect(x,y,2,rand(3,9),'#a44d37');rect(x+2,y+4,4,1,'#db8a4b');}
    }
    rect(0,H-8,W,8,'#11151c');rect(0,H-10,W,2,'#343740');
    refreshAnchors();draw();
  }
  function refreshAnchors(){
    const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
    const section=(id,offset)=>clamp(document.getElementById(id).offsetTop-offset,0,max);
    const a=[[0,0],[section('about',innerHeight*.16),V*.68],[section('education',innerHeight*.16),V*1.24],[section('experience',innerHeight*.12),V*1.84],[section('skills',innerHeight*.10),V*3.15],[section('contact',innerHeight*.08),V*4.28],[max,H-V]];
    anchor=a.filter((p,i)=>!i||p[0]>a[i-1][0]+1); if(anchor[anchor.length-1][0]<max)anchor.push([max,H-V]);else anchor[anchor.length-1][1]=H-V;
  }
  function draw(){
    queued=false;
    const y=clamp(scrollY,0,anchor[anchor.length-1][0]);
    let i=1;while(i<anchor.length-1&&y>anchor[i][0])i++;
    const [a,b]=[anchor[i-1],anchor[i]],t=clamp((y-a[0])/Math.max(1,b[0]-a[0]),0,1);
    const camera=Math.round(a[1]+(b[1]-a[1])*t);
    view.drawImage(landscape,0,camera,W,V,0,0,W,V);
    // Foreground clouds move at a different speed than terrain as we descend.
    if(camera<surface){
      view.save();view.beginPath();view.rect(0,0,W,Math.max(0,surface-camera-V*.22));view.clip();
      for(const c of clouds)cloud(c.x+camera*.025,c.y-camera*.72,c.s);
      view.restore();
    }
    // Gentle vignette preserves depth without hiding the illustrated scenery.
    const shade=view.createLinearGradient(0,0,0,V);shade.addColorStop(0,'rgba(9,16,25,.15)');shade.addColorStop(.55,'rgba(9,16,25,.04)');shade.addColorStop(1,'rgba(9,16,25,.24)');view.fillStyle=shade;view.fillRect(0,0,W,V);
    const level=camera/V;const labels=level<.52?'Clouds':level<1.12?'Surface':level<1.8?'Earth':level<3.05?'Mines':level<4.08?'Deep caverns':'Bedrock';
    name.textContent=labels;bar.style.width=(camera/(H-V)*100)+'%';depth.dataset.layer=labels.toLowerCase().replace(' ','-');
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(draw);}}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',build,{passive:true});
  addEventListener('load',()=>{refreshAnchors();draw();});
  build();
})();
