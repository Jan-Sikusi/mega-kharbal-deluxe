// Precompute polar positions once. Quantize before mirroring so opposing
// launches stay exactly antipodal even after rounding to world pixels.
export const kickoffCount=128
export const kickoffBytes=32
export const kickoffs=Buffer.alloc(8*kickoffCount*kickoffBytes)
let seed=37
function roll(n){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 return Math.floor(seed*n/4294967296)
}
function point(){
 const r=68+roll(65),theta=(roll(113)-56)*Math.PI/180
 return [-Math.round(r*Math.cos(theta)),Math.round(r*Math.sin(theta))]
}
const opposite=([x,y])=>[-x,-y]
for(let n=0;n<kickoffCount;n++){
 const solo=n?point():[-88,0]
 const a=n?point():[-88,-29]
 let b
 do b=point()
 while(a[1]*b[1]>0||Math.hypot(b[0]-a[0],b[1]-a[1])<54||
       Math.abs(Math.atan2(a[1],-a[0])-Math.atan2(b[1],-b[0]))<.46||
       Math.abs(Math.hypot(...a)-Math.hypot(...b))<10)
 for(let config=0;config<8;config++){
  const first=config&4?a:solo,second=config&4?b:solo
  const p=config&2?opposite(first):first
  const q=(config&1)===(config>>1&1)?(config&1?opposite(second):second):opposite(p)
  const other=config&2?second:opposite(second)
  const positions=(config&1)===(config>>1&1)?[p,q,opposite(p),opposite(q)]:[p,q,other,opposite(other)]
  let at=(config*kickoffCount+n)*kickoffBytes
  for(const [x,y] of positions){
   const angle=Math.round(Math.atan2(-y,-x)*4/Math.PI)&7
   for(const value of [160+x,112+y,[8,10,2,6,4,5,1,9][angle],angle*4]){
    kickoffs.writeUInt16BE(value,at);at+=2
   }
  }
 }
}

