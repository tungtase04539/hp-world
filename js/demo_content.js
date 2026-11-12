import { PUBLIC_SOLO } from './solo.js';
import { COPY as ONLINE, POLICY_VERSION, COMMUNITY, DEMO_REWARD } from './demo_content_online.js';
import { SOLO_COPY } from './solo_content.js';
export { POLICY_VERSION, COMMUNITY, DEMO_REWARD };
export const COPY = PUBLIC_SOLO ? SOLO_COPY : ONLINE;
