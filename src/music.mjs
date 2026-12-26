// Original arrangements. One 60 Hz frame holds three PSG tones, noise
// and two YM2612 address/data pairs for each of three FM instruments.
export const names=['PULSE','AETHER','DRIFT']
export const stride=23
export const ticks=[6,7,8]
export const sections=['ignition','verse','answer','hook','break','build','drop','bridge','final','turnaround']
const scale=[0,2,3,5,7,8,10]
const keys=[40,42,41]
const note=(root,d)=>root+12*Math.floor(d/7)+scale[(d%7+7)%7]
const hz=n=>440*2**((n-69)/12)
// Scale degrees for each eight-bar phrase. Chord changes and melodies
// are independent so the lead can hold a note across the change.
const chords=[
 [[0,0,5,6,0,2,5,4],[5,3,0,6,5,2,6,4],[0,6,3,5,2,3,1,4]],
 [[0,5,2,6,3,5,2,4],[5,6,0,2,3,5,6,6],[2,4,5,3,0,3,5,6]],
 [[0,0,5,4,0,2,3,4],[3,5,0,0,6,5,4,4],[0,2,5,3,6,5,1,4]]
]
// [start sixteenth, scale degree above the tonic, duration]
const motifs=[
 [
 [[0,7,2],[3,11,1],[5,9,2],[8,6,1],[10,7,2],[14,4,1]],
 [[1,9,1],[3,10,3],[7,9,1],[8,7,3],[12,6,2],[15,3,1]],
 [[0,11,3],[4,9,1],[6,12,2],[9,11,2],[12,7,2],[14,8,1]],
 [[0,9,1],[2,7,1],[5,6,2],[8,4,3],[11,6,1],[13,8,2]]
 ],[
 [[0,9,5],[6,11,2],[8,12,3],[12,11,2],[14,9,2]],
 [[0,7,4],[5,8,2],[7,9,5],[13,6,3]],
 [[0,11,4],[4,14,2],[7,13,3],[10,11,2],[12,9,4]],
 [[0,10,3],[3,9,3],[6,8,4],[11,6,2],[13,7,3]]
 ],[
 [[0,11,1],[3,7,2],[6,9,1],[7,8,1],[10,4,2],[14,6,1]],
 [[1,7,2],[4,6,1],[6,4,2],[11,2,1],[13,3,2]],
 [[0,9,2],[3,11,1],[5,14,1],[8,13,2],[11,9,2],[15,7,1]],
 [[2,8,2],[5,6,1],[7,4,3],[12,6,1],[13,4,1],[15,3,1]]
 ]
]
// Registers are ordered S1, S3, S2, S4. Algorithm 4 gives two
// independently decaying modulator/carrier pairs per instrument.
export const patches=[
 {mult:[1,5,1,2],tl:[25,33,5,20],decay:[23,26,17,22],release:15},
 {mult:[1,2,1,1],tl:[26,38,10,17],decay:[14,18,7,9],release:13},
 {mult:[2,7,1,2],tl:[27,34,14,22],decay:[17,22,11,14],release:10}
]
export const initFM=[[0x22,0],[0x27,0],[0x2b,0]]
for(const [c,p] of patches.entries()){
 initFM.push([0x28,c],[0xb0+c,0x1c],[0xb4+c,0xc0])
 for(let op=0;op<4;op++){
  const offset=op*4+c
  ;[p.mult[op],p.tl[op],31,p.decay[op],c===0?16:4,0x40+p.release,0].forEach((v,i)=>initFM.push([0x30+16*i+offset,v]))
 }
}
// Each track opens with a two-bar call and answer. Bring it back over
// the drop, then change the last response in the final refrain.
const hooks=[
 [[[0,7,2],[3,7,1],[4,11,3],[8,10,1],[10,7,2],[13,6,2]],[[0,4,3],[4,7,1],[6,9,2],[9,6,2],[12,7,4]]],
 [[[0,11,5],[5,12,2],[7,14,5],[13,13,3]],[[0,11,4],[4,9,2],[6,8,3],[10,6,2],[12,7,4]]],
 [[[0,7,1],[3,11,2],[6,7,1],[8,6,2],[11,4,1],[14,6,1]],[[0,7,2],[3,9,1],[5,6,2],[9,4,2],[12,3,1],[14,4,2]]]
]
function score(style){
 const bytes=[],root=keys[style],tick=ticks[style]
 function tone(c,n,level){
  const period=Math.max(1,Math.min(1023,Math.round(3579545/(32*hz(n)))))
  bytes.push(128+c*32+(period&15),period>>4,144+c*32+Math.min(15,Math.round(level)))
 }
 const held=[49,55,220]
 function fm(c,freq,gate,f){
  if(gate===true)held[c]=freq
  else freq=held[c]
  const block=Math.max(0,Math.min(7,Math.floor(Math.log2(freq/16.35))))
  const num=Math.round(freq*144*2**(21-block)/7670454)
  const hi=[0xa4+c,block*8+(num>>8)],lo=[0xa0+c,num&255]
  if(f===0&&gate!==null)bytes.push(0x28,c,...hi)
  else if(f===1&&gate===true)bytes.push(...lo,0x28,0xf0+c)
  else bytes.push(...hi,...lo)
 }
 for(let part=0;part<sections.length;part++)for(let b=0;b<8;b++){
  const chord=chords[style][[0,0,2,1,2,1,0,2,1,0][part]][b]
  const hook=[3,6,8].includes(part),breakdown=part===4||part===9&&b>=6
  const variation=[0,1,3,2,1,0,3,1,2,0][part]
  const signature=(part===0&&b<4)||(hook&&b%4<2)
  const motif=signature?hooks[style][b%2]:motifs[style][(variation+b+(b>=4?1:0))%4]
  const transpose=signature?0:[0,0,-2,2,-3,0,0,1,2,-2][part]+(b===5?2:b===7?-1:0)
  for(let s=0;s<16;s++){
   const beat=s%4,fill=b===7&&s>=12,build=part===5&&b>=4
   const kick=!breakdown&&!(part===0&&b<2)&&!(build&&b===7&&s>=12)&&
    (style===2?[[0,3,6,10,14],[0,5,7,11,12,15]][b%2].includes(s):beat===0||fill&&s===14)
   const snare=(!breakdown&&(style===2?s===8:s%8===4))||build&&s%(b>=6?1:2)===0
   const hat=beat===2||fill||style===2&&s%2===1||hook&&b%2&&beat===3
   const bassBeat=style===2?[0,3,6,10,12,14].includes(s):beat===2||hook&&beat===3
   const bass=note(root-12,chord+(fill?4:beat===3?7:0))
   const keyHit=(style===1?[0,6,10,14]:style===2?[3,7,11,14]:[2,5,10,13]).includes(s)
   const keysOn=keyHit&&(part!==0||b>=2)||signature&&!!motif.find(([at])=>at===s)
   const keyPitch=note(root+12,signature?(motif.find(([at])=>at===s)?.[1]??7)-7:chord+[2,4,7,4][s>>2])
   const event=motif.find(([at,,len])=>s>=at&&s<at+len)
   // The final refrain alternates high answers and syncopated stabs.
   const finale=part===8
   const lead=event&&!(part===5&&b>=6)&&!(part===9&&b>=4)
   const arp=note(root+12,chord+[[0,4,7,2,4,9,7,4],[0,2,4,7,9,4,2,7],[7,4,2,0,4,2,7,9]][style][(s+(b%2)*2)%8])
   const answer=motif.find(([at])=>at===s-3)
   for(let f=0;f<tick;f++){
    const age=lead?(s-event[0])*tick+f:0
    const sustain=style===1?age/12:style===2?age*.66:age*.36
    const mel=note(root+12,(lead?event[1]:0)+transpose+(finale&&s>=8?(b%2?2:-2):0))
    tone(0,mel+(age>6?.12*Math.sin(age*.6):0)+(style===2&&age===0?.45:0),lead?(signature?7:8)+sustain+(kick?1:0):15)
    const echo=answer&&(!lead||style!==1)&&!breakdown&&part!==5
    tone(1,echo?note(root+12,answer[1]+transpose):arp,
     echo?11+f*.6:part===0&&b>=2||part===5||breakdown||hook||style===1?11+f*.65:15)
    const pad=note(root+12,chord+(s<8?4:2))
    tone(2,finale&&lead?mel-7:hook&&lead?mel-12:pad,hook&&lead?11+sustain:part===0&&b<2||part===9&&b>=6?15:13+Number(beat===0))
    const noise=breakdown?15:snare?Math.min(15,5+f):hat?Math.min(15,9+f*(beat===2?1:2)):kick&&f===0?9:15
    bytes.push(f===0?(snare?230:228):240+noise,240+noise)
    const thump=[210,210,112,77,62,55,51,49][f]
    fm(0,kick?thump:49,kick?true:beat===1?false:null,f)
    fm(1,hz(bass)*(style===2&&bassBeat&&f<4?1+.08*(4-f):1),
      breakdown||part===0&&b<2?false:bassBeat?true:style!==2&&beat===0?false:null,f)
    fm(2,hz(keyPitch),keysOn?true:beat===0&&!breakdown?false:null,f)
   }
  }
 }
 return Buffer.from(bytes)
}
export const scores=names.map((_,i)=>score(i))

// Borrow the pad voice for short gameplay cues, leaving the rhythm intact.
// Even frame counts keep subsequent ROM tables word-aligned.
export const cues=[
 [10,t=>[155+18*t,9+t/2]],
 [12,t=>[260+27*t,6+t*.7]],
 [10,t=>[135+610*Math.exp(-t*.7),3+t]],
 [12,t=>[t<5?470:940,6+t*.6]],
 [36,t=>[[392,494,587,784,988,784][Math.floor(t/6)],5+t%6]],
 [60,t=>[[330,392,494,659,587,784,988,784,659,988][Math.floor(t/6)],5+t%6]]
].map(([frames,voice])=>{
 const bytes=[]
 for(let t=0;t<frames;t++){
  const [freq,attenuation]=voice(t),n=Math.round(3579545/(32*freq))
  bytes.push(0xc0+(n&15),n>>4,0xd0+Math.floor(attenuation))
 }
 return Buffer.from(bytes)
})
