/* Local pixel artwork. This file is requested only on the first try-on. */
window.ArcadeOutfit = (() => {
  "use strict";
  const ink="#361f35", fur="#ffa145", stripe="#d46032", light="#ffcb6a", cream="#fff1c5";
  const jade="#18756a", mint="#6be1b6", red="#d74239", gold="#ffca47";
  const backgrounds = new WeakMap();
  // The three optional scripts register their own scene and animation layers.
  const themes = Object.create(null);

  function booth(p,w,h) {
    const { rect:r,line:l } = p, mid = w>>1;
    r(0,0,w,h,"#6f9684");
    for (let y=0;y<h;y+=10) for (let x=0;x<w;x+=10) {
      r(x,y,9,9,(x+y)%20 ? "#a3cbb3":"#bcdec1");
      r(x,y,8,1,"#e3efc2");
    }
    // A sunset window, red vinyl bench and scalloped canvas awning.
    const edge = mid - Math.round(w*.31);
    r(edge,0,w-2*edge,h-47,ink);
    r(edge+3,0,w-2*edge-6,h-51,"#f19b77");
    r(edge+3,0,w-2*edge-6,Math.round(h*.34),"#ca6e68");
    for (let x=edge+3;x<w-edge-10;x+=8) {
      const y=h-62-(x*7)%19;
      r(x,y,8,h-51-y,"#66506b");
      for(let i=y+3;i<h-53;i+=5) r(x+2,i,3,2,(i+x)%3 ? "#ffc580":"#a46670");
    }
    for (const x of [edge+10,mid,w-edge-13]) {
      r(x,0,4,h-48,ink); r(x+1,0,1,h-48,"#bd6751");
    }
    r(0,h-48,w,26,ink); r(0,h-46,w,23,"#8d3041");
    for (let x=mid%17-18;x<w;x+=17) {
      r(x,h-46,15,18,"#c84543"); r(x+1,h-45,13,2,"#f77a54");
      r(x+2,h-42,2,10,"#de5545"); r(x+1,h-28,14,2,"#ab3443");
    }
    for (let x=mid%12-12;x<w;x+=12) {
      const dark=(x-mid%12)%24===0;
      r(x,0,12,10,ink); r(x+2,9,8,3,ink);
      r(x,0,12,8,dark?red:cream); r(x+2,8,8,2,dark?"#ae343d":"#f7ba71");
      r(x,6,12,1,dark?"#ff845c":"#fffbd6");
    }
    for (const x of [edge+17,w-edge-18]) {
      r(x,0,1,18,ink); r(x-3,17,7,4,ink); r(x-6,20,13,5,ink);
      r(x-4,20,9,3,jade); r(x-5,23,11,2,gold); r(x-2,25,5,2,cream);
    }
    const x=w-Math.max(14,edge>>1), y=Math.round((h-36)*.48);
    r(x-11,y-9,22,36,ink); r(x-9,y-7,18,32,red); r(x-7,y-5,14,28,cream);
    // Hand-painted 冰室 sign.
    for (const [a,b,c,d] of [[-5,0,-4,1],[-5,7,-4,4],[0,-3,0,7],[-2,7,0,7],
      [-3,0,-1,0],[-1,0,-3,5],[1,2,5,-1],[1,1,5,6],[0,10,0,11],[-5,12,5,12],
      [-5,12,-5,14],[5,12,5,14],[-3,14,3,14],[-1,14,-3,16],[-3,16,3,16],
      [2,15,4,17],[0,17,0,20],[-3,18,3,18],[-5,20,5,20]]) l(x+a,y+b,x+c,y+d,red);
  }

  function backdrop(canvas,look,scene,theme) {
    const {width:w,height:h} = canvas, mid = w>>1;
    const key = [w,h,look.cafe,look.theme,look.card,look.sticker,scene].join("/");
    const cached = backgrounds.get(canvas);
    if (cached?.key === key) return cached.image;
    const image = document.createElement("canvas");
    image.width=w; image.height=h;
    const ctx=image.getContext("2d"), p=ArcadePier.brush(ctx), r=p.rect;
    ctx.imageSmoothingEnabled=false;
    if (theme) theme.background(p,w,h);
    else if (look.cafe) booth(p,w,h);
    else if (scene) {
      const sky=ArcadePier.background(scene);
      const width=Math.max(w,(h-22)*3);
      ctx.drawImage(sky,mid-(width>>1),0,width,h-22);
    } else {
      r(0,0,w,h,"#49305b");
      for(let x=0;x<w;x+=9) {
        const y=8+(x*43)%74;
        r(x,y,3,1,"#ffca81"); r(x+1,y-1,1,3,"#ffca81");
      }
    }
    const desk=h-22;
    if (!theme) {
      r(0,desk-1,w,24,ink); r(0,desk+1,w,18,"#f9c880");
      r(0,desk+1,w,2,cream); r(0,desk+18,w,2,"#ca694d");
      for(let x=0;x<w;x+=14) {
        r(x,desk+11,7,7,"#e5a569"); r(x+7,desk+4,7,7,"#e5a569");
      }
    }
    if (look.card) {
      const x=Math.min(w-36,mid+35), y=desk-54;
      r(x-2,y-2,36,27,ink); r(x,y,32,23,cream);
      ctx.drawImage(ArcadePier.background(look.card),166,0,194,124,x+2,y+2,28,18);
      r(x+12,y-2,9,4,gold);
    }
    if (look.sticker) {
      const sticker=document.createElement("canvas");
      ArcadeWeekly.paintSticker(sticker,look.sticker);
      ctx.drawImage(sticker,Math.max(1,mid-67),desk-54,28,28);
    }
    backgrounds.set(canvas,{ key,image });
    return image;
  }

  function bun({rect:r,line:l},x,y) {
    r(x-17,y+1,34,4,ink); r(x-14,y+4,28,3,ink);
    r(x-16,y+2,32,2,"#fff8d5"); r(x-12,y+4,24,1,"#9fdac9");
    r(x-13,y-7,26,10,ink); r(x-11,y-4,22,5,"#c55a2a");
    r(x-14,y-4,28,4,ink); r(x-13,y-4,26,3,"#ffe438"); r(x-11,y-4,21,1,"#ffffab");
    r(x-14,y-11,28,7,ink); r(x-11,y-14,22,6,ink); r(x-7,y-16,14,4,ink);
    r(x-12,y-10,24,4,"#e58725"); r(x-10,y-12,20,5,gold); r(x-6,y-14,12,4,"#ffe982");
    for (const i of [-10,-4,2,8]) {
      l(x+i,y-10,x+i+4,y-6,"#b55523"); l(x+i,y-6,x+i+4,y-10,"#b55523");
    }
    for (const i of [-7,-1,5]) l(x+i,y-11,x+i+2,y-13,"#d88925");
  }

  function drink({rect:r,line:l},x,y,sip) {
    const tip = sip ? 0 : x-12;
    l(x-2,y-15,tip,y-31,ink,3); l(x-1,y-15,tip+1,y-30,"#fffdda");
    for(let i=0;i<4;i++) r(Math.round(tip+(x-2-tip)*(i*4/16)),y-30+i*4,2,2,red);
    r(x-8,y-20,17,14,ink); r(x-7,y-10,15,11,ink); r(x-9,y-22,19,5,ink);
    r(x-6,y-19,13,12,"#ffe7b0"); r(x-5,y-10,11,9,"#9ee6d2");
    r(x-5,y-16,11,8,"#b7562f"); r(x-4,y-10,9,7,"#dd8036");
    r(x-7,y-20,15,2,cream); r(x-4,y-16,3,3,"#ffbb67");
    r(x-5,y-12,1,5,"#fffced"); r(x+1,y-15,4,2,"#ffda8e");
  }

  function face({rect:r,line:l,shape},nap,shades,blink) {
    const mirrored = (points,color) => shape([...points,...points.slice().reverse().map(([x,y])=>[-x,y])],color);
    mirrored([[-4,-23],[-13,-21],[-24,-29],[-27,-28],[-27,-9],[-31,-3],[-31,9],[-26,15],[-17,20],[-9,21]],ink);
    mirrored([[-4,-21],[-13,-19],[-24,-26],[-25,-24],[-25,-8],[-29,-2],[-29,8],[-25,13],[-16,18],[-8,19]],stripe);
    mirrored([[-4,-21],[-13,-19],[-24,-26],[-25,-24],[-25,-8],[-29,-2],[-29,6],[-22,11],[-16,14],[-9,15]],fur);
    r(-8,-20,16,2,light); r(-2,-21,4,10,stripe);
    for(const d of [-1,1]) {
      shape([[d*23,-22],[d*23,-10],[d*15,-16]],"#a53f37");
      shape([[d*22,-19],[d*22,-11],[d*17,-15]],"#ff9070");
      l(d*8-1,-19,d*6-1,-14,stripe,3);
      r(d*24-3,-4,7,2,stripe); r(d*24-3,1,6,2,stripe);
    }
    mirrored([[-3,3],[-7,4],[-12,8],[-20,9],[-24,8],[-24,12],[-16,17],[-8,19]],cream);
    for(const d of [-1,1]) {
      r(d*18-4,5,8,3,"#fc765d");
      for (const y of [6,10]) l(d*22,y,d*34,y+(y===6?-2:2),ink);
      const x=d*12;
      if (shades) {
        r(x-11,-9,22,11,ink); r(x-9,2,18,3,ink); r(x-6,5,12,1,ink);
        r(x-10,-8,20,2,gold); r(x-9,-6,18,7,"#2a233c"); r(x-7,1,14,2,"#594771");
        l(x-2,-6,x-8,0,"#806d99",2); l(x+3,-6,x-2,-1,cream);
      } else if (nap || blink) {
        r(x-5,0,10,2,ink); r(x-6,-2,2,3,ink); r(x+4,-2,2,3,ink);
      } else {
        r(x-3,-6,6,10,ink); r(x-4,-4,8,6,ink); r(x-2,-5,3,3,"#fffdf5");
        r(x,1,2,2,"#a16143");
      }
    }
    if (shades) { r(-4,-7,8,3,ink); r(-2,-6,4,1,gold); }
    r(-3,5,6,2,ink); r(-2,7,4,1,ink); r(-1,8,2,2,ink);
    for (const x of [-6,1]) { r(x,10,5,2,ink); r(x+(x<0?-1:5),9,1,2,ink); }
  }

  function paw(r,x,y) {
    r(x-8,y-5,16,10,ink); r(x-6,y-7,12,13,ink);
    r(x-6,y-4,12,7,light); r(x-5,y-5,10,6,fur);
    r(x-5,y+1,10,3,cream); r(x-3,y+2,1,2,stripe); r(x+2,y+2,1,2,stripe);
  }

  function cat(ctx,look,action,frame,theme) {
    const p=ArcadePier.brush(ctx), {rect:r,line:l,shape}=p;
    const nap=action==="nap", sip=action==="sip", up=frame%4<2, bob=frame%12<6 ? 0:1;
    // Lift the prop, hold it for a short break, then set it back before the
    // 24-frame loop wraps. A direct action preview starts with the prop up.
    const lift = action==="special" ? 1 : action==="work" && frame>13 ? Math.min(1,(frame-13)/3,(24-frame)/3) : 0;
    // Shirt, collar and apron or the original purple tie.
    r(-23,-27,46,29,ink); r(-20,-25,40,25,"#fff9dc");
    r(-25,-18,50,14,ink); r(-23,-17,46,12,"#fff9dc");
    if (theme) theme.shirt(p);
    else if (look.cafe) {
      for(const x of [-16,10]) { r(x,-27,6,27,ink); r(x+1,-26,4,23,jade); }
      r(-16,-18,32,21,ink); r(-14,-16,28,18,jade); r(-14,-16,28,2,mint);
      for(const x of [-12,9]) r(x,-15,3,3,gold);
      r(-6,-9,12,7,"#0f5053"); r(-6,-10,12,2,mint);
      r(-2,-6,4,2,cream); for (const x of [-3,0,3]) r(x,-7,1,1,cream);
    } else {
      shape([[-9,-24],[9,-24],[3,-15],[7,-4],[0,1],[-7,-4],[-3,-15]],ink);
      r(-4,-21,8,5,"#b781ea"); r(-3,-14,6,11,"#9164c8"); l(-3,-7,2,-11,"#ffb6be",2);
    }
    if (!sip) {
      r(-31,3,62,13,ink); r(-29,4,58,9,"#65506b"); r(-29,13,58,2,"#a47789");
      for(let i=0;i<3;i++) for(let j=0;j<11;j++) r(-27+5*j,5+i*3,4,2,(i+j)%5?"#fff0cb":"#ffad84");
      r(-11,11,22,2,cream);
    }
    ctx.save();
    ctx.translate(nap?-3:0,nap?-17+bob:-42+(sip?bob:0));
    face(p,nap,look.shades,frame===12);
    theme?.face?.(p,nap,look.shades,frame,lift);
    ctx.restore();
    if (nap) {
      paw(r,-12,3); paw(r,4,3);
      for (const [x,y,s] of [[14,-42-bob,5],[22,-53+bob,7]]) {
        r(x,y,s+2,2,cream); l(x+s,y,x,y+s,cream,2); r(x,y+s,s+2,2,cream);
      }
    } else if (sip) {
      drink(p,-8,-3+bob,true);
      paw(r,-18,-10+bob); paw(r,2,-10+bob);
    } else if (!theme || !lift) {
      paw(r,-19,up?-4:3); paw(r,19,up?3:-4);
    }
    if (theme) theme.props(p,frame,lift,(x,y)=>paw(r,x,y));
    if (look.cafe) {
      if (!sip) drink(p,-45,7,false);
      bun(p,48,6);
    }
  }

  function compose(canvas,w,h,look,action,scene,frame) {
    if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
    const ctx=canvas.getContext("2d");
    const theme = themes[look.theme];
    if (look.theme && !theme) throw Error("Outfit unavailable");
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(backdrop(canvas,look,scene,theme),0,0);
    if (theme) theme.motion(ArcadePier.brush(ctx),w,h,frame);
    ctx.translate(w>>1,h-22);
    cat(ctx,look,action,frame,theme);
  }
  function paint(canvas,look,action,scene,frame) {
    const box=canvas.parentElement;
    const aspect=box.clientWidth/(box.clientHeight||1) || 2;
    const h=Math.min(210,Math.max(112,Math.round(134/aspect)));
    compose(canvas,Math.round(h*aspect),h,look,action,scene,frame%24);
  }
  function share(look,pose) {
    const canvas=document.createElement("canvas");
    compose(canvas,180,117,look,pose==="sip" ? "sip" : look.nap ? "nap" : "work",null,0);
    return canvas;
  }
  return {paint,share,themes};
})();
