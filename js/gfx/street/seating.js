// Inactive pass 5. Seat slots are descriptors for a future consumer, never NPCs.
import {quanGroupsSteps,reserveGroupSteps,refreshAccountingSteps} from './stalls.js';
import {createCheckpoint,drain} from './slices.js';
export const seatingPass={id:5,name:'seating',run(state){return drain(seatingPass.steps(state));},*steps(state,cp=createCheckpoint()){
 for(const group of yield* quanGroupsSteps(state,cp))yield* reserveGroupSteps(state,group,5,cp);
 yield* refreshAccountingSteps(state,cp);
}};
