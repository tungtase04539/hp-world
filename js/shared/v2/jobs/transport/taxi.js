import { ruleFunction } from '../../econ.js';
import { createPassengerPlugin } from './xe_om.js';

export const makeTaxiPlugin = ruleFunction(table => createPassengerPlugin(table, 'taxi', ['tai_xe']));
