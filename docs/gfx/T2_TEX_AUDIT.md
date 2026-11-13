# T2/T3 texture and target audit

hp.gfx.t2-tex-audit/1

Apple M5 Ultra Metal, not phone, not laptop. Unique sampled texture identities exclude target attachments. All observed live target/depth/PMREM GL identities are charged once. Renderbuffer storage uses queried dimensions/format/samples. The full evidence retains every OFF-view inventory, including three-hop ownership chains and all sharers. Candidate cuts are estimates for a future quality review; none are applied.

## T3: largest measured texture/target inventory, RB1 control only (K unavailable), C8

GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Sampled texture plus target storage 956.078 MiB; unresolved 0. Logical frame allocation remains separately reported in RING_FRAME.md.

| Subsystem | Unique MiB |
|---|---:|
| other | 303.983 |
| sharedTargets | 188.832 |
| buildings | 177.552 |
| hlod | 62.964 |
| landmarks | 58.855 |
| npc | 42.667 |
| street | 42.135 |
| actors | 32.776 |
| ground | 31.215 |
| veg | 12.417 |
| water | 1.349 |
| cityx | 1.333 |

| Format/type | Unique MiB |
|---|---:|
| 1023/1009 | 737.849 |
| GL:target | 109.207 |
| GL:33190 | 73.625 |
| 1028/1009 | 21.396 |
| 1030/1009 | 8.000 |
| GL:34842 | 6.000 |
| 1030/1016 | 0.001 |

| Resource (largest 30; full table in evidence) | MiB | Subsystem / sharers | Format/type | Dimensions | Mips | Source basename |
|---|---:|---|---|---|---:|---|
| 05974769-ac02-44da-a704-29156619140f | 62.943 | hlod / hlod | 1023/1009 | {"kind":"HTMLImageElement","width":4500,"height":2750,"depth":1,"naturalWidth":4500,"naturalHeight":2750,"videoWidth":null,"videoHeight":null} | generated:true | land.png |
| fabric_atlas | 37.333 | buildings / buildings,cityx | 1023/1009 | {"kind":"Object","width":2048,"height":3584,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas0 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas4 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas3 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas1 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas5 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas2 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| e9777d69-4046-4f4b-ab6a-6c431ae63c46 | 21.333 | npc / npc | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| texture_0 | 21.333 | actors / actors | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 1564fb55-7ccc-498a-b723-0d41b6134d43 | 21.333 | other / other | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| e575378f-0c94-4f1e-87a6-9b35c6914530 | 21.333 | other / other | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 7d460765-c4bb-4126-9ffa-02543eeab723 | 21.333 | other / other | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| shop_signs_streamed | 21.313 | street / street | 1023/1009 | {"kind":"Object","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | 5 |  |
| hp_world_label_atlas | 16.000 | other / other,npc,cityx | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:false |  |
| 71435912-28cc-4851-b3a7-6a7742ace525 | 13.333 | street / street,veg | 1023/1009 | {"kind":"Object","width":512,"height":512,"depth":10,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 21c1b7b3-184e-4970-a3e0-7642b2b3fde9 | 12.000 | ground / ground,water,street,other,landmarks,veg,actors,buildings,traffic,hlod,npc,sky,cityx | 1028/1009 | {"kind":"Object","width":1024,"height":1024,"depth":9,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| hp-tree-leaves | 10.667 | veg / veg | 1023/1009 | {"kind":"undefined"} | generated:true |  |
| fabric_glass_membership | 9.333 | buildings / buildings,cityx | 1028/1009 | {"kind":"Object","width":2048,"height":3584,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| d9cabfa3-701c-49c7-9b6b-8343ca8b847c | 8.000 | ground / ground | 1030/1009 | {"kind":"Object","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:false |  |
| 59f430e8-f037-4165-9bd0-21b14ab38013 | 8.000 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":512,"height":4096,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:false |  |
| cellAtlas6 | 5.333 | other / other,buildings | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":512,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| c5088460-6c49-4899-a71b-f12626ce7301 | 5.333 | landmarks / landmarks | 1023/1009 | {"kind":"ImageBitmap","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 299779c9-805c-40ac-ab0b-18d25a9673a6 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 11dcffe5-484c-4e59-93e9-3ed262c172bd | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cd83d1db-d4b8-44bf-af34-0e07ceb9a259 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 355d19cf-1c33-42f6-9719-5e5a56539ad7 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 91ff30e5-c819-425b-9358-7136e26aefcf | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 79514c68-90b2-4fe5-bbca-a957ea263123 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cdf702a3-d49c-4fe5-afc8-63acce3df34b | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |

| Target/depth allocation (largest 12) | MiB | Subsystem / sharers | Format and dimensions |
|---|---:|---|---|
| gfx4b.dynamic | 32.000 | shared / shared,target:a35,water,hlod | {"name":"gfx4b.dynamic","uuid":"bd56fb9f-040f-40f9-9fb4-f8427edfa75e","uniform":"target:a35.texture","storage":{"target":3553,"planes":{"3553:0":{"width":4096,"height":2048,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a37 | 32.000 | shared / shared,target:a35 | {"width":4096,"height":2048,"format":33190,"samples":0} |
| (unnamed) | 21.333 | shared / shared,target:a18 | {"name":"(unnamed)","uuid":"49a3f9bc-20ba-453e-8b8d-fb1cfae493b5","uniform":"target:a18.texture","storage":{"target":3553,"planes":{"3553:0":{"width":2048,"height":2048,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D","generatedMipmaps":true}} |
| gfx4b.static.0 | 16.000 | shared / shared,target:a20,water,hlod | {"name":"gfx4b.static.0","uuid":"91ab4027-c8d5-45c0-93e4-9914e286c6eb","uniform":"target:a20.texture","storage":{"target":3553,"planes":{"3553:0":{"width":2048,"height":2048,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a22 | 16.000 | shared / shared,target:a20 | {"width":2048,"height":2048,"format":33190,"samples":0} |
| gfx4b.static.1 | 16.000 | shared / shared,target:a29,water,hlod | {"name":"gfx4b.static.1","uuid":"618ca450-5820-4b9a-a30d-d429f27f0035","uniform":"target:a29.texture","storage":{"target":3553,"planes":{"3553:0":{"width":2048,"height":2048,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a31 | 16.000 | shared / shared,target:a29 | {"width":2048,"height":2048,"format":33190,"samples":0} |
| a16 | 6.000 | shared / shared | {"width":512,"height":384,"format":34842,"samples":4} |
| gfx4b.static.2 | 4.000 | shared / shared,target:a32,water,hlod | {"name":"gfx4b.static.2","uuid":"31e12315-e84e-4d98-b3cb-dde102fdbceb","uniform":"target:a32.texture","storage":{"target":3553,"planes":{"3553:0":{"width":1024,"height":1024,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a34 | 4.000 | shared / shared,target:a32 | {"width":1024,"height":1024,"format":33190,"samples":0} |
| a17 | 3.000 | shared / shared | {"width":512,"height":384,"format":33190,"samples":4} |
| gfx4d SSR previous linear depth | 3.000 | shared / shared,target:a45 | {"name":"gfx4d SSR previous linear depth","uuid":"a1f22e6d-98d1-4f2e-a38e-f0db3283cc21","uniform":"target:a45.texture","storage":{"target":3553,"planes":{"3553:0":{"width":512,"height":384,"depth":1,"internalFormat":34836,"level":0,"format":6408,"type":5126}},"method":"texImage2D"}} |

Unsized descriptors: [{"id":"e5bc7348-0c2f-497a-8785-eaafc6e4209a","ctor":"CanvasTexture","name":"hp-tree-leaves","subsystem":"veg","sharers":["veg"],"ownerChains":[["compiled-uniforms","map","value"],["trees_xacu0","material","map"],["compiled-uniforms","map","value"],["tree_pits","material","map"]],"flags":{"Data":false,"DataArray":false,"Data3D":false,"Compressed":false,"CompressedArray":false,"Cube":false,"Video":false,"Depth":false,"RenderTarget":false},"image":{"kind":"undefined"},"mips":[],"generateMipmaps":true,"format":1023,"type":1009,"internalFormat":null,"estimatedBytes":0,"gl":{"target":3553,"levels":12,"internalFormat":32856,"width":2048,"height":1024,"depth":1,"method":"texStorage2D","generatedMipmaps":true},"sourceBasename":"","attachment":false,"classification":"unsized-recovered","bytes":11184812,"method":"observed-gl"}]

Cut candidates (proposal only): {"resources":[{"id":"05974769-ac02-44da-a704-29156619140f","name":"land.png","subsystem":"hlod","sharers":["hlod"],"format":1023,"type":1009,"currentMiB":62.9425048828125,"currentDimensions":[4500,2750],"proposalDimensions":[2250,1375],"possibleCutMiB":47.206878662109375},{"id":"0155f2a2-7810-4e5d-83ff-46b61285bcbb","name":"fabric_atlas","subsystem":"buildings","sharers":["buildings","cityx"],"format":1023,"type":1009,"currentMiB":37.33333333333333,"currentDimensions":[2048,3584],"proposalDimensions":[1024,1792],"possibleCutMiB":27.999999999999996},{"id":"0595eaef-ace8-4e70-a7b2-0a1a66efdd37","name":"cellAtlas1","subsystem":"buildings","sharers":["buildings","other"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16},{"id":"0d5bd954-1427-4e0a-af4d-96940e82db3a","name":"texture_0","subsystem":"actors","sharers":["actors"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16},{"id":"1564fb55-7ccc-498a-b723-0d41b6134d43","name":"(unnamed)","subsystem":"other","sharers":["other"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16},{"id":"3d5dcad5-8463-4ad3-9fff-f91afea7e720","name":"cellAtlas4","subsystem":"buildings","sharers":["buildings","other"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16}],"possibleCutMiB":139.20687866210938,"meets130":true,"proposalOnly":true,"limits":"Hypothetical 75% mip-chain reduction for half width/height; requires atlas generation/UV/residency and visual review. No bytes changed and no runtime-fit or quality approval."}

## T2: largest measured texture/target inventory, RB1 control only (K unavailable), C8

GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version). Sampled texture plus target storage 845.714 MiB; unresolved 0. Logical frame allocation remains separately reported in RING_FRAME.md.

| Subsystem | Unique MiB |
|---|---:|
| other | 303.983 |
| buildings | 177.552 |
| sharedTargets | 83.802 |
| hlod | 62.964 |
| landmarks | 58.855 |
| street | 42.135 |
| npc | 38.667 |
| actors | 32.776 |
| ground | 31.215 |
| veg | 12.417 |
| water | 1.349 |

| Format/type | Unique MiB |
|---|---:|
| 1023/1009 | 732.516 |
| GL:target | 56.177 |
| GL:33190 | 21.625 |
| 1028/1009 | 21.396 |
| 1030/1009 | 8.000 |
| GL:34842 | 6.000 |
| 1030/1016 | 0.001 |

| Resource (largest 30; full table in evidence) | MiB | Subsystem / sharers | Format/type | Dimensions | Mips | Source basename |
|---|---:|---|---|---|---:|---|
| e13c831f-d816-4d12-a392-44de723a0224 | 62.943 | hlod / hlod | 1023/1009 | {"kind":"HTMLImageElement","width":4500,"height":2750,"depth":1,"naturalWidth":4500,"naturalHeight":2750,"videoWidth":null,"videoHeight":null} | generated:true | land.png |
| fabric_atlas | 37.333 | buildings / buildings | 1023/1009 | {"kind":"Object","width":2048,"height":3584,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas0 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas4 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas3 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas1 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas5 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cellAtlas2 | 21.333 | buildings / buildings,other | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| e9777d69-4046-4f4b-ab6a-6c431ae63c46 | 21.333 | npc / npc | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| texture_0 | 21.333 | actors / actors | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| f10ccd7c-a807-4389-b3ac-44eec2f3a896 | 21.333 | other / other | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| c1c58e0b-384a-4c05-836e-12e8d2a4f121 | 21.333 | other / other | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| d90acadb-705c-4ef5-9bab-47f1cacbfbc0 | 21.333 | other / other | 1023/1009 | {"kind":"ImageBitmap","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| shop_signs_streamed | 21.313 | street / street | 1023/1009 | {"kind":"Object","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | 5 |  |
| hp_world_label_atlas | 16.000 | other / other,npc,cityx | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:false |  |
| 71435912-28cc-4851-b3a7-6a7742ace525 | 13.333 | street / street,veg | 1023/1009 | {"kind":"Object","width":512,"height":512,"depth":10,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 21c1b7b3-184e-4970-a3e0-7642b2b3fde9 | 12.000 | ground / ground,water,street,other,landmarks,veg,actors,buildings,traffic,hlod,npc,sky | 1028/1009 | {"kind":"Object","width":1024,"height":1024,"depth":9,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| hp-tree-leaves | 10.667 | veg / veg | 1023/1009 | {"kind":"undefined"} | generated:true |  |
| fabric_glass_membership | 9.333 | buildings / buildings | 1028/1009 | {"kind":"Object","width":2048,"height":3584,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| d9cabfa3-701c-49c7-9b6b-8343ca8b847c | 8.000 | ground / ground | 1030/1009 | {"kind":"Object","width":2048,"height":2048,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:false |  |
| 59f430e8-f037-4165-9bd0-21b14ab38013 | 8.000 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":512,"height":4096,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:false |  |
| cellAtlas6 | 5.333 | other / other,buildings | 1023/1009 | {"kind":"HTMLCanvasElement","width":2048,"height":512,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| c5088460-6c49-4899-a71b-f12626ce7301 | 5.333 | landmarks / landmarks | 1023/1009 | {"kind":"ImageBitmap","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 299779c9-805c-40ac-ab0b-18d25a9673a6 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 11dcffe5-484c-4e59-93e9-3ed262c172bd | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cd83d1db-d4b8-44bf-af34-0e07ceb9a259 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 355d19cf-1c33-42f6-9719-5e5a56539ad7 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 91ff30e5-c819-425b-9358-7136e26aefcf | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| 79514c68-90b2-4fe5-bbca-a957ea263123 | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |
| cdf702a3-d49c-4fe5-afc8-63acce3df34b | 5.333 | other / other | 1023/1009 | {"kind":"HTMLCanvasElement","width":1024,"height":1024,"depth":1,"naturalWidth":null,"naturalHeight":null,"videoWidth":null,"videoHeight":null} | generated:true |  |

| Target/depth allocation (largest 12) | MiB | Subsystem / sharers | Format and dimensions |
|---|---:|---|---|
| (unnamed) | 21.333 | shared / shared,target:a18 | {"name":"(unnamed)","uuid":"49a3f9bc-20ba-453e-8b8d-fb1cfae493b5","uniform":"target:a18.texture","storage":{"target":3553,"planes":{"3553:0":{"width":2048,"height":2048,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D","generatedMipmaps":true}} |
| gfx4b.dynamic | 8.000 | shared / shared,target:a32,water,hlod | {"name":"gfx4b.dynamic","uuid":"19673b95-b08b-418d-9b91-44080afdd02b","uniform":"target:a32.texture","storage":{"target":3553,"planes":{"3553:0":{"width":2048,"height":1024,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a34 | 8.000 | shared / shared,target:a32 | {"width":2048,"height":1024,"format":33190,"samples":0} |
| a16 | 6.000 | shared / shared | {"width":512,"height":384,"format":34842,"samples":4} |
| gfx4b.static.0 | 4.000 | shared / shared,target:a20,water,hlod | {"name":"gfx4b.static.0","uuid":"91ab4027-c8d5-45c0-93e4-9914e286c6eb","uniform":"target:a20.texture","storage":{"target":3553,"planes":{"3553:0":{"width":1024,"height":1024,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a22 | 4.000 | shared / shared,target:a20 | {"width":1024,"height":1024,"format":33190,"samples":0} |
| gfx4b.static.1 | 4.000 | shared / shared,target:a29,water,hlod | {"name":"gfx4b.static.1","uuid":"618ca450-5820-4b9a-a30d-d429f27f0035","uniform":"target:a29.texture","storage":{"target":3553,"planes":{"3553:0":{"width":1024,"height":1024,"depth":1,"internalFormat":32856,"level":0,"format":6408,"type":5121}},"method":"texImage2D"}} |
| a31 | 4.000 | shared / shared,target:a29 | {"width":1024,"height":1024,"format":33190,"samples":0} |
| a17 | 3.000 | shared / shared | {"width":512,"height":384,"format":33190,"samples":4} |
| gfx4d SSR previous linear depth | 3.000 | shared / shared,target:a42 | {"name":"gfx4d SSR previous linear depth","uuid":"bdc12552-047e-495f-9f57-6d877e26863c","uniform":"target:a42.texture","storage":{"target":3553,"planes":{"3553:0":{"width":512,"height":384,"depth":1,"internalFormat":34836,"level":0,"format":6408,"type":5126}},"method":"texImage2D"}} |
| (unnamed) | 2.000 | shared / shared,target:a23,water,hlod | {"name":"(unnamed)","uuid":"fdfd6161-440d-4a07-9f1d-d829beb72f63","uniform":"target:a23.texture","storage":{"target":3553,"planes":{"3553:0":{"width":512,"height":512,"depth":1,"internalFormat":34842,"level":0,"format":6408,"type":5131}},"method":"texImage2D"}} |
| (unnamed) | 2.000 | shared / shared,target:a23,water,hlod | {"name":"(unnamed)","uuid":"651d694a-8c15-42c4-8739-95c5460f3758","uniform":"target:a23.texture","storage":{"target":3553,"planes":{"3553:0":{"width":512,"height":512,"depth":1,"internalFormat":34842,"level":0,"format":6408,"type":5131}},"method":"texImage2D"}} |

Unsized descriptors: [{"id":"e5bc7348-0c2f-497a-8785-eaafc6e4209a","ctor":"CanvasTexture","name":"hp-tree-leaves","subsystem":"veg","sharers":["veg"],"ownerChains":[["compiled-uniforms","map","value"],["trees_xacu0","material","map"],["compiled-uniforms","map","value"],["tree_pits","material","map"]],"flags":{"Data":false,"DataArray":false,"Data3D":false,"Compressed":false,"CompressedArray":false,"Cube":false,"Video":false,"Depth":false,"RenderTarget":false},"image":{"kind":"undefined"},"mips":[],"generateMipmaps":true,"format":1023,"type":1009,"internalFormat":null,"estimatedBytes":0,"gl":{"target":3553,"levels":12,"internalFormat":32856,"width":2048,"height":1024,"depth":1,"method":"texStorage2D","generatedMipmaps":true},"sourceBasename":"","attachment":false,"classification":"unsized-recovered","bytes":11184812,"method":"observed-gl"}]

Cut candidates (proposal only): {"resources":[{"id":"e13c831f-d816-4d12-a392-44de723a0224","name":"land.png","subsystem":"hlod","sharers":["hlod"],"format":1023,"type":1009,"currentMiB":62.9425048828125,"currentDimensions":[4500,2750],"proposalDimensions":[2250,1375],"possibleCutMiB":47.206878662109375},{"id":"d1302788-081a-4288-93db-aaca22956612","name":"fabric_atlas","subsystem":"buildings","sharers":["buildings"],"format":1023,"type":1009,"currentMiB":37.33333333333333,"currentDimensions":[2048,3584],"proposalDimensions":[1024,1792],"possibleCutMiB":27.999999999999996},{"id":"0595eaef-ace8-4e70-a7b2-0a1a66efdd37","name":"cellAtlas1","subsystem":"buildings","sharers":["buildings","other"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16},{"id":"0d5bd954-1427-4e0a-af4d-96940e82db3a","name":"texture_0","subsystem":"actors","sharers":["actors"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16},{"id":"3d5dcad5-8463-4ad3-9fff-f91afea7e720","name":"cellAtlas4","subsystem":"buildings","sharers":["buildings","other"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16},{"id":"6d954ccd-f45d-4ac4-8f56-a2e6ee3b941b","name":"cellAtlas2","subsystem":"buildings","sharers":["buildings","other"],"format":1023,"type":1009,"currentMiB":21.333333333333332,"currentDimensions":[2048,2048],"proposalDimensions":[1024,1024],"possibleCutMiB":16}],"possibleCutMiB":139.20687866210938,"meets130":true,"proposalOnly":true,"limits":"Hypothetical 75% mip-chain reduction for half width/height; requires atlas generation/UV/residency and visual review. No bytes changed and no runtime-fit or quality approval."}


The 130 MiB proposal goal is distinct from a verified saving. Reducing texture dimensions or target resolution requires A/B review, especially signs, facades, water and post effects. Mandatory targets and shared environment resources cannot simply be removed. T2 remains OFF; no phone or laptop fit claim.
