// Công tắc thời tiết phía máy khách (chủ dự án 18/11/2026: "Bỏ thời tiết đi nhé" — mọi nền tảng, kể cả PC).
// Tắt = luôn trời quang: không mưa/dông/sương/âm u, đường khô, không tiếng mưa/gió, nhãn "Nắng"/"Trời quang".
// GIỮ NGUYÊN mã thời tiết (js/weather.js lịch ENV5, js/weatherfx.js) để bật lại sau: đổi WEATHER_LIVE = true.
// QA: ?weather=on (chỉ trang được qaAllowed) chạy lại lịch thật; __hp.weather.force('showers') vẫn dùng được.
// Máy chủ KHÔNG đọc tệp này (server/src/* gọi thẳng createWeatherSchedule) — xem KNOWLEDGE §thời tiết.
export const WEATHER_LIVE = false;

/** search = location.search; qa = qaAllowed() của trang. */
export function weatherLive(search = globalThis.location?.search ?? '', qa = false) {
  if (WEATHER_LIVE) return true;
  if (!qa || typeof search !== 'string') return false;
  return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('weather') === 'on';
}

// Trời quang tuyệt đối = preset clear của weather.js (gió .1 như trời quang cũ: diều vẫn bay — wind 0 làm diều rơi
// ở bãi nội đô 07–11h/20h; tiếng gió thời tiết .1×.035 ≈ không nghe, gust chỉ khi gió ≥ .45).
// from = 'clear' để tod.weatherLight/fog2 không nội suy từ trạng thái lịch cũ (vd. dông → quang).
export function clearWeather(sample = {}) {
  return {
    ...sample, state: 'clear', from: 'clear', cloud: .4, precipitation: 0, humidity: .45, fog: 0, wind: .1,
    windVector: { x: .1, z: .03 }, wetness: 0, temperatureBand: 'mild', riverFog: false,
  };
}
