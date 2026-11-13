import {createKmPosts} from '../../js/doson_km.js';
import {loadContentTable} from '../../js/shared/ui_text.js';

export async function buildCell({tier,km=[10,7,1]}) {
  const textTable=await loadContentTable('content/doson_km/text.json');
  const data={posts:km.map((k,i)=>({k,x:.8+i*1.2,z:1.2,yaw:35*Math.PI/180,cell:'preview'}))};
  const layer=await createKmPosts({data,textTable,tier,groundAt:()=>0});
  layer.setResident('preview',true);
  return {...layer,cell:{W:4,D:3,H:1.4},info:layer.stats()};
}
