# syntax=docker/dockerfile:1
# server/Dockerfile — S5. Game server image for the owner's PC (and later a VPS). Build context = REPO ROOT:
#   docker compose -f server/docker-compose.yml build      (compose sets context: .. and this dockerfile)
# Only whitelisted files enter the context (server/Dockerfile.dockerignore): server code + the pure shared modules
# from js/ that the server imports. No secrets, no .env, no node_modules from the host, no user files.
#
# Base image: node:24-trixie-slim (Debian 13, glibc 2.41). NOT bookworm: the uWebSockets.js v20.71.0 linux binary
# needs glibc >= 2.38 and silently falls back to `ws` on bookworm (glibc 2.36). Pinned by digest (multi-arch index).
ARG NODE_IMAGE=node:24-trixie-slim@sha256:173f125896c3b47ddf056734c7ea789d04595a6a08769a8f78e0df642781fb66

FROM ${NODE_IMAGE} AS deps
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
# npm ci = exact lockfile (uWS tarball checked against its sha512); --ignore-scripts = no install script runs at all
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    IN_DOCKER=true \
    GAME_PORT=9100 \
    ADMIN_PORT=9101 \
    NODE_OPTIONS=--max-old-space-size=1536
WORKDIR /app/server
# shared pure modules (no three, no DOM) — copied at build time, never bind-mounted
COPY js/shared/ /app/js/shared/
COPY js/coach/catalog.js js/coach/progress.js /app/js/coach/
COPY js/terrain.js js/mapdata.js js/brands.js js/xsection.js js/passport3.js js/quest_mapbridge.js /app/js/
COPY js/passport3_core.js js/onboarding3.js js/quest3_adapters.js /app/js/
COPY js/weather.js js/i18n_weather.js js/game_time.js /app/js/
COPY js/v2/flag.js /app/js/v2/flag.js
COPY assets/ui3/icons.svg /app/assets/ui3/
COPY content/match4v4/quick.json /app/content/match4v4/
COPY content/v2/economy.json content/v2/events.json content/v2/fleet_running.json content/v2/fleet.json /app/content/v2/
COPY content/v2/foods.json content/v2/furniture.json content/v2/gifts.json content/v2/gifts.schema.json /app/content/v2/
COPY content/v2/houses.json content/v2/jobs_food_talk.json content/v2/jobs_food.json content/v2/jobs_service.json /app/content/v2/
COPY content/v2/jobs_transport.json content/v2/jobs.json content/v2/needs.json content/v2/npc_index.json /app/content/v2/
COPY content/v2/npc_vendors.json content/v2/objects.json content/v2/places.json content/v2/ranks.json /app/content/v2/
COPY content/v2/recipes.json content/v2/shop_world.json content/v2/shops.json content/v2/so_index.json /app/content/v2/
COPY content/v2/street_help.json content/v2/transit_geo.json content/v2/transit.json content/v2/world_copy.json /app/content/v2/
COPY content/v2/world_v2.json content/v2/zones_ext.json /app/content/v2/
COPY content/v2/collectibles/kite_policy.json content/v2/collectibles/kite_rewards.json /app/content/v2/collectibles/
COPY content/v2/npc/n01_linh.json content/v2/npc/n02_chi_thao.json content/v2/npc/n03_bac_truc.json content/v2/npc/n04_chi_mai.json /app/content/v2/npc/
COPY content/v2/npc/n05_co_ba.json content/v2/npc/n06_anh_phuc.json content/v2/npc/n07_bac_toan.json content/v2/npc/n08_minh.json /app/content/v2/npc/
COPY content/v2/npc/n09_co_nu.json content/v2/npc/n10_bac_tu.json content/v2/npc/n11_bac_nghiem.json content/v2/npc/n12_chi_hong.json /app/content/v2/npc/
COPY content/v2/npc/n13_anh_quang.json content/v2/npc/n14_co_dieu.json content/v2/npc/n15_ong_son.json content/v2/npc/n16_hieu.json /app/content/v2/npc/
COPY content/v2/npc/n17_chi_lan.json content/v2/npc/n18_chu_tam.json content/v2/npc/n19_vy.json content/v2/npc/n20_ba_quynh.json /app/content/v2/npc/
COPY content/v2/npc/n21_chi_yen.json content/v2/npc/n22_chu_loc.json content/v2/npc/n23_co_thoa.json content/v2/npc/n24_co_ngan.json /app/content/v2/npc/
COPY content/v2/npc/n25_bao.json content/v2/npc/n26_di_hanh.json content/v2/npc/n27_chu_dung.json content/v2/npc/n28_chi_nga.json /app/content/v2/npc/
COPY content/v2/npc/n29_ong_mui.json content/v2/npc/n30_thu.json content/v2/npc/n31_bac_hai.json content/v2/npc/n32_anh_cuong.json /app/content/v2/npc/
COPY content/v2/npc/n33_co_hoa.json content/v2/npc/n34_tien.json content/v2/npc/n35_ba_lieu.json content/v2/npc/n36_chu_phong.json /app/content/v2/npc/
COPY content/v2/npc/n37_ong_khai.json content/v2/npc/n38_ngoc.json content/v2/npc/n39_chu_tho.json content/v2/npc/n40_ba_nam.json /app/content/v2/npc/
COPY content/v2/npc/n41_co_man.json content/v2/npc/n42_anh_hien.json content/v2/npc/n43_chi_binh.json content/v2/npc/n44_chu_lam.json /app/content/v2/npc/
COPY content/v2/npc/n45_anh_dat.json content/v2/npc/n46_chi_hue.json content/v2/npc/n47_kien.json content/v2/npc/n48_co_oanh.json /app/content/v2/npc/
COPY content/v2/npc/n49_ong_luan.json content/v2/npc/n50_xuan.json content/v2/npc/n51_chu_thang.json content/v2/npc/n52_bac_bay.json /app/content/v2/npc/
COPY content/v2/npc/n53_anh_manh.json content/v2/npc/n54_chi_trang.json content/v2/npc/n55_anh_vinh.json content/v2/npc/n56_chi_duyen.json /app/content/v2/npc/
COPY content/v2/npc/n57_tung.json content/v2/npc/n58_co_bich.json content/v2/npc/n59_ong_long.json content/v2/npc/n60_sang.json /app/content/v2/npc/
COPY content/v2/npc/n61_co_kim.json content/v2/npc/n62_ong_nam_dinh.json content/v2/npc/n63_ha.json content/v2/npc/n64_bac_bang.json /app/content/v2/npc/
COPY content/v2/npc/n65_my.json content/v2/npc/n66_anh_quoc.json content/v2/npc/n67_chi_tra.json content/v2/npc/n68_hung.json /app/content/v2/npc/
COPY content/v2/npc/n69_ba_sen.json content/v2/npc/n70_cu_thinh.json content/v2/npc/n71_chi_phuong.json content/v2/npc/n72_hoang.json /app/content/v2/npc/
COPY content/v2/npc/n73_ong_trung.json content/v2/npc/n74_hau.json content/v2/npc/n75_co_dao.json content/v2/npc/n76_khang.json /app/content/v2/npc/
COPY content/v2/npc/n77_chi_loan.json content/v2/npc/n78_tri.json content/v2/npc/n79_ong_bon.json content/v2/npc/n80_khoa.json /app/content/v2/npc/
COPY content/v2/npc80/anchors.json content/v2/npc80/paths.json /app/content/v2/npc80/
COPY content/v2/origin/origins.json content/v2/origin/story_files.json /app/content/v2/origin/
COPY content/v2/side/s_n02_chi_thao.json content/v2/side/s_n04_chi_mai.json content/v2/side/s_n05_co_ba.json content/v2/side/s_n07_bac_toan.json /app/content/v2/side/
COPY content/v2/side/s_n10_bac_tu.json content/v2/side/s_n11_bac_nghiem.json content/v2/side/s_n15_ong_son.json content/v2/side/s_n16_hieu.json /app/content/v2/side/
COPY content/v2/side/s_n19_vy.json content/v2/side/s_n20_ba_quynh.json content/v2/side/s_n21_chi_yen.json content/v2/side/s_n23_co_thoa.json /app/content/v2/side/
COPY content/v2/side/s_n25_bao.json content/v2/side/s_n29_ong_mui.json content/v2/side/s_n30_thu.json content/v2/side/s_n31_bac_hai.json /app/content/v2/side/
COPY content/v2/side/s_n33_co_hoa.json content/v2/side/s_n36_chu_phong.json content/v2/side/s_n37_ong_khai.json content/v2/side/s_n38_ngoc.json /app/content/v2/side/
COPY content/v2/side/s_n45_anh_dat.json content/v2/side/s_n46_chi_hue.json content/v2/side/s_n47_kien.json content/v2/side/s_n49_ong_luan.json /app/content/v2/side/
COPY content/v2/side/s_n50_xuan.json content/v2/side/s_n52_bac_bay.json content/v2/side/s_n54_chi_trang.json content/v2/side/s_n56_chi_duyen.json /app/content/v2/side/
COPY content/v2/side/s_n59_ong_long.json content/v2/side/s_n60_sang.json content/v2/side/s_n61_co_kim.json content/v2/side/s_n62_ong_nam_dinh.json /app/content/v2/side/
COPY content/v2/side/s_n63_ha.json content/v2/side/s_n69_ba_sen.json content/v2/side/s_n70_cu_thinh.json content/v2/side/s_n71_chi_phuong.json /app/content/v2/side/
COPY content/v2/side/s_n73_ong_trung.json content/v2/side/s_n74_hau.json content/v2/side/s_n79_ong_bon.json content/v2/side/s_n80_khoa.json /app/content/v2/side/
COPY content/v2/so/am_thuc.json content/v2/so/chuyen_cu.json content/v2/so/cong_trinh.json /app/content/v2/so/
COPY content/v2/so16/art.json content/v2/so16/flowers.json content/v2/so16/frames.json content/v2/so16/kites_extra.json /app/content/v2/so16/
COPY content/v2/so16/layout.json content/v2/so16/missions_src.json content/v2/so16/overlay.json content/v2/so16/rewards.json /app/content/v2/so16/
COPY content/v2/so16/rows.json /app/content/v2/so16/
COPY content/v2/story/ch0_bep_que.json content/v2/story/ch0_dan_chai.json content/v2/story/ch0_sinh_vien.json content/v2/story/ch0_tai_xe.json /app/content/v2/story/
COPY content/v2/story/ch0_tho_cang.json content/v2/story/ch0_van_phong.json content/v2/story/ch1.json content/v2/story/ch2.json /app/content/v2/story/
COPY content/v2/story/ch3.json content/v2/story/ch4.json content/v2/story/ch5.json content/v2/story/ch6.json /app/content/v2/story/
COPY content/v2/tasks/viec_pho_K1.json content/v2/tasks/viec_pho_K2.json content/v2/tasks/viec_pho_K3.json content/v2/tasks/viec_pho_K4.json /app/content/v2/tasks/
COPY content/v2/tasks/viec_pho_K5.json content/v2/tasks/viec_pho_K6.json content/v2/tasks/viec_pho_K7.json content/v2/tasks/viec_pho_K8.json /app/content/v2/tasks/
COPY js/bridges.js js/roadgraph.js js/roadmarks.js js/roadnet.js /app/js/
COPY js/sidewalks.js js/signal_corridors.js js/signal_display.js js/signal_plan.js /app/js/
COPY js/skymodel.js js/traffic_boxes.js js/traffic_cache.js js/traffic_control.js /app/js/
COPY js/traffic_lanes.js js/traffic_movements.js js/traffic_path.js js/traffic_rules.js /app/js/
COPY js/hobby/kite_pose.js js/hobby/kite_sim.js /app/js/hobby/
COPY js/interior/special/data_chosat.js js/interior/special/data_nhahat.js js/interior/special/layout.js js/interior/special/places.js /app/js/interior/special/
COPY js/v2/shop_geometry_data.js js/v2/shop_geometry.js /app/js/v2/
COPY js/v2/solo/jobs4.js js/v2/solo/service_tour.js /app/js/v2/solo/
COPY lib/three.core.js lib/three.module.js /app/lib/
COPY lib/jsm/utils/BufferGeometryUtils.js /app/lib/jsm/utils/
COPY tools/ci_brand_grep.mjs tools/source_text_context.mjs /app/tools/
COPY tools/data/brand_denylist_extra.json tools/data/brand_grep_allow.json tools/data/brand_grep_baseline.json /app/tools/data/
COPY tools/gfx/patch_audit.mjs /app/tools/gfx/
COPY tools/v2/check_gifts.mjs /app/tools/v2/
COPY content/dot3q/ /app/content/dot3q/
COPY content/tour/ /app/content/tour/
COPY content/nq/board_templates.json /app/content/nq/board_templates.json
COPY content/nq/name_policy.json /app/content/nq/name_policy.json
COPY js/nq/board/rules.js /app/js/nq/board/rules.js
COPY js/nq/wall/wall.js /app/js/nq/wall/wall.js
COPY js/nq/tex/wall_tex.js /app/js/nq/tex/wall_tex.js
COPY content/nq/wall_seed.json /app/content/nq/wall_seed.json
COPY js/nq/site.js /app/js/nq/site.js
COPY content/talent/ /app/content/talent/
COPY js/talent/ /app/js/talent/
COPY js/talent/group/rank.js /app/js/talent/group/rank.js
COPY css/talent.css /app/css/talent.css
COPY assets/talent/ /app/assets/talent/
# Đợt 2 D2-10: js/shared/footprints.js (dời người kẹt trong nhà) giải mã RB + LM_POLY/LM_PARTS lúc khởi động
COPY js/buildings_real.js js/buildings_data.js js/landmark_polys.js js/rbdata.js /app/js/
COPY --from=deps /app/server/node_modules ./node_modules
# server code (+ admin page / chat filter lists when present; see the .dockerignore whitelist)
COPY server/ ./
# Fail the BUILD (not the first start) if an import is missing from the image: linking main.js resolves the whole
# static import graph; main.js only starts a server when run directly, so importing it has no side effect.
# Also prints whether uWebSockets.js loads (it must on trixie; otherwise the server uses the ws fallback).
RUN node --input-type=module -e "await import('/app/server/src/main.js'); const { createRequire } = await import('node:module'); try { createRequire('/app/server/package.json')('uWebSockets.js'); console.log('uWS: OK'); } catch (e) { console.log('uWS: NOT LOADABLE, ws fallback:', e.message); }" \
 && chmod -R a-w /app \
 && mkdir -p /data && chown node:node /data
# /data = DATA_DIR (compose mounts the named volume "gamedata" here; a fresh volume copies this owner): the owner's
# chat-filter edits from the admin page and the run marker used for crash alerts survive restarts
USER node
EXPOSE 9100 9101
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=3 CMD ["node", "/app/server/ops/healthcheck.mjs"]
STOPSIGNAL SIGTERM
# Mã bản dựng (git rev-parse --short HEAD, "+" = có sửa chưa commit) — mo-may-chu.ps1 truyền vào; /healthz trả "build" để
# script so với mã trên máy (vòng sửa 1 MP-2b, DEPLOY-VERSION-GAP). Đặt CUỐI để không phá bộ nhớ đệm của các lớp trên.
ARG HPMP_BUILD=dev
ENV HPMP_BUILD=${HPMP_BUILD}
CMD ["node", "/app/server/ops/container-main.mjs"]
