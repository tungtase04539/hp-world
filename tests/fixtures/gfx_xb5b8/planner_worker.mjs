import {parentPort} from 'node:worker_threads';
import {serveStreetPlanner} from '../../../js/gfx/street/place.js';
serveStreetPlanner(parentPort);
