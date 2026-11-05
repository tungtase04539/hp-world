import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fitRouteBounds, worldToScreen} from '../js/map2/core.js';

const points = [[-6,91],[-170,95],[-155,-110],[-120,-80]];
const padding = {top:140, right:80, bottom:111, left:80};
const source=fs.readFileSync(new URL('../js/map2/index.js',import.meta.url),'utf8');

function portraitFit() {
  const start=source.indexOf('function fitDestination('),end=source.indexOf('\nexport function ',start+1);
  assert.ok(start>=0);
  let portrait=true,width=388,height=298;
  const state={open:true,route:{points},metres:420,center:{x:0,z:0},big:{closest:()=>portrait?{}:null}};
  const calls=[];
  const context=vm.createContext({state,$:()=>({}),mapGeometry:{get:()=>({width,height})},sheetHeight:87,
    fitRouteBounds:(...args)=>{calls.push(args);return fitRouteBounds(...args);}});
  vm.runInContext(source.slice(start,end)+';this.fit=fitDestination',context);
  return {state,calls,context,resize(w,h){width=w;height=h;},desktop(){portrait=false;}};
}

function project(pts, state, width, height) {
  return pts.map(([x,z])=>{
    const [sx,sy]=worldToScreen(x,z,state.center.x,state.center.z,width/state.metres,Math.PI,true);
    return [sx+width/2,sy+height/2];
  });
}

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
  const {state,calls,context,resize,desktop}=portraitFit();
  resize(388,440);
  context.fit();
  assert.equal(calls.at(-1)[0].length,points.length,'roomy canvases fit every bend');
  assert.equal(calls.at(-1)[3].bottom,87+24,'bottom padding includes the actual sheet and marker clearance');
  assert.equal(calls.at(-1)[3].top,140,'roomy canvases reserve the full search and filter band');
  const first=state.metres;context.sheetHeight=105;context.fit();assert.ok(state.metres>first);
  const count=calls.length,center=state.center;desktop();context.fit();
  assert.equal(calls.length,count);assert.equal(state.center,center);
  const closed=portraitFit();closed.state.open=false;closed.context.fit();
  assert.equal(closed.calls.length,0,'boot does not query the route provider');
  assert.match(source,/createMapGeometry\(\(\)=>\{fitDestination\(\);drawLarge\(\);\}\)/);
  assert.match(source,/sheetHeight=height;[^\n]*fitDestination\(\);drawLarge\(\)/);
});

test('half-phone route spans at least 40% of the canvas above the sheet instead of a stub', () => {
  const {state,calls,context,resize}=portraitFit();
  for(const height of [230,298,316]){
    resize(388,height);context.fit();
    const actualPadding=calls.at(-1)[3];
    assert.equal(actualPadding.top,Math.min(140,.35*height));
    assert.equal(actualPadding.bottom,Math.min(87+24,.4*height));
    assert.equal(calls.at(-1)[0].length,2,'under 120px, focus on player and destination');
    const projected=project(points,state,388,height),ys=projected.map(p=>p[1]);
    const usable=height-87,span=Math.max(...ys)-Math.min(...ys);
    assert.ok(span>=.4*usable,`${height}px canvas: route spans ${span}px of ${usable}px usable`);
    for(const [x,y] of [projected[0],projected.at(-1)]){
      assert.ok(x>=80-1e-8&&x<=388-80+1e-8,'both endpoints fit horizontally');
      assert.ok(y>=actualPadding.top-1e-8&&y<=height-actualPadding.bottom+1e-8,'both endpoints fit vertically');
      assert.ok(y<height-87,'endpoints remain above the actual sheet');
    }
  }
  state.route.points=[[1,2],[1,2]];context.fit();
  assert.equal(state.metres,90,'endpoint fallback retains the minimum map extent');
  resize(0,0);const previous=state.center;context.fit();assert.equal(state.center,previous);
});

test('desktop layers temporarily shrink the place sheet and restore it on close', () => {
  const start=source.indexOf('function toggleLayerPanel('),end=source.indexOf('\nfunction ',start+1);
  assert.ok(start>=0,'the production layer toggle is testable without booting the world');
  const classes=new Set(['expanded']);
  const sheet={classList:{contains:key=>classes.has(key),toggle(key,value){value?classes.add(key):classes.delete(key);}}};
  const panel={hidden:true};const attributes={};
  const ids={map2Sheet:sheet,map2LayerPanel:panel,map2LayerButton:{setAttribute:(key,value)=>{attributes.button=value;}},
    map2SheetHandle:{setAttribute:(key,value)=>{attributes.handle=value;}}};
  let desktop=true;
  const context=vm.createContext({state:{big:{closest:()=>desktop?{}:null}},$:id=>ids[id]});
  vm.runInContext(source.slice(start,end)+';this.toggle=toggleLayerPanel',context);
  context.toggle();assert.equal(panel.hidden,false);assert.equal(classes.has('expanded'),false);
  assert.equal(attributes.button,'true');assert.equal(attributes.handle,'false');
  context.toggle();assert.equal(panel.hidden,true);assert.equal(classes.has('expanded'),true);
  assert.equal(attributes.button,'false');assert.equal(attributes.handle,'true');
  classes.clear();context.toggle();context.toggle();assert.equal(classes.has('expanded'),false,'a collapsed sheet stays collapsed');
  desktop=false;classes.add('expanded');context.toggle();assert.equal(classes.has('expanded'),true,'phone sheet state is preserved');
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

test('layer panel keeps >=190px usable height and hides scale/status while open', () => {
  const css=fs.readFileSync(new URL('../css/map2.css',import.meta.url),'utf8');
  assert.match(css,/max-height:max\(190px,calc\(100% - var\(--map2-sheet-height,0px\) - var\(--map2-layer-top\) - 8px\)\)/);
  assert.match(css,/#map2:has\(#map2LayerPanel:not\(\[hidden\]\)\) :is\(#map2Scale,#map2Status\)\{visibility:hidden\}/);
});
