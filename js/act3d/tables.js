import { LIFE_POINTS } from '../shared/life.js';
export const TABLES = LIFE_POINTS.filter(p => p.kind === 'chess').map(point => ({
  apiVersion: 1, id: point.id, point, vi: point.id === 'chess-opera' ? 'Bàn đá vườn hoa Nhà hát' : 'Bàn đá hồ Tam Bạc',
  en: point.id === 'chess-opera' ? 'Stone table · Opera House garden' : 'Stone table · Tam Bạc Lake',
  x: point.x, z: point.z, yaw: 0, topY: .76, seats: [{ z: 1, yaw: Math.PI }, { z: -1, yaw: 0 }],
}));
export function chooseSeat(state, account, online = false) {
  if (!online) return { seat: 0, spectate: false, chessAllowed: true };
  const seats = Array.isArray(state?.seats) ? state.seats : Array.isArray(state?.seat) ? state.seat : [];
  const own = state?.you >= 0 && Number.isInteger(state?.seat) ? state.seat : seats.indexOf(account);
  const human = p => !!p && p !== 'npc' && p !== account;
  // LIFE1 players counts human accounts only; npc describes the other seat.
  const otherHuman = seats.some(human) || state?.players > (own >= 0 ? 1 : 0);
  return { seat: own >= 0 ? own : human(seats[0]) || (!seats.length && otherHuman) ? 1 : 0, spectate: own < 0 && (seats.filter(human).length >= 2 || !seats.length && state?.players >= 2 && !state?.npc), chessAllowed: !otherHuman };
}
