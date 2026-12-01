import {mountXeOm} from './xe_om.js';
import {mountGiaoHang} from './giao_hang.js';
import {mountTaxi} from './taxi.js';
import {mountXeTai} from './xe_tai.js';

export const transportMiniGames = Object.freeze({xe_om: mountXeOm, giao_hang: mountGiaoHang, taxi: mountTaxi, xe_tai: mountXeTai});

// The runner owns task acceptance, elapsed clock, upload/finish and cancellation.
// Preserve the real kit object and all caller ports without a kit adapter.
export function mountTransportJob(host, ports) {
  const mount = transportMiniGames[ports?.task?.jobId];
  if (typeof mount !== 'function' || !Object.hasOwn(transportMiniGames, ports.task.jobId)) throw TypeError('transport_job_unknown');
  return mount(host, ports);
}
