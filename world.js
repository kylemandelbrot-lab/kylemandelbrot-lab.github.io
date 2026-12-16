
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
  let seed = 271828, clouds = [], bees = [], bats = [], glints = [];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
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
  // Hand-authored tiny sprites and voxel shapes, independent of any game's assets.
  function sprite(x,y,rows,palette,s=1,ctx=g,flip=false){
    rows.forEach((row,j)=>[...row].forEach((id,i)=>{
      if(palette[id])rect(x+(flip?row.length-1-i:i)*s,y+j*s,s,s,palette[id],ctx);
    }));
  }
  function voxel(x,y,s,top,front,side){
    const d=Math.max(2,Math.round(s*.27));
    poly([[x,y],[x+d,y-d],[x+s+d,y-d],[x+s,y]],top);
    rect(x,y,s,s,front);
    poly([[x+s,y],[x+s+d,y-d],[x+s+d,y+s-d],[x+s,y+s]],side);
    rect(x+1,y+1,s-2,1,top);
  }
  function oak(x,y,s){
    const tx=x-2*s, trunk=s*5;
    rect(tx,y-20*s,trunk,20*s,'#68472c');
    rect(tx+1,y-20*s,s*1.2,20*s,'#a77942');
    rect(tx+3*s,y-20*s,s,20*s,'#48341f');
    rect(x-9*s,y-17*s,9*s,3*s,'#875e36');
    rect(x+2*s,y-20*s,9*s,3*s,'#77502d');
    const foliage=[
      [-12,-27,9,9],[-7,-32,12,12],[3,-29,10,11],[-9,-23,22,7],[-13,-23,6,5],[10,-24,6,6]
    ];
    for(const [a,b,w,h] of foliage){
      rect(x+a*s,y+b*s,w*s,h*s,'#264f30');
      rect(x+(a+1)*s,y+(b+1)*s,(w-1)*s,(h-2)*s,'#488337');
      for(let j=0;j<12;j++){
        const xx=x+(a+rand(1,w-1))*s, yy=y+(b+rand(1,h-2))*s;
        rect(xx,yy,s*rand(.8,2),s,pick(['#679e42','#78a950','#356b34','#3c7435']));
      }
      rect(x+(a+1)*s,y+(b+.2)*s,(w-2)*s,s,'#8eb653');
    }
    rect(x-6*s,y-17*s,5*s,2*s,'#334f2b');
    for(let j=0;j<4;j++)rect(tx+j*s,y-(j%2+1)*s,s,s,'#6e482b');
  }
  function hive(x,y,s=1){
    sprite(x,y,[
      '..oooooo..','.oyyyyyyo.','oyyyyyyyyo','oaaaaaaaao','oyyyyyyyyo','oabbbaaaao','oybdbbyyyo','.oaaaaaao.','..oooooo..'
    ],{o:'#6b4426',y:'#edb840',a:'#c98936',b:'#79522f',d:'#251d1b'},s);
    rect(x+2*s,y+s,5*s,s,'#f8d575');
  }
  function bee(x,y,s=1,flap=0,flip=false,ctx=view){
    sprite(x,y,flap?[
      '...ww....','..whhw...','.ww......','oyykyyko.','oyykyykoe','.yykyyko.','...o.....'
    ]:[
      '..ww.ww..','..wh.wh..','...ww....','oyykyyko.','oyykyykoe','.yykyyko.','...o.....'
    ],{w:'#c6edf1',h:'#f4f3cf',o:'#674523',y:'#ffca48',k:'#664720',e:'#272027'},s,ctx,flip);
  }
  function mushroom(x,y,s=1,color='#ad6542'){
    rect(x-s,y-3*s,2*s,3*s,'#e3ccaa');
    rect(x-3*s,y-5*s,6*s,2*s,color);rect(x-2*s,y-6*s,4*s,s,color);
    rect(x-2*s,y-5*s,s,s,'#f6d8b1');rect(x+s,y-6*s,s,s,'#f6d8b1');
  }
  function skeleton(x,y,s=1,flip=false,pose=0){
    const colors={o:'#555b57',b:'#d4cdb6',h:'#f2e8d0',m:'#9b9e8c',d:'#1b2023'};
    const rows=[
      '..oooooo..','..ohhhho..','..ohdhdo..','..obbbbo..','...obbo...','...oddo...',
      '..obbbbo..','.obobobo..','.obobobob.','.obbbbob..','...obbo...','...ombo...',
      '..ob..bo..','..ob..bo..','..ob..bo..','.obb..bbo.'
    ];
    sprite(x,y-rows.length*s,rows,colors,s,g,flip);
    // Asymmetric cap of a broken helmet or a little lantern grip.
    if(pose){rect(x-2*s,y-9*s,2*s,4*s,'#886039');rect(x-3*s,y-11*s,4*s,3*s,'#c78f4c');rect(x-2*s,y-10*s,2*s,s,'#ffda8b');}
  }
  function bonePile(x,y,s=1){
    sprite(x,y-5*s,['....bbb....','...bdddb...','bbb.bmb.bbb','.mbbbmbbbm.','..b.....b..'],{b:'#c6c7b5',m:'#8d9484',d:'#33373b'},s);
  }
  function gem(x,y,s=1,ctx=g){
    sprite(x,y,['..hhh...','.hhllh..','hhlmmmh.','hllmmddh','.llmddd.','..lddd..','...dd...'],{h:'#d2fdf5',l:'#82e6d7',m:'#3bbcbf',d:'#22858f'},s,ctx);
  }
  function diamondVein(x,y,s=1){
    const b=10*s;voxel(x-2*s,y-2*s,b,'#727e7e','#454e53','#303a43');
    gem(x-s,y+1*s,s*.8);gem(x+4*s,y+5*s,s*.5);
    rect(x+1*s,y+8*s,2*s,s,'#3faeb6');
  }
  function chest(x,y,s=1){
    rect(x,y-6*s,12*s,6*s,'#513522');rect(x+s,y-7*s,10*s,2*s,'#c18b45');
    rect(x+s,y-5*s,10*s,4*s,'#a16d37');rect(x+s,y-4*s,10*s,s,'#6a4b2c');
    rect(x+5*s,y-5*s,2*s,3*s,'#e5c481');rect(x+6*s,y-4*s,s,s,'#604e41');
    rect(x,y-1*s,12*s,s,'#3a2c24');
  }
  function web(x,y,s=1){
    sprite(x,y,['w.......w','.w..w..w.','..w.w.w..','...www...','wwwwwwwww','...www...','..w.w.w..','.w..w..w.','w.......w'],{w:'#87918c'},s);
  }
  function bat(x,y,s=1,flap=0,ctx=view){
    sprite(x,y,flap?['w........w','ww..bb..ww','.wbbbbbww.','..bbebbb..','...bbbb...']:['..........','ww..bb..ww','.wbbbbbww.','..bbebbb..','...bbbb...'],{w:'#47404e',b:'#746075',e:'#f1ae81'},s,ctx);
  }

  function house(x,y,s=1,variant=0){
    const roof=variant?'#70543e':'#a35a3c',roofLit=variant?'#a78659':'#dd9154';
    const w=24*s,h=18*s;
    // Stone footing, timber frame, plaster wall, staggered tile roof.
    rect(x-w/2-2*s,y-3*s,w+4*s,3*s,'#6a6b60');
    for(let i=0;i<6;i++)rect(x-w/2+i*4*s,y-3*s,3*s,s,'#98998a');
    rect(x-w/2,y-h,w,h-3*s,'#d3ac75');
    rect(x-w/2,y-h,w,2*s,'#755036');rect(x-w/2,y-h,3*s,h-2*s,'#795033');rect(x+w/2-3*s,y-h,3*s,h-2*s,'#735032');
    for(let z=0;z<4;z++)rect(x-w/2+4*s,y-h+z*4*s,w-8*s,s,'#bb8e58');
    rect(x-2*s,y-12*s,6*s,9*s,'#6e4732');rect(x-s,y-11*s,4*s,8*s,'#947047');rect(x+2*s,y-7*s,s,s,'#ead190');
    for(const side of [-1,1]){
      const xx=x+side*7*s-2*s;rect(xx,y-13*s,5*s,5*s,'#5d4b39');rect(xx+s,y-12*s,3*s,3*s,'#f8cd75');rect(xx+2*s,y-12*s,s,3*s,'#7d6946');
    }
    rect(x+5*s,y-h-12*s,4*s,12*s,'#736b64');rect(x+4*s,y-h-13*s,6*s,2*s,'#a09886');
    for(let i=0;i<6;i++){
      const width=(30-i*4)*s,yy=y-h-(i+1)*2*s;
      rect(x-width/2,yy,width,3*s,roof);rect(x-width/2,yy,width,s,roofLit);
      for(let j=0;j<width/s;j+=4)rect(x-width/2+j*s,yy+s,s,s,'#754f3a');
    }
    rect(x-3*s,y-h-14*s,6*s,2*s,roofLit);
    for(let i=0;i<3;i++){const xx=x+6*s+i*2*s,yy=y-h-16*s-i*4*s;rect(xx,yy,3*s,2*s,'rgba(219,221,205,.45)');}
  }
  function well(x,y,s){
    rect(x-7*s,y-5*s,14*s,5*s,'#777a70');rect(x-6*s,y-4*s,12*s,2*s,'#939687');
    rect(x-6*s,y-6*s,12*s,2*s,'#354e58');rect(x-4*s,y-6*s,7*s,s,'#7db5c5');
    rect(x-7*s,y-16*s,2*s,12*s,'#80583b');rect(x+5*s,y-16*s,2*s,12*s,'#80583b');
    rect(x-9*s,y-17*s,18*s,3*s,'#a16a40');rect(x-7*s,y-19*s,14*s,2*s,'#c18b4c');
    rect(x,y-14*s,1*s,7*s,'#e0c28a');rect(x-1*s,y-8*s,3*s,3*s,'#7f8076');
  }
  function villager(x,y,s=1){
    sprite(x,y-14*s,['..ooaaa..','..aaggga.','..gggggg.','..ggegeg.','..gggngg.','...ggg...','..rrrrr..','.rrrrrrr.','.rbbbbbrr','..rbbbr..','..rbbbr..','..rbbbr..','..r...r..','..bb.bb..'],{o:'#725033',a:'#ccad6c',g:'#e0b68a',e:'#4d4333',n:'#b38761',r:'#824d3a',b:'#d4bc92'},s);
  }
  function farm(x,y,s){
    rect(x-11*s,y-2*s,22*s,3*s,'#7f5232');
    for(let i=0;i<6;i++){const xx=x+(i-2.5)*3.7*s;rect(xx,y-5*s,s,4*s,'#77a64c');rect(xx-s,y-5*s,3*s,s,'#b0b95b');rect(xx,y-7*s,s,2*s,'#e3b765');}
    rect(x-12*s,y-7*s,s,7*s,'#9b7545');rect(x+12*s,y-7*s,s,7*s,'#9b7545');rect(x-12*s,y-4*s,24*s,s,'#bb965a');
  }
  function slime(x,y,s=1){
    sprite(x,y-10*s,['..gggggg..','.gllllllg.','gllhhhhllg','glhllllhlg','glllddllg.','gldllldllg','gllllllllg','glmmllmmlg','.gllllllg.','..gggggg..'],{g:'#397755',l:'#80bc68',h:'#c5dc8c',m:'#599650',d:'#234d3a'},s);
  }
  function spider(x,y,s=1){
    sprite(x,y-9*s,['.a.......a.','a.a.....a.a','a..bbbbb..a','.abbhbhbba.','a.bbdedbb.a','a..bbbbb..a','.aa.bbb.aa.','a..a...a..a','a..a...a..a'],{a:'#6a5559',b:'#4b3944',h:'#8c6a72',d:'#271d26',e:'#f09267'},s);
  }
  function wanderer(x,y,s=1){
    sprite(x,y-15*s,['..kkkkk..','..kgggk..','..gngng..','..ggggg..','...ggg...','..rrrrr..','.rrvrvrr.','.rrvvvrr.','.grvvvrg.','..rrrrr..','...rrr...','..bbbmb..','..bb.bb..','..bb.bb..','..dd.dd..'],{k:'#365846',g:'#90ab6b',n:'#26382f',r:'#735840',v:'#b18e58',b:'#514e52',m:'#747079',d:'#302f36'},s);
  }
  // Connected stair-step excavations and hand-built ladder bridges between levels.
  function shaft(x,y0,y1,dir=1,wide=19){
    const step=12;
    let px=x;
    for(let y=y0;y<y1;y+=step){
      const t=(y-y0)/(y1-y0), xx=x+Math.round((Math.sin(t*Math.PI*.85)*dir*24)/5)*5; 
      rect(xx-2,y,wide+4,step+2,'#55534e');
      rect(xx,y,wide,step+1,'#151e24');
      rect(xx+1,y,2,step,'#363d3b');rect(xx+wide-3,y,2,step,'#303a3d');
      if(y>y0){rect(Math.min(px,xx),y-2,Math.abs(px-xx)+wide,4,'#1a2328');}
      if(Math.round((y-y0)/step)%3===0){
        rect(xx+2,y+step-3,wide-4,3,'#a47b4d');rect(xx+2,y+step,wide-4,1,'#513e32');torch(xx+wide-5,y+step-9);
      } else {rect(xx+4,y,1,step,'#b08b56');rect(xx+wide-5,y,1,step,'#b08b56');rect(xx+4,y+4,wide-8,2,'#8e673d');}
      px=xx;
    }
  }
  function pocket(cx,cy,s,variant){
    // A little stepped side chamber, with a stone lip, hanging growth and a loot ledge.
    const pts=[[-21,-8],[-17,-8],[-17,-16],[-9,-16],[-9,-20],[9,-20],[9,-16],[17,-16],[17,-10],[22,-10],[22,8],[16,8],[16,14],[-15,14],[-15,8],[-21,8]];
    poly(pts.map(([x,y])=>[cx+x*s,cy+y*s]),'#69655c');
    poly(pts.map(([x,y])=>[cx+x*s*.88,cy+y*s*.88]),'#20272b');
    rect(cx-13*s,cy+9*s,27*s,3*s,'#555e59');rect(cx-13*s,cy+9*s,27*s,s,'#8a8f7c');
    for(let j=0;j<4;j++){const x=cx+(-12+j*7)*s;rect(x,cy-13*s,2*s,6*s,'#48524b');rect(x+s,cy-8*s,s,4*s,'#3d4846');}
    if(variant){chest(cx+3*s,cy+9*s,s*.8);torch(cx-13*s,cy+1*s);bonePile(cx-7*s,cy+9*s,s*.74);}
    else {mushroom(cx-11*s,cy+9*s,s*.8,'#b77c54');mushroom(cx+10*s,cy+9*s,s*.7,'#75b4ac');gem(cx+1*s,cy-3*s,s*.8);}
  }
  function oreBlock(x,y,s,palette){
    const size=10*s;
    rect(x,y,size,size,'#454d52');rect(x,y,size,1*s,'#818b88');rect(x,y,1*s,size,'#6e7977');
    rect(x,y+size-1*s,size,s,'#293234');rect(x+size-1*s,y,s,size,'#293234');
    const spots=[[2,2],[6,3],[4,6],[7,7],[2,8]];
    spots.forEach(([a,b],i)=>{rect(x+a*s,y+b*s,2.1*s,1.6*s,palette[0]);rect(x+a*s,y+b*s,s,s,palette[1]);});
  }

  function grassland(){
    // Distant terraces, pine forest, foreground sod and tiny wildflowers.
    terracedRidge(surface-V*.27,V*.13,7,'#82afa6',1.0);
    terracedRidge(surface-V*.16,V*.09,6,'#538d78',2.5);
    terracedRidge(surface-V*.085,V*.055,4,'#39754e',-.7);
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
      rect(x,y-2,3,3,pick(['#8dbf4b','#6eac3e','#aad462','#5b9339']));
      if(rng()<.28){rect(x,y-5,1,4,'#497b3b');rect(x-1,y-6,2,2,pick(['#e5bd65','#e9d4a1','#f0b8a6']));}
    }
    for(let x=16;x<W;x+=rand(31,49)){
      if((x>W*.13&&x<W*.34)||(x>W*.65&&x<W*.88))continue;
      tree(x,groundAt(x)-1,rand(1.6,2.5),rng()<.5);
    }
    // A small village split around the forest: cottages, a well, a farm and villagers.
    const unit=W<180?.95:1.7;
    for(const [f,variant,scale] of [[.205,0,1],[.31,1,.82],[.69,1,.86],[.80,0,1]]){
      const x=W*f;
      house(x,groundAt(x)-1,unit*scale,variant);
    }
    const wx=W*.27,farmX=W*.74;
    well(wx,groundAt(wx)-1,unit*.65);farm(farmX,groundAt(farmX)-1,unit*.68);
    for(const f of [.155,.845])villager(W*f,groundAt(W*f)-1,unit*.7);
    // Two distinctive foreground oaks, with a hive and the small life around it.
    for (const fraction of [0.075,.925]) {
      const x=W*fraction, y=groundAt(x)-1, s=W<180?1.15:2.15;
      oak(x,y,s);
      const hx=x+(fraction<.5?5:-12)*s, hy=y-17*s;
      hive(hx,hy,s*.95);
      for(let j=0;j<3;j++)bees.push({x:hx+(j-1)*8*s,y:hy+4*s+j*4*s,s:s*.87,phase:fraction*4+j*2.09});
      for(let j=0;j<6;j++){
        const xx=x+(j-2.5)*6*s, yy=groundAt(xx)-1;
        rect(xx,yy-5*s,s,5*s,'#39633a');rect(xx-s,yy-5*s,s*3,s,pick(['#f8d053','#f1a3a1','#f6f1dc']));
      }
      mushroom(x-13*s,y,s*.75,'#b76b4a');mushroom(x+11*s,y,s*.6,'#d9ba7b');
    }
    // Tiny grazing animal, campsite and lantern, using original sprite silhouettes.
    const ax=W*.19, ay=groundAt(ax)-1;
    sprite(ax,ay-9,['..ccccc...','.chhhhcc..','chhhhhhcc.','chhhhhhbb.','.ccccbbee.','..b..b....','..b..b....'],{c:'#b6b8a2',h:'#f6ebcc',b:'#756a53',e:'#342d27'},W<180?1.3:1.85);
    const fx=W*.81, fy=groundAt(fx)-1;
    rect(fx-4,fy-2,9,2,'#805330');rect(fx-3,fy-4,7,2,'#523b29');
    sprite(fx-3,fy-10,['...y...','..yy...','.oyo.o.','.oyyoo.','ooyyooo','.ooooo.'],{y:'#ffe19b',o:'#e9843c'},1);
    // Stream and reeds, drawn in stepped horizontal pixel ribbons.
    const xx=W*.71, yy=groundAt(xx);
    poly([[xx-23,yy-2],[xx+12,yy-2],[xx+25,yy+7],[xx+10,yy+13],[xx-25,yy+10]],'#285d79');
    rect(xx-18,yy,27,2,'#6bbac1');rect(xx-8,yy+5,22,2,'#448da8');rect(xx-24,yy+9,14,2,'#81c3c7');
    for(let i=0;i<5;i++){rect(xx-28+i*3,yy-4,1,6,'#537a38');rect(xx-28+i*3,yy-4,2,1,'#c2a75e');}
  }
  function textures(y0,y1,palette,step,rate=1){
    for(let y=y0;y<y1;y+=step) for(let x=0;x<W;x+=step){
      if(rng()>rate)continue;
      const c=pick(palette);
      rect(x,y,step,step,c);
      rect(x,y,step,1.35,'rgba(244,224,189,.20)');
      rect(x,y,1.3,step,'rgba(222,212,183,.13)');
      rect(x,y+step-1.5,step,1.5,'rgba(10,13,17,.36)');
      rect(x+step-1.5,y,1.5,step,'rgba(10,13,17,.33)');
      if(rng()<.8){rect(x+2,y+2,Math.max(2,step*.38),2,pick(palette));rect(x+step*.59,y+step*.54,3,2,pick(palette));}
      if(rng()<.25)rect(x+3,y+step-4,Math.max(1,step*.31),1,'rgba(235,223,203,.18)');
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
      const cx=W*.21,cs=W<180?1:1.35;
      rect(cx,yy+12-9*cs,21*cs,9*cs,'#5b686c');rect(cx+2*cs,yy+12-10*cs,17*cs,2*cs,'#a1acad');rect(cx+3*cs,yy+12-6*cs,15*cs,4*cs,'#37424a');
      rect(cx+3*cs,yy+12,4*cs,4*cs,'#10151b');rect(cx+14*cs,yy+12,4*cs,4*cs,'#10151b');ore(cx+10*cs,yy+12-12*cs,'#c2ae80','#9d8052',.9);
    } else {
      for(let i=0;i<12;i++){
        const xx=rand(0,W),mid=y+Math.sin(xx/W*8+phase)*V*.07+Math.sin(xx/W*21+phase)*V*.018;
        crystals(xx,mid+V*.12,kind==='deep'?'#4e8f9b':'#2a8189',kind==='deep'?'#a6e3db':'#7fcfbc',rand(1.1,2.1));
      }
      if(kind==='water'){
        // A stepped waterfall feeds the flooded side chamber.
        const wx=W*.09,midY=y+Math.sin(wx/W*8+phase)*V*.07+Math.sin(wx/W*21+phase)*V*.018;
        const y0=midY-V*.19+3, h=V*.31;
        rect(wx,y0,8,h,'#326f91');rect(wx+1,y0,3,h,'#67b1bf');rect(wx+2,y0+5,1,h-5,'#b4e0d7');
        for(let k=0;k<7;k++)rect(wx+rand(-5,15),y0+h+rand(-2,3),rand(2,5),1,'#97d6d1');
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
    // Side-wall details remain visible beside the portfolio panels.
    for (const fraction of [.105,.89]) {
      const x=W*fraction, midY=y+Math.sin(x/W*8+phase)*V*.07+Math.sin(x/W*21+phase)*V*.018;
      const ceiling=midY-V*(kind==='deep'?.13:.19), floor=midY+V*(kind==='deep'?.13:.19)-6;
      const s=W<180?1.35:2.05;
      if(kind==='mine'){
        web(x-6*s,ceiling+11,s*.85);
        chest(x-13*s,y+V*.065+10,s);
        if(fraction>.5)skeleton(x+1*s,y+V*.065+10,s,true,1);else wanderer(x+4*s,y+V*.065+10,s);
      } else {
        skeleton(x-8*s,floor,s,fraction>.5,kind==='deep');
        if(fraction<.5)spider(x+8*s,floor,s*.9);else slime(x-21*s,floor,s*.95);
        bonePile(x+5*s,floor,s*.7);
        mushroom(x-11*s,floor,s*.75,kind==='deep'?'#7b71aa':'#497d91');
        mushroom(x-17*s,floor,s*.5,'#709ba5');
        web(x-5*s,ceiling+9,s*.75);
        bats.push({x:x-12*s,y:ceiling+18,s:s*.8,phase:fraction*7+phase});
        if(fraction>.5)chest(x+9*s,floor,s*.8);
      }
      // Cyan diamond seams built into the stone just outside each cave.
      glints.push({x:x+6*s,y:floor+13*s,phase:fraction*5+phase,s});
    }
    g.restore();
    for(const fraction of [.105,.89]){
      const x=W*fraction, midY=y+Math.sin(x/W*8+phase)*V*.07+Math.sin(x/W*21+phase)*V*.018;
      const floor=midY+V*(kind==='deep'?.13:.19)-6, s=W<180?1.2:1.9;
      diamondVein(x-9*s,floor+11*s,s);diamondVein(x+7*s,floor+17*s,s*.75);
    }
  }
  function cloud(x,y,s,ctx=view){
    const layers=[[-12,5,56,9],[-3,-1,44,13],[6,-9,29,17],[14,-15,15,12],[32,1,17,10]];
    for(const [a,b,w,h] of layers)rect(x+a*s,y+b*s,w*s,h*s,'#96b7c7',ctx);
    for(const [a,b,w,h] of layers)rect(x+a*s,y+(b-2)*s,w*s,h*.72*s,'#d5e3e1',ctx);
    rect(x+7*s,y-11*s,20*s,3*s,'#f1eee0',ctx);rect(x-8*s,y+1*s,17*s,3*s,'#e4e8e3',ctx);
  }
  function build(){
    seed=271828;bees=[];bats=[];glints=[];
    const scale=innerWidth<600?2.5:3;
    W=Math.ceil(innerWidth/scale); V=Math.ceil(innerHeight/scale);
    H=Math.ceil(V*5.5);
    canvas.width=W;canvas.height=V;landscape.width=W;landscape.height=H;
    g.imageSmoothingEnabled=false;view.imageSmoothingEnabled=false;
    surface=Math.round(V*1.04);shale=Math.round(V*1.60);deep=Math.round(V*3.16);bottom=Math.round(V*4.54);
    // Sky painted in crisp bands; streaks and sun have the same pixel grid.
    const sky=['#397cac','#438ab8','#509bc4','#69afd0','#80c0cf','#9dced1','#c0dcd3'];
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
    textures(surface+22,shale-12,['#785437','#68482f','#926740','#5a402b','#a47447'],12,.98);
    textures(shale+12,deep-14,['#555d5c','#464f50','#646a65','#3b4446','#747870'],13,.96);
    textures(deep+13,bottom-10,['#373b44','#41424a','#2d333c','#44434e','#34383f'],12,.98);
    textures(bottom+14,H,['#242831','#373a43','#171b24','#42434b','#2c3039'],11,.98);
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
    // Rich veins, explicitly sized enough to read from a scrolling viewport.
    for(const [f,d,colors] of [
      [.11,1.53,['#a37550','#e6b68a']],[.84,1.54,['#719758','#c3d592']],
      [.14,1.77,['#a4a79b','#f5e3b0']],[.88,2.37,['#b6973d','#ffe17c']],
      [.13,2.50,['#4d7cbb','#9ac9ff']],[.82,3.23,['#b34946','#f49c79']],
      [.12,3.10,['#27a8a3','#a5fae0']],[.87,3.95,['#8061ab','#d9b1f7']],
      [.15,4.36,['#bf5946','#ffb775']],[.84,4.53,['#4eafb2','#d6ffee']]
    ]){
      const x=W*f, yy=V*d, u=W<180?.85:1.25;
      oreBlock(x,yy,u,colors);oreBlock(x+10*u,yy+10*u,u,colors);oreBlock(x-10*u,yy+10*u,u,colors);
    }
    // Distinct mine entrances and shafts lead down to the flooded and lava caves.
    pocket(W*.15,V*1.37,W<180?.8:1.24,1);
    pocket(W*.84,V*2.43,W<180?.8:1.2,0);
    pocket(W*.12,V*3.20,W<180?.8:1.1,0);
    shaft(W*.04,V*1.42,V*2.05,1,22);
    shaft(W*.85,V*2.14,V*2.86,-1,23);
    shaft(W*.06,V*2.90,V*3.66,1,21);
    shaft(W*.88,V*3.76,V*4.27,-1,20);
    cave(V*2.04,1.4,'mine');cave(V*2.83,4.4,'water');cave(V*3.65,2.2,'deep');cave(V*4.25,5.1,'deep');
    // Solid bottom cap with fractured blocks, magma hairlines and embedded minerals.
    for(let i=0;i<W*.55;i++){
      const x=rand(0,W),y=rand(bottom+22,H-4);
      rect(x,y,rand(3,9),2,pick(['#55525b','#171b23','#44424a']));
      if(i%22===0){rect(x,y,2,rand(3,9),'#a44d37');rect(x+2,y+4,4,1,'#db8a4b');}
    }
    // Hidden geode pockets in the deepest bedrock, with a chunky stepped outline
    // and shards arranged around the perimeter rather than a copied game texture.
    for(const fraction of [.09,.91]){
      const x=W*fraction, yy=H-V*.52, r=Math.min(24,W*.055);
      const pts=[[-.45,-1],[.45,-1],[1,-.45],[1,.45],[.45,1],[-.45,1],[-1,.45],[-1,-.45]];
      poly(pts.map(([a,b])=>[x+a*r,yy+b*r]),'#67606a');
      poly(pts.map(([a,b])=>[x+a*r*.82,yy+b*r*.82]),'#594869');
      poly(pts.map(([a,b])=>[x+a*r*.57,yy+b*r*.57]),'#252333');
      for(let j=0;j<7;j++){
        const ang=j*Math.PI*2/7;const gx=x+Math.cos(ang)*r*.64,gy=yy+Math.sin(ang)*r*.64;
        crystals(gx-3,gy,'#a487cb','#e4c5f7',.55);
      }
      gem(x-3,yy-1,.65);
      for(let j=0;j<4;j++)rect(x-r-6-j*2,yy+r*.8+j*2,3,2,'#a76847');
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
    // Independent living details, animated only while their depth is visible.
    const time=motion.matches?0:(typeof performance==='undefined'?0:performance.now())/1000;
    for(const b of bees){
      const yy=b.y-camera+Math.sin(time*2.2+b.phase)*4;
      if(yy>-20&&yy<V+20)bee(b.x+Math.sin(time*1.2+b.phase)*8,yy,b.s,Math.floor(time*9+b.phase)%2,Math.cos(time*1.2+b.phase)<0);
    }
    for(const b of bats){
      const yy=b.y-camera+Math.sin(time*1.6+b.phase)*5;
      if(yy>-20&&yy<V+20)bat(b.x+Math.cos(time*.85+b.phase)*10,yy,b.s,Math.floor(time*6+b.phase)%2);
    }
    if(!motion.matches)for(const a of glints){
      const yy=a.y-camera;
      if(yy>0&&yy<V&&Math.sin(time*1.8+a.phase)>.82){
        rect(a.x,yy-1,1,3,'#e5fffa',view);rect(a.x-1,yy,3,1,'#e5fffa',view);
      }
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
  // Low-rate ambient animation avoids a full-speed canvas loop and pauses in hidden tabs.
  if(typeof setInterval==='function')setInterval(()=>{if(!document.hidden&&!motion.matches)schedule();},125);
})();

