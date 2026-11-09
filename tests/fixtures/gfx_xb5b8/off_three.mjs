// Detect side effects in the disabled import graph using the real Three module.
import * as real from '../../../lib/three.module.js';
export * from '../../../lib/three.module.js';
const counted=name=>class extends real[name]{constructor(...args){super(...args);globalThis.__xb5b8Allocations.push(name);}};
export const DataTexture=counted('DataTexture'),CanvasTexture=counted('CanvasTexture'),Texture=counted('Texture');
export const BufferGeometry=counted('BufferGeometry'),PlaneGeometry=counted('PlaneGeometry'),BoxGeometry=counted('BoxGeometry');
export const ShaderMaterial=counted('ShaderMaterial'),MeshBasicMaterial=counted('MeshBasicMaterial'),MeshLambertMaterial=counted('MeshLambertMaterial'),MeshStandardMaterial=counted('MeshStandardMaterial');
export const WebGLRenderTarget=counted('WebGLRenderTarget'),WebGLArrayRenderTarget=counted('WebGLArrayRenderTarget');
