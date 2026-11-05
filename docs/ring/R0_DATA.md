# R0 OSM ring data contract

Offline derived geographic database, ODbL 1.0, OpenStreetMap contributors. Attribution and every acquisition query/checksum are in `tools/data/ring/SOURCE.json`. No runtime imports these files. R0b adds footprint typing and POI candidates; XB8c, XD7 and R1/R2 consume these prepared data. Nothing here changes mapdata, terrain, CITYX generation, live budgets or payloads.

## Reading, ordering and ownership

Import `readRing(dir, logical)` from `tools/data/ring_common.mjs`. It returns the whole logical object, reads JSON/gzip automatically, and merges parts in MANIFEST order. Arrays concatenate; graph nodes deduplicate by OSM id. Binary terrain returns a Buffer. Paths in `MANIFEST.files` are relative to the data directory, or relative to `R0A_BUNDLE` for `location: 'bundle'`. Read all parts, never infer a filename or a part count. Logical names are `sectors`, `roads`, `graph`, `water`, `waterways`, `features`, `bridges`, `terrain_15m`, `stats_osm`, `validation_osm`, `SOURCE`; optional analysis is `analysis_osm`.

`hp.ring.manifest/1` has `runs.<owner>` and `files`. Each entry has `path, logical, part, owner, location, schema, bytes, sha256Raw, counts`. `part` is null for a whole file; otherwise A/B and then A1/A2/B1/B2 in sector order if necessary. Core records belong to A. Record ownership uses the first road/graph point, polygon centroid, sector key, or feature position. A graph part carries all endpoint nodes used by its edges; a shared node can occur in several parts. An exceptionally large single record causes a clear build error rather than a partial publication. Within each whole output, roads sort by numeric way id and piece order; water/features sort by id; sectors sort by `(z,x)`. Partitioned consumers use MANIFEST order.

R0a owns only entries with `owner: 'R0a'` and its own `runs.R0a`. Later jobs add entries and their own run records. Rebuilding R0a preserves other owners' files and records. `readRing` supports all owners. Every R0b-required logical file stays in git: sectors, roads, graph, water, features, bridges, stats_osm, validation_osm. Each R0a repo file is at most 5 MiB, total at most 14 MiB including MANIFEST. Only terrain and waterways may move to the evidence bundle when needed for the total cap; this snapshot requires neither splitting nor a bundle.

Writers use insertion-ordered `JSON.stringify(value) + '\n'` and gzip level 9. `contentSha` hashes decompressed bytes for gzip, raw bytes for binary, and CRLF-to-LF-normalized bytes for other text. Do not pin a gzip container header: operating systems can encode different header bytes. `sha256Raw` always uses this rule. MANIFEST has no self-entry, avoiding a circular checksum. `runs.R0a` records the input hashes, base file hashes, tool hashes, and dependency pins. Per-step time and maximum RSS are in build evidence `run_metrics.json`; each step runs in a fresh Node process. Timing is not part of deterministic payload hashes.

## Coordinates, seams and sectors

Metres, +x east and +z south, origin Nhà hát lớn: LON0 = 106.68182, LAT0 = 20.85750; UX = 111320 × cos(LAT0 degrees), UZ = 110574. `toXZ(lon,lat) = [(lon-LON0)*UX, -(lat-LAT0)*UZ]`. `round1` rounds to 0.1 m.

Radii: CORE 1600, BAND 1750, ALLEY 1760, ROAD 1850, AB 6000, OUTER 10000 m. Grid keys use `floor(x/450),floor(z/450)` from the pure CITYX policy. Select every square intersecting the 10000 m disk, then exclude squares entirely inside r < 1600. This is a union of complete cells, not a circle-clipped payload: it includes fringes beyond 10000 and parts inside 1600. There are 1632 sectors (532 A, 1100 B), with 24 fully-core cells excluded. Their union reaches ±10350 m. Squares crossing 1600/6000/10000 number 28/108/180. Ring is determined by the unrounded centre radius. A cell's `crosses` contains only radii strictly between its exact square min/max distance.

`hp.ring.sectors/1`: `{schema,tile,sectors:[{key,x,z,cx,cz,rc,rMin,rMax,ring,crosses,cityx,world}]}`. `x,z` are cell indices, `cx,cz` centre metres; radius fields are rounded to 0.1 m. `cityx` tests the centre against the current CITYX rectangle. `world` tests the whole square against generated WORLD: in/partial/out. Snapshot counts are 104 CITYX centres and 381 squares reaching outside WORLD; these are conditional measurements. Tests mark changed upstream WORLD/CITYX dependencies TODO and ask for a rebuild, rather than pinning another job's output.

## Roads and graph

`hp.ring.roads/1`: `{schema,roads,alleys,areas}`. The CITYX port preserves original input Map order and object property order exactly. Ring mode sorts numeric OSM way ids. Every original segment is subdivided into `ceil(length/12)` steps. Keep by the midpoint's radius and cell; an endpoint may extend up to 6 m past the region, with coordinates rounded to 0.1 m. A matching ROADS_DT id (before a `:k` suffix) within strictly less than 5 m suppresses a step. This intentionally preserves the existing extraction rule, including long ROADS_DT ways outside the live core.

| Highway | Road class / alley kind | Ring addition |
| --- | --- | --- |
| primary, primary_link | p | no |
| secondary, secondary_link | s | no |
| tertiary, tertiary_link | t | no |
| residential, unclassified | r | no |
| service | alley 0 | alley branch wins |
| footway, path, living_street | alley 1, 2, 3 | no |
| trunk, trunk_link, motorway, motorway_link | p | yes |
| pedestrian | w | yes |
| track | alley 4 | yes |

Skip pieces for bridge=yes, tunnel=yes, access=private, footway=sidewalk. Other bridge values, notably viaduct, pass through; no general bridge-truthiness test. Road fields are `{id,c,pts,w?,traffic}`. Width is parsed from `width`, otherwise p/s roads with lanes ≥3 use min(28,lanes×3.2). Alley fields are `{id,kind,w,pts}`; width clamps to [1.2,5], with defaults service/track 3, living_street 4, footway/path 1.8 m. `traffic` comes from the pure `osmTraffic` helper.

Ring fields follow all CITYX fields: `hw,name?,ref?,layer?,n0,n1,sector,ring,inCityx`. `hw` is the raw highway; `layer` is an integer only when present and valid. `n0,n1` use an original OSM node id if the unrounded piece endpoint is within 0.05 m of that vertex, otherwise null. The sector is the rounded first vertex's cell; a seam endpoint can belong to an adjoining excluded cell, so consumers should use geometry for spatial allocation. `inCityx` tests that first vertex. Areas from the POI family follow CITYX parking=4, park/garden/grass/meadow/forest=2, brownfield/construction=3; building-tagged/open areas are excluded. Fields `{id,kind,pts}` omit the closing point.

`hp.ring.graph/1`: `{schema,nodes:[{id,x,z}],edges:[{w,s,a,b,c,hw,len,ow,br,tn,layer,name,pts}]}`. Scope includes bridges, tunnels, private/sidewalk ways and all highway classes above when any vertex lies in a sector or fully-core cell. Whole ways remain, so graph geometry can extend beyond the ring square. Nodes are OSM endpoints or ids shared by at least two distinct ways; repeated nodes in one way do not create false junctions. `s` is section index within way `w`; split sections at every shared node. `c` is p/s/t/r/w or h0…h4 for alleys. `len` and points are 0.1 m; length is measured on unrounded source geometry. `ow` is 0 both directions, 1 a→b, 2 b→a. `br`/`tn` retain their tag value or 0; missing layer is 0. Junction counts use degree ≥3. Motor connectivity uses p/s/t/r only.

`hp.ring.bridges/1`: `{schema,bridges:[{id,name,hw,c,bridge,layer,len,sectors,crossings,river,osmWet,terrainWet,world,inPieces}]}`. All highway bridges except bridge=no are included. Sector membership follows segments through every crossed cell. Crossings include polygon ids and intersecting waterway lines, with filtered names. `river` first uses a named crossed polygon, then the nearest named waterway within 150 m of a crossing point; unknown remains null. No hardcoded river assignment. Both wet shares sample each unrounded segment at 0,10,… metres strictly below its length. Polygon water excludes wetland and islands. `inPieces` tests actual extraction membership. Validation records nine historical anchors, exact sampler counts under source SHA guards, id/name matching, identical geometry or maximum displacement, and resolved rivers.

## Water

`hp.ring.water/1`: `{schema,polygons:[{id,kind,name,outer,holes,area}]}`. Ids have w/r prefixes. Multipolygon parts may repeat an OSM id; id identifies the source feature, not a unique outer component. Accept closed ways and outer members of relations with natural=water/wetland, water=*, waterway=riverbank, or landuse reservoir/basin/aquaculture/salt_pond. Member stitching uses the original generator's pop order, append/reverse-append, and strict endpoint tolerance 1e-7 degrees. Inner members use the same algorithm; each closed hole belongs only to the smallest containing outer. Open member chains and orphan holes are logged. Shared boundary member ways with no water tags are not independent polygons.

| Kind | Source rule, in precedence order |
| --- | --- |
| wetland | natural=wetland; excluded from all water masks |
| river | water=river/oxbow, waterway=riverbank, or name beginning Sông |
| canal | water=canal/ditch/drain or name beginning Kênh |
| dock | water=dock or waterway=dock for polygon classification |
| reservoir | landuse or water=reservoir |
| basin | landuse or water=basin |
| aquaculture | landuse=aquaculture or water=fish_pond |
| salt_pond | landuse or water=salt_pond |
| lake | water=lake, or remaining natural=water area ≥20000 m² |
| pond | remaining accepted water polygons |

Project, simplify the closed ring with Douglas–Peucker tolerance 1.5 m, drop the duplicate last vertex. Reject net outer-minus-hole area <200 m² before clipping, recording count/area by kind and intersecting sector. Round to 0.1 m and clip to the ±10350 m square using Sutherland–Hodgman. Remove rings with fewer than three vertices or area <1 m². `area` is the clipped net area in m². Closed polygon geometry is stored without a closing duplicate. Independent overlapping OSM polygons remain identifiable; raw summed area can therefore exceed union area.

`hp.ring.waterways/1`: `{schema,lines:[{id,kind,name,pts}],coast:[{id,pts}]}`. Lines retain river/canal/stream/drain/ditch kinds; coast comes from natural=coastline. Each line is clipped into connected pieces in the same square. Repeated id means several clipped parts; never join them by drawing a gap-spanning segment.

`waterRaster(polygons,step,bounds)` returns `{width,height,step,bounds,data}` with a Uint8Array. It uses even-odd scanlines at cell centres, subtracts holes within each polygon, and unions polygons. Wetland is never water. The standard 20 m raster is 1035×1035. Sector shares count raster cell centres within each sector; 450 is not divisible by 20, so denominators vary by sector. Per-ring OSM shares weight those cell counts, while terrain shares weight the 900 samples per sector.

## Landuse, places, POI and rail

`hp.ring.features/1`: `{schema,landuse,places,poi,rail}`. These retain complete input features, including outside portions of polygons selected by the source bbox; consumers query the ring sectors. Relations use the water stitching/holes logic. Areas use unclosed rings at 0.1 m, simplified at 1.5 m. This file does not provide building footprints or XB1 classifications.

Landuse fields: `{id,osm:{landuse,residential?,industrial?},kind,outer,holes,area}`. `osm` contains only the indicated source values. For an industrial=port/shipyard polygon without a landuse tag, osm.landuse is null and kind is port.

| Kind | Rule |
| --- | --- |
| residential-village | residential with residential=rural/village, or containing a place=village/hamlet node |
| residential | other residential |
| port | landuse=port/harbour, industrial=port/shipyard, or industrial polygon containing a harbour feature |
| industrial | other industrial |
| construction | landuse=construction |
| original landuse value | all other values: farmland, aquaculture, cemetery, commercial, retail, military, railway, religious, brownfield, grass, meadow, forest, orchard, education, etc. |

Places: `{id,place,name,x,z}`; name is NFC and filtered, null if absent or denied. Per-sector nearest place names use three nearest named records, with id tie breaking.

POI: `{id,kind,cat,x,z,poly,area,name}` with n/w/r id prefix. Amenity mapping: marketplace→market, place_of_worship→worship, grave_yard→cemetery; bus_station, ferry_terminal, fuel, school, kindergarten, college, university, hospital, clinic, townhall, police, fire_station, post_office, parking retain their normalized names. Transport kinds: bus_stop, platform, stop_position, pt_station, rail_station, airport. Other kinds: pier, works, wastewater, industrial, harbour, shop. `cat` retains the generic source value; amenity-derived rows always use the raw amenity value for R0b joins.

The input's leisure and natural surfaces are also preserved as POI kinds park/garden/pitch/sports_centre/stadium/playground and wood/scrub/grassland/sand/beach/bare_ground. These are explicit vocabulary extensions for R0b; only park may carry a public name. Use `cat` for the exact value. Node polygons are null. Every closed amenity polygon is kept regardless of area; other polygon geometry is included only up to 50 ha. x/z is the net area centroid, accounting for holes, or node position; open-way features use their arc midpoint. Area centroids can fall outside concave polygons. `poly` is only the outer boundary, so POI containment does not expose holes; landuse/water do expose them. Rail is `{id,kind,pts}` for rail/light_rail, clipped into connected parts.

Names are kept only for streets, bridges, geographic water, places, and the specified public POI kinds (market, public transport, airport, school/kindergarten/college/university, hospital, worship, townhall, park). Denied names are dropped and counted using `brandHits(name).length`; it returns an array. Shops, fuel, clinics, parking, industrial/port/works/harbour/pier, police and other non-public categories never carry names. No brand/operator/name-variant/address/phone/website tags are copied. Raw tags stay in attached inputs. Filtering never changes OSM ids or geometry.

## Terrain, statistics and validation

`hp.ring.terrain_i16le/1` is `terrain_15m.bin.gz`: for each sector in sectors order, 30×30 centres at `(x0+7.5+15i,z0+7.5+15j)`, j outer, i inner. Each signed Int16LE stores rounded `groundHeightNoDeck ×100`, clamped to ±32767. It contains exactly 2937600 raw bytes. It does not include generator-side CITYX_RELIEF or bridge decks. Source terrain/mapdata hashes live in `runs.R0a.pins`.

`hp.ring.stats_osm/1`: `{schema,stats:[{key,roads:{p,s,t,r,w},alleys:{0,1,2,3,4},junctions,bridges,water:{osm,terrain},terrain:{min,max,mean,wet,deep,land,slope,outsideWorld},landuse:{kind:share},poi:{kind:count},places}]}`. Piece lengths split exactly at every cell edge, in metres. Bridge count counts each source way once per crossed sector. Junctions use all graph edges. Terrain min/max/mean use metres and unquantized heights; wet is h<0.25, deep h<−0.8, land=1−wet. RMS slope is dimensionless √mean((dh/dx)²+(dh/dz)²), central differences at 15 m with halo samples across sector borders. outsideWorld uses sample centres. Landuse shares union polygons separately for each kind on the same 20 m centre grid; different kinds may overlap. POI counts use feature centroids and retain OSM node/way duplicates as distinct features.

`hp.ring.validation_osm/1` contains sector pins, input duplicate counts, piece totals by class/kind/ring, retained bridge tags, anchor checks, water counts/areas/small drops/unclosable rings, landuse areas/POI counts/name drops, terrain metadata, and connectivity. Components are undirected, largest by total edge length, tie by smallest node id. Per-ring shares allocate edge length by actual cell intersections. Components count all in-scope whole ways, including extensions outside the ring square. Component islands list the largest 30 outside the largest with length ≥200 m, plus their total count. Sectors with >50% terrain land and no motor graph edge are listed. A missing road may be incomplete mapping, private access, island, farmland or intentionally sparse land; this is diagnostic, not a generation ban.

The current terrain treats the MASK exterior as land. Beyond r=1950 its water comes from RIVERS polylines and MASK, not these OSM polygons. The original waterSD lookup clamps outside its ±2000 m lookup square. West/north coverage gaps and disagreement with OSM therefore persist in terrain samples. R0 makes this visible without changing runtime water. OSM water classification and graph connectivity are data observations, not proof that routes are physically navigable or drivable.

## Rebuilding and checks

Run `node --max-old-space-size=2560 tools/data/ring_build_osm.mjs --attach /work/attach/R0-osm --out tools/data/ring --evidence /work/evidence/r0`. All listed attachment files must match raw input checksums before processing. Split queries are globbed by family. Duplicate type+id copies choose the newest timestamp, filename ascending on a tie; identical content ignores object-key order. Different copies never stop the build; diagnostics list up to 20 ids per family. Run twice to separate directories and compare every `contentSha`, including MANIFEST/SOURCE.

`node --test tests/ring_prep_*.test.mjs` needs built-ins only, with no attachment access by default. `R0_ATTACH=/work/attach/R0-osm` enables all input checksum checks and full CITYX parity. Fixtures were generated with the original process_osm CITYX branch in a throwaway directory; fixture-specific ROADS_DT segments make fixture parity independent of later mapdata regeneration. Full snapshot parity is guarded by the historical fixture dependency hashes; terrain data checks use the current recorded run pins. Fixture bounds are also stored with the expected output, so a later CITYX policy edit does not invalidate historical fixture parity. The bridge sampler fixture independently guards its historical mapdata/terrain hashes. Never run `process_osm.mjs --cityx` in a checkout whose tests use the committed cityx_osm file.

Tier 2 is optional and runs only with `--tier2`. Missing informational analysis does not remove the core datasets needed by R0b. No browser/GPU tools are required for these tool-only data changes; old runtime paths are checked byte-for-byte.


## Informational analysis (Tier 2)

`hp.ring.analysis/1` is `{schema,agreement,cityxDiff,bfs,seams,worldSeam,directed}`. It is R0a-owned and contains no runtime decisions. The build computes it only with `--tier2`, after the core data. Core acceptance evidence was recorded before implementing these analyses.

- `agreement`: 20 m same-grid cells/OSM/terrain/both counts, shares and IoU per sector and ring, OSM-only and terrain-only m², worst 20 sectors, total OSM water outside WORLD and the portion missed by terrain in km². OSM and terrain mask comparison uses isWater (h<0.25). Union IoU is 1 when both masks are empty. The preview is 1035²: both blue, OSM-only yellow, terrain-only red, land grey, non-sector black.
- `cityxDiff`: each shipped CITYX road/alley is same when all vertices are within 1 m of the union of current ring polylines with the same id; moved otherwise, missing when no same-id ring piece remains. New pieces have no shipped counterpart and positive length inside the CITYX bounds; new length is clipped to that rectangle. Counts/lengths group by road class or h0–h4. `newByHighway` distinguishes new ring-only highway classes from ordinary CITYX classes, so this is not an assertion that every new piece represents a recent OSM edit. `cityxModeReextract` additionally runs the exact CITYX mode on the new hw/POI snapshot, records shipped/current counts, and compares its pieces to shipped pieces to isolate the highway-class rule difference.
- `bfs`: independent 40 m terrain-deep (h<−0.8) and OSM masks over the square, 518×518. Eight-neighbour component labels, wet/reached cells, components at least 1 ha, largest ten bboxes, reached/wet share per ring. Named-river checks require every raster cell in polygons named Sông Cấm or Sông Lạch Tray to lie in the seed component. Both start at the cell of (500,−1300); only the OSM start may shift to the nearest wet centre within 200 m. The final row/column centre lies on the positive square edge because 20700/40 is not integral. Preview shows terrain at left, OSM at right: reached blue, other wet red, dry grey.
- `worldSeam`: every 20 m along the west and north WORLD edges within the 10 km disk, h(edge+20)−h(edge−20), maximum absolute delta and wetness flips. RIVERS endpoints are read from generated mapdata before the extra terrain-import canal is considered; polylines have widths and indexes, not source names.
- `seams`: core ROADS_DT entries with a vertex at r∈[1500,1900] are compared with same-id snapshot ways using continuous Hausdorff distance ≤5 m. Segment coverage by target-segment capsules proves the threshold in both directions, including segment interiors. Ring road starts at 1850±15 m without any other ROADS_DT/ring segment within 5 m are seam-gap candidates. Bounds endpoints within 1 m report same-id continuations outside the corresponding edge and within 5 m of the endpoint. Motor edges crossing r=6000/10000 and motor degree-one nodes within 450 m are counted. Whole-way core matching can identify movement far from the actual seam; this diagnostic does not prove a local rendered gap.
- `directed`: SCCs within the largest undirected motor component, respecting ow=1/2; records node count, largest SCC and share. Iterative graph traversals avoid stack limits. Road preview is a 20 m raster with the largest undirected component white and other components coloured.

PNG previews live in the evidence directory, not the repository payload. They are data diagnostics, with no game rendering or performance claim.


## R0b

Offline data only. No runtime imports, v2 rows, placement maps or binding budget changes. Read all committed logicals through `readRing(dir, logical)` from `tools/data/ring_common.mjs`; resolve parts using MANIFEST. The bundle is external: Claude copies `/work/evidence/r0/bundle/` to `C:/Users/Admin/hp-world-work/ring-data/R0/` (out of git) for XB8c/R1/R2.

### Schemas and provenance

| Logical / file | Schema | Contents |
| --- | --- | --- |
| buildings / bundle/buildings_A.json.gz + buildings_B.json.gz | hp.ring.buildings/1 | {schema,ring,buildings:[record]}; one id-sorted record per owned footprint. JSON array has one record per line for bounded streaming. |
| buildings_summary / buildings_summary.json | hp.ring.buildings_summary/1 | ownership counts; rings; sectors with count, footprintArea, flags, eligible counts/area, families, topRules, joins; full ring rules; tagRules; amenities; crossCheck. |
| poi_candidates / poi_candidates.json | hp.ring.poi/1 | markets, fronts, busStops, destinations, counts, network, diagnostics and documented selection rules. |
| budget_estimate / budget_estimate.json | hp.ring.budget/1 | calibration, features, predictions, caps, totals, growth, proposal, combinedResident and crossRingAdjacent. |
| sector_stats / sector_stats.json.gz | hp.ring.sector_stats/1 | {schema,stats}; each row retains all R0a stats and adds ring, buildings, poiCandidates, cost. |
| MANIFEST.json | hp.ring.manifest/1 | Unchanged R0a run/entries; runs.R0b and owner:R0b entries. Data locations repo or bundle. Bundle paths are relative to the evidence root; on the host resolve basename(path) under the copied external R0 folder. |


Bundle record: `{id,seed16,sector,zone,fp,area,width,floors,height,cls,sub,family,kit,xsub,rule,code,rs,kitted,streetClass,streetKey,frontEdge,frontage,frontDistance,landuse,amenity,flags}`. `fp` is the first WKT outer ring projected in metres and rounded to 0.01 m, with its closing duplicate removed; MULTIPOLYGON semantics deliberately match XB1 readCSV. Geometry metrics use unrounded footprints. `frontDistance:null` means no road within XB1's 30 m search (Infinity in memory). `zone` is ring_a/ring_b. No bundle record has a name key. `cls/sub` are source categories, `xsub` is XB1's subtype, `code/rs` are its legacy adapter outputs. Source names are never written. UUIDs, not seed16, are identities.

The in-memory XB1 authoring record is `{src:'ring',id,seed16,footprint,area,width,rectFill,longSide,cx,cz,ring,floors,height,tags,rb:null,frenchQuarter:false,lm,landuse,rowInfo,civicGuessAllowed,edgeRoles,front,frontEdge,frontage,frontDistance,along,streetKey,streetName,streetClass,roadId}`. tags keeps class/subtype/building and a joined amenity; tags.name exists only in memory for classification and market detection. Call the shared `prepare(records, loadKits())`; no classifier files are copied or changed. Roads are ROADS_DT plus all R0a pieces, with alleys mapped to h. Smallest containing landuse wins; approved amenity polygon at the centroid wins over approved amenity node inside the footprint. Landmarks use LM_POLY.

### Ownership, context and flags

Centroid radius must be >1750 m and its 450 m cell must exist in sectors; coreOwned is radius <=1750 and outside is no sector. Ring follows the sector centre's A/B assignment, not a fresh radial cut. This preserves complete boundary squares, including footprint centroids beyond 10000 m. No flags remove an owned building.

Pass 1 streams the complete CSV and keeps only fields read by the civic rank and rowContexts, dropping footprints. Compute both once over the union of A and B. Write id→{civicGuessAllowed,rowInfo} to temporary context.json.gz. Pass 2 streams again in a fresh process for A, then another for B, attaches this context and classifies bounded batches. Each heavy child has a 2560 MiB heap cap. The record set contains ring buildings only: 300 m cells crossing r=1750 see no core RB records; core/CITYX rank their own sets. Market detection retains only source IDs between steps, never source names.

Flags: terrainWet=groundHeightNoDeck(cx,cz)<1; osmWet=centroid in OSM water with holes, excluding wetland; sliver=minimum caliper width<2.5; inCityx=current cityxInBounds; outsideWorld=centroid outside WORLD; lm=landmarkTest. Budget eligible counts exclude terrainWet, osmWet and sliver. Front candidates also exclude lm.

### Candidate and estimate contracts

Candidate IDs are kind:sha256(sorted distinct source IDs joined by comma)[0:12]. Market IDs use raw IDs from src.osm and src.buildings; destination kinds are destination_<kind> with sourceIds; gap source identity is wayId:section:along. All candidates carry sector, ring A/B and zone ring_a/ring_b. Markets cluster source positions transitively within 80 m; area is exact polygon union of available outer polygons/footprints, node-only clusters have zero area. Stalls=floor(area/9), capped at 300. Only R0a market names are copied. Front points come from the selected footprint edge; eligibility and score are stored in the tool; keep <=8 per sector with >=60 m spacing. The sector is the front point's cell, which may differ from the building centroid's cell.

Stops merge OSM kinds within 30 m and snap to p/s/t pieces within 40 m; failed snaps remain flagged with snap:null. pt_station sets hub:true. Gap phase restarts at 500 m on each p/s graph section (500,1000,...), and omits locations within 250 m of any OSM stop source. Short graph sections therefore do not receive synthetic gap stops; this is not a claim of network-wide stop coverage. Candidate stops/positions require G15/D7 review, particularly bridges absent from rendered pieces.

Destinations use industrial/port >=2 ha and the public transport/civic/harbour kinds in the task. Company-bearing kinds always have name:null; near is a R0a place name within 2 km. Largest undirected motor component uses p/s/t/r, ranks by length then smallest node ID; its share matches validation_osm. Snap uses its nearest node. Directed Dijkstra respects ow=0/1/2. routeM excludes connector distances and is null when unreachable; crowM is from (0,0) to the original destination point. Connectivity is not proof of a physically drivable route.

Calibrate on CITYX squares wholly outside r=1850, using the same prepared features as prediction. Deterministic NNLS enumerates feasible active sets with scaled columns: buildings, footprintArea, motorLength, alleyLength, intercept. Land area is a 5 m centre raster of non-water inside 1600<=r<=10000, not a fitted predictor. R² and leave-one-tile-out absolute percentage errors accompany each model. The download model is shared across tiers because the downloaded cell is shared; resident bytes/triangles are tier-specific. Resident checks use k nearest centres including self, ties by key; report each ring and combined seam. Adjacent pairs include shared edges and corners.

Ring A per-cell triangles/bytes use the heaviest current cityxTileCost at that tier. Ring B uses min(current CITYX p50, cityxBudget metric/cells). Tier-zero adjacent cap follows cityxBudget(0).triangles. These are proposals, never a runtime LIMITS or binding-row edit. Estimate from the current CITYX look. XB2 kits and XB8 LOD change the per-building cost; XB8c re-measures with real kit cells and owns the binding row in js/gfx/budget.js.

### Rebuild and handover

`node tools/data/ring_build_final.mjs --attach /work/attach/R0-ov --j9f /work/attach/J9F-in --ring tools/data/ring --out tools/data/ring --bundle /work/evidence/r0/bundle`

Optional paths: --tmp (default /work/tmp/r0b), --evidence (default /work/evidence/r0/build). --out may differ from --ring; only R0b data and the merged MANIFEST are written there, so R0a references still resolve against the original --ring directory until the consumer overlays the outputs. Every R0a read uses readRing. Rebuild removes its own prior entries/run and stale payload variants, retaining R0a objects exactly. Missing/changed attachments or required R0a data stop publication. For repeated builds use a separate --out and --bundle, compare with b_audit.mjs --mode determinism, then remove the temporary copy.

`R0_OV=/work/attach/R0-ov R0_J9F=/work/attach/J9F-in R0B_BUNDLE=/work/evidence/r0/bundle node --test tests/ring_prep_*.test.mjs`

Without these variables the tests do not access attachments or the external bundle. Hash decompressed payload content, normalizing CRLF text; gzip header bytes may differ across operating systems. All writer text uses LF. Every JSON >1 MiB is gzip; all committed additions must fit 4 MiB, external bundle <=120 MB. Timing/RSS live only in evidence and are excluded from deterministic data.

| Consumer | Reads | Use |
| --- | --- | --- |
| XB8c | buildings_summary; budget_estimate; external buildings_A/B bundle | Counts, typing, proposed caps, real kit/LOD re-measurement and binding budget row |
| XD7 | sector_stats.json.gz | Per-sector source table for district mix; no placement authored here |
| R1/R2 | R0a roads/graph/water/terrain; poi_candidates; sector_stats; external bundle | Ring generation and v2 lots, review flags and complete-square fringes |
| G8 / D7 | poi_candidates.markets/fronts | Market/front lots and cart-hotspot source candidates |
| G15 / D7 | poi_candidates.busStops/destinations | Stop/position/long-haul planning; review unsnapped and unreachable rows |
| H5 | sector_stats, buildings_summary and external bundle | Coverage/outsideWorld and horizon handover; no runtime horizon change |
