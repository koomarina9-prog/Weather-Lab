import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
	Interactive,
	Solid,
} from 'remotion';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const GREEN = '#0E5A43';
const PAPER = '#F1F5EE';
const INK = '#10261E';
const SUN = '#FFB627';
const MARGIN = 80;

export const CARD_FRAMES = 90; // 장당 3초
export const FADE_FRAMES = 18; // 전환 0.6초

type Art = 'desk' | 'timer' | 'calendar' | 'note';

type Card =
	| {readonly kind: 'cover'; readonly title: readonly string[]; readonly sub: string}
	| {
			readonly kind: 'body';
			readonly title: readonly string[];
			readonly bullets: readonly [string, string];
			readonly art: Art;
	  }
	| {readonly kind: 'cta'; readonly title: readonly string[]; readonly button: string};

export type CardNewsProps = {readonly cards: readonly Card[]};

export const cardNewsDuration = (count: number) =>
	count * CARD_FRAMES - (count - 1) * FADE_FRAMES;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const useEnter = (delay: number, duration = 18) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({frame: frame - delay, fps, config: {damping: 200}, durationInFrames: duration});
};

const Rise: React.FC<{
	readonly delay: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({delay, style, children}) => {
	const p = useEnter(delay);
	return (
		<div style={{...style, opacity: p, translate: `0 ${(1 - p) * 28}px`}}>{children}</div>
	);
};

// 60분 시계판에서 20분(1/3)만큼 채워지는 타이머
export const Dial: React.FC<{
	readonly size: number;
	readonly progress: number;
	readonly face: string;
	readonly tick: string;
}> = ({size, progress, face, tick}) => (
	<svg width={size} height={size} viewBox="0 0 400 400" style={{display: 'block'}}>
		<circle cx={200} cy={200} r={196} fill={face} />
		<circle
			cx={200}
			cy={200}
			r={75}
			fill="none"
			stroke={SUN}
			strokeWidth={150}
			pathLength={1}
			strokeDasharray={`${progress / 3} 1`}
			transform="rotate(-90 200 200)"
		/>
		{Array.from({length: 12}, (_, i) => (
			<line
				key={i}
				x1={200}
				y1={18}
				x2={200}
				y2={i % 4 === 0 ? 46 : 34}
				stroke={tick}
				strokeWidth={i % 4 === 0 ? 10 : 6}
				strokeLinecap="round"
				transform={`rotate(${i * 30} 200 200)`}
			/>
		))}
		<line
			x1={200}
			y1={200}
			x2={200}
			y2={62}
			stroke={tick}
			strokeWidth={12}
			strokeLinecap="round"
			transform={`rotate(${progress * 120} 200 200)`}
		/>
		<circle cx={200} cy={200} r={16} fill={tick} />
	</svg>
);

export const Illustration: React.FC<{readonly art: Art}> = ({art}) => {
	const frame = useCurrentFrame();
	const p = interpolate(frame, [20, 58], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
	if (art === 'timer') {
		return <Dial size={380} progress={p} face="#fff" tick={INK} />;
	}

	if (art === 'desk') {
		return (
			<svg width={460} height={380} viewBox="0 0 460 380">
				<rect x={20} y={250} width={420} height={26} rx={8} fill={INK} />
				<rect x={56} y={276} width={22} height={100} fill={INK} />
				<rect x={382} y={276} width={22} height={100} fill={INK} />
				<path d="M150 236Q190 208 230 236Q270 208 310 236V166Q270 138 230 166Q190 138 150 166Z" fill="#fff" stroke={GREEN} strokeWidth={10} strokeLinejoin="round" />
				<line x1={230} y1={166} x2={230} y2={236} stroke={GREEN} strokeWidth={10} />
				<g style={{translate: `0 ${(1 - p) * -90}px`, opacity: p}}>
					<path d="M230 130C196 90 182 72 182 50A48 48 0 0 1 278 50C278 72 264 90 230 130Z" fill={SUN} />
					<circle cx={230} cy={50} r={18} fill={PAPER} />
				</g>
			</svg>
		);
	}

	if (art === 'calendar') {
		return (
			<svg width={420} height={380} viewBox="0 0 420 380">
				<rect x={10} y={30} width={400} height={340} rx={24} fill="#fff" />
				<path d="M10 54A24 24 0 0 1 34 30H386A24 24 0 0 1 410 54V104H10Z" fill={GREEN} />
				<rect x={96} y={4} width={18} height={56} rx={9} fill={INK} />
				<rect x={306} y={4} width={18} height={56} rx={9} fill={INK} />
				{Array.from({length: 12}, (_, i) => {
					const on = interpolate(p * 9, [i, i + 1], [0, 1], clamp);
					const cx = 75 + (i % 4) * 90;
					const cy = 158 + Math.floor(i / 4) * 78;
					return (
						<g key={i}>
							<circle cx={cx} cy={cy} r={27} fill="none" stroke="#CBD8CF" strokeWidth={6} />
							<circle cx={cx} cy={cy} r={30 * on} fill={SUN} />
						</g>
					);
				})}
			</svg>
		);
	}

	return (
		<svg width={420} height={380} viewBox="0 0 420 380">
			<rect x={30} y={20} width={330} height={350} rx={20} fill="#fff" />
			<rect x={30} y={20} width={34} height={350} rx={17} fill={GREEN} />
			{[110, 230, 290].map((y) => (
				<line key={y} x1={100} y1={y} x2={320} y2={y} stroke="#CBD8CF" strokeWidth={10} strokeLinecap="round" />
			))}
			<line x1={100} y1={170} x2={100 + 220 * p} y2={170} stroke={SUN} strokeWidth={22} strokeLinecap="round" />
			<g transform={`translate(${100 + 220 * p} 164) rotate(35)`}>
				<path d="M0 0L-15 -30V-130H15V-30Z" fill={INK} />
			</g>
		</svg>
	);
};

export const Steps: React.FC<{readonly index: number; readonly total: number; readonly dark: boolean}> = ({
	index,
	total,
	dark,
}) => {
	const frame = useCurrentFrame();
	return (
		<div style={{position: 'absolute', left: MARGIN, right: MARGIN, top: 60, display: 'flex', gap: 12}}>
			{Array.from({length: total}, (_, i) => {
				const filled =
					i < index ? 1 : i === index ? interpolate(frame, [0, CARD_FRAMES - FADE_FRAMES], [0, 1], clamp) : 0;
				return (
					<div
						key={i}
						style={{
							flex: 1,
							height: 10,
							borderRadius: 5,
							overflow: 'hidden',
							background: dark ? 'rgba(255,255,255,0.25)' : '#CBD8CF',
						}}
					>
						<div style={{width: `${filled * 100}%`, height: '100%', background: dark ? SUN : GREEN}} />
					</div>
				);
			})}
		</div>
	);
};

const Title: React.FC<{readonly lines: readonly string[]; readonly size: number}> = ({lines, size}) => (
	<div style={{fontSize: size, fontWeight: 900, lineHeight: 1.2, letterSpacing: -size * 0.035}}>
		{lines.map((line) => (
			<div key={line}>{line}</div>
		))}
	</div>
);

const Cover: React.FC<{readonly card: Extract<Card, {kind: 'cover'}>}> = ({card}) => {
	const frame = useCurrentFrame();
	const p = interpolate(frame, [6, 54], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
	return (
		<>
			<div style={{position: 'absolute', right: -70, bottom: -70}}>
				<Dial size={640} progress={p} face={PAPER} tick={INK} />
			</div>
			{/* 첫 프레임이 썸네일로 쓰이므로 제목은 처음부터 보인다 */}
			<div style={{position: 'absolute', left: MARGIN, top: 136}}>
				<Title lines={card.title} size={158} />
			</div>
			<Rise delay={10} style={{position: 'absolute', left: MARGIN, top: 560, fontSize: 42, fontWeight: 700}}>
				{card.sub}
			</Rise>
		</>
	);
};

const Body: React.FC<{readonly card: Extract<Card, {kind: 'body'}>}> = ({card}) => (
	<>
		<Rise delay={10} style={{position: 'absolute', left: MARGIN, top: 130}}>
			<Title lines={card.title} size={96} />
		</Rise>
		<div style={{position: 'absolute', left: MARGIN, top: 412}}>
			{card.bullets.map((text, i) => (
				<Rise
					key={text}
					delay={18 + i * 8}
					style={{display: 'flex', alignItems: 'center', gap: 24, height: 80, fontSize: 46, fontWeight: 700}}
				>
					<svg width={44} height={44} viewBox="0 0 44 44">
						<circle cx={22} cy={22} r={22} fill={GREEN} />
						<path d="M12 23L19 30L33 15" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
					</svg>
					{text}
				</Rise>
			))}
		</div>
		<Rise delay={14} style={{position: 'absolute', right: MARGIN, bottom: 72}}>
			<Illustration art={card.art} />
		</Rise>
	</>
);

const Cta: React.FC<{readonly card: Extract<Card, {kind: 'cta'}>}> = ({card}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: frame - 22, fps, config: {damping: 13, stiffness: 150}});
	const pulse = interpolate(frame, [54, 61, 74], [0, 1, 0], {
		...clamp,
		easing: Easing.inOut(Easing.quad),
	});
	return (
		<>
			<Rise delay={10} style={{position: 'absolute', left: MARGIN, top: 230}}>
				<Title lines={card.title} size={124} />
			</Rise>
			<div
				style={{
					position: 'absolute',
					left: MARGIN,
					top: 640,
					height: 180,
					padding: '0 76px',
					borderRadius: 90,
					display: 'flex',
					alignItems: 'center',
					background: SUN,
					color: INK,
					fontSize: 84,
					fontWeight: 900,
					letterSpacing: -2,
					opacity: interpolate(pop, [0, 0.4], [0, 1], clamp),
					scale: String(interpolate(pop, [0, 1], [0.75, 1]) + pulse * 0.06),
				}}
			>
				{card.button}
			</div>
		</>
	);
};

const CardView: React.FC<{readonly card: Card; readonly index: number; readonly total: number}> = ({
	card,
	index,
	total,
}) => {
	const dark = card.kind !== 'body';
	return (
		<AbsoluteFill
			style={{
				background: dark ? GREEN : PAPER,
				color: dark ? '#fff' : INK,
				fontFamily,
				whiteSpace: 'nowrap',
				overflow: 'hidden',
			}}
		>
			{card.kind === 'cover' ? <Cover card={card} /> : null}
			{card.kind === 'body' ? <Body card={card} /> : null}
			{card.kind === 'cta' ? <Cta card={card} /> : null}
			<Steps index={index} total={total} dark={dark} />
			<div
				style={{
					position: 'absolute',
					left: MARGIN,
					bottom: 72,
					fontSize: 32,
					fontWeight: 700,
					fontVariantNumeric: 'tabular-nums',
				}}
			>
				{index + 1} / {total}
			</div>
		</AbsoluteFill>
	);
};

export const CardNews: React.FC<CardNewsProps> = ({cards}) => (
	<>
		<AbsoluteFill style={{background: GREEN}}>
			<TransitionSeries>
				{cards.map((card, i) => (
					<React.Fragment key={card.title.join(' ')}>
						{i > 0 ? (
							<TransitionSeries.Transition
								presentation={fade()}
								timing={linearTiming({durationInFrames: FADE_FRAMES})}
							/>
						) : null}
						<TransitionSeries.Sequence name={`${i + 1}장`} durationInFrames={CARD_FRAMES}>
							<CardView card={card} index={i} total={cards.length} />
						</TransitionSeries.Sequence>
					</React.Fragment>
				))}
			</TransitionSeries>
		</AbsoluteFill>
		<Interactive.Div
			name="Text"
			style={{
				position: 'absolute',
				translate: '462.6px 481.3px',
				fontFamily: 'sans-serif',
				fontSize: 81,
				color: 'white'
			}}
		>Text</Interactive.Div>
		<Interactive.Div
			name="Text"
			style={{
				position: 'absolute',
				translate: '462.6px 481.3px',
				fontFamily: 'sans-serif',
				fontSize: 81,
				color: 'white'
			}}
		>Text</Interactive.Div>
		<Solid width={1080} height={1080} color="gray" style={{position: 'absolute'}} />
	</>
);

export const cardNewsDefaults: CardNewsProps = {
	cards: [
		{kind: 'cover', title: ['하루 20분', '공부법'], sub: '매일 이어 가는 4단계'},
		{
			kind: 'body',
			title: ['공부 자리를', '하나로 정해요'],
			bullets: ['매일 같은 자리에 앉기', '책상 위에는 책만 두기'],
			art: 'desk',
		},
		{
			kind: 'body',
			title: ['20분만', '타이머를 켜요'],
			bullets: ['휴대폰은 손 닿지 않는 곳에', '알람이 울리면 바로 멈추기'],
			art: 'timer',
		},
		{
			kind: 'body',
			title: ['끝나면', '달력에 표시해요'],
			bullets: ['공부한 날에 동그라미 하나', '빠진 날은 다음 날 다시 시작'],
			art: 'calendar',
		},
		{
			kind: 'body',
			title: ['배운 것을', '한 줄로 남겨요'],
			bullets: ['오늘 배운 것 한 문장 쓰기', '내일 시작할 때 먼저 읽기'],
			art: 'note',
		},
		{kind: 'cta', title: ['오늘 20분,', '시작해 볼까요?'], button: '저장 · 공유'},
	],
};
