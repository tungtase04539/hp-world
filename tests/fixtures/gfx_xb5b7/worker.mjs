import {workerData,parentPort} from 'node:worker_threads';
import {createStreetSignAtlas} from '../../../js/gfx/street/sign_atlas.js';
import {recording,drain} from './recording.mjs';

export async function layouts(signs) {
  const r=recording(),atlas=createStreetSignAtlas(r.options),out={};
  try {
    for(const sign of signs){
      const lease=atlas.request(sign);
      await drain(atlas);await lease.ready;
      out[sign.id]=lease.entry.layout;
      lease.release();
    }
    return out;
  } finally { atlas.dispose(); }
}
if(parentPort)parentPort.postMessage(await layouts(workerData));
