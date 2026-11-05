export async function resolve(specifier, context, next) {
  if (specifier.endsWith('/launch.mjs')) return {url:new URL('./mock_launch.mjs',import.meta.url).href,shortCircuit:true};
  return next(specifier,context);
}
