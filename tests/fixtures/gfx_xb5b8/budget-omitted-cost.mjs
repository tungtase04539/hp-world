import {world} from '../gfx_xb5b3/pavement.mjs';
export function budgetFixture(){
 return {input:{...world({count:1,length:60,hour:null,frontages:false}),poleI:[],spans:[]},
  cells:['0:0'],expectedCells:['0:0'],measure:()=>({complete:true,cells:[]})};
}
