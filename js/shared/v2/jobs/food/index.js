import {ruleFunction} from '../../econ.js';
import {createPhuBepPlugin} from './phu_bep.js';
import {createTraDaPlugin} from './tra_da.js';
import {createBanhDaCuaPlugin} from './banh_da_cua.js';
import {createBanhMiQuePlugin} from './banh_mi_que.js';
import {createNemCuaBePlugin} from './nem_cua_be.js';
import {createCaPhePlugin} from './ca_phe.js';

// The caller supplies the complete tuning, including G4c's tea dialogue table.
// Preserve the actual G0 plugins; the host owns validation and settlement.
export const createFoodPlugins=ruleFunction(opts=>{
  const plugins=[createPhuBepPlugin,createTraDaPlugin,createBanhDaCuaPlugin,
    createBanhMiQuePlugin,createNemCuaBePlugin,createCaPhePlugin].map(create=>create(opts));
  const failure=plugins.find(p=>p?.ok===false);
  return failure??Object.freeze(plugins);
});
