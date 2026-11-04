// A13: encode only from pinned pre-A13 blobs, never from an earlier lossy output.
// sharp is supplied by the repository's trusted server dependencies. No downloads.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('../server/package.json', import.meta.url));
export const sharp = require('sharp');
sharp.concurrency(1);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BACKGROUNDS = ['#FFF6E6', '#0E1B2A'];
export const OPERA_SHA256 = 'bbc2305fb505ec1c8f3ee7b084e86e5d7adacd31d90ac636e3ba3d9b0e85831f';
export const hash = b => createHash('sha256').update(b).digest('hex');
// Path, width, height, original bytes, Git blob, SHA-256. Source/model/prompt stay immutable.
export const ORIGINALS = [
  ["assets/art/cde/D_portrait_binh_giao.webp",256,256,49770,"2c62ebc4e5929428a7cb6c0bcf6beb96f2baf894","fe74ea5527ca24bfef7dd67d6bc16eaa7bfadfb7cf46511cd5767574a450fc39"],
  ["assets/art/cde/D_portrait_hien_lai.webp",256,256,44324,"31466c19290787a6984f75c8ca5134145d96e26b","bf5afe02d035d6b1ebb25f6592005c2229c24d66da1b0efb32d6a93c8ddf148e"],
  ["assets/art/cde/D_portrait_loc_ho.webp",256,256,47824,"99369bec8ceaeece968c96d2467fe1203df23fb7","27fb8b3af849a9690017a5d19d4629f44d690e24e4bbf5f36dab0446a07f599c"],
  ["assets/art/cde/D_portrait_mai_nhac.webp",256,256,52062,"02a6e5f142992020dbaf90dc11b5b92c7fc6af97","d811acbeceb738282913b92cc2805b2d2ae3d2fb60552915e4eb09afebb9b21c"],
  ["assets/art/cde/D_portrait_man_ga.webp",256,256,42648,"837c4eefae7538aee3bb72541b060539e8fafd2b","a908ad792bcfc21c80e9bbfd617c1979d5a7a70ffe905e2e37d930780e2fd913"],
  ["assets/art/cde/D_portrait_nghiem_buu.webp",256,256,46918,"1419d450de3c6f65c81e23315db890b851f85f0e","8666a90da8892afbb8f7bc04caa7dbfda56ae33b91267a201fee507c0804910c"],
  ["assets/art/cde/D_portrait_phuc_anh.webp",256,256,45506,"3cd4a3dd9d80963ce80d20718833f1146199be90","0f7da7cd7bb2c167683ad83754afb58c9370c6fab8a249de7c8ae23be0463bfc"],
  ["assets/art/cde/D_portrait_sau_bien3.webp",256,256,47942,"69bd0a84003d224a218e99fc50ea3c79827a2bb1","6d185319b173f59d80b8c254efede7ae4273eab864ae8d44a19a1a27a8e49e90"],
  ["assets/art/cde/D_portrait_thao_hoa.webp",256,256,45602,"d452499db0e4dbbf7e1dbea24f30eda3fc47d693","0a7a228a6ae574cefa1796746ee797358cc6985a5816ad4deaafc425b497ab3a"],
  ["assets/art/cde/D_portrait_truc_so.webp",256,256,45194,"73b5f97ddd26f856300fb2ebd67754aeee3e8e46","42a75ee2882e8b3e59bf077b7fabd13e8779c58e23fa3b8e532f8a4f20e4bbc1"],
  ["assets/art/cde/D_portrait_yen_tra.webp",256,256,46646,"f6b390a17d6430b8a67fa22006cd322e1e2e68d8","3e4349925de15db65111044783868bc02a1663e98737e1864af780ced063a352"],
  ["assets/brand/apple-touch.png",180,180,27736,"82f14aa5d86f33636c5a6b594423bafcab5001f5","41bf8bc4da1f01d6114334fcf6ecddf5db6a5118e6c2ef6f5b7ca97a201a9624"],
  ["assets/brand/favicon-16.png",16,16,892,"4f8214df978862e58685892d48cd97bc84c2fa0c","2d70dc1bdefbd0e057d87c49a2d45685a1a0c1aa144191a1ba84ec43b1e29284"],
  ["assets/brand/favicon-32.png",32,32,2684,"e919fb7f0cec73a949ef4ad25a3a4533a83984ac","c94441c76d1549426d5b66da4bf9a8b9cd374878a2734fb5d93da9875799031d"],
  ["assets/brand/favicon-48.png",48,48,5317,"7bf3ca32dc78a79719f1f8507e115118b21c2310","1f802c870a86a32ed238b113cef91a2fac3a008b486db8f1ad4ffb88e978267e"],
  ["assets/brand/favicon.ico",null,null,8947,"a96b81107d20a4d8b9789a48efbf4eba51d189c1","5cf9d0b0c2e237c258d009738dad997565643caa96653faa10c5237a3d0170a4"],
  ["assets/brand/favicon.png",32,32,2684,"e919fb7f0cec73a949ef4ad25a3a4533a83984ac","c94441c76d1549426d5b66da4bf9a8b9cd374878a2734fb5d93da9875799031d"],
  ["assets/brand/icon-192.png",192,192,32125,"051f0a7cc960e99133e00f186958cfdf1904acc9","506234fd15579fa658b47669ecbc7644c047b638d91bfa64be993641bf86c2c0"],
  ["assets/brand/icon-512.png",512,512,184633,"567524cb1835ce0230718efab4e0c3cc9755324d","f3558f1391f427ad6bc618eac5dadb747eb6cc740377ee1e4fd5dde2ae1a5022"],
  ["assets/brand/og.jpg",1200,630,258832,"78c40bd6cd1f9e6ceadeb217cfb5dca9d23dc5ec","c912695733ad98d2963cbeed5d84d9503214a91b5333f7f56356b3c23cb20e57"],
  ["assets/brand/ui3-out/entry-female.webp",192,192,8934,"63ee3e7c63a22e3f9c78fa0292180a91d0268301","88d55f76dd8648b9deb38838f47a2691ba1d8d77e7c0c79dc5fbc040cfb51007"],
  ["assets/brand/ui3-out/entry-male.webp",192,192,8512,"19c0be15b11b2146259ef94b5315a566b306ce41","3c0da99de04f254da08334879c59aa5844231d6af4d9dd7953c0ba0083881efe"],
  ["assets/brand/ui3-out/hero-day.webp",1440,960,375968,"75f1c30c556434af75f73549d58b09eeb2c45eaf","f352e739ea77a0c5200f96df980d4103ebf5744a12ab598505dc7277cf434f2d"],
  ["assets/brand/ui3-out/hero-night.webp",1440,960,276964,"a19f51f9b64958911654d2a681bb572ccb7d0dbe","f76074c8558ba25c5e5a85087ade826269c6f45bc0d321ed0de1ec260b4a40fc"],
  ["assets/brand/ui3-out/wall-day.webp",780,1170,260930,"3dea6c351db6dd4f1c1c35c9bb57d9e2ced8dec2","8c401bbd8e79f56648f64c563ad842b8785ac2c665aebab505fd1911536b31ba"],
  ["assets/brand/ui3-out/wall-night.webp",780,1170,97228,"39d620724031219e42c5f5506eec17d578ea7f7a","8e6a84f5b3f91ff0f18ef80155e6e6c928b88c49f84e29f153bc5c00efdba5f5"],
  ["assets/uikit/art/C_map_station-128.png",128,128,16597,"4546e624e7bd87b9f188ebfea16ec942b67c5242","a7daee86979d7c0b10d41f9086a79b94d469898f33e55f8092c65b00ac580ee8"],
  ["assets/uikit/art/C_map_station-128.webp",128,128,12530,"e2a6bf33bc8d9b8500e240b46660416fd1d98fed","5cbc48950fd66fb629d53eba353454942304cd9577bbe3a547a4ff77bc5a0cac"],
  ["assets/uikit/art/C_map_station-256.png",256,256,52058,"fd19ff1a10a64d8b1397206c52112bcd45311e1a","0d243b0aeec8e6fddf60ff8e49829c60926125921a2d9b7f919486b3d3750bae"],
  ["assets/uikit/art/C_map_station-256.webp",256,256,36782,"5e97061135b008237e86c57491fecbe83a60e98b","e9d5863f15587ebf3afd8d1ea83ca20d94995fa5c3342d4d708719c5d741f464"],
  ["assets/uikit/art/C_map_station-64.png",64,64,5341,"98dc0150860a1ddc92945993543857bf929c51ff","530b6787092c6f8c781d5e7d0a1db88c515524f292f6b4a2fa88557409bc481c"],
  ["assets/uikit/art/C_map_station-64.webp",64,64,4396,"4892e509ee2376b35180be4a5c582a0c393c89c7","94dce1fdcb53c1d9d7bb3f8f2e88cf8879d921758488f4ba0055fc726fe2b067"],
  ["assets/uikit/art/achievement-128.png",128,128,25097,"b877341fbe803c2c9e336f5865740399bbf47e60","6e0401ec6b6ff87714b8070eb914625f10b502749026efae0f464a6f0dc0ae8c"],
  ["assets/uikit/art/achievement-128.webp",128,128,22084,"da0bf91c76a99d179396451f73de1fec7473e56c","4fc1bd10e94c9e6933013843b6e5e2f4554fff2b3f8deab026d34bf5ed3a3f71"],
  ["assets/uikit/art/achievement-256.png",256,256,79446,"95fcb97868950e0ad416fe7167e3241e9917a5f4","339e618c1789b0a6631882175b5b6fe25bd7c0f82008aa3434ed5a5268bf66e8"],
  ["assets/uikit/art/achievement-256.webp",256,256,60604,"89cb2b5a7cd3d1538bec26647f39f3ee0ee19242","062bbdbf4649508bcbcfa574c265714000ee06382b282cdbd6f39ab138723f2d"],
  ["assets/uikit/art/achievement-64.png",64,64,7921,"340c50c184c893c9d29653d3cc8b8866552db340","72123f73fb22c889cd73f3d9310c25070a14003e121abb40879902dad41aaf1e"],
  ["assets/uikit/art/achievement-64.webp",64,64,6846,"0a5087dd9ef363fc376b7dd4e393cc9d83411a02","f15de482833a8a0256e4da0def42d3cf51b1b92441ea7ba2fdd9991374e36f57"],
  ["assets/uikit/art/club-flag-128.png",128,128,13004,"fbfb34581281ed1e5448dd6c574e5537c8782db6","53fcb58d188cecbe3d401b3983c89dedcd4c185c73e97a784202361df76bea02"],
  ["assets/uikit/art/club-flag-128.webp",128,128,11670,"1ffdce5d9cc0e1c4dda4c5a728a9014f3e70f180","08f81fe71dbf1a25ce4093ed9fc0696605758f1acc6e63f80309da1f4f186b86"],
  ["assets/uikit/art/club-flag-256.png",256,256,40917,"720d6f854420550e2b9ba7bd8212251523ad1bc7","6a9c0eaa3c582eb90581b730e469c0e1e0e743eec95096d7bbe6b13a71d53861"],
  ["assets/uikit/art/club-flag-256.webp",256,256,30784,"be3a9723f84756e4d4ddfb0d17efea73a27d1a89","278c355810db845b88448fd7537593db7bb656f76f2da96af536de0aa660eeb3"],
  ["assets/uikit/art/club-flag-64.png",64,64,3941,"5d3379fa8240494cc9f04fdb259104619393dbfb","8919ccbbc76bd2083a731e847ff730fb4c890c43ab64782a227dcaac8fbeeb56"],
  ["assets/uikit/art/club-flag-64.webp",64,64,3514,"f70d5730217c9cbfed06b67c52200003c0507ad7","42bbd3e3b356e3b2da4ca46ad4fd7b476cb3136e5fa9397e1549b40299ecfdbd"],
  ["assets/uikit/art/club-frame-128.png",128,128,15447,"f238bef548b9657e371983e02920d7e63a334a95","adcb5fce2b13c6752f50daed513577e6e19e96d34bf77832a4458c2790fb323b"],
  ["assets/uikit/art/club-frame-128.webp",128,128,12806,"c4bd67522923705b844081cdf298c516bcdb2bd8","bfc53f324993f342e9ae1cb2565cf832573034d4c1a4be0d1cd66c603da9f6d8"],
  ["assets/uikit/art/club-frame-256.png",256,256,51235,"e168b73b9999b6b7eafa94b22fd36c69482f0a38","c7d42f15b2438055eb75bd5013a04ec117e3d917898c203e97b950003715194a"],
  ["assets/uikit/art/club-frame-256.webp",256,256,39722,"2eb0412a3e2c3043701d1c04826e7dfa58e5a6bd","87decd30584b0356693c49c02955f3f209e474cf76dc591b119416c566b3e87a"],
  ["assets/uikit/art/club-frame-64.png",64,64,4863,"cb50c33d09c23fa628347ee7b167c5ac60292ce3","e84c47baa54ad572af0ea77e4cf959cc060c9bb0c061091cb179a6a079106132"],
  ["assets/uikit/art/club-frame-64.webp",64,64,4370,"547b52602c9a5ea821408ef954bf5e3685218428","901f274dea9c40b5c395b11cc2f2d18532a04774e9f06c025fa11350fb891491"],
  ["assets/uikit/art/club-shirt-128.png",128,128,21520,"a14f18d772123c2753621678ded0890a2909e63a","338b767c9873680fbbec67e84be3ac0487899b6923f858be954159dd64125557"],
  ["assets/uikit/art/club-shirt-128.webp",128,128,14830,"e67637c6dc95ef7bdde7cda71e5642dff422e0b2","34388a8124e46f6223514975fbe9f540047bccea9314217eac5e4b6d63b58b45"],
  ["assets/uikit/art/club-shirt-256.png",256,256,71369,"422a7df746140cefac3b29a4ead2bf83d4057f82","3253a37b22c20e4ee93448a69a55b031cba38832be8a18d49e6c88b197e14fda"],
  ["assets/uikit/art/club-shirt-256.webp",256,256,48878,"1730ec7702662d0f6a6952142efa18414a6d1bcc","d73579490f716130368a1ff342e034450a78e6881c97b40e4286db02762dc306"],
  ["assets/uikit/art/club-shirt-64.png",64,64,6898,"b6c8ad82a8d038af075e600e5c931cb69bf68635","c1287fb1cc4ba8263ca92f1a3f548a0bb5f07d94f362a85a52c638793a1f683f"],
  ["assets/uikit/art/club-shirt-64.webp",64,64,4882,"2672d86d4ce7e56b48d406fc2d1120c443cd54a7","43085e31ef3f989999fb25a990f106c87ab01c02c4e0c7baf22a337d279ee4e2"],
  ["assets/uikit/art/map-club-128.png",128,128,23322,"9fd30cd9a464e656a180320705b54491fdd1b74d","a03a0b1a8be1816d3bf76d3802f96ccb0e7a1b07a777fc55c02513aa024f6951"],
  ["assets/uikit/art/map-club-128.webp",128,128,19008,"40aa4465df252c4d185fc121efa1693271b0b901","c0dbdae567c5289dc6782eb0904f982dbdfa87c38d13ff048a596e5a11b018d1"],
  ["assets/uikit/art/map-club-256.png",256,256,79736,"6bf5c39d83169d0be417e5a1ef7d802006e232b2","a4f0b7c4e82802726d6e8c4cfb08ee0a4b4f8e71e3b56b811327b80f36f7f79a"],
  ["assets/uikit/art/map-club-256.webp",256,256,61214,"ee3a07e5e50b08a432903b184113f43708c109ba","b9311b2c18e22faa773849762502e68fbbc2bd118362764278ee258fa7bec989"],
  ["assets/uikit/art/map-club-64.png",64,64,6726,"ddde0c185ac5ae0f4aeb677968bd3fc2c05d338f","4bc9948148e144689e91fbc62efe15c0bbe5f157fdcf0f483d13d98cef714131"],
  ["assets/uikit/art/map-club-64.webp",64,64,5846,"a2b257acf663a8425d3795ee5e697531cdd0a25a","648a995fac6ffedd87f755f37e375db01fc028a404fbb0b39be997d1856fa87c"],
  ["assets/uikit/art/title-badge-128.png",128,128,18069,"7db47c7e79fe4bf662e62fbd2f2e74f775b4eadb","a1d202df3d6c931a7f53954dae13a79bbcff39554f1f7c0fd12e3df3e878a409"],
  ["assets/uikit/art/title-badge-128.webp",128,128,15906,"baf0bd19ad7e8485c2242d99a65fa8b3dd8c9ea5","a01bfa9e23297cf16f1f23ff150bc7ff21134dc0cf8c8c2f8193ce1dc2513ca5"],
  ["assets/uikit/art/title-badge-256.png",256,256,60512,"d695ca0bac2161918c1e42c69dee530c8f2339c2","548547492e019972026c96d8fb87e3fdb1631fab17e85324eb6b244efb0ca8e8"],
  ["assets/uikit/art/title-badge-256.webp",256,256,45292,"5d9d64ffd6c6bf95dce1cd63daccc256e4eea494","912b157bd146bfadda81d8a8c8576672b5759242ce7c45db7b0585b343ecb9e2"],
  ["assets/uikit/art/title-badge-64.png",64,64,5546,"58054095452c68edb681d7639982d0af3a1227eb","6e21da89c8dc1c6aedeb149569ccecb93d4cd4d51b12641955e2d2ca8bcecdcc"],
  ["assets/uikit/art/title-badge-64.webp",64,64,4718,"7e12bbf8863456022d79f33c72b9c297e1410b49","54db901ae74db130e57ce132aa82ad282d73e79737d7eec7587601e5fd9d73f5"],
].map(([file,width,height,bytes,blob,sha256]) => ({file,width,height,bytes,blob,sha256}));
export const FIXED_FILES = ['assets/brand/maskable-192.png', 'assets/brand/maskable-512.png', 'assets/brand/mark-128.webp', 'assets/brand/mark-64.webp'];
export const HERO_CANDIDATES = ORIGINALS.filter(r => /\/hero-(day|night)\.webp$/.test(r.file)).map(r => ({
  ...r, source:r.file, file:r.file.replace('.webp','-720.webp'), width:Math.min(720,r.width), height:Math.round(r.height*Math.min(720,r.width)/r.width)
}));
// A13F: no 720 hero satisfies both RGB PSNR >= 38 / SSIM >= .97 and <= 60%
// of its re-encoded full-size parent. Serve full heroes on phones (approved fallback).
// Walls are already 780px; they never have a phone variant. See --sweep-heroes.
export const VARIANTS = [];
export function original(row, sourceDir = process.env.A13_ORIGINALS) {
  const file=row.source||row.file, supplied=sourceDir&&path.join(sourceDir,file);
  // The attachment contains re-encoded originals only. Unchanged F3/map PNGs
  // may come from the working tree, but must match the pinned ORIGINAL hash.
  const b = supplied ? fs.readFileSync(fs.existsSync(supplied)?supplied:path.join(ROOT,file)) : execFileSync('git',['cat-file','blob',row.blob],{cwd:ROOT,maxBuffer:8*1024*1024});
  if(hash(b)!==row.sha256) throw Error(`Original SHA-256 mismatch: ${row.file}`);
  return b;
}
export async function raster(bytes, background) {
  return sharp(bytes).toColourspace('srgb').flatten({background}).removeAlpha().raw().toBuffer({resolveWithObject:true});
}
export function psnr(a,b) {
  if(a.length!==b.length) throw Error('Metric dimension mismatch');
  let error=0;for(let i=0;i<a.length;i++) error+=(a[i]-b[i])**2;
  return error===0 ? Infinity : 10*Math.log10(255**2/(error/a.length));
}
// Wang SSIM: luminance (BT.601), 11x11 Gaussian sigma 1.5, all valid windows,
// population covariance, C1=(.01*255)^2, C2=(.03*255)^2, no downsampling.
export function ssim(a,b,width,height) {
  if(a.equals(b)) return 1;
  if(width<11||height<11) throw Error('SSIM needs at least 11x11');
  const n=width*height, planes=Array.from({length:5},()=>new Float32Array(n));
  for(let p=0,i=0;p<n;p++,i+=3){const x=.299*a[i]+.587*a[i+1]+.114*a[i+2],y=.299*b[i]+.587*b[i+1]+.114*b[i+2];
    planes[0][p]=x;planes[1][p]=y;planes[2][p]=x*x;planes[3][p]=y*y;planes[4][p]=x*y;}
  const weights=Array.from({length:11},(_,k)=>Math.exp(-((k-5)**2)/(2*1.5**2))),sum=weights.reduce((s,v)=>s+v,0);for(let k=0;k<11;k++)weights[k]/=sum;
  const inner=width-10, horizontal=planes.map(plane=>{const out=new Float32Array(inner*height);
    for(let y=0;y<height;y++)for(let x=0;x<inner;x++){let s=0;for(let k=0;k<11;k++)s+=weights[k]*plane[y*width+x+k];out[y*inner+x]=s;}return out;});
  let total=0,count=0;const C1=6.5025,C2=58.5225;
  for(let y=0;y<height-10;y++)for(let x=0;x<inner;x++){
    const v=[0,0,0,0,0];for(let k=0;k<11;k++){const p=(y+k)*inner+x,w=weights[k];for(let c=0;c<5;c++)v[c]+=w*horizontal[c][p];}
    const [mx,my,xx,yy,xy]=v, vx=Math.max(0,xx-mx*mx),vy=Math.max(0,yy-my*my),cov=xy-mx*my;
    total+=((2*mx*my+C1)*(2*cov+C2))/((mx*mx+my*my+C1)*(vx+vy+C2));count++;
  }return Math.min(1,total/count);
}
export async function compare(before,after,{quick=false}={}) {
  const meta=await sharp(before).metadata(), backgrounds=meta.hasAlpha?BACKGROUNDS:[BACKGROUNDS[0]],details=[];
  for(const background of backgrounds){const a=await raster(before,background),b=await raster(after,background);
    if(a.info.width!==b.info.width||a.info.height!==b.info.height)throw Error('Metric dimensions differ');
    const p=psnr(a.data,b.data),s=quick&&p<38?null:ssim(a.data,b.data,a.info.width,a.info.height);
    details.push({background,psnr:p,ssim:s});}
  return {psnr:Math.min(...details.map(x=>x.psnr)),ssim:details.some(x=>x.ssim===null)?null:Math.min(...details.map(x=>x.ssim)),backgrounds:details};
}
export function lab(rgb) {
  const [r,g,b]=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  const f=v=>v>216/24389?Math.cbrt(v):v*(24389/27)/116+16/116;
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
export async function paletteDelta(before,after) {
  // Exact correspondence of all solid opaque logo pixels, not just a mean colour.
  const a=await sharp(before).toColourspace('srgb').ensureAlpha().raw().toBuffer(),b=await sharp(after).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  let max=0,pixels=0;const cache=new Map();
  for(let p=0;p<a.length;p+=4){if(a[p+3]!==255)continue;pixels++;let d=0;
    if(b[p+3]!==255)return {max:Infinity,pixels};
    const key=[...a.subarray(p,p+3),...b.subarray(p,p+3)].join(',');
    if(cache.has(key))d=cache.get(key);else{const x=lab([...a.subarray(p,p+3)]),y=lab([...b.subarray(p,p+3)]);d=Math.hypot(...x.map((v,i)=>v-y[i]));cache.set(key,d);}max=Math.max(max,d);
  }return {max,pixels};
}
export async function pwaCheck(root=ROOT) {
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))),rows=[];
  for(const icon of manifest.icons){const file=path.join(root,icon.src),m=await sharp(file).metadata(),[w,h]=icon.sizes.split('x').map(Number);
    if(m.width!==w||m.height!==h||m.format!=='png')throw Error(`PWA dimensions/type: ${icon.src}`);
    let outside=0,transparent=0;
    if(icon.purpose?.split(' ').includes('maskable')){const data=await sharp(file).ensureAlpha().raw().toBuffer();
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=(y*w+x)*4;if(data[p+3]!==255)transparent++;
        if(Math.hypot(x+.5-w/2,y+.5-h/2)>.4*w&&(data[p]!==14||data[p+1]!==27||data[p+2]!==42))outside++;}
      if(outside||transparent)throw Error(`PWA safe zone: ${icon.src}`);
    }rows.push({file:icon.src,width:w,height:h,purpose:icon.purpose,outside,transparent});
  }return rows;
}
export async function encode(row,input) {
  const pipeline=()=>sharp(input).toColourspace('srgb');
  const attempts=[];let chosen=input,settings='original',quality={psnr:Infinity,ssim:1};
  if(row.file.endsWith('.ico'))return {buffer:input,settings:'original (F3 ledger)',quality,attempts};
  const ext=path.extname(row.file),isF3=row.file.startsWith('assets/brand/')&&!row.file.includes('/ui3-out/');
  const configs=ext==='.webp'?[70,76,80,82,84,86,88,90,92,94,96,98,100].map(q=>({quality:q,effort:6,smartSubsample:true,alphaQuality:90})):
    ext==='.png'?[{palette:true,colours:256,dither:1,effort:10,compressionLevel:9},{palette:false,compressionLevel:9,adaptiveFiltering:true}]:
    [78,84,88,90,92].map(q=>({quality:q,mozjpeg:true,progressive:true,chromaSubsampling:'4:4:4'}));
  for(const config of configs){const b=await pipeline()[ext==='.webp'?'webp':ext==='.png'?'png':'jpeg'](config).toBuffer();
    const result=await compare(input,b,{quick:true}),delta=isF3&&ext==='.png'?await paletteDelta(input,b):null;
    attempts.push({settings:config,bytes:b.length,psnr:result.psnr,ssim:result.ssim,deltaE:delta?.max});
    // 200% visual review: hair/cloth gradients on the small portraits need q88.
    const portrait = /D_portrait_|\/entry-(female|male)\.webp$/.test(row.file);
    if(result.psnr>=38&&result.ssim>=.97&&(!delta||delta.max<2)&&(!portrait||config.quality>=88)){
      if(row.source||b.length<input.length){chosen=b;settings=config;quality=result;}break;
    }
  }
  // Near-lossless WebP retains full-resolution colour for small coloured edges.
  // Evaluate it alongside lossy candidates; retain the smallest passing result.
  if(ext==='.webp')for(const q of [1,20,40,60]){
    const config={nearLossless:true,quality:q,effort:6},b=await pipeline().webp(config).toBuffer();
    const result=await compare(input,b,{quick:true});
    attempts.push({settings:config,bytes:b.length,psnr:result.psnr,ssim:result.ssim});
    if(result.psnr>=38&&result.ssim>=.97){
      if((row.source&&settings==='original')||b.length<chosen.length){chosen=b;settings=config;quality=result;}break;
    }
  }
  // Re-encoding lossless WebP avoids chroma subsampling halos on tiny cut-outs.
  if(ext==='.webp'&&!row.source&&settings==='original'){
    const b=await pipeline().webp({lossless:true,effort:6}).toBuffer();
    if(b.length<chosen.length){chosen=b;settings={lossless:true,effort:6};quality=await compare(input,b);}
  }
  // A resize needs a WebP even when the quality ladder cannot pass. Lossless fallback.
  if(row.source&&settings==='original'){chosen=await pipeline().webp({lossless:true,effort:6}).toBuffer();settings={lossless:true,effort:6};quality=await compare(input,chosen);}
  // Preserve A13's approved F3/OG decision: the original logo pixels and OG bytes.
  // Record the rejected candidates without reworking the already-reviewed assets.
  if(isF3){chosen=input;settings='original (F3 ledger)';quality={psnr:Infinity,ssim:1};}
  return {buffer:chosen,settings,quality,attempts};
}
export async function downscaleOriginal(row, sourceDir) {
  // Decode at full size first: WebP shrink-on-load is not a Lanczos3 reference.
  const decoded = await sharp(original(row, sourceDir)).toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
  return sharp(decoded.data, {raw:decoded.info}).resize({width:row.width,kernel:'lanczos3',withoutEnlargement:true}).png().toBuffer();
}
export async function sweepHeroes({evidence,sourceDir}={}) {
  fs.mkdirSync(evidence,{recursive:true});
  const rows=[];
  for(const row of HERO_CANDIDATES){
    const input=await downscaleOriginal(row,sourceDir),fullBytes=fs.statSync(path.join(ROOT,row.source)).size;
    const configs=[true,false].flatMap(smartSubsample=>[70,76,80,82,84,86,88,90,92,94,96,98,100].map(quality=>({quality,smartSubsample,effort:6,alphaQuality:90})));
    configs.push(...[1,10,20,30,40].map(quality=>({nearLossless:true,quality,effort:6})));
    for(const settings of configs){
      const buffer=await sharp(input).toColourspace('srgb').webp(settings).toBuffer(),quality=await compare(input,buffer);
      const result={file:row.file,source:row.source,sourceSha256:row.sha256,settings,bytes:buffer.length,sha256:hash(buffer),fullBytes,ratio:buffer.length/fullBytes,...quality};
      result.accepted=quality.psnr>=38&&quality.ssim>=.97&&result.ratio<=.6;
      rows.push(result);
      fs.writeFileSync(path.join(evidence,'hero-sweep.json'),JSON.stringify({versions:sharp.versions,reference:'Full RGB decode, sRGB, Lanczos3 720px',rows},null,2));
      console.log(JSON.stringify(result));
    }
  }
  return rows;
}
export async function run({out=ROOT,evidence='/work/evidence/a13',sourceDir}={}) {
  fs.mkdirSync(evidence,{recursive:true});const rows=[];
  for(const row of [...ORIGINALS,...VARIANTS]){
    const input=row.source?await downscaleOriginal(row,sourceDir):original(row,sourceDir);
    const r=await encode(row,input),dest=path.join(out,row.file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,r.buffer);
    rows.push({...row,beforeBytes:row.source?0:row.bytes,afterBytes:r.buffer.length,afterSha256:hash(r.buffer),settings:r.settings,quality:r.quality,attempts:r.attempts});
    fs.writeFileSync(path.join(evidence,'encoding.json'),JSON.stringify({versions:sharp.versions,rows},null,2));
    console.log(`${row.file}\t${row.source?0:row.bytes} -> ${r.buffer.length}\tPSNR ${r.quality.psnr.toFixed(3)} SSIM ${r.quality.ssim.toFixed(5)}\t${JSON.stringify(r.settings)}`);
  }
  return rows;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
  const options={out:path.resolve(get('--out',ROOT)),evidence:path.resolve(get('--evidence','/work/evidence/a13')),sourceDir:get('--originals',undefined)};
  if(args.includes('--sweep-heroes'))await sweepHeroes(options);else await run(options);
}
