// Render the ROM's tile artwork and an approximate PSG listening copy.
import fs from 'node:fs'
import {deflateSync} from 'node:zlib'
import {physicalTile,pitchMap} from './engine.mjs'
import {tiles,skyBase,skyArt,crestBase,palette,caption} from './art.mjs'
import {stadiums,crest} from './stadiums.mjs'
import {names,scores,stride,patches} from './music.mjs'
const s=2,W=960*s,H=248*s,pixels=Buffer.alloc((W*3+1)*H)
const lookup=new Map(tiles.map((_,i)=>[physicalTile(i),i]))
for(const [i,v] of stadiums.entries()){
 const colors=[...v.turf],badge=crest(i),sky=skyArt(i)
 for(let j=7;j<=10;j++)colors[j]=palette[j]
 const label=caption(v.name+'   '+names[i])
 for(let y=0;y<248;y++)for(let x=0;x<320;x++){
  const u=x+864,w=y<24?0:y<136?y+168:y+320
  const n=y<24?(y>=8&&y<16?label[(x>>3)-14]??0:0):pitchMap.readUInt16BE((w>>3)*512+2*(u>>3))
  const id=lookup.get(n&2047)
  const a=(x&7)^(n&2048?7:0),b=(y&7)^(n&4096?7:0)
  const pattern=id>=skyBase&&id<skyBase+16?sky.subarray((id-skyBase)*32):id>=crestBase&&id<crestBase+24?badge.subarray((id-crestBase)*32):tiles[id]
  const c=(pattern[b*4+(a>>1)]>>(a&1?0:4))&15
  const p=(n&0x6000?v.sky:colors)[c]
  const rgb=[p&15,(p>>4)&15,p>>8].map(k=>k*18)
  for(let j=0;j<s;j++)for(let k=0;k<s;k++)pixels.set(rgb,1+3*((x+i*320)*s+j)+(W*3+1)*(y*s+k))
 }
}
function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b}
function chunk(type,data){
 const b=Buffer.concat([Buffer.from(type),data]);let c=-1
 for(let v of b){c^=v;for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1}
 return Buffer.concat([int(data.length),b,int(~c)])
}
fs.writeFileSync('build/stadiums.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([int(W),int(H),Buffer.from([8,2,0,0,0])])),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]))
const rate=44100
// Approximate each algorithm-4 patch with two operator pairs. Decode the
// actual register stream, including key releases and the kick pitch sweep.
const sine=Float64Array.from({length:8192},(_,i)=>Math.sin(i*Math.PI/4096))
const wave=x=>sine[Math.floor(x)&8191]
const gain=patches.map(p=>p.tl.map(t=>10**(-.75*t/20)))
const decay=[.99958,.999965,.99989]
for(const [track,bytes] of scores.entries()){
 const samples=bytes.length/stride*rate/60
 const wav=Buffer.alloc(44+samples*2)
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
 for(const [o,v] of [[16,16],[24,rate],[28,rate*2],[40,samples*2]])wav.writeUInt32LE(v,o)
 for(const [o,v] of [[20,1],[22,1],[32,2],[34,16]])wav.writeUInt16LE(v,o)
 wav.write('data',36)
 const phase=[0,0,0,0],freq=[],amp=[]
 const fm=patches.map(()=>({freq:0,hi:0,env:0,on:false,angle:0}))
 let shift=0x8000,filtered=0
 for(let t=0;t<samples;t++){
  if(t%735===0){
   const j=t/735*stride
   for(let i=j+11;i<j+stride;i+=2){
    const reg=bytes[i],v=bytes[i+1],voice=fm[(reg===40?v:reg)&3]
    if(reg===40){
     voice.on=v>=240
     if(voice.on){voice.angle=0;voice.env=1}
    }else if(reg>=164)voice.hi=v
    else voice.freq=((voice.hi&7)*256+v)*7670454*2**((voice.hi>>3)-21)/144
   }
   for(let c=0;c<4;c++){
    const p=j+3*c,level=bytes[c===3?j+10:p+2]&15
    amp[c]=level===15?0:10**(-level/10)
    if(c<3)freq[c]=3579545/32/((bytes[p]&15)+16*bytes[p+1])
    else if(bytes[p]<240){freq[3]=3579545/(512<<(bytes[p]&3));shift=0x8000}
   }
  }
  let mix=0
  for(let c=0;c<4;c++){
   phase[c]+=freq[c]/rate
   if(phase[c]>=1){
    phase[c]--
    if(c===3)shift=(shift>>1)|(((shift^(shift>>3))&1)<<15)
   }
   mix+=amp[c]*((c===3?shift&1:phase[c]<.5)?1:-1)
  }
  mix*=.68
  for(let c=0;c<3;c++){
   const voice=fm[c],p=patches[c],g=gain[c]
   voice.angle+=voice.freq*8192/rate
   const a=voice.angle,e=voice.env
   for(let k=0;k<2;k++){
    const phase=wave(a*p.mult[k])*g[k]*e*14500
    mix+=e*wave(a*p.mult[k+2]+phase)*g[k+2]*1.7
   }
   voice.env*=voice.on?decay[c]:.996
  }
  filtered+=.55*(mix-filtered)
  wav.writeInt16LE(Math.round(29000*Math.tanh(filtered*.74)),44+2*t)
 }
 fs.writeFileSync('build/'+names[track].toLowerCase()+'.wav',wav)
}
