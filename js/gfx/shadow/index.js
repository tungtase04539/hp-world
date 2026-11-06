import { cascadeLayout } from './csm.js';
import { createShadowCache } from './cache.js';
import { collectContactCasters, createContactShadows } from './contact.js';

/** Install before warm-up; XB4H owns composition of the returned patch. No
 * game module imports this entry. Lower profiles allocate no map resources. */
export function installShadows({renderer,scene,sun,camera,profile,propsLists,world,registerWarm}={}) {
  const layout=cascadeLayout(profile),cache=createShadowCache({renderer,scene,sun,camera,profile,layout});
  const contact=createContactShadows({profile,casters:layout.contact?collectContactCasters({scene,propsLists,world}):undefined});
  if(contact.mesh)scene.add(contact.mesh);
  const removeWarm=contact.mesh&&registerWarm?registerWarm({id:'xb4b.contact.'+layout.profile,material:contact.mesh.material,targets:['scene'],profiles:[layout.profile]}):null;
  return {layout,cache,contact,patches:[cache.patch],update(frame){cache.update(frame);contact.update(frame);},
    info:()=>({layout,cache:cache.info(),contact:contact.info()}),dispose(){removeWarm?.();contact.dispose();cache.dispose();}};
}
