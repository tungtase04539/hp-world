const interval = event => ({ start: event.start, end: event.end });
export function contains(event, at) {
  const window = interval(event);
  return window && at >= window.start && at < window.end;
}
