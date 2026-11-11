// Owner: NX92. G0c discovers this adapter after its V2 enabled gate.
import {createFoodProofs} from '../food_proofs.js';
export function register(app,ctx){
 if(ctx?.enabled===false)return;
 app.provide('foodProofs',createFoodProofs({app}));
}
