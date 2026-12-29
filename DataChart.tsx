import {HtmlInCanvasMotionBlur} from '@remotion/motion-blur';
import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	interpolate,
	spring,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';
import {BellIcon, Burst, Confetti, CrownIcon, PaperPlane, PersonIcon, TrophyIcon} from './ChartIcons';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const BG = '#0E1B2E';
const BLUE = '#3D6BF5';
const YELLOW = '#FFD43B';
const MUTED = '#B4C3DE';
const AXIS = '#4A5C7E';

const MARGIN = 120;
const PLOT_WIDTH = 1920 - MARGIN * 2;
const BASELINE = 890;
const PLOT_HEIGHT = 500;

// 장면이 바뀌는 시각(초)
const BARS_AT = 2;
const LINE_AT = 6;
const RANK_AT = 10;
const CALLOUT_AT = 14;

export type DataChartProps = {
	readonly title: string;
	readonly unit: string;
	readonly source: string;
	readonly bars: readonly {readonly label: string; readonly value: number}[];
	readonly highlight: string;
	readonly takeaway: string;
	/** title·takeaway 안에서 형광 상자로 강조할 말 */
	readonly titleEmphasis?: string;
	readonly takeawayEmphasis?: string;
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// 글자가 하나씩 튀어나오고, 강조할 말에는 노란 상자가 쓸고 지나가며 색이 뒤집힌다
const KineticText: React.FC<{
	readonly text: string;
	readonly emphasis?: string;
	readonly frame: number;
	readonly fps: number;
	readonly stagger: number;
	readonly sweepAt: number;
}> = ({text, emphasis, frame, fps, stagger, sweepAt}) => {
	const at = emphasis ? text.indexOf(emphasis) : -1;
	const end = at + (emphasis?.length ?? 0);
	const letters = (from: number, to: number) =>
		[...text.slice(from, to)].map((char, k) => {
			const p = spring({frame: frame - (from + k) * stagger, fps, config: {damping: 11, stiffness: 170}});
			return (
				<span
					key={from + k}
					style={{
						display: 'inline-block',
						whiteSpace: 'pre',
						opacity: Math.min(1, p * 2),
						translate: `0 ${interpolate(p, [0, 1], [0.7, 0])}em`,
						rotate: `${interpolate(p, [0, 1], [(from + k) % 2 ? 24 : -24, 0])}deg`,
					}}
				>
					{char}
				</span>
			);
		});
	if (at < 0) {
		return <>{letters(0, text.length)}</>;
	}
	const sweep = interpolate(frame, [sweepAt, sweepAt + 9], [0, 1], {
		...clamp,
		easing: Easing.inOut(Easing.cubic),
	});
	return (
		<>
			{letters(0, at)}
			<span style={{position: 'relative', display: 'inline-block', margin: '0 0.1em'}}>
				{letters(at, end)}
				<span
					style={{
						position: 'absolute',
						inset: '-0.02em -0.12em',
						padding: '0.02em 0.12em',
						background: YELLOW,
						color: BG,
						borderRadius: '0.08em',
						clipPath: `inset(0 ${(1 - sweep) * 100}% 0 0)`,
					}}
				>
					{emphasis}
				</span>
			</span>
			{letters(end, text.length)}
		</>
	);
};

export const DataChart: React.FC<DataChartProps> = ({
	title,
	unit,
	source,
	bars,
	highlight,
	takeaway,
	titleEmphasis,
	takeawayEmphasis,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const sec = frame / fps;
	const enter = (atSec: number, durationSec = 0.8) =>
		spring({
			frame: frame - Math.round(atSec * fps),
			fps,
			config: {damping: 200},
			durationInFrames: Math.round(durationSec * fps),
		});

	const max = Math.max(...bars.map((b) => b.value));
	const slot = PLOT_WIDTH / bars.length;
	const barWidth = slot / 1.6;
	// 값이 큰 순서로 정렬했을 때의 자리(0 = 1위)
	const ranks = bars.map((b) => bars.filter((other) => other.value > b.value).length);
	const highlighted = bars.find((b) => b.label === highlight);

	const titleIn = enter(0);
	const toHeader = interpolate(sec, [BARS_AT - 0.45, BARS_AT + 0.25], [0, 1], {
		...clamp,
		easing: Easing.inOut(Easing.cubic),
	});
	const underline = interpolate(sec, [0.35, 1.1], [0, 1], {
		...clamp,
		easing: Easing.out(Easing.cubic),
	});

	const lineOpacity = interpolate(
		sec,
		[LINE_AT, LINE_AT + 0.3, RANK_AT - 0.4, RANK_AT],
		[0, 1, 1, 0],
		clamp,
	);
	const lineProgress = interpolate(sec, [LINE_AT + 0.2, LINE_AT + 2.2], [0, 1], {
		...clamp,
		easing: Easing.inOut(Easing.cubic),
	});
	const rankMove = interpolate(sec, [RANK_AT + 0.4, RANK_AT + 1.7], [0, 1], {
		...clamp,
		easing: Easing.inOut(Easing.cubic),
	});
	// 막대가 엇갈리는 동안 글자가 겹치지 않게 숨긴다
	const crossing = interpolate(rankMove, [0, 0.08, 0.92, 1], [1, 0, 0, 1], clamp);
	const rankLabel = interpolate(sec, [RANK_AT + 1.7, RANK_AT + 2.1], [0, 1], clamp);
	const chartOut = interpolate(sec, [CALLOUT_AT - 0.3, CALLOUT_AT], [1, 0], clamp);
	const since = (atSec: number) => frame - Math.round(atSec * fps);
	const punch = (atSec: number, damping = 9) =>
		spring({frame: since(atSec), fps, config: {damping, stiffness: 150}});
	// 강조 막대가 다 자란 순간 숫자가 커진다
	const peakAt = BARS_AT + 0.3 + bars.findIndex((b) => b.label === highlight) * 0.18 + 0.75;
	const peak = punch(peakAt);
	const planeAway = interpolate(sec, [LINE_AT + 2.15, LINE_AT + 3], [0, 1], {
		...clamp,
		easing: Easing.in(Easing.quad),
	});
	const slam = spring({frame: since(CALLOUT_AT + 0.12), fps, config: {damping: 13, stiffness: 190}});
	const sideIn = punch(CALLOUT_AT, 14);
	const unitIn = punch(CALLOUT_AT + 0.3, 10);
	const slamHit = since(CALLOUT_AT + 0.3);
	const shake = slamHit >= 0 ? Math.sin(slamHit * 2.4) * 12 * Math.exp(-slamHit / 4) : 0;

	const centerX = (i: number) => slot * (i + 0.5);
	const topY = (value: number) => PLOT_HEIGHT - (value / max) * PLOT_HEIGHT;
	const path = bars.map((b, i) => `${i === 0 ? 'M' : 'L'}${centerX(i)} ${topY(b.value)}`).join('');

	return (
		<HtmlInCanvasMotionBlur
			durationInFrames={480}
			width={1920}
			height={1080}
			style={{display: 'block'}}
			freeze={30}
		>
			<AbsoluteFill style={{backgroundColor: BG, color: '#fff', fontFamily}}>
				{/* 제목: 크게 시작해서 위쪽 머리글 자리로 줄어든다 */}
				<div
					style={{
						position: 'absolute',
						left: MARGIN,
						top: interpolate(toHeader, [0, 1], [390, 84]),
						transformOrigin: 'left top',
						scale: String(interpolate(toHeader, [0, 1], [2.2, 1])),
						whiteSpace: 'nowrap',
					}}
				>
					<div style={{fontSize: 64, fontWeight: 900, letterSpacing: -2, lineHeight: 1.2}}>
						<KineticText
							text={title}
							emphasis={titleEmphasis}
							frame={frame}
							fps={fps}
							stagger={2}
							sweepAt={Math.round(0.95 * fps)}
						/>
					</div>
					<div
						style={{
							height: 6,
							marginTop: 10,
							background: YELLOW,
							transformOrigin: 'left',
							scale: `${underline} 1`,
						}}
					/>
				</div>
				{/* 구독 알림 종: 제목 장면에서 크게 울리고 머리글 옆으로 들어간다 */}
				<div
					style={{
						position: 'absolute',
						left: interpolate(toHeader, [0, 1], [1430, 660]),
						top: interpolate(toHeader, [0, 1], [320, 80]),
						transformOrigin: 'left top',
						scale: String(interpolate(toHeader, [0, 1], [1, 0.26]) * punch(0.3)),
					}}
				>
					<BellIcon frame={Math.max(0, since(0.45))} fps={fps} size={360} />
				</div>
				<div
					style={{
						position: 'absolute',
						right: MARGIN,
						top: 112,
						fontSize: 34,
						fontWeight: 700,
						color: MUTED,
						opacity: toHeader * chartOut,
					}}
				>
				단위: {unit}
				</div>

				<div
					style={{
						position: 'absolute',
						left: MARGIN,
						top: BASELINE - PLOT_HEIGHT,
						width: PLOT_WIDTH,
						height: PLOT_HEIGHT,
						opacity: chartOut,
					}}
				>
					<div
						style={{
							position: 'absolute',
							left: 0,
							top: PLOT_HEIGHT,
							width: PLOT_WIDTH,
							height: 4,
							background: AXIS,
							opacity: toHeader,
						}}
					/>
					{bars.map((bar, i) => {
						const grow = enter(BARS_AT + 0.3 + i * 0.18, 1);
						const isHighlight = bar.label === highlight;
						const x = interpolate(rankMove, [0, 1], [centerX(i), centerX(ranks[i])]);
						const height = (bar.value / max) * PLOT_HEIGHT * grow;
						return (
							<div
								key={bar.label}
								style={{
									position: 'absolute',
									left: x - barWidth / 2,
									bottom: 0,
									width: barWidth,
									height,
									zIndex: isHighlight ? 1 : 0,
								}}
							>
								<div
									style={{
										position: 'absolute',
										inset: 0,
										borderRadius: '10px 10px 0 0',
										background: isHighlight ? YELLOW : BLUE,
										boxShadow: `0 0 0 ${5 * (1 - crossing)}px ${BG}`,
										// 추이선이 그려지는 동안 막대는 한발 물러난다
										opacity: 1 - lineOpacity * 0.65,
									}}
								/>
								<div
									style={{
										position: 'absolute',
										left: 0,
										right: 0,
										bottom: '100%',
										marginBottom: 10 + lineOpacity * (isHighlight ? 44 : 16),
										textAlign: 'center',
										fontSize: 60,
										fontWeight: 900,
										lineHeight: 1.1,
										fontVariantNumeric: 'tabular-nums',
										color: isHighlight ? YELLOW : '#fff',
										opacity:
											interpolate(grow, [0, 0.15], [0, 1], clamp) * (isHighlight ? 1 : crossing),
										transformOrigin: 'center bottom',
										scale: String(isHighlight ? 1 + peak * 0.5 : 1),
									}}
								>
									{Math.round(bar.value * grow).toLocaleString('ko-KR')}
								</div>
								{isHighlight ? (
									<>
										<div style={{position: 'absolute', left: barWidth / 2, bottom: height + 58}}>
											<Burst frame={since(peakAt)} radius={120} color={YELLOW} />
										</div>
										{sec >= RANK_AT + 1.75 ? (
											<div style={{position: 'absolute', left: barWidth / 2 - 55, bottom: height + 104}}>
												<CrownIcon frame={since(RANK_AT + 1.75)} fps={fps} size={110} />
											</div>
										) : null}
									</>
								) : null}
								<div
									style={{
										position: 'absolute',
										left: barWidth / 2 - 48,
										bottom: 0,
										opacity: 1 - lineOpacity * 0.65,
										transformOrigin: 'center bottom',
										scale: String(punch(BARS_AT + 0.85 + i * 0.18)),
									}}
								>
									<PersonIcon
										frame={frame}
										fps={fps}
										size={96}
										phase={i * 0.37}
										color={isHighlight ? BG : '#DCE6FF'}
									/>
								</div>
								<div
									style={{
										position: 'absolute',
										left: 0,
										right: 0,
										top: isHighlight ? 16 : 14,
										textAlign: 'center',
										fontSize: isHighlight ? 92 : 44,
										lineHeight: 1.2,
										letterSpacing: isHighlight ? -4 : 0,
										scale: String(isHighlight ? interpolate(punch(RANK_AT + 1.7, 13), [0, 1], [2.4, 1]) : 1),
										fontWeight: 900,
										color: isHighlight ? BG : '#fff',
										opacity: rankLabel,
									}}
								>
									{ranks[i] + 1}위
								</div>
								<div
									style={{
										position: 'absolute',
										left: 0,
										right: 0,
										top: '100%',
										marginTop: 18,
										textAlign: 'center',
										fontSize: 40,
										fontWeight: 700,
										color: isHighlight ? YELLOW : MUTED,
										opacity: toHeader * (isHighlight ? 1 : crossing),
									}}
								>
									{bar.label}
								</div>
							</div>
						);
					})}
					<svg
						viewBox={`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`}
						style={{
							position: 'absolute',
							inset: 0,
							width: PLOT_WIDTH,
							height: PLOT_HEIGHT,
							overflow: 'visible',
							opacity: lineOpacity,
							zIndex: 2,
						}}
					>
						<path
							d={path}
							pathLength={1}
							fill="none"
							stroke="#fff"
							strokeWidth={8}
							strokeLinejoin="round"
							strokeDasharray={1}
							strokeDashoffset={1 - lineProgress}
						/>
						{bars.map((bar, i) => {
							const reached = i / (bars.length - 1);
							const dot = interpolate(lineProgress, [reached - 0.04, reached + 0.001], [0, 1], clamp);
							return (
								<circle
									key={bar.label}
									cx={centerX(i)}
									cy={topY(bar.value)}
									r={14 * dot}
									fill={bar.label === highlight ? YELLOW : '#fff'}
									stroke={BG}
									strokeWidth={5}
								/>
							);
						})}
						<PaperPlane path={path} progress={lineProgress} away={planeAway} frame={frame} />
					</svg>
				</div>

				{highlighted && sec >= CALLOUT_AT ? (
					<div style={{position: 'absolute', inset: 0, translate: `${shake}px ${shake * 0.6}px`}}>
						<div
							style={{
								position: 'absolute',
								left: MARGIN,
								top: 250,
								display: 'flex',
								alignItems: 'baseline',
								whiteSpace: 'nowrap',
								fontWeight: 900,
								lineHeight: 1.1,
							}}
						>
							{/* 달: 외곽선 글자 */}
							<span
								style={{
									fontSize: 210,
									letterSpacing: -8,
									color: BG,
									WebkitTextStroke: '12px #fff',
									paintOrder: 'stroke',
									opacity: Math.min(1, sideIn * 2),
									translate: `${interpolate(sideIn, [0, 1], [-260, 0])}px 0`,
								}}
							>
								{highlighted.label}
							</span>
							{/* 숫자: 크게 날아와 꽂힌다 */}
							<span
								style={{
									display: 'inline-block',
									margin: '0 26px 0 44px',
									fontSize: 470,
									letterSpacing: -22,
									color: YELLOW,
									textShadow: `${12 * slam}px ${12 * slam}px 0 ${BLUE}`,
									opacity: interpolate(slam, [0, 0.25], [0, 1], clamp),
									scale: String(interpolate(slam, [0, 1], [1.9, 1])),
									rotate: `${interpolate(slam, [0, 1], [-14, -3])}deg`,
								}}
							>
								{highlighted.value.toLocaleString('ko-KR')}
							</span>
							<span
								style={{
									display: 'inline-block',
									fontSize: 210,
									opacity: Math.min(1, unitIn * 2),
									translate: `0 ${interpolate(unitIn, [0, 1], [150, 0])}px`,
									rotate: `${interpolate(unitIn, [0, 1], [40, 0])}deg`,
								}}
							>
								{unit}
							</span>
						</div>
						<div
							style={{
								position: 'absolute',
								left: MARGIN,
								top: 800,
								fontSize: 84,
								fontWeight: 900,
								letterSpacing: -2,
								lineHeight: 1.25,
								whiteSpace: 'nowrap',
							}}
						>
							<KineticText
								text={takeaway}
								emphasis={takeawayEmphasis}
								frame={since(CALLOUT_AT + 0.3)}
								fps={fps}
								stagger={1}
								sweepAt={Math.round(0.45 * fps)}
							/>
						</div>
						<div style={{position: 'absolute', left: 1400, top: 330}}>
							<TrophyIcon frame={since(CALLOUT_AT + 0.2)} fps={fps} size={400} />
						</div>
						<Confetti frame={since(CALLOUT_AT + 0.35)} x={1600} y={520} />
					</div>
				) : null}

				<div
					style={{
						position: 'absolute',
						left: MARGIN,
						bottom: 54,
						fontSize: 28,
						fontWeight: 700,
						color: MUTED,
						opacity: titleIn,
					}}
				>
				출처 · {source}
				</div>
			</AbsoluteFill>
		</HtmlInCanvasMotionBlur>
	);
};

export const dataChartDefaults: DataChartProps = {
	title: '월별 신규 구독자 수',
	unit: '명',
	source: '자체 집계',
	bars: [
		{label: '1월', value: 32},
		{label: '2월', value: 48},
		{label: '3월', value: 41},
		{label: '4월', value: 76},
		{label: '5월', value: 92},
	],
	highlight: '5월',
	takeaway: '1~5월 중 가장 많은 달',
	titleEmphasis: '구독자',
	takeawayEmphasis: '가장 많은 달',
};
