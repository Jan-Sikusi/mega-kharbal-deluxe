// Tiny 68000 emitter. State lives in the top 32K of work RAM.
// Branches use word displacements relative to the extension word.
import {writeFileSync,mkdirSync} from 'node:fs'
import {kickoffs,kickoffCount,kickoffBytes} from './kickoffs.mjs'
import {names,scores,stride,initFM,cues} from './music.mjs'
import {stadiums,crest} from './stadiums.mjs'
import {numerals,veilNumerals,veilTile,veilCaption,homeRows,formatRows,matchRows,skyBase,skyArt,crestBase,startWord,weave,roofTrack,ballGuide,gauge,roofWarning,roofHit,groundRing,tether,streak,exhaust,carFrames,dusk,playerTags,buildPitch,beacon,marker,lobby,tiles,map,palette,cars,ball,digits,shadow,jet,caption} from './art.mjs'
// The SDK target links these native routines into SGDK as a ROM section.
const sdk=process.argv.includes('--sgdk')
const gameBase=0x20000
const rom=Buffer.alloc(sdk?2097152:1048576), labels=new Map(),refs=[]
let pc=0,serial=0
const w=(...words)=>{for(const x of words){rom.writeUInt16BE(x&65535,pc);pc+=2}}
const long=x=>w(x>>>16,x)
const mark=name=>{if(labels.has(name))throw Error(name);labels.set(name,pc)}
const branch=(cond,name)=>{w(0x6000+cond*256);refs.push([pc,name]);w(0)}
const jumps=[]
function go(name){
 if(typeof name==='number')return branch(0,name)
 w(0x4ef9);jumps.push([pc,name]);long(0)
}
const [ne,eq,ge,lt,gt,le]=[6,7,12,13,14,15]
function unless(cond,fn){const end=serial++;branch(cond,end);fn();mark(end)}
const set=(addr,x)=>w(0x31fc,x,addr),load=a=>w(0x3038,a),save=a=>w(0x31c0,a)
const add=x=>w(0x640,x),cmp=x=>w(0xc40,x),plus=a=>w(0xd078,a),minus=a=>w(0x9078,a)
const inc=(a,x)=>w(0x678,x,a), test=a=>w(0x4a78,a)
function clamp(a,min,max){
 load(a);cmp(min);unless(ge,()=>set(a,min))
 cmp(max);unless(le,()=>set(a,max))
}
const ctrl=0xc00004,data=0xc00000
// SGDK target: A5 appends to the frame list. A4 links variable-length
// records so conditional tile and palette writes need no separate size pass.
function record(tag){
 w(0x288d,0x284d,0x588d,0x2afc);long(tag)
}
function sdkEntry(){
 w(0x4bf9);long(0xff9000);w(0x284d,0x588d)
}
function sdkReturn(){w(0x288d,0x200d,0x4e75)}
function out(addr,x){
 if(sdk){
  if(addr===data)w(0x3afc,x)
  else if(addr===ctrl)record(0x80000000|x)
  else throw Error('unexpected SDK port')
  return
 }
 w(0x33fc,x);long(addr)}
function byte(addr,x){w(0x13fc,x);long(addr)}
function cmd(x){if(sdk)return record(x);w(0x23fc);long(x);long(ctrl)}
const vram=a=>cmd(0x40000000|((a&16383)<<16)|(a>>14))
const write=()=>{if(sdk)return w(0x3ac0);w(0x33c0);long(data)}
const psg=0xc00011,ym=0xa04000,audioFault=0x8d3e,palRegion=0x8d20
if(sdk){
 pc=gameBase
 mark('boot');sdkEntry()
}else{
 long(0xffff00);long(0x200)
 // Unexpected exceptions stop on a diagnostic backdrop instead of rebooting.
 while(pc<256){jumps.push([pc,'fault']);long(0)}
 rom.fill(32,256,512)
 for(const [offset,str] of [[256,'SEGA GENESIS'],[272,'(C)JAN SIKUSI 26'],[288,'MEGA KHARBAL DELUXE'],[336,'MEGA KHARBAL DELUXE'],[384,'GM 00000000-00'],[400,'J'],[496,'JUE']])rom.write(str,offset)
 pc=416;long(0);long(rom.length-1);long(0xff0000);long(0xffffff)
 pc=512
 mark('boot')
 w(0x46fc,0x2700)
 // Request the sound bus before the version check, including after a warm reset.
 out(0xa11100,0x100);out(0xa11200,0x100)
 w(0x1039);long(0xa10001);w(0x200,15)
 unless(eq,()=>{w(0x23fc);long(0x53454741);long(0xa14000)})
 // Reset the VDP command latch and blank the display before touching memory.
 w(0x3039);long(ctrl);out(ctrl,0x8104)
 silencePSG()
 // No stack frames are live. Clear all 64 KiB, including stale loader state.
 w(0x41f9);long(0xff0000);w(0x303c,16383)
 mark('zeroRAM');w(0x4298);w(0x51c8,labels.get('zeroRAM')-(pc+2))
 w(0x1039);long(0xa10001);w(0x240,64);save(palRegion)
 w(0x3039);long(ctrl)
 ;[4,4,0x30,0x3c,7,0x7e,0,0,0,0,255,0,0x81,0x3e,0,2,1,0,0,0,0,0,0,0].forEach((v,i)=>out(ctrl,0x8000+i*256+v))
 function clear(port,n){
  cmd(port);w(0x303c,n-1);mark('clear'+n);out(data,0);w(0x51c8,labels.get('clear'+n)-(pc+2))
 }
 clear(0x40000000,32768);clear(0x40000010,40);clear(0xc0000000,64)
}
// Native target only. A stuck grant or YM busy flag disables audio until reset.
function silencePSG(){for(const v of [159,191,223,255])byte(psg,v)}
let timeout='bootAudioTimeout'
function pollBit(port,bit){
 const loop=serial++,ready=serial++
 w(0x363c,1023);mark(loop);w(0x0839,bit);long(port);branch(eq,ready)
 w(0x51cb,labels.get(loop)-(pc+2));branch(0,timeout);mark(ready)
}
function fmWrite(reg,val){
 pollBit(ym,7);byte(ym,reg);pollBit(ym,7);byte(ym+1,val)
}
if(!sdk){
 mark('bootAudio')
 pollBit(0xa11100,0)
 // Reset the FM registers even if a flash cartridge left a running driver.
 out(0xa11200,0);w(0x363c,255);w(0x51cb,0xfffe)
 out(0xa11200,0x100);pollBit(0xa11100,0)
 for(const [r,v] of initFM)fmWrite(r,v)
 branch(0,'bootVideo')
 mark(timeout);set(audioFault,1)
}
mark('bootVideo')
cmd(0xc0600000);dusk.forEach(x=>out(data,x))
cmd(0xc0000000);palette.forEach(x=>out(data,x))
map.splice(33,7,...caption('OPTIONS'))
map.splice(1,6,...caption('START '))
palette.forEach((x,i)=>out(data,i===7?palette[10]:i===8?palette[9]:x))
const menu=['    CONTROLS    ','      1     2   ','JUMP            ','BOOST           ','SKILL           ','MODE            ','DRAG            ','CAGE            ','BOTS            ','MATCH           ',' START   RESUME ',' B   TITLE      ',' A   RESET      '].map(caption)
const sfx=0x8d34,sfxPos=0x8d36
function cue(n){
 load(sfx);cmp(n);unless(gt,()=>{set(sfx,n);set(sfxPos,0)})
}
const seed=0x8d38,layout=0x8d3a,config=0x8d3c
const rule=0x8d22,limit=0x8d24,seconds=0x8d26,subsecond=0x8d28,finished=0x8d2a
const limits=[0,1,3,5,7,9]
const ruleNames=['5 MIN ','1 GOAL','3 GOAL','5 GOAL','7 GOAL','9 GOAL'].map(caption)
const winNames=['   LEFT WINS    ','   RIGHT WINS   '].map(caption)
const words=Object.fromEntries(['OVERTIME','TO ','FINAL','START REMATCH','B TITLE','NEXT ',':','GOAL'].map(t=>[t,caption(t)]))
const veilWords=Object.fromEntries(['OVERTIME','TO ',':'].map(t=>[t,veilCaption(t)]))
const levels=['EASY  ','MEDIUM','HARD  '].map(caption)
const cageLabels=['OFF ','ON  '].map(caption)
const dragLabels=['OFF ','LOW ','MED ','HIGH'].map(caption)
const modes=[caption('AUTO'),caption('MAN ')]
const letters=caption('ABC'),veilLetters=veilCaption('ABC'),cursor=caption('X')[0]
const titleMap=lobby('home'),formatMap=lobby('format'),matchMap=lobby('match'),captionDigits=caption('12')
const playWord=caption('PLAY'),clearWord=caption('    '),formats=['1V1','2V2'].map(caption)
const paints=[['ICE',0xee0,0xc80],['FIRE',0x08e,0x046],['LIME',0x4e6,0x082],['PINK',0xa2e,0x608],['GOLD',0x0ee,0x088],['VIOLET',0xe6a,0x826]]
const choices=[['1V1','2V2'],['BOT','HUMAN'],['LEFT','RIGHT'],['LEFT','RIGHT'],...Array(2).fill(paints.map(p=>p[0]))].map(list=>list.map(str=>caption(str.padEnd(6))))
const savedFormat=0x80b2,secondRow=0x80b4
const free=caption('     FREE PLAY      '),freeVeil=veilCaption('     FREE PLAY      ')
const matchVeil=veilCaption(' MEGA KHARBAL DELUXE')
const windowGlass=Buffer.alloc(256)
for(let i=0;i<128;i++)windowGlass.writeUInt16BE(veilTile,i*2)
const stadium=0x8d00,music=0x8d02,songPos=0x8d04,lesson=0x8d06,lastPrompt=0x8d08
const venueChoices=[stadiums.map(v=>v.name),['AUTO',...names,'OFF']].map(values=>values.map(t=>caption(t.padEnd(6))))
const followThrough=0x8d0e,goalHold=0x8d18,resultFrames=90
const instructions=['','DRIVE INTO THE BALL','PRESS @ TO JUMP','DOUBLE TAP @ TO JUMP','HOLD # TO BOOST','JUMP @  TAP UP  HOLD #','SCORE AT EITHER END','COMPLETE  START TO EXIT','STEER HOLD % TO DRIVE','TAP UP TO RAISE NOSE','HOLD # TO CLIMB','RELEASE UP THEN TAP UP','NICE HIT','GOOD JUMP','DOUBLE JUMP','BOOST ACTIVE','NICE CLIMB','GOAL']
const prompts=instructions.map(t=>veilCaption(t.replace(/[@#%]/g,' ').padEnd(24)))
const tutorialLabel=caption('      TUTORIAL      '),tutorialVeil=veilCaption('      TUTORIAL      ')
function nameBytes(table){
 const bytes=Buffer.alloc(4096)
 table.forEach((n,i)=>bytes.writeUInt16BE(n,i*2))
 return bytes
}
const titleBytes=nameBytes(titleMap),formatBytes=nameBytes(formatMap),matchBytes=nameBytes(matchMap)
const pitchMap=buildPitch(),pitchRefs=[]
// Plane A at A000 holds the roof. Bank the last terrain patterns above
// the D000 window strip, and reserve B000-BFFF for the permanent walls.
function physicalTile(n){
 // A fixed low scroll table keeps SGDK's font allocator from overwriting
 // terrain whenever the renderer switches between pitch and overview.
 if(sdk&&n===0x9c00/32)return 0xf800/32
 if(n<1280)return n
 // F800 holds the two full-screen scroll words. Sprites begin at FC00.
 if(n>=1464&&n<1495)return 0xf820/32+n-1464
 if(n>=1400&&n<1495)return 0xf000/32+n-1400
 return n<1495?0xd100/32+n-1280:0xb000/32+n-1495
}
if(tiles.length>1623)throw Error('Terrain bank overflow')
for(let i=0;i<pitchMap.length;i+=2){
 const attr=pitchMap.readUInt16BE(i)
 pitchMap.writeUInt16BE((attr&0xf800)|physicalTile(attr&2047),i)
}
const initial=Buffer.alloc(4096)
for(let y=46;y<78;y++)for(let x=108;x<172;x++){
 initial.writeUInt16BE(pitchMap.readUInt16BE(y*512+x*2),(y%32)*128+(x%64)*2)
}

const uploads=[]
function upload(addr,bytes){
 if(sdk){
  record(0x10000000|addr);w(0x2afc);uploads.push([pc,bytes]);long(0)
  w(0x3afc,bytes.length/2);return
 }
 vram(addr);w(0x41f9);uploads.push([pc,bytes]);long(0)
 w(0x303c,bytes.length/2-1)
 const loop=pc
 w(0x33d8);long(data);w(0x51c8,loop-(pc+2))
}
const nameTable=Buffer.alloc(map.length*2)
map.forEach((n,i)=>nameTable.writeUInt16BE(n,i*2))
upload(0,Buffer.concat(tiles.slice(0,1280)))
if(sdk)upload(0xf800,tiles[0x9c00/32])
upload(0xd100,Buffer.concat(tiles.slice(1280,1400)))
if(tiles.length>1400)upload(0xf000,Buffer.concat(tiles.slice(1400,1464)))
if(tiles.length>1464)upload(0xf820,Buffer.concat(tiles.slice(1464,1495)))
if(tiles.length>1495)upload(0xb000,Buffer.concat(tiles.slice(1495)))
upload(0xa000,weave)
upload(0xc000,nameTable);
if(!sdk)for(const port of [0xa10003,0xa10005]){byte(port+6,64);byte(port,64)}
// The close-camera bar is this strip. Clear pixels show the pitch.
out(ctrl,0x8b00);out(ctrl,0x8334);upload(0xd000,windowGlass)
const car=base=>({x:base,y:base+2,z:base+4,v:base+6,pad:base+8,prev:base+10,fuel:base+12,fire:base+14,score:base+16,dir:base+18,angle:base+20,raw:base+22,old:base+24,row:base+26,edge:base+28,vx:base+0x200,vy:base+0x202,fx:base+0x204,fy:base+0x206,fz:base+0x208,manual:base+0x20a,roll:base+0x20c,timer:base+0x20e,spent:base+0x210,thrust:base+0x212,drive:base+0x214,slide:base+0x216,pitch:base+0x218,trim:base+0x21a,loaded:base+0x21c,held:base+0x21e})
const players=[car(0x8000),car(0x8020)]
const roster=[...players,car(0x8300),car(0x8320)]
roster.forEach((p,i)=>{p.hit=0x8b00+i*4;p.warning=p.hit+2;p.surface=0x8c00+i*8;p.reverse=p.surface+2;p.input=p.surface+4;p.grip=p.surface+6})
const title=0x8090,row=0x8092,duos=0x8094,training=0x8096,menuPage=0x80a8
const sides=[0x8098,0x809a,0x809c,0x809e],colors=[0x80a0,0x80a2]
const pan=0x80c0,overview=0x80c2,verticalPan=0x80c4,focus=0x80c8
const oldX=0x80ca,oldY=0x80cc,tx=0x80ce,ty=0x80d0,col=0x80d2,lineY=0x80d4
const edgeX=0x80d6,edgeY=0x80d8,offscreen=0x80da
function scroll(reset){
 out(ctrl,reset?0x9200:0x9202)
 vram(sdk?0x9c00:0xf800)
 if(reset)w(0x7000)
 else{load(pan);w(0x4440)}
 write();write()
 cmd(0x40000010)
 if(!reset)load(verticalPan)
 write();write()
}
function arenaView(){
 out(ctrl,0x8230);out(ctrl,0x8406);scroll(true)
}
// Skip one gravity impulse per period, preserving quarter-pixel velocities.
const countdown=0x8c38,beat=60,startFrames=30
const ballGravity=0x8c36
function gravity(v,phase,period){
 inc(phase,1);load(phase);cmp(period)
 const skip=serial++,done=serial++
 branch(ge,skip);inc(v,-1);go(done)
 mark(skip);set(phase,0);mark(done)
}
const difficulty=0x8c34
roster.forEach((p,i)=>{p.think=0x8c40+i*8;p.order=p.think+2;p.reserve=p.think+4;p.gravity=p.think+6;p.flick=0x8d10+i*2})
const tank=138 // 6.5 pixels per tick, including a short run-up to midfield
const cage=0x8c30,ceiling=252
const dragClock=0x80b8,drag=0x80b6,bot=0x80a4,home=0x80a6
const [p1,p2]=players
function active(i,fn){
 if(i===0)return fn()
 test(i===1?training:duos);unless(i===1?ne:eq,fn)
}
const X=0x8040,Y=X+2,Z=X+4,VX=X+6,VY=X+8,VZ=X+10,delay=X+12,vs=X+14,FX=X+16,FY=X+18,FZ=X+20
const options=0x8070,tmp=0x8072
const key=(i,j)=>0x8080+i*8+j*2
const masks=[64,16,32],actions=[32,16,64]
mark('init');set(seed,0);set(layout,-1);set(rule,0);set(finished,0);set(stadium,0);set(music,0);set(songPos,0);set(lesson,0);set(difficulty,1);set(cage,0);set(drag,2);set(vs,0);set(options,0)
players.forEach((p,i)=>{
 set(p.manual,0);set(p.raw,0);set(p.row,0)
 masks.forEach((m,j)=>set(key(i,j),m))
})
set(duos,0);set(training,0);set(sides[0],0);set(sides[1],1)
set(colors[0],0);set(colors[1],1);set(row,0);set(menuPage,0)
mark('title');set(sfx,0);set(finished,0);set(lesson,0);cmd(0xc0600000);dusk.forEach(x=>out(data,x))
out(ctrl,0x8104);upload(skyBase*32,skyArt(0));cmd(0xc0000000);palette.forEach(x=>out(data,x));upload(0xe000,titleBytes);scroll(true)
test(training);unless(eq,()=>{load(savedFormat);save(duos);set(training,0)})
set(menuPage,0);set(secondRow,0);set(home,0);set(row,0)
set(title,1);set(options,0)
out(ctrl,0x8238);out(ctrl,0x8407);out(ctrl,0x8144)
vram(0xfc00);out(data,0);out(data,0)
go('wait')
mark('launch')
out(ctrl,0x8104)
mark('venue')
for(const [i,v] of stadiums.entries()){
 load(stadium);cmp(i);unless(ne,()=>{
  cmd(0xc0000000);v.turf.forEach(x=>out(data,x))
  cmd(0xc0600000);v.sky.forEach(x=>out(data,x))
  upload(crestBase*32,crest(i));upload(skyBase*32,skyArt(i))
 })
}
mark('venueDone')
// Repaint the glass. A copied sky tile would turn the bar solid again.
upload(0xd000,windowGlass)

set(title,0);set(options,0);set(home,0)
// Bind goal trim and car palettes to the same side selections, even
// when both controllers are on one side or the other side has only bots.
function paintWord(side,shade=1){
 load(colors[side])
 paints.forEach((paint,n)=>{cmp(n);unless(ne,()=>out(data,paint[shade]))})
}
cmd(0xc00e0000);paintWord(0);paintWord(0,2);paintWord(1,2);paintWord(1)
teamPalettes()
out(ctrl,0x8230);out(ctrl,0x8406)
for(const base of [0xc000,0xd000]){
vram(base+20)
test(training);unless(ne,()=>{(base===0xd000?matchVeil:map.slice(10,30)).forEach(n=>out(data,n))})
test(training);unless(eq,()=>{
 test(lesson);unless(ne,()=>(base===0xd000?freeVeil:free).forEach(n=>out(data,n)))
 test(lesson);unless(eq,()=>(base===0xd000?tutorialVeil:tutorialLabel).forEach(n=>out(data,n)))
})
}
out(ctrl,0x8144)
mark('match')
set(home,0);set(finished,0);set(seconds,300);set(subsecond,0)
limits.forEach((n,i)=>{load(rule);cmp(i);unless(ne,()=>set(limit,n))})
for(const p of players)set(p.score,0)
const fxClock=0x8700,fxTable=0x8800,history=0x8a00
mark('kick');set(lastPrompt,-1);set(followThrough,0);set(goalHold,0)
set(countdown,0);test(training);unless(ne,()=>set(countdown,3*beat+startFrames))
set(fxClock,0)
for(let i=0;i<24;i++)set(history+i*6+4,0)
out(ctrl,0x8104);upload(0xe000,initial);out(ctrl,0x8144)
set(pan,864);set(verticalPan,368);set(oldX,108);set(oldY,46)
for(const i of [0,1]){
 load(sides[i]);w(0x4440);add(1);save(sides[i+2])
}
// The practice setup is always row zero. Match draws also depend on
// elapsed controller polls, so a new session can open differently.
load(duos);w(0xe548);plus(sides[0]);plus(sides[0]);plus(sides[1]);save(config)
test(training);unless(eq,()=>{load(config);w(0x240,3);save(config)})
load(config);w(0xc0fc,kickoffCount);save(config)
test(training);unless(ne,()=>{
 load(seed);w(0xc0fc,25173);add(1);save(seed)
 w(0xe840,0xe840,0x240,kickoffCount-1);save(tmp)
 minus(layout);unless(ne,()=>{inc(tmp,1);load(tmp);w(0x240,kickoffCount-1);save(tmp)})
 load(tmp);save(layout);plus(config);save(config)
})
w(0x41f9);uploads.push([pc,kickoffs]);long(0)
load(config);w(0xc0fc,kickoffBytes,0xd1c0)
for(const p of roster){
 for(const a of [p.x,p.y,p.dir,p.angle]){w(0x3018);save(a)}
 load(p.dir);save(p.thrust)
 for(const a of [p.z,p.v,p.prev,p.pad,p.fire,p.vx,p.vy,p.fx,p.fy,p.fz,p.roll,p.timer,p.spent,p.pitch,p.trim,p.held,p.hit,p.warning,p.surface,p.reverse,p.input,p.grip,p.flick,p.think,p.order,p.reserve])set(a,0)
 set(p.gravity,0);set(p.loaded,-1);set(p.fuel,tank)
}
set(X,160);set(Y,112);set(overview,0)
for(const a of [Z,VX,VY,VZ,delay,FX,FY,FZ,dragClock,ballGravity])set(a,0)
mark('frame')
// Keep a rolling 64x32 VRAM cache of the 256x128 arena. One screen
// pixel per unit along X and five eighths per unit in the depth axis.
function groundY(a){
 load(a);add(-112);w(0xc1fc,5,0x323c,8,0x81c1);add(512)
}
function track(axis,min,max){
 minus(axis);save(focus);clamp(focus,-8,8)
 load(axis);plus(focus);save(axis);clamp(axis,min,max)
}
// Centre on the driver, leading toward the ball. Limit camera speed
// to one tile per frame so both entering strips fit into blanking.
// Local play frames the extremes of both players and the ball equally.
function centreGroup(axis,ball){
 const lo=0x80dc,hi=0x80de
 load(ball);save(lo);save(hi)
 for(const p of players){
  load(p[axis]);minus(lo);unless(ge,()=>{load(p[axis]);save(lo)})
  load(p[axis]);minus(hi);unless(le,()=>{load(p[axis]);save(hi)})
 }
 load(lo);plus(hi);w(0xe240);save(focus)
}
function cameraTarget(axis,ball,lead){
 load(ball);minus(p1[axis]);save(focus);clamp(focus,-lead,lead)
 load(focus);w(0xe240);plus(p1[axis]);save(focus)
 test(training);unless(ne,()=>{test(vs);unless(eq,()=>centreGroup(axis,ball))})
}
// Keep low shots aligned with the goal frame. Compress the upper
// airspace to fit the roof and shadow in a 224-line view.
function projectHeight(z){
 const high=serial++,done=serial++
 load(z);cmp(96);branch(gt,high)
 w(0xc1fc,3,0x323c,4,0x81c1);go(done)
 mark(high);w(0xe240);add(24)
 mark(done)
}
cameraTarget('x',X,132)
load(focus);add(704);track(pan,0,1728)
cameraTarget('y',Y,72)
groundY(focus);add(-144);save(focus)
load(p1.z);w(0xe440);w(0x4440);plus(focus);track(verticalPan,128,592)
load(pan);w(0xe640);save(tx)
load(verticalPan);w(0xe640);save(ty)
// Pull back for separated human players. Hysteresis prevents flicker.
const sharedDone=serial++,wasWide=0x80dc
load(overview);save(wasWide)
test(training);branch(ne,sharedDone);test(vs);branch(eq,sharedDone)
set(overview,0)
for(const o of [p1,p2,{x:X,y:Y,z:Z}]){
 load(o.x);add(864);minus(pan);save(focus)
 const outside=serial++,inside=serial++
 test(wasWide);unless(eq,()=>{
  load(focus);cmp(36);branch(lt,outside);cmp(284);branch(gt,outside)
 })
 load(focus);cmp(18);branch(lt,outside);cmp(302);branch(gt,outside)
 groundY(o.y);minus(verticalPan);save(focus)
 cmp(208);branch(gt,outside)
 projectHeight(o.z);w(0x4440);plus(focus);cmp(38);branch(ge,inside)
 mark(outside);set(overview,1)
 mark(inside)
}
mark(sharedDone)
set(offscreen,0)
const objects=[...roster,{x:X,y:Y,z:Z}].map((p,i)=>{
 const x=0x8100+i*24,y=x+2,size=x+4,index=x+6,trail=x+8,ty=x+10,shade=x+12,lift=x+14,depth=x+16
 test(overview);unless(ne,()=>{
  load(p.x);add(864);minus(pan);save(x)
  groundY(p.y);minus(verticalPan);save(y)
 })
 test(overview);unless(eq,()=>{
  load(p.y);add(-112);w(0xe440);add(112);save(depth)
  w(0x323c,536,0x9278,depth)
  load(p.x);add(-160);w(0xe440,0xc1fc,210,0x81c1);add(160);save(x)
  load(depth);add(-24);w(0xc1fc,300,0x81c1);add(56);save(y)
 })
 load(p.z);w(0xe240);plus(y);save(depth)
 set(size,0);set(shade,0)
 for(const threshold of [74,122,174]){
  load(depth);cmp(threshold);unless(lt,()=>inc(size,1))
  load(y);cmp(threshold);unless(lt,()=>inc(shade,1))
 }
 for(const z of [10,26]){
  load(p.z);cmp(z);unless(lt,()=>inc(shade,4))
 }
 test(overview);unless(eq,()=>{set(size,0);set(shade,2)})
 projectHeight(p.z);save(lift)
 test(overview);unless(eq,()=>{
  load(lift);w(0xe440);save(lift)
  load(p.z);cmp(108);unless(le,()=>{add(-108);w(0xe840);add(19);save(lift)})
 })
 load(lift);plus(size);add(p.angle?1:5);save(lift)
 if(i===4){
  load(x);save(edgeX);load(y);minus(lift);save(edgeY)
  clamp(edgeX,12,308);clamp(edgeY,28,212)
  load(x);minus(edgeX);unless(eq,()=>set(offscreen,1))
  load(y);minus(lift);minus(edgeY);unless(eq,()=>set(offscreen,1))
 }
 // Cull distant objects before the VDP wraps their signed coordinates.
 for(const [axis,min,max] of [[x,-12,332],[y,-12,370]]){
  load(axis);cmp(min);unless(ge,()=>set(x,-48))
  cmp(max);unless(le,()=>set(x,-48))
 }
 load(size);if(p.angle){plus(p.angle);plus(p.roll)}save(index)
 load(x);save(trail);load(y);save(ty)
 if(p.pitch){
  // A successful flick snaps the nose up, then follows through.
  const normalPose=serial++,poseDone=serial++
  test(p.flick);branch(eq,normalPose)
  load(p.flick);cmp(5);unless(lt,()=>{inc(index,256);inc(ty,8);go(poseDone)})
  inc(index,384);inc(ty,-4);go(poseDone)
  mark(normalPose)
  // Project the exhaust behind the tilted nose.
  for(const [stage,block] of [[1,1],[2,2],[-1,3],[-2,4],[3,5],[-3,6]]){
   load(p.pitch);cmp(stage);unless(ne,()=>{inc(index,block*128);inc(ty,stage*4)})
  }
  mark(poseDone)
 }
 if(p.dir)for(const [mask,a,d] of [[4,trail,9],[8,trail,-9],[1,ty,6],[2,ty,-6]]){
  pressed(p.thrust,mask);unless(eq,()=>inc(a,d))
 }
 return {...p,x,y,size,index,trail,ty,shade,lift}
})
// Build optional effects in work RAM before blanking. Retain world
// samples so camera motion doesn't pull the trail along with the car.
inc(fxClock,1);load(fxClock);w(0x240,1);save(fxClock)
const gaugeRam=0x8b20
const fxCount=52,baseLink=25
let fx=0
function effect(tile,team,x,y,enabled){
 const slot=fxTable+fx++*8
 set(slot+2,0x500|(fx===fxCount?0:baseLink+fx))
 set(slot+4,tile+(team===null?0:8192))
 if(team!==null){test(sides[team]);unless(eq,()=>inc(slot+4,8192))}
 load(x);add(120);save(slot+6)
 set(slot,0);test(enabled);unless(eq,()=>{load(y);add(120);save(slot)})
}
for(const [i,o] of objects.slice(0,4).entries()){
 const enabled=0x8710,h=history+i*36,px=0x8712,py=0x8714
 set(enabled,0)
 active(i,()=>{
  load(o.z);cmp(8);unless(lt,()=>set(enabled,1))
 })
 effect(groundRing,i,o.x,o.y,enabled)
 // Space each height band evenly between the car and its landing ring.
 const spacing=0x8718
 load(o.lift);w(0xe240);save(spacing)
 load(o.z);cmp(80);unless(lt,()=>{
  cmp(152)
  const high=serial++,done=serial++
  branch(ge,high)
  load(o.lift);w(0xc1fc,1,0x323c,3,0x81c1);save(spacing);go(done)
  mark(high);load(o.lift);w(0xe440);save(spacing)
  mark(done)
 })
 load(o.y);save(py)
 test(overview);unless(eq,()=>set(enabled,0))
 for(let j=1;j<=3;j++){
  load(o.z);cmp([0,30,80,152][j]);unless(ge,()=>set(enabled,0))
  load(py);minus(spacing);save(py)
  effect(tether,i,o.x,py,enabled)
 }
 // Each sample is the previous exhaust position plus an emission type
 // (0 clear, 1 unpowered glide, 2 boost). Smoke follows only boost.
 for(let j=0;j<6;j++){
  const a=h+j*6
  load(a);minus(pan);save(px)
  load(a+2);minus(verticalPan);add(-Math.max(0,j-2)*2);save(py)
  set(enabled,0);load(a+4);cmp(j<3?1:2);unless(lt,()=>set(enabled,1))
  test(overview);unless(eq,()=>set(enabled,0))
  effect(j<3?streak[j]:exhaust[j-3],j<3?i:null,px,py,enabled)
 }
 test(fxClock);unless(ne,()=>{
  for(let j=17;j>=3;j--){load(h+j*2-6);save(h+j*2)}
  load(o.trail);plus(pan);save(h)
  load(o.ty);minus(o.lift);plus(verticalPan);save(h+2)
  set(h+4,0)
  active(i,()=>{
   test(overview);unless(ne,()=>{
    load(o.x);cmp(0);unless(lt,()=>{
     test(o.z);unless(eq,()=>set(h+4,1))
     test(o.fire);unless(eq,()=>set(h+4,2))
    })
   })
  })
 })
}
for(const [i,o] of objects.slice(0,4).entries()){
 // Show the ceiling within 24 units, or about 12 frames ahead at
 // the current climb rate. A latched flash survives a quick rebound.
 const slot=fxTable+fx++*8
 set(slot,0);set(slot+2,fx===fxCount?0:baseLink+fx)
 set(slot+4,0x6000+roofWarning)
 set(o.warning,0)
 active(i,()=>{
  load(o.z);cmp(ceiling-24);unless(lt,()=>set(o.warning,1))
  load(o.v);plus(o.v);plus(o.v);plus(o.z);cmp(ceiling)
  unless(lt,()=>set(o.warning,1))
  test(o.hit);unless(eq,()=>{
   set(o.warning,2)
   pressed(o.hit,4);unless(ne,()=>set(slot+4,0x6000+roofHit))
  })
  test(o.warning);unless(eq,()=>{
   load(o.x);add(124);save(slot+6)
   load(o.y);minus(o.lift);add(100);save(slot)
   cmp(146);unless(ge,()=>set(slot,146))
  })
 })
 if(i<2){
  // Six pixels per cell. Round up so the final thrust remains visible.
  const fill=0x8716
  load(o.fuel);w(0xc0fc,42);add(tank-1);w(0x323c,tank,0x81c1);save(fill)
  for(let j=0;j<7;j++){
   const a=gaugeRam+i*16+j*2
   load(fill);add(-6*j);save(a);clamp(a,0,6)
   load(a);add(0x2000+gauge[0]);save(a)
   test(sides[i]);unless(eq,()=>inc(a,0x2000))
   if(i){test(training);unless(eq,()=>set(a,0))}
  }
 }
}
// Tether the ball to its own shadow so depth is readable during a jump.
for(let j=1;j<=4;j++){
 const ball=objects[4],enabled=0x8710,py=0x8714
 set(enabled,0)
 test(overview);unless(ne,()=>{
  load(Z);cmp(12+5*j);unless(lt,()=>set(enabled,1))
 })
 load(ball.lift);w(0xc1fc,j,0x323c,5,0x81c1,0x4440);plus(ball.y);save(py)
 effect(ballGuide,null,ball.x,py,enabled)
}
for(const [i,o] of objects.slice(0,4).entries()){
 const enabled=0x8710,py=0x8714
 set(enabled,0)
 active(i,()=>{
  test(cage);unless(eq,()=>{
   load(o.surface);cmp(16);unless(ne,()=>set(enabled,1))
  })
 })
 load(o.y);minus(o.lift);add(-6);save(py)
 effect(roofTrack,i,o.x,py,enabled)
}
mark('wait')
function waitBlank(cond){
 const loop=serial++;mark(loop);w(0x3039);long(ctrl);w(0x240,8);branch(cond,loop)
}
if(sdk){sdkReturn();mark('step');sdkEntry()}else waitBlank(ne)
// A single frame counter indexes both chips, including in menus.
mark('sound')
const audioDone=serial++
timeout='frameAudioTimeout'
test(audioFault);branch(ne,'soundDone')
load(music);cmp(4);unless(ne,()=>{
 if(sdk)record(0x20000000)
 else{silencePSG();for(let i=0;i<3;i++)fmWrite(0x28,i)}
 go(audioDone)
})
const tune=0x8d0a
load(music);add(-1);save(tune)
test(music);unless(ne,()=>{load(stadium);save(tune)})
for(const [i,score] of scores.entries()){
 load(tune);cmp(i);unless(ne,()=>{
  w(0x41f9);uploads.push([pc,score]);long(0)
  load(songPos);cmp(score.length/stride);unless(lt,()=>set(songPos,0))
  load(songPos);w(0xc0fc,stride,0xd1c0)
  if(sdk){record(0x20000001);w(0x2ac8)}
  else{
   for(let j=0;j<11;j++){w(0x13d8);long(psg)}
   for(let j=11;j<stride;j++){
    pollBit(ym,7);w(0x13d8);long(ym+((j-11)&1))
   }
  }
  inc(songPos,1)
 })
}
mark(audioDone)
test(sfx);unless(eq,()=>{
 for(const [i,clip] of cues.entries()){
  load(sfx);cmp(i+1);unless(ne,()=>{
   w(0x41f9);uploads.push([pc,clip]);long(0)
   load(sfxPos);w(0xc0fc,3,0xd1c0)
   if(sdk){record(0x20000002);w(0x2ac8)}
   else for(let j=0;j<3;j++){w(0x13d8);long(psg)}
   inc(sfxPos,1);load(sfxPos);cmp(clip.length/3);unless(lt,()=>set(sfx,0))
  })
 }
})
if(!sdk){branch(0,'soundDone');mark(timeout);set(audioFault,1);silencePSG()}
mark('soundDone')
if(!sdk)waitBlank(eq)
test(title);unless(eq,()=>go('drawTitle'))
test(finished);unless(eq,()=>go('drawResult'))
test(options);branch(ne,'drawMenu');go('render')
function line(row){vram(0xc000+128*(10+row)+24)}
function textLine(t){
 words[t].forEach((plain,i)=>{
  test(overview);unless(eq,()=>out(data,plain))
  test(overview);unless(ne,()=>out(data,veilWords[t][i]))
 })
}
function digit(a,hud=false){
 if(!hud){load(a);add(numerals[0]);write();return}
 test(overview);unless(eq,()=>{load(a);add(numerals[0]);write()})
 test(overview);unless(ne,()=>{load(a);add(veilNumerals[0]);write()})
}
function pair(a,hud=false){
 const tens=0x8d2c,units=0x8d2e
 load(a);w(0xc1fc,1,0x323c,10,0x81c1);save(tens)
 w(0xc1fc,10,0x4440);plus(a);save(units)
 digit(tens,hud);digit(units,hud)
}
function gap(n){
 for(let i=0;i<n;i++){
  test(overview);unless(eq,()=>out(data,0))
  test(overview);unless(ne,()=>out(data,veilTile))
 }
}
mark('finish');cue(6);set(finished,1);go('wait')
mark('drawResult')
arenaView();vram(0xfc00);out(data,0);out(data,0)
for(let r=0;r<menu.length;r++){
 line(r)
 if(r===4){
  for(let j=0;j<5;j++)out(data,0)
  pair(p1.score);out(data,0);out(data,0);pair(p2.score)
  for(let j=0;j<5;j++)out(data,0)
 }
 else if(r===2){
  for(const i of [0,1]){
   load(p1.score);minus(p2.score);unless(i?ge:le,()=>winNames[i].forEach(n=>out(data,n)))
  }
  }else{
  const label=({0:'FINAL',7:'START REMATCH',9:'B TITLE'})[r]
  const row=label?words[label]:[]
  for(let j=0;j<16;j++)out(data,row[j-Math.floor((16-row.length)/2)]??0)
 }
}
go('input')
mark('drawMenu')
arenaView()
menu.forEach((row,r)=>{
 line(r);row.forEach((tile,k)=>{
  const i=k>=10?1:0,p=players[i]
  if(r===9&&k<5){
   test(home);unless(eq,()=>out(data,tile));test(home);unless(ne,()=>out(data,words['NEXT '][k]))
  }else if(r===9&&k>=6&&k<=11){
   load(rule);ruleNames.forEach((word,n)=>{cmp(n);unless(ne,()=>out(data,word[k-6]))})
  }else if(r===8&&k>=6&&k<=11){
   load(difficulty)
   levels.forEach((word,n)=>{cmp(n);unless(ne,()=>out(data,word[k-6]))})
  }else if(r===7&&k>=7&&k<=10){
   load(cage)
   for(const [n,word] of cageLabels.entries()){cmp(n);unless(ne,()=>out(data,word[k-7]))}
  }else if(r===6&&k>=7&&k<=10){
   load(drag)
   for(const [n,word] of dragLabels.entries()){cmp(n);unless(ne,()=>out(data,word[k-7]))}
  }else if(r===12){
   load(home);cmp(3);unless(eq,()=>out(data,tile))
   load(home);cmp(3);unless(ne,()=>out(data,0))
  }else if(r>=2&&r<=4&&(k===6||k===12)){
   load(key(i,r-2))
   for(const [j,m] of masks.entries()){cmp(m);unless(ne,()=>out(data,letters[j]))}
  }else if(r===5&&((k>=6&&k<=9)||k>=12)){
   const slot=k-(i?12:6)
   for(const [j,tiles] of modes.entries()){
    load(p.manual);cmp(j);unless(ne,()=>out(data,tiles[slot]))
   }
  }else if(r>=2&&r<=9&&(k===5||k===(r>=8?12:11))){

   load(p.row);cmp(r-2)
   const blank=serial++,done=serial++
   branch(ne,blank);out(data,cursor);go(done);mark(blank);out(data,0);mark(done)
  }else out(data,tile)
 })
})
go('input')
mark('leave')
set(home,1);go('restoreRows')
mark('resetPlay')
set(home,2);go('restoreRows')
mark('restore')
set(home,0)
mark('restoreRows');set(lastPrompt,-1)
menu.forEach((row,r)=>{line(r);row.forEach((_,k)=>out(data,map[(10+r)*64+12+k]))})
load(home);cmp(1);unless(ne,()=>go('title'))
cmp(2);unless(ne,()=>go('kick'))
cmp(4);unless(ne,()=>go('match'))
go('render')
mark('input');inc(seed,1) // Mix time spent in menus and live play into the next draw.
for(const [i,p] of players.entries()){
 const port=0xa10003+2*i
 load(p.raw);save(p.old)
 if(sdk){load(0x8d40+i*2);save(p.raw)}
 else{
  w(0x1039);long(port);w(0x4600,0x240,63);save(p.raw)
  byte(port,0);w(0x4e71,0x4e71,0x4e71,0x4e71)
  w(0x1039);long(port);w(0x4600,0x240,48,0xe548);plus(p.raw);save(p.raw)
  byte(port,64)
 }
 load(p.old);w(0x4640,0xc078,p.raw);save(p.edge)
}
test(title);unless(eq,()=>go('setup'))
mark('settings')
test(finished);unless(eq,()=>{
 for(const p of players){
  pressed(p.edge,16);unless(eq,()=>go('leave'))
  pressed(p.edge,128);unless(eq,()=>{set(home,4);go('restoreRows')})
 }
 go('wait')
})
load(lesson);cmp(7);unless(ne,()=>{pressed(p1.edge,128);unless(eq,()=>go('leave'))})
test(options);unless(eq,()=>{
 load(home);cmp(5);unless(ne,()=>{
  pressed(p1.edge,128+16+64);unless(eq,()=>go('showMatch'))
  pressed(p2.edge,128+16+64);unless(eq,()=>go('showMatch'))
 })
 load(home);cmp(5);unless(eq,()=>{
  load(home);cmp(3);unless(ne,()=>{
   pressed(p1.edge,128+16+64);unless(eq,()=>go('leave'))
   pressed(p2.edge,128+16+64);unless(eq,()=>go('leave'))
  })
  pressed(p1.edge,16);unless(eq,()=>go('leave'))
  pressed(p1.edge,64);unless(eq,()=>{test(delay);unless(ne,()=>{set(options,0);go('resetPlay')})})
 })
})
for(const p of players){
 pressed(p.edge,128);unless(eq,()=>{
  test(options);unless(eq,()=>{set(options,0);go('restore')})
  set(options,1);vram(0xfc00);out(data,0);out(data,0);go('wait')
 })
}
test(options);unless(eq,()=>{
 for(const [i,p] of players.entries()){
  for(const [mask,d] of [[1,-1],[2,1]]){
   pressed(p.edge,mask);unless(eq,()=>{
    inc(p.row,d);load(p.row);cmp(0);unless(ge,()=>set(p.row,7))
    cmp(7);unless(le,()=>set(p.row,0))
   })
  }
  for(const [mask,d] of [[4,-1],[8,1]]){
   pressed(p.edge,mask);unless(eq,()=>{
    load(p.row);cmp(7);unless(ne,()=>cycle(rule,d,limits.length))
    load(p.row);cmp(6);unless(ne,()=>{
     cycle(difficulty,d,3);for(const car of roster)set(car.think,0)
    })
    load(p.row);cmp(5);unless(ne,()=>cycle(cage,d,2))
    load(p.row);cmp(4);unless(ne,()=>cycle(drag,d,4))
    load(p.row);cmp(3);unless(ne,()=>{load(p.manual);w(0x4440);add(1);save(p.manual)})
    for(let r=0;r<3;r++){
     load(p.row);cmp(r);unless(ne,()=>{
      const a=key(i,r),b=key(i,(r+d+3)%3)
      load(a);save(tmp);load(b);save(a);load(tmp);save(b)
     })
    }
   })
  }
 }
 go('wait')
})
mark('update')
test(delay)
unless(eq,()=>{
 inc(delay,-1);branch(ne,'frame')
 test(limit);unless(eq,()=>{
  for(const p of players){load(p.score);minus(limit);unless(lt,()=>go('finish'))}
 })
 test(seconds);unless(ne,()=>{load(p1.score);minus(p2.score);unless(eq,()=>go('finish'))})
 go('kick')
})
// Poll both pads throughout the countdown. Held actions take effect
// together on the first START frame. Bots wait before choosing their run.
test(countdown);unless(eq,()=>{
 inc(countdown,-1);load(countdown);cmp(startFrames);branch(gt,'frame')
 unless(ne,()=>{
  cue(4)
  for(const [level,frames] of [15,10,5].entries()){
   load(difficulty);cmp(level);unless(ne,()=>{
    for(const p of roster.slice(1))set(p.think,frames)
   })
  }
 })
})
mark('clock')
test(training);unless(ne,()=>{test(limit);unless(ne,()=>{
 test(seconds);unless(ne,()=>{
  load(p1.score);minus(p2.score);unless(eq,()=>go('finish'))
 })
 test(seconds);unless(eq,()=>{
  inc(subsecond,1)
  const tick=serial++,done=serial++
  test(palRegion);unless(eq,()=>{load(subsecond);cmp(50);branch(ge,tick)})
  load(subsecond);cmp(60);branch(lt,done)
  mark(tick);set(subsecond,0);inc(seconds,-1)
  mark(done)
 })
})})
mark('translate')
for(const [i,p] of players.entries()){
 load(p.pad);save(p.prev)
 load(p.raw);w(0x240,15);save(p.pad)
 for(const [j,action] of actions.entries()){
  load(p.raw);w(0xc078,key(i,j));unless(eq,()=>inc(p.pad,action))
 }

}
// Planar velocities are quarter pixels/frame. Preserve signed subpixel carry.
function travel(a,v,f){
 load(v);plus(f);save(f);w(0xe440);plus(a);save(a)
 load(f);w(0x240,3);save(f)
}
// A surface is the floor (0 at z=0), a wall (its outward D-pad bit),
 // or the ceiling. Zero above the floor is free flight.
const roof=16,gripFrames=6,minGripSpeed=4
const walls=[
 {mask:4,opposite:8,axis:'x',edge:-716,sign:-1,angle:16},
 {mask:8,opposite:4,axis:'x',edge:1036,sign:1,angle:0},
 {mask:1,opposite:2,axis:'y',edge:-208,sign:-1,angle:24},
 {mask:2,opposite:1,axis:'y',edge:432,sign:1,angle:8}
]
function wallCase(p,fn){
 for(const wall of walls){
  load(p.surface);cmp(wall.mask)
  unless(ne,()=>fn(wall,p['v'+wall.axis],p[wall.axis]))
 }
}
function face(p,dir,angle){
 set(p.dir,dir);set(p.angle,angle);set(p.thrust,dir)
}
function land(p,surface){
 set(p.grip,surface===roof?gripFrames:0)
 if(surface===roof)set(p.hit,16)
 set(p.surface,surface);set(p.z,surface===roof?ceiling:0)
 set(p.v,0);set(p.fz,0);set(p.roll,surface===roof?64:0)
 for(const a of [p.pitch,p.timer,p.trim,p.spent,p.held,p.flick])set(a,0)
}
// Project onto a quarter circle. Only remove outward velocity, preserving
// tangent motion. Cars slide around the bend, balls reflect off it.
function corners(body,ball=false){
 const dx=0x8c60,dy=dx+2,error=dy+2,dot=error+2
 const end=serial++,r=ball?72:80
 const axes=[[body.x,body.vx,160,796,dx],[body.y,body.vy,112,240,dy]]
 for(const [a,v,mid,offset,d] of axes){
  load(a);add(-mid)
  const low=serial++,ready=serial++
  branch(lt,low);add(-offset);branch(le,end);go(ready)
  mark(low);add(offset);branch(ge,end)
  mark(ready);save(d)
 }
 load(dx);w(0xc1f8,dx);save(error)
 load(dy);w(0xc1f8,dy);plus(error);add(-r*r);branch(le,end);save(error)
 for(const [a,v,mid,offset,d] of axes){
  // Round the correction away from the outside edge.
  load(error);add(2*r);w(0xc1f8,d,0x323c,2*r*r,0x81c1,0x4440);plus(a);save(a)
 }
 load(dx);w(0xc1f8,body.vx);save(dot)
 load(dy);w(0xc1f8,body.vy);plus(dot);branch(le,end);save(dot)
 for(const [a,v,mid,offset,d] of axes){
  load(dot);w(0xc1f8,d,0x323c,ball?r*r/2:r*r,0x81c1,0x4440);plus(v);save(v)
 }
 mark(end)
}
mark('physics')
// Count only live gameplay ticks. Let the move play out, but hold
// a scored goal at the line so the ball cannot leave the arena.
test(followThrough);unless(eq,()=>{
 inc(followThrough,-1)
 unless(ne,()=>{inc(lesson,1);go('kick')})
 test(goalHold);branch(ne,'frame')
})
function pressed(a,b){load(a);w(0x240,b)}
// Bots submit the same directional and action bits as a controller.
// Scratch memory is reused sequentially. Decisions persist between reads.
function decide(p,i){
 const aimX=0x8c80,aimY=0x8c82,dx=0x8c84,dy=0x8c86,behind=0x8c88
 const support=0x8c8a,lead=0x8c8c,shot=0x8c8e,dist=0x8c90
 const ready=serial++,steer=serial++,attack=serial++,finish=serial++
 function side(left,right){
  test(sides[i]);unless(ne,left)
  test(sides[i]);unless(eq,right)
 }
 function offset(a,delta){side(()=>inc(a,delta),()=>inc(a,-delta))}
 function difference(a,b,dest){
  load(a);minus(b);unless(ge,()=>w(0x4440));save(dest)
 }
 function steerAxis(a,target,negative,positive,tolerance){
  load(a);minus(target);cmp(-tolerance);unless(ge,()=>inc(p.order,positive))
  cmp(tolerance);unless(le,()=>inc(p.order,negative))
 }
 load(p.order);save(p.prev)
 test(p.think);unless(eq,()=>{inc(p.think,-1);go(ready)})
 set(p.order,0);set(p.reserve,0);set(support,0);set(shot,0)
 difference(X,p.x,dx);difference(Y,p.y,dy)
 load(dx);plus(dy);save(dist)
 // Anticipate a short, medium or long pass. Cut prediction near contact.
 for(const [n,wait,frames] of [[0,7,4],[1,3,10],[2,1,18]]){
  load(difficulty);cmp(n);unless(ne,()=>{set(p.think,wait);set(lead,frames)})
 }
 load(dist);cmp(60);unless(ge,()=>set(lead,2))
 for(const [a,v,to] of [[X,VX,aimX],[Y,VY,aimY]]){
  load(v);w(0xc1f8,lead,0xe440);plus(a);save(to)
 }
 clamp(aimX,-708,1028);clamp(aimY,-204,428)
 // The last two slots provide cover. With two bots against humans,
 // the last bot attacks and its partner covers the defending third.
 if(i>=2){
  set(support,1)
  if(i===3){load(sides[0]);minus(sides[1]);unless(ne,()=>set(support,0))}
  test(support);branch(eq,attack)
  // A defender steps up for a loose ball on its side, otherwise stays
  // between the shot line and goal. The default goal is 868 units out.
  side(()=>{load(aimX);cmp(-35);branch(lt,attack);set(aimX,-490)},
       ()=>{load(aimX);cmp(355);branch(gt,attack);set(aimX,810)})
  clamp(aimY,20,204)
  go(steer)
 }
 mark(attack)
 // Positive means the car is goal-side of the ball.
 load(X);minus(p.x);save(behind)
 test(sides[i]);unless(eq,()=>w(0x4478,behind))
 load(behind);cmp(0)
 const approach=serial++
 branch(gt,approach)
 // Route around the ball before attacking to avoid driving it into
 // our own net. Leave a lane along the inside of either touchline.
 offset(aimX,-44)
 load(dx);cmp(65);unless(ge,()=>{
  load(Y);cmp(112);unless(ge,()=>inc(aimY,42))
  load(Y);cmp(112);unless(lt,()=>inc(aimY,-42))
 })
 go(steer)
 mark(approach)
 // Bias the approach to the outside of the ball for a shot toward
 // midfield. Abandon the run-up when a save is needed on the goal line.
 load(Y);cmp(52);unless(ge,()=>inc(aimY,-5))
 load(Y);cmp(172);unless(le,()=>inc(aimY,5))
 // Pick the unguarded side when a defender blocks the shot line.
 const open=serial++
 for(const [j,rival] of roster.entries()){
  if(i===j)continue
  const next=serial++
  if(j>1){test(duos);branch(eq,next)}
  load(sides[i]);minus(sides[j]);branch(eq,next)
  load(X);minus(rival.x);save(tmp)
  test(sides[i]);unless(ne,()=>w(0x4478,tmp))
  load(tmp);cmp(0);branch(lt,next);cmp(300);branch(gt,next)
  difference(Y,rival.y,tmp);load(tmp);cmp(22);branch(gt,next)
  load(Y);cmp(112);unless(lt,()=>inc(aimY,9))
  load(Y);cmp(112);unless(ge,()=>inc(aimY,-9))
  go(open)
  mark(next)
 }
 mark(open)
 difference(aimY,p.y,dy)
 load(dy);cmp(12)
 const lineUp=serial++
 branch(gt,lineUp)
 set(shot,1);offset(aimX,18);go(steer)
 mark(lineUp)
 offset(aimX,-36)
 mark(steer)
 clamp(aimX,-712,1032);clamp(aimY,-204,428)
 // Brake across the target rather than oscillating around it.
 load(p.vy);w(0xe240);save(tmp);load(aimY);minus(tmp);save(aimY)
 steerAxis(p.x,aimX,4,8,4)
 steerAxis(p.y,aimY,1,2,3)
 load(p.order);branch(eq,finish)
 // Jump to contest reachable balls; Hard can follow a higher lob.
 load(dist);cmp(66);unless(gt,()=>{
  load(Z);cmp(9);unless(lt,()=>{
   test(p.z);unless(ne,()=>inc(p.order,32))
   load(difficulty);cmp(2);unless(ne,()=>{
    load(Z);cmp(42);unless(lt,()=>{set(p.reserve,1);inc(p.order,16);go(finish)})
   })
  })
 })
 // Use fuel for shots, long recoveries and interceptions. Empty tanks
 // recharge between bursts; no extra speed or fuel is granted.
 test(p.fuel);branch(eq,finish)
 test(shot);unless(eq,()=>{
  load(dx);cmp(80);unless(gt,()=>{inc(p.order,16);go(finish)})
 })
 for(const [n,threshold,reserve] of [[0,180,69],[1,155,46],[2,90,23]]){
  load(difficulty);cmp(n);unless(ne,()=>{
   load(dist);cmp(threshold);branch(lt,finish)
   load(p.fuel);cmp(reserve);branch(lt,finish)
   inc(p.order,16)
  })
 }
 mark(finish)
 mark(ready)
 load(p.order);save(p.pad)
 test(p.z);unless(eq,()=>{load(p.reserve);save(p.pitch)})
}
for(const [i,p] of roster.entries()){
 const skip=serial++
 if(i===1){test(training);branch(ne,skip)}
 if(i>1){test(duos);branch(eq,skip)}
 set(bot,0)
 if(i){
  if(i===1){load(vs);w(0x4440);add(1);save(bot)}else set(bot,1)
  test(bot);unless(eq,()=>decide(p,i))
 }
 const dirs=[8,10,2,6,4,5,1,9]
 const airborne=serial++,steer=serial++,ready=serial++
 set(p.fire,0);set(p.slide,0);set(p.drive,0)
 const endDrive=serial++,groundControls=serial++
 test(p.hit);unless(eq,()=>inc(p.hit,-1))
 test(p.flick);unless(eq,()=>inc(p.flick,-1))
 load(p.pad);save(p.input)
 // A collision may push a car away from its supporting surface.
 load(p.surface);cmp(roof);unless(ne,()=>{
  load(p.z);cmp(ceiling);unless(eq,()=>{set(p.surface,0);set(p.reverse,0)})
 })
 wallCase(p,({edge},v,a)=>{
  load(a);cmp(edge);unless(eq,()=>{set(p.surface,0);set(p.pitch,0);set(p.roll,0)})
 })
 test(p.surface);branch(ne,groundControls)
 test(p.z);branch(ne,airborne)
 mark(groundControls)
 // At the seam, holding the old direction carries the car around
 // the corner. Releasing it restores ordinary field-relative steering.
 for(const {mask,opposite} of walls){
  load(p.reverse);cmp(mask);unless(ne,()=>{
   pressed(p.pad,mask);unless(ne,()=>set(p.reverse,0))
   unless(eq,()=>inc(p.input,opposite-mask))
  })
 }
 // Manual mode uses the skill button as throttle on the ground.
 if(i){test(bot);unless(eq,()=>{pressed(p.pad,15);save(p.drive);go(steer)})}
 test(p.manual);unless(eq,()=>{pressed(p.pad,64);save(p.drive);go(steer)})
 pressed(p.pad,15);save(p.drive)
 pressed(p.pad,64);unless(eq,()=>{set(p.slide,1);set(p.drive,0)})
 go(steer)
 mark(airborne)
 // Bots steer toward world coordinates. Humans rotate relative to the
 // current nose direction. A fresh direction responds immediately.
 test(bot);branch(ne,steer)
 function repeatAxis(mask,counter,period,turn){
  pressed(p.prev,mask);save(tmp)
  pressed(p.pad,mask);minus(tmp);unless(eq,()=>set(counter,0))
  pressed(p.pad,mask&15);unless(eq,()=>{
   test(counter);unless(ne,()=>{set(counter,period);turn()})
   inc(counter,-1)
  })
 }
 // Ignore the takeoff direction until the driver changes that axis.
 for(const mask of [3,12]){
  pressed(p.pad,mask);save(tmp)
  pressed(p.held,mask);minus(tmp)
  unless(eq,()=>{load(p.held);w(0x240,15-mask);save(p.held)})
 }
 pressed(p.held,3);unless(ne,()=>repeatAxis(3,p.trim,9,()=>{
  for(const [mask,d] of [[1,1],[2,-1]]){
   pressed(p.pad,mask);unless(eq,()=>inc(p.pitch,d))
  }
  clamp(p.pitch,-2,2)
 }))
 // Include Skill in the repeat mask so switching between yaw and roll
 // while holding a horizontal direction takes effect on the same frame.
 pressed(p.held,12);unless(ne,()=>repeatAxis(64+12,p.timer,10,()=>{
  for(const [mask,d] of [[4,-1],[8,1]]){
   pressed(p.pad,mask);unless(eq,()=>{
    pressed(p.pad,64);unless(eq,()=>{
     load(p.roll);add(d*32);w(0x240,96);save(p.roll)
     set(p.timer,4)
    })
    pressed(p.pad,64);unless(ne,()=>{
     load(p.angle);add(d*4);w(0x240,28);save(p.angle)
     dirs.forEach((dir,n)=>{load(p.angle);cmp(n*4);unless(ne,()=>set(p.dir,dir))})
    })
   })
  }
 }))
 go(ready)
 mark(steer)
 dirs.forEach((dir,n)=>{
  pressed(p.input,15);cmp(dir);unless(ne,()=>{set(p.dir,dir);set(p.angle,n*4)})
 })
 mark(ready)
 load(p.dir);save(p.thrust)
 pressed(p.pad,32);unless(eq,()=>{
  pressed(p.prev,32);unless(ne,()=>{
   const jumped=serial++
   test(p.surface);unless(eq,()=>{
    // Release along the inward normal, retaining tangential momentum.
    load(p.surface);cmp(roof);unless(ne,()=>set(p.v,-18))
    wallCase(p,({sign,opposite,angle},v)=>{
     set(v,-18*sign);face(p,opposite,(angle+16)%32)
     set(p.v,6);set(p.roll,0)
    })
    set(p.surface,0);set(p.reverse,0);set(p.pitch,0);set(p.spent,0)
    pressed(p.pad,15);save(p.held)
    go(jumped)
   })
   test(p.z);unless(ne,()=>{cue(2);set(p.v,18);pressed(p.pad,15);save(p.held);go(jumped)})
   test(p.spent);unless(ne,()=>{
    set(p.spent,1)
    pressed(p.pad,15);unless(ne,()=>{
     set(p.v,16)
     // A neutral jump just under the roof pushes away from it.
     load(p.roll);cmp(64);unless(ne,()=>{
      load(p.z);cmp(ceiling-18);unless(lt,()=>set(p.v,-16))
     })
     go(jumped)
    })
    // A directional second jump sweeps the hood through a nearby ball.
    // Reject a dodge away from it, a ball below the chassis or a distant lob.
    const miss=serial++
    load(Z);minus(p.z);cmp(-8);branch(lt,miss);cmp(23);branch(gt,miss)
    for(const [a,b,r,neg,pos] of [[p.x,X,22,4,8],[p.y,Y,19,1,2]]){
     load(b);minus(a);cmp(-r);branch(lt,miss);cmp(r);branch(gt,miss)
     cmp(-4);unless(ge,()=>{pressed(p.pad,pos);branch(ne,miss)})
     load(b);minus(a);cmp(4);unless(le,()=>{pressed(p.pad,neg);branch(ne,miss)})
    }
    cue(3);set(p.flick,9);set(VZ,26);set(dragClock,0)
    for(const [mask,v,d] of [[4,VX,-1],[8,VX,1],[1,VY,-1],[2,VY,1]]){
     pressed(p.pad,mask);unless(eq,()=>{
      set(v,32*d);pressed(p.pad,mask>2?3:12);unless(eq,()=>set(v,23*d))
     })
    }
    dirs.forEach((dir,n)=>{pressed(p.pad,15);cmp(dir);unless(ne,()=>face(p,dir,n*4))})
    mark(miss)
    set(p.v,6);set(p.vx,0);set(p.vy,0)
    for(const [mask,v,d] of [[4,p.vx,-1],[8,p.vx,1],[1,p.vy,-1],[2,p.vy,1]]){
     pressed(p.pad,mask);unless(eq,()=>{
      set(v,21*d);pressed(p.pad,mask>2?3:12);unless(eq,()=>set(v,15*d))
     })
    }
   })
   mark(jumped)
  })
 })
 pressed(p.pad,16);unless(eq,()=>{
  test(p.fuel);unless(eq,()=>{
   pressed(p.prev,16);unless(ne,()=>cue(1))
   set(p.fire,1);test(training);unless(ne,()=>inc(p.fuel,-1))
   const surfaceBoost=serial++
   test(p.surface);branch(ne,surfaceBoost)
   test(p.z);unless(eq,()=>{
    // Boost converges on a climb rate instead of accumulating vertical
    // speed. Level flight gently cancels residual jump or fall velocity.
    const climb=0x8244
    load(p.pitch);w(0xc1fc,8);save(climb)
    load(p.roll);cmp(64);unless(ne,()=>inc(climb,-12))
    clamp(climb,-18,16)
    load(climb);minus(p.v);save(tmp);clamp(tmp,-4,4)
    // Ease out of a rising jump so level boost clears the ball.
    test(climb);unless(ne,()=>clamp(tmp,-3,4))
    load(p.v);plus(tmp);save(p.v)
    for(const [bank,turn] of [[32,2],[96,6]]){
     load(p.roll);cmp(bank);unless(ne,()=>{
      dirs.forEach((_,n)=>{load(p.angle);cmp(n*4);unless(ne,()=>set(p.thrust,dirs[(n+turn)%8]))})
     })
    }
   })
   mark(surfaceBoost)
  })
 })
 test(p.fire);unless(ne,()=>{
  const skipCharge=serial++
  pressed(p.pad,16);branch(ne,skipCharge)
  for(const a of [p.z,p.v,p.surface]){test(a);branch(ne,skipCharge)}
  inc(p.fuel,3);load(p.fuel);cmp(tank);unless(le,()=>set(p.fuel,tank))
  mark(skipCharge)
 })
 // Unfold the wall into the same two steering axes as the floor.
 // Fold normal-axis speed back into altitude after acceleration.
 wallCase(p,({sign},v)=>{
  load(p.v);if(sign<0)w(0x4440);save(v)
 })
 for(const [a,v,f,neg,pos] of [[p.x,p.vx,p.fx,4,8],[p.y,p.vy,p.fy,1,2]]){
  const target=0x8240,accel=0x8242
  set(target,0);set(accel,1)
  const coast=serial++
  test(p.drive);unless(ne,()=>{test(p.fire);branch(eq,coast)})
  set(accel,2)
  for(const [mask,d] of [[neg,-1],[pos,1]]){
   pressed(p.thrust,mask);unless(eq,()=>{
    set(target,16*d)
    pressed(p.thrust,neg===4?3:12);unless(eq,()=>set(target,11*d))
    test(p.fire);unless(eq,()=>{
     set(accel,4);set(target,26*d)
     pressed(p.thrust,neg===4?3:12);unless(eq,()=>set(target,18*d))
     test(p.surface);unless(ne,()=>{test(p.pitch);unless(eq,()=>{
      set(accel,3);inc(target,-3*d)
      load(p.pitch);unless(ge,()=>w(0x4440))
      cmp(2);unless(ne,()=>{set(accel,2);inc(target,-7*d)})
     })})
    })

   })
  }
  mark(coast)
  const traction=serial++
  test(p.surface);branch(ne,traction)
  // No throttle in the air means a ballistic arc, with horizontal
  // speed retained until the next burst, impact or landing.
  test(p.z);unless(eq,()=>{
   test(p.fire);unless(ne,()=>{load(v);save(target)})
   test(p.fire);unless(eq,()=>{
    // Sharper steering when the jet has to arrest sideways motion.
    set(accel,3)
    test(target);unless(ne,()=>set(accel,4))
   })
  })
  mark(traction)
  // A slide preserves the old travel vector while the nose turns.
  test(p.slide);unless(eq,()=>{test(p.fire);unless(ne,()=>{load(v);save(target)})})
  load(target);minus(v);save(tmp)
  minus(accel);unless(le,()=>{load(accel);save(tmp)})
  load(tmp);plus(accel);unless(ge,()=>{load(accel);w(0x4440);save(tmp)})
  load(v);plus(tmp);save(v);travel(a,v,f)
 }
 clamp(p.x,-716,1036);clamp(p.y,-208,432)
 // Drive into a seam from either horizontal surface. No attachment
 // from incidental mid-air contact or when sliding along the rail.
 const fold=serial++,free=serial++,enter=serial++
 // Roof grip needs both traction and speed. A short grace period
 // bridges a direction reversal and gives a stationary landing time to move.
 load(p.surface);cmp(roof);unless(ne,()=>{
  const slipping=serial++
  test(p.drive);unless(ne,()=>{test(p.fire);branch(eq,slipping)})
  for(const velocity of [p.vx,p.vy]){
   load(velocity);unless(ge,()=>w(0x4440))
   cmp(minGripSpeed);unless(lt,()=>{set(p.grip,gripFrames);go(enter)})
  }
  mark(slipping)
  inc(p.grip,-1);branch(gt,enter)
  // Peel away without spending a jump or losing lateral momentum.
  set(p.surface,0);set(p.reverse,0);set(p.v,-4);set(p.fz,0)
  pressed(p.pad,15);save(p.held)
  go(free)
 })
 test(p.surface);branch(ne,fold)
 test(p.z);branch(ne,free);test(p.v);branch(ne,free)
 mark(enter)
 test(p.drive);unless(ne,()=>{test(p.fire);branch(eq,endDrive)})
 for(const {mask,edge,axis,sign} of walls){
  const next=serial++
  load(p[axis]);cmp(edge);branch(ne,next)
  pressed(p.dir,mask);branch(eq,next)
  test(p['v'+axis]);branch(sign>0?le:ge,next)
  set(p.reverse,0)
  load(p.surface);cmp(roof);unless(ne,()=>{
   w(0x4478,p['v'+axis])
   pressed(p.pad,mask);unless(eq,()=>set(p.reverse,mask))
  })
  set(p.surface,mask);set(p.grip,gripFrames)
  go(fold)
  mark(next)
 }
 go(endDrive)
 mark(fold)
 wallCase(p,({edge,sign,mask,opposite,angle,axis},v,a)=>{
  set(a,edge);set(p['f'+axis],0)
  // The same traction grace applies on vertical walls. A release
  // directs the car slightly inward so it clears the rail while falling.
  const powered=serial++,attached=serial++
  test(p.drive);branch(ne,powered);test(p.fire);branch(ne,powered)
  inc(p.grip,-1);branch(gt,attached)
  set(p.surface,0);set(p.reverse,0);set(p.pitch,0);set(p.roll,0)
  set(v,-6*sign);set(p.v,-4);set(p.fz,0);inc(a,-sign)
  face(p,opposite,(angle+16)%32)
  pressed(p.pad,15);save(p.held)
  go(free)
  mark(powered);set(p.grip,gripFrames)
  mark(attached)
  load(v);if(sign<0)w(0x4440);save(p.v);save(0x8246);set(v,0)
  // Fold the steering vector into the wall plane. A quarter roll
  // points the wheels outward while yaw follows the tangent.
  // Drive has already consumed thrust. Keep only the horizontal
  // projection for the exhaust until the next controller sample.
  const posed=serial++
  const tangents=axis==='x'?[[1,24,-1],[2,8,1]]:[[4,16,-1],[8,0,1]]
  for(const [direction,yaw,d] of tangents){
   pressed(p.dir,direction);unless(eq,()=>{
    const bank=sign*d*(axis==='x'?1:-1)
    set(p.angle,yaw);set(p.roll,bank>0?32:96);set(p.pitch,0)
    pressed(p.dir,mask);unless(eq,()=>set(p.pitch,2))
    pressed(p.dir,opposite);unless(eq,()=>set(p.pitch,-2))
    set(p.thrust,direction);go(posed)
   })
  }
  set(p.angle,angle);set(p.thrust,0)
  pressed(p.dir,mask);unless(eq,()=>{set(p.pitch,3);set(p.roll,0)})
  pressed(p.dir,opposite);unless(eq,()=>{set(p.pitch,-3);set(p.roll,64)})
  mark(posed)
  travel(p.z,p.v,p.fz)
  test(p.z);unless(ne,()=>{test(p.v);unless(le,()=>set(p.z,1))})
  load(p.z);cmp(ceiling);unless(lt,()=>{
   land(p,roof);set(p.reverse,mask)
   face(p,opposite,(angle+16)%32)
   // Restore the speed along the ceiling from the last wall step.
   load(0x8246);if(sign>0)w(0x4440);save(v)
   go(endDrive)
  })
  test(p.z);unless(gt,()=>{
   land(p,0);face(p,opposite,(angle+16)%32)
   load(0x8246);if(sign<0)w(0x4440);save(v)
  })
 })
 go(endDrive)
 mark(free)
 travel(p.z,p.v,p.fz)
 // Powered flight already accounts for gravity in its climb-rate target.
 test(p.fire);unless(ne,()=>gravity(p.v,p.gravity,8))
 load(p.z);cmp(ceiling);unless(lt,()=>{
  test(p.v);unless(lt,()=>{load(p.roll);cmp(64);unless(ne,()=>{land(p,roof);go(endDrive)})})
  set(p.hit,16)
  set(p.z,ceiling);set(p.fz,0)
  test(p.v);unless(le,()=>{load(p.v);w(0xe240,0x4440);save(p.v)})
  load(p.v);cmp(-4);unless(le,()=>set(p.v,-4))
 })
 test(p.z);unless(gt,()=>land(p,0))
 mark(endDrive)
 corners(p)
 mark(skip)
}

travel(X,VX,FX);travel(Y,VY,FY)
// Apply rolling resistance after travel, before resolving fresh strikes.
// Fast components lose an extra quarter pixel/frame on each drag tick.
const coast=serial++
test(drag);branch(eq,coast)
test(Z);branch(ne,coast)
test(VZ);branch(ne,coast)
inc(dragClock,1)
for(const [level,interval] of [[1,11],[2,7],[3,3]]){
 load(drag);cmp(level);unless(ne,()=>{load(dragClock);cmp(interval);branch(lt,coast)})
}
set(dragClock,0)
for(const v of [VX,VY]){
 const stopped=serial++,negative=serial++
 test(v);branch(eq,stopped);branch(lt,negative)
 load(v);cmp(16);unless(le,()=>inc(v,-1));inc(v,-1);go(stopped)
 mark(negative)
 load(v);cmp(-16);unless(ge,()=>inc(v,1));inc(v,1)
 mark(stopped)
}
mark(coast)
travel(Z,VZ,FZ);load(Z);cmp(ceiling);unless(le,()=>{set(Z,ceiling);w(0x4478,VZ)})
 test(Z);unless(gt,()=>{
  set(Z,0);set(FZ,0)
  load(VZ);cmp(-6)
  const settle=serial++,done=serial++
  branch(gt,settle);w(0x4440,0xe240);save(VZ);go(done)
  mark(settle);set(VZ,0);mark(done)
 })
 test(Z);unless(le,()=>gravity(VZ,ballGravity,3))
const sphere={x:X,y:Y,z:Z,vx:VX,vy:VY,fx:FX,fy:FY}
// Minimum penetration axis. Exchange normal momentum only on approach.
// A car weighs three balls. For an elastic hit the car loses half the
// relative speed, while the ball gains three halves.
function contact(a,b,isBall){
 const dx=0x8250,dy=dx+2,rel=dx+4,end=serial++,vertical=serial++
 const rx=isBall?19:15,ry=isBall?16:12,reach=0x8258
 if(isBall)set(reach,0)
 for(const [k,r,scratch] of [['z',isBall?15:10,tmp],['x',rx,dx],['y',ry,dy]]){
  load(b[k]);minus(a[k]);unless(ge,()=>w(0x4440))
  if(isBall&&k==='z'){
   // Give rising bumpers and aerial shots five units of vertical reach.
   // Near misses only register when the striker closes a planar gap.
   cmp(20);branch(ge,end);cmp(15)
   unless(lt,()=>{
    test(a.z);branch(eq,end)
    test(Z);unless(ne,()=>{test(a.v);branch(le,end)})
    set(reach,1)
   })
  }else{cmp(r);branch(ge,end)}
  add(-r);save(scratch)
 }
 if(isBall){
  // Compare vertical penetration (tmp) with both planar axes. A roof
  // contact must separate vertically, even on a purely vertical jump.
  const side=serial++,under=serial++
  test(reach);branch(ne,side)
  load(Z);minus(a.z);branch(ge,under)
  // A descending chassis can strike the top of an airborne ball.
  // Only resolve a vertical contact if that is the shallowest overlap.
  test(Z);branch(eq,side)
  load(tmp);minus(dx);branch(lt,side)
  load(tmp);minus(dy);branch(lt,side)
  load(a.z);add(-15);save(Z);clamp(Z,0,ceiling);set(FZ,0)
  load(VZ);minus(a.v);branch(le,end);save(rel)
  w(0xe240);save(tmp)
  load(a.v);plus(tmp);save(a.v)
  load(VZ);minus(rel);minus(tmp);save(VZ);clamp(VZ,-36,0)
  for(const [v,u] of [[VX,a.vx],[VY,a.vy]]){
   load(u);w(0xe240);plus(v);save(v);clamp(v,-28,28)
  }
  go(end)
  mark(under)
  load(Z);minus(a.z);branch(le,side)
  load(tmp);minus(dx);branch(lt,side)
  load(tmp);minus(dy);branch(lt,side)
  load(a.z);add(15);save(Z);set(FZ,0)
  cmp(ceiling);unless(le,()=>{
   set(Z,ceiling);set(a.z,ceiling-15);set(a.v,0);set(a.fz,0);set(VZ,0)
   go(end)
  })
  load(a.v);minus(VZ);branch(le,end);save(rel)
  w(0xe240);save(tmp)
  load(a.v);minus(tmp);save(a.v)
  load(VZ);plus(rel);plus(tmp);save(VZ);clamp(VZ,0,36)
  set(dragClock,0)
  // Carry part of the striker's approach into an angled pop.
  for(const [v,u] of [[VX,a.vx],[VY,a.vy]]){
   load(u);w(0xe240);plus(v);save(v);clamp(v,-28,28)
  }
  go(end)
  mark(side)
 }
 load(dx);minus(dy);branch(lt,vertical)
 for(const k of ['x','y']){
  if(k==='y')mark(vertical)
  const r=k==='x'?rx:ry,lo=k==='x'?-716:-208,hi=k==='x'?1036:432
  const v='v'+k,f='f'+k,other=k==='x'?'y':'x'
  const sign=dx+6,apart=serial++
  set(sign,r);load(b[k]);minus(a[k]);unless(ge,()=>set(sign,-r))
  if(isBall){
   test(reach);unless(eq,()=>{
    const negative=serial++,closing=serial++
    test(sign);branch(lt,negative)
    load(a[v]);minus(b[v]);branch(le,end);go(closing)
    mark(negative);load(a[v]);minus(b[v]);branch(ge,end)
    mark(closing)
   })
  }
  // Stop the car at the contact plane. Transfer any unresolvable
  // penetration to the other body when the first is against a rail.
  load(b[k]);minus(sign);save(a[k]);clamp(a[k],lo,hi)
  load(a[k]);plus(sign);save(b[k])
  if(!isBall){clamp(b[k],lo,hi);load(b[k]);minus(sign);save(a[k])}
  set(a[f],0);set(b[f],0)
  load(a[v]);minus(b[v]);save(rel)
  test(sign);unless(lt,()=>{test(rel);branch(le,apart)})
  test(sign);unless(ge,()=>{test(rel);branch(ge,apart)})
  load(rel)
  if(isBall){
   cue(3);set(dragClock,0)
   // On a rising, unboosted low bumper contact, roll the ball up
   // alongside the car instead of immediately belting it downfield.
   const ordinary=serial++
   test(a.fire);branch(ne,ordinary);test(a.spent);branch(ne,ordinary)
   test(Z);branch(ne,ordinary);test(VZ);branch(ne,ordinary)
   load(a.z);cmp(9);branch(gt,ordinary);cmp(1);branch(lt,ordinary)
   load(a.v);cmp(14);branch(lt,ordinary)
   load(a[v]);minus(b[v]);unless(ge,()=>w(0x4440))
   cmp(18);branch(gt,ordinary)
   load(a[v]);save(b[v]);load(a['v'+other]);save(b['v'+other])
   set(VZ,29);go(apart)
   mark(ordinary);load(rel)
   w(0xe240);save(tmp)
   load(a[v]);minus(tmp);save(a[v])
   load(b[v]);plus(rel);plus(tmp);save(b[v]);clamp(b[v],-28,28)
   // Off-centre hits redirect the shot along the tangent.
   load(b[other]);minus(a[other]);save(tmp)
   load(b['v'+other]);plus(tmp);save(b['v'+other]);clamp(b['v'+other],-24,24)
   // A powered bumper lifts a grounded ball. Ordinary rolls stay flat.
   test(a.z);unless(ne,()=>{
    test(Z);unless(ne,()=>{
     test(a.fire);unless(eq,()=>{
      load(rel);unless(ge,()=>w(0x4440))
      cmp(8);unless(lt,()=>set(VZ,18))
     })
    })
   })
   // Catch the lower hemisphere on glancing hits as well. The higher
   // the ball sits above the bumper, the steeper the outgoing shot.
   load(Z);minus(a.z);cmp(7);unless(lt,()=>{
    load(Z);minus(a.z);save(tmp)
    load(rel);unless(ge,()=>w(0x4440))
    w(0xe240);plus(tmp);save(tmp)
    test(a.v);unless(le,()=>{load(tmp);plus(a.v);save(tmp)})
    load(tmp);minus(VZ);unless(le,()=>{load(tmp);save(VZ);clamp(VZ,0,36)})
    go(apart)
   })
   test(a.z);unless(eq,()=>{
    set(VZ,16)
    // Apply the extra vertical impulse only on the nose-facing side.
    const back=serial++
    for(const [polarity,mask] of [[1,k==='x'?8:2],[-1,k==='x'?4:1]]){
     test(sign);unless(polarity>0?lt:ge,()=>{pressed(a.dir,mask);branch(eq,back)})
    }
    for(const [stage,vertical] of [[1,24],[2,34],[-1,-8],[-2,-16]]){
     load(a.pitch);cmp(stage);unless(ne,()=>{
      set(VZ,vertical)
      load(b[v]);w(0xc1fc,Math.abs(stage)===1?7:5,0x323c,8,0x81c1);save(b[v])
     })
    }
    mark(back)
   })
  }else{
   load(a[v]);save(tmp);load(b[v]);save(a[v]);load(tmp);save(b[v])
  }
  mark(apart)
  go(end)
 }
 mark(end)
}
for(let j=1;j<4;j++)active(j,()=>{
 for(let i=0;i<j;i++)contact(roster[i],roster[j],false)
})
roster.forEach((p,i)=>active(i,()=>contact(p,sphere,true)))
// A low impact rolls up the wall. Preserve the along-wall component.
function bank(v,sign){
 const bounce=serial++,done=serial++
 load(Z);cmp(12);branch(gt,bounce)
 load(v);if(sign<0)w(0x4440)
 cmp(4);branch(lt,bounce)
 minus(VZ);unless(le,()=>{plus(VZ);save(VZ);clamp(VZ,0,36)})
 set(v,0);go(done)
 mark(bounce);w(0x4478,v)
 mark(done)
}
corners(sphere,true)
for(const sign of [-1,1]){
 const edge=112+316*sign
 load(Y);cmp(edge);unless(sign>0?le:ge,()=>{set(Y,edge);bank(VY,sign)})
}
for(const [i,p] of players.entries()){
 load(X);cmp(i?-708:1028)
 unless(i?ge:le,()=>{
  const wall=serial++
  load(Y);cmp(-2);branch(lt,wall);cmp(226);branch(gt,wall);load(Z);cmp(108);branch(gt,wall)
  test(training);unless(eq,()=>{
   load(lesson);cmp(6);unless(ne,()=>{cue(5);set(followThrough,resultFrames)})
   test(followThrough);unless(eq,()=>{set(goalHold,1);go('frame')})
   go('kick')
  });inc(p.score,1);clamp(p.score,0,99);set(delay,48);cue(5);go('frame')
  mark(wall);bank(VX,i?-1:1);set(X,i?-708:1028)
 })
}
// A rail can move the ball back into the striker.
roster.forEach((p,i)=>active(i,()=>contact(p,sphere,true)))
// Advance only on actions performed in play. Each new exercise starts
// back at midfield, with room to try again and a stationary ball.
test(lesson);unless(eq,()=>{
 const pass=serial++,stay=serial++
 test(followThrough);branch(ne,stay)
 load(lesson);cmp(1);unless(ne,()=>{
  test(VX);branch(ne,pass);test(VY);branch(ne,pass);go(stay)
 })
 load(lesson);cmp(2);unless(ne,()=>{
  test(p1.v);branch(le,stay);pressed(p1.pad,32);branch(ne,pass);go(stay)
 })
 load(lesson);cmp(3);unless(ne,()=>{test(p1.spent);branch(ne,pass);go(stay)})
 load(lesson);cmp(4);unless(ne,()=>{test(p1.fire);branch(ne,pass);go(stay)})
 load(lesson);cmp(5);branch(ne,stay)
 test(p1.fire);branch(eq,stay);test(p1.surface);branch(ne,stay)
 test(p1.pitch);branch(le,stay);load(p1.z);cmp(40);branch(lt,stay)
 mark(pass);cue(4);set(followThrough,resultFrames)
 mark(stay)
})
go('frame')
// Each precomputed pose is 128 bytes in ROM. Only transfer changed
// poses during blanking. Each player owns one four-tile VRAM slot.
const framePointers=[]
// Update the exposed row and column of the circular name table.
function strip(column){
 // A0 = pitch + 512*lineY + 2*col.
 w(0x41f9);pitchRefs.push(pc);long(0)
 load(lineY);w(0xc0fc,512,0xd1c0)
 load(col);w(0xc0fc,2,0xd1c0,0x3200,0x241,126)
 load(lineY);w(0xc0fc,128,0x240,3968,0x40,0x6000,0x3400)
 if(sdk){
  record(column?0x30000001:0x30000000)
  w(0x2ac8,0x3002,0x8041,0x3ac0);return
 }
 w(0x363c,column?28:40)
 const loop=pc
 // D2 holds the wrapped row and D1 the wrapped column.
 w(0x3002,0x8041,0x33c0);long(ctrl);out(ctrl,3)
 w(0x33d8);long(data)
 if(column)w(0xd0fc,510,0x642,128,0x242,0x6fff)
 else w(0x641,2,0x241,126)
 w(0x51cb,loop-(pc+2))
}
mark('render')
// Window row two is fixed to the screen above the pitch.
test(lesson);unless(eq,()=>{
 const prompt=0x8d0c
 load(lesson);save(prompt)
 cmp(1);unless(ne,()=>{test(p1.manual);unless(eq,()=>set(prompt,8))})
 load(lesson);cmp(5);unless(ne,()=>{
  test(p1.surface);unless(ne,()=>{
   test(p1.z);unless(eq,()=>{
    set(prompt,9)
    pressed(p1.held,1);unless(eq,()=>set(prompt,11))
    test(p1.pitch);unless(le,()=>set(prompt,10))
   })
  })
 })
 test(followThrough);unless(eq,()=>{load(lesson);add(11);save(prompt)})
 load(prompt);minus(lastPrompt);unless(eq,()=>{
  load(prompt);save(lastPrompt)
  vram(0xd090)
  for(let n=1;n<prompts.length;n++){
   load(prompt);cmp(n);unless(ne,()=>{
    prompts[n].forEach((tile,j)=>{
     const action='@#%'.indexOf(instructions[n][j]??' ')
     if(action<0)out(data,tile)
     else{
      load(key(0,action))
      masks.forEach((m,k)=>{cmp(m);unless(ne,()=>out(data,veilLetters[k]))})
     }
    })
   })
  }
 })
})
for(const column of [true,false]){
 const current=column?tx:ty,old=column?oldX:oldY
 load(current);minus(old);unless(eq,()=>{
  load(tx);save(col);load(ty);save(lineY)
  load(current);minus(old);unless(lt,()=>inc(column?col:lineY,column?40:28))
  strip(column);load(current);save(old)
 })
}
mark('poses')
// Write the scoreboard to whichever foreground plane is visible.
test(training);unless(ne,()=>{
 test(overview);unless(eq,()=>vram(0xc098))
 test(overview);unless(ne,()=>vram(0xd098))
 pair(p1.score,true);gap(2)
 test(limit);unless(eq,()=>{
  textLine('TO ');digit(limit,true);gap(4)
 })
 test(limit);unless(ne,()=>{
  test(seconds);unless(ne,()=>textLine('OVERTIME'))
  test(seconds);unless(eq,()=>{
   const minutes=0x8d30,rest=0x8d32
   gap(2)
   load(seconds);w(0xc1fc,1,0x323c,60,0x81c1);save(minutes)
   w(0xc1fc,60,0x4440);plus(seconds);save(rest)
   digit(minutes,true);textLine(':');pair(rest,true)
   gap(2)
  })
 })
 gap(2);pair(p2.score,true)
})
for(const [i,p] of objects.slice(0,4).entries())active(i,()=>{
 load(p.index);minus(p.loaded);unless(eq,()=>{
  load(p.index);save(p.loaded);w(0xc0fc,128) // MULU.W #128,D0
  w(0x41f9);framePointers.push(pc);long(0)
  w(0xd1c0) // ADDA.L D0,A0
  vram((cars+i*4)*32)
  for(let j=0;j<32;j++){if(sdk)w(0x2ad8);else{w(0x23d8);long(data)}}
 })
})
test(overview);unless(ne,()=>{out(ctrl,0x8238);out(ctrl,0x8407);scroll(false)})
test(overview);unless(eq,arenaView)
test(cage);unless(eq,()=>out(ctrl,0x8228))
for(const i of [0,1]){
 const dest=(base)=>vram(base+128+(i?66:0))
 const close=serial++,done=serial++
 test(overview);branch(eq,close);dest(0xc000);go(done)
 mark(close);dest(0xd000);mark(done)
 for(let j=0;j<7;j++){load(gaugeRam+16*i+j*2);write()}
}
vram(0xfc00)
let link=0
function sprite(x,y,z,id,index,last=false,fire=false){
 const big=id===ball
 load(y);if(z)minus(z);add(big?116:120)
 if(fire){test(fire);unless(ne,()=>w(0x7000))}
 write();out(data,(big?0xa00:0x500)|(last?0:++link))
 if(index){load(index);if(big)w(0xc1fc,9);else w(0xe548);add(id);write()}else out(data,id)
 load(x);add(big?116:120);write()
}
// Six fixed links keep the effect chain stable. Hide unused sprites at Y=0.
const countY=0x8c3a,startY=0x8c3c,countDigit=0x8c3e
set(countY,0);set(startY,0);set(countDigit,0)
test(countdown);unless(eq,()=>{
 load(countdown);cmp(startFrames)
 unless(gt,()=>set(startY,1))
 load(countdown);cmp(startFrames);unless(le,()=>{
  set(countY,1);set(countDigit,1)
  for(const n of [1,2]){
   load(countdown);cmp(startFrames+n*beat);unless(le,()=>inc(countDigit,1))
  }
 })
})
set(0x8060,162);set(0x8062,74)
sprite(0x8060,0x8062,0,digits[0],countDigit,false,countY)
for(const [i,id] of startWord.entries()){
 set(0x8060,130+i*16);sprite(0x8060,0x8062,0,id,0,false,startY)
}
const orb=objects[4]
sprite(edgeX,edgeY,0,beacon,0,false,offscreen)
sprite(orb.x,orb.y,orb.lift,ball,orb.size)
// Hidden sprites retain their links to keep the attribute table stable.
// The sprite writer multiplies a frame index by four. 2048 frames
// therefore select the next VDP palette without changing tile indices.
function teamIndex(i){
 set(0x80b4,2048)
 test(sides[i]);unless(eq,()=>inc(0x80b4,2048))
}
function visible(i){
 set(tmp,0);active(i,()=>set(tmp,1))
}
for(const [i,p] of objects.slice(0,4).entries()){
 visible(i)
 teamIndex(i)
 sprite(p.x,p.y,p.lift,cars+i*4,0x80b4,false,tmp)
}
for(const [i,p] of players.entries()){
 set(0x8060,i?212:106);set(0x8062,26)
 // Flash the scoring side during the goal hold.
 visible(1);test(delay);unless(ne,()=>set(tmp,0))
 load(X);cmp(160);unless(i?lt:gt,()=>set(tmp,0))
 teamIndex(i);sprite(0x8060,0x8062,0,marker,0x80b4,false,tmp)
 const o=objects[i]
 visible(i);test(p.fire);unless(ne,()=>set(tmp,0));sprite(o.trail,o.ty,o.lift,jet,0,false,tmp)
}
for(const [i,p] of objects.slice(0,4).entries()){
 visible(i)
 // Human numbers distinguish same-color teammates. Bots use arrows.
 load(p.y);add(-9);save(0x80b0)
 teamIndex(i)
 if(i===0)inc(0x80b4,(playerTags[0]-marker)/4)
 if(i===1){test(vs);unless(eq,()=>inc(0x80b4,(playerTags[1]-marker)/4))}
 sprite(p.x,0x80b0,p.lift,marker,0x80b4,false,tmp)
}
for(const [i,p] of objects.slice(0,4).entries()){visible(i);sprite(p.x,p.y,0,shadow,p.shade,false,tmp)}
sprite(orb.x,orb.y,0,shadow,orb.shade)
if(link!==baseLink||fx!==fxCount)throw Error('Sprite link count')
for(let i=0;i<fxCount*8;i+=4){if(sdk)w(0x2af8,fxTable+i);else{w(0x23f8,fxTable+i);long(data)}}
go('input')
// Title screen. Each pad owns a cursor. Either can edit the shared setup.
mark('drawTitle')
teamPalettes()
function teamPalettes(){
for(const i of [0,1]){
 cmd(0xc0000000+(i+1)*0x200000)
 palette.forEach((x,k)=>{
  if(k===7||k===8){
   paintWord(i,k-6)
  }else if(k===12){
   paintWord(i)
  }else out(data,x)
 })
}
}
function drawCursors(rows,pads=1){
 const selectors=pads===2?[row,secondRow]:[row]
 for(let r=0;r<rows.length;r++){
  const base=0xe000+128*rows[r]
  vram(base+10)
  for(const [i,selector] of selectors.entries()){
   load(selector);cmp(r)
   const blank=serial++,done=serial++
   branch(ne,blank);out(data,captionDigits[i]);go(done);mark(blank);out(data,0);mark(done)
  }
 }
}
function drawValue(y,addr,words){
 vram(0xe000+128*y+44)
 words.forEach((word,j)=>{load(addr);cmp(j);unless(ne,()=>word.forEach(n=>out(data,n)))})
}
function previewCars(spots){
 vram(0xfc00)
 for(const [i,[y,x]] of spots.entries()){
  out(data,128+y*8-4);out(data,0x500+(i?0:1))
  out(data,cars+(i+1)*8192+16+i*4);out(data,128+x*8)
 }
}
const matchValues=[[vs,choices[1]],[sides[0],choices[2]],[sides[1],choices[3]],[colors[0],choices[4]],[colors[1],choices[5]],[rule,ruleNames],[stadium,venueChoices[0]],[music,venueChoices[1]]]
function stamp(x,word){vram(0xe000+14*128+x*2);word.forEach(n=>out(data,n))}
function showFormatMark(){
 drawCursors(formatRows)
 test(duos);unless(ne,()=>{stamp(8,playWord);stamp(26,clearWord)})
 test(duos);unless(eq,()=>{stamp(8,clearWord);stamp(26,playWord)})
 vram(0xfc00);out(data,0);out(data,0)
}
test(menuPage);unless(eq,()=>{
 load(menuPage);cmp(2);unless(ne,()=>{
  drawCursors(matchRows,2)
  vram(0xe000+6*128+32)
  formats.forEach((word,j)=>{load(duos);cmp(j);unless(ne,()=>word.forEach(n=>out(data,n)))})
  matchValues.forEach(([addr,words],r)=>drawValue(matchRows[r],addr,words))
  previewCars([[matchRows[3],31],[matchRows[4],31]])
  go('input')
 })
 showFormatMark()
 go('input')
})
for(const [i,y] of homeRows.entries()){
 load(row);cmp(i);unless(ne,()=>previewCars([[y,10],[y,28]]))
}
go('input')
mark('setup')
function cycle(a,d,n){
 inc(a,d);load(a);cmp(0);unless(ge,()=>set(a,n-1))
 cmp(n);unless(lt,()=>set(a,0))
}
function oppose(source){
 test(duos);unless(ne,()=>{
  load(sides[source]);w(0x4440);add(1);save(sides[1-source])
 })
}
function openRules(){
 set(title,0);set(options,1);out(ctrl,0x8230);out(ctrl,0x8406)
 vram(0xfc00);out(data,0);out(data,0);set(home,5);go('wait')
}
function practice(drills){
 if(drills)set(lesson,1)
 load(duos);save(savedFormat);set(duos,0);set(training,1);go('launch')
}
test(menuPage);unless(eq,()=>{
 load(menuPage);cmp(2);unless(ne,()=>{
  for(const [i,p] of players.entries()){
   const selector=i?secondRow:row
   for(const [mask,d] of [[1,-1],[2,1]]){pressed(p.edge,mask);unless(eq,()=>cycle(selector,d,matchRows.length))}
   for(const [mask,d] of [[4,-1],[8,1]]){
    pressed(p.edge,mask);unless(eq,()=>{
     load(selector);cmp(0);unless(ne,()=>cycle(vs,d,2))
     load(selector);cmp(1);unless(ne,()=>{cycle(sides[0],d,2);oppose(0)})
     load(selector);cmp(2);unless(ne,()=>{cycle(sides[1],d,2);oppose(1)})
     for(const [r,a] of [[3,colors[0]],[4,colors[1]]]){
      load(selector);cmp(r);unless(ne,()=>{
       cycle(a,d,paints.length)
       load(colors[0]);minus(colors[1]);unless(ne,()=>cycle(a,d,paints.length))
      })
     }
     load(selector);cmp(5);unless(ne,()=>cycle(rule,d,limits.length))
     load(selector);cmp(6);unless(ne,()=>{cycle(stadium,d,venueChoices[0].length);set(songPos,0)})
     load(selector);cmp(7);unless(ne,()=>{cycle(music,d,venueChoices[1].length);set(songPos,0)})
    })
   }
   pressed(p.edge,128+64);unless(eq,()=>{
    load(selector);cmp(8);unless(ne,openRules)
    go('launch')
   })
   pressed(p.edge,16);unless(eq,()=>go('showFormat'))
  }
  go('wait')
 })
 for(const [mask,d] of [[4,-1],[8,1]]){
  pressed(p1.edge,mask);unless(eq,()=>{cycle(duos,d,2);oppose(0)})
 }
 pressed(p1.edge,128+64);unless(eq,()=>go('enterMatch'))
 pressed(p1.edge,16);unless(eq,()=>go('showHome'))
 go('wait')
})
for(const [mask,d] of [[1,-1],[2,1]]){pressed(p1.edge,mask);unless(eq,()=>cycle(row,d,homeRows.length))}
pressed(p1.edge,128+64);unless(eq,()=>{
 load(row);cmp(0);unless(ne,()=>go('enterFormat'))
 load(row);cmp(2);unless(ne,()=>practice(true))
 load(row);cmp(1);unless(ne,()=>practice(false))
})
go('wait')
mark('enterFormat');set(menuPage,1);set(row,0);upload(0xe000,formatBytes);go('wait')
mark('enterMatch');set(menuPage,2);set(row,0);set(secondRow,4);upload(0xe000,matchBytes);go('wait')
mark('showHome')
set(menuPage,0);set(row,0);set(secondRow,0);set(title,1);set(options,0)
out(ctrl,0x8238);out(ctrl,0x8407);out(ctrl,0x8144)
upload(0xe000,titleBytes);vram(0xfc00);out(data,0);out(data,0);go('wait')
mark('showFormat')
set(menuPage,1);set(row,0);set(title,1);set(options,0)
out(ctrl,0x8238);out(ctrl,0x8407);out(ctrl,0x8144)
upload(0xe000,formatBytes);vram(0xfc00);out(data,0);out(data,0);go('wait')
mark('showMatch')
set(menuPage,2);set(title,1);set(options,0);set(home,0)
out(ctrl,0x8238);out(ctrl,0x8407);out(ctrl,0x8144)
upload(0xe000,matchBytes);vram(0xfc00);out(data,0);out(data,0);go('wait')
if(!sdk){
 mark('fault')
 w(0x46fc,0x2700,0x3039);long(ctrl)
 out(ctrl,0x8104);out(ctrl,0x8700);cmd(0xc0000000);out(data,0x000e);w(0x60fe)
}
for(const [a,name] of jumps){
 if(!labels.has(name))throw Error(name)
 rom.writeUInt32BE(labels.get(name),a)
}
for(const [a,name] of refs){
 if(!labels.has(name))throw Error(name)
 rom.writeInt16BE(labels.get(name)-a,a)
}
for(const [a,bytes] of uploads){
 rom.writeUInt32BE(pc,a);bytes.copy(rom,pc);pc+=bytes.length
}
for(const ptr of pitchRefs)rom.writeUInt32BE(pc,ptr)
pitchMap.copy(rom,pc);pc+=pitchMap.length
for(const ptr of framePointers)rom.writeUInt32BE(pc,ptr)
const views=Buffer.concat(carFrames)
views.copy(rom,pc);pc+=views.length
if(pc>rom.length)throw Error('ROM overflow')
let sum=0
for(let a=512;a<rom.length;a+=2)sum+=rom.readUInt16BE(a)
rom.writeUInt16BE(sum&65535,398)
mkdirSync('build',{recursive:true})
if(sdk){
 if(stride!==23)throw Error('update SGDK audio decoder')
 mkdirSync('build/sgdk/out',{recursive:true})
 writeFileSync('build/sgdk/game.bin',rom.subarray(gameBase,pc))
 writeFileSync('build/sgdk/game.h',[
  '#define GAME_START '+gameBase,'#define GAME_STEP '+labels.get('step'),
  '#define PAD_ADDRESS '+0xff8d40,'#define PAL_ADDRESS '+(0xff0000+palRegion),
  'static const u8 instruments[] = {'+initFM.flat().join(',')+'};'
 ].join('\n')+'\n')
}
console.log(pc,'bytes used,',tiles.length,'tiles')
export {audioFault,windowGlass,matchVeil,titleMap,seed,layout,sfx,rule,limit,seconds,subsecond,finished,palRegion,followThrough,music,stadium,songPos,lesson,countdown,physicalTile,difficulty,cage,ceiling,gaugeRam,history,fxTable,initial,pitchMap,verticalPan,offscreen,pan,overview,drag,roster,title,row,training,colors,sides,duos,options,key,objects,rom,labels,players,X,Y,Z,VX,VY,VZ,vs,delay,menuPage}
