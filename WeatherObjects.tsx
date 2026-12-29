import {loadFont as loadJua} from '@remotion/google-fonts/Jua';
import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import React, {createContext, useContext, useEffect, useState} from 'react';
import {Easing, Interactive, interpolate, random, spring, useCurrentFrame, useDelayRender, useVideoConfig, type InteractivitySchema} from 'remotion';
import {MiniIcon, WeatherCharacter} from './WeatherCharacter';
import {flushSync} from 'react-dom';
import type {Kind, Weather} from './weatherData';

// Studio에서 고를 수 있는 객체들. 화면 배치와 문구는 WeatherVideo.tsx에 있다
const noto = loadFont('normal', {weights: ['700', '900'], ignoreTooManyRequestsWarning: true});
const jua = loadJua('normal', {ignoreTooManyRequestsWarning: true});
const fontsReady = Promise.all([noto.waitUntilDone(), jua.waitUntilDone()]);

export const WEATHER_FRAMES = 450;
export const WeatherContext = createContext<Weather | null>(null);

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const SHADOW = '0 4px 18px rgba(6,24,58,0.55)';
const ROW = 106;
type Styled = {readonly style?: React.CSSProperties};

const num = (description: string, value: number, step = 1, min?: number, max?: number) =>
	({type: 'number', default: value, description, step, min, max, hiddenFromList: false}) as const;
const color = (description: string, value: string) => ({type: 'color', default: value, description}) as const;
const text = (description: string) => ({type: 'string', default: '', description}) as const;
const bool = (description: string, value: boolean) => ({type: 'boolean', default: value, description}) as const;

/* ---------- 날씨 문구 ---------- */

const wetKinds: readonly Kind[] = ['rain', 'snow', 'thunder'];
const degrees = (n: number) => (n < 0 ? `영하 ${-n}도` : `${n}도`);

const summarize = (w: Weather) => {
	const cold = w.days.reduce((a, b) => (b.min < a.min ? b : a));
	const warm = w.days.reduce((a, b) => (b.max > a.max ? b : a));
	const wet = w.days.filter((d) => wetKinds.includes(d.kind));
	const snow = wet.some((d) => d.kind === 'snow');
	const rain = wet.some((d) => d.kind !== 'snow');
	const name = snow && rain ? '비나 눈' : snow ? '눈' : '비';
	const big: readonly [string, string] = wet.length
		? [`${name} 소식 ${wet.length}일`, rain ? '우산 챙겨요' : '눈길 조심해요']
		: cold.min <= 0
			? ['비·눈 소식 없고', '추위만 조심해요']
			: warm.max >= 30
				? ['비·눈 소식 없고', '더위만 조심해요']
				: ['비·눈 소식 없이', '지나가요'];
	const last = wet.length
		? `${name} 소식은|${wet.length > 1 ? `${wet[0].weekday}부터` : wet[0].weekday}|있어요`
		: '비나 눈|소식은|없어요';
	return {cold, warm, big, last};
};

// 문구 속 {기온} 같은 자리를 실제 날씨로 바꾼다
const fill = (template: string, w: Weather | null, progress = 1) => {
	if (!w) return template;
	const {cold, warm, big, last} = summarize(w);
	const values: Record<string, string | number> = {
		지역: w.place,
		위치구분: w.note,
		날씨: w.label,
		기온: Math.round(w.temp * progress) || 0,
		기온말: degrees(w.temp),
		체감: w.feels,
		습도: w.humidity,
		바람: w.wind,
		시각: w.time,
		일수: w.days.length,
		시작일: w.days[0].date,
		마지막일: w.days[w.days.length - 1].date,
		추운요일: cold.weekday,
		추운기온: degrees(cold.min),
		따뜻한요일: warm.weekday,
		따뜻한기온: degrees(warm.max),
		비눈소식: last,
		요약1: big[0],
		요약2: big[1],
	};
	return template.replace(/\{([^{}]+)\}/g, (all, key) => String(values[key.trim()] ?? all));
};

/* ---------- 글자 ---------- */

type Enter = 'none' | 'fade' | 'pop' | 'rise';

const useMotion = (enter: Enter, exit: boolean): React.CSSProperties => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const fade = enter === 'none' ? 1 : interpolate(frame, [0, 7], [0, 1], clamp);
	const out = exit ? interpolate(frame, [durationInFrames - 8, durationInFrames - 1], [1, 0], clamp) : 1;
	const p = spring({frame, fps, config: {damping: 12, stiffness: 150}});
	return {
		opacity: Math.min(fade, out),
		scale: enter === 'pop' ? String(0.8 + 0.2 * p) : undefined,
		translate: enter === 'rise' ? `0 ${(1 - p) * 30}px` : undefined,
	};
};

const motionSchema = {
	enter: {type: 'enum', default: 'none', description: '등장 효과', variants: {none: {}, fade: {}, pop: {}, rise: {}}},
	exit: bool('끝에서 사라지기', false),
} as const satisfies InteractivitySchema;

type TextProps = Styled & {
	readonly text: string;
	readonly accent?: string;
	readonly countUp?: boolean;
	readonly shrink?: boolean;
	readonly shadow?: boolean;
	readonly enter?: Enter;
	readonly exit?: boolean;
};

const WeatherTextInner: React.FC<TextProps> = ({text: template, accent = '#FFD43B', countUp = false, shrink = false, shadow = true, enter = 'none', exit = false, style}) => {
	const frame = useCurrentFrame();
	const w = useContext(WeatherContext);
	const motion = useMotion(enter, exit);
	const progress = countUp ? interpolate(frame, [12, 44], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)}) : 1;
	const content = fill(template, w, progress);
	const size = Number(style?.fontSize ?? 48);
	const fontSize = shrink ? Math.min(size, Number(style?.width ?? 936) / Math.max(1, content.length * 0.98)) : size;
	return (
		<div style={{position: 'absolute', textShadow: shadow ? SHADOW : 'none', ...style, fontSize}}>
			<div style={motion}>
				{/* *별표* 사이의 글자는 강조색으로 칠한다 */}
				{content.split('*').map((part, i) => (i % 2 ? <span key={i} style={{color: accent}}>{part}</span> : part))}
			</div>
		</div>
	);
};

export const WeatherText = Interactive.create({
	Component: WeatherTextInner,
	schema: {
		text: text('문구'),
		accent: color('강조색 (*별표* 안)', '#FFD43B'),
		countUp: bool('숫자 올라가기', false),
		shrink: bool('길면 자동으로 줄이기', false),
		shadow: bool('글자 그림자', true),
		...motionSchema,
		...Interactive.textSchema,
	},
});

// Caret Swap: 커서가 커져 앞 문구를 먹고, 다시 줄어든 뒤 새 문구를 타자 친다
// 움직임 참고: https://remocn.dev/docs/typography/caret-swap
const SWAP_LEAD = 7;
const SWAP_EXPAND = 6;
const SWAP_COLLAPSE = 7;
const SWAP_IDLE = 7;
const plain = (value: string) => value.replace(/\*/g, '');
const textWidth = (value: string) => [...value].reduce((sum, c) => sum + (c === ' ' ? 0.3 : /[\x00-\x7f]/.test(c) ? 0.55 : 0.9), 0);

type CaretSwapProps = Styled & {
	readonly fromText: string;
	readonly toText: string;
	readonly swapAt?: number;
	readonly typeSpeed?: number;
	readonly toSize?: number;
	readonly accent?: string;
	readonly caretColor?: string;
	readonly caretColorEnd?: string;
	readonly exit?: boolean;
};

const CaretSwapInner: React.FC<CaretSwapProps> = ({
	fromText,
	toText,
	swapAt = 150,
	typeSpeed = 4,
	toSize = 104,
	accent = '#FFD43B',
	caretColor = '#FF4DAA',
	caretColorEnd = '#8A5CF6',
	exit = false,
	style,
}) => {
	const frame = useCurrentFrame();
	const w = useContext(WeatherContext);
	const motion = useMotion('none', exit);
	const from = fill(fromText, w);
	const to = fill(toText, w);
	const fromSize = Number(style?.fontSize ?? 76);
	const eaten = swapAt + SWAP_EXPAND;
	const collapsed = eaten + SWAP_COLLAPSE;
	const typeStart = collapsed + SWAP_IDLE;
	const expand = interpolate(frame, [swapAt, eaten], [0, 1], {...clamp, easing: Easing.bezier(0.6, 0, 0.8, 0.4)});
	const collapse = interpolate(frame, [eaten, collapsed], [0, 1], {...clamp, easing: Easing.bezier(0.2, 0.7, 0.3, 1)});
	const settle = interpolate(frame, [collapsed, typeStart], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});

	// 글자 사이 간격이 조금씩 줄어 뒤로 갈수록 빨라진다
	const total = plain(to).length;
	let typed = 0;
	let at = typeStart;
	while (typed < total && at <= frame) {
		typed++;
		at += typeSpeed * 0.94 ** typed;
	}

	const done = typed === total;
	const blink = done || frame < typeStart ? Math.floor(Math.max(0, frame - at) / 8) % 2 === 0 : true;
	const size = fromSize + (toSize - fromSize) * settle;
	const caretWidth = size * 0.08;
	const bar: React.CSSProperties = {position: 'absolute', top: '50%', height: size * 1.1, marginTop: size * -0.55, borderRadius: size * 0.03, background: `linear-gradient(${caretColor}, ${caretColorEnd})`};
	const cover = frame < eaten ? expand : 1 - collapse;
	const fade = frame < eaten ? 100 - 90 * expand : 10 + 90 * collapse;
	const mask = frame >= swapAt && cover > 0 ? `linear-gradient(90deg, black ${fade}%, transparent)` : undefined;
	// 새 문구가 시작될 자리로 커서가 미끄러진다
	const shift = ((textWidth(from) * fromSize - textWidth(plain(to)) * toSize) / 2) * settle;
	const line: React.CSSProperties = {position: 'absolute', left: '50%', top: '50%', translate: '-50% -50%', whiteSpace: 'pre', lineHeight: 1.15, textShadow: SHADOW};

	let seen = 0;
	return (
		<div style={{position: 'absolute', height: 130, ...style}}>
			<div style={{...motion, position: 'absolute', inset: 0}}>
				{frame < typeStart ? (
					<div style={{...line, fontSize: fromSize}}>
						<span style={{visibility: frame < eaten ? 'visible' : 'hidden'}}>{from}</span>
						{frame >= swapAt - SWAP_LEAD ? (
							<div
								style={{
									...bar,
									...(frame < eaten ? {right: -caretWidth * 1.75} : {left: shift}),
									width: `calc(${cover * 100}% + ${caretWidth * (1 + 0.75 * cover)}px)`,
									WebkitMaskImage: mask,
									maskImage: mask,
								}}
							/>
						) : null}
					</div>
				) : (
					<div style={{...line, fontSize: toSize}}>
						{/* 전체 폭을 미리 잡아 두어 타자 치는 동안 줄이 흔들리지 않는다 */}
						{to.split('*').map((part, i) => (
							<span key={i} style={{color: i % 2 ? accent : undefined}}>
								{[...part].map((char, j) => {
									const index = seen++;
									return (
										<span key={j} style={{position: 'relative', visibility: index < typed ? 'visible' : 'hidden'}}>
											{char}
											{index === typed - 1 && blink ? <span style={{...bar, left: `calc(100% + ${size * 0.06}px)`, width: caretWidth}} /> : null}
										</span>
									);
								})}
							</span>
						))}
					</div>
				)}
			</div>
		</div>
	);
};

export const CaretSwap = Interactive.create({
	Component: CaretSwapInner,
	schema: {
		fromText: text('앞 문구'),
		toText: text('바뀐 뒤 문구'),
		swapAt: {...num('바뀌는 시점 (프레임)', 150, 1, 0), keyframable: false},
		typeSpeed: {...num('타자 속도 (글자당 프레임)', 4, 0.5, 0.5, 20), keyframable: false},
		toSize: num('바뀐 뒤 글자 크기', 104, 1, 8),
		accent: color('강조색 (*별표* 안)', '#FFD43B'),
		caretColor: color('커서 위쪽 색', '#FF4DAA'),
		caretColorEnd: color('커서 아래쪽 색', '#8A5CF6'),
		exit: bool('끝에서 사라지기', false),
		...Interactive.textSchema,
	},
});

// Kinetic Center Build: 단어가 오른쪽에서 들어오며 앞 단어를 왼쪽으로 밀고, 줄은 늘 가운데에 있다
// 움직임 참고: https://remocn.dev/docs/typography/kinetic-center-build
type KineticProps = Styled & {
	readonly text: string;
	readonly accent?: string;
	readonly wordFrames?: number;
	readonly entryOffset?: number;
	readonly exit?: boolean;
};

const measure = (words: readonly string[], font: string) => {
	const ctx = document.createElement('canvas').getContext('2d');
	if (!ctx) return words.map(() => 0);
	ctx.font = font;
	return words.map((word) => ctx.measureText(word).width);
};

const KineticCenterInner: React.FC<KineticProps> = ({text: template, accent = '#FFD43B', wordFrames = 13, entryOffset = 150, exit = false, style}) => {
	const frame = useCurrentFrame();
	const w = useContext(WeatherContext);
	const motion = useMotion('none', exit);
	const {delayRender, continueRender} = useDelayRender();
	const [, setFontReady] = useState('');
	const size = Number(style?.fontSize ?? 108);
	const font = `${style?.fontWeight ?? 400} ${size}px ${style?.fontFamily ?? 'Jua'}`;
	const content = fill(template, w);

	// 글꼴이 준비된 뒤 단어 폭을 다시 잰다
	useEffect(() => {
		const handle = delayRender('글꼴 준비');
		let active = true;
		const done = () => {
			// 다시 잰 폭이 화면에 반영된 다음에 장면을 찍게 한다
			if (active) flushSync(() => setFontReady(font + content));
			continueRender(handle);
		};
		fontsReady.then(() => document.fonts.load(font, content)).then(done, done);
		return () => {
			active = false;
			continueRender(handle);
		};
	}, [font, content, delayRender, continueRender]);

	let strong = false;
	const words = content.split(' ').filter(Boolean).map((raw) => {
		const starts = raw.startsWith('*');
		const on = strong || starts;
		strong = (raw.match(/\*/g) ?? []).length % 2 ? !strong : strong;
		return {word: plain(raw), on};
	});
	const widths = measure(words.map(({word}) => word), font);
	const gap = size * 0.26;
	const startOf = (i: number) => (i === 0 ? 0 : 10 + (i - 1) * wordFrames);
	const ease = {...clamp, easing: Easing.bezier(0.2, 0.8, 0.2, 1)};
	const travel = words.map((_, i) => interpolate(frame, [startOf(i), startOf(i) + 9], [0, 1], ease));
	const lefts = widths.map((_, i) => widths.slice(0, i).reduce((sum, v) => sum + v + gap, 0));
	// 단어가 하나 들어올 때마다 줄 전체가 그 폭의 절반만큼 왼쪽으로 밀린다
	const lineWidth = widths.reduce((sum, v, i) => sum + (i ? v + gap : v) * (i ? travel[i] : 1), 0);

	return (
		<div style={{position: 'absolute', height: size * 1.2, textShadow: SHADOW, ...style}}>
			<div style={{...motion, position: 'absolute', inset: 0}}>
				{words.map(({word, on}, i) => {
					const p = interpolate(frame, [startOf(i), startOf(i) + wordFrames], [0, 1], ease);
					const x = lefts[i] - lineWidth / 2 + (i ? (1 - travel[i]) * entryOffset : 0);
					return (
						<div
							key={i}
							style={{
								position: 'absolute',
								left: '50%',
								top: 0,
								whiteSpace: 'nowrap',
								color: on ? accent : undefined,
								opacity: p,
								translate: `${x}px ${i ? 0 : (1 - travel[0]) * 14}px`,
								scale: String(0.97 + 0.03 * p),
								filter: p < 1 ? `blur(${(1 - p) * 6}px)` : undefined,
							}}
						>
							{word}
						</div>
					);
				})}
			</div>
		</div>
	);
};

export const KineticCenter = Interactive.create({
	Component: KineticCenterInner,
	schema: {
		text: text('문구 (띄어쓰기마다 한 단어씩)'),
		wordFrames: {...num('단어 간격 (프레임)', 13, 1, 2, 60), keyframable: false},
		entryOffset: num('들어오는 거리', 150, 1, 0),
		accent: color('강조색 (*별표* 안)', '#FFD43B'),
		exit: bool('끝에서 사라지기', false),
		...Interactive.textSchema,
	},
});

// Shimmer Sweep: 이미 보이는 글자 위로 비스듬한 빛이 왼쪽에서 오른쪽으로 지나간다
// 움직임 참고: https://remocn.dev/docs/typography/shimmer-sweep
type ShimmerProps = Styled & {
	readonly text: string;
	readonly shineColor?: string;
	readonly sweepAt?: number;
	readonly sweepFrames?: number;
	readonly repeatEvery?: number;
	readonly shrink?: boolean;
	readonly exit?: boolean;
};

const ShimmerInner: React.FC<ShimmerProps> = ({text: template, shineColor = '#FFFFFF', sweepAt = 15, sweepFrames = 48, repeatEvery = 200, shrink = false, exit = false, style}) => {
	const frame = useCurrentFrame();
	const w = useContext(WeatherContext);
	const motion = useMotion('none', exit);
	const content = fill(template, w);
	const size = Number(style?.fontSize ?? 128);
	const fontSize = shrink ? Math.min(size, Number(style?.width ?? 936) / Math.max(1, content.length * 0.98)) : size;
	const since = frame - sweepAt;
	const local = repeatEvery > 0 && since > 0 ? since % Math.max(repeatEvery, sweepFrames) : since;
	const position = interpolate(local, [0, sweepFrames], [200, -100], clamp);
	return (
		<div style={{position: 'absolute', textShadow: SHADOW, ...style, fontSize}}>
			<div style={motion}>
				<span style={{position: 'relative', display: 'inline-block'}}>
					{content}
					<span
						aria-hidden
						style={{
							position: 'absolute',
							inset: 0,
							color: 'transparent',
							textShadow: 'none',
							WebkitBackgroundClip: 'text',
							backgroundClip: 'text',
							backgroundImage: `linear-gradient(110deg, transparent 32%, ${shineColor} 47%, ${shineColor} 53%, transparent 68%)`,
							backgroundSize: '200% 100%',
							backgroundRepeat: 'no-repeat',
							backgroundPosition: `${position}% 50%`,
						}}
					>
						{content}
					</span>
				</span>
			</div>
		</div>
	);
};

export const ShimmerText = Interactive.create({
	Component: ShimmerInner,
	schema: {
		text: text('문구'),
		shineColor: color('빛 색', '#FFFFFF'),
		sweepAt: {...num('빛이 시작되는 시점 (프레임)', 15, 1, 0), keyframable: false},
		sweepFrames: {...num('빛이 지나가는 시간 (프레임)', 48, 1, 5), keyframable: false},
		repeatEvery: {...num('반복 간격 (프레임, 0이면 한 번)', 200, 1, 0), keyframable: false},
		shrink: bool('길면 자동으로 줄이기', false),
		exit: bool('끝에서 사라지기', false),
		...Interactive.textSchema,
	},
});

const ChipInner: React.FC<Styled & {readonly text: string; readonly pin?: boolean; readonly pinColor?: string; readonly enter?: Enter; readonly exit?: boolean}> = ({
	text: template,
	pin = false,
	pinColor = '#FFD43B',
	enter = 'none',
	exit = false,
	style,
}) => {
	const frame = useCurrentFrame();
	const w = useContext(WeatherContext);
	const motion = useMotion(enter, exit);
	return (
		<div style={{position: 'absolute', left: 0, right: 0, margin: '0 auto', width: 'fit-content', height: 68, borderRadius: 34, ...style, backgroundColor: undefined}}>
			<div style={{...motion, height: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 14, padding: '0 28px', borderRadius: 'inherit', backgroundColor: style?.backgroundColor, border: '2px solid rgba(255,255,255,0.5)'}}>
				{pin ? (
					<svg width={30} height={38} viewBox="0 0 30 38" style={{translate: `0 ${-3 * Math.abs(loop(frame, 10))}px`}}>
						<path d="M15 38C5 26 0 20 0 14A15 14 0 0 1 30 14C30 20 25 26 15 38Z" fill={pinColor} />
						<circle cx={15} cy={14} r={6} fill="#0E1A2B" />
					</svg>
				) : null}
				{fill(template, w)}
			</div>
		</div>
	);
};

export const Chip = Interactive.create({
	Component: ChipInner,
	schema: {
		text: text('문구'),
		pin: bool('위치 핀 보이기', false),
		pinColor: color('핀 색', '#FFD43B'),
		...motionSchema,
		...Interactive.textSchema,
		...Interactive.backgroundSchema,
	},
});

const CaptionInner: React.FC<
	Styled & {readonly text: string; readonly wordFrames?: number; readonly highlight?: string; readonly highlightText?: string; readonly followWeek?: boolean}
> = ({text: template, wordFrames = 22, highlight = '#FFD43B', highlightText = '#0E1A2B', followWeek = false, style}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const w = useContext(WeatherContext);
	const words = fill(template, w).split('|');
	return (
		<div
			style={{
				position: 'absolute',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				gap: 4,
				// 예보 날수가 7일보다 적으면 짧아진 카드 바로 아래로 올라간다
				marginTop: followWeek && w ? (w.days.length - 7) * ROW : 0,
				...style,
			}}
		>
			{words.map((word, i) => {
				const on = frame >= i * wordFrames && (frame < (i + 1) * wordFrames || i === words.length - 1);
				const pop = spring({frame: frame - i * wordFrames, fps, config: {damping: 12, stiffness: 180}});
				return (
					<span
						key={i}
						style={{
							padding: '4px 13px 8px',
							borderRadius: 18,
							opacity: interpolate(frame, [0, 6], [0, 1], clamp),
							color: on ? highlightText : undefined,
							background: on ? highlight : 'transparent',
							textShadow: on ? 'none' : SHADOW,
							scale: String(on ? 0.88 + 0.16 * pop : 1),
						}}
					>
						{word}
					</span>
				);
			})}
		</div>
	);
};

export const Caption = Interactive.create({
	Component: CaptionInner,
	schema: {
		text: text('자막 ( | 로 단어 나누기)'),
		wordFrames: num('단어당 프레임', 22, 1, 1),
		highlight: color('강조 상자 색', '#FFD43B'),
		highlightText: color('강조 글자 색', '#0E1A2B'),
		followWeek: bool('주간 카드 아래에 붙이기', false),
		...Interactive.textSchema,
	},
});

/* ---------- 유리 카드와 그 안의 항목 ---------- */

const GlassInner: React.FC<
	Styled & {readonly tint?: string; readonly blur?: number; readonly borderColor?: string; readonly fitDays?: boolean; readonly children?: React.ReactNode}
> = ({tint = 'rgba(12,40,92,0.4)', blur = 9, borderColor = 'rgba(255,255,255,0.55)', fitDays = false, style, children}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	const w = useContext(WeatherContext);
	const leave = interpolate(frame, [durationInFrames - 13, durationInFrames - 1], [0, 1], {...clamp, easing: Easing.in(Easing.cubic)});
	const p = spring({frame, fps, config: {damping: 16, stiffness: 120}}) * (1 - leave);
	const shine = interpolate(frame, [18, 58], [-500, 1200], {...clamp, easing: Easing.inOut(Easing.cubic)});
	return (
		<div style={{position: 'absolute', ...style, ...(fitDays && w ? {height: w.days.length * ROW + 40} : null)}}>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					boxSizing: 'border-box',
					borderRadius: 'inherit',
					overflow: 'hidden',
					translate: `0 ${(1 - p) * 140}px`,
					opacity: Math.min(1, Math.max(0, p * 1.6)),
					background: `linear-gradient(135deg, rgba(120,170,230,0.34), rgba(120,170,230,0) 45%), ${tint}`,
					backdropFilter: `blur(${blur}px) saturate(1.3)`,
					border: `2px solid ${borderColor}`,
					boxShadow: 'inset 0 3px 0 rgba(255,255,255,0.5), inset 0 -26px 50px rgba(255,255,255,0.1), 0 30px 60px rgba(6,24,58,0.28)',
				}}
			>
				<div style={{position: 'absolute', left: shine, top: -100, width: 160, height: 1100, rotate: '22deg', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.32), rgba(255,255,255,0))'}} />
				{children}
			</div>
		</div>
	);
};

export const GlassCard = Interactive.create({
	Component: GlassInner,
	schema: {
		tint: color('유리 색', 'rgba(12,40,92,0.4)'),
		blur: num('유리 흐림', 9, 1, 0, 40),
		borderColor: color('테두리 색', 'rgba(255,255,255,0.55)'),
		fitDays: bool('예보 날수에 높이 맞추기', false),
		...Interactive.borderRadiusSchema,
	},
});

const StatInner: React.FC<Styled & {readonly label: string; readonly value: string; readonly valueSize?: number}> = ({label, value, valueSize = 58, style}) => {
	const w = useContext(WeatherContext);
	const motion = useMotion('rise', false);
	return (
		<div style={{position: 'absolute', textAlign: 'center', ...style}}>
			<div style={motion}>
				<div>{fill(label, w)}</div>
				<div style={{fontFamily: 'Jua', fontSize: valueSize, lineHeight: 1.2}}>{fill(value, w)}</div>
			</div>
		</div>
	);
};

export const Stat = Interactive.create({
	Component: StatInner,
	schema: {label: text('이름'), value: text('값'), valueSize: num('값 글자 크기', 58, 1, 8), ...Interactive.textSchema},
});

const HourInner: React.FC<Styled & {readonly slot: number; readonly tempSize?: number; readonly showPop?: boolean}> = ({slot, tempSize = 48, showPop = true, style}) => {
	const h = useContext(WeatherContext)?.hours[slot - 1];
	const motion = useMotion('pop', false);
	return (
		<div style={{position: 'absolute', ...style}}>
			{h ? (
				<div style={{...motion, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
					<div style={{lineHeight: 1.2}}>{h.label}</div>
					<MiniIcon kind={h.kind} night={h.night} />
					<div style={{fontFamily: 'Jua', fontSize: tempSize, lineHeight: 1.1}}>{h.temp}°</div>
					{showPop ? <div style={{fontSize: 26, lineHeight: 1.3}}>강수 {h.pop}%</div> : null}
				</div>
			) : null}
		</div>
	);
};

export const HourForecast = Interactive.create({
	Component: HourInner,
	schema: {
		slot: {...num('몇 번째 시간 (1~4)', 1, 1, 1, 4), integer: true, keyframable: false},
		tempSize: num('기온 글자 크기', 48, 1, 8),
		showPop: bool('강수 확률 보이기', true),
		...Interactive.textSchema,
	},
});

const DayInner: React.FC<
	Styled & {readonly day: number; readonly minColor?: string; readonly maxColor?: string; readonly barFrom?: string; readonly barTo?: string; readonly barHeight?: number}
> = ({day, minColor = '#BFE3FF', maxColor = '#FFD43B', barFrom = '#7CC8FF', barTo = '#FFD43B', barHeight = 18, style}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const w = useContext(WeatherContext);
	const d = w?.days[day - 1];
	if (!w || !d) return null;
	const low = Math.min(...w.days.map((x) => x.min));
	const span = Math.max(1, Math.max(...w.days.map((x) => x.max)) - low);
	const p = spring({frame, fps, config: {damping: 15}});
	const grow = interpolate(frame, [10, 36], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
	const size = Number(style?.fontSize ?? 46);
	return (
		<div style={{position: 'absolute', height: ROW, ...style}}>
			<div style={{height: '100%', boxSizing: 'border-box', padding: '0 26px', display: 'flex', alignItems: 'center', opacity: Math.min(1, Math.max(0, p)), translate: `${(1 - p) * 90}px 0`}}>
				<div style={{width: 156}}>{d.label}</div>
				<div style={{width: 84, scale: '0.84', transformOrigin: 'left center'}}>
					<MiniIcon kind={d.kind} night={false} />
				</div>
				<div style={{width: 96, textAlign: 'center', fontFamily: 'Noto Sans KR', fontSize: size * 0.65, color: d.pop >= 50 ? '#9FE0FF' : undefined}}>{d.pop}%</div>
				<div style={{width: 104, textAlign: 'right', color: minColor}}>{d.min}°</div>
				<div style={{flex: 1, height: barHeight, margin: '0 22px', borderRadius: barHeight / 2, background: 'rgba(6,24,58,0.35)', position: 'relative'}}>
					<div
						style={{
							position: 'absolute',
							top: 0,
							bottom: 0,
							left: `${Math.min(((d.min - low) / span) * 100, 94)}%`,
							width: `${Math.max(((d.max - d.min) / span) * 100, 6) * grow}%`,
							borderRadius: barHeight / 2,
							background: `linear-gradient(90deg, ${barFrom}, ${barTo})`,
						}}
					/>
				</div>
				<div style={{width: 92, color: maxColor}}>{d.max}°</div>
			</div>
		</div>
	);
};

export const DayForecast = Interactive.create({
	Component: DayInner,
	schema: {
		day: {...num('며칠째 (1=오늘)', 1, 1, 1, 7), integer: true, keyframable: false},
		minColor: color('최저 기온 색', '#BFE3FF'),
		maxColor: color('최고 기온 색', '#FFD43B'),
		barFrom: color('막대 시작 색', '#7CC8FF'),
		barTo: color('막대 끝 색', '#FFD43B'),
		barHeight: num('막대 두께', 18, 1, 2, 60),
		...Interactive.textSchema,
	},
});

const HighlightInner: React.FC<Styled & {readonly target: 'cold' | 'warm'}> = ({target, style}) => {
	const w = useContext(WeatherContext);
	if (!w) return null;
	return <div style={{position: 'absolute', left: 20, right: 20, height: ROW, ...style, top: 20 + w.days.indexOf(summarize(w)[target]) * ROW}} />;
};

export const DayHighlight = Interactive.create({
	Component: HighlightInner,
	schema: {
		target: {type: 'enum', default: 'cold', description: '강조할 날', variants: {cold: {}, warm: {}}},
		...Interactive.backgroundSchema,
		...Interactive.borderRadiusSchema,
	},
});

/* ---------- 하늘과 캐릭터 ---------- */

// 모든 움직임이 15초에 정확히 맞아떨어져 반복 재생해도 끊기지 않는다
const loop = (frame: number, cycles: number) => Math.sin((frame / WEATHER_FRAMES) * Math.PI * 2 * cycles);

const SKY: Record<Kind, readonly [string, string, string]> = {
	clear: ['#0F56B8', '#2F86D8', '#6DB4EC'],
	cloud: ['#4B6584', '#6A86A5', '#93A9C0'],
	rain: ['#2C3E5C', '#435C7E', '#647E9E'],
	snow: ['#4A6FA5', '#6C92C4', '#A3BFDF'],
	thunder: ['#20233F', '#383E66', '#59618C'],
	fog: ['#5F6F80', '#7D8C9B', '#9DA9B4'],
};

const useSky = () => {
	const w = useContext(WeatherContext);
	return {kind: w?.kind ?? ('cloud' as Kind), night: w?.night ?? false};
};

const SkyInner: React.FC<{readonly auto?: boolean; readonly topColor?: string; readonly middleColor?: string; readonly bottomColor?: string}> = ({
	auto = true,
	topColor = '#0F56B8',
	middleColor = '#2F86D8',
	bottomColor = '#6DB4EC',
}) => {
	const frame = useCurrentFrame();
	const {kind, night} = useSky();
	const [a, b, c] = !auto ? [topColor, middleColor, bottomColor] : night ? ['#0A1338', '#1B2A66', '#45508F'] : SKY[kind];
	const flash = kind === 'thunder' && frame > 10 ? Math.max(0, 1 - (frame % 150) / 10) * 0.45 : 0;
	return (
		<>
			<div style={{position: 'absolute', inset: 0, background: `linear-gradient(${a}, ${b} 55%, ${c})`}} />
			<div style={{position: 'absolute', inset: 0, background: '#fff', opacity: flash}} />
		</>
	);
};

export const Sky = Interactive.create({
	Component: SkyInner,
	layout: 'absolute-fill',
	schema: {
		auto: bool('날씨에 맞는 색 자동', true),
		topColor: color('위쪽 색 (자동 끄면 적용)', '#0F56B8'),
		middleColor: color('가운데 색', '#2F86D8'),
		bottomColor: color('아래쪽 색', '#6DB4EC'),
	},
});

const SunlightInner: React.FC<Styled & {readonly glow?: string}> = ({glow = 'rgba(255,240,180,0.75)', style}) => {
	const frame = useCurrentFrame();
	const {kind, night} = useSky();
	if (kind !== 'clear' || night) return null;
	return (
		<div style={{position: 'absolute', ...style}}>
			<div style={{width: '100%', height: '100%', background: `radial-gradient(circle closest-side, ${glow}, transparent)`, scale: String(1 + 0.06 * loop(frame, 3))}} />
		</div>
	);
};

export const Sunlight = Interactive.create({Component: SunlightInner, schema: {glow: color('빛 색', 'rgba(255,240,180,0.75)')}});

const StarsInner: React.FC<{readonly count?: number}> = ({count = 60}) => {
	const frame = useCurrentFrame();
	if (!useSky().night) return null;
	return (
		<>
			{Array.from({length: Math.round(count)}, (_, i) => (
				<div key={i} style={{position: 'absolute', left: random(`sx${i}`) * 1080, top: random(`sy${i}`) * 1300, width: 3 + random(`ss${i}`) * 5, aspectRatio: '1', borderRadius: '50%', background: '#fff', opacity: 0.55 + 0.4 * loop(frame + i * 37, 5)}} />
			))}
		</>
	);
};

export const Stars = Interactive.create({Component: StarsInner, layout: 'absolute-fill', schema: {count: num('별 개수', 60, 1, 0, 300)}});

const CloudInner: React.FC<Styled & {readonly start?: number; readonly laps?: number; readonly fill?: string}> = ({start = 0, laps = 1, fill: paint = '#FFFFFF', style}) => {
	const frame = useCurrentFrame();
	const {kind, night} = useSky();
	const x = (((start + (frame / WEATHER_FRAMES) * laps) % 1) + 1) % 1;
	return (
		<div style={{position: 'absolute', width: 620, height: 240, left: x * 1700 - 620, ...style}}>
			<svg width="100%" height="100%" viewBox="0 0 310 120" style={{display: 'block', opacity: night ? 0.21 : kind === 'clear' ? 0.5 : 0.75}}>
				<path d="M60 112C20 112 10 74 44 66C44 34 84 22 108 42C124 6 184 8 194 46C232 34 262 60 250 84C276 90 270 112 244 112Z" fill={paint} />
			</svg>
		</div>
	);
};

export const Cloud = Interactive.create({
	Component: CloudInner,
	schema: {
		start: num('시작 위치 (0~1)', 0, 0.01, 0, 1),
		laps: {...num('15초 동안 지나가는 횟수', 1, 1, -5, 5), integer: true},
		fill: color('구름 색', '#FFFFFF'),
	},
});

const FallingInner: React.FC<{readonly amount?: number; readonly drop?: string}> = ({amount = 85, drop = '#FFFFFF'}) => {
	const frame = useCurrentFrame();
	const {kind} = useSky();
	if (!wetKinds.includes(kind)) return null;
	const snow = kind === 'snow';
	return (
		<>
			{Array.from({length: Math.round(amount)}, (_, i) => {
				const cycles = snow ? 1 + (i % 3) : 13 + (i % 6);
				const y = ((random(`y${i}`) + (frame / WEATHER_FRAMES) * cycles) % 1) * 2060 - 100;
				const x = random(`x${i}`) * 1140 - 30;
				const size = 8 + random(`r${i}`) * 14;
				return (
					<div
						key={i}
						style={{
							position: 'absolute',
							left: snow ? x + 26 * loop(frame + i * 29, 4) : x,
							top: y,
							width: snow ? size : 4,
							height: snow ? size : 60,
							borderRadius: 20,
							background: drop,
							opacity: snow ? 0.85 : 0.4,
							rotate: snow ? undefined : '8deg',
						}}
					/>
				);
			})}
		</>
	);
};

export const RainSnow = Interactive.create({
	Component: FallingInner,
	layout: 'absolute-fill',
	schema: {amount: num('양', 85, 1, 0, 400), drop: color('색', '#FFFFFF')},
});

type CharacterProps = Styled & {readonly size?: number; readonly rangeX?: number; readonly topY?: number; readonly bottomY?: number};

const CharacterInner: React.FC<CharacterProps> = ({size = 200, rangeX = 405, topY = 116, bottomY = 510, style}) => {
	const frame = useCurrentFrame();
	const {kind, night} = useSky();
	// 화면 위쪽에서 제목을 가리지 않게 왼쪽 → 제목 위 → 오른쪽으로 둘러 갔다가 돌아온다
	const at = (f: number) => {
		const r = Math.max(1, Math.min(150, rangeX, bottomY - topY));
		const side = Math.max(0, bottomY - topY - r);
		const arc = (r * Math.PI) / 2;
		const half = side + arc + rangeX - r;
		const s = -half * Math.cos((f / WEATHER_FRAMES) * Math.PI * 2);
		const d = Math.abs(s);
		const flat = rangeX - r;
		const turn = Math.min(Math.max(d - flat, 0), arc) / r;
		const dx = Math.min(d, flat) + r * Math.sin(turn);
		const y = topY + r * (1 - Math.cos(turn)) + Math.max(0, d - flat - arc);
		return {x: 540 + Math.sign(s) * dx, y: y + 8 * loop(f, 12)};
	};
	const {x, y} = at(frame);
	const hop = loop(frame, 15);
	return (
		<div style={{position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, ...style}}>
			<div style={{rotate: `${(at(frame + 1).x - x) * 1.1}deg`, scale: `${1 - hop * 0.03} ${1 + hop * 0.03}`, filter: 'drop-shadow(0 18px 18px rgba(6,24,58,0.35))'}}>
				<WeatherCharacter kind={kind} night={night} frame={frame} size={size} />
			</div>
		</div>
	);
};

export const Character = Interactive.create({
	Component: CharacterInner,
	schema: {
		size: num('크기', 200, 5, 40, 900),
		rangeX: num('좌우로 움직이는 폭', 405, 5, 0, 540),
		topY: num('가장 높은 위치', 116, 2, 0, 1920),
		bottomY: num('가장 낮은 위치', 510, 5, 0, 1920),
	},
});
