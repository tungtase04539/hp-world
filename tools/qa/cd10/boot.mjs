// Cold-process road construction plus traffic creation; no simulated frames.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {displayHashes,objectHash} from './geometry_hash.mjs';
const [root,out,profile]=process.argv.slice(2),url=pathToFileURL(root+'/js/').href;
const start=performance.now(),cpu=process.cpuUsage(),stages=[];
const stage=name=>stages.push({name,wallMs:performance.now()-start,heap:process.memoryUsage().heapUsed});
const [{Scene},{buildRoadNet},{ROADS_DT},marks,{createTraffic},device]=await Promise.all([
 import('three'),import(url+'roadnet.js'),import(url+'mapdata.js'),import(url+'roadmarks.js'),import(url+'traffic.js'),import(url+'device.js')]);
stage('imports');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
 OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE,
 LABELS:marks.ROAD_MARK_LABELS,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT});
stage('roads');
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
stage('traffic');
const used=process.cpuUsage(cpu),maxRSSKiB=process.resourceUsage().maxRSS;
console.log('CD10_BOOT_READY_FOR_HASH');
const controls=[...traffic.junctionControl.controls].map(([ref,c])=>[ref,c.stop,c.phase,c.jx,c.jz,c.a.O,c.a.d]);
fs.writeFileSync(out,JSON.stringify({root,profile,tier:device.TIER,lite:device.LITE,stages,wallMs:stages.at(-1).wallMs,cpuMs:(used.user+used.system)/1000,
 peakStageHeap:Math.max(...stages.map(s=>s.heap)),maxRSSKiB,
 hashes:{...displayHashes(net),controls:objectHash(controls)},
 fleet:traffic.stats(),node:process.version}));
