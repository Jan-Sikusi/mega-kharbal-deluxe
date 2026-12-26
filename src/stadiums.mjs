import {palette,dusk} from './art.mjs'
// Team accents at 7 through 10 are assigned at launch.
export const stadiums=[
 {name:'SOLAR',sky:dusk,turf:palette},
 {name:'POLAR',sky:[0,0x224,0x446,0x668,0x88a,0x8ac,0xaee,0xcee,0xeee,0xeee,0x224,0x468,0x8ac,0xacc,0xcee,0xcce],
 turf:[0,0x224,0x246,0x468,0x68a,0xaee,0xeee,0,0,0,0,0xcce,0x8ac,0x268,0x224,0x8ce]},
 {name:'RAVE',sky:[0,0x202,0x424,0x646,0x848,0xa4a,0xc6c,0xe8e,0xeee,0xeee,0x402,0x626,0xea6,0xc40,0x44a,0x84e],
 turf:[0,0x202,0x406,0x426,0x84c,0xe8c,0xeee,0,0,0,0,0xcc4,0x84a,0x628,0x604,0x4ae]}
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
