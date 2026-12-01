// Docker assigns the host port when published=0. Read it AFTER startup; never
// reserve a free port by opening and closing a temporary socket before Docker.
export function publishedPort(output) {
  const match = /^127\.0\.0\.1:(\d+)$/.exec(String(output).trim());
  const port = Number(match?.[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Expected one bound loopback Docker port');
  return port;
}
