import {createRoleView} from './view.js';
export function mount(container,deps) {
  return createRoleView(container,{...deps,roleId:'heritage',title:{"vi": "Người dẫn phố", "en": "Neighborhood guide"},steps:deps.definition.steps});
}
