// D1 owns physical seats; LIFE membership order never identifies a chair.
export async function seatCafe(count, sit, rollback) {
  for (let seat=0; seat<count; seat++) {
    if (await sit(seat)) return true;
  }
  await rollback();
  return false;
}
