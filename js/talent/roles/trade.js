import {createRoleView} from './view.js';
export function mount(container,deps) {
  return createRoleView(container,{...deps,roleId:'trade',title:{"vi": "Chủ hai quán", "en": "Two-counter owner"},steps:deps.definition.steps});
}
