import {createRoleView} from './view.js';
export function mount(container,deps) {
  return createRoleView(container,{...deps,roleId:'social',title:{"vi": "Người đứng ra", "en": "Community host"},steps:deps.definition.steps});
}
