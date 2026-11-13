export function resolve(specifier,context,next){
 if(specifier.endsWith('/so16/doson_variant.js'))throw Error('SOD1_FORBIDDEN_VARIANT_IMPORT');
 return next(specifier,context);
}
