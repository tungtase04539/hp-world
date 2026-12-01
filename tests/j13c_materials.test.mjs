import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../lib/three.module.js';
import {drawChessBoard} from '../js/act3d/textures.js';
import {createBoard3D} from '../js/act3d/board3d.js';
import {createGame} from '../js/act3d/chess-game.js';
import {fakeHost} from './fixtures/j13b_host.mjs';

test('J13c dark square paint gains at least 12% linear luminance without changing light squares',()=>{
  const colours=[],ctx=new Proxy({fillRect(){colours.push(this.fillStyle);}},{get:(o,k)=>k in o?o[k]:()=>{}});
  drawChessBoard(ctx,512);
  const luminance=css=>{const c=new THREE.Color(css);return c.r*.2126+c.g*.7152+c.b*.0722;};
  assert.equal(colours.filter(c=>c==='#E3C48E').length,32);
  assert.ok(luminance(colours[2])/luminance('#7A4A2A')>=1.12);
  assert.ok(luminance(colours[2])<luminance('#E3C48E')*.4,'light/dark squares remain distinct');
});
test('J13c light-square contact shadow is 40% softer, including after moving and lifting',async()=>{
  const game=await createGame(fakeHost({tier:3}).host,{}),board=createBoard3D({tier:3,table:{x:0,z:0,topY:0},now:()=>0});board.bind(game);
  try{
    board.setPieces([{id:'a',kind:'p',side:'light',cell:0},{id:'b',kind:'p',side:'dark',cell:1}]);board.step(500);
    const marks=board.boardGroup.children.find(o=>o.geometry?.attributes.markAlpha?.count===128),alpha=marks.geometry.attributes.markAlpha;
    assert.ok(Math.abs(alpha.getX(1)/alpha.getX(0)-.6)<1e-6);
    board.finishMove('a',2);board.finishMove('b',3);board.updateMarks({});board.step(600);
    assert.ok(Math.abs(alpha.getX(1)/alpha.getX(0)-.6)<1e-6);
    board.select(3);board.step(720);
    assert.ok(alpha.getX(1)<.6,'lifting still attenuates the softened shadow');
  }finally{game.dispose();board.dispose();}
});


test('J13c AO lease restores city lighting on game switch, every exit and lower tiers',async()=>{
  const {createBoardAO}=await import('../js/act3d/board-lighting.js'),{AO}=await import('../js/post.js');
  const original=AO.persp.strength;
  try{
    for(const tier of [0,1,2,3]){
      AO.persp.strength=.73;const lease=createBoardAO(tier);lease.gameChanged('chess');
      assert.equal(AO.persp.strength,tier>=2?.73*.12:.73);
      lease.gameChanged('chess');assert.equal(AO.persp.strength,tier>=2?.73*.12:.73,'do not compound');
      lease.gameChanged('xiangqi');assert.equal(AO.persp.strength,.73);
      lease.gameChanged('chess');lease.dispose();lease.dispose();assert.equal(AO.persp.strength,.73);
    }
    const lease=createBoardAO(3);lease.gameChanged('chess');AO.persp.strength=.5;lease.dispose();assert.equal(AO.persp.strength,.5,'respect a newer external setting');
  }finally{AO.persp.strength=original;}
});


test('J13c loss tint includes the added night light, after all emissive contributions',async()=>{
  const game=await createGame(fakeHost({tier:1}).host,{}),board=createBoard3D({tier:1,table:{x:0,z:0,topY:0}});board.bind(game);
  try{
    const material=game.pieceSet.object3d.children[0].material,shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader);board.mute(1);
    assert.equal(shader.uniforms.boardMute.value,.65);
    const added=shader.fragmentShader.indexOf('totalEmissiveRadiance+=chessNight'),muted=shader.fragmentShader.indexOf('totalEmissiveRadiance=mix');
    assert.ok(added>=0&&muted>added,'loss tint must run after the night rim');
  }finally{game.dispose();board.dispose();}
});

// Evaluate the compiled material's scalar RGB components. This includes the
// material emissive, grain and the side mask, so deleting only the flat shader
// fill is insufficient. PNG/raycast evidence exercises the actual tone mapper.
function nightEmission(material,shader,side,facing,grain=.9){
  const vChessDark=side==='dark'?1:0,chessNight=shader.uniforms.chessNight.value;
  const source=shader.fragmentShader,rimExpression=source.match(/float chessRim=([^;]+);/)[1].replace('max(dot(normal,normalize(vViewPosition)),0.0)',String(facing));
  const smoothstep=(a,b,x)=>{const t=Math.min(Math.max((x-a)/(b-a),0),1);return t*t*(3-2*t);};
  const chessRim=Function('smoothstep','pow','return '+rimExpression)(smoothstep,Math.pow);
  const assignment=source.match(/totalEmissiveRadiance\+=([^;]+);/)[1];
  const scale=source.match(/totalEmissiveRadiance\*=([^;]+);/)?.[1]||'1';
  const evaluate=expression=>Function('vChessDark','chessNight','chessRim','return '+expression)(vChessDark,chessNight,chessRim);
  return ['r','g','b'].map((channel,k)=>{
    const expression=assignment.replace(/vec3\(([^)]+)\)/g,(_,numbers)=>numbers.split(',')[k]);
    return material.emissive[channel]*material.emissiveIntensity*grain*evaluate(scale)+evaluate(expression);
  });
}
const linearRGB=rgb=>rgb.map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
const luma=rgb=>rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
test('J13cF six night silhouettes: dark body on light cells, grazing edge on dark cells, distinct sides',async()=>{
  let factory;
  if(process.env.J13CF_PIECES_BASE){
    const {execFileSync}=await import('node:child_process');
    const source=execFileSync('git',['show',process.env.J13CF_PIECES_BASE+':js/act3d/chess-pieces.js'],{encoding:'utf8'}).replace("'./chess-set-data.js'",JSON.stringify(new URL('../js/act3d/chess-set-data.js',import.meta.url).href));
    factory=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).createPieceSet;
  }else factory=(await import('../js/act3d/chess-pieces.js')).createPieceSet;
  // Fixed night substrates from the reviewed PNG, never derived from the fix:
  // base dark wood (55,45,39), light wood (184,167,136), both board colours.
  const darkWood=linearRGB([55,45,39]),lightWood=linearRGB([184,167,136]);
  const squares={light:luma(linearRGB([147,124,87])),dark:luma(linearRGB([70,40,32]))};
  for(const tier of [1,3]){
    const set=factory({tier});set.setNight(1);
    try{
      for(const [index,kind]of ['p','n','b','r','q','k'].entries())for(const square of ['light','dark']){
        set.setKind(index,kind,'dark');set.setPose(index,square==='light'?.075:0,0,0,0,0,0,1,true);set.commit();
        const mesh=set.object3d.getObjectByName(kind),material=mesh.material,shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader);
        const core=nightEmission(material,shader,'dark',1),edge=nightEmission(material,shader,'dark',0),light=nightEmission(material,shader,'light',1);
        const body=luma(darkWood.map((c,i)=>c+core[i])),rim=luma(darkWood.map((c,i)=>c+edge[i])),other=luma(lightWood.map((c,i)=>c+light[i]));
        const label=`${kind} TIER${tier} ${square}`;
        assert.ok(luma(core)<=.025,label+' dark facing surface must retain its wood colour, including material emissive');
        assert.ok(ratio(other,body)>=2,label+' light/dark body separation');
        assert.ok(ratio(square==='light'?body:rim,squares[square])>=(square==='light'?2:3),label+' body/edge separation from cell');
        assert.ok(luma(nightEmission(material,shader,'dark',.75))-luma(core)<.002,label+' rim must not spill into facing body');
      }
    }finally{set.dispose();}
  }
});
