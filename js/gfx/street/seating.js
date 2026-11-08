// Inactive pass 5. Seat slots are descriptors for a future consumer, never NPCs.
import {quanGroups,reserveGroup,refreshAccounting} from './stalls.js';
export const seatingPass={id:5,name:'seating',run(state){
 for(const group of quanGroups(state))reserveGroup(state,group,5);
 refreshAccounting(state);
}};
