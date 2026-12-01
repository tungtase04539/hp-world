import {musicianPlugin} from './musician.js';
import {photoPlugin} from './photo.js';
import {guidePlugin} from './guide.js';
import {mechanicPlugin} from './mechanic.js';
import {marketPlugin} from './market.js';
import {fisherPlugin} from './fishing.js';

// I1 supplies this list to the existing G2 host.
export const servicePlugins = Object.freeze([
  musicianPlugin, photoPlugin, guidePlugin, mechanicPlugin, marketPlugin, fisherPlugin,
]);
