import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { SPEED, ACCEL, wireKindOf, VMODE_KIND, vmodeOf, MODE, SFLAG } from '../../js/shared/constants.js';
import { MoveCheck, MV, MCF } from '../../js/shared/move.js';
import { Validator, createVehicles, vehicleAllowed } from '../src/game/validate.js';

// Regression is the NEW shared keys/wireKindOf import, not the existing speed validator.
const rows=[['ba_gac',11.1,1.4,4],['small_truck',13.89,1.6,12],['container_tractor',13.89,.9,12]];
const evidence=[];
for(const[kind,speed,accel,mode]of rows)for(const factor of [1,1.15,1.5])test(`G5b real speed authority ${kind} ${factor}x wire ${mode}`,()=>{
  assert.equal(SPEED[kind],speed);assert.equal(ACCEL[kind],accel);
  assert.equal(VMODE_KIND[mode],wireKindOf(kind));
  const state=MODE.MOTO | ((wireKindOf(kind)==='car'?SFLAG.CARGO:0)<<3);
  assert.equal(vmodeOf(state),mode);
  const holders=createVehicles(),session={vehicleRef:0},world={};
  assert.ok(vehicleAllowed(holders,world,session,mode,301,1_000_000));
  const mc=new MoveCheck(),v=new Validator();v.extraFlags=MCF.SKIP_SURFACE;
  mc.reset(0,0,mode,1_000_000,false);v.reset(0,0,mode,1_000_000,false);
  let first=null,accepted=0;
  for(let i=1;i<=600;i++){
    const at=i*100, x=speed*factor*at/1000;
    const pure=mc.check(at&65535,x,0,mode,1_000_000+at,MCF.VEHICLE_OK|MCF.SKIP_SURFACE);
    const real={...v.onState(at&65535,x,0,mode,1_000_000+at,true)};
    assert.equal(real.violation,pure);assert.equal(real.accepted,pure===MV.OK);
    if(pure===MV.OK)accepted++;
    else {first={atMs:at,pure,real,dist:mc.lastDist,limit:mc.lastLimit};break;}
  }
  if(factor<1.5){assert.equal(first,null,JSON.stringify(first));assert.equal(accepted,600);}
  else {assert.ok(first);assert.equal(first.pure,MV.SPEED);assert.equal(first.real.violation,MV.SPEED);assert.ok(first.atMs<=1200);}
  evidence.push({kind,speed,accel,wireKind:wireKindOf(kind),mode,factor,accepted,first});
  if(process.env.G5B_EVIDENCE)writeFileSync(process.env.G5B_EVIDENCE+'/speed_authority.json',JSON.stringify(evidence,null,2)+'\n');
});
