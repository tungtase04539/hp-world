import { mountPassengerTransport } from './xe_om.js';

export const mountTaxi = Object.freeze((host, ports) => mountPassengerTransport(host, ports, 'taxi'));
