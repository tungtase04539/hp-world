let history = [], renderer;
export function rememberCall(who, reason, at) {
  history.unshift({who:who.label, person:who, reason, at}); history = history.slice(0,25);
}
export const getCallHistory = () => history.slice();
export function configurePhoneCalls(render) { renderer = render; }
export function mountPhoneCall(host, ctx, who) { renderer?.(host, ctx, who); }
