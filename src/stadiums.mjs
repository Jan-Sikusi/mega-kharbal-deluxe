import {palette,dusk} from './art.mjs'
// Team accents at 7 through 10 are assigned at launch.
export const stadiums=[
 {name:'SOLAR',sky:dusk,turf:palette},
 {name:'POLAR',sky:[0,0x200,0x420,0x640,0x862,0xa82,0xca4,0xec6,0xeea,0xeee,0x402,0x826,0xcea,0x8e8,0xeca,0xeae],
 turf:[0,0x200,0x420,0x642,0x864,0xca6,0xeee,0,0,0,0,0xea4,0xc86,0x440,0x802,0x8ec]},
 {name:'RAVE',sky:[0,0x202,0x402,0x604,0x806,0xa08,0xc0c,0xc2e,0xe8e,0xeee,0x400,0x842,0xeec,0xe64,0x6ce,0xc6e],
 turf:[0,0x202,0x404,0x626,0xa48,0xe8c,0xeee,0,0,0,0,0xee4,0xc6e,0x604,0xa04,0x4ce]}
]
// Six by four tiles, with foreshortening built into the crest.
export function crest(style){
 const data=Buffer.alloc(24*32)
 for(let y=0;y<32;y++)for(let x=0;x<48;x++){
  const u=x-23.5,v=(y-15.5)*1.55,r=Math.hypot(u,v)
  let color=r>23?3:r>21?5:r>19?1:2
  if(style===0){
   if(r<18&&Math.abs(v%5)>1)color=v<0?15:11
   if(r<17&&v<-7)color=6
  }else if(style===1){
   const t=Math.atan2(v,u),arm=Math.abs(Math.sin(t*3))*r
   if(r<18&&(arm<1.6||Math.abs(arm-Math.abs(r-11))<1.3&&r<12))color=r<7?6:11
  }else{
   const a=Math.abs(u+v*.38)
   if(Math.abs(v)<16&&a<8&&Math.abs(v+u*.6)<16&&((v<1&&u<3)||(v>=1&&u>-3)))color=v<0?6:15
  }
  data[((y>>3)*6+(x>>3))*32+(y&7)*4+((x&7)>>1)]|=color<<(x%2?0:4)
 }
 return data
}
