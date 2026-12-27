#include <genesis.h>
#include "game.h"

// The generated routines follow a private register convention. Only this
// bridge needs to know which callee-saved registers the emitter uses.
extern u32 runFrame(u32 entry);
asm(".text\n"
    "runFrame:\n"
    "movea.l 4(%sp),%a0\n"
    "movem.l %d2-%d3/%a4-%a5,-(%sp)\n"
    "jsr (%a0)\n"
    "movem.l (%sp)+,%d2-%d3/%a4-%a5\n"
    "rts\n");

static void playPacket(u16 kind, const u8 *source)
{
    if (kind == 2) {
        for (u16 i=0; i<3; ++i) PSG_write(source[i]);
        return;
    }
    if (kind) {
        for (u16 i=0; i<11; ++i) PSG_write(source[i]);
    } else PSG_reset();
    Z80_requestBus(TRUE);
    if (kind) {
        for (u16 i=11; i<23; i+=2) YM2612_writeReg(0, source[i], source[i+1]);
    } else {
        for (u16 i=0; i<3; ++i) YM2612_writeReg(0, 0x28, i);
    }
    Z80_releaseBus();
}

// A row or column can cross one edge of the circular 64x32 plane.
static void strip(u16 column, const u16 *source, u16 offset)
{
    u16 gathered[29];
    u16 length=column ? 29 : 41;
    u16 step=column ? 128 : 2;
    u16 mask=column ? 0xf80 : 0x7e;
    u16 first=column ? 32-((offset>>7)&31) : 64-((offset>>1)&63);
    if (column) {
        for (u16 i=0; i<29; ++i) gathered[i]=source[i*256];
        source=gathered;
    }
    offset=0xe000|(offset&0xfff);
    if (first<length) {
        DMA_doCPUCopy(DMA_VRAM,(void*)source,offset,first,step);
        source+=first;
        length-=first;
        offset&=~mask;
    }
    DMA_doCPUCopy(DMA_VRAM,(void*)source,offset,length,step);
    if (column) VDP_setAutoInc(2);
}

// Records contain an end pointer, a command and zero or more words.
// Large resources remain in ROM and are referenced by address.
static void present(u32 end)
{
    u32 cursor=0xff9004;
    while (cursor<end) {
        u32 *record=(u32*)cursor;
        u32 next=record[0], cmd=record[1];
        u16 *words=(u16*)(record+2);
        if (next<cursor+8 || next>end || end>0xffa000) SYS_die("Frame list overflow");
        switch (cmd>>28) {
            case 1:
                DMA_doDma(DMA_VRAM,(void*)record[2],(u16)cmd,words[2],2);
                break;
            case 2:
                playPacket((u16)cmd,cmd==0x20000000 ? NULL : (const u8*)record[2]);
                break;
            case 3:
                strip((u16)cmd,(const u16*)record[2],words[2]);
                break;
            case 8: {
                u16 reg=(cmd>>8)&31;
                if (reg==1) VDP_setEnable((cmd&64)!=0);
                else if (VDP_getReg(reg)!=(u8)cmd) VDP_setReg(reg,(u8)cmd);
                break;
            }
            default:
                if (next>cursor+8) DMA_doCPUCopyDirect(cmd,words,(next-cursor-8)/2,-1);
        }
        cursor=next;
    }
}

int main(bool hardReset)
{
    VDP_setEnable(FALSE);
    VDP_setScreenHeight224();
    VDP_setScreenWidth320();
    VDP_setPlaneSize(64,32,FALSE);
    VDP_setHScrollTableAddress(0x9c00);
    VDP_setWindowAddress(0xd000);
    VDP_setBGAAddress(0xe000);
    VDP_setBGBAddress(0xe000);
    VDP_setSpriteListAddress(0xfc00);
    VDP_setWindowOff();
    VDP_setBackgroundColor(0);
    VDP_setAutoInc(2);
    PSG_reset();
    Z80_requestBus(TRUE);
    for (u16 i=0; i<sizeof(instruments); i+=2)
        YM2612_writeReg(0,instruments[i],instruments[i+1]);
    Z80_releaseBus();
    // Only clear the reserved game region, including on a soft reset.
    memset((void*)0xff8000,0,0x1000);
    *(vu16*)PAL_ADDRESS=IS_PAL_SYSTEM ? 64 : 0;
    present(runFrame(GAME_START));
    while (TRUE) {
        vu16 *pads=(vu16*)PAD_ADDRESS;
        pads[0]=JOY_readJoypad(JOY_1)&255;
        pads[1]=JOY_readJoypad(JOY_2)&255;
        u32 end=runFrame(GAME_STEP);
        SYS_doVBlankProcess();
        present(end);
    }
}
