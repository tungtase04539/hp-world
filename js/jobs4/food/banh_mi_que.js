import {replayBanhMiQue} from '../../shared/v2/jobs/food/banh_mi_que.js';
import {mountFoodPair} from './banh_da_cua.js';

export const mountBanhMiQue=Object.freeze(ports=>mountFoodPair(ports,'banh_mi_que',replayBanhMiQue));
