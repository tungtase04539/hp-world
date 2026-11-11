import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createDb} from '../../server/src/db/db.js';
import {migrate} from '../../server/src/db/migrate.js';
import {createInteriors} from '../../server/src/game/interiors.js';
import {v2InteriorPlaces,interiorPlaces,ROOM_CAPACITY} from '../../js/shared/interior.js';

// Pinned G8 place limits. No attachment or renderer is needed by this test.
const tables={shops:{places:[{id:'front',maxLevel:4},{id:'stall',maxLevel:3}],
  passiveByLevel:[60000,120000,200000,300000]}};
const lotId='lot.k1.nx53a_front',location='shop4:'+lotId;
const oracle=JSON.parse(fs.readFileSync(new URL('./fixtures/nx53a/navigation.json',import.meta.url),'utf8'));
const frozen=value=>!value||typeof value!=='object'||Object.isFrozen(value)&&Object.values(value).every(frozen);
const bit=L=>1<<(L-1),active=(n,L)=>!!(n.activeMask&bit(L));
const idOrder=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;

// Independent convex-polygon oracle: D3 corner/size -> centred yaw, inflated
// in the rectangle's own axes. Segment clipping catches between-sample hits.
function polygon(r){
  const a=r.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=r.w/2+.3,v=r.d/2+.3;
  return [[-u,-v],[u,-v],[u,v],[-u,v]].map(([x,z])=>[r.x+r.w/2+c*x+s*z,r.z+r.d/2-s*x+c*z]);
}
const cross=([x,z],[u,v])=>x*v-z*u;
const minus=([x,z],[u,v])=>[x-u,z-v];
function contains(poly,p){return poly.every((a,i)=>cross(minus(poly[(i+1)%4],a),minus([p.x,p.z],a))>1e-9);}
function cuts(poly,a,b){
  let lo=0,hi=1;
  for(let i=0;i<4;i++){
    const edge=minus(poly[(i+1)%4],poly[i]),origin=cross(edge,minus([a.x,a.z],poly[i]));
    const delta=cross(edge,minus([b.x,b.z],[a.x,a.z]));
    if(Math.abs(delta)<1e-12){if(origin<=1e-9)return false;}
    else if(delta>0)lo=Math.max(lo,(1e-9-origin)/delta);
    else hi=Math.min(hi,(1e-9-origin)/delta);
  }
  return hi-lo>1e-9;
}
const inBounds=(s,p)=>p.x>=-1.7-1e-9&&p.x<=s.room.W-.3+1e-9&&p.z>=.3-1e-9&&p.z<=s.room.D-.3+1e-9;
function referenceGraph(s,spacing){
  const levels=s.levels.map(l=>({...l,polys:l.solids.map(polygon)})),top=levels[3],entry=top.points.find(p=>p.act==='enter');
  const nodes=[entry,...top.points.filter(p=>p.id!==entry.id).sort(idOrder),...top.seats.toSorted(idOrder)].map((p,n)=>{
    const kind=n===0?'entry':top.points.includes(p)?'point':'seat';
    return {n,id:p.id,kind,x:p.x,y:p.y,z:p.z,yaw:p.yaw,
      activeMask:levels.reduce((m,l,i)=>m|((kind==='seat'?l.seats:l.points).some(v=>v.id===p.id)?bit(i+1):0),0),who:p.who};
  });
  for(let row=0;row*spacing<=s.room.D+1e-9;row++)for(let col=0;-2+col*spacing<=s.room.W+1e-9;col++){
    const p={x:-2+col*spacing,z:row*spacing};
    const activeMask=levels.reduce((m,l,i)=>m|(inBounds(s,p)&&!l.polys.some(poly=>contains(poly,p))?bit(i+1):0),0);
    if(activeMask)nodes.push({n:nodes.length,id:`grid:${row}:${col}`,kind:'lattice',...p,y:0,yaw:0,activeMask,who:undefined});
  }
  if(nodes.length>384)return {nodes,ok:false,missing:[]};
  const neighbours=levels.map((l,L)=>nodes.map((a,i)=>{
    if(!active(a,L+1))return [];
    return nodes.filter((b,j)=>{
      if(i===j||!active(b,L+1)||Math.hypot(a.x-b.x,a.z-b.z)>spacing*Math.SQRT2+1e-9)return false;
      if(a.kind==='lattice'&&b.kind==='lattice'&&(Math.abs(a.x-b.x)>spacing+1e-9||Math.abs(a.z-b.z)>spacing+1e-9))return false;
      if(!inBounds(s,a)||!inBounds(s,b))return false;
      return l.polys.every(poly=>(a.kind!=='lattice'&&contains(poly,a))||(b.kind!=='lattice'&&contains(poly,b))||!cuts(poly,a,b));
    }).map(n=>n.n);
  }));
  const missing=neighbours.map((ns,L)=>{
    const seen=new Set([0]),q=[0];for(const a of q)for(const b of ns[a])if(!seen.has(b)){seen.add(b);q.push(b);}
    return nodes.filter(n=>n.kind!=='lattice'&&active(n,L+1)&&!seen.has(n.n)).map(n=>n.id);
  });
  return {nodes,neighbours,missing,ok:missing.every(a=>a.length===0)};
}
function route(graph,room,start,goal,isHolder=false){
  const prev=new Map([[start,null]]),queue=[start];
  for(const n of queue){
    if(n===goal)break;
    for(const m of graph.shop4Neighbours(room,n)){
      const node=room.nodes[m];
      if(prev.has(m)||!graph.selectable(node,{isHolder})||node.kind==='seat'&&m!==goal)continue;
      prev.set(m,n);queue.push(m);
    }
  }
  assert.ok(prev.has(goal),`selectable route ${start}->${goal}`);
  const path=[];for(let n=goal;n!==start;n=prev.get(n))path.unshift(n);return path;
}

test('shop4 authority joins the authored D3 entry before importing the future graph',async t=>{
  const db=await createDb({driver:'pglite',pgliteDir:'memory'});
  try{
    await migrate(db);
    const owner=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const visitor=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    await db.query("INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,'front','k1')",[lotId]);
    await db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,
      claim_serial,acquired_day,last_open_day,open,data)
      VALUES($1,'front',$2,'rent',0,'nx53a:front',1,'2026-11-10','2026-11-10',true,$3)`,
      [lotId,owner,{shopType:'banh_da_cua'}]);
    let time=Date.parse('2026-11-10T12:00:00Z');
    const positions=new Map(),options={db,now:()=>time,position:async id=>positions.get(id)??{x:12,z:34,at:time},
      v2Enabled:true,lotDoor:()=>({x:12,z:34}),shopTables:tables};
    const svc=createInteriors(options);
    const joined=await svc.command(visitor,{action:'join',location});
    assert.deepEqual(joined.people.find(p=>p.account_id===visitor).pose,
      {x:-1.2,y:0,z:3.5,yaw:90,node:0,seatId:null},
      'real shop4 join must decode the D3 entry; legacy base stores x=2,z=7 without pose');
    // This import must remain AFTER the real behavioral assertion above.
    const graph=await import('../../js/shared/shop4_room.js');
    assert.equal(graph.SHOP4_ROOM_VERSION,1);
    assert.deepEqual(await db.one('SELECT x,z,cell FROM game.interior_presence WHERE account_id=$1',[visitor]),
      {x:0,z:0,cell:0});
    const account=async()=> (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
    const move=(id,n,service=svc)=>service.command(id,{action:'move',...graph.encodeNode(n),cell:0});
    const walk=async(id,target,{isHolder=false,service=svc}={})=>{
      let snap=await service.command(id,{action:'poll'}),room=graph.shop4RoomContract(snap.shopKit.shopType,snap.shopKit.level);
      for(const n of route(graph,room,snap.people.find(p=>p.account_id===id).pose.node,target,isHolder))snap=await move(id,n,service);
      return snap;
    };
    const level=async n=>db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,$2) ON CONFLICT(account_id) DO UPDATE SET level=$2',[owner,n]);

    await t.test('ten types x L1-4: independent smallest-spacing, nodes, masks, every edge and anchor reachability',()=>{
      const expected={banh_da_cua:[.5,316],nem_hai_san:[.6,288],banh_mi:[.5,150],tra_da:[.5,165],
        ca_phe:[.6,244],sua_xe:[.6,161],chup_anh:[.5,237],tap_hoa:[.75,114],sap_cho:[.5,134],quan_ao:[.5,230]};
      for(const [type,s]of Object.entries(oracle.shops)){
        const trials=[.5,.6,.75,1].map(spacing=>({spacing,...referenceGraph(s,spacing)}));
        const best=trials.find(v=>v.ok);assert.ok(best,type);
        assert.deepEqual([best.spacing,best.nodes.length],expected[type],type);
        const rooms=[1,2,3,4].map(L=>graph.shop4RoomContract(type,L));
        for(const room of rooms){
          const L=room.level;assert.ok(frozen(room));assert.equal(room.version,1);assert.equal(room.entry,0);
          assert.equal(room,graph.shop4RoomContract(type,L));assert.equal(room.nodes,rooms[0].nodes);
          assert.deepEqual(room.nodes,best.nodes,`${type} L${L}: stable ordinals/active masks`);
          assert.equal(room.spacing,best.spacing);assert.ok(room.nodes.length<=384);
          assert.equal(room.nodes.filter(n=>n.id==='entry').length,1);
          for(const n of room.nodes){
            assert.deepEqual(graph.shop4Neighbours(room,n.n),best.neighbours[L-1][n.n],`${type} L${L} edges from ${n.id}`);
            const cell=graph.encodeNode(n.n);assert.equal(graph.decodeCell(cell.x,cell.z),n.n);
          }
          const anchors=room.nodes.filter(n=>n.kind!=='lattice'&&active(n,L));
          assert.equal(anchors.length,s.levels[L-1].points.length+s.levels[L-1].seats.length);
        }
        t.diagnostic(`${type} spacing=${best.spacing} nodes=${best.nodes.length} anchors=${rooms.map(r=>r.nodes.filter(n=>n.kind!=='lattice'&&active(n,r.level)).length).join('/')} reachable=all`);
      }
      for(let n=0;n<384;n++){const {x,z}=graph.encodeNode(n);assert.equal(graph.decodeCell(x,z),n);}
      for(const bad of [-1,384,.5,NaN,Infinity,'1',null,undefined])assert.throws(()=>graph.encodeNode(bad),TypeError);
      for(const [x,z]of [[-1,0],[24,0],[0,-1],[0,16],[.5,1],[1,.5],['1',0],[0,NaN],[Infinity,0]])assert.throws(()=>graph.decodeCell(x,z),TypeError);
      for(const type of ['tiem_anh','unknown','constructor',null])assert.throws(()=>graph.shop4RoomContract(type,1),TypeError);
      for(const L of [0,5,1.1,'1',NaN])assert.throws(()=>graph.shop4RoomContract('banh_da_cua',L),TypeError);
      assert.throws(()=>graph.shop4Neighbours({},0),TypeError);
      for(const n of [-1,384,.5,'0','__proto__','sort',null])assert.deepEqual(graph.shop4Neighbours(graph.shop4RoomContract('banh_mi',1),n),[]);
    });

    await t.test('who is a selection policy; geometric traversal includes restricted stations',()=>{
      for(const [who,guest,holder]of [[undefined,true,true],['customer',true,true],['player',true,true],
        ['owner',false,true],['owner|helper',false,true],['helper|apprentice',false,false],
        ['helper',false,false],['apprentice',false,false],['customer|player',true,true],['homeowner',false,false]]){
        assert.equal(graph.selectable({who},{isHolder:false}),guest,String(who));
        assert.equal(graph.selectable({who},{isHolder:true}),holder,String(who));
      }
      const room=graph.shop4RoomContract('banh_da_cua',1),pot=room.nodes.find(n=>n.id==='pot');
      assert.ok(graph.shop4Neighbours(room,pot.n).length>0);
      assert.equal(graph.selectable(pot,{isHolder:false}),false);
      assert.equal(graph.selectable(pot,{isHolder:true}),true);
    });

    await t.test('rotated minimum-corner solids, diagonal corner sweeps and open apron boundaries',()=>{
      const retail=graph.shop4RoomContract('tap_hoa',4);
      const above=retail.nodes.find(n=>n.id==='grid:3:15');
      assert.ok(above);assert.deepEqual([above.x,above.z,above.activeMask],[9.25,2.25,15]);
      assert.equal(retail.nodes.some(n=>n.id==='grid:4:15'),false,'rotated cooler blocks its inflated footprint');
      const photo=graph.shop4RoomContract('chup_anh',1);
      const a=photo.nodes.find(n=>n.id==='grid:2:15'),b=photo.nodes.find(n=>n.id==='grid:3:14');
      assert.ok(a&&b);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<photo.spacing*Math.SQRT2+1e-9);
      assert.equal(graph.shop4Neighbours(photo,a.n).includes(b.n),false,'diagonal must not cut a solid corner between samples');
      const apron=graph.shop4RoomContract('banh_mi',1),left=apron.nodes.find(n=>n.kind==='lattice'&&n.x===-.5&&n.z===3.5);
      const right=apron.nodes.find(n=>n.kind==='lattice'&&n.x===0&&n.z===3.5);
      assert.ok(left&&right);assert.ok(graph.shop4Neighbours(apron,left.n).includes(right.n),'x=0 is an open apron/room seam');
      assert.ok(apron.nodes.filter(n=>n.kind==='lattice').every(n=>n.x>=-1.7&&n.x<=7.7&&n.z>=.3&&n.z<=4.7));
    });

    await t.test('no allowed spacing may drop unreachable anchors or exceed the ordinal capacity',()=>{
      const script=`import {registerHooks} from 'node:module';
        import assert from 'node:assert/strict';
        const source=new URL('./tests/v2/fixtures/nx53a/no_go_data.mjs',import.meta.url).href;
        registerHooks({resolve(spec,ctx,next){return /shop4_(food|service|retail)_data\\.js$/.test(spec)?{url:source,shortCircuit:true}:next(spec,ctx);}});
        const graph=await import('./js/shared/shop4_room.js');
        for(const type of ['blocked','oversized']){
          assert.throws(()=>graph.shop4RoomContract(type,1),error=>{
            assert.match(error.message,/shop4_room_no_go/);
            assert.deepEqual([...new Set(error.diagnostics.map(d=>d.spacing))],[.5,.6,.75,1]);
            for(const d of error.diagnostics){assert.equal(d.shopType,type);assert.ok([1,2,3,4].includes(d.level));assert.ok(d.nodes>0);
              if(type==='blocked'){assert.equal(d.reason,'unreachable_anchors');assert.ok(d.missing.some(n=>n.id==='trap'));}
              else{assert.equal(d.reason,'node_limit');assert.ok(d.nodes>384);}}
            return true;
          });
        }
        console.log('NO_GO_DIAGNOSTICS_OK');`;
      const child=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
      assert.equal(child.status,0,child.stderr);assert.match(child.stdout,/NO_GO_DIAGNOSTICS_OK/);
    });

    await t.test('DTO snapshots and place fields are additive; metres never replace transport cells',async()=>{
      assert.deepEqual(Object.keys(joined).sort(),['items','phone','roomId','location','shard','cell','people','capacity','club','shopKit'].sort());
      assert.deepEqual(joined.shopKit,{version:1,shopType:'banh_da_cua',designType:'banh_da_cua',level:1,spacing:.5});
      assert.deepEqual(await svc.presence(db,visitor),await db.one(`SELECT p.*,r.location,r.shard,r.capacity
        FROM game.interior_presence p JOIN game.interior_rooms r ON r.id=p.room_id WHERE p.account_id=$1`,[visitor]));
      const room=graph.shop4RoomContract('banh_da_cua',1),destination=room.nodes.find(n=>n.id==='q1');
      const moved=await walk(visitor,destination.n),person=moved.people.find(p=>p.account_id===visitor);
      assert.deepEqual(person.pose,{x:1,y:0,z:4.7,yaw:180,node:destination.n,seatId:null});
      assert.deepEqual({x:person.x,z:person.z,cell:person.cell},{...graph.encodeNode(destination.n),cell:0});
      const rows=[{id:lotId,kind:'front',zone:'k1'},{id:'lot.k3.nx53a_stall',kind:'stall',zone:'cho_sat'}];
      const allTables={shops:{...tables.shops,lots:rows,types:[{id:'banh_da_cua',name:{vi:'Bánh đa cua',en:'Crab noodles'}}]},
        places:{zones:[{id:'K1',name:{vi:'Trung tâm',en:'Centre'}},{id:'K3',name:{vi:'Chợ',en:'Market'}}]}};
      const places=v2InteriorPlaces(allTables,{holders:rows.map(r=>({id:r.id,holder:owner,open:true,shopType:'banh_da_cua'})),lotDoor:()=>({x:12,z:34})});
      assert.equal(places.length,2);
      for(const [i,p]of places.entries())assert.deepEqual(p,{id:'shop4:'+rows[i].id,lotId:rows[i].id,kind:'shop4',
        lotKind:rows[i].kind,kitMaxLevel:i===0?4:3,shopType:'banh_da_cua',label:'Bánh đa cua',name:{vi:'Bánh đa cua',en:'Crab noodles'},
        zone:rows[i].zone,zoneName:allTables.places.zones[i].name,x:12,z:34,wallX:12,wallZ:34,yaw:0,area:384,variant:0});
      const legacy=interiorPlaces().find(p=>p.kind==='shop');positions.set(visitor,{x:legacy.x,z:legacy.z,at:time});
      const old=await svc.command(visitor,{action:'join',location:legacy.id});
      assert.equal(Object.hasOwn(old,'shopKit'),false);assert.ok(old.people.every(p=>!Object.hasOwn(p,'pose')));
      assert.deepEqual(await db.one('SELECT x,z,cell FROM game.interior_presence WHERE account_id=$1',[visitor]),{x:2,z:7,cell:0});
      positions.delete(visitor);
      const rejoined=await svc.command(visitor,{action:'join',location});
      assert.equal(rejoined.people.find(p=>p.account_id===visitor).pose.node,0);
      assert.deepEqual(await db.one('SELECT x,z,cell FROM game.interior_presence WHERE account_id=$1',[visitor]),{x:0,z:0,cell:0});
      const lazy=createInteriors({...options,shopTables:undefined});
      assert.equal((await lazy.command(visitor,{action:'poll'})).shopKit.level,1);
    });

    await t.test('shop4 move rejects malformed, absent, inactive, illegal edges and visitor owner-only stations',async()=>{
      await svc.command(visitor,{action:'leave'});await svc.command(visitor,{action:'join',location});
      const room=graph.shop4RoomContract('banh_da_cua',1);
      for(const packet of [{x:.5,z:0,cell:0},{x:0,z:.5,cell:0},{x:-1,z:0,cell:0},{x:24,z:0,cell:0},
        {x:0,z:16,cell:0},{x:0,z:-1,cell:0},{x:0,z:0,cell:1},{x:0,z:0,cell:.5},{x:'0',z:0,cell:0}]){
        await assert.rejects(svc.command(visitor,{action:'move',...packet}),/bad_move/);
      }
      for(const extra of [{version:1},{pose:{x:0,y:0,z:0}},{level:4}]){
        await assert.rejects(svc.command(visitor,{action:'move',x:0,z:0,cell:0,...extra}),/bad_request/);
        await assert.rejects(svc.command(visitor,{action:'join',location,...extra}),/bad_request/);
      }
      await assert.rejects(move(visitor,383),/bad_move/);
      const inactive=room.nodes.find(n=>!active(n,1));assert.ok(inactive);await assert.rejects(move(visitor,inactive.n),/bad_move/);
      const far=room.nodes.find(n=>active(n,1)&&graph.selectable(n,{})&&!graph.shop4Neighbours(room,0).includes(n.n)&&n.n!==0);
      assert.ok(far);await assert.rejects(move(visitor,far.n),/bad_move/);
      const pot=room.nodes.find(n=>n.id==='pot'),nearPot=graph.shop4Neighbours(room,pot.n).find(n=>room.nodes[n].kind==='lattice');
      await walk(visitor,nearPot);await assert.rejects(move(visitor,pot.n),/bad_move/);
      await svc.command(owner,{action:'join',location});await walk(owner,nearPot,{isHolder:true});
      const entered=await move(owner,pot.n);assert.equal(entered.people.find(p=>p.account_id===owner).pose.node,pot.n);
      const prep=room.nodes.find(n=>n.id==='prep'),nearPrep=graph.shop4Neighbours(room,prep.n).find(n=>room.nodes[n].kind==='lattice');
      await walk(owner,nearPrep,{isHolder:true});await assert.rejects(move(owner,prep.n),/bad_move/);
      await svc.command(owner,{action:'leave'});
    });

    await t.test('an actual connected storage-row crossing bypasses the legacy storage-distance test',async()=>{
      await svc.command(visitor,{action:'leave'});
      await db.query('UPDATE v2_shop4_holders SET data=$2 WHERE lot_id=$1',[lotId,{shopType:'banh_mi'}]);
      const room=graph.shop4RoomContract('banh_mi',1);assert.ok(graph.shop4Neighbours(room,23).includes(24));
      await svc.command(visitor,{action:'join',location});
      await walk(visitor,23);const moved=await move(visitor,24);
      assert.equal(moved.people.find(p=>p.account_id===visitor).pose.node,24);
      assert.deepEqual(await db.one('SELECT x,z,cell FROM game.interior_presence WHERE account_id=$1',[visitor]),{x:0,z:1,cell:0});
      t.diagnostic('actual banh_mi encoded-row edge=23->24 cells={x:23,z:0}->{x:0,z:1}');
      await svc.command(visitor,{action:'leave'});
      await db.query('UPDATE v2_shop4_holders SET data=$2 WHERE lot_id=$1',[lotId,{shopType:'banh_da_cua'}]);
      await svc.command(visitor,{action:'join',location});
    });

    await t.test('holder-owned L1->L4 upgrades, visitor independence, stall cap and inactive reset on poll/rejoin',async()=>{
      await db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,4)',[visitor]);
      for(const L of [1,2,3,4]){
        await level(L);const resolved=await svc.resolve(db,location),snap=await svc.command(visitor,{action:'poll'});
        assert.equal(resolved.holderId,owner);assert.equal(resolved.lotKind,'front');assert.equal(resolved.level,L);assert.equal(snap.shopKit.level,L);
      }
      const room4=graph.shop4RoomContract('banh_da_cua',4),newSeat=room4.nodes.find(n=>n.kind==='seat'&&active(n,4)&&!active(n,1));
      const up=await walk(visitor,newSeat.n);assert.equal(up.people.find(p=>p.account_id===visitor).pose.seatId,newSeat.id);
      await level(1);const down=await svc.command(visitor,{action:'poll'});
      assert.equal(down.people.find(p=>p.account_id===visitor).pose.node,0);
      assert.deepEqual(await db.one('SELECT x,z,cell FROM game.interior_presence WHERE account_id=$1',[visitor]),{x:0,z:0,cell:0});
      await level(4);await walk(visitor,newSeat.n);await level(1);
      assert.equal((await svc.command(visitor,{action:'join',location})).people.find(p=>p.account_id===visitor).pose.node,0);
      await level(4);await svc.command(owner,{action:'join',location});await walk(owner,newSeat.n,{isHolder:true});await level(1);
      const other=await svc.command(visitor,{action:'poll'});assert.equal(other.people.find(p=>p.account_id===owner).pose.node,0);
      assert.deepEqual(await db.one('SELECT x,z FROM game.interior_presence WHERE account_id=$1',[owner]),graph.encodeNode(newSeat.n));
      assert.equal((await svc.command(owner,{action:'poll'})).people.find(p=>p.account_id===owner).pose.node,0);
      await svc.command(owner,{action:'leave'});
      const stallId='lot.k3.nx53a_stall';
      await db.query("INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,'stall','cho_sat')",[stallId]);
      await db.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,
        acquired_day,last_open_day,open,data) VALUES($1,'stall',$2,'rent',0,'nx53a:stall',1,'2026-11-10','2026-11-10',true,$3)`,
        [stallId,owner,{shopType:'sua_xe'}]);
      await level(4);const stall=await svc.command(visitor,{action:'join',location:'shop4:'+stallId});
      assert.equal(stall.shopKit.level,3);assert.equal((await svc.resolve(db,'shop4:'+stallId)).level,3);
      const photo=await account();
      await db.query(`UPDATE v2_shop4_holders SET account_id=$2,data=$3 WHERE lot_id=$1`,[stallId,photo,{shopType:'chup_anh'}]);
      const missingAccountLevel=await svc.command(visitor,{action:'poll'});
      assert.equal(missingAccountLevel.shopKit.level,1);assert.equal(missingAccountLevel.shopKit.designType,'tiem_anh');
      await svc.command(visitor,{action:'join',location});await level(1);
    });

    await t.test('all forty real joins retain the exact DTO entry, snapshot level and design alias',async()=>{
      await svc.command(visitor,{action:'leave'});
      for(const [type,s]of Object.entries(oracle.shops))for(const L of [1,2,3,4]){
        await level(L);await db.query('UPDATE v2_shop4_holders SET data=$2 WHERE lot_id=$1',[lotId,{shopType:type}]);
        const snap=await svc.command(visitor,{action:'join',location}),room=graph.shop4RoomContract(type,L);
        const p=snap.people.find(p=>p.account_id===visitor),entry=s.levels[L-1].points.find(p=>p.act==='enter');
        assert.deepEqual(snap.shopKit,{version:1,shopType:type,designType:s.designType,level:L,spacing:room.spacing});
        assert.deepEqual(p.pose,{x:entry.x,y:entry.y,z:entry.z,yaw:entry.yaw,node:0,seatId:null});
        assert.deepEqual({x:p.x,z:p.z,cell:p.cell},{x:0,z:0,cell:0});
        await svc.command(visitor,{action:'leave'});
      }
      await level(1);await db.query('UPDATE v2_shop4_holders SET data=$2 WHERE lot_id=$1',[lotId,{shopType:'banh_da_cua'}]);
    });

    await t.test('shop4 preserves shared capacity, shards and lease expiry',async()=>{
      const ids=[];for(let i=0;i<ROOM_CAPACITY+1;i++)ids.push(await account());
      const joined=await Promise.all(ids.map(id=>svc.command(id,{action:'join',location})));
      assert.equal(joined[0].roomId,joined[ROOM_CAPACITY-1].roomId);
      assert.notEqual(joined[0].roomId,joined[ROOM_CAPACITY].roomId);
      assert.equal(joined[ROOM_CAPACITY-1].people.length,ROOM_CAPACITY);
      for(const result of joined){assert.equal(result.capacity,ROOM_CAPACITY);assert.equal(result.shopKit.level,1);}
      time+=15001;
      await assert.rejects(svc.command(ids[0],{action:'poll'}),/not_in_room/);
      const back=await svc.command(ids[0],{action:'join',location});assert.equal(back.people.length,1);
      assert.equal(back.people[0].pose.node,0);await svc.command(ids[0],{action:'leave'});
    });

    await t.test('two simultaneous seat contenders: one winner, same-room live occupancy and expiration/leave release',async()=>{
      await level(1);await svc.command(visitor,{action:'leave'});
      const a=await account(),b=await account(),trace=[];
      const tracedDb={...db,tx:fn=>db.tx(q=>fn(Object.fromEntries(['query','one','exec'].map(method=>[method,(sql,args)=>{
        trace.push({method,sql,args});return q[method](sql,args);
      }]))))};
      const locked=createInteriors({...options,db:tracedDb});
      for(const id of [a,b])await locked.command(id,{action:'join',location});
      const room=graph.shop4RoomContract('banh_da_cua',1),seat=room.nodes.find(n=>n.id==='t1.s1');
      const approach=graph.shop4Neighbours(room,seat.n).find(n=>room.nodes[n].kind==='lattice');
      for(const id of [a,b])await walk(id,approach,{service:locked});
      trace.length=0;
      const results=await Promise.allSettled([move(a,seat.n,locked),move(b,seat.n,locked)]);
      assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);
      assert.match(results.find(r=>r.status==='rejected').reason.message,/seat_occupied/);
      assert.equal((await db.one('SELECT count(*)::int AS n FROM game.interior_presence WHERE x=$1 AND z=$2 AND expires_at>$3',
        [...Object.values(graph.encodeNode(seat.n)),new Date(time)])).n,1);
      const locks=trace.flatMap((r,i)=>r.sql.includes('pg_advisory_xact_lock')?[i]:[]);assert.equal(locks.length,2);
      for(const i of locks){
        assert.deepEqual(trace[i].args,['interior:'+location]);
        const next=trace.slice(i+1).find(r=>r.sql.includes('account_id<>$2'));assert.ok(next);
        assert.match(next.sql,/room_id=\$1/);assert.match(next.sql,/expires_at>\$5/);
      }
      const winner=results[0].status==='fulfilled'?a:b,loser=winner===a?b:a;
      const won=results.find(r=>r.status==='fulfilled').value.people.find(p=>p.account_id===winner);
      assert.deepEqual(won.pose,{x:4.38,y:.28,z:3.98,yaw:0,node:seat.n,seatId:'t1.s1'});
      await locked.command(winner,{action:'leave'});await move(loser,seat.n,locked);
      await locked.command(winner,{action:'join',location});await walk(winner,approach,{service:locked});
      // Equality is expired; no global cleanup or local seat map is involved.
      await db.query('UPDATE game.interior_presence SET expires_at=$2 WHERE account_id=$1',[loser,new Date(time)]);
      const expired=await locked.command(winner,{action:'poll'});assert.ok(!expired.people.some(p=>p.account_id===loser));
      assert.ok(await db.one('SELECT 1 FROM game.interior_presence WHERE account_id=$1',[loser]));
      await move(winner,seat.n,locked);
      for(const id of [a,b])await locked.command(id,{action:'leave'});
      await svc.command(visitor,{action:'join',location});
      // Identical encoded seats in another shard do not conflict.
      const shard=await db.one(`INSERT INTO game.interior_rooms(location,shard,capacity) VALUES($1,1,$2)
        ON CONFLICT(location,shard) DO UPDATE SET capacity=EXCLUDED.capacity RETURNING id`,[location,ROOM_CAPACITY]);
      const distant=await account(),cell=graph.encodeNode(seat.n);
      await db.query('INSERT INTO game.interior_presence(account_id,room_id,x,z,expires_at) VALUES($1,$2,$3,$4,$5)',[distant,shard.id,cell.x,cell.z,new Date(time+15000)]);
      await walk(visitor,approach);await move(visitor,seat.n);await svc.command(visitor,{action:'leave'});
      await db.query('DELETE FROM game.interior_presence WHERE account_id=$1',[distant]);
    });

    await t.test('closed and unusable level zero fail closed; v2 flag keeps non-shop protocol unchanged',async()=>{
      await svc.command(visitor,{action:'join',location});
      await db.query('UPDATE v2_shop4_holders SET open=false WHERE lot_id=$1',[lotId]);
      await assert.rejects(svc.command(visitor,{action:'poll'}),/location_closed/);
      await assert.rejects(svc.command(owner,{action:'join',location}),/unknown_location/);
      await db.query('UPDATE v2_shop4_holders SET open=true WHERE lot_id=$1',[lotId]);
      const closedTables={shops:{...tables.shops,places:[{id:'front',maxLevel:0},{id:'stall',maxLevel:0}]}};
      const closed=createInteriors({...options,shopTables:closedTables});
      await assert.rejects(closed.command(visitor,{action:'poll'}),/location_closed/);
      await assert.rejects(closed.command(owner,{action:'join',location}),/location_closed/);
      const off=createInteriors({...options,v2Enabled:false});
      assert.equal(await off.resolve(db,location),undefined);
      await assert.rejects(off.command(owner,{action:'join',location}),/unknown_location/);
      const old=interiorPlaces().find(p=>p.kind==='mall');positions.set(visitor,{x:old.x,z:old.z,at:time});
      const legacy=await off.command(visitor,{action:'join',location:old.id});assert.equal(Object.hasOwn(legacy,'shopKit'),false);
      assert.ok(legacy.people.every(p=>!Object.hasOwn(p,'pose')));await off.command(visitor,{action:'leave'});positions.delete(visitor);
    });

    await t.test('import/create/non-shop resolve never reads content/v2; graph is deterministic without browser globals',()=>{
      const script=`import fs from 'node:fs';
        const read=fs.readFileSync;let blocked=0;
        fs.readFileSync=function(file,...args){if(String(file).replaceAll('\\\\','/').includes('/content/v2/')){blocked++;throw Error('content_read');}return read.call(this,file,...args);};
        delete globalThis.document;delete globalThis.window;
        const {createInteriors}=await import('./server/src/game/interiors.js');
        const {interiorPlaces}=await import('./js/shared/interior.js');
        const legacy=interiorPlaces()[0];
        for(const v2Enabled of [false,true]){const svc=createInteriors({v2Enabled});if((await svc.resolve({},legacy.id)).id!==legacy.id)throw Error('legacy resolve');}
        const g=await import('./js/shared/shop4_room.js');
        console.log(JSON.stringify({blocked,room:g.shop4RoomContract('tap_hoa',4)}));`;
      const child=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
      assert.equal(child.status,0,child.stderr);const out=JSON.parse(child.stdout);
      assert.equal(out.blocked,0);assert.deepEqual(out.room,JSON.parse(JSON.stringify(graph.shop4RoomContract('tap_hoa',4))));
    });
  }finally{await db.close();}
});
