/* The inn is a costume backdrop, independent of the region and clock. */
window.ArcadeOutfit.themes.japan = (() => {
  "use strict";
  const ink="#3d243a", paper="#fff1cd", pink="#ff9cba", red="#d93c46", wood="#915047";
  function blossom(r,x,y) {
    r(x-4,y-1,9,3,pink); r(x-1,y-4,3,9,pink); r(x-3,y-3,7,7,pink);
    r(x-2,y-2,5,5,"#ffd4db"); r(x-1,y-1,3,3,"#e95782"); r(x,y,1,1,paper);
  }
  function background({rect:r,line:l,shape},w,h) {
    const m=w>>1, desk=h-22, edge=Math.max(4,m-83);
    r(0,0,w,h,"#88669f");
    r(0,desk-79,w,76,"#d688ae"); r(0,desk-54,w,45,"#f5acaa");
    r(0,desk-48,w,42,"#ffd0a9");
    const peak=m-43;
    r(peak-9,desk-55,19,13,paper); r(peak-6,desk-58,13,19,paper);
    shape([[peak-45,desk-21],[peak-14,desk-39],[peak-4,desk-53],[peak+5,desk-53],
      [peak+18,desk-37],[peak+41,desk-21]],"#665991");
    shape([[peak-14,desk-39],[peak-4,desk-53],[peak+5,desk-53],[peak+15,desk-41],
      [peak+6,desk-44],[peak+4,desk-41],[peak,desk-45],[peak-5,desk-42],[peak-7,desk-45]],"#f9e7ee");
    // Timber guesthouse, indigo roof, glowing paper doors.
    const house=m+33;
    r(house,desk-42,45,24,ink); r(house+3,desk-39,39,18,"#ffd889");
    for(let x=house+5;x<house+42;x+=5) r(x,desk-41,2,19,wood);
    for(const y of [-36,-30,-25]) r(house,desk+y,45,1,wood);
    shape([[house-7,desk-39],[house+4,desk-52],[house+34,desk-52],[house+49,desk-39]],ink);
    r(house-5,desk-44,52,3,"#463860"); r(house-7,desk-42,56,2,"#a96171");
    for (let x=house+5;x<house+36;x+=5) l(x,desk-51,x-5,desk-45,"#725572");
    for(const x of [0,w-edge]) {
      r(x,0,edge,desk,ink); r(x+2,0,edge-4,desk,"#f7ae74");
      for(let i=6;i<edge-2;i+=9) r(x+i,0,1,desk,wood);
      for(let y=7;y<desk;y+=10) r(x,y,edge,1,wood);
      r(x,desk-25,edge,25,wood);
    }
    r(0,0,w,6,ink); r(0,5,w,3,wood);
    // A branch above the pool, clusters of cherry blossom, and a paper lantern.
    for(const d of [-1,1]){
      const root=m+d*78;
      l(root,8,m+d*37,24,ink,4); l(m+d*51,19,m+d*22,11,ink,2);
      for(let i=0;i<17;i++){
        const x=m+d*(22+i*3), y=10+(i*11)%16;
        r(x-4,y-3,9,8,"#ce507e"); blossom(r,x,y);
      }
    }
    const lantern=m+46;
    r(lantern,0,2,20,ink); r(lantern-6,16,13,27,ink);
    r(lantern-9,20,19,19,ink); r(lantern-7,21,15,17,red);
    r(lantern-5,19,11,21,"#fd6845"); r(lantern-4,22,9,13,"#ffb863");
    for(const dx of [-3,0,3]){
      r(lantern+dx,25,1,3,ink); r(lantern+dx-1,28,1,2,ink);
    }
    r(lantern-4,31,9,1,ink); r(lantern-3,32,7,1,ink); r(lantern-1,43,3,3,"#ed3e57");
    r(0,desk-22,w,24,"#328e99"); r(0,desk-16,w,18,"#7fdccb");
    for(let i=0;i<w;i+=14){
      const y=desk-25-(i*3)%9;
      r(i,y,15,10,ink); r(i+2,y-2,11,5,ink);
      r(i+1,y,12,6,"#6a5975"); r(i+3,y,8,2,"#af8b97");
      r(i+2,desk-14+i%7,10,1,"#ccf9d9");
    }
    r(0,desk-2,w,24,ink); r(0,desk,w,18,wood);
    r(0,desk,w,2,"#ffc884"); r(0,desk+3,w,13,"#c67956");
    for(let x=0;x<w;x+=14) {
      r(x,desk+2,1,16,wood); r(x+2,desk+4,1,10,"#efa563");
    }
    r(0,desk+17,w,2,"#f3ad72");
  }

  function motion({rect:r},w,h,f) {
    const m=w>>1;
    for(let i=0;i<6;i++){
      const a=(f+i*4)%24, x=m+(i%2?1:-1)*(36+(i*7)%27)+Math.round(5*Math.sin(a*Math.PI/12));
      const y=9+Math.floor(a*(h-36)/24);
      r(x,y,4,2,"#f26496"); r(x+(a%6<3?0:2),y-1,2,2,"#ffe4eb");
      const b=(f+i*3)%12;
      const sx=m+(i%2?1:-1)*(36+i*5);
      r(sx,h-36-b,3,8,"#fffde680"); r(sx+2,h-42-b,3,7,"#fffde65c");
    }
  }
  function shirt({rect:r,line:l,shape}) {
    r(-23,-17,46,12,"#46387d"); r(-17,-22,34,23,"#5d54a1");
    shape([[-14,-22],[14,-22],[-2,-8]],paper);
    l(10,-21,-4,-8,ink,4); l(10,-21,-4,-8,"#f792ac",2);
    l(-11,-22,3,-10,ink,4); l(-11,-22,3,-10,"#f792ac",2);
    for (const x of [-16,16]) blossom(r,x,-13);
    r(-17,-7,34,8,ink); r(-16,-6,32,6,"#f5af45");
    r(-16,-4,32,2,red); r(-3,-6,6,6,red); r(-1,-5,2,4,paper);
  }
  function face({rect:r},nap,shades,f,lift) {
    r(-11,-28,22,9,ink); r(-8,-30,16,3,ink);
    r(-9,-26,18,5,paper); r(-7,-28,14,4,paper); r(-7,-23,11,2,"#e4bcc3");
    blossom(r,17,-16);
    if(lift===1 && !shades) {
      for (const x of [-12,12]) {
        r(x-4,-6,8,10,"#ffa145"); r(x-5,-1,10,2,ink); r(x-3,-3,6,2,ink);
      }
    }
  }
  function props({rect:r,line:l},f,lift,paw) {
    // Three-colour dumplings, tea saucer and a steaming cup of matcha.
    r(-62,5,28,4,ink); r(-59,9,22,2,ink); r(-60,6,24,2,paper);
    l(-62,-9,-38,5,ink,2);
    for(let i=0;i<3;i++) {
      const x=-55+6*i, y=-5+i*3;
      r(x-5,y-3,10,6,ink); r(x-3,y-5,6,10,ink);
      r(x-3,y-3,6,6,[pink,paper,"#89cb81"][i]); r(x-2,y-2,2,1,"#fffce5");
    }
    r(34,6,26,3,ink); r(37,7,20,1,red);
    const x=Math.round(47*(1-lift)), y=6-Math.round(21*lift)+(lift && f%8<4?1:0);
    r(x-10,y-17,20,14,ink); r(x-8,y-4,16,5,ink);
    r(x-8,y-15,16,11,paper); r(x-6,y-7,12,5,"#a0c9ba");
    r(x-7,y-15,14,3,"#64913c"); r(x-4,y-14,7,1,"#d4ef97");
    r(x-8,y-8,16,2,"#368383"); r(x-3,y-11,6,3,"#368383");
    if (lift) { paw(-19+8*lift,y-5); paw(Math.min(24,x+11),y-5); }
    for (const i of [-5,4]) {
      const z=y-19-((f+i+8)%8);
      r(x+i,z,2,3,"#fffadf9c"); r(x+i+1,z-3,2,3,"#fffadf9c");
    }
  }
  return {background,motion,shirt,face,props};
})();
