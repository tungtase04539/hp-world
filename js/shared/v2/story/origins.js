import { freezeData } from '../econ.js';

const economicOrigin = (tables, id) => tables?.economy?.origins?.find(row => row.id === id);

// Metadata lives in origins; all balance values continue to come from economy.
export const originRow = Object.freeze((tables, id) => {
  const economy = economicOrigin(tables, id), metadata = tables?.origins?.rows?.find(row => row.id === id);
  return economy && metadata ? freezeData(structuredClone({ ...metadata, ...economy })) : null;
});
export const bonusGroups = Object.freeze((tables, origin) =>
  freezeData([...(economicOrigin(tables, origin)?.groups ?? [])]));
export const originBonusActive = Object.freeze((tables, { origin, jobId, playedSinceChoiceS } = {}) => {
  const hours = tables?.economy?.origin?.firstPlayedHours;
  const group = tables?.jobs?.rows?.find(row => row.id === jobId)?.group;
  return Number.isFinite(playedSinceChoiceS) && playedSinceChoiceS >= 0 &&
    Number.isFinite(hours) && hours > 0 && playedSinceChoiceS / 3600 < hours &&
    bonusGroups(tables, origin).includes(group);
});
export const starterItems = Object.freeze((tables, origin) =>
  freezeData(structuredClone(originRow(tables, origin)?.items ?? [])));
export const knownNpcs = Object.freeze((tables, origin) =>
  freezeData([...(originRow(tables, origin)?.knownNpcs ?? [])]));
