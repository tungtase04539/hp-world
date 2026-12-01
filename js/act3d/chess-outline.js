import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
const cache=new WeakMap();
function silhouetteGeometry(body){
  if(cache.has(body))return cache.get(body);
  const geometry=body.clone(),p=body.attributes.position,n=body.attributes.normal,sums=new Map(),keys=[];
  for(let i=0;i<p.count;i++){
    const key=Math.round(p.getX(i)*1e6)+','+Math.round(p.getY(i)*1e6)+','+Math.round(p.getZ(i)*1e6);keys.push(key);
    let sum=sums.get(key);if(!sum){sum=new THREE.Vector3();sums.set(key,sum);}sum.x+=n.getX(i);sum.y+=n.getY(i);sum.z+=n.getZ(i);
  }
  for(const sum of sums.values())sum.normalize();
  const normals=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const sum=sums.get(keys[i]);normals[i*3]=sum.x;normals[i*3+1]=sum.y;normals[i*3+2]=sum.z;}
  geometry.setAttribute('outlineNormal',new THREE.BufferAttribute(normals,3));
  // The hull needs only position and welded normals. Index the shared corners
  // so this additional pass does not shade each triangle's duplicate vertices.
  for(const name of Object.keys(geometry.attributes))if(name!=='position'&&name!=='outlineNormal')geometry.deleteAttribute(name);
  const indexed=mergeVertices(geometry,1e-6);geometry.dispose();cache.set(body,indexed);return indexed;
}
export function createChessOutlines(bodies,night,{darkOnly=false,pixels=1.5}={}){
  const viewport={value:new THREE.Vector2(1,1)},pixelWidth={value:pixels};
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,depthTest:false,depthWrite:false});material.color.setRGB(.286,.195,.117);
  material.onBeforeCompile=shader=>{
    shader.uniforms.outlineViewport=viewport;shader.uniforms.outlinePixels=pixelWidth;shader.uniforms.chessNight=night;
    shader.vertexShader='attribute vec3 outlineNormal; uniform vec2 outlineViewport; uniform float outlinePixels; uniform float chessNight; varying float vChessDark;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvChessDark=1.0-step(.15,dot(instanceColor,vec3(.2126,.7152,.0722)));');
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec3 outlineView=mat3(modelViewMatrix)*mat3(instanceMatrix)*outlineNormal;\nvec4 outlineClip=projectionMatrix*vec4(outlineView,0.0);\nvec2 outlineDirection=outlineClip.xy*gl_Position.w-gl_Position.xy*outlineClip.w;\noutlineDirection/=max(length(outlineDirection),.000001);\ngl_Position.xy+=outlineDirection*(2.0*outlinePixels/outlineViewport)*gl_Position.w;\nif(vChessDark<.5||chessNight<=0.0)gl_Position=vec4(2.0,2.0,2.0,1.0);');
    shader.fragmentShader='uniform float chessNight; varying float vChessDark;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','if(vChessDark<.5||chessNight<=0.0)discard;\ndiffuseColor.rgb*=chessNight;');
  };
  material.customProgramCacheKey=()=> 'chess-outline-v1';
  const outlines=bodies.map(body=>{
    // Paint the expanded silhouette after the slab, then its opaque wooden body.
    // This keeps concave collars from painting rim colour across the body.
    body.renderOrder=3;
    const mesh=new THREE.InstancedMesh(silhouetteGeometry(body.geometry),material,20);mesh.name='outline-'+body.name;mesh.userData.chessOutline=body.name;mesh.userData.outlinePixels=pixelWidth.value;
    mesh.renderOrder=2;
    if(darkOnly){
      // Compact the submitted stream, rather than paying for light-side
      // vertices that the shader clips. Geometry and expansion stay identical.
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(60),3).setUsage(THREE.DynamicDrawUsage);
    }else{mesh.instanceMatrix=body.instanceMatrix;mesh.instanceColor=body.instanceColor;}
    mesh.count=body.count;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;mesh.visible=false;
    mesh.raycast=()=>{};
    mesh.onBeforeRender=renderer=>{renderer.getDrawingBufferSize(viewport.value);};return mesh;
  });
  const matrixVersions=new Int32Array(6).fill(-1),colourVersions=new Int32Array(6).fill(-1),counts=new Int16Array(6).fill(-1);
  // @frame
  function sync(){
    for(let t=0;t<bodies.length;t++){
      const body=bodies[t],hull=outlines[t];
      if(!darkOnly){hull.count=body.count;continue;}
      if(matrixVersions[t]===body.instanceMatrix.version&&colourVersions[t]===body.instanceColor.version&&counts[t]===body.count)continue;
      matrixVersions[t]=body.instanceMatrix.version;colourVersions[t]=body.instanceColor.version;counts[t]=body.count;
      const matrices=body.instanceMatrix.array,colours=body.instanceColor.array;let count=0;
      for(let i=0;i<body.count;i++){
        const c=i*3,m=i*16;
        if(colours[c]*.2126+colours[c+1]*.7152+colours[c+2]*.0722>=.15)continue;
        if(matrices[m]===0&&matrices[m+1]===0&&matrices[m+2]===0)continue;
        for(let j=0;j<16;j++)hull.instanceMatrix.array[count*16+j]=matrices[m+j];
        for(let j=0;j<3;j++)hull.instanceColor.array[count*3+j]=colours[c+j];
        count++;
      }
      hull.count=count;hull.instanceMatrix.needsUpdate=true;hull.instanceColor.needsUpdate=true;
    }
  }
  // @endframe
  return {meshes:outlines,material,sync};
}
