import * as THREE from 'three';
import {itemById,buildItemGeometry} from '../gfx/street/parts.js';
import {SHOP_CART_LOOK_VERSION,SHOP_CART_LOOK} from './shop_cart_data.js';
import {createShopCartMaterials} from './shop_cart_materials.js';

export const SHOP_CART_VIEW_VERSION = 1;
const freeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const child of Object.values(value))freeze(child);Object.freeze(value);
}return value;};
const error=(Ctor,code,detail=code)=>Object.assign(new Ctor(detail),{code});
const plain=value=>value!==null&&typeof value==='object'&&
  (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
function fields(value,keys){
  if(!plain(value))return false;
  const descriptors=Object.getOwnPropertyDescriptors(value),own=Reflect.ownKeys(descriptors);
  return own.length===keys.length&&keys.every(key=>Object.hasOwn(descriptors,key)&&
    descriptors[key].enumerable&&Object.hasOwn(descriptors[key],'value'));
}
function viewSnapshot(value){
  const bad=field=>{throw error(TypeError,'invalid_view','invalid_shop_cart_view:'+field);};
  if(!fields(value,['version','id','kind','type','open','position','yaw']))bad('fields');
  if(value.version!==SHOP_CART_VIEW_VERSION)bad('version');
  for(const field of ['id','type'])if(typeof value[field]!=='string'||!value[field].trim())bad(field);
  if(value.kind!=='cart')bad('kind');
  if(typeof value.open!=='boolean')bad('open');
  if(!fields(value.position,['x','y','z'])||!['x','y','z'].every(key=>Number.isFinite(value.position[key])))bad('position');
  if(!Number.isFinite(value.yaw))bad('yaw');
  return freeze({version:1,id:value.id,kind:'cart',type:value.type,open:value.open,
    position:{x:value.position.x,y:value.position.y,z:value.position.z},yaw:value.yaw});
}
function validTier(tier){
  if(!Number.isInteger(tier)||tier<0||tier>3)throw error(RangeError,'invalid_tier','shop_cart_tier_must_be_integer_0_to_3');
  return tier;
}
const unsupported=type=>({ok:false,code:'unsupported_type',type});
const supported=type=>Object.hasOwn(SHOP_CART_LOOK.mapping,type);
const geometryBytes=geometry=>Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(geometry.index?.array.byteLength??0);
const point=vector=>({x:vector.x,y:vector.y,z:vector.z});

// Local LOD is independent of the street builder's simplification argument.
// Every rebuild starts from a deep copy of every approved source part.
function buildLevel(type,tier,materials){
  const recipe=SHOP_CART_LOOK.tiers[tier],approved=itemById(SHOP_CART_LOOK.mapping[type].itemId);
  const item=structuredClone(approved),groups=new Map(),meshes=[];
  for(const part of item.parts){
    if(part.m==='rubber'&&part.t==='c')part.seg=recipe.wheelSegments;
    const parts=groups.get(part.m)??[];parts.push(part);groups.set(part.m,parts);
  }
  try{
    for(const [token,parts]of groups){
      const geometry=buildItemGeometry({...item,parts},recipe.builderLod);
      try{
        const mesh=new THREE.Mesh(geometry,materials.get(token));
        mesh.name='shop-cart/'+token;meshes.push(mesh);
      }catch(error){geometry.dispose();throw error;}
    }
    return meshes;
  }catch(error){for(const mesh of meshes)mesh.geometry.dispose();throw error;}
}

/** Dormant caller-owned cart. See docs/NX32acc_REPORT.md for DTO/error/lifetime contract. */
export function createShopCart(view,options){
  let current=viewSnapshot(view);
  if(!fields(options,['tier']))throw error(RangeError,'invalid_tier','shop_cart_options_require_tier');
  let tier=validTier(options.tier);
  if(!supported(current.type))return unsupported(current.type);
  if(SHOP_CART_LOOK_VERSION!==1||SHOP_CART_LOOK.viewVersion!==SHOP_CART_VIEW_VERSION)throw error(Error,'look_version');
  const root=new THREE.Group(),owner=createShopCartMaterials();let children=[],disposed=false;
  root.name='shop-cart/'+current.id;
  try{children=buildLevel(current.type,tier,owner.materials);root.add(...children);}
  catch(error){for(const mesh of children)mesh.geometry.dispose();owner.dispose();throw error;}
  const pose=()=>{
    root.position.set(current.position.x,current.position.y,current.position.z);
    root.rotation.set(0,current.yaw,0);root.visible=current.open;
  };
  const live=()=>{if(disposed)throw error(Error,'disposed','shop_cart_disposed');};
  pose();
  return Object.freeze({ok:true,root,
    update(nextView){
      live();const next=viewSnapshot(nextView);
      if(next.id!==current.id)throw error(Error,'identity_change','shop_cart_id_must_not_change');
      if(!supported(next.type))return unsupported(next.type);
      current=next;pose();return {ok:true};
    },
    setTier(nextTier){
      live();validTier(nextTier);if(nextTier===tier)return {ok:true};
      // Build fully before replacing the live level; a failed build keeps it intact.
      const next=buildLevel(current.type,nextTier,owner.materials),previous=children;
      root.add(...next);for(const mesh of previous)root.remove(mesh);
      children=next;tier=nextTier;
      for(const mesh of previous)mesh.geometry.dispose();
      return {ok:true};
    },
    stats(){
      const bounds=new THREE.Box3();let triangles=0,bytes=0;
      for(const mesh of children){
        const geometry=mesh.geometry;geometry.computeBoundingBox();bounds.union(geometry.boundingBox);
        triangles+=(geometry.index?geometry.index.count:geometry.attributes.position.count)/3;bytes+=geometryBytes(geometry);
      }
      const recipe=SHOP_CART_LOOK.tiers[tier],calls=children.length;
      return freeze({version:1,view:current,tier,lod:recipe.lod,builderLod:recipe.builderLod,wheelSegments:recipe.wheelSegments,
        parts:disposed?0:SHOP_CART_LOOK.cart.partCount,disposed,calls,triangles,
        visibleCalls:root.visible?calls:0,visibleTriangles:root.visible?triangles:0,
        bounds:children.length?{min:point(bounds.min),max:point(bounds.max),size:point(bounds.getSize(new THREE.Vector3()))}:null,
        owned:{geometries:children.length,materials:owner.materials.size,textures:0,geometryBytes:bytes}});
    },
    dispose(){
      if(disposed)return;disposed=true;root.removeFromParent();
      for(const mesh of children){root.remove(mesh);mesh.geometry.dispose();}
      children=[];owner.dispose();
    },
  });
}
