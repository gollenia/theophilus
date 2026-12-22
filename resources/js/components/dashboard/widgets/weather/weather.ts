import de from '../../../../locales/de/dashboard.json' with { type: 'json' };

type WeatherKey =
    | 'clearSky'
    | 'partlyCloudy'
    | 'overcast'
    | 'fog'
    | 'drizzle'
    | 'rain'
    | 'snow'
    | 'storm'
    | 'unknownWeather';
export type WeatherCondition = {
    label: string;
    icon: 'sun' | 'cloud-sun' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
};

export type WeatherData = {
    current: { temperature_2m: number; weather_code: number; is_day: number };
    daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
};

export function validWeatherData(data: WeatherData): boolean {
    return (
        Number.isFinite(data.current?.temperature_2m) &&
        Number.isFinite(data.current?.weather_code) &&
        Array.isArray(data.daily?.time) &&
        data.daily.time.length >= 5 &&
        data.daily.time.slice(0, 5).every((date) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) &&
        [data.daily.weather_code, data.daily.temperature_2m_max, data.daily.temperature_2m_min].every(
            (values) => Array.isArray(values) && values.length >= 5 && values.slice(0, 5).every(Number.isFinite),
        )
    );
}

export function weatherCondition(
    code: number,
    translate: (key: WeatherKey) => string = (key) => de[key],
): WeatherCondition {
    if (code === 0) return { label: translate('clearSky'), icon: 'sun' };
    if (code === 1 || code === 2) return { label: translate('partlyCloudy'), icon: 'cloud-sun' };
    if (code === 3) return { label: translate('overcast'), icon: 'cloud' };
    if (code === 45 || code === 48) return { label: translate('fog'), icon: 'fog' };
    if ([51, 53, 55, 56, 57].includes(code)) return { label: translate('drizzle'), icon: 'rain' };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: translate('rain'), icon: 'rain' };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: translate('snow'), icon: 'snow' };
    if ([95, 96, 99].includes(code)) return { label: translate('storm'), icon: 'storm' };
    return { label: translate('unknownWeather'), icon: 'cloud' };
}

export function weatherDay(date: string, region = 'de-AT'): string {
    const [year, month, day] = date.split('-').map(Number);
    return new Intl.DateTimeFormat(region, { weekday: 'short', day: 'numeric', month: 'numeric' }).format(
        new Date(year, month - 1, day, 12),
    );
}

export function locationLabel(location: { name: string; region?: string; country?: string }): string {
    return [location.name, location.region, location.country]
        .filter((part, i, all) => part && all.indexOf(part) === i)
        .join(', ');
}
