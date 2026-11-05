import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fitRouteBounds, worldToScreen} from '../js/map2/core.js';

const points = [[-6,91],[-170,95],[-155,-110],[-120,-80]];
const padding = {top:140, right:80, bottom:111, left:80};

test('portrait route fits every bend and both endpoints above the measured sheet', () => {
  const width=388, height=298, fit=fitRouteBounds(points,width,height,padding);
  assert.ok(fit);
  for(const [x,z] of points){
    const [sx,sy]=worldToScreen(x,z,fit.center.x,fit.center.z,width/fit.metres,Math.PI,true);
    assert.ok(sx+width/2>=padding.left-1e-8 && sx+width/2<=width-padding.right+1e-8);
    assert.ok(sy+height/2>=padding.top-1e-8 && sy+height/2<=height-padding.bottom+1e-8);
  }
  const taller=fitRouteBounds(points,width,height,{...padding,bottom:130});
  assert.ok(taller.metres>fit.metres,'a taller sheet reserves more bottom padding');
  assert.ok(taller.center.z>fit.center.z,'route moves up as the sheet grows');
});

test('route fit handles wide routes and single points; hidden or covered canvases defer', () => {
  const fit=fitRouteBounds([[-500,0],[500,0]],960,540,{left:60,right:100,top:80,bottom:180});
  assert.ok(Math.abs(fit.metres-1200)<1e-8);
  assert.ok(Math.abs(fit.center.x-25)<1e-8);
  assert.equal(fitRouteBounds([[1,2]],390,640).metres,90);
  for(const [w,h,p] of [[0,540,{}],[390,0,{}],[390,200,{top:110,bottom:100}]])
    assert.equal(fitRouteBounds(points,w,h,p),null);
  assert.equal(fitRouteBounds([],390,640),null);
});

test('production portrait fit uses cached canvas size and live sheet height; desktop stays put', () => {
  const source=fs.readFileSync(new URL('../js/map2/index.js',import.meta.url),'utf8');
  const start=source.indexOf('function fitDestination('),end=source.indexOf('\nexport function ',start+1);
  assert.ok(start>=0);
  let portrait=true,canvasHeight=298;
  const state={open:true,route:{points},metres:420,center:{x:0,z:0},big:{closest:()=>portrait?{}:null}};
  const calls=[];
  const context=vm.createContext({state,$:()=>({}),mapGeometry:{get:()=>({width:388,height:canvasHeight})},sheetHeight:87,
    fitRouteBounds:(...args)=>{calls.push(args);return fitRouteBounds(...args);}});
  vm.runInContext(source.slice(start,end)+';this.fit=fitDestination',context);
  context.fit();
  assert.equal(calls.at(-1)[3].bottom,87+24,'bottom padding includes the actual sheet and marker clearance');
  assert.ok(calls.at(-1)[3].top>=132,'search and filter band stays clear');
  const first=state.metres;context.sheetHeight=105;context.fit();assert.ok(state.metres>first);
  const count=calls.length,center=state.center;portrait=false;context.fit();
  assert.equal(calls.length,count);assert.equal(state.center,center);
  portrait=true;state.open=false;context.fit();assert.equal(calls.length,count,'boot does not query the route provider');
  assert.match(source,/createMapGeometry\(\(\)=>\{fitDestination\(\);drawLarge\(\);\}\)/);
  assert.match(source,/sheetHeight=height;[^\n]*fitDestination\(\);drawLarge\(\)/);
});

test('layer panel scrolls within the space above the same measured bottom sheet', () => {
  const css=fs.readFileSync(new URL('../css/map2.css',import.meta.url),'utf8');
  const rule=css.match(/#phone #map2 #map2LayerPanel\{([^}]+)\}/)?.[1];
  assert.ok(rule);
  assert.match(rule,/max-height:[^;]*100% - var\(--map2-sheet-height,0px\) - var\(--map2-layer-top\) - 8px/);
  assert.match(rule,/box-sizing:border-box/);
  assert.match(rule,/overflow:auto/);
  assert.match(rule,/overscroll-behavior:contain/);
  const searchStack=Number(css.match(/#phone #map2Top\{z-index:(\d+)/)[1]);
  assert.ok(Number(rule.match(/z-index:(\d+)/)[1])>searchStack,'key remains readable when it opens over search');
});
