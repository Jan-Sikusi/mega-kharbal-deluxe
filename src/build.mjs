import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const root=process.argv.slice(2).find(x=>x!=='--verify')||process.env.GDK
if(!root||!fs.existsSync(path.join(root,'md.ld')))throw Error('Provide the SGDK 2.11 directory as the first argument or set GDK.')
const sdk=path.resolve(root).replaceAll('\\','/')
const bin=sdk+'/bin/'
const run=(program,...args)=>execFileSync(program,args,{stdio:'inherit',windowsHide:true})
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
run(process.execPath,'src/engine.mjs','--sgdk')
process.chdir('build/sgdk')
const header=Buffer.alloc(256,32)
header.write('SEGA MEGA DRIVE ',0)
header.write('(C)JAN SIKUSI 26',16)
for(const i of [32,80])header.write('MEGA KHARBAL DELUXE',i)
header.write('GM 00000000-00',128)
header.write('J',144)
header.write('JUE',240)
;[0,0x1fffff,0xe0ff0000,0xe0ffffff].forEach((x,i)=>header.writeUInt32BE(x,160+i*4))
header.fill(0,178,188)
fs.writeFileSync('out/rom_head.bin',header)
// Keep the game state and command buffer between SGDK globals and its heap.
const link=fs.readFileSync(sdk+'/md.ld','utf8').replace(/_bend\s*=\s*\.\s*;/,'_bend = ABSOLUTE(0xE0FFA000);')
assert(link.includes('_bend = ABSOLUTE'))
fs.writeFileSync('out/game.ld',link+`
ASSERT(ADDR(.bss) + SIZEOF(.bss) <= 0xE0FF8000, "SGDK globals overlap game RAM")
ASSERT(LOADADDR(.data) + SIZEOF(.data) <= 0x20000, "SGDK overlaps game section")
SECTIONS { .game 0x20000 : { KEEP(*(.game)) } > rom }
`)
const opts=['-m68000','-B'+bin,'-I'+sdk+'/inc','-I'+sdk+'/res','-I.','-O2','-fno-builtin','-ffunction-sections','-fdata-sections','-c']
const asm=[...opts,'-x','assembler-with-cpp','-Wa,--register-prefix-optional,--bitwise-or']
run(bin+'gcc',...asm,sdk+'/src/boot/sega.s','-o','out/sega.o')
run(bin+'gcc',...asm,'../../src/sgdk/game.s','-o','out/game.o')
run(bin+'gcc',...opts,'../../src/sgdk/main.c','-o','out/main.o')
run(bin+'ld','-n','-T','out/game.ld','out/sega.o','out/main.o','out/game.o',sdk+'/lib/libmd.a',sdk+'/lib/libgcc.a','-o','out/rom.out','--gc-sections')
run(bin+'objcopy','-O','binary','--pad-to','0x200000','out/rom.out','out/game.bin')
const b=fs.readFileSync('out/game.bin')
assert.equal(b.length,0x200000)
assert.equal(b.readUInt32BE(4),512)
assert.equal(b.readUInt32BE(420),b.length-1)
const section=fs.readFileSync('game.bin')
assert.ok(section.equals(b.subarray(0x20000,0x20000+section.length)))
let sum=0
for(let i=512;i<b.length;i+=2)sum+=b.readUInt16BE(i)
b.writeUInt16BE(sum&65535,398)
fs.writeFileSync('../mega-kharbal-deluxe.bin',b)
console.log('Built build/mega-kharbal-deluxe.bin')
if(process.argv.includes('--verify')){
 const release=fs.readFileSync('../../Mega KharBal Deluxe/Mega KharBal Deluxe.bin')
 assert.ok(b.equals(release),'Release ROM differs from the SGDK build')
 console.log('Release ROM matches the SGDK build byte for byte')
}
