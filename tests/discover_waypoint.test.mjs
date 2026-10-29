import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../lib/three.module.js';
import {worldWaypoint,shouldShowExperienceSign} from '../js/discover_actions.js';

test('actual discovery renderer follows the quest, then the map route, without a competing POI arrow',async()=>{
 const nodes=new Map();
 const element=tag=>({tagName:tag,hidden:false,dataset:{},style:{},children:[],classList:{toggle(){}},append(...items){this.children.push(...items);for(const item of items)if(item.id)nodes.set(item.id,item);},getContext:()=>new Proxy({}, {get:()=>()=>{}})});
 const body=element('body'),document={body,documentElement:{lang:'vi'},createElement:element,addEventListener(){},getElementById:id=>id==='phone'?{hidden:true}:nodes.get(id)};
 let frame,now=300,destination=null;
 const source=readFileSync(new URL('../js/discover.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'');
 const dependencies={document,window:{addEventListener(){}},localStorage:{getItem:()=>null},THREE,performance:{now:()=>now},fetch:async()=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../content/discover/spots.json',import.meta.url),'utf8'))}),on:(_name,fn)=>{frame=fn;},addInteraction(){},setExperienceSpots(){},openExperienceLayer(){},getMapInfo:()=>({destination}),openPhone(){},notify(){},greetNearby(){},openJobExperience(){},worldWaypoint,shouldShowExperienceSign};
 const init=new Function('deps',`const {${Object.keys(dependencies).join(',')}}=deps;\n${source}\nreturn initDiscover;`)(dependencies);
 const camera=new THREE.PerspectiveCamera(60,1,.1,1000);camera.position.set(0,8,40);camera.lookAt(0,4,0);camera.updateMatrixWorld();
 const quest={x:0,z:0,label:'Linh · điểm hẹn'},game={scene:new THREE.Scene(),pState:{pos:{x:0,z:20}},surfaceY:()=>0,camera,hudObjectiveTarget:quest};
 await init(game);frame();
 const overlay=nodes.get('experienceSigns'),waypoint=overlay.children.find(n=>n.className.includes('trackedWaypoint'));
 assert.equal(waypoint.hidden,false);assert.equal(waypoint.textContent,'↑ '+quest.label);
 assert.deepEqual([waypoint.dataset.targetX,waypoint.dataset.targetZ],['0','0']);
 assert.ok(overlay.children.filter(n=>n!==waypoint).every(n=>n.hidden));
 destination={x:4,z:-3,label:'Chợ Sắt'};now+=300;frame();
 assert.equal(waypoint.textContent,'↑ '+destination.label);assert.deepEqual([waypoint.dataset.targetX,waypoint.dataset.targetZ],['4','-3']);
 assert.equal(game.experience.icons.count,1);
 destination=null;game.hudObjectiveTarget=null;now+=300;frame();
 assert.equal(waypoint.hidden,true);assert.equal(game.experience.icons.count,0);
 assert.equal(waypoint.dataset.targetX,undefined);
});
