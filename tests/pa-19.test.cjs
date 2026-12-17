const { test } = require("node:test");
const assert = require("node:assert/strict");
const { original,select,decode,unlocks,allowed,publicLook } = require("../dist/wardrobe.js");
const { ports,bit } = require("../dist/pier-book.js");

const themes = {ot:"mouse",beach:"fish",japan:"boot"};
for(const [id,kind] of Object.entries(themes)) {
  test("PA-19: "+id+" is earned by the first "+kind+" stamp in any harbour, independent of income and time",()=>{
    const look=select(original,id);
    assert.equal(look.theme,id);
    for(let mask=0;mask<4096;mask++) {
      const eligible=ports.some(port=>Boolean(mask & bit(port,kind)));
      assert.equal(allowed(look,unlocks(mask,{},[])),eligible);
    }
    assert.equal(allowed(look,unlocks(null,{nap:true,shades:true},["tea"])),false);
  });
}

test("PA-19: outfits are exclusive, accessories survive swaps, PA-18 records retain their exact structure",()=>{
  const legacy={cafe:true,shades:true,nap:true,sticker:"tart",card:"zh-TW"};
  const before=JSON.stringify(legacy);
  let look=decode(before);
  for(const id of Object.keys(themes)) {
    look=select(look,id);
    assert.deepEqual(look,{...legacy,cafe:false,theme:id});
    assert.deepEqual(decode(JSON.stringify(look)),look);
    assert.deepEqual(select(look,id),{...legacy,cafe:false});
    assert.deepEqual(select(look,"original"),original);
    assert.equal(JSON.stringify(select(look,"cafe")),before);
  }
  assert.equal(JSON.stringify(legacy),before);
});

test("PA-19: invalid or conflicting themes and unrelated fields cannot be rendered or imported",()=>{
  for(const theme of [true,1,null,"","future","toString","../wardrobe","__proto__",["ot"]])
    assert.throws(()=>decode(JSON.stringify({...original,theme})));
  assert.throws(()=>decode(JSON.stringify({...original,theme:"ot",cafe:true})));
  assert.throws(()=>decode(JSON.stringify({...original,theme:"ot",salary:300})));
  assert.equal(select(original,"unknown"),original);
  assert.deepEqual(decode(null),original);
});

test("PA-19: PNG allowlist includes the current theme and cosmetics only",()=>{
  for(const theme of Object.keys(themes)){
    const look={...original,theme,shades:true,sticker:"tea"};
    assert.deepEqual(publicLook({...look,card:"zh-MO",pay:555,region:"zh-HK",demo:true}),
      {cafe:false,theme,shades:true,nap:false,sticker:"tea"});
    assert.equal(publicLook({...original,theme}).theme,theme);
  }
  assert.equal(publicLook({...original,theme:"URL"}),null);
});
