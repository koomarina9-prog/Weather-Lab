import {getRemotionEnvironment, type CalculateMetadataFunction} from 'remotion';

export type Kind = 'clear' | 'cloud' | 'rain' | 'snow' | 'thunder' | 'fog';

export type Day = {
	readonly label: string;
	readonly weekday: string;
	readonly date: string;
	readonly kind: Kind;
	readonly min: number;
	readonly max: number;
	readonly pop: number;
};

export type Weather = {
	/** 오늘부터 최대 7일 */
	readonly days: readonly Day[];
	readonly place: string;
	readonly note: string;
	readonly kind: Kind;
	readonly night: boolean;
	readonly label: string;
	readonly temp: number;
	readonly feels: number;
	readonly humidity: number;
	readonly wind: number;
	readonly time: string;
	readonly hours: readonly {
		readonly label: string;
		readonly temp: number;
		readonly pop: number;
		readonly kind: Kind;
		readonly night: boolean;
	}[];
};

export type WeatherVideoProps = {
	/** 위치를 직접 정할 때만 적는다. 비워 두면 현재 위치를 확인한다 */
	readonly lat: number | null;
	readonly lon: number | null;
	/** 다른 날씨의 캐릭터를 미리 볼 때 쓴다. 화면에 '예시 날씨'로 표시된다 */
	readonly demo: Kind | null;
	readonly weather: Weather | null;
	readonly error: string | null;
};

export const weatherVideoDefaults: WeatherVideoProps = {lat: null, lon: null, demo: null, weather: null, error: null};

const CITY_HALL = {lat: 37.5663, lon: 126.9779};
const GEO_TIMEOUT = 12000;

// 권한 창에 답하지 않으면 브라우저가 계속 기다리므로 제한 시간을 따로 둔다
const locate = () =>
	new Promise<{lat: number; lon: number} | null>((resolve) => {
		if (getRemotionEnvironment().isRendering || typeof navigator === 'undefined' || !navigator.geolocation) {
			resolve(null);
			return;
		}
		const timer = setTimeout(() => resolve(null), GEO_TIMEOUT);
		navigator.geolocation.getCurrentPosition(
			({coords}) => {
				clearTimeout(timer);
				resolve({lat: coords.latitude, lon: coords.longitude});
			},
			() => {
				clearTimeout(timer);
				resolve(null);
			},
			{timeout: GEO_TIMEOUT, maximumAge: 10 * 60 * 1000},
		);
	});

const kindOf = (id: number): Kind =>
	id < 300 ? 'thunder' : id < 600 ? 'rain' : id < 700 ? 'snow' : id < 800 ? 'fog' : id <= 801 ? 'clear' : 'cloud';

const labelOf = (id: number) => {
	if (id < 300) return '천둥번개';
	if (id < 400) return '이슬비';
	if (id === 500) return '약한 비';
	if (id < 502) return '비';
	if (id < 505) return '강한 비';
	if (id === 511) return '어는 비';
	if (id < 600) return '소나기';
	if (id === 600) return '약한 눈';
	if (id === 602 || id === 622) return '많은 눈';
	if (id >= 611 && id <= 616) return '진눈깨비';
	if (id < 700) return '눈';
	if ([731, 751, 761, 762].includes(id)) return '먼지';
	if (id === 771) return '돌풍';
	if (id === 781) return '회오리바람';
	if (id < 800) return '안개';
	return id === 800 ? '맑음' : id === 801 ? '대체로 맑음' : id === 804 ? '흐림' : '구름 많음';
};

const DEMO_ID: Record<Kind, number> = {clear: 800, cloud: 804, rain: 501, snow: 601, thunder: 211, fog: 741};

const round = (n: number) => Math.round(n) || 0;

const load = async (path: string, at: {lat: number; lon: number}, key: string, signal: AbortSignal) => {
	// 위치는 날씨 확인에 충분한 약 1km 단위까지만 보낸다
	const query = `lat=${at.lat.toFixed(2)}&lon=${at.lon.toFixed(2)}&units=metric&appid=${key}`;
	const res = await fetch(`https://api.openweathermap.org/${path}${query}`, {signal});
	if (res.status === 401) throw new Error('날씨 키가 올바르지 않아요');
	if (res.status === 429) throw new Error('무료 사용량을 넘었어요. 잠시 뒤 다시 열어 주세요');
	if (!res.ok) throw new Error(`날씨 서비스가 응답하지 않아요 (${res.status})`);
	return res.json();
};

const WEEKDAYS = '일월화수목금토';

const toDay = (t: Date, i: number, rest: Pick<Day, 'kind' | 'min' | 'max' | 'pop'>): Day => ({
	label: i === 0 ? '오늘' : `${WEEKDAYS[t.getUTCDay()]} ${t.getUTCDate()}일`,
	weekday: i === 0 ? '오늘' : `${WEEKDAYS[t.getUTCDay()]}요일`,
	date: `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일`,
	...rest,
});

// One Call 3.0 구독이 있으면 7일 예보를 준다
const fromOneCall = (data: any): Day[] =>
	data.daily.slice(0, 7).map((d: any, i: number) =>
		toDay(new Date((d.dt + data.timezone_offset) * 1000), i, {
			kind: kindOf(d.weather[0].id),
			min: round(d.temp.min),
			max: round(d.temp.max),
			pop: Math.round((d.pop ?? 0) * 100),
		}),
	);

// 구독이 없으면 3시간 예보를 날짜별로 묶는다. 저녁까지 채워지지 않은 마지막 날은 뺀다
const fromThreeHourly = (list: any[], now: any): Day[] => {
	const groups = new Map<string, {t: Date; items: any[]}>();
	const add = (item: any) => {
		const t = new Date((item.dt + now.timezone) * 1000);
		const key = t.toISOString().slice(0, 10);
		const group = groups.get(key) ?? {t, items: []};
		group.items.push({...item, hour: t.getUTCHours()});
		groups.set(key, group);
	};
	add({dt: now.dt, main: now.main, weather: now.weather, pop: 0});
	list.forEach(add);
	return [...groups.values()]
		.filter(({items}, i) => i === 0 || items[items.length - 1].hour >= 18)
		.map(({t, items}, i) => {
			const temps = items.map((x) => x.main.temp);
			const wet = items.filter((x) => x.weather[0].id < 700 && x.pop >= 0.5).sort((a, b) => b.pop - a.pop)[0];
			const noon = [...items].sort((a, b) => Math.abs(a.hour - 13) - Math.abs(b.hour - 13))[0];
			return toDay(t, i, {
				kind: kindOf((wet ?? noon).weather[0].id),
				min: round(Math.min(...temps)),
				max: round(Math.max(...temps)),
				pop: Math.round(Math.max(...items.map((x) => x.pop ?? 0)) * 100),
			});
		});
};

const getWeather = async (props: WeatherVideoProps, signal: AbortSignal): Promise<Weather> => {
	const key = process.env.OPENWEATHER_API_KEY?.trim();
	if (!key) throw new Error('.env 파일에 OPENWEATHER_API_KEY가 없어요');
	const chosen = props.lat !== null && props.lon !== null ? {lat: props.lat, lon: props.lon} : null;
	const here = chosen ?? (await locate());
	const at = here ?? CITY_HALL;
	const [now, forecast, names, week] = await Promise.all([
		load('data/2.5/weather?', at, key, signal),
		load('data/2.5/forecast?', at, key, signal),
		here ? load('geo/1.0/reverse?limit=1&', at, key, signal).catch(() => []) : [],
		load('data/3.0/onecall?exclude=minutely,hourly,alerts&', at, key, signal).catch(() => null),
	]);
	const id = props.demo ? DEMO_ID[props.demo] : now.weather[0].id;
	// 그 지역의 시각으로 바꾼다
	const local = (dt: number) => new Date((dt + now.timezone) * 1000);
	const t = local(now.dt);
	return {
		place: here ? (names[0]?.local_names?.ko ?? names[0]?.name ?? now.name) : '서울시청',
		note: props.demo ? '예시 날씨' : here ? (chosen ? '지정한 위치' : '현재 위치') : '기본 위치',
		kind: kindOf(id),
		night: now.weather[0].icon.endsWith('n'),
		label: labelOf(id),
		temp: round(now.main.temp),
		feels: round(now.main.feels_like),
		humidity: round(now.main.humidity),
		wind: Math.round(now.wind.speed * 10) / 10,
		time: `${t.getUTCMonth() + 1}월 ${t.getUTCDate()}일 ${t.getUTCHours()}시 ${String(t.getUTCMinutes()).padStart(2, '0')}분`,
		days: week ? fromOneCall(week) : fromThreeHourly(forecast.list, now),
		hours: forecast.list.slice(0, 4).map((h: any) => ({
			label: `${local(h.dt).getUTCHours()}시`,
			temp: round(h.main.temp),
			pop: Math.round((h.pop ?? 0) * 100),
			kind: kindOf(h.weather[0].id),
			night: h.sys.pod === 'n',
		})),
	};
};

export const loadWeather: CalculateMetadataFunction<WeatherVideoProps> = async ({props, abortSignal}) => {
	try {
		return {props: {...props, weather: await getWeather(props, abortSignal), error: null}};
	} catch (err) {
		if (abortSignal.aborted) throw err;
		// 지어낸 날씨 대신 이유를 화면에 보여 준다
		const message = err instanceof TypeError ? '인터넷 연결을 확인해 주세요' : (err as Error).message;
		return {props: {...props, weather: null, error: message}};
	}
};
