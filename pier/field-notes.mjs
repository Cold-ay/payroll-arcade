const cantonese = {
  introduction: "貓本來想用呢本簿記低午餐，點知有一頁要畫埋滑鼠滾輪。到你拋一竿，睇吓今次釣起啲咩。",
  guideIntroduction: "四個碼頭都係貓畫嘅想像風景。等咬鈎嗰陣，望吓對岸屋頂同海面嘅顏色，試吓遮住地名都認得自己去到邊。",
  steps: [
    { title: "拋竿搵浮標", body: "撳「拋竿摸魚」，由貓隻爪沿住魚絲望出去。水面有粒紅白浮標，等陣識得返嚟搵佢就得。" },
    { title: "見到提示，得閒先提竿", body: "浮標沉低，頭上出現感嘆號，個掣就會變做「提竿！」。就算同事行埋嚟問嘢，答完先撳都趕得切，呢局冇限時。" },
    { title: "睇印記揀下一站", body: "每個碼頭都有魚、滑鼠同水靴三格。三樣嘢上鈎機會一樣，同一個碼頭釣到重複嗰款只計一個印。四站一共十二個印，全部免費收集，就儲喺你開碼頭嗰個瀏覽器。" },
  ],
  catches: {
    fish: { name: "青背魚", identify: "身上有條淺色短線，左邊係張開嘅扇形尾，右邊有粒黑眼仔。", note: "「呢條我幫你睇住。下晝再嚟攞魚？我只可以應承個印仲喺度。」" },
    mouse: { name: "有線滑鼠", identify: "灰紫色嘅殼上面有一格深色滾輪。右上角拗咗兩拗嗰條幼線，係電線嚟㗎。", note: "「我用肉球碌咗一下，份更表已經去到下個月。收返落簿好啲。」" },
    boot: { name: "啡色水靴", identify: "啡色靴筒直起，靴頭向右伸，底下有條平平嘅深色鞋底。", note: "「四隻爪，一隻靴。可以輪流着，但要開張時間表。」" },
  },
  ports: {
    "zh-HK": {
      name: "香港", brief: "貓用中銀大廈嘅交叉斜線認路。",
      sketch: "天邊由紫色一路轉做杏橙色。對岸中銀大廈有兩支尖針，牆面幾條斜線交叉成三角格。旁邊國金二期嘅直線就一路上到收窄嘅樓頂。",
      look: "試吓由中銀大廈底下揀一條斜線，用眼一路行到轉角。再望右邊嗰幢，搵條玻璃直線由底行到頂。貓話第一條路啱爬，第二條路留畀升降機。",
    },
    "zh-MO": {
      name: "澳門", brief: "大三巴下面三道深色拱門，貓老遠就數得到。",
      sketch: "喺貓幅畫入面，大三巴企喺青綠色水面後面。石色牌坊逐層收窄，每層檐邊都有一橫淺色嘅光，上面托住細細個十字。",
      look: "由下層三道拱門向上望，數吓中層有幾多扇細窗。貓預咗每道門分一扇，數到第四扇嗰陣，決定留畀自己坐。",
    },
    "zh-TW": {
      name: "台北", brief: "一層層竹節咁嘅青綠塔身，就係台北 101。",
      sketch: "遠山嘅山脊高高低低，日頭喺塔嘅左邊。台北 101 每節頂邊都有條淺色橫線，伸出少少，去到塔頂變成一支幼天線。",
      look: "由天線落嚟，每見到一條突出嘅淺邊就數一次。貓喺畫度疊咗七節，遮住下面幾節，淨睇頂嗰幾節仲認唔認得？",
    },
    "en-US": {
      name: "紐約", brief: "望住天邊右手面嗰點橙光，就搵到自由女神。",
      sketch: "自由女神隻手舉起支橙色火炬，灰綠色袍落到兩級石座。畫面中間偏左仲有個淡黃色太陽，比火苗大一截。",
      look: "先望住太陽，再沿住天邊一路向右，直到見到第二點暖色嘅光。用眼由火苗一路落到舉起嘅手，再搵頭冠上面嗰幾支尖角。",
    },
  },
};

const taiwanese = {
  introduction: "貓咪原本想用這本簿子記午餐，直到有一天，牠得把滑鼠滾輪也畫進去。現在輪到你拋竿，看看今天這一頁要畫什麼。",
  guideIntroduction: "這四座碼頭都是貓咪想像中的港景。等浮標動的時候，看看對岸的屋頂和水面的顏色，試試看能不能蓋住地名，也認得自己在哪裡。",
  steps: [
    { title: "沿著釣線找浮標", body: "點「拋竿釣魚」，從貓掌沿著釣線往外看。找到水面上的紅白浮標，就能把目光移到對岸，等牠報信。" },
    { title: "等到訊號再收竿", body: "浮標下沉，上方冒出驚嘆號，按鈕會變成「收竿！」。這一回沒有時限，先回完同事的訊息，再點一下就好。" },
    { title: "挑一座還有空格的碼頭", body: "每座碼頭各有魚、滑鼠和雨靴三枚印章，三種上鉤機率相同。同一座碼頭釣到同一種只蓋一次。四站共十二枚，都能免費收集，紀錄存在你開啟碼頭的這個瀏覽器。" },
  ],
  catches: {
    fish: { name: "青背小魚", identify: "魚身有一道淺色短線，左側的尾巴張成扇形，右側有一點黑眼睛。", note: "「我可以幫忙保管到午餐時間。之後來取貨的話，我可以把印章還你。」" },
    mouse: { name: "有線滑鼠", identify: "灰紫色外殼正中有一個深色滾輪，從右上方伸出去的細線轉了兩個彎。", note: "「肉球才撥一下，班表就捲到下個月了。還是把它收回簿子裡吧。」" },
    boot: { name: "棕色雨靴", identify: "靴筒直立，棕色鞋頭往右伸。底部平平的一道深色線，是這隻靴子的鞋底。", note: "「四隻腳，一隻靴子。要輪流穿的話，得先排班才行。」" },
  },
  ports: {
    "zh-HK": {
      name: "香港", brief: "中銀大廈外牆交錯的斜線，是貓咪認路的記號。",
      sketch: "天空從紫色漸漸變成杏橘色。對岸的中銀大廈有兩根尖尖的天線，外牆的斜線交成三角格。右邊的國際金融中心二期有一道道直線，到了樓頂才一階階收窄。",
      look: "從中銀大廈下半部挑一條斜線，用眼睛走到第一個轉折。再試一次，這次沿著右邊那棟樓的直線往上。貓咪覺得第一條路適合爬，第二條可以交給電梯。",
    },
    "zh-MO": {
      name: "澳門", brief: "大三巴牌坊下方有三道深色拱門，隔著水也看得清楚。",
      sketch: "在貓咪畫的港景裡，大三巴牌坊立在藍綠色水面的另一頭。石色的立面逐層變窄，每一層都有亮邊，最上面可以看到小小的十字架。",
      look: "先數下面的三道拱門，再往上找一整排方形小窗。貓咪本來想讓每道門分配一扇窗，發現多了第四扇，便替自己留了個座位。",
    },
    "zh-TW": {
      name: "台北", brief: "遠山前面，那座一節節往上疊的青綠色高樓是台北 101。",
      sketch: "台北 101 左邊掛著一輪淡黃色的太陽，後頭是起起伏伏的山稜線。每一節塔身都有一圈微微凸出的亮邊，越往上越窄，最後只剩一根細天線。",
      look: "從塔尖往下，遇到一道突出的淺色邊緣就數一次。貓咪在這張畫裡疊了七節。試著擋住下面幾節，光看最上面幾節，你還認得它嗎？",
    },
    "en-US": {
      name: "紐約", brief: "天際線右邊那一點橘光，是自由女神手裡的火炬。",
      sketch: "灰綠色的自由女神把火炬舉得比頭冠還高，袍子落在兩層石座上。畫面中間偏左還有一個淺黃色的太陽，比那簇橘色火焰大得多。",
      look: "從太陽開始往右掃一遍，找到畫面裡另一處暖色的光。沿著火炬往下找出手臂，再往旁邊看看，頭冠上還能找到幾個尖角。",
    },
  },
};

const english = {
  introduction: "The cat started this notebook as a lunch log. That lasted until the entry with the scroll wheel. Take the next cast and see what goes on today’s page.",
  guideIntroduction: "These are four harbors as the cat drew them. While your line is out, cover the place name and see if you can tell where you are from a roofline or the color of the water.",
  steps: [
    { title: "Find the float", body: "Choose “Cast a line.” Follow the line out from the cat’s paw to the little red-and-white float. Once you know where it is, take a look at the shore." },
    { title: "Reel in when you’re ready", body: "The float dips, an exclamation mark pops up, and the button changes to “Reel it in!” The bite waits for you. If a coworker stops by, you can finish that conversation first." },
    { title: "Pick the next empty square", body: "A fish, a computer mouse and a boot are equally likely at every harbor. Catch a second boot here and it goes in the same square. Each of the four harbors has three stamps to collect for free. The pier saves your collection in this browser." },
  ],
  catches: {
    fish: { name: "Mint-green fish", identify: "A pale streak runs along its green flank. Look for the fan of the tail on the left and the single dark eye on the right.", note: "“I can hold this until lunch. If you come back after lunch, I can give you the stamp.”" },
    mouse: { name: "Wired mouse", identify: "There’s a dark scroll wheel in the middle of the lilac-gray shell. Its cord makes two sharp turns above it on the right.", note: "“One flick of my paw and the shift calendar scrolled to next month. Better put this one in the notebook.”" },
    boot: { name: "Brown rain boot", identify: "An upright brown cuff and a toe sticking out to the right make an L. The flat dark strip underneath is the sole.", note: "“Four paws, one boot. Pencil me in for the front left on Tuesdays.”" },
  },
  ports: {
    "zh-HK": {
      name: "Hong Kong", brief: "Look for the crisscross lines on the Bank of China Tower.",
      sketch: "The purple sky warms to apricot behind the buildings. Under two thin spires, diagonal braces cross the face of the Bank of China Tower. Just to its right, Two IFC has straight ribs and a crown that narrows in steps.",
      look: "Start low on the braced tower and follow one diagonal until it doubles back. Now try the neighboring tower and follow a rib straight up. The cat has marked the first route for climbing and left the second to the elevator.",
    },
    "zh-MO": {
      name: "Macao", brief: "Three dark archways sit at the foot of the Ruins of St. Paul’s.",
      sketch: "In the cat’s drawing, the stone facade of St. Paul’s stands just beyond the teal water. Each story catches a thin band of light along its edge. A tiny cross sits at the very top.",
      look: "Count the arched doorways, then look one story up for the square windows. The cat matched one window to each of the three doors. It has claimed the fourth window as a seat.",
    },
    "zh-TW": {
      name: "Taipei", brief: "Taipei 101 rises in green tiers against a jagged ridge.",
      sketch: "A pale sun hangs to the left of Taipei 101. Each section of the tower has a light rim that sticks out a little farther than the wall below it. Above the last rim, the tower tapers to a thin antenna.",
      look: "Start at the antenna and count a rim each time you move down a section. The cat fitted seven into this drawing. Cover the bottom few with your thumb and see how much of the top you need to recognize the tower.",
    },
    "en-US": {
      name: "New York", brief: "The orange speck on the right is the flame in the Statue of Liberty’s torch.",
      sketch: "The statue’s gray-green arm lifts the torch clear of the crown. Her robe reaches down to a two-tier pedestal. The pale sun, left of center, is much larger than the flame.",
      look: "Find the sun first, then sweep right along the skyline until you spot the other warm light. Trace the torch back to the arm that holds it. A little to the right, the spikes on the crown rise from a different part of the silhouette.",
    },
  },
};

export function fieldNotes(code) {
  if (code === "zh-TW") return taiwanese;
  if (code === "en-US") return english;
  return cantonese;
}
