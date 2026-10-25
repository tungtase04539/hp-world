import {createRoleView} from './view.js';
export function mount(container,deps) {
  return createRoleView(container,{...deps,roleId:'craft',title:{"vi": "Chủ bếp phố", "en": "Neighborhood cook"},steps:deps.definition.steps});
}
