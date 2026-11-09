# XB5b9FUFUBF — lõi dây T3 ban đêm

Bản sửa trên nền `b803b65` đã hết quầng sáng ở mẫu trời đêm c2_walk CPU và đạt gate tương phản/quầng mới, nhưng **chưa đạt toàn bộ alias/coverage**. Không dùng PASS mỹ thuật để nhận GO. Chưa đo GPU thật; reviewer cần chụp lại AMD 890M.

T3 đổi fringe10→6px mỗi phía, tail0,75→0,30, distance1→4m; màu dây xa linear×0,9→×0,25. Dùng exposure hiện có: `lowLight=smoothstep(1.2,3.5,toneMappingExposure)`, trộn lõi về3px, màu đen, coverage và distance-alpha về1 ở đêm. Fade near/far/cull giữ nguyên. Core T3 dùng `1-smoothstep(max(0,h-.5),h+1.5,e)`; các profile khác giữ công thức cũ. Không đổi ánh sáng toàn cảnh, ID, RNG, vị trí, topology, cull hoặc ngân sách. `oldWireChanges=[]`.

Gate mỹ thuật không-GPU đọc lại RGBA cùng trạng thái bật/tắt dây sau compositor, camera c2_walk1280×720 lúc21:00. Mẫu lấy theo geometry trong cửa sổ trời cố định `[100,0,800,200]`, không chọn theo độ sáng: ba lát25/50/75% mỗi segment dài≥12px và cách dây khác≥14px. Dây biến mất vẫn nằm trong mẫu số. Tương phản là trung bình trị tuyệt đối trong lõi±1px; đo thêm dấu để chặn dây sáng hơn trời. Bề rộng lõi tại50%peak, support tại max(2/255,10%peak), kể cả quầng tách rời. Fixture chứa pixel/geometry và hash nguồn; test không khởi động GPU.

| Mỹ thuật CPU | Candidate | Legacy / ngưỡng |
|---|---:|---:|
| Số lát cắt độc lập | 5 | 4 |
| Tương phản lõi trung bình | 0,0179883922 | 0,0286237908 |
| Tỷ lệ tương phản | 0,628442 | ≥0,6 |
| Quầng/lõi lớn nhất | 1,5 | ≤3 |
| Sáng hơn trời lớn nhất | 0 | ≤2/255 |

Gate này chỉ chứng minh các lát cắt trời được ghi lại. Ảnh đêm vẫn có bó gần dày/tối hơn legacy; không nhận mỹ thuật toàn cảnh đã hoàn tất. Ảnh10:00 mờ/sáng ở cả hai nhánh. Không dùng SwiftShader để kết luận FPS, frame time, draw-call hay fill-cost.

| Pose CPU (tỷ lệ candidate/legacy) | Alias ≤0,5 | Coverage ≥1 | Kết quả |
|---|---:|---:|---|
| T3 c2_walk640×360 | 0,684105 | 1,285402 | FAIL alias |
| T3 tangle_1 | 0,092714 | 0,938936 | FAIL coverage |
| T3 tangle_2 | 0,264070 | 1,289824 | PASS |
| T3 tangle_3 | 0,204402 | 1,245740 | PASS |
| T1 c2_walk | 0,380957 | 1,297532 | PASS |
| T3 c2_walk1280×720 bổ sung | 0,741138 | 1,327092 | coverage PASS; alias ghi tham khảo như contract nền |

Phép đo mới dùng nguyên byte `tools/qa/gfx/wire_alias.mjs` (SHA `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf`):32 mẫu spatial fixed-state, nominal10s, DPR1, noon12, không post/MSAA. Giữ camera SHA `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`, legacy props SHA `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a`; kiểm ma trận trước/sau và giữa hai arm. Runner ngoài repo của job cũ không được cấp; harness phục hồi từ `street_shots.mjs`, lưu nguyên mã và SHA tại evidence. Mỗi pose làm nóng shadow map tĩnh rồi dùng lại trong pan; dây không cast shadow. Asset full thiếu được ánh xạ sang lite có sẵn, cùng cách ở mọi arm. Không nhận là kiểm full-asset/GPU.

Ảnh cuối ở `/work/evidence/xb5b9fufubf/`, candidate phía trên trong ảnh ghép:

| Kích thước | 21:00 | 10:00 |
|---|---|---|
| PC1280×720 | `compare_1280_720_21.png` | `compare_1280_720_10.png` |
| Điện thoại ngang844×390 | `compare_844_390_21.png` | `compare_844_390_10.png` |

PNG riêng trong `candidate_final_t3/` và `legacy_static_t3/`, tên `art_<w>_<h>_<hour>.png`; RGBA bật/tắt và geometry ở `raw_*.gz`. Hai arm đều chọn nhân vật, vào solo, title đã ẩn; điện thoại dùng ngang, không bị chặn dọc. Đã mở kiểm ảnh đêm PC/điện thoại và ảnh ngày PC. Art legacy ghi position/quaternion/FOV nhưng metadata full camera bị ghi đè trong runner cũ; full matrices lấy từ chính metric PC cùng pose/viewport, đối chiếu chính xác ba trường đó và ghi provenance trong fixture (`legacy_camera_metadata.json`). Không giả là ma trận đọc trực tiếp lúc art.

Nguồn placement/wires/seed/poles/cull/street_data nguyên byte so base; replay input thật và pin ID/pose/seq vẫn đạt. `inventory_equivalence.json` chứng minh meshes chỉ đổi màu xa, counts/bounds/topology nguyên. Repin world/budget sau chứng minh tương đương; không quét lại14.175camera, không sửa counts/ngưỡng. Plan cuối31.987dây/3.071item; hash JSON thô khác biểu diễn hash luồng công bố, ghi riêng trong `final_stream_audit.json`. Các hash luồng canonical T3/T2/T2M/T1/T0 giữ đúng nền; không thay pin.

Các lệnh tái lập (trong evidence, từ gốc repo):

```sh
node /work/evidence/xb5b9fufubf/harness_final.mjs --name candidate_final_t3 --tier 3 --flag gfx2=street --alias --art
node /work/evidence/xb5b9fufubf/harness_final.mjs --name candidate_final_t1 --tier 1 --flag gfx2=street --views c2_walk --alias --no-pc
node /work/evidence/xb5b9fufubf/harness_final.mjs --name legacy_t1 --tier 1 --arm legacy --views c2_walk --alias --no-pc
node /work/evidence/xb5b9fufubf/collect_metrics.mjs
node /work/evidence/xb5b9fufubf/collect_art.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b9_contract.test.mjs tests/gfx_wire_art.test.mjs tests/gfx_street_parts.test.mjs tests/gfx_street_qa.test.mjs tests/gfx_street_hook.test.mjs
node /work/attach/primer/test_select.mjs --base b803b65 --run
```

Kiểm thử hiện có: công thức/profile3/3, subset contract bất biến7/7, street mesh/hook/QA9/9, art2/2; test mới profile thất bại trên base fringe10/tail0,75/distance1 (`profile_on_base_final.log`). Bộ tập trung cùng fixture cuối:19pass/1fail,0skip/TODO (contract8/9, art2/2, street9/9); lỗi duy nhất là alias/coverage T3 nêu trên. Bộ chọn test đang chạy. Không nới alias/coverage. Smoke đầu `/opt/box/game-shot.mjs` vào game nhưng FAIL do full GLB thiếu; lưu `/work/evidence/shots/xb5b9fufubf-entry/`. Bốn arm đo cuối (T3 candidate/legacy và T1 candidate/legacy) fallback lite đều không có lỗi JS/request/GLB. `metric.json.gz` và `art.json.gz` đã thay bằng đo mới đúng hash nguồn cuối; không repin số đo cũ. Diag trong summary; `tools/diag.mjs`/tour qua launcher Windows/GPU lock không chạy trong hộp; thiếu herokit audit là giới hạn nền. Các thử nóng sai uniform, timeout và lần đo trượt giữ trong evidence; không dùng làm fixture nghiệm thu.

STATUS: PARTIAL — mỹ thuật CPU đạt nhưng alias c2_walk và coverage tangle_1 còn trượt; chưa đo GPU thật.
