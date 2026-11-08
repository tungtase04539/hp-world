import {seatingGroups,umbrellaPhase,furniturePhase,reserveGroups} from './stalls.js';

export const seatingPass={id:5,name:'seating',run(state){
 const groups=seatingGroups(state);
 // A standalone invocation still uses pass 4's umbrella identity and descriptor.
 reserveGroups(state,groups.map(umbrellaPhase).filter(Boolean));
 reserveGroups(state,groups.map(furniturePhase));
}};
