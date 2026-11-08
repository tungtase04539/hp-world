import {kerbGroups,reserveGroups} from './stalls.js';

// Pure, inactive producer. Composition and renderer ownership belong to XB5b8/6.
export const kerbPass={id:4,name:'kerb',run(state){
 reserveGroups(state,kerbGroups(state));
}};
