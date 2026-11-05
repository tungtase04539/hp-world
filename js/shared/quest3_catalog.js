// Stable Đợt 3 identifiers. Never derive persisted IDs from display text.
export const PASSPORT_IDS = Object.freeze(['station', 'opera', 'quanhoa', 'lechan', 'lake', 'market', 'cathedral', 'postoffice', 'museum', 'bridge', 'port', 'dennghe', 'dinhhk', 'chuahang']);
export const NPC_IDS = Object.freeze(['man_ga', 'nghiem_buu', 'thao_hoa', 'loc_ho', 'truc_so', 'yen_tra', 'hien_lai', 'binh_giao', 'phuc_anh', 'sau_bien3', 'mai_nhac', 'linh_sang', 'linh_toi','tour_toan','tour_nu','tour_hong','tour_minh','tour_lam','tour_thoa','tour_bay']);
export const JOB_IDS = Object.freeze(['shipper', 'xeom', 'taxi', 'quancoc', 'guide', 'photographer', 'fisher', 'musician']);
export const STARTER_ITEMS = Object.freeze(['starter_jacket', 'starter_helmet', 'starter_bag', 'starter_ticket']);
export const TUTORIAL_IDS = Object.freeze(Array.from({ length: 14 }, (_, i) => `T${i}`));
export const QUEST_KINDS = Object.freeze(['tutorial', 'main', 'side', 'daily', 'weekly', 'job', 'season', 'achievement', 'collection']);
export const STEP_KINDS = Object.freeze(['goto', 'talk', 'deliver', 'collect', 'ride', 'photo', 'wait', 'interact', 'consume', 'emote', 'sit', 'job', 'choice', 'quiz', 'intro', 'stamp', 'fact', 'postcard', 'event', 'job_rank', 'own', 'buy', 'npc_level', 'quality_streak', 'v2_bus']);
export const QUEST_STATUSES = Object.freeze(['draft', 'reviewed', 'live', 'retired']);
export const PROGRESS_STATUSES = Object.freeze(['locked', 'active', 'done', 'claimed', 'skipped']);
export const REPEAT_MODES = Object.freeze(['once', 'daily', 'weekly', 'cooldown']);
export const PHASES = Object.freeze(['personal', 'party', 'world']);
export const FEATURE_FLAGS = Object.freeze(['QUEST3_ENABLED', 'QUEST3_TICKET_ENABLED', 'QUEST3_XE2_BIKE_SEAT_READY', 'QUEST3_XE2_CAR_SEAT_READY', 'QUEST3_DOSON_READY']);
export const TARGET_KEYS = Object.freeze(['landmarkId', 'npcId', 'zoneId', 'serviceId']);
