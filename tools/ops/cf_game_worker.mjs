// Used only by cf_go_live: canonical redirect includes paths/query; HSTS for .app.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname !== 'phocang.app' || url.protocol !== 'https:') {
      url.protocol = 'https:'; url.hostname = 'phocang.app'; url.port = '';
      return new Response(null, { status: 308, headers: { Location: url.href, 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } });
    }
    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    return response;
  },
};
