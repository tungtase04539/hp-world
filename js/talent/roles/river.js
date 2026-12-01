import {createRoleView} from './view.js';
export function mount(container,deps) {
  return createRoleView(container,{...deps,roleId:'river',title:{"vi": "Chủ chuyến đò", "en": "Ferry host"},steps:deps.definition.steps});
}
