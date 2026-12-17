/* Low-resolution harbour scenery. The distant coast is painted once per destination. */
const ArcadePier = (() => {
  "use strict";
  const width = 384, height = 144, shore = 84;
  const palettes = {
    "zh-HK": { sky: ["#292a52","#50436a","#85607a","#c38581","#e6a584"], sun: "#ffe4ae", hill: "#6e5877", far: "#61516d", city: "#383b55", glass: "#54627a", lamp: "#edb69c", sea: "#415c78", wake: "#7794a4" },
    "zh-MO": { sky: ["#4b7588","#769ba0","#acc2b1","#d5cfad","#ead4af"], sun: "#fff0ba", hill: "#859f99", far: "#718787", city: "#4e636d", glass: "#819599", lamp: "#f4d2a0", sea: "#39797e", wake: "#90b8ab" },
    "zh-TW": { sky: ["#4f697e","#78999b","#abc0ac","#d9d0aa","#eacf9c"], sun: "#fff0b5", hill: "#779488", far: "#627e79", city: "#435e66", glass: "#668685", lamp: "#edc991", sea: "#477972", wake: "#a7bd9a" },
    "en-US": { sky: ["#46557a","#68799a","#a19cab","#c0aba8","#e6be9b"], sun: "#ffe5b1", hill: "#8b8092", far: "#77788a", city: "#50536b", glass: "#777e94", lamp: "#eec59d", sea: "#4e6981", wake: "#a5b5bc" },
  };
  const ink = "#302b39", wood = "#a76a4c", woodLight = "#d59867", pale = "#f0cf91";

  function brush(ctx) {
    function rect(x,y,w,h,color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x),Math.round(y),w,h);
    }
    function line(x,y,toX,toY,color,size=1) {
      const steps = Math.max(1,Math.ceil(Math.max(Math.abs(toX-x),Math.abs(toY-y))));
      for (let i=0; i<=steps; i++) rect(x+(toX-x)*i/steps,y+(toY-y)*i/steps,size,size,color);
    }
    // Scanline polygon edges stay crisp when the browser enlarges the canvas.
    function shape(points,color) {
      const ys = points.map(p=>p[1]);
      for (let y=Math.floor(Math.min(...ys)); y<Math.ceil(Math.max(...ys)); y++) {
        const cuts = [], mid = y+.5;
        for (let i=0; i<points.length; i++) {
          const [x1,y1]=points[i], [x2,y2]=points[(i+1)%points.length];
          if ((y1<=mid && y2>mid) || (y2<=mid && y1>mid)) cuts.push(x1+(mid-y1)*(x2-x1)/(y2-y1));
        }
        cuts.sort((a,b)=>a-b);
        for(let i=0; i+1<cuts.length; i+=2) {
          const left=Math.ceil(cuts[i]-.5), right=Math.ceil(cuts[i+1]-.5);
          if(right>left) rect(left,y,right-left,1,color);
        }
      }
    }
    return { rect, line, shape };
  }

  function skyline(p,scene,c) {
    const {rect,line,shape}=p;
    // A stepped sun and cloud edges keep the distant silhouette readable at phone sizes.
    const sx=scene==="zh-TW"?233:scene==="en-US"?170:218;
    rect(sx-8,16,16,24,c.sun); rect(sx-11,19,22,18,c.sun); rect(sx-12,23,24,10,c.sun);
    for (const [x,y,len] of [[18,18,34],[150,12,29],[225,36,26],[332,20,20]]) {
      rect(x,y,len,1,c.sky[2]); rect(x+6,y-2,len-11,2,c.sky[2]);
    }
    const heights=scene==="zh-TW"?[75,66,70,54,61,41,56,49,68,57,64,47,61,73]:
      [72,67,72,66,68,59,65,58,64,71,67,63,69,72];
    shape([[0,shore],...heights.map((h,i)=>[i*31,h]),[width,shore]],c.hill);
    for(let i=0,x=-2;x<width;i++) {
      const w=6+i*7%12, h=5+i*13%17, y=shore-h;
      rect(x,y,w,h,c.far);
      if(i%3===0) rect(x+2,y-3,w-4,3,c.far);
      x+=w+2;
    }
    function tower(x,y,w) {
      rect(x,y,w,shore-y,c.city); rect(x+w-3,y,3,shore-y,c.glass);
      for(let row=y+4;row<shore-1;row+=5) {
        for(let col=x+2;col<x+w-2;col+=4) if((col+row)%3) rect(col,row,1,2,(col+row)%9===0?c.lamp:c.glass);
      }
    }
    const buildings=scene==="en-US"?[[8,58,18],[36,54,11],[56,59,23],[88,44,14],[113,53,18],[147,47,12],[185,63,24],[212,58,21],[242,67,18],[273,65,20]]:
      [[5,66,17],[32,61,14],[56,68,22],[97,58,13],[124,63,19],[152,67,15],[183,56,14],[217,64,19],[240,61,16],[337,52,17],[362,66,19]];
    for(const [x,y,w] of buildings) tower(x,y,w);
    if(scene==="zh-HK") {
      // The triangular bracing of Bank of China Tower and the crown of Two IFC.
      tower(265,39,22); rect(268,33,12,6,c.city);
      line(269,22,269,36,c.city); line(280,25,280,38,c.city);
      for(const [x,y,xx,yy] of [[265,81,286,62],[286,62,266,43],[266,43,280,33],[265,63,285,81],[265,63,285,44]]) line(x,y,xx,yy,c.glass);
      tower(308,32,15); rect(310,27,11,5,c.city);rect(312,23,7,4,c.city);
      for(let x=311;x<=319;x+=4) line(x,30,x,77,c.glass);
    } else if(scene==="zh-MO") {
      // The tiered façade, arched openings and stepped footing of St Paul's.
      const masonry="#b59983",lit="#d9baa0",shade="#887878";
      rect(267,60,58,21,masonry);rect(272,51,48,11,masonry);rect(279,43,34,9,masonry);
      shape([[282,44],[296,34],[310,44]],masonry); rect(292,38,8,4,lit);
      line(296,31,296,36,shade);line(294,33,298,33,shade);
      for(const [x,y,w] of [[266,59,60],[271,50,50],[278,42,36]]) {rect(x,y,w,2,lit);rect(x,y+2,w,1,shade);}
      for(const x of [269,279,290,301,312,320]){rect(x,63,2,16,lit);rect(x+2,64,1,15,shade);}
      for(const x of [277,292,307]){rect(x,72,7,8,c.city);rect(x+1,70,5,2,c.city);}
      for(const x of [278,288,300,310])rect(x,55,4,4,shade);
      for(const [x,y,w] of [[264,80,64],[260,82,72]])rect(x,y,w,2,lit);
    } else if(scene==="zh-TW") {
      // Taipei 101's stacked bamboo sections, with a narrow antenna above its crown.
      tower(286,64,16);
      for(let i=0;i<7;i++){
        const y=64-i*6,w=20-Math.floor(i/2)*2,x=294-w/2;
        shape([[x-2,y],[x+w+2,y],[x+w-1,y+7],[x+1,y+7]],"#497c77");
        rect(x-2,y,w+4,1,"#a0baa1");rect(x+w/2,y+2,2,4,"#62938d");
      }
      rect(291,23,6,5,"#588981");line(294,12,294,23,c.city);rect(293,18,3,5,"#93b5a1");
    } else {
      // The torch and raised arm stand away from the Manhattan skyline.
      const patina="#628b84",sunlit="#a0b1a0";
      rect(288,79,37,5,c.city);rect(294,70,25,9,"#897f81");rect(297,66,19,4,"#b19d92");
      shape([[299,66],[303,52],[302,43],[299,39],[296,31],[299,29],[306,40],[313,44],[316,56],[313,66]],patina);
      rect(304,35,7,9,patina);line(304,35,300,31,patina);line(307,35,307,29,patina);line(309,35,313,30,patina);
      line(304,49,301,63,sunlit);line(308,47,304,64,sunlit);rect(311,47,5,7,"#768d88");
      rect(295,27,5,3,patina);shape([[295,26],[297,19],[300,24],[299,27]],"#f9c783");
      tower(241,48,14);rect(243,43,10,5,c.city);rect(246,39,4,4,c.city);line(248,31,248,42,c.city);
    }
    rect(0,shore-1,width,2,c.glass);
    for(let x=9;x<width;x+=21)rect(x,shore-1,3,1,c.lamp);
  }

  function background(scene) {
    const layer=document.createElement("canvas"); layer.width=width;layer.height=height;
    const p=brush(layer.getContext("2d")), c=palettes[scene];
    const bounds=[0,21,41,59,73,shore+1];
    c.sky.forEach((tone,i)=>p.rect(0,bounds[i],width,bounds[i+1]-bounds[i],tone));
    skyline(p,scene,c); p.rect(0,shore+1,width,height-shore-1,c.sea);
    // Longer reflections at the seawall, shorter segments as the water deepens.
    for(let i=0;i<30;i++){
      const x=(i*43+11)%width;
      for(let j=0;j<3;j++)p.rect(x+j%2,86+j*3+(i%3),2+(j+i)%5,1,j===0?c.glass:c.wake);
    }
    return layer;
  }

  function jetty(p) {
    const {rect,line,shape}=p;
    for(const x of [12,57,103]) {
      rect(x,114,9,30,ink);rect(x+1,114,5,30,"#845443");rect(x+5,113,2,29,"#65443d");
      rect(x,122,8,2,"#b08965");rect(x,125,8,1,"#6f6064");
    }
    shape([[0,102],[114,102],[125,109],[125,114],[0,114]],ink);
    shape([[0,102],[113,102],[124,109],[0,109]],woodLight);
    rect(0,110,124,4,wood);rect(0,114,123,3,"#684638");rect(0,117,120,1,ink);
    for(let x=-8;x<119;x+=17){line(x,103,x+6,108,"#8b5943");rect(x+9,106,2,1,pale);}
    for(const x of [22,116]){rect(x,110,3,2,ink);rect(x,110,1,1,pale);}
    rect(5,92,9,13,ink);rect(7,94,5,10,"#7b6965");rect(3,91,13,4,"#424452");
    rect(5,90,9,2,"#999394");
    for(const [x,y,xx,yy] of [[12,99,21,106],[21,106,30,106],[30,106,34,104],[34,104,28,102],[28,102,23,103],[23,103,29,104]])line(x,y,xx,yy,pale);
    for(const x of [101,111]){rect(x,111,2,27,"#313b49");rect(x,110,1,25,"#b5ae93");}
    for(const y of [118,125,132])rect(102,y,9,2,"#9aa4a0");
  }

  function prize(p,x,y,type) {
    const {rect,line,shape}=p;
    if(type==="mouse"){
      line(x+4,y-3,x+8,y-9,ink);line(x+8,y-9,x+13,y-8,ink);
      shape([[x-7,y-3],[x-4,y-6],[x+2,y-6],[x+7,y-2],[x+7,y+2],[x+3,y+5],[x-4,y+5],[x-8,y+2]],ink);
      rect(x-6,y-2,12,5,"#a6a4b6");rect(x-3,y-4,6,3,"#d7d5dd");rect(x,y-4,2,4,"#605971");
    }else if(type==="boot"){
      shape([[x-6,y-10],[x+3,y-10],[x+3,y-2],[x+9,y+1],[x+10,y+6],[x-6,y+6]],ink);
      rect(x-4,y-8,5,11,"#b18558");rect(x-4,y+1,11,3,"#bf9665");rect(x-6,y+5,15,2,"#463c3e");
    }else{
      shape([[x-10,y-6],[x-3,y-3],[x+2,y-6],[x+9,y-3],[x+12,y],[x+6,y+4],[x-1,y+5],[x-4,y+2],[x-10,y+5]],ink);
      shape([[x-8,y-3],[x-3,y-1],[x+1,y-4],[x+6,y-3],[x+10,y],[x+5,y+2],[x,y+3],[x-3,y],[x-8,y+2]],"#a5d3be");
      rect(x+5,y-2,2,2,ink);rect(x-1,y-2,4,1,"#e1e7be");
    }
  }

  function makeScene(canvas, atlasURL, reducedMotion) {
    const ctx=canvas.getContext("2d",{alpha:false});
    if(!ctx) return {show(){},destroy(){}};
    canvas.width=width; canvas.height=height; canvas.style.imageRendering="pixelated";
    const p=brush(ctx), atlas=new Image(), media=window.matchMedia("(prefers-reduced-motion: reduce)");
    let phase="closed", scene="zh-HK", catchType="fish", layer, timer, start=0, visible=true, disposed=false;
    function still(){
      if(typeof reducedMotion==="function") return reducedMotion() || media.matches;
      return media.matches || (typeof reducedMotion==="boolean"?reducedMotion:reducedMotion?.matches);
    }
    function cat(x,y,t,frame){
      if(!atlas.naturalWidth)return;
      const f=frame ?? Math.floor(t/210)%6;
      ctx.drawImage(atlas,f*80,112,80,56,Math.round(x),Math.round(y),80,56);
    }
    function sub(t){
      const x=Math.round(phase==="sail"?178+48*Math.sin(t/2300):191);
      const y=Math.round(104+Math.sin(t/550)*1.5);
      const {rect,line,shape}=p;
      // The captain rides inside the folded rim, behind the near side of the hull.
      cat(x+1,y-40,t);
      rect(x+66,y-25,4,18,ink);rect(x+66,y-25,11,4,ink);rect(x+67,y-24,8,2,"#d5ae77");
      shape([[x-9,y-9],[x+70,y-9],[x+82,y-4],[x+79,y+8],[x+69,y+15],[x+4,y+15],[x-9,y+7]],ink);
      shape([[x-6,y-7],[x+69,y-7],[x+79,y-3],[x+76,y+6],[x+67,y+12],[x+4,y+12],[x-6,y+5]],"#c6905b");
      rect(x-6,y-6,75,3,"#ecc58b");rect(x+5,y+10,61,2,"#9c674a");rect(x+29,y-6,7,16,"#deb781");
      for(const dx of [13,47]){rect(x+dx,y-2,10,8,ink);rect(x+dx+2,y,6,4,"#79aba5");rect(x+dx+2,y,3,1,"#d5e0b7");}
      line(x+60,y-1,x+66,y+4,"#906549");line(x+65,y-1,x+60,y+4,"#906549");
      for(let i=0;i<3;i++)rect(x-12-i*7,y+6+(i+Math.floor(t/230))%3,5-i,1,palettes[scene].wake);
    }
    function fishing(t,isStill){
      const {rect,line}=p;
      const f=Math.floor(t/220)%6;
      cat(35,50,t,phase==="caught"?3:f);
      // The base of the rod follows the atlas' six paw positions.
      const paw=[[42,40],[41,35],[46,31],[59,30],[51,34],[45,38]][phase==="caught"?3:f];
      const bx=35+paw[0],by=50+paw[1];
      const cast=phase==="cast"?(isStill?1:Math.min(t/520,1)):1;
      const lift=phase==="caught"?(isStill?1:Math.min(t/350,1)):0;
      const tipX=phase==="dock"?135:153-16*lift, tipY=48-12*lift;
      line(bx-5,by+4,bx+23,by-15,ink,2);line(bx+22,by-15,tipX,tipY,ink);
      line(bx,by,bx+23,by-16,woodLight,2);line(bx+23,by-16,tipX,tipY-1,pale);
      const cx=phase==="dock"?142:Math.round(145+60*cast-11*lift);
      const cy=phase==="dock"?80:Math.round(101+Math.sin(t/340)*1.8+(phase==="bite"?5:0)-lift*42-Math.sin(cast*Math.PI)*34);
      line(tipX,tipY,Math.round((tipX+cx)/2),Math.round((tipY+cy)/2)+4,"#e5d7c6");
      line(Math.round((tipX+cx)/2),Math.round((tipY+cy)/2)+4,cx,cy-3,"#e5d7c6");
      rect(cx-2,cy-4,4,2,"#fff0c7");rect(cx-3,cy-2,6,3,"#dd705f");rect(cx-1,cy+1,2,3,ink);
      if(phase==="caught")prize(p,cx,cy+8,catchType);
      if(phase==="bite" || phase==="cast" && cast===1) {
        const radius=phase==="bite"?10+Math.floor(t/180)%6:7;
        rect(cx-radius,cy+3,5,1,palettes[scene].wake);rect(cx+radius-5,cy+3,6,1,palettes[scene].wake);
      }
      if(phase==="bite") {rect(cx-1,cy-23,3,8,"#ffe0a0");rect(cx-1,cy-12,3,3,"#ffe0a0");}
    }
    function paint(){
      clearTimeout(timer);
      if(disposed||phase==="closed"||document.hidden||!visible)return;
      const isStill=still(), t=isStill?0:performance.now()-start, c=palettes[scene];
      ctx.imageSmoothingEnabled=false;ctx.drawImage(layer,0,0);
      for(let i=0;i<31;i++){
        const x=(i*61+Math.floor(t/(i%2?350:550)))%width, y=90+(i*17)%51;
        p.rect(x,y,4+i%8,1,i%3===0?c.sky[3]:c.wake);
      }
      const gullX=134+Math.floor(t/370)%65;
      p.line(gullX-5,28,gullX,30,c.far);p.line(gullX,30,gullX+4,27,c.far);
      jetty(p);
      if(phase==="sail"||phase==="reward")sub(t);else fishing(t,isStill);
      if(!isStill)timer=setTimeout(paint,120);
    }
    function show(next,nextScene="zh-HK",type="fish"){
      if(disposed)return;
      if(phase!==next||next==="sail")start=performance.now();
      phase=next;catchType=type;
      if(!Object.hasOwn(palettes,nextScene)) nextScene="zh-HK";
      if(phase!=="closed"&&(!layer||nextScene!==scene)){layer=background(nextScene);scene=nextScene;}
      paint();
    }
    const observer=typeof IntersectionObserver==="function"?new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;paint();
    }):null;
    observer?.observe(canvas);
    document.addEventListener("visibilitychange",paint);media.addEventListener("change",paint);
    atlas.onload=paint;atlas.src=atlasURL||"assets/cat-reactions.png";
    function destroy(){
      disposed=true;clearTimeout(timer);observer?.disconnect();atlas.onload=null;
      document.removeEventListener("visibilitychange",paint);media.removeEventListener("change",paint);
    }
    return {show,destroy};
  }
  function stamp(canvas, kind) {
    const ctx = canvas.getContext("2d");
    if (ctx) prize(brush(ctx), 13, 12, kind);
  }
  return {mount:makeScene, stamp, background, brush};
})();
if (typeof window !== "undefined") window.ArcadePier = ArcadePier;
