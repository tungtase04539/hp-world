import {execFileSync} from 'node:child_process';
import {save,OUT} from './act1_common.mjs';
import path from 'node:path';
const changed=execFileSync('git',['diff','--name-only','b5304f07'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
const untracked=execFileSync('git',['ls-files','--others','--exclude-standard'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
const existingTests=new Set(['j12bI_camera.test.mjs','j12bH_camera.test.mjs','j12bG_camera.test.mjs','j12bF_camera.test.mjs','j12b_kite_camera.test.mjs','j13b_pieces.test.mjs','j13c_materials.test.mjs','j13c_framing.test.mjs','j13cF_game.mjs','j13cF_acceptance.mjs','j12bI_camera_browser.mjs','j11_phone_fit.test.mjs']);
const allowed=f=>/^(KNOWLEDGE\.md|docs\/(J12b|J13a|J11)_REPORT\.md|js\/hobby\/kite_(world|camera)\.js|css\/ui3\/(touch-fit|board3d)\.css|js\/ui3\/board-directory\.js)$/.test(f)||/^js\/act3d\//.test(f)&&f!=='js/act3d/chess-set-data.js'||/^tools\/qa\/act1_.*\.mjs$/.test(f)||/^tests\/(act1_|helpers\/act1_|fixtures\/act1_|fixtures\/j13cF_)/.test(f)||f==='tests/helpers/j12bH_browser.mjs'||f.startsWith('tests/')&&existingTests.has(f.slice(6));
const files=[...new Set(changed.concat(untracked))],violations=files.filter(f=>!allowed(f)),result={base:'b5304f073b57f2447d62de66df15b4961f562e76',head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),files,violations,pass:!violations.length};
save(path.join(OUT,'evidence/scope.json'),result);console.log(JSON.stringify(result));if(violations.length)process.exitCode=1;
