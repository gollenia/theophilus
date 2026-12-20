import assert from 'node:assert/strict';
import test from 'node:test';
import {
    locationLabel,
    validWeatherData,
    weatherCondition,
    weatherDay,
} from '../../../resources/js/components/dashboard/widgets/weather/weather.ts';

test('weather codes describe sun, precipitation and unknown conditions', () => {
    assert.equal(weatherCondition(0).label, 'Klar');
    assert.equal(weatherCondition(63).icon, 'rain');
    assert.equal(weatherCondition(75).icon, 'snow');
    assert.equal(weatherCondition(99).icon, 'storm');
    assert.equal(weatherCondition(-1).label, 'Wetterlage unbekannt');
});

test('incomplete forecasts do not show misleading temperatures', () => {
    const data = {
        current: { temperature_2m: 12, weather_code: 3, is_day: 1 },
        daily: {
            time: Array(5).fill('2026-12-25'),
            weather_code: Array(5).fill(3),
            temperature_2m_max: Array(5).fill(12),
            temperature_2m_min: Array(5).fill(3),
        },
    };
    assert.equal(validWeatherData(data), true);
    assert.equal(validWeatherData({ ...data, daily: { ...data.daily, temperature_2m_max: [1, 2] } }), false);
    assert.equal(
        validWeatherData({ ...data, daily: { ...data.daily, weather_code: [3, 3, Number.NaN, 3, 3] } }),
        false,
    );
});

test('city names identify their region and date labels use the selected calendar date', () => {
    assert.equal(locationLabel({ name: 'Wien', region: 'Wien', country: 'Österreich' }), 'Wien, Österreich');
    assert.equal(
        locationLabel({ name: 'Salzburg', region: 'Salzburg', country: 'Österreich' }),
        'Salzburg, Österreich',
    );
    assert.match(weatherDay('2026-12-25'), /25/);
});
