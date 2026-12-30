import {PoppingWordCaptions} from './popping-word-captions.element';
import {WordHighlightCaptions} from './word-highlight-captions.element';
import {Audio, Video} from '@remotion/media';
import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Sequence,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
	staticFile,
	Solid,
	Marker,
	Track,
} from 'remotion';
import {CarvedText} from './CarvedText';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const NAVY = '#0B1526';
const PANEL = '#13213A';
const LINE = '#2A3B5C';
const RED = '#E0423A';
const MUTED = '#B8C8E6';
const MARGIN = 120;

type Stat = {
	// value가 있으면 0부터 올라가는 숫자, 없으면 text를 그대로 표시
	readonly value?: number;
	readonly text?: string;
	readonly prefix?: string;
	readonly unit?: string;
	readonly label: string;
};

export type NewsBriefProps = {
	/** 내레이션 파일(public 기준). 비우면 소리 없음 */
	readonly voice?: string;
	/** 오프닝 음악 파일(public 기준). 비우면 음악 없음 */
	readonly bgm?: string;
	readonly dateLabel: string;
	readonly headline: readonly [string, string];
	readonly sub: string;
	readonly stats: readonly Stat[];
	readonly points: readonly string[];
	readonly sources: readonly string[];
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const useEnter = (delaySec = 0, durationSec = 0.8) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return spring({
		frame: frame - Math.round(delaySec * fps),
		fps,
		config: {damping: 200},
		durationInFrames: Math.round(durationSec * fps),
	});
};

const Rise: React.FC<{
	readonly delay?: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({delay = 0, style, children}) => {
	const p = useEnter(delay);
	return (
		<div style={{...style, opacity: p, translate: `0 ${interpolate(p, [0, 1], [44, 0])}px`}}>
			{children}
		</div>
	);
};

const Chip: React.FC = () => {
	const draw = useEnter(0.2, 1.6);
	const pins = [0, 1, 2, 3, 4, 5];
	return (
		<svg
			viewBox="0 0 520 520"
			style={{position: 'absolute', right: MARGIN, top: 230, width: 520, height: 520, opacity: draw}}
		>
			{pins.map((i) => {
				const at = 135 + i * 50;
				const len = 70 * draw;
				return (
					<g key={i} stroke={i === 2 ? RED : LINE} strokeWidth={8} strokeLinecap="round">
						<line x1={at} y1={92} x2={at} y2={92 - len} />
						<line x1={at} y1={428} x2={at} y2={428 + len} />
						<line x1={92} y1={at} x2={92 - len} y2={at} />
						<line x1={428} y1={at} x2={428 + len} y2={at} />
					</g>
				);
			})}
			<rect x={100} y={100} width={320} height={320} rx={24} fill={PANEL} stroke={LINE} strokeWidth={6} />
			<rect x={160} y={160} width={200} height={200} rx={12} fill={NAVY} stroke={RED} strokeWidth={6} />
			<text
				x={260}
				y={292}
				textAnchor="middle"
				fill="#fff"
				fontFamily={fontFamily}
				fontWeight={900}
				fontSize={92}
			>
				AI
			</text>
		</svg>
	);
};

// 왼쪽 위에서 빛을 받는 남색 판. 모든 장면이 이 판 하나를 함께 쓴다
const Plate: React.FC = () => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const opacity = interpolate(frame, [durationInFrames - 9, durationInFrames - 1], [1, 0], clamp);
	return (
	<AbsoluteFill
		style={{
			opacity,
			background: `radial-gradient(1900px 1250px at 22% 26%, #2C4878 0%, #1C3158 45%, #101D36 100%)`,
		}}
	>
		<svg width="100%" height="100%" style={{position: 'absolute', opacity: 0.22, mixBlendMode: 'soft-light'}}>
			<filter id="plate-grain">
				<feTurbulence type="fractalNoise" baseFrequency="0.035 0.05" numOctaves={4} seed={7} />
				<feColorMatrix type="saturate" values="0" />
			</filter>
			<rect width="100%" height="100%" filter="url(#plate-grain)" />
		</svg>
	</AbsoluteFill>
	);
};

// 장면 전환: 판은 그대로 있고 내용이 옆으로 이어서 밀려 넘어간다
const SLIDE_FRAMES = 26;
const slide = (frame: number) =>
	interpolate(frame, [0, SLIDE_FRAMES], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});

const Page: React.FC<{readonly last?: boolean; readonly children: React.ReactNode}> = ({last, children}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const leave = last ? 0 : slide(frame - (durationInFrames - SLIDE_FRAMES));
	return (
		<AbsoluteFill style={{translate: `${(1 - slide(frame) - leave) * 1920}px 0`}}>{children}</AbsoluteFill>
	);
};

// 판을 파낸 면(카드·홈·막대). depth 0 → 1로 깊어진다
const carvedBox = (depth: number, size: number): React.CSSProperties => ({
	boxShadow: [
		`inset ${size * 0.35 * depth}px ${size * 0.45 * depth}px ${size * 0.2 * depth}px rgba(5,11,26,0.75)`,
		`inset ${size * 0.8 * depth}px ${size * depth}px ${size * 1.8 * depth}px rgba(5,11,26,0.6)`,
		`0 0 0 1.5px rgba(134,166,220,${0.5 * depth})`,
		`1px 2px 0 1px rgba(170,198,245,${0.35 * depth})`,
	].join(', '),
});

const Groove: React.FC<{readonly style: React.CSSProperties}> = ({style}) => (
	<div style={{background: 'linear-gradient(#E0423A, #FF6A5E)', ...carvedBox(1, 4), ...style}} />
);

const Opening: React.FC<NewsBriefProps> = ({dateLabel}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const bar = useEnter(0, 0.7);
	const leave = slide(frame - (durationInFrames - SLIDE_FRAMES));
	return (
		<AbsoluteFill style={{translate: `${leave * -1920}px 0`}}>
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: 300,
					height: 16,
					width: interpolate(bar, [0, 1], [0, 1920]),
					background: RED,
				}}
			/>
			{/* 동영상이 녹아 사라지는 순간부터 바로 파인다 */}
			<div style={{position: 'absolute', left: MARGIN - 8, top: 356}}>
				<CarvedText
					text="뉴스 브리핑"
					size={310}
					lineHeight={1.1}
					letterSpacing={-12}
					fontFamily={fontFamily}
					delay={0}
				/>
			</div>
			<Rise
				delay={0.55}
				style={{position: 'absolute', left: MARGIN + 4, top: 752, fontSize: 50, fontWeight: 700, color: MUTED}}
			>
				{dateLabel}
			</Rise>
		</AbsoluteFill>
	);
};

const HeadlineScene: React.FC<NewsBriefProps> = ({headline, sub}) => {
	return (
	<Page>
		<Chip />
		<div style={{position: 'absolute', left: MARGIN, top: 226, width: 1140, wordBreak: 'keep-all'}}>
			<CarvedText text={headline[0]} size={180} letterSpacing={-7} fontFamily={fontFamily} delay={0.3} />
			<CarvedText
				text={headline[1]}
				size={180}
				letterSpacing={-7}
				fontFamily={fontFamily}
				delay={0.65}
				tone="red"
			/>
			<Rise delay={1.1} style={{marginTop: 40, fontSize: 48, fontWeight: 700, color: '#fff'}}>
				{sub}
			</Rise>
		</div>
	</Page>
	);
};

// 실제 글자 폭만큼 자리를 차지하는 음각 글자. 옆에 단위를 붙일 때 쓴다
const CarvedInline: React.FC<{
	readonly text: string;
	readonly size: number;
	readonly letterSpacing?: number;
	readonly delay: number;
	readonly tone?: 'light' | 'red';
}> = ({text, size, letterSpacing = 0, delay, tone}) => (
	<span style={{position: 'relative', display: 'inline-block', fontSize: size, letterSpacing, lineHeight: 1.18}}>
		<span style={{visibility: 'hidden', whiteSpace: 'pre'}}>{text}</span>
		<span style={{position: 'absolute', left: 0, top: 0}}>
			<CarvedText
				text={text}
				size={size}
				letterSpacing={letterSpacing}
				fontFamily={fontFamily}
				delay={delay}
				tone={tone}
			/>
		</span>
	</span>
);

const StatCard: React.FC<{readonly stat: Stat; readonly delay: number}> = ({stat, delay}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const depth = useEnter(delay, 0.9);
	const inner = delay + 0.25;
	const start = Math.round(inner * fps);
	const n = Math.round(
		interpolate(frame, [start, start + Math.round(1.1 * fps)], [0, stat.value ?? 0], {
			...clamp,
			easing: Easing.out(Easing.cubic),
		}),
	);
	return (
		<div
			style={{
				flex: '1 1 0',
				minWidth: 0,
				height: 450,
				boxSizing: 'border-box',
				padding: '56px 40px 44px 48px',
				borderRadius: 10,
				background: 'linear-gradient(160deg, #14264A 0%, #1D3462 100%)',
				...carvedBox(depth, 16),
				opacity: Math.min(1, depth * 2),
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
			}}
		>
			<div>
				<CarvedText text={stat.label} size={44} fontFamily={fontFamily} delay={inner} />
				<Groove style={{width: 96 * depth, height: 10, marginTop: 22}} />
			</div>
			<div style={{display: 'flex', alignItems: 'baseline', whiteSpace: 'nowrap', fontWeight: 900}}>
				{stat.value === undefined ? (
					<CarvedInline text={stat.text ?? ''} size={112} letterSpacing={-4} delay={inner} tone="red" />
				) : (
					<>
						<CarvedInline
							text={`${stat.prefix ?? ''}${n.toLocaleString('ko-KR')}`}
							size={190}
							letterSpacing={-7}
							delay={inner}
						/>
						<span style={{marginLeft: 18}}>
							<CarvedInline text={stat.unit ?? ''} size={66} letterSpacing={-1} delay={inner + 0.15} />
						</span>
					</>
				)}
			</div>
		</div>
	);
};

const SceneTitle: React.FC<{readonly children: string}> = ({children}) => (
	<div style={{position: 'absolute', left: MARGIN, top: 110}}>
		<CarvedText text={children} size={112} letterSpacing={-4} fontFamily={fontFamily} delay={0.3} />
	</div>
);

const StatScene: React.FC<NewsBriefProps> = ({stats}) => (
	<Page>
		<SceneTitle>핵심 수치</SceneTitle>
		<div style={{position: 'absolute', left: MARGIN, right: MARGIN, top: 330, display: 'flex', gap: 36}}>
			{stats.map((stat, i) => (
				<StatCard key={stat.label} stat={stat} delay={0.4 + i * 0.3} />
			))}
		</div>
	</Page>
);

const POINT_GAP = 1.4;

const Point: React.FC<{readonly text: string; readonly index: number; readonly count: number}> = ({
	text,
	index,
	count,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const delay = 0.6 + index * POINT_GAP;
	const p = useEnter(delay);
	// 다음 줄이 나오면 흐려졌다가, 마지막에 세 줄이 함께 밝아진다
	const next = (0.6 + (index + 1) * POINT_GAP) * fps;
	const recap = (0.4 + count * POINT_GAP) * fps;
	const dim =
		index === count - 1
			? 1
			: interpolate(frame, [next, next + 10, recap, recap + 10], [1, 0.45, 0.45, 1], clamp);
	return (
		<div style={{display: 'flex', alignItems: 'center', gap: 40, height: 170, opacity: p * dim}}>
			<Groove style={{width: 16, height: 96 * p, flexShrink: 0}} />
			<CarvedText text={text} size={84} letterSpacing={-2} fontFamily={fontFamily} delay={delay} />
		</div>
	);
};

const PointScene: React.FC<NewsBriefProps> = ({points}) => (
	<Page>
		<SceneTitle>브리핑 요약</SceneTitle>
		<div style={{position: 'absolute', left: MARGIN, right: MARGIN, top: 320}}>
			{points.map((text, i) => (
				<Point key={text} text={text} index={i} count={points.length} />
			))}
		</div>
	</Page>
);

const SourceScene: React.FC<NewsBriefProps> = ({sources, dateLabel}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const bar = useEnter(0.3, 0.7);
	const opacity = interpolate(frame, [durationInFrames - 13, durationInFrames - 1], [1, 0], clamp);
	return (
		<Page last>
			<AbsoluteFill style={{opacity}}>
				<Groove style={{position: 'absolute', left: MARGIN, top: 348, width: 20, height: 356 * bar}} />
				<div style={{position: 'absolute', left: MARGIN + 72, top: 340}}>
					<CarvedText text="출처" size={60} fontFamily={fontFamily} delay={0.35} tone="red" />
					<div style={{height: 18}} />
					<CarvedText
						text={sources.join(' · ')}
						size={150}
						letterSpacing={-6}
						fontFamily={fontFamily}
						delay={0.5}
					/>
					<div style={{height: 26}} />
					<CarvedText text={dateLabel} size={54} fontFamily={fontFamily} delay={0.75} />
				</div>
			</AbsoluteFill>
		</Page>
	);
};

const LowerBar: React.FC<NewsBriefProps> = ({headline, sources}) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const p = useEnter(0.4);
	const out = interpolate(frame, [durationInFrames - 9, durationInFrames - 1], [1, 0], clamp);
	return (
		<div
			style={{
				position: 'absolute',
				left: MARGIN,
				right: MARGIN,
				bottom: 64,
				height: 88,
				boxSizing: 'border-box',
				padding: '0 36px',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'space-between',
				background: 'linear-gradient(#14264A, #1B3059)',
				borderRadius: 8,
				...carvedBox(p, 9),
				opacity: p * out,
				translate: `0 ${interpolate(p, [0, 1], [50, 0])}px`,
				fontWeight: 700,
			}}
		>
			<span style={{display: 'flex', alignItems: 'center', gap: 22, fontSize: 34}}>
				<Groove style={{width: 10, height: 44, flexShrink: 0}} />
				{headline.join(' ')}
			</span>
			<span style={{fontSize: 28, color: MUTED}}>출처 · {sources.join(' · ')}</span>
		</div>
	);
};

export const NewsBrief: React.FC<NewsBriefProps> = (props) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const at = (sec: number) => Math.round(sec * fps);
	return (
		<>
			<AbsoluteFill
				style={{backgroundColor: NAVY, color: '#fff', fontFamily}}
				from={89}
			>
				<Sequence name="남색 판" durationInFrames={at(24)}>
					<Plate />
				</Sequence>
				<Sequence name="오프닝" durationInFrames={at(2.5) + SLIDE_FRAMES}>
					<Opening {...props} />
				</Sequence>
				<Sequence name="헤드라인" from={at(2.5)} durationInFrames={at(5.5) + SLIDE_FRAMES}>
					<HeadlineScene {...props} />
				</Sequence>
				<Sequence name="핵심 수치" from={at(8)} durationInFrames={at(6) + SLIDE_FRAMES}>
					<StatScene {...props} />
				</Sequence>
				<Sequence name="요약" from={at(14)} durationInFrames={at(6) + SLIDE_FRAMES}>
					<PointScene {...props} />
				</Sequence>
				<Sequence name="하단 바" from={at(2.5)} durationInFrames={at(17.5)}>
					<LowerBar {...props} />
				</Sequence>
				<Sequence name="출처" from={at(20)} durationInFrames={at(4)}>
					<SourceScene {...props} />
				</Sequence>
			</AbsoluteFill>
			<Video
				src={staticFile('6269-190550883_tiny.mp4')}
				durationInFrames={120}
				style={{
					position: 'absolute',
					// 3초부터 녹아들듯 사라지며 타이틀로 넘어간다
					opacity: interpolate(frame, [89, 107], [1, 0], clamp),
					translate: '646.1px 364.6px',
					width: 640,
					height: 360,
					scale: 3.016,
					rotate: '0.1deg'
				}}
			/>
			{props.bgm ? <Audio name="오프닝 BGM" src={staticFile(props.bgm)} /> : null}
			{props.voice ? <>
				<Audio name="앵커 내레이션" src={staticFile(props.voice)} from={89} volume={1.32} />
				<WordHighlightCaptions
					combineTokensWithinMilliseconds={800}
					width={682}
					captions={[{
						text: '뉴스',
						startMs: 1200,
						endMs: 1580,
						timestampMs: 1390,
						confidence: null
					}, {
						text: ' 브리핑입니다.',
						startMs: 1580,
						endMs: 2580,
						timestampMs: 2080,
						confidence: null
					}, {
						text: ' AI',
						startMs: 3140,
						endMs: 3440,
						timestampMs: 3290,
						confidence: null
					}, {
						text: ' 반도체',
						startMs: 3440,
						endMs: 3880,
						timestampMs: 3660,
						confidence: null
					}, {
						text: ' 수출이',
						startMs: 3880,
						endMs: 4800,
						timestampMs: 4340,
						confidence: null
					}, {
						text: ' 역대',
						startMs: 4800,
						endMs: 5140,
						timestampMs: 4970,
						confidence: null
					}, {
						text: ' 최대',
						startMs: 5140,
						endMs: 5320,
						timestampMs: 5230,
						confidence: null
					}, {
						text: ' 를',
						startMs: 5320,
						endMs: 5480,
						timestampMs: 5400,
						confidence: null
					}, {
						text: ' 기록했습니다.',
						startMs: 5480,
						endMs: 6400,
						timestampMs: 5940,
						confidence: null
					}, {
						text: ' 12월',
						startMs: 8540,
						endMs: 8860,
						timestampMs: 8700,
						confidence: null
					}, {
						text: ' 1일부터',
						startMs: 8860,
						endMs: 9360,
						timestampMs: 9110,
						confidence: null
					}, {
						text: ' 21일까지',
						startMs: 9360,
						endMs: 10520,
						timestampMs: 9940,
						confidence: null
					}, {
						text: ' 수출액은',
						startMs: 10520,
						endMs: 11120,
						timestampMs: 10820,
						confidence: null
					}, {
						text: ' 87억',
						startMs: 11120,
						endMs: 11720,
						timestampMs: 11420,
						confidence: null
					}, {
						text: ' 달러입니다.',
						startMs: 11720,
						endMs: 12400,
						timestampMs: 12060,
						confidence: null
					}, {
						text: ' 지난해',
						startMs: 14500,
						endMs: 14800,
						timestampMs: 14650,
						confidence: null
					}, {
						text: ' 같은',
						startMs: 14800,
						endMs: 15000,
						timestampMs: 14900,
						confidence: null
					}, {
						text: ' 기간보다',
						startMs: 15000,
						endMs: 16380,
						timestampMs: 15690,
						confidence: null
					}, {
						text: ' 21',
						startMs: 16380,
						endMs: 16740,
						timestampMs: 16560,
						confidence: null
					}, {
						text: '%',
						startMs: 16740,
						endMs: 16760,
						timestampMs: 16750,
						confidence: null
					}, {
						text: ' 늘었습니다.',
						startMs: 17020,
						endMs: 17760,
						timestampMs: 17390,
						confidence: null
					}, {
						text: ' 산업통상자원부와',
						startMs: 20480,
						endMs: 21840,
						timestampMs: 21160,
						confidence: null
					}, {
						text: ' 관세청',
						startMs: 21840,
						endMs: 22300,
						timestampMs: 22070,
						confidence: null
					}, {
						text: ' 자료였습니다.',
						startMs: 22300,
						endMs: 23100,
						timestampMs: 22700,
						confidence: null
					}]}
					durationInFrames={720}
					style={{
						bottom: 120,
						left: '50%',
						transform: 'translateX(-50%)',
						position: 'absolute'
					}}
					from={89}
				/>
			</> : null}
			<Marker from={808} />
			<Marker from={153} />
		</>
	);
};

export const newsBriefDefaults: NewsBriefProps = {
	dateLabel: '12월 1~20일 수출 집계',
	headline: ['AI 반도체 수출', '역대 최대'],
	sub: '12월 1~20일 87억 달러 · 전년 대비 +21%',
	stats: [
		{label: '12월 1~20일 수출액', value: 87, unit: '억 달러'},
		{label: '전년 대비', value: 21, prefix: '+', unit: '%'},
		{label: 'AI 반도체 수출', text: '역대 최대'},
	],
	points: [
		'12월 1~20일 AI 반도체 수출 87억 달러',
		'전년 대비 21% 증가',
		'AI 반도체 수출 역대 최대 기록',
	],
	sources: ['산업통상자원부', '관세청'],
};
