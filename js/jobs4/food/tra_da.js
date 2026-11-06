import {replayTraDa} from '../../shared/v2/jobs/food/tra_da.js';
import {mountFoodControls} from './phu_bep.js';

export const mountTraDa=Object.freeze(options=>mountFoodControls(options,replayTraDa,'tra_da'));
