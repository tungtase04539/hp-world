// Legacy --import ports-register.mjs remains valid. J15: fixtures now use port 0
// and read their bound ports; never remap them to a shared fixed range.
export async function load(url, context, nextLoad) {
 return nextLoad(url, context);
}
