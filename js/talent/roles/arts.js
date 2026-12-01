import {createRoleView} from './view.js';
export function mount(container,deps) {
  return createRoleView(container,{...deps,roleId:'arts',title:{"vi": "Chủ sân khấu nhỏ", "en": "Street stage host"},steps:deps.definition.steps});
}
