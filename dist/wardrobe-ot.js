/* A late shift on the skyline. All clocks and windows are decorative. */
window.ArcadeOutfit.themes.ot = (() => {
  "use strict";
  const ink="#211935", light="#fff0b7", neon="#7ae2f7", red="#ed4d4c";

  function background({rect:r,line:l,shape},w,h) {
    const m=w>>1, desk=h-22, moon=m+Math.min(47,m-16), y=desk-67;
    r(0,0,w,h,"#171735");
    for (const [n,c] of ["#202053","#2e3074","#4b3887","#844b95","#b66894"].entries()) {
      r(0,desk-87+14*n,w,15,c);
    }
    for(let x=3;x<w;x+=11) r(x,10+(x*17)%(desk-33),1,1,"#d5c9ff");
    r(moon-7,y-4,14,9,light); r(moon-4,y-7,8,15,light);
    r(moon-2,y-6,10,10,"#2e3074"); r(moon,y-8,8,14,"#2e3074");
    // Two rows of buildings and a rooftop antenna.
    for(let x=-5;x<w;x+=11) {
      const top=desk-19-((x+7)*13)%22;
      r(x,top,10,desk-top,"#463f77");
      for(let i=top+3;i<desk-7;i+=6) r(x+2,i,6,2,i%3? "#b980c2":"#7779cb");
    }
    for(let x=-4;x<w;x+=19) {
      const top=desk-22-((x+29)*7)%26;
      r(x,top,17,desk-top,"#181e47"); r(x+3,top-3,10,4,"#181e47");
      r(x+1,top+1,15,1,"#6761a0"); r(x+9,top-7,1,5,ink); r(x+9,top-8,1,2,red);
      for(let a=0;a<3;a++) for(let b=top+4;b<desk-5;b+=5)
        r(x+2+a*5,b,3,2,["#33709d","#524c90","#ed93a5","#f7bd78","#354070"][(a+x+b*3)%5]);
    }
    for(let x=m%56-57;x<w;x+=56) {
      r(x,0,5,desk,ink); r(x+1,0,1,desk,"#505080");
      l(x+7,9,x+12,4,"#514f89"); l(x+7,14,x+15,6,"#514f89");
    }
    r(0,0,w,5,ink); r(0,5,w,2,"#5d4f83");
    r(0,desk-9,w,8,ink); r(0,desk-8,w,2,"#544872");
    // Articulated desk light and pool of warm light.
    const x=m-48;
    l(x-12,desk-3,x-17,desk-33,ink,4); l(x-16,desk-31,x+3,desk-49,ink,4);
    l(x-11,desk-5,x-16,desk-31,"#8687ba"); l(x-15,desk-31,x+3,desk-48,"#8687ba");
    shape([[x-6,desk-36],[x+8,desk-36],[x+20,desk],[x-17,desk]],"#ffc05c40");
    r(x-3,desk-49,9,12,ink); r(x-9,desk-43,21,8,ink);
    r(x-6,desk-42,15,6,"#ffc157"); r(x-2,desk-47,7,6,"#e48b3a");
    r(x-8,desk-38,19,2,light); r(x-3,desk-36,9,3,"#fff7d1");
    r(0,desk-2,w,24,ink); r(0,desk,w,18,"#54416b"); r(0,desk,w,2,"#9a75a3");
    r(0,desk+18,w,2,"#83618e"); r(x-18,desk,33,8,"#987070");
    for(let i=0;i<4;i++) {
      const dx=x-13+(i%2)*3, dy=desk-7*i;
      r(dx-1,dy-1,25,8,ink); r(dx,dy,23,5,"#d7cbcb"); r(dx,dy,23,2,"#fff6dc");
      r(dx+3,dy+2,13,1,"#ae98b1"); r(dx+17,dy,4,4,i%2?neon:red);
    }
    r(x-11,desk-24,25,3,ink); r(x-10,desk-23,23,2,"#f9b557");
  }
  function motion({rect:r},w,h,f) {
    const x=(w>>1)+32, y=h-88;
    for (const i of [0,1,2]) {
      if ((f+8*i)%24<8) {
        r(x+i*14,y-i*5,5,1,neon); r(x+i*14+2,y-i*5-2,1,5,neon);
      }
    }
  }
  function shirt({rect:r,line:l,shape}) {
    r(-23,-17,46,12,"#91a0c2"); r(-18,-23,36,24,"#cfd7e2");
    for(let i=-15;i<17;i+=5) r(i,-18,1,17,"#a7b6d9");
    shape([[-15,-23],[14,-23],[8,-12],[0,-17],[-7,-11]],"#fffbe2");
    l(-13,-20,-7,-11,"#586185",2); l(12,-20,9,-12,"#586185",2);
    shape([[-5,-20],[6,-20],[4,-14],[11,-5],[7,1],[0,-2],[-1,-13]],ink);
    r(-3,-19,7,5,red); l(0,-13,6,-4,red,4); l(3,-6,7,-9,light);
  }
  function face({rect:r,line:l},nap,shades,f,lift) {
    for(const x of [-12,12]) {
      r(x-6,4,12,3,"#854357"); r(x-4,7,8,2,"#b76055");
      r(x-5,4,10,2,"#513451");
      if(!nap && !shades) {
        r(x-5,-7,10,4,"#dd8239"); r(x-5,-4,10,2,ink);
        l(x-4,-10,x+3,-10,"#833739",1);
      }
    }
    if (!nap && !lift) {
      const y=-15+Math.floor(f%12/3);
      r(24,y,4,8,ink); r(23,y+3,6,4,ink); r(25,y+1,2,6,neon); r(24,y+4,4,2,neon);
    }
  }
  function props({rect:r,line:l,shape},f,lift,paw) {
    const x=Math.round(48*(1-lift)), y=Math.round(9-19*lift)+(lift && f%6<3 ? 1:0);
    // A ridged red bowl, fried egg, scallions, and steam.
    shape([[x-16,y-13],[x+16,y-13],[x+12,y+1],[x-12,y+1]],ink);
    shape([[x-14,y-11],[x+14,y-11],[x+10,y-1],[x-10,y-1]],red);
    r(x-15,y-15,30,6,ink); r(x-13,y-14,26,3,light); r(x-13,y-9,26,2,light);
    r(x-7,y-5,14,2,"#ffbc44"); r(x-9,y-17,10,5,ink); r(x-8,y-16,8,4,"#fffde4");
    r(x-6,y-16,4,3,"#ffae25"); r(x+4,y-16,7,3,"#7dbb4e");
    for(let i=0;i<3;i++) r(x-2+i*3,y-14,2,3,"#fcaa38");
    if(lift===1) {
      const raised=f%6<4;
      const top=y-(raised?21:17);
      for(let i=0;i<3;i++) l(x-2+i*2,top,x+i*2,y-12,i%2?"#ffce53":"#ca7028");
      for(const offset of [0,3]) {
        l(x-2,top+offset,x+23,y-25+offset,ink,2);
        l(x-2,top+offset,x+23,y-25+offset,"#ffad6b");
      }
      paw(-18,y-1); paw(x+22,y-19);
    } else {
      l(x+1,y-15,x+8,y-28,light,2); l(x+5,y-15,x+12,y-27,light,2);
      if (lift) { paw(-18,y-1); paw(23,y-5); }
    }
    for(let i=0;i<2;i++) {
      const a=x-8+6*i, b=y-19-((f+i*4)%8);
      r(a,b,2,4,"#fff4dca8"); r(a+2,b-2,2,3,"#fff4dca8");
    }
  }
  return {background,motion,shirt,face,props};
})();
