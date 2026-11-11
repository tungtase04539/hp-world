// Weather copy only; language and display hour are supplied by the caller.
export const WEATHER_LABELS = Object.freeze({
  vi: Object.freeze({
    clear: Object.freeze({ day: 'Nắng', night: 'Trời quang' }),
    cloudy: 'Nhiều mây',
    overcast: 'Âm u',
    drizzle: 'Mưa phùn / nồm',
    showers: 'Mưa rào',
    thunderstorm: 'Dông',
    fog: 'Sương sớm',
    cold: 'Gió mùa lạnh',
    humid: 'Nóng oi',
  }),
  en: Object.freeze({
    clear: Object.freeze({ day: 'Sunny', night: 'Clear skies' }),
    cloudy: 'Cloudy',
    overcast: 'Overcast',
    drizzle: 'Drizzle / damp',
    showers: 'Showers',
    thunderstorm: 'Thunderstorm',
    fog: 'Morning mist',
    cold: 'Cold monsoon wind',
    humid: 'Hot and humid',
  }),
});

export function weatherText(state, hour, language) {
  const labels = WEATHER_LABELS[language === 'en' ? 'en' : 'vi'];
  if (state === 'clear') return labels.clear[hour < 6 || hour >= 18 ? 'night' : 'day'];
  return Object.hasOwn(labels, state) ? labels[state] : state;
}
