import {ruleFunction, freezeData} from '../econ.js';

// Accept the schedule snapshot's state, or its already-normalized kind.
// Visual rain/wind intensities are deliberately not job authority.
const kinds = Object.freeze(['clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid']);
export const jobWeather = ruleFunction(state => {
  const value = state && typeof state === 'object' && !Array.isArray(state) ? state.kind ?? state.state : null;
  const kind = kinds.includes(value) ? value : null;
  const rain = ['drizzle','showers','thunderstorm'].includes(kind);
  const key = ['drizzle','fog','cold'].includes(kind) ? kind : ['showers','thunderstorm'].includes(kind) ? 'rain' : kind === 'humid' ? 'heat' : null;
  return freezeData({kind, rain, key});
});
