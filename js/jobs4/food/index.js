import {ruleError,ruleFunction} from '../../shared/v2/econ.js';
import {mountPhuBep} from './phu_bep.js';
import {mountTraDa} from './tra_da.js';
import {mountBanhDaCua} from './banh_da_cua.js';
import {mountBanhMiQue} from './banh_mi_que.js';
import {mountNemCuaBe} from './nem_cua_be.js';
import {mountCaPhe} from './ca_phe.js';

export const foodMiniGames=Object.freeze({phu_bep:mountPhuBep,tra_da:mountTraDa,
  banh_da_cua:mountBanhDaCua,banh_mi_que:mountBanhMiQue,nem_cua_be:mountNemCuaBe,ca_phe:mountCaPhe});
export const mountFoodJob=ruleFunction((jobId,opts)=>Object.hasOwn(foodMiniGames,jobId)
  ?foodMiniGames[jobId](opts):ruleError('unknown_job'));
