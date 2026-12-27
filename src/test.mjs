// Execute the emitted integer game loop in isolation. No VDP or I/O model.
import assert from 'node:assert/strict'
import {audioFault,pitchMap,verticalPan,offscreen,pan,overview,drag,roster,title,row,training,colors,sides,duos,options,key,objects,rom,labels,players,X,Y,Z,VX,VY,VZ,vs,delay,menuPage} from './engine.mjs'
const ram=new Int16Array(65536),[p,q]=players
const signed=x=>x<<16>>16
const video=[],effects=[]
const streamed=[]
let d2,d3,address,pc,d1,d=0,flags=0
function word(){const x=rom.readUInt16BE(pc);pc+=2;return x}
function run(label,stop="frame",blocked=0,version=0x81){
 pc=labels.get(label)
 const budget=label==='boot'?220000:10000
 for(let n=0;n<budget;n++){
  if(pc===labels.get(stop))return
  const op=word()
  if((op>>12)===6){
   const target=pc+signed(word()),cc=op>>8&15
   const take={0:true,6:flags!==0,7:flags===0,12:flags>=0,13:flags<0,14:flags>0,15:flags<=0}
   assert.ok(cc in take)
   if(take[cc])pc=target
   continue
  }
  switch(op){
   case 0x46fc:assert.equal(word(),0x2700);continue
   case 0x1039:assert.equal(rom.readUInt32BE(pc),0xa10001);pc+=4;d=version;break
   case 0x200:d&=word();break
   case 0x3039:assert.equal(rom.readUInt32BE(pc),0xc00004);pc+=4;d=0;break
   case 0x303c:d=word();break
   case 0x4298:assert.ok(address>=0xff0000&&address<=0xfffffc)
    ram[address&65535]=ram[(address+2)&65535]=0;address+=4;flags=0;continue
   case 0x51c8:{const base=pc,delta=signed(word());if(--d>=0)pc=base+delta;continue}
   case 0x0839:{
    const bit=word(),port=rom.readUInt32BE(pc);pc+=4
    assert.ok(port===0xa11100&&bit===0||port===0xa04000&&bit===7)
    flags=Number(port===blocked);continue
   }
   case 0x13d8:{const port=rom.readUInt32BE(pc);pc+=4;video.push([port,rom[address++]]);continue}
   case 0x13fc:{const val=word();video.push([rom.readUInt32BE(pc),val]);pc+=4;continue}
   case 0x33fc:{const val=word();video.push([rom.readUInt32BE(pc),val]);pc+=4;continue}
   case 0x23fc:{const val=rom.readUInt32BE(pc);pc+=4;video.push([rom.readUInt32BE(pc),val]);pc+=4;continue}
   case 0xe640:d>>=3;break
   case 0x3200:d1=d;continue
   case 0x3400:d2=d;continue
   case 0x3002:d=d2;break
   case 0x8041:d|=d1;break
   case 0x241:d1&=word();continue
   case 0x242:d2&=word();continue
   case 0x40:d|=word();break
   case 0x363c:d3=word();continue
   case 0x641:d1+=word();continue
   case 0x642:d2+=word();continue
   case 0xd0fc:address+=word();continue
   case 0x33d8:video.push([rom.readUInt32BE(pc),rom.readUInt16BE(address)]);address+=2;pc+=4;continue
   case 0x51cb:{const base=pc,delta=signed(word());if(--d3>=0)pc=base+delta;continue}
   case 0xc0fc:d=(d&65535)*word();continue
   case 0xd1c0:address+=d;continue
   case 0x23f8:{const a=word();effects.push(ram[a]&65535,ram[a+2]&65535);pc+=4;continue}
   case 0x23d8:streamed.push(rom.subarray(address,address+4));address+=4;pc+=4;continue
   case 0x41f9:address=rom.readUInt32BE(pc);pc+=4;if(label!=='boot'&&rom.readUInt16BE(pc)===0x303c)pc+=14;continue // isolate frame writes outside boot
   case 0x7000:d=0;break
   case 0x33c0:video.push([rom.readUInt32BE(pc),d&65535]);pc+=4;continue
   case 0xe548:d<<=2;break
   case 0xe448:d>>>=2;break
   case 0x4ef9:pc=rom.readUInt32BE(pc);continue
   case 0x31fc:{const val=signed(word());ram[word()]=flags=val;continue}
   case 0x3018:d=rom.readUInt16BE(address);address+=2;break
   case 0x3038:d=ram[word()];break
   case 0x31c0:ram[word()]=d;break
   case 0x640:d+=signed(word());break
   case 0xc40:flags=d-signed(word());continue
   case 0xd078:d+=ram[word()];break
   case 0x9078:d-=ram[word()];break
   case 0x678:{const val=signed(word()),a=word();ram[a]+=val;flags=ram[a];continue}
   case 0x4a78:flags=ram[word()];continue
   case 0x240:d&=word();break
   case 0x4440:d=-d;break
   case 0xe840:d>>=4;break
   case 0xe440:d>>=2;break
   case 0xc078:d&=ram[word()];break
   case 0x323c:d1=word();flags=d1;continue
   case 0x9278:d1-=ram[word()];flags=d1;continue
   case 0xc1f8:d*=ram[word()];flags=d;continue
   case 0xc1fc:d*=word();flags=d;continue
   case 0x81c1:d=Math.trunc(d/d1);break
   case 0xe240:d>>=1;break
   case 0x4478:{const a=word();ram[a]=-ram[a];flags=ram[a];continue}
   default:throw Error(op.toString(16))
  }
  flags=d=signed(d)
 }
 throw Error('frame timeout')
}
function step(input=0){
 ram[p.prev]=ram[p.pad];ram[p.pad]=input
 ram[q.prev]=ram[q.pad];ram[q.pad]=0
 run('physics')
}

function reset(){
 ram.fill(0);run('init','title');run('match');ram[vs]=1
}
reset()
step(8);assert.equal(ram[p.x],72)
for(let i=0;i<5;i++)step(8)
assert.equal(ram[p.vx],12)
step();assert.equal(ram[p.vx],11)
reset();ram[p.fuel]=60;step(16+32)
assert.equal(ram[p.z],4)
for(let i=0;i<59;i++)step(16)
assert.equal(ram[p.fuel],0);assert.ok(ram[p.z]>10&&ram[p.z]<40)
ram[p.x]=150;step(16);assert.equal(ram[VX],0)
ram[p.x]=72
for(let i=0;i<45;i++)step()
assert.equal(ram[p.z],0)
function shot(input,y=112){
 reset();ram[q.y]=70;ram[p.y]=y
 for(let i=0;i<50&&!ram[VX];i++)step(input)
 assert.equal(ram[X]-ram[p.x],19)
 assert.ok(ram[p.vx]>0&&ram[p.vx]<ram[VX])
 return ram[VX]
}
const speed=shot(8)
assert.ok(shot(24)>speed)
ram[X]=1010;for(let i=0;!ram[delay]&&i<65;i++)step()
assert.equal(ram[p.score],1)
for(let i=0;i<48;i++)run('update')
assert.equal(ram[countdown],210)
assert.equal(ram[X],160);assert.equal(ram[p.score],1)
ram[Z]=40;ram[Y]=-203;ram[VY]=-16;step();assert.equal(ram[VY],16)
ram[Y]=-80;ram[X]=-707;ram[VX]=-16;step();assert.equal(ram[VX],16)
ram[Y]=112;ram[X]=-707;ram[VX]=-16;ram[q.score]=4;step()
assert.equal(ram[q.score],5)
for(let i=0;i<48;i++)run('update')
assert.equal(ram[q.score],5)
reset();ram[vs]=0
for(let i=0;i<90;i++)step()
assert.ok(ram[X]<160)
shot(8,106);assert.ok(ram[VY]>0)
reset();ram[p.x]=138;ram[p.vx]=16;step(56)
assert.ok(ram[Z]===0&&ram[VZ]>0);step();assert.ok(ram[Z]>0)
reset();ram[q.x]=90;ram[p.vx]=16;step(24)
assert.equal(ram[p.vx],0);assert.equal(ram[q.vx],20)
reset();ram[p.y]=ram[Y]=-80;ram[p.x]=1008;ram[X]=1028
for(let i=0;i<60;i++){
 step(8);assert.ok(ram[X]<=1028&&(ram[Z]>=15||ram[X]-ram[p.x]>=19))
}
reset();ram[p.x]=144;ram[VX]=-28;ram[p.vx]=16;step(24)
assert.ok(ram[p.vx]<0&&ram[VX]>0)
reset()
for(const y of [32,88,112,138,192]){
 ram[p.y]=y;run('frame','wait')
 assert.equal(ram[objects[0].y],512+Math.trunc((y-112)*5/8)-ram[verticalPan])
 assert.equal(ram[objects[0].x],936-ram[pan])
}
reset();step(32)
const heights=[ram[p.z]]
for(let i=0;i<48;i++){step();heights.push(ram[p.z])}
assert.equal(Math.max(...heights),46);assert.equal(ram[p.z],0)
ram[VZ]=16
const arcs=[]
let apex=0
for(let i=0;i<100;i++){
 step();apex=Math.max(apex,ram[Z])
 if(!ram[Z]&&apex){if(!arcs.length)assert.equal(i+1,48);arcs.push(apex);apex=0}
}
assert.equal(arcs[0],48);assert.ok(arcs.length>=2&&arcs[0]>arcs[1])
reset();ram[p.x]=140;ram[q.x]=180
for(let i=0;i<45;i++){
 ram[p.pad]=24;ram[q.pad]=20;run('physics')
 assert.ok(ram[Z]>=15||(Math.abs(ram[X]-ram[p.x])>=19&&Math.abs(ram[q.x]-ram[X])>=19))
}
run('init','title');run('match');ram[options]=1;ram[p.edge]=8;run('settings','wait')
assert.deepEqual([0,1,2].map(j=>ram[key(0,j)]),[16,64,32])
assert.deepEqual([0,1,2].map(j=>ram[key(1,j)]),[64,16,32])
ram[p.raw]=16;run('translate','physics');assert.equal(ram[p.pad],32)
ram[p.raw]=64;run('translate','physics');assert.equal(ram[p.pad],16)
ram[p.raw]=32;run('translate','physics');assert.equal(ram[p.pad],64)
console.log('Gravity, rebound, squeeze and remapping checks passed')
console.log('Projection, driving, flight, contact, goals and match checks passed')
assert.equal(rom.readUInt32BE(4),512)
let checksum=0
for(let i=512;i<rom.length;i+=2)checksum+=rom.readUInt16BE(i)
assert.equal(checksum&65535,rom.readUInt16BE(398))
console.log('Aerial strike and ROM checks passed')


// Automatic acceleration, coasting and a ninety-degree powerslide.
reset()
for(let i=0;i<5;i++)step(8)
for(let i=0;i<4;i++)step(64+1)
assert.deepEqual([ram[p.dir],ram[p.vx],ram[p.vy]],[1,10,0])
step(1);assert.deepEqual([ram[p.vx],ram[p.vy]],[8,-2])
// Mode is independent of remaps and survives kickoffs.
run('init','title');run('match');ram[options]=1;ram[p.edge]=1;run('settings','wait');run('settings','wait');run('settings','wait');run('settings','wait');run('settings','wait')
assert.equal(ram[p.row],3)
ram[p.edge]=8;run('settings','wait')
assert.deepEqual([ram[p.manual],ram[q.manual]],[1,0])
run('kick');ram[vs]=1;const parkedX=ram[p.x]
for(let i=0;i<5;i++)step(4)
assert.equal(ram[p.x],parkedX);assert.equal(ram[p.dir],4)
step(64);assert.equal(ram[p.vx],-2)
ram[p.edge]=4;run('settings','wait');assert.equal(ram[p.manual],0)
// Second action is edge-triggered and recharges only upon landing.
reset();step(32);step(32);assert.equal(ram[p.spent],0)
for(let i=0;i<6;i++)step()
step(32);assert.equal(ram[p.v],15);assert.equal(ram[p.spent],1)
step();step(32+8);assert.equal(ram[p.vx],0)
for(let i=0;i<55;i++)step()
assert.equal(ram[p.spent],0);assert.equal(ram[p.z],0)
step(32);step();step(32+4);assert.equal(ram[p.vx],-21)
for(const [direction,bank,sign] of [[4,96,-1],[8,32,1]]){
 reset();step(32);step(64+direction+16)
 assert.equal(ram[p.dir],8);assert.equal(ram[p.roll],bank)
 assert.equal(ram[p.vy],sign*3)
 run('frame','wait')
 assert.equal(ram[objects[0].index],ram[objects[0].size]+bank)
 for(let i=0;i<4;i++)step(64+direction)
 assert.equal(ram[p.roll],64)
 const before=ram[p.v];step(64+16);assert.equal(ram[p.v],before-4)
 step();assert.equal(ram[p.roll],64)
}
console.log('Auto/manual, drift, roll, vectored boost, double jump and dodge passed')


function menuInput(edge,stop='wait',player=p){
 ram[p.edge]=ram[q.edge]=0;ram[player.edge]=edge
 run('setup',stop)
}
ram.fill(0);run('init','wait')
assert.equal(ram[title],1)
assert.equal(ram[vs],0)
assert.equal(ram[menuPage],0)
video.length=0;run('drawTitle','input')
menuInput(2,'wait',q);menuInput(8,'wait',q)
assert.equal(ram[row],0);assert.equal(ram[duos],0)
menuInput(128,'wait');assert.equal(ram[menuPage],1)
menuInput(8)
assert.equal(ram[duos],1)
menuInput(128,'wait');assert.equal(ram[menuPage],2)
menuInput(8);assert.equal(ram[vs],1)
menuInput(2);menuInput(8)
assert.deepEqual(sides.slice(0,2).map(a=>ram[a]),[1,1])
menuInput(8,'wait',q);assert.equal(ram[colors[1]],2)
ram[row]=3;menuInput(4);assert.equal(ram[colors[0]],5)
menuInput(128,'frame')
assert.ok(ram[p.x]>160&&ram[q.x]>160)
const spawnX=roster.map(c=>ram[c.x])
assert.equal(new Set(roster.map(c=>[ram[c.x],ram[c.y]].join())).size,4)
for(let i=0;i<10;i++)step()
assert.equal(ram[q.x],spawnX[1])
assert.notEqual(ram[roster[2].x],spawnX[2]);assert.ok(ram[roster[3].x]>spawnX[3])
run('title','wait');ram[row]=1;menuInput(128,'frame')
assert.equal(ram[training],1);assert.equal(ram[duos],0)
ram[p.y]=48
for(let i=0;i<300;i++)step(16)
assert.equal(ram[p.fuel],138);assert.equal(ram[X],160)
assert.deepEqual(roster.slice(1).map(c=>ram[c.x]),[248,72,72])
ram[X]=1027;ram[VX]=12;step()
assert.equal(ram[X],160);assert.equal(ram[q.score]+ram[p.score],0)
run('title','wait');assert.equal(ram[duos],1);assert.equal(ram[training],0)
menuInput(128,'wait');menuInput(4);assert.equal(ram[duos],0)
assert.notEqual(ram[sides[0]],ram[sides[1]])
menuInput(128,'wait');ram[row]=2;menuInput(8);assert.notEqual(ram[sides[0]],ram[sides[1]])
ram[row]=8;menuInput(128);assert.equal(ram[options],1)
ram[p.edge]=16;run('settings','wait');assert.equal(ram[title],1);assert.equal(ram[menuPage],2)
console.log('Title, team selection, paint, 2v2 co-op, training and return checks passed')

ram.fill(0);run('init','wait');assert.equal(ram[drag],2)
ram[row]=0;menuInput(128,'wait');menuInput(128,'wait');ram[row]=8;menuInput(128);ram[p.edge]=1;run('settings','wait');run('settings','wait');run('settings','wait');run('settings','wait')
assert.equal(ram[p.row],4)
ram[p.edge]=8;run('settings','wait');assert.equal(ram[drag],3)
ram[p.edge]=4;run('settings','wait');assert.equal(ram[drag],2)
// Isolate a shot from other cars and goals, then follow it through rebounds.
function roll(level,velocity){
 reset();ram[drag]=level;ram[Y]=-80;ram[VX]=velocity
 let path=0,bounces=0,frames=0
 while(frames<300&&ram[VX]){
  const x=ram[X],v=ram[VX]
  step();frames++
  path+=Math.abs(ram[X]-x)
  if(v*ram[VX]<0)bounces++
  if(frames<=2)assert.equal(ram[VX],velocity)
  assert.ok(Math.abs(ram[VX])<=Math.abs(v))
 }
 return {path,bounces,frames,end:ram[VX]}
}
const results=[0,1,2,3].map(n=>roll(n,24))
assert.equal(results[0].path,868);assert.equal(results[0].end,0)
for(const n of [1,2,3]){
 assert.equal(results[n].end,0)
 assert.ok(results[n].path<results[n-1].path)
 assert.equal(roll(n,-24).frames,results[n].frames)
}
assert.equal(results[2].bounces,0)
assert.ok(roll(2,15).path>=141)
reset();ram[VY]=-1;ram[VX]=1
for(let i=0;i<9;i++)step()
assert.equal(ram[VX],0);assert.equal(ram[VY],0)
reset();ram[Z]=20;ram[VX]=12
for(let i=0;i<6;i++)step()
assert.equal(ram[VX],12)
console.log('Drag settings verified',results)
reset()

ram[p.x]=-716;ram[q.x]=1036;ram[X]=1028
ram[p.y]=ram[q.y]=ram[Y]=428
run('frame','wait')
assert.equal(ram[overview],1)
for(const o of [objects[0],objects[1],objects[4]])assert.ok(ram[o.x]>=12&&ram[o.x]<=308)
reset();ram[vs]=0
for(const y of [-80,52,112,190]){
 ram[q.y]=y;ram[q.z]=0;run('frame','wait')
 const car=objects[1]
 assert.equal(ram[car.size],[-80,52,112,190].indexOf(y))
 const floor=ram[car.y],shade=ram[car.shade]
 ram[q.z]=32;run('frame','wait')
 assert.equal(ram[car.y],floor);assert.equal(ram[car.shade],shade+8)
 assert.ok(ram[car.lift]>=25)
}
reset();ram[p.x]=-716;ram[p.y]=60
let crossing=0
while(ram[p.x]<1036&&crossing<800){step(8);crossing++}
assert.equal(crossing,442)
console.log('Camera, scale, shadows and full-field drive passed',crossing)

reset();ram[p.x]=106;ram[p.y]=170;ram[p.z]=26
ram[q.x]=168;ram[q.y]=62
ram[X]=184;ram[Y]=136;ram[Z]=32
run('frame','wait')
video.length=0;run('render','input')
const sat=video.slice(-72).map(([,v])=>v)
assert.equal(sat[1],0xa08)
assert.equal(sat[71],ram[objects[4].x]+120)
assert.equal(sat[68]-sat[0],ram[objects[4].lift]+4)
console.log('Sprite table checks passed')


import {marker,playerTags} from './art.mjs'
reset()
// Both directions must skip the opponent's choice, including wraparound.
for(const side of [0,1])for(const direction of [4,8]){
 ram[menuPage]=2;ram[row]=3+side
 const seen=new Set()
 for(let n=0;n<5;n++){
  menuInput(direction)
  assert.notEqual(ram[colors[0]],ram[colors[1]])
  seen.add(ram[colors[side]])
 }
 assert.equal(seen.size,5)
}
for(const mode of [0,1])for(const human of [0,1])for(const left of [0,1])for(const right of [0,1]){
 if(!mode&&left===right)continue
 ram[duos]=mode;ram[vs]=human;ram[sides[0]]=left;ram[sides[1]]=right
 ram[colors[0]]=2;ram[colors[1]]=3
 video.length=0;run('launch','frame')
 const paint=video.filter(([port])=>port===0xc00000).map(([,v])=>v).slice(32)
 assert.deepEqual(paint.slice(0,4),[0x4e6,0x082,0x608,0xa2e])
 for(const side of [0,1]){
  const tint=paint[side?3:0]
  assert.equal(paint[4+side*16+7],tint)
  assert.equal(paint[4+side*16+12],tint)
 }
 run('frame','wait');run('render','input')
 const words=video.slice(-72).map(([,v])=>v)
 for(let i=0;i<(mode?4:2);i++){
  const palette=1+ram[sides[i]],tag=words[38+4*i]
  assert.equal(words[6+4*i]>>>13,palette)
  assert.equal(tag>>>13,palette)
  assert.equal(tag&2047,i===0||i===1&&human?playerTags[i]:marker)
 }
}
console.log('Team colors, wraparound, goal trim and human/bot identifiers passed')
import {carFrames} from './art.mjs'
assert.equal(carFrames.length,896*4)
reset();step(32);step(1);assert.equal(ram[p.pitch],1)
for(let n=0;n<9;n++)step(1)
assert.equal(ram[p.pitch],2)
step();assert.equal(ram[p.pitch],2)
step(2);assert.equal(ram[p.pitch],1)
for(let i=0;i<50;i++)step()
assert.equal(ram[p.pitch],0)
const flight=[],shots=[]
for(const pitch of [-2,-1,0,1,2]){
 reset();ram[p.z]=20;ram[p.pitch]=pitch
 for(let n=0;n<5;n++)step(16)
 flight.push([ram[p.vx],ram[p.v]])
 run('frame','wait')
 streamed.length=0;run('render','input')
 const index=ram[objects[0].index]
 assert.equal(index,ram[objects[0].size]+[512,384,0,128,256][pitch+2])
 assert.deepEqual(Buffer.concat(streamed.slice(0,32)),Buffer.concat(carFrames.slice(4*index,4*index+4)))
 streamed.length=0;run('render','input');assert.equal(streamed.length,0)
 reset();ram[p.x]=140;ram[p.vx]=16;ram[p.z]=ram[Z]=12;ram[p.pitch]=pitch
 step(16);shots.push(ram[VZ])
}
assert.deepEqual(shots,[-16,-8,16,24,34])
assert.deepEqual(flight,[[15,-16],[15,-8],[15,0],[15,8],[15,16]])
console.log('Pitch input, flight, aerial shots and pose streaming passed')

reset();step(32);step(1+4)
assert.deepEqual([ram[p.pitch],ram[p.angle],ram[p.dir]],[1,28,9])
step();step(16)
assert.ok(ram[p.vx]>0&&ram[p.vy]<0)
step(8);assert.equal(ram[p.angle],0)
step(64+8);assert.equal(ram[p.roll],32);assert.equal(ram[p.angle],0)
step();assert.equal(ram[p.roll],32)
step(8);assert.equal(ram[p.angle],4)
for(let i=0;i<10;i++)step(8)
assert.equal(ram[p.angle],8)
for(let i=0;i<50;i++)step()
assert.equal(ram[p.roll],0);assert.equal(ram[p.pitch],0)
step(1);assert.equal(ram[p.dir],1)
reset();ram[q.pad]=32;run('physics')
ram[q.prev]=32;ram[q.pad]=2+8;run('physics')
assert.deepEqual([ram[q.angle],ram[q.dir],ram[q.pitch]],[20,5,-1])
console.log('Relative yaw, diagonal pitch, roll modifier and landing passed')
import {initial} from './engine.mjs'
// Replay the actual name-table port writes and verify every entering tile
// through horizontal and vertical wraps, including diagonal reversals.
reset();ram[vs]=0
const cache=Buffer.from(initial)
for(const [x,y,z] of [[-716,-208,252],[1036,432,0],[-716,432,0],[1036,-208,252],[160,112,0]]){
 ram[p.x]=x;ram[p.y]=y;ram[p.z]=z
 for(let f=0;f<242;f++){
  run('frame','wait');video.length=0;run('render','poses')
  for(let n=0;n<video.length;n+=3){
   const addr=video[n][1]-0x6000
   assert.equal(video[n+1][1],3)
   cache.writeUInt16BE(video[n+2][1],addr)
  }
  const tx=ram[pan]>>3,ty=ram[verticalPan]>>3
  for(let r=ty;r<ty+29;r++)for(let c=tx;c<tx+41;c++){
   assert.equal(cache.readUInt16BE((r&31)*128+(c&63)*2),pitchMap.readUInt16BE(r*512+c*2))
  }
 }
 assert.ok(ram[objects[0].x]>=14&&ram[objects[0].x]<=306)
 assert.ok(ram[objects[0].y]-ram[objects[0].lift]>=24)
 assert.equal(ram[offscreen],x===160?0:1)
}
reset();ram[X]=1027;ram[Z]=120;ram[VX]=16;step()
assert.equal(ram[VX],-16);assert.equal(ram[p.score],0)
ram[Z]=251;ram[VZ]=12;step();assert.equal(ram[Z],252);assert.ok(ram[VZ]<0)
console.log('Scrolling cache, corners, ball beacon, roof and crossbar passed')

import {fxTable,history} from './engine.mjs'
import {groundRing,exhaust} from './art.mjs'
reset();ram[training]=1;ram[p.y]=32
for(let i=0;i<6;i++)step(8)
step(8+32+16)
for(let i=0;i<14;i++){
 step(8+16);run('frame','wait')
}
assert.equal(ram[p.angle],0)
assert.equal(ram[p.v],0)
const altitude=ram[p.z]
assert.ok(altitude>10)
assert.equal(ram[fxTable],ram[objects[0].y]+120)
assert.equal(ram[fxTable+6],ram[objects[0].x]+120)
assert.equal(ram[fxTable+4]&2047,groundRing)
assert.equal(ram[history+4],2)
assert.equal(ram[fxTable+9*8+4],exhaust[2])
assert.ok(ram[fxTable+9*8]>0)
effects.length=0;run('render','input')
assert.equal(effects.length,208)
for(let i=0;i<52;i++)assert.equal(effects[i*4+1]&127,i===51?0:26+i)
for(let i=0;i<60;i++)step(16)
assert.equal(ram[p.z],altitude)
const drift=ram[p.vx]
for(let i=0;i<14;i++){step();run('frame','wait');if(ram[p.z])assert.equal(ram[p.vx],drift)}
assert.equal(ram[fxTable+9*8],0)
assert.equal(ram[p.z],0)
reset();ram[p.y]=45;step(32+1)
for(let i=0;i<10;i++)step(1)
assert.equal(ram[p.pitch],0)
step();step(1);assert.equal(ram[p.pitch],1)
console.log('Held takeoff direction, altitude hold, glide, trail and smoke decay passed')

import {gaugeRam} from './engine.mjs'
import {gauge,roofWarning,roofHit} from './art.mjs'
reset()
const warningSlot=fxTable+40*8
ram[p.z]=209;run('frame','wait')
assert.equal(ram[p.warning],0);assert.equal(ram[warningSlot],0)
ram[p.v]=16;run('frame','wait')
assert.equal(ram[p.warning],1);assert.equal(ram[warningSlot+4],0x6000+roofWarning)
assert.equal(ram[gaugeRam],0x2000+gauge[6])
ram[p.v]=-3;ram[p.z]=231;run('frame','wait')
assert.equal(ram[p.warning],1)
ram[p.v]=12;ram[p.z]=250;step();run('frame','wait')
assert.equal(ram[p.z],252);assert.equal(ram[p.hit],16)
assert.equal(ram[p.warning],2);assert.equal(ram[warningSlot+4],0x6000+roofHit)
assert.equal(ram[gaugeRam+12],0x2000+gauge[6])
for(let i=0;i<4;i++)step()
run('frame','wait');assert.equal(ram[warningSlot+4],0x6000+roofWarning)
for(let i=0;i<18;i++)step()
run('frame','wait');assert.equal(ram[p.warning],0);assert.equal(ram[warningSlot],0)
console.log('Ceiling prediction, proximity, contact flash and clearing passed')
// A straight jump into a dropping ball needs no horizontal input.
reset();ram[p.x]=ram[X];ram[Z]=20;ram[VZ]=-8
step(32)
assert.equal(ram[X],ram[p.x]);assert.equal(ram[Y],ram[p.y])
assert.equal(ram[Z]-ram[p.z],15)
assert.equal(ram[VX],0);assert.equal(ram[VY],0)
const launch=ram[VZ]
assert.ok(launch>20&&ram[p.v]<17)
step();assert.ok(ram[Z]>20)
reset();ram[p.x]=ram[X];ram[Z]=16;ram[VZ]=-8
step();assert.ok(ram[VZ]>0&&ram[VZ]<launch)
reset();ram[p.x]=ram[X];ram[p.vx]=12;ram[Z]=17;step(32)
assert.ok(ram[VX]>0&&ram[VZ]>ram[VX])
reset();ram[p.x]=140;ram[p.vx]=16;ram[Z]=10;step(16)
assert.ok(ram[VX]>0&&ram[VZ]>0)
reset();ram[p.x]=140;ram[p.vx]=16;step(8)
assert.equal(ram[VZ],0)
reset();ram[p.x]=ram[X];ram[Z]=8;ram[VZ]=16;step()
assert.equal(ram[VZ],15)
reset();ram[p.x]=ram[X];ram[p.z]=242;ram[Z]=250;step()
assert.equal(ram[Z],252);assert.equal(ram[p.z],237)
console.log('Vertical launches, roof rebounds, lower-edge chips and ceiling clearance passed')

for(const [axis,bound,sign,key,back] of [['x',1036,1,8,4],['x',-716,-1,4,8],['y',432,1,2,1],['y',-208,-1,1,2]]){
 reset();ram[training]=1
 const a=p[axis],v=p['v'+axis]
 ram[a]=bound-sign*5
 for(let i=0;i<15;i++)step(key)
 assert.equal(ram[p.surface],key);assert.equal(ram[a],bound)
 assert.ok(ram[p.z]>12&&ram[p.v]>0)
 run('frame','wait');assert.ok(ram[objects[0].index]>=640)
 for(let i=0;i<120&&ram[p.surface]!==16;i++)step(key)
 assert.equal(ram[p.surface],16);assert.equal(ram[p.z],252)
 assert.equal(ram[p.roll],64);assert.equal(ram[v],-16*sign)
 for(let i=0;i<12;i++)step(key)
 assert.ok((bound-ram[a])*sign>20)
 step()
 for(let i=0;i<44;i++)step(key)
 assert.equal(ram[p.surface],key);assert.ok(ram[p.v]<0)
 for(let i=0;i<110;i++)step(key)
 assert.equal(ram[p.z],0);assert.equal(ram[p.surface],0)
 assert.ok(ram[v]*sign<0)
 reset();ram[training]=1;ram[a]=bound
 for(let i=0;i<10;i++)step(key)
 assert.equal(ram[p.surface],key)
 step(32)
 assert.equal(ram[p.surface],0);assert.equal(ram[p.dir],back)
 assert.ok(ram[v]*sign<0);assert.ok(ram[p.z]>0)
}
reset();ram[p.z]=250;ram[p.v]=15;ram[p.roll]=64;step()
assert.equal(ram[p.surface],16);assert.equal(ram[p.z],252)
for(let i=0;i<8;i++)step(8)
assert.ok(ram[p.x]>72);assert.equal(ram[p.z],252)
step(32);assert.ok(ram[p.v]<0&&ram[p.z]<252)
assert.equal(ram[p.surface],0)
reset();ram[p.z]=250;ram[p.v]=15;step()
assert.equal(ram[p.surface],0);assert.ok(ram[p.v]<0)
console.log('All four wall transitions, wall jumps, inverted landings and ceiling jumps passed')
// Reach the roof from kickoff using only pad input, without seeding a pose.
reset();ram[training]=1
step(32)
for(let f=0;f<75&&ram[p.z]<224;f++)step(17)
assert.ok(ram[p.z]>=224&&ram[p.z]<234)
for(let f=0;f<5;f++)step(64+8)
assert.equal(ram[p.roll],64)
for(let f=0;f<20&&ram[p.surface]!==16;f++)step()
assert.equal(ram[p.surface],16)
console.log('Controller-only inverted flight to ceiling passed')

// Continue the controller-only inverted landing. Releasing the pad
// must drop the car even when it touched down with forward momentum.
for(let i=0;i<5;i++){step();assert.equal(ram[p.surface],16)}
step();assert.equal(ram[p.surface],0);assert.ok(ram[p.z]<252)
for(let i=0;i<55;i++){step();assert.notEqual(ram[p.surface],16)}
assert.equal(ram[p.z],0)
for(const [key,axis,bound] of [[8,'x',1036],[4,'x',-716],[2,'y',432],[1,'y',-208]]){
 reset();ram[training]=1;ram[p[axis]]=bound
 for(let i=0;i<115;i++)step(key)
 assert.equal(ram[p.surface],16)
 for(let i=0;i<4;i++)step()
 for(let i=0;i<12;i++)step(axis==='x'?2:8)
 assert.equal(ram[p.surface],16)
 for(let i=0;i<6;i++)step()
 assert.equal(ram[p.surface],0);assert.ok(ram[p.v]<0)
 assert.ok(ram[axis==='x'?p.vy:p.vx]>0)
 assert.equal(ram[p.spent],0)
 step(32);assert.equal(ram[p.spent],1)
}
reset();ram[p.manual]=1;ram[p.x]=1036
for(let i=0;i<115;i++)step(8+64)
assert.equal(ram[p.surface],16)
for(let i=0;i<6;i++)step(8)
assert.equal(ram[p.surface],0)
reset();ram[p.z]=251;ram[p.v]=5;ram[p.roll]=64;step()
for(let i=0;i<6;i++)step()
assert.equal(ram[p.surface],0)
reset();ram[p.z]=80;ram[p.v]=-16;ram[p.vy]=16
for(let i=0;i<4;i++)step(16)
assert.equal(ram[p.v],0);assert.equal(ram[p.vy],0)
console.log('Roof release, steering grace, retained momentum, jump reserve and flight braking passed')
import {cage,ceiling} from './engine.mjs'
import {tiles} from './art.mjs'
reset();ram[p.z]=88;ram[p.v]=6;ram[p.score]=3
assert.equal(ram[cage],0)
for(const value of [1,0]){
 ram[options]=1;ram[p.row]=5;ram[p.edge]=8;run('settings','wait')
 assert.equal(ram[cage],value)
 ram[p.edge]=128;run('settings','render')
 assert.equal(ram[cage],value)
 assert.deepEqual([ram[p.z],ram[p.v],ram[p.score]],[88,6,3])
}
console.log('Permanent wall mesh and in-match toggle passed')
import {difficulty} from './engine.mjs'
reset()
assert.equal(ram[difficulty],1)
ram[options]=1;ram[p.edge]=1;run('settings','wait')
assert.equal(ram[p.row],7);ram[p.edge]=1;run('settings','wait');assert.equal(ram[p.row],6)
for(const [button,expected] of [[4,0],[4,2],[8,0],[8,1]]){
 ram[p.edge]=button;run('settings','wait')
 assert.equal(ram[difficulty],expected)
}
for(let level=0;level<3;level++){
 const times={}
 for(const scenario of ['kickoff','mirror','wing','recovery','save','soloPairs','coop','mirrorCoop']){
  reset();ram[difficulty]=level
  const mirrored=scenario.startsWith('mirror'),coop=scenario.toLowerCase().includes('coop')
  ram[vs]=Number(coop);ram[duos]=Number(coop||scenario==='soloPairs')
  ram[sides[0]]=Number(mirrored)
  ram[sides[1]]=coop?ram[sides[0]]:1-ram[sides[0]]
  ram[seed]=0;ram[layout]=-1 // Compare difficulties on the same reference kickoff.
  run('kick');ram[countdown]=31;run('update')
  if(scenario==='wing')ram[Y]=-70
  if(scenario==='recovery'){ram[X]=570;ram[Y]=100}
  if(scenario==='save'){ram[X]=100;ram[Y]=80;ram[VX]=24}
  if(['wing','recovery','save'].includes(scenario))ram[p.y]=280
  let f=0,boosted=false
  while(f<1800&&!ram[delay]){
   step();f++
   if(ram[coop?roster[3].fire:q.fire])boosted=true
  }
  assert.equal(ram[mirrored?p.score:q.score],1,'bot failed '+level+' '+scenario)
  assert.ok(boosted,'no boost '+level+' '+scenario)
  times[scenario]=f
 }
 console.log(['Easy','Medium','Hard'][level],'idle opponent scoring checks passed',times)
}


import {countdown,physicalTile} from './engine.mjs'
import {weave,roofTrack,ballGuide} from './art.mjs'
for(const [key,axis,bound,sign] of [[8,'x',1036,1],[4,'x',-716,-1],[2,'y',432,1],[1,'y',-208,-1]]){
 reset();ram[training]=1;ram[p[axis]]=bound
 for(let i=0;i<28;i++)step(key)
 assert.equal(ram[p.surface],key)
 for(let i=0;i<5;i++)step()
 assert.equal(ram[p.surface],key)
 const height=ram[p.z]
 step()
 assert.equal(ram[p.surface],0);assert.ok(ram[p.z]<height)
 assert.ok((ram[p[axis]]-bound)*sign<0)
 for(let i=0;i<32;i++)step()
 assert.equal(ram[p.z],0)
}
reset();ram[training]=1
for(let i=0;i<32&&ram[VX]===0;i++)step(24)
assert.ok(ram[VZ]>0)
step();assert.ok(ram[Z]>0)
reset();ram[training]=1
for(let i=0;i<17;i++)step(8)
step(40)
for(let i=0;i<3;i++)step(8)
assert.ok(ram[p.z]>=15&&ram[VZ]>0)
reset();ram[p.z]=64;ram[p.x]=140;ram[p.vx]=16;ram[Z]=82;step(16)
assert.ok(ram[VX]>0&&ram[VZ]>0)
reset();ram[p.z]=80;ram[p.x]=ram[X];ram[Z]=63;ram[p.v]=-16
step();assert.ok(ram[VZ]<0)
reset();ram[training]=1;ram[p.z]=252;ram[p.surface]=16;ram[Z]=60
for(const enabled of [1,0]){
 ram[cage]=enabled;run('frame','wait')
 video.length=0;effects.length=0;run('render','input')
 assert.equal(video.some(([a,v])=>a===0xc00004&&v===0x8228),!!enabled)
 assert.equal(effects[44*4+2],ballGuide)
 assert.equal(effects[48*4+2]&2047,roofTrack)
 assert.equal(effects[48*4]>0,!!enabled)
}
assert.ok(weave.some(v=>v))
for(let i=0;i<tiles.length;i++){
 const address=physicalTile(i)*32
 assert.ok(address<0xa000||(address>=0xb000&&address<0xc000)||(address>=0xd100&&address<0xe000)||(address>=0xf000&&address<0xf800)||(address>=0xf820&&address<0xfc00))
}
console.log('All wall releases, kickoff launches, aerial contacts and roof overlay passed')
// Training kickoff with no seeded vehicle state. Chip, then follow in flight.
reset();ram[training]=1
for(let n=0;n<18;n++)step(8)
step(40);step();step()
assert.ok(ram[VZ]>0)
const chipSpeed=ram[VX]
for(let n=0;n<34;n++)step(16)
assert.ok(ram[p.z]>0&&ram[Z]>0&&ram[VX]>chipSpeed)
console.log('Controller-only chip and airborne second touch passed')

for(const height of [84,251,252]){
 reset();ram[p.z]=height;ram[p.fuel]=5
 let ticks=0
 while(ram[p.z]&&ticks<100){step();ticks++;assert.equal(ram[p.fuel],5)}
 assert.equal(ticks,({84:28,251:48,252:45})[height])
}
for(const jump of [0,32]){
 reset();ram[p.x]=-716;ram[p.y]=40
 for(let i=0;i<138;i++)step(24+(i?0:jump))
 assert.equal(ram[p.x],jump?158:163)
 assert.equal(ram[p.fuel],0)
 assert.equal(ram[p.z],jump?15:0)
}

reset();ram[p.fuel]=0
for(let i=0;i<46;i++)step()
assert.equal(ram[p.fuel],138)
reset();ram[vs]=0;ram[q.think]=50;ram[q.order]=0
ram[p.z]=ram[q.z]=100;ram[p.fuel]=ram[q.fuel]=50
for(let i=0;i<20;i++)step(i%2?0:16)
assert.equal(ram[p.fuel],40);assert.equal(ram[q.fuel],50)
assert.equal(ceiling,252)
console.log('Boost range, turf recharge, feathering and fall times passed')

for(const sx of [-1,1])for(const sy of [-1,1]){
 reset();ram[X]=160+sx*845;ram[Y]=112+sy*289
 ram[VX]=sx*20;ram[VY]=sy*20;step()
 assert.ok(sx*ram[VX]<0&&sy*ram[VY]<0)
 assert.ok(Math.hypot(ram[X]-160-sx*796,ram[Y]-112-sy*240)<=72)
 reset();ram[p.x]=160+sx*850;ram[p.y]=112+sy*290
 for(let i=0;i<20;i++)step((sx>0?8:4)+16)
 assert.ok(Math.hypot(ram[p.x]-160-sx*796,ram[p.y]-112-sy*240)<=80.1)
 assert.ok(sy*(ram[p.y]-112)<290)
}
for(const sign of [-1,1])for(const side of [false,true]){
 reset();ram[Y]=-80
 const [a,v,edge]=side?[Y,VY,112+sign*316]:[X,VX,160+sign*868]
 ram[a]=edge-sign;ram[v]=sign*16;step()
 assert.equal(ram[v],0);assert.equal(ram[VZ],16)
 for(let i=0;i<10;i++)step()
 assert.ok(ram[Z]>25)
}
reset();ram[Y]=ram[p.y]=-80;ram[X]=1028;ram[p.x]=1008
for(let i=0;i<20;i++)step(8)
assert.ok(ram[Z]>30)
console.log('Wall carries, rebounds, car pushes and four corner exits passed')

// Decode actual scrolled tiles, including both VDP mirror bits.
function pixel(x,y){
 const entry=pitchMap.readUInt16BE((y>>3)*512+2*(x>>3))
 const tile=tiles.findIndex((_,i)=>physicalTile(i)===(entry&2047))
 const u=(x&7)^(entry&2048?7:0),v=(y&7)^(entry&4096?7:0)
 return (tiles[tile][4*v+(u>>1)]>>(u%2?0:4))&15
}
import {field} from './art.mjs'
for(const sign of [-1,1]){
 for(const [x,y] of [[879,396],[879,540],[890,464]]){
  assert.equal(pixel(Math.floor(1024+sign*x),y),6)
 }
 for(const [x,y] of [[103.5,84],[117.5,133],[113.5,98]]){
  assert.equal(field(Math.floor(160+sign*x),y),6)
 }
}
console.log('Both goal frames verified in both views')
import {digits,startWord} from './art.mjs'
function kickoffSprites(){
 run('frame','wait');video.length=0;run('render','input')
 return video.slice(-100,-76).map(([,v])=>v)
}
reset();ram[vs]=0
for(const digit of [3,2,1]){
 const words=kickoffSprites()
 assert.equal(words[2],digits[digit]);assert.ok(words[0]>0)
 assert.equal(words[4],0)
 ram[p.raw]=8|16
 for(let i=0;i<60;i++)run('update')
 assert.equal(ram[X],160);assert.equal(ram[q.x],248)
 if(digit>1)assert.equal(ram[p.x],72)
}
assert.equal(ram[p.x],73);assert.equal(ram[p.fire],1)
const banner=kickoffSprites()
assert.equal(banner[0],0)
for(const [i,id] of startWord.entries()){
 assert.ok(banner[4+i*4]>0);assert.equal(banner[6+i*4],id)
}
for(let i=0;i<30;i++)run('update')
assert.equal(ram[countdown],0)
assert.ok(kickoffSprites().every((v,i)=>i%4!==0||!v))
for(const level of [0,1,2]){
 reset();ram[vs]=0;ram[difficulty]=level;ram[countdown]=31;ram[p.raw]=24
 for(let i=0;i<15-level*5;i++){run('update');assert.equal(ram[q.x],248)}
 for(let i=0;i<20&&!ram[VX];i++)run('update')
 assert.ok(ram[VX]>0)
}
reset();ram[training]=1;run('kick');assert.equal(ram[countdown],0)
console.log('Countdown graphics, held boost, first touch and Training passed')

for(const enabled of [0,1]){
 reset();ram[cage]=enabled;ram[training]=1
 ram[p.y]=-208;ram[p.z]=252;ram[p.surface]=16
 for(let i=0;i<40;i++)run('frame','wait')
 assert.ok(ram[objects[0].y]-ram[objects[0].lift]>=24)
 assert.equal(pixel(1072,208),3)
 assert.equal(pixel(1072,736),3)
 assert.equal(pixel(1952,496),3)
 assert.equal(pixel(95,496),3)
 ram[training]=0;ram[q.x]=1036;ram[p.x]=-716
 run('frame','wait');assert.equal(ram[overview],1)
 assert.ok(ram[objects[0].y]-ram[objects[0].lift]>=24)
 assert.equal(field(100,32),8)
}
console.log('Permanent walls and maximum height in both camera modes passed')

reset();ram[training]=1;ram[p.x]=-716;ram[p.y]=60
let boostedCrossing=0
while(ram[p.x]<1036&&boostedCrossing<450){step(24);boostedCrossing++}
assert.equal(boostedCrossing,273)
reset()
for(const [height,count] of [[29,0],[30,1],[80,2],[152,3],[252,3]]){
 ram[training]=1;ram[p.z]=height
 run('frame','wait')
 let prev=ram[fxTable]
 for(let j=1;j<=3;j++){
  const y=ram[fxTable+j*8]
  if(j>count)assert.equal(y,0)
  else{
   assert.ok(y<prev&&y>ram[objects[0].y]-ram[objects[0].lift]+120)
   assert.equal(ram[fxTable+j*8+6],ram[fxTable+6])
   prev=y
  }
 }
 assert.equal(ram[gaugeRam+16],0)
}
reset()
for(const fuel of [0,1,69,137,138]){
 ram[p.fuel]=fuel;ram[q.fuel]=138-fuel;run('frame','wait')
 for(const [i,driver] of players.entries()){
  for(let j=0;j<7;j++){
   const pixels=Math.max(0,Math.min(6,Math.ceil(42*ram[driver.fuel]/138)-6*j))
   assert.equal(ram[gaugeRam+i*16+j*2],(1+ram[sides[i]])*8192+gauge[pixels])
  }
 }
}
console.log('Boosted crossing, height chevrons and both fuel gauges passed')

import {seed,layout,followThrough,music,stadium,songPos,lesson} from './engine.mjs'
import {scores,stride} from './music.mjs'
import {stadiums,crest} from './stadiums.mjs'
import {crestBase,caption,veilCaption,veilTile} from './art.mjs'
ram.fill(0);run('init','wait')
function packet(){
 video.length=0;run('sound','soundDone')
 assert.ok(video.every(([port],i)=>i<(video.length===10?4:11)?port===0xc00011:port===0xa04000+((i-(video.length===10?4:11))&1)))
 return Buffer.from(video.map(([,b])=>b))
}
for(let i=0;i<3;i++){
 assert.equal(ram[stadium],i)
 video.length=0;run('venue','venueDone')
 assert.deepEqual(video.filter(([a])=>a===0xc00000).map(([,v])=>v),[...stadiums[i].turf,...stadiums[i].sky])
 assert.ok(rom.includes(crest(i)))
 assert.equal(pitchMap.readUInt16BE(62*512+250),crestBase)
 assert.equal(ram[music],0)
 for(let j=0;j<scores[i].length;j+=stride)assert.deepEqual(packet(),scores[i].subarray(j,j+stride))
 assert.deepEqual(packet(),scores[i].subarray(0,stride))
 ram[menuPage]=2;ram[row]=6;menuInput(8)
}
assert.equal(ram[stadium],0)
ram[menuPage]=2;ram[row]=7
for(let i=0;i<3;i++){
 menuInput(8);assert.equal(ram[music],i+1);assert.equal(ram[songPos],0)
 assert.deepEqual(packet(),scores[i].subarray(0,stride))
}
menuInput(8);assert.deepEqual([...packet()],[159,191,223,255,40,0,40,1,40,2])
menuInput(8);assert.equal(ram[music],0)
console.log('Stadium palettes, crest bank, PSG playback, loops and mute passed')
ram[menuPage]=0;ram[row]=2;menuInput(128,'frame')
assert.equal(ram[lesson],1);assert.equal(ram[training],1)
function coach(text){
 run('frame','wait');video.length=0;run('render','input')
 const offset=video.findIndex(([a,v])=>a===0xc00004&&v===0x50900003)
 assert.ok(offset>=0)
 assert.deepEqual(video.slice(offset+1,offset+25).map(([,v])=>v),veilCaption(text.padEnd(24)))
}
function enjoyMove(message){
 const stage=ram[lesson],x=ram[X],z=ram[p.z]
 assert.equal(ram[followThrough],90)
 coach(message)
 for(let i=0;i<89;i++){
  step(stage===4?16:0)
  if(i===5){
   if(stage===1)assert.ok(ram[X]>x)
   if(stage===2||stage===3)assert.ok(ram[p.z]>z)
   if(stage===4)assert.ok(ram[p.x]>80)
   if(stage===6)assert.equal(ram[X],x)
  }
 }
 assert.equal(ram[lesson],stage)
 step();assert.equal(ram[lesson],stage+1)
 assert.equal(ram[X],160);assert.equal(ram[followThrough],0)
}
coach('DRIVE INTO THE BALL')
for(let i=0;i<30&&!ram[followThrough];i++)step(8)
enjoyMove('NICE HIT')
assert.equal(ram[lesson],2)
coach('PRESS A TO JUMP')
step(32);enjoyMove('GOOD JUMP');assert.equal(ram[lesson],3)
coach('DOUBLE TAP A TO JUMP')
step();step(32);step();step(32);enjoyMove('DOUBLE JUMP');assert.equal(ram[lesson],4)
coach('HOLD B TO BOOST')
step(16);enjoyMove('BOOST ACTIVE');assert.equal(ram[lesson],5)
coach('JUMP A  TAP UP  HOLD B')
step(32)
coach('TAP UP TO RAISE NOSE')
step(16);assert.equal(ram[lesson],5)
step(1);coach('HOLD B TO CLIMB')
for(let i=0;i<30&&!ram[followThrough];i++)step(16)
enjoyMove('NICE CLIMB')
assert.equal(ram[lesson],6)
coach('SCORE AT EITHER END')
for(let i=0;i<400&&!ram[followThrough];i++)step(8)
enjoyMove('GOAL')
assert.equal(ram[lesson],7)
coach('COMPLETE  START TO EXIT')
ram[p.edge]=128;run('settings','wait');assert.equal(ram[lesson],0);assert.equal(ram[title],1)
console.log('All six tutorial lessons completed through controller actions')
ram[menuPage]=0;ram[row]=2;ram[p.manual]=1
ram[key(0,0)]=16;ram[key(0,1)]=32;ram[key(0,2)]=64
menuInput(128,'frame')
coach('STEER HOLD A TO DRIVE')
for(let i=0;i<30&&!ram[followThrough];i++)step(8+64)
enjoyMove('NICE HIT')
coach('PRESS B TO JUMP')
step(32);enjoyMove('GOOD JUMP');step();step(32);step();step(32);enjoyMove('DOUBLE JUMP')
coach('HOLD C TO BOOST')
console.log('Manual tutorial and remapped action prompts passed')

// Opposite walls need opposite wheel normals for the same steering input.
for(const [wall,axis,edge,turns] of [
 [1,'y',-208,[[4,16,96],[8,0,32]]],
 [2,'y',432,[[4,16,32],[8,0,96]]],
 [4,'x',-716,[[1,24,32],[2,8,96]]],
 [8,'x',1036,[[1,24,96],[2,8,32]]]
]){
 for(const [turn,yaw,roll] of turns){
  reset();ram[training]=1;ram[p[axis]]=edge
  for(let n=0;n<20;n++)step(wall)
  assert.equal(ram[p.surface],wall)
  for(const [input,pitch,block] of [[wall|turn,2,256],[turn,0,0],[turn|(wall<4?3-wall:12-wall),-2,512]]){
   step(input);run('frame','wait')
   assert.deepEqual([ram[p.angle],ram[p.roll],ram[p.pitch]],[yaw,roll,pitch])
   const o=objects[0],index=block+roll+yaw+ram[o.size]
   assert.equal(ram[o.index],index)
   streamed.length=0;run('render','input')
   assert.deepEqual(Buffer.concat(streamed.slice(0,32)),Buffer.concat(carFrames.slice(4*index,4*index+4)))
  }
 }
}
console.log('Near, far and end wall steering, banks and streamed poses passed')
for(const side of [0,1]){
 reset();ram[training]=1;ram[sides[0]]=side;run('kick')
 const dir=side?4:8,sign=side?-1:1
 for(let i=0;i<20;i++)step(dir)
 step(dir|32)
 for(let i=0;i<6;i++)step(dir)
 assert.ok(ram[Z]>ram[p.z])
 step(dir|32)
 assert.equal(ram[p.flick],9)
 assert.equal(ram[VX],32*sign);assert.ok(ram[VZ]>=25)
 run('frame','wait')
 assert.equal(ram[objects[0].index],ram[objects[0].size]+256+side*16)
 for(let i=0;i<10;i++)step()
 assert.equal(ram[p.flick],0)
}
for(const [dx,dz,dir] of [[19,14,4],[35,14,8],[10,40,8]]){
 reset();ram[p.x]=ram[X]-dx;ram[p.z]=40;ram[Z]=40+dz
 step(dir|32);assert.equal(ram[p.flick],0)
}
console.log('Controller-only left and right flicks and missed dodges passed')

reset();ram[training]=1;ram[lesson]=5;ram[key(0,1)]=32
step(33);coach('RELEASE UP THEN TAP UP')
step();coach('TAP UP TO RAISE NOSE')
step(1);coach('HOLD C TO CLIMB')
for(let i=0;i<60;i++)step()
coach('JUMP A  TAP UP  HOLD C')
console.log('Climb prompts, held Up, remapped boost and landing retry passed')

import {rule,limit,seconds,subsecond,finished,palRegion,sfx} from './engine.mjs'
import {sections,ticks,cues} from './music.mjs'
import {numerals} from './art.mjs'
function checkClock(expected){
 run('frame','wait');video.length=0;run('render','input')
 const slot=video.findIndex(([a,v])=>a===0xc00004&&v===(ram[overview]?0x40980003:0x50980003))
 assert.ok(slot>=0)
 const glyphs=ram[overview]?caption:veilCaption,blank=ram[overview]?0:veilTile
 assert.deepEqual(video.slice(slot+1,slot+17).map(([,v])=>v),[...expected].map(c=>c===' '?blank:glyphs(c)[0]))
}
reset();assert.equal(ram[rule],0);assert.equal(ram[seconds],300)
for(let n=0;n<179;n++)run('update')
assert.equal(ram[subsecond],0)
checkClock('00    5:00    00')
for(let n=0;n<60;n++)run('update')
assert.equal(ram[seconds],299);checkClock('00    4:59    00')
ram[p.score]=12;ram[q.score]=10;ram[seconds]=1;ram[subsecond]=59
run('update');assert.equal(ram[seconds],0);run('update','wait')
assert.equal(ram[finished],1);assert.equal(ram[p.score],12)
run('drawResult','input')
ram[p.edge]=128;run('settings');assert.equal(ram[finished],0);assert.equal(ram[seconds],300)
reset();ram[palRegion]=64;ram[countdown]=0
for(let i=0;i<50;i++)run('update')
assert.equal(ram[seconds],299)
ram[seconds]=0;run('update');assert.equal(ram[finished],0);checkClock('00  OVERTIME  00')
ram[X]=1027;ram[VX]=12;run('update')
for(let i=0;i<47;i++)run('update')
run('update','wait');assert.equal(ram[finished],1)
ram[p.edge]=16;run('settings','wait');assert.equal(ram[title],1)
ram[menuPage]=2;ram[row]=5;menuInput(8)
assert.equal(ram[rule],1)
menuInput(128,'frame')
assert.equal(ram[limit],1)
ram[countdown]=0;ram[vs]=1;ram[rule]=0
for(let i=0;i<61;i++)run('update')
assert.equal(ram[seconds],300);checkClock('00  TO 1      00')
ram[X]=1027;ram[VX]=12;run('update')
assert.equal(ram[sfx],5)
for(let i=0;i<47;i++)run('update')
run('update','wait')
assert.equal(ram[finished],1);assert.equal(ram[sfx],6)
for(let i=0;i<cues[5].length;i+=3){
 video.length=0;run('sound','soundDone')
 assert.deepEqual(video.slice(-3).map(([,v])=>v),[...cues[5].subarray(i,i+3)])
}
assert.equal(ram[sfx],0)
for(const [i,score] of scores.entries()){
 const size=ticks[i]*16*8*stride
 assert.equal(score.length,size*sections.length)
 assert.equal(new Set(sections.map((_,j)=>score.subarray(j*size,(j+1)*size).toString('hex'))).size,sections.length)
}
console.log('Match clock, overtime, final scores, rematch, goal limits and FM arrangements passed')

for(const fps of [50,60]){
 reset();ram[palRegion]=Number(fps===50)
 for(let i=1;i<=fps*300;i++){
  run('clock','translate')
  assert.equal(ram[seconds],300-Math.floor(i/fps))
 }
}
reset();ram[options]=1
for(let i=0;i<70;i++)run('settings','wait')
assert.equal(ram[seconds],300);assert.equal(ram[subsecond],0)
ram[options]=0;ram[training]=1
for(let i=0;i<70;i++)run('clock','translate')
assert.equal(ram[seconds],300)
console.log('Full five-minute 50 and 60 Hz timers, pause and free play passed')



import {kickoffCount} from './kickoffs.mjs'
// Exercise the emitted row selection and pose loads for every formation.
const seeds=new Map()
for(let i=0;i<65536&&seeds.size<kickoffCount;i++)seeds.set(((i*25173+1)>>8)&127,i)
assert.equal(seeds.size,kickoffCount)
for(const [index,initialSeed] of seeds){
 for(const [two,left,right] of [[0,0,1],[0,1,0],[1,0,0],[1,0,1],[1,1,0],[1,1,1]]){
  reset();ram[seed]=initialSeed;ram[layout]=-1;ram[duos]=two
  ram[sides[0]]=left;ram[sides[1]]=right;run('kick')
  assert.equal(ram[layout],index)
  const cars=roster.slice(0,two?4:2).map((car,i)=>({
   side:ram[sides[i]],x:ram[car.x]-ram[X],y:ram[car.y]-ram[Y],yaw:ram[car.angle]
  }))
  for(const a of cars){
   assert.equal(a.x>0,!!a.side)
   const b=cars.find(b=>a.side!==b.side&&a.x+b.x===0&&a.y+b.y===0)
   assert.ok(b)
   assert.equal((a.yaw+16)%32,b.yaw)
   assert.ok(Math.cos(a.yaw*Math.PI/16-Math.atan2(-a.y,-a.x))>.92)
   if(two){
    const mate=cars.find(c=>c!==a&&c.side===a.side)
    assert.ok(Math.hypot(a.x-mate.x,a.y-mate.y)>=54)
    assert.ok(Math.abs(Math.hypot(a.x,a.y)-Math.hypot(mate.x,mate.y))>=10)
    assert.notEqual(a.x*mate.y,mate.x*a.y)
   }
  }
 }
}
reset();const layouts=new Set()
for(let i=0;i<30;i++){
 const prev=ram[layout];run('kick');assert.notEqual(ram[layout],prev)
 layouts.add(ram[layout])
}
assert.ok(layouts.size>15)
console.log('All 768 kickoff configurations and consecutive rerolls passed')

for(const offset of [288,336])assert.equal(rom.toString('ascii',offset,offset+48).trim(),'MEGA KHARBAL DELUXE')

// Run the emitted reset path with dirty work RAM and simulated hardware status.
assert.equal(rom.readUInt32BE(4),labels.get('boot'))
for(let i=8;i<256;i+=4)assert.equal(rom.readUInt32BE(i),labels.get('fault'))
for(const blocked of [0,0xa11100,0xa04000]){
 for(const version of [0x80,0x81,0xc1]){
  ram.fill(-1);video.length=0
  run('boot','wait',blocked,version)
  assert.equal(ram[title],1)
  assert.equal(ram[palRegion],version&64)
  assert.equal(ram[0xfffc],0)
  assert.equal(ram[audioFault],Number(blocked!==0))
  assert.equal(video.some(([a,v])=>a===0xa14000&&v===0x53454741),!!(version&15))
  assert.ok(video.some(([a,v])=>a===0xc00004&&v===0x8144))
  assert.equal(video.some(([a])=>a===0xa04000),!blocked)
  video.length=0;run('sound','soundDone',blocked)
  if(blocked)assert.equal(video.length,0)
  else {
   run('sound','soundDone',0xa04000)
   assert.equal(ram[audioFault],1)
  }
 }
}
console.log('Cold boot, RAM clearing, TMSS, region and sound timeout checks passed')
