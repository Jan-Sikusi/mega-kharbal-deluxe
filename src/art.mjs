// Indexed art. Sprites use tiles in VDP column order.
export const palette=[0x000,0x200,0x420,0x640,0x862,0xca6,0xeee,0xee0,0xc80,0x064,0x08e,0x0ce,0x48e,0x622,0x402,0xec8]
export const tiles=[],map=[]
const ids=new Map()
function tile(pixel,unique=false,mirrorY=false){
  let s=''
  for(let y=0;y<8;y++)for(let x=0;x<8;x++)s+=pixel(x,y).toString(16)
  if(!unique&&ids.has(s))return ids.get(s)
  if(!unique){
   const flipped=s.match(/.{8}/g).map(row=>[...row].reverse().join('')).join('')
   if(ids.has(flipped))return ids.get(flipped)|0x800
  }
  if(mirrorY){
   const vertical=s.match(/.{16}/g).reverse().join('')
   if(ids.has(vertical))return ids.get(vertical)|0x1000
   const both=[...s].reverse().join('')
   if(ids.has(both))return ids.get(both)|0x1800
  }
  const id=tiles.length
  tiles.push(Buffer.from(s,'hex'))
  ids.set(s,id)
  return id
}
tile(()=>0)

// Fourth palette line: dusk sky, ridge silhouettes and stadium lights.
export const dusk=[0,0x200,0x402,0x624,0x846,0x86a,0x88e,0x6ae,0x8ee,0xeee,0x422,0x644,0x866,0xca6,0xee8,0xa6e]
function skyline(x,y,style=0){
 const t=y-16,dx=x-256
 if(t<0)return 1
 const d=(x^y)&1
 if(t>=34){
  const bar=(x+Math.floor(t/2))%32
  return t===34?12:t===35?1:t===39?14:bar<3||bar>28?11:bar<9?13:2
 }
 if(t>=28){
  const h=(x*29+t*37+(x>>2)*11)%53
  return t===28?13:h<3?9:h<6?14:h<12?15:h<18?12:2
 }
 // Floodlight pylons and banked stands.
 const tower=Math.abs(Math.abs(dx)-108)
 if(tower<=11&&t>=5&&t<=12)return t===5||t===12||tower===11?1:t%3===0||tower%4===0?13:9
 if(tower<2&&t>12)return 1
 if(tower<7&&t>12&&(tower===6||tower===(t-12)%7))return 10
 const block=Math.floor(x/9),roof=25-(block*37%11)
 if(t>=roof&&x%9<8&&Math.abs(dx)>40){
  if(t===roof)return 11
  return t%3===1&&x%3===1?(block%3?6:14):2
 }
 const ridge=23+Math.sin(x*.08)*3+Math.sin(x*.21)*1.4
 if(t>ridge)return 3
 if(t>ridge-4)return 4
 if(style===1){
  if(Math.hypot(dx,t-13)<11&&Math.hypot(dx-5,t-10)>9)return t<15?9:8
  if((dx===12&&t>=5&&t<=9)||(t===7&&dx>=10&&dx<=14))return 9
  return (x*11+t*7)%47===0?8:Math.min(5,2+(t>>2))
 }
 if(style===2){
  const edge=Math.abs(dx)*1.6
  if(Math.abs(edge-t+2)<1.4||Math.abs(edge-t+9)<1.1)return t<9?9:14
  if(edge<t&&t%3===0)return 13
  return t<12?2:4
 }
 if(Math.hypot(dx,t-15)<13&&!(t>14&&t%3===0))return t<12?9:t<17?8:7
 if((x*17+t*31)%263===0&&t<9)return 9
 return Math.min(7,3+Math.floor((t+d*2)/5))
}
// Lean the uprights outward so the crossbar reads separately from the goal line.
function goalFrame(u,y,far,near,height,lean,width,team){
 if(y<far[1]-height-width||y>near[1]+width)return 0
 const t=Math.max(0,Math.min(1,(y+height-far[1])/(near[1]-far[1])))
 const bar=far[0]+lean+t*(near[0]-far[0])
 let d=Math.abs(u-bar)
 if(y>near[1]-height)d=Infinity
 for(const [x,foot] of [far,near]){
  const h=foot-y
  if(h>=0&&h<=height)d=Math.min(d,Math.abs(u-x-lean*h/height))
 }
 return d<width*.35?6:d<width*.8?team:d<width?1:0
}
export function field(x,y,close=false){
 const u=Math.abs(x+.5-(close?256:160)),team=x<(close?256:160)?7:10
 // Permanent mesh along the stands and beyond the sidelines in overview.
 if(!close&&y>=32&&y<56&&u<96){
  if(y===32||Math.floor(u)%32===0)return 8
  if((Math.floor(u)+y)%8===0||(Math.floor(u)-y)%8===0)return 5
 }
 if(y<56)return skyline(x+(close?0:96),y)
 if(!close&&u>95){
  const frame=goalFrame(u,y,[101,95],[115,144],22,5,2,team)
  if(frame)return frame
 }
 const v=y-56, depth=512*v/(300+v)
 const a=u*(512-depth)/(close?336:210),b=Math.abs(depth-88)
 if(!close&&((a>246&&a<270&&b<84)||(b>94&&b<105&&a<220))){
  if(y%32===0)return 4
  return (Math.floor(u)+y)%8===0||(Math.floor(u)-y)%8===0?3:1
 }
 if(a>200&&b>60){
  const gap=Math.hypot(a-200,b-60)
  if(gap>30)return 1
  if(gap>25)return 6
 }
 if(a>228||b>88){
  if(a<243&&b<32)return a<231||b>30?6:(x+y)%5===0||(x-y)%5===0?team:1
  if(a<235&&b<94)return a<231&&b<91?team:3
  return (Math.floor(u)+y)%16<8?1:2
 }
 if(a>225||b>85)return 6
 if(a>222||b>83)return 4
 const r=Math.hypot(a,b)
 if(r<4||Math.abs(r-33)<1.4)return 6
 if(Math.abs(r-38)<1.1&&Math.floor(Math.atan2(b,a)*16)%2===0)return 15
 if(r<32)return r<28?3:4
 if(a<1)return 5
 if((Math.abs(a-187)<1.2&&b<48)||(a>187&&Math.abs(b-47)<1.2))return team
 if(a>187&&b<47)return (Math.floor(u)+y)%6===0?4:2
 const seam=a%32<1||b%22<1
 if(seam)return a%32<2&&b%22<2?5:3
 // Broken pools of reflected light under the towers and centre stripe.
 const beam=Math.abs(u-108)
 if(beam<11+(y-56)*.12&&y<146){
  const grain=(Math.floor(u)*13+(y%8)*7)%16
  if(grain<2&&y<92&&beam<8)return 4
  if(grain<6-(y-56)/22)return 3
 }
 if(a<21&&y<98&&(Math.floor(u)+y*5)%8<2)return 4
 if(a>57&&a<85&&b>64&&b<77&&Math.abs(a%10-2-(b-64)*.38)<1.5)return 4
 if(r>45&&r<47&&b<8)return 5
 if(a>204&&b>55)return ((x+y)&1)?3:4
 return Math.floor(a/32)%2?2:13
}
// Four neighboring tiles share a weave direction but vary their grass
// tufts. Keep the pitch markings and sprite silhouettes clean.
function surfaceTile(draw,x,y,sky=false,mirror=false){
 const first=tiles.length,original=tile(draw,false,mirror)
 const base=draw(0,0)
 const pattern=tiles[original&2047]
 if(!pattern.every(b=>b===base*17)){
  // Carry the grass across tiles containing stripes and arcs. Decorate
  // only new terrain patterns, never a shared HUD or sprite pattern.
  if(mirror&&!sky&&tiles.length>first){
   for(let v=0;v<8;v++){
    const u=(5*v+x+y)&7,k=v*4+(u>>1),shift=u%2?0:4
    const pixel=(pattern[k]>>shift)&15
    if(pixel===2||pixel===13)pattern[k]^=15<<shift
   }
  }
  return original
 }
 if(![1,2,3,13].includes(base))return original
 const seed=(x+3*y+(x>>2)+(y>>1))&3
 const light=sky?base+1:base===1?2:base===2?13:base===13?2:2
 return tile((u,v)=>{
  if(sky)return u===((seed*3+1)&7)&&v===seed+2?light:base
  const tuft=(u+v*3+seed*5)&7
  if(tuft===0||tuft===1&&((v+seed)&3)===0)return light
  if(v===seed*2&&u===(7-seed)&&base!==1)return base===3?4:3
  return base
 })
}
for(let y=0;y<32;y++)for(let x=0;x<64;x++)
  map.push(x<40&&y<28?surfaceTile((i,j)=>field(x*8+i,y*8+j),x,y,y<7)|(y>=2&&y<7?0x6000:0):0)

function sprite(pixel,width=16){

  const id=tiles.length
  for(let x=0;x<width;x+=8)for(let y=0;y<width;y+=8)tile((i,j)=>pixel(i+x,j+y),true)
  return id
}
// Bake a turntable of the same voxel model at four depths.
// Both teams share the same patterns and select a palette by side.
function bake(draw){
 const id=tiles.length
 for(let size=0;size<4;size++)draw(.7+size*.1)
 return id
}
export const cars=tiles.length
// Rotate around the longitudinal axis before projecting each heading.
for(const pitch of [0,25,50,-25,-50,90,-90])
for(let roll=0;roll<4;roll++)
for(let angle=0;angle<8;angle++)bake(scale=>{
 const c=Math.cos(angle*Math.PI/4),s=Math.sin(angle*Math.PI/4)
 const rc=Math.cos(roll*Math.PI/2),rs=Math.sin(roll*Math.PI/2)
 const cp=Math.cos(pitch*Math.PI/180),sp=Math.sin(pitch*Math.PI/180)
 const pixels=new Uint8Array(256),depth=new Float32Array(256).fill(-100)
 function box(x0,x1,y0,y1,z0,z1,top,side){
  for(let x=x0;x<=x1;x+=.4)for(let y=y0;y<=y1;y+=.4)for(let z=z0;z<=z1;z+=.4){
   const lateral=y*rc+(z-1)*rs,up=(z-1)*rc-y*rs
   const forward=x*cp-up*sp,height=x*sp+up*cp+1
   const v=forward*s+lateral*c
   const i=Math.floor(8+scale*(forward*c-lateral*s)),j=Math.floor(9+scale*(.63*v-.77*height))
   const k=i+j*16,d=.77*v+.63*height
   if(i>=0&&i<16&&j>=0&&j<16&&depth[k]<d){
    depth[k]=d;pixels[k]=z>z1-.5?top:side
   }
  }
 }
 box(-6,7,-4,4,0,2,7,8)
 box(-3,4,-3,3,2,4,15,1)
 box(-3,1,-3,3,4,5,7,8)
 box(4,7,-.6,.6,2,2.5,6,6)
 box(6,7,-3,3,1,2,6,5)
 box(-7,-6,-4,4,2,3,6,8)
 for(const x of [-4,4])for(const y of [-4,4])box(x-1.5,x+1.5,y-1,y+1,-2,1,3,1)
 sprite((x,y)=>pixels[x+y*16])
})
// Keep just four live slots and two menu previews in VRAM.
export const carFrames=tiles.splice(cars)
tiles.push(...carFrames.slice(0,16),...carFrames.slice(12,16),...carFrames.slice(76,80))
// A 3x3-tile ball, lit from the upper left.
export const ball=bake(scale=>sprite((x,y)=>{
 const u=(x-11.5)/scale,v=(y-11.5)/scale,r=Math.hypot(u,v)
 if(r>11)return 0
 if(r>10)return 1
 if(Math.hypot(u+1,v+1)<3||r>7&&Math.cos(5*Math.atan2(v,u))>.57)return 3
 return u+v>9?4:u+v>4?5:6
},24))
const font={
 ':':'02020',
 6:'74757',8:'75757',9:'75717',7:'71111','%':'51245',0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',
 A:'25755',B:'65656',C:'74447',D:'65556',E:'74647',F:'74644',G:'74557',
 H:'55755',I:'72227',J:'11152',K:'55655',L:'44447',M:'57755',N:'57775',
 O:'75557',P:'75744',R:'75655',S:'74717',T:'72222',U:'55557',V:'55552',X:'55255',Y:'55222',W:'55575',' ':'00000'
}
export const digits=Array.from({length:6},(_,n)=>sprite((x,y)=>
 y<15&&x<12&&(font[n][Math.floor(y/3)]&(4>>Math.floor(x/4)))?6:0))
const startLetters=Object.fromEntries([...'STAR'].map(c=>[c,sprite((x,y)=>
 y<15&&x<12&&(font[c][Math.floor(y/3)]&(4>>Math.floor(x/4)))?15:0)]))
export const startWord=[...'START'].map(c=>startLetters[c])
export const caption=s=>Array.from(s,c=>tile((x,y)=>y>=1&&y<=5&&x<6&&(font[c][y-1]&(4>>(x>>1)))?6:0))
export const numerals=caption('0123456789')
if(numerals.some((id,i)=>id!==numerals[0]+i))throw Error('HUD digits must be contiguous')
map.splice(10,20,...Array.from(' MEGA KHARBAL DELUXE',c=>tile((x,y)=>y>=1&&y<=5&&x<6&&(font[c][y-1]&(4>>(x>>1)))?6:1)))

export const shadow=tiles.length
for(const height of [1,.84,.68])bake(scale=>sprite((x,y)=>{
 const r=Math.hypot(x-7.5,1.95*(y-7.5))
 return r<8*scale*height?1:r<8*scale*height+.65?4:0
}))
export const jet=sprite((x,y)=>Math.abs(x-8)+Math.abs(y-8)<5?(x%2?11:10):0)

// Title and setup use a separate name table. The pitch remains resident.
export const titleRows=[7,9,11,12,14,15,17,18,20,22,23,25]
export const crestBase=tiles.length
for(let i=0;i<24;i++)tile(()=>0,true)
export const skyBase=tiles.length
for(let i=0;i<16;i++)tile(()=>0,true)
for(let i=0;i<16;i++)map[(2+(i>>2))*64+18+(i&3)]=0x6000+skyBase+i
export function skyArt(style){
 const bytes=Buffer.alloc(512)
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const c=skyline(240+x,16+y,style)
  bytes[((y>>3)*4+(x>>3))*32+(y&7)*4+((x&7)>>1)]|=c<<(x%2?0:4)
 }
 return bytes
}
export function lobby(){
 const table=Array(2048).fill(tile(()=>1))
 function label(x,y,s){ table.splice(y*64+x,s.length,...caption(s)) }
 for(let y=0;y<28;y++)for(let x=0;x<40;x++){
  if(y===0||y===6||y===26)table[y*64+x]=tile((u,v)=>v<2?(x<20?7:10):1)
  else if(x<3||x>36)table[y*64+x]=tile((u,v)=>{
   const side=x<3?7:10
   const line=(u+(x<3?v:7-v))&7
   if((x===2||x===37)&&line===0)return y%4===0?side:4
   return line<2?3:line===2?2:1
  })
  else if(y>=7&&y<=25){
   const action=[7,9,20,25].includes(y)
   table[y*64+x]=tile((u,v)=>{
    if(x===7&&action)return u===v||u===7-v?7:1
    if(x===33&&action)return u===v||u===7-v?10:1
    if(action&&x>7&&x<33)return v===7?3:2
    if(x<5||x>34)return (u^v)===3?3:1
    return ((u+v*3)&7)===0?2:1
   })
  }
 }
 const title='KHARBAL'
 const logo={
  K:[17,18,20,24,20,18,17],H:[17,17,17,31,17,17,17],
  A:[14,17,17,31,17,17,17],R:[30,17,17,30,20,18,17],
  B:[30,17,17,30,17,17,30],L:[16,16,16,16,16,16,31]
 }
 for(let j=0;j<4;j++)for(let i=0;i<21;i++){
  const letter=title[Math.floor(i/3)]
  table[(1+j)*64+10+i]=tile((u,v)=>{
   const y=j*8+v,x=(i%3)*8+u
   const ink=(a,b)=>a>=0&&a<20&&b>=0&&b<28&&(logo[letter][b>>2]&(16>>(a>>2)))
   if(ink(x,y))return y<9?6:y<12?5:y===12?1:y%4===0?(i<12?8:11):i<12?7:10
   return ink(x-2,y-3)?4:1
  })
 }
 label(5,1,'MEGA')
 label(31,4,'DELUXE')
 label(12,5,'ROCKET CAR SOCCER')
 for(const [i,name] of ['PLAY MATCH','TRAINING','FORMAT','P2 CONTROL','P1 TEAM','P2 TEAM','LEFT PAINT','RIGHT PAINT','OPTIONS','STADIUM','MUSIC','TUTORIAL'].entries())label(9,titleRows[i],name)
 label(6,27,'UP DOWN   EDIT LR   START GO')
 return table
}

export const marker=sprite((x,y)=>y>=1&&y<5&&Math.abs(x-7.5)<5-y?12:0)


// Human identifiers share the team palette. Bots retain the arrow.
export const playerTags=['26227','71747'].map(rows=>sprite((x,y)=>{
 if(x<5||x>10||y>6)return 0
 if(y===0||y===6)return 1
 return rows[y-1]&(4>>((x-5)>>1))?12:1
}))

// The large arena is a ROM name table. Only its visible edges stream to VRAM.

export function buildPitch(){
 const result=Buffer.alloc(256*128*2)
 function turf(x,y){
  const a=Math.abs(x-1023.5),b=Math.abs(y-511.5),team=x<1024?7:10
  if(y<264)return (y<160&&(x*17+y*79)%383===0)?9:Math.min(3,1+Math.floor((y-128+((x^y)&1)*8)/49))
  if(y<304)return skyline((x-768+5120)%512,y-248)
  if(a>=800&&b>=152){
   const gap=Math.hypot(a-800,(b-152)*1.6)
   if(gap>104)return 1
   if(gap>88)return 3
   if(gap>84)return 4
   if(gap>80)return 6
   return 2
  }
  if(a>862&&a<901){
   const frame=goalFrame(a,y,[868,440],[868,584],88,22,3,team)
   if(frame)return frame
   if(a>=884&&a<896&&y>=352&&y<504)return 1
  }
  if(a>884||b>206){
   if(a<910&&b<76)return a<888||b>72?6:(x+y)%6===0||(x-y)%6===0?team:1
   if(a<900&&b<215)return a<890&&b<211?team:3
   return (x+y)%16<6?1:2
  }
  if(a>880||b>203)return 6
  if(a>874||b>200)return team
  if(a>696&&b<135&&(a<699||b>132))return team
  if(a>820&&b<85&&(a<823||b>82))return 5
  if(a<104&&b<64){
   const r=Math.hypot(a,b*1.6)
   if(r<6||Math.abs(r-90)<2)return 6
   if(Math.abs(r-98)<2&&Math.floor(Math.atan2(b*1.6,a)*24)%2===0)return 15
   if(r<90){
    if(r<22)return r<19?2:5
    if(r>83)return 4
    if(r>70&&Math.floor(Math.atan2(b*1.6,a)*32)%2===0)return 4
    if(Math.abs(a-b*1.6)<1.8)return 4
    return r<50?3:2
   }
  }
  if(a<2)return 5
  if(a%160<2&&b<7)return 5
  if(a%80<1||b%40<1)return a%80<2&&b%40<2?5:3
  if(b>172&&b<188&&Math.abs(a%24-(b-172)*.7-4)<2)return a>720?team:4
  if(a>696&&b<135)return (x+y)%8===0?4:2
  return Math.floor(a/80)%2?2:13
 }
 // The walls are part of the pitch in both roof modes.
 function mesh(x,y,base){
  const a=Math.abs(x-1023.5),u=Math.floor(a)
  if(a>=800&&y>=304&&Math.abs(y-511.5)>=152)return base
  if(y>=264&&y<304&&a<888&&(u%128===64||u%128===63))return y%32<2?13:10
  if(y>=160&&y<264&&a<888){
   const post=(u+64)%128
   if(y===160||y===161)return y===160?13:10
   if(post===0||post===127)return y%32<2?13:10
   if(y<178&&post===y-160)return 11
   if(((u+y)%16===0||(u-y)%16===0)&&y<264)return base<=2?3:4
  }
  if(y>=304&&y<728&&a>=904&&a<960){
   if(u===956||u===957)return u===956?4:3
   if(Math.abs(y-512)<80&&u<916)return base
   if(y%80===0)return 4
   if(((u+y)%16===0||(u-y)%16===0))return 3
  }
  if(y>=728&&y<784&&a<960){
   if(y===782||u%128===0)return 4
   if(((u+y)%16===0||(u-y)%16===0))return 3
  }
  return base
 }

 for(let y=0;y<128;y++)for(let x=0;x<256;x++){
  let id=0
  if(y>=16&&y<104){
   const pal=y<38?0x6000:0
   if(y>=33&&y<37&&((x+2)%64)<4)id=pal|skyBase+4*(y-33)+(x+2)%64
   else if(x>=125&&x<131&&y>=62&&y<66)id=crestBase+6*(y-62)+x-125
   else id=surfaceTile((u,v)=>{
    const px=x*8+u,py=y*8+v
    return mesh(px,py,turf(px,py))
   },x,y,y<38,true)|pal
  }
  result.writeUInt16BE(id,(y*256+x)*2)
 }
 return result
}
export const beacon=sprite((x,y)=>{
 const d=Math.hypot(x-7.5,y-7.5)
 return d<2?1:d<5?6:d<6?1:0
})

// Effects are lower priority than all gameplay sprites.
export const groundRing=sprite((x,y)=>{
 const dx=x-7.5,dy=y-7.5,r=Math.hypot(dx,dy*1.65)
 return r>=6&&r<8?7:Math.abs(dx)<1&&Math.abs(dy)<1?6:0
})
export const tether=sprite((x,y)=>{
 const d=Math.abs(x-7.5)
 if(d>3)return 0
 const row=y+Math.floor(d)
 return row===8?6:row===9?7:row===10?1:0
})
export const streak=[3.5,2.6,1.7].map(radius=>sprite((x,y)=>{
 const r=Math.hypot(x-7.5,y-7.5)
 return r<radius*.5?6:r<radius?7:0
}))
export const exhaust=[0,1,2].map(age=>sprite((x,y)=>{
 const r=Math.min(Math.hypot(x-6,y-8),Math.hypot(x-10,y-6)+.4,Math.hypot(x-9,y-10)+1)
 if(r>3+age||((x*7+y*13+x*y)%11)<age*3)return 0
 return r<1.7+age?4:((x+y)&1)?5:3
}))
// Contiguous team-palette tiles represent zero through six pixels of boost.
export const gauge=Array.from({length:7},(_,n)=>tile((x,y)=>{
 if(y===0||y===7)return 0
 if(x===0||x===7||y===1||y===6)return 1
 return x<=n?(y===2?6:7):3
},true))
export const roofWarning=tile((x,y)=>{
 if(y<2)return 7
 return y>=3&&Math.abs(x-3.5)===y-2.5?8:0
},true)
export const roofHit=tile((x,y)=>y<3||x===y||x+y===7?9:0,true)


// A low-priority transparent plane lets the turf, stands and sky show
// through a single sparse roof weave. Gameplay sprites sit above it.
export const weave=Buffer.alloc(4096)
for(let y=0;y<32;y++)for(let x=0;x<64;x++){
 const pattern=tile((i,j)=>{
  const u=x*8+i,v=y*8+j
  if((u%128===0&&v%32<3)||(v%128===0&&u%32<3))return 4
  if((u+v)%32!==0&&(u-v)%32!==0)return 0
  return u%4===0?0:3
 })
 weave.writeUInt16BE(pattern,128*y+2*x)
}
export const roofTrack=sprite((x,y)=>{
 if(y===6)return x%4===0?6:7
 if(y===7)return 1
 if(y>7&&y<=10&&(x===2||x===13))return 7
 return 0
})
export const ballGuide=sprite((x,y)=>Math.abs(x-7.5)<1&&Math.abs(y-7.5)<1?6:0)
