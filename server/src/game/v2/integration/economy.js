// G8/G9/G11 ownership stays with the producers; I1 owns composition only.
import fs from 'node:fs';
import {createPassive} from '../../passive.js';
import {createHomeCostSource} from '../../homes.js';

const apps = new WeakMap();
const refuse = code => { throw Object.assign(new Error(code), {status:409}); };
export function createI1EconomyPorts(app) {
  if (apps.has(app)) return apps.get(app);
  const now = () => Math.floor(app.nowMs?.() ?? Date.now());
  const tables = Object.fromEntries(['economy','shops','fleet','jobs','houses'].map(name =>
    [name, JSON.parse(fs.readFileSync(new URL(`../../../../../content/v2/${name}.json`, import.meta.url),'utf8'))]));
  const passive = createPassive({tables, now});
  const get = name => app.has(name) ? app.get(name) : null;
  const fleetCap = async (q, id) => ({fleet:(await q.query(
    'SELECT kind,slot,driver_until FROM v2_fleet_vehicles WHERE account_id=$1', [id])).rows.map(v =>
    ({kind:v.kind, active:v.slot !== null, npcDriver:v.driver_until !== null}))});

  // G11 owns price, lease duration, replay, money and the durable lease record.
  // The provider only verifies a G9 owned vehicle; delivery joins that SAME q.
  const rentalRule = tables.economy.services.find(r => r.id === 'fleet_rental');
  async function rentalVehicle(q, seller, target, at) {
    const names=Object.keys(target??{}), legacy=names.join(',')==='vehicleId', modern=names.join(',')==='vehicle_id';
    const vehicleId=modern?target.vehicle_id:legacy?target.vehicleId:null;
    if ((!modern&&!legacy)||!/^vehicle\.[1-9][0-9]{0,8}$/.test(vehicleId)) refuse('invalid_rental_vehicle');
    const v = await q.one('SELECT * FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id=$2', [seller, vehicleId]);
    if (!v) refuse('vehicle_not_owned');
    if (v.slot !== null || v.driver_until !== null && new Date(v.driver_until).getTime() > at) refuse('vehicle_busy');
    if (await q.one(`SELECT o.id FROM v2_service_order o JOIN v2_service_log l ON l.order_id=o.id
      WHERE o.seller_id=$1 AND o.kind='fleet_rental' AND (o.target->>'vehicle_id'=$2 OR o.target->>'vehicleId'=$2) AND l.lease_until>$3 LIMIT 1`,
      [seller, v.vehicle_id, new Date(at)])) refuse('rental_active');
    return v;
  }
  const fleetRental = Object.freeze({
    bucket:'fleet', jobId:() => 'taxi',
    async quote(q,{sellerId,target,now:at}) {
      const v = await rentalVehicle(q,sellerId,target,at);
      return {price:rentalRule.buyerMin,priceFactor:1,details:{vehicleId:v.vehicle_id,kind:v.kind,rentalHours:rentalRule.rentalHours}};
    },
    async verify(q,order) {
      const v = await rentalVehicle(q,order.seller_id,order.target,now());
      if (v.kind !== order.quote_details.kind) refuse('vehicle_changed');
      return {seconds:0,quality:1,hasVenue:true};
    },
    async deliver(q,order,_payment) { await rentalVehicle(q,order.seller_id,order.target,now()); },
  });
  let linking;
  const ports = Object.freeze({passive, capSources:Object.freeze([fleetCap]), fleetRental,
    link() {
      return linking ??= (async () => {
        if (Number((await app.db.one('SELECT count(*) AS n FROM v2_fleet_till WHERE balance>0')).n) !== 0) refuse('i1_fleet_till_legacy');
        passive.registerCapSource('fleet',fleetCap);
        get('v2services')?.registerProvider('fleet_rental',fleetRental);
        if (get('dailyCosts')) app.onStop?.(get('dailyCosts').registerSource('home',createHomeCostSource({tables})));
      })();
    },
  });
  apps.set(app,ports);
  return ports;
}
