/* A palm-framed cove and a cold coconut on a wooden beach table. */
window.ArcadeOutfit.themes.beach = (() => {
  "use strict";
  const ink="#2a2139", coral="#ff5161", sun="#ffcb50", white="#fff9da", teal="#0b726d";
  function palm({rect:r,line:l,shape},x,y,dir) {
    const poly=(points,c)=>shape(points.map(([a,b])=>[x+a*dir,y+b]),c);
    poly([[-17,68],[-14,42],[-4,1],[3,1],[-5,42],[-5,68]],ink);
    poly([[-15,68],[-12,42],[-3,1],[1,1],[-7,43],[-7,68]],"#b7643a");
    for(let i=0;i<8;i++){
      const dx=x-dir*Math.min(12,4+Math.floor(i*1.5));
      l(dx-2,y+6+i*8,dx+3,y+4+i*8,"#f2a54d",2);
    }
    // Separate leaves, with stepped notches in the silhouette.
    for(const [d,up] of [[-1,0],[1,-13],[1,5]]){
      const tip=up+7;
      poly([[0,2],[7*d,up-4],[18*d,up-6],[30*d,up-3],[36*d,tip],[26*d,up+3],
        [24*d,up],[23*d,up+3],[15*d,up+2],[12*d,up-1],[12*d,up+3],[2*d,6]],teal);
      poly([[2,0],[7*d,up-4],[18*d,up-6],[30*d,up-3],[32*d,up+1],[21*d,up-2],[10*d,up],[4*d,3]],"#67c84e");
    }
    poly([[0,0],[10,6],[17,17],[17,27],[12,23],[11,19],[9,20],[7,13],[5,15]],teal);
    r(x-5,y+1,7,7,ink); r(x+1,y+4,6,6,ink);
    r(x-4,y+2,4,4,"#da8d43"); r(x+2,y+5,4,4,"#b86436");
  }
  function background(p,w,h) {
    const {rect:r,line:l,shape}=p, m=w>>1, desk=h-22, horizon=desk-41;
    r(0,0,w,h,"#388cdc"); r(0,Math.floor(horizon*.28),w,h,"#5ec6f2");
    r(0,horizon-22,w,24,"#97e7fc"); r(0,horizon-8,w,10,"#fbe4ad");
    const x=m+45,y=horizon-25;
    r(x-10,y-6,20,13,white); r(x-7,y-9,14,19,white); r(x-4,y-11,8,23,white);
    r(x-8,y-5,16,11,sun); r(x-5,y-8,10,17,sun);
    for (let i=m%73-78;i<w;i+=73) {
      r(i,horizon-16,38,3,white); r(i+6,horizon-21,22,6,white); r(i+10,horizon-25,11,5,white);
      r(i+23,horizon-12,23,2,white); r(i+4,horizon-14,27,1,"#ffc9aa");
    }
    for(let a=0;a<w;a+=48) shape([[a,horizon],[a+12,horizon-6],[a+17,horizon-4],
      [a+32,horizon-9],[a+48,horizon]],"#2d99a7");
    r(0,horizon,w,44,"#087fbd"); r(0,horizon+5,w,24,"#0eb7c1"); r(0,horizon+14,w,20,"#45dbce");
    r(0,desk-20,w,2,"#b0f7da"); r(0,desk-18,w,20,"#ffdb83"); r(0,desk-18,w,3,white);
    for(let i=0;i<w;i+=12) {
      r(i,desk-19+i%5,8,2,white); r(i,desk-9+i%7,4,1,"#e59755");
    }
    palm(p,m-Math.min(m-7,Math.round(w*.38)),desk-71,1);
    if(w>185) palm(p,w-12,desk-67,-1);
    // A little red-sailed boat remains inside the phone crop.
    const b=m+44;
    r(b,horizon-12,1,16,ink);
    shape([[b-1,horizon-11],[b-10,horizon+1],[b-1,horizon+1]],white);
    shape([[b+2,horizon-8],[b+9,horizon+1],[b+2,horizon+1]],coral);
    r(b-10,horizon+3,21,2,ink); r(b-7,horizon+5,15,2,"#b14a47");
    r(0,desk-1,w,23,ink); r(0,desk+1,w,18,"#da884f");
    for(let a=0;a<3;a++) {
      r(0,desk+1+a*6,w,4,"#f1a75c"); r(0,desk+1+a*6,w,1,"#ffd17b");
      for(let j=a*32;j<w;j+=64) r(j,desk+2+a*6,1,4,"#a46350");
    }
    // Folded striped towel on the edge of the table.
    r(m-65,desk+5,31,17,ink); r(m-63,desk+6,27,16,white);
    for(let a=0;a<4;a++) r(m-62+7*a,desk+6,4,16,coral);
    l(m-63,desk+17,m-37,desk+17,"#bc6d60",2);
  }
  function motion({rect:r},w,h,f) {
    for(let i=0;i<18;i++){
      const a=(i*31)%w+Math.round(6*Math.sin((f+i)*Math.PI/12)), y=h-55+i%11;
      r(a,y,4+(i%4),1,i%2?"#bdffed":"#009dad");
    }
    const x=(w>>1)+46, y=h-90;
    for(const i of [-15,14]) if((f+(i>0?5:0))%12<6){
      r(x+i,y,5,1,white); r(x+i+2,y-2,1,5,white);
    }
  }
  function flower(r,x,y,c) {
    r(x-1,y-3,3,7,c); r(x-3,y-1,7,3,c); r(x-2,y-2,5,5,c); r(x-1,y-1,3,3,sun);
  }
  function shirt({rect:r,line:l,shape}) {
    r(-23,-17,46,12,"#068f92"); r(-17,-24,34,25,"#11bcb2");
    shape([[-12,-21],[12,-21],[0,-12]],"#fdcb70");
    l(-11,-20,0,-11,teal,2); l(10,-20,0,-11,teal,2); r(0,-10,2,11,teal);
    for (const [x,y] of [[-17,-12],[-8,-5],[15,-13],[9,-4]]) flower(r,x,y,x>0?coral:white);
    for(const y of [-9,-4]) r(0,y,2,2,white);
    for (const x of [-12,14]) l(x,-7,x+3,-4,teal,2);
  }
  function face({rect:r}) {
    r(19,-18,7,4,teal); r(16,-12,4,5,teal);
    flower(r,20,-13,"#bf324e"); flower(r,18,-15,coral);
  }
  function props({rect:r,line:l,shape},f,lift,paw) {
    const x=Math.round(47-49*lift), y=8-Math.round(14*lift)+(lift && f%8<4?1:0);
    const tip=lift===1?0:x-15;
    l(x-2,y-17,tip,y-26,ink,3); l(x-1,y-17,tip+1,y-25,white);
    l(tip,y-26,tip+4,y-26,coral,2);
    // Coconut husk, exposed flesh and paper parasol.
    shape([[x-13,y-15],[x-8,y-21],[x+8,y-21],[x+13,y-15],[x+13,y-4],[x+7,y+2],[x-7,y+2],[x-13,y-4]],ink);
    shape([[x-11,y-14],[x-7,y-19],[x+7,y-19],[x+11,y-14],[x+11,y-4],[x+6,y],[x-6,y],[x-11,y-4]],"#459a40");
    r(x-9,y-14,14,11,"#86ce3b"); r(x-6,y-10,3,5,"#d8f55c");
    r(x-8,y-18,17,5,white); r(x-5,y-17,11,2,"#a97338"); r(x,y-19,2,4,coral);
    l(x+6,y-16,x+12,y-28,ink);
    shape([[x+3,y-27],[x+12,y-30],[x+19,y-22]],ink);
    shape([[x+4,y-27],[x+12,y-29],[x+18,y-23]],coral);
    l(x+12,y-28,x+10,y-26,white,2);
    flower(r,x+8,y-13,coral);
    if(lift) { paw(-19+4*lift,y-4); paw(Math.min(24,x+13),y-4); }
  }
  return {background,motion,shirt,face,props};
})();
