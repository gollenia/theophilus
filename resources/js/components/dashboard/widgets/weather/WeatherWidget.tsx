import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudSnow, CloudSun, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useFormatters } from '@/i18n';
import { backgroundSignal } from '@/lib/backgroundSignal';
import { createRequestCache } from '@/lib/requestCache';
import type { Widget } from '../../dashboardTypes';
import { locationLabel, validWeatherData, type WeatherData, weatherCondition, weatherDay } from './weather';

const forecasts = createRequestCache<WeatherData>(15 * 60_000);
function WeatherIcon({ code, isDay = true }: { code: number; isDay?: boolean }) {
    const type = weatherCondition(code).icon;
    const Icon =
        type === 'sun'
            ? isDay
                ? Sun
                : Moon
            : type === 'cloud-sun'
              ? CloudSun
              : type === 'fog'
                ? CloudFog
                : type === 'rain'
                  ? CloudDrizzle
                  : type === 'snow'
                    ? CloudSnow
                    : type === 'storm'
                      ? CloudLightning
                      : Cloud;
    return <Icon aria-hidden="true" className="size-6 shrink-0 text-sky-500" />;
}

export function WeatherWidget({ settings }: { settings: Widget['weather'] }) {
    const { region } = useFormatters();
    const { t: tDash } = useTranslation('dashboard');

    const location = settings?.location;
    const [weather, setWeather] = useState<WeatherData | null>(null);
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const latitude = location?.latitude;
    const longitude = location?.longitude;

    useEffect(() => {
        if (latitude === undefined || longitude === undefined) return;
        let current: AbortController | undefined;
        function load() {
            current?.abort();
            current = new AbortController();
            const request = current;
            const params = new URLSearchParams({
                latitude: String(latitude),
                longitude: String(longitude),
                current: 'temperature_2m,weather_code,is_day',
                daily: 'weather_code,temperature_2m_max,temperature_2m_min',
                forecast_days: '5',
                timezone: 'auto',
            });
            const url = `https://api.open-meteo.com/v1/forecast?${params}`;
            forecasts
                .load(
                    url,
                    async (signal) => {
                        const response = await fetch(url, { signal: backgroundSignal(signal) });
                        if (!response.ok) throw new Error();
                        const data: WeatherData = await response.json();
                        if (!validWeatherData(data)) throw new Error();
                        return data;
                    },
                    request.signal,
                )
                .then((data) => {
                    if (request.signal.aborted) return;
                    setWeather(data);
                    setError(false);
                })
                .catch(() => {
                    if (!request.signal.aborted) setError(true);
                });
        }
        setWeather(null);
        setError(false);
        load();
        const timer = setInterval(load, 15 * 60 * 1000);
        return () => {
            clearInterval(timer);
            current?.abort();
        };
    }, [latitude, longitude, retry]);

    if (!location) return <p className="text-sm text-muted-foreground">{tDash('chooseCity')}</p>;
    if (error && !weather)
        return (
            <div className="space-y-2 text-sm">
                <p role="status">{tDash('weatherError')}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setRetry((value) => value + 1)}>
                    {tDash('retry')}
                </Button>
            </div>
        );
    if (!weather)
        return (
            <p role="status" className="text-sm text-muted-foreground">
                {tDash('loadingWeather')}
            </p>
        );

    return (
        <div className="flex min-h-full flex-col gap-3">
            <p className="text-sm font-medium">{locationLabel(location)}</p>
            {settings?.mode === 'forecast' ? (
                <div className="space-y-2">
                    {weather.daily.time.slice(0, 5).map((date, index) => {
                        const code = weather.daily.weather_code[index];
                        return (
                            <div key={date} className="flex items-center gap-2 text-sm">
                                <span className="w-20 shrink-0">
                                    {index === 0 ? tDash('today') : weatherDay(date, region)}
                                </span>
                                <WeatherIcon code={code} />
                                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                    {weatherCondition(code, tDash).label}
                                </span>
                                <span className="shrink-0 tabular-nums">
                                    {Math.round(weather.daily.temperature_2m_max[index])}°{' '}
                                    <span className="text-muted-foreground">
                                        / {Math.round(weather.daily.temperature_2m_min[index])}°
                                    </span>
                                </span>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="flex items-center gap-3">
                    <WeatherIcon code={weather.current.weather_code} isDay={weather.current.is_day === 1} />
                    <span className="text-3xl font-semibold tabular-nums">
                        {Math.round(weather.current.temperature_2m)}°C
                    </span>
                    <span className="text-sm text-muted-foreground">
                        {weatherCondition(weather.current.weather_code, tDash).label}
                    </span>
                </div>
            )}
            {error && (
                <p role="status" className="text-xs text-muted-foreground">
                    {tDash('stale')}
                </p>
            )}
            <p className="mt-auto text-xs text-muted-foreground">
                {tDash('weatherData')}{' '}
                <a
                    href="https://open-meteo.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                >
                    Open-Meteo
                </a>{' '}
                ·{' '}
                <a
                    href="https://creativecommons.org/licenses/by/4.0/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                >
                    CC BY 4.0
                </a>
            </p>
        </div>
    );
}
