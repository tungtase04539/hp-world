// G15 checks forecourt/session eligibility; G9 owns receipts, price and tank.
import {acceptedActor} from '../../transit.js';
import {httpError} from '../../../http/router.js';

const fail = code => { throw httpError(409,code); };
export function createI1WorldFuel(app) {
  return async (accountId,{vehicleClass,km,requestId}) => {
    if (vehicleClass === 'container_tractor') fail('fuel_exempt');
    const session=app.get('sessions').byAccount.get(accountId);
    const actor=acceptedActor(session,Math.floor(app.nowMs()));
    if (!actor) fail('stale_session');
    if (actor.vehicleClass !== vehicleClass) fail('wrong_vehicle');
    // Shared-reference and passenger vehicles are not the player's owned tank.
    if (session.vehicleRef || session.ride) fail('vehicle_not_owned');
    const vehicles=(await app.db.query(`SELECT v.vehicle_id,v.kind,v.driver_until,
      EXISTS(SELECT 1 FROM v2_service_order o JOIN v2_service_log l ON l.order_id=o.id
        WHERE o.kind='fleet_rental' AND l.lease_until>$2 AND
          (o.buyer_id=$1 OR o.seller_id=$1 AND (o.target->>'vehicle_id'=v.vehicle_id OR o.target->>'vehicleId'=v.vehicle_id))) AS rented
      FROM v2_fleet_vehicles v WHERE v.account_id=$1 AND v.kind=$3`,
      [accountId,new Date(app.nowMs()),vehicleClass])).rows;
    if (!vehicles.length) fail('vehicle_not_owned');
    if (vehicles.length !== 1) fail('vehicle_ambiguous');
    const vehicle=vehicles[0];
    if (vehicle.rented) fail('rental_active');
    if (vehicle.driver_until !== null && new Date(vehicle.driver_until).getTime()>app.nowMs()) fail('driver_active');
    let result;
    try { result=await app.get('fleet').transact(accountId,{action:'fuel',vehicleId:vehicle.vehicle_id,km,requestId}); }
    catch(error) {
      // G9 uses status + message; G15's HTTP router expects status + code.
      if (error.status && /^[a-z0-9_]+$/.test(error.message)) throw httpError(error.status,error.message);
      throw error;
    }
    return {ok:result.ok,balance:result.state.balance,vehicleId:result.vehicleId,amount:result.amount,fuel:result.fuel,state:result.state};
  };
}
