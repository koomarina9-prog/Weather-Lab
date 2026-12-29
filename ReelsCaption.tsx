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
} from 'remotion';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const BG = '#171436';
const YELLOW = '#FFD43B';
const INK = '#0E1A2B';

// 플랫폼 버튼과 캡션에 가리는 영역
const SAFE_TOP = 220;
const SAFE_BOTTOM = 320;

// 장면이 바뀌는 시각(초)
const SINGLE_AT = 3;
const SENTENCE_AT = 6.9;
const PAYOFF_AT = 10.8;
const CTA_AT = 13;

export type ReelsCaptionProps = {
	readonly hook: {
		readonly before: string;
		readonly keyword: string;
		readonly after: string;
	};
	// 한 줄에 들어갈 단어 묶음
	readonly lines: readonly (readonly string[])[];
	readonly payoff: {readonly lead: string; readonly keyword: string};
	readonly cta: string;
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const Stage: React.FC<{readonly children: React.ReactNode}> = ({children}) => (
	<AbsoluteFill
		style={{
			paddingTop: SAFE_TOP,
			paddingBottom: SAFE_BOTTOM,
			boxSizing: 'border-box',
			alignItems: 'center',
			justifyContent: 'center',
			textAlign: 'center',
			whiteSpace: 'nowrap',
		}}
	>
		{children}
	</AbsoluteFill>
);

const Hook: React.FC<Pick<ReelsCaptionProps, 'hook'>> = ({hook}) => {
	const frame = useCurrentFrame();
	const {fps, durationInFrames} = useVideoConfig();
	// 첫 프레임부터 문구가 다 보이고, 강조 단어만 한 번 튀어 오른다
	const pop = spring({frame: frame - 8, fps, config: {damping: 9, stiffness: 140}});
	const drift = interpolate(frame, [0, durationInFrames], [0, -30]);
	return (
		<>
			<div
				style={{
					position: 'absolute',
					left: 30,
					top: 1130,
					fontSize: 720,
					fontWeight: 900,
					lineHeight: 1,
					letterSpacing: -40,
					whiteSpace: 'nowrap',
					color: '#fff',
					opacity: 0.05,
					translate: `${drift}px 0`,
				}}
			>
				{hook.keyword}
			</div>
			<Stage>
				<div style={{fontSize: 168, fontWeight: 900, letterSpacing: -6, lineHeight: 1.3}}>
					<div>{hook.before}</div>
					<div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'center'}}>
						<span
							style={{
								display: 'inline-block',
								fontSize: 250,
								letterSpacing: -10,
								lineHeight: 1.1,
								color: YELLOW,
								transformOrigin: 'center 70%',
								scale: String(interpolate(pop, [0, 1], [0.88, 1])),
							}}
						>
							{hook.keyword}
						</span>
						<span style={{marginLeft: 10}}>{hook.after}</span>
					</div>
				</div>
			</Stage>
		</>
	);
};

const WordBox: React.FC<{
	readonly text: string;
	readonly active: boolean;
	readonly since: number;
	readonly fontSize: number;
}> = ({text, active, since, fontSize}) => {
	const {fps} = useVideoConfig();
	const pop = spring({frame: since, fps, config: {damping: 12, stiffness: 160}});
	return (
		<span
			style={{
				display: 'inline-block',
				fontSize,
				fontWeight: 900,
				lineHeight: 1.3,
				letterSpacing: -3,
				padding: `0 ${Math.round(fontSize * 0.17)}px`,
				borderRadius: 20,
				color: active ? INK : '#fff',
				backgroundColor: active ? YELLOW : 'transparent',
				scale: active ? String(interpolate(pop, [0, 1], [0.86, 1.04])) : '1',
			}}
		>
			{text}
		</span>
	);
};

const useActiveWord = (count: number) => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	const each = durationInFrames / count;
	const index = Math.min(count - 1, Math.floor(frame / each));
	return {index, since: frame - Math.round(index * each)};
};

const SingleWords: React.FC<Pick<ReelsCaptionProps, 'lines'>> = ({lines}) => {
	const words = lines.flat();
	const {index, since} = useActiveWord(words.length);
	return (
		<Stage>
			<WordBox text={words[index]} active since={since} fontSize={172} />
		</Stage>
	);
};

const Sentence: React.FC<Pick<ReelsCaptionProps, 'lines'>> = ({lines}) => {
	const {index, since} = useActiveWord(lines.flat().length);
	return (
		<Stage>
			{lines.map((line, row) => {
				const offset = lines.slice(0, row).flat().length;
				return (
					<div key={line.join(' ')} style={{display: 'flex', gap: 10, marginTop: row === 0 ? 0 : 26}}>
						{line.map((text, i) => (
							<WordBox
								key={text}
								text={text}
								active={offset + i === index}
								since={since}
								fontSize={126}
							/>
						))}
					</div>
				);
			})}
		</Stage>
	);
};

const Payoff: React.FC<Pick<ReelsCaptionProps, 'payoff'>> = ({payoff}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame, fps, config: {damping: 200}, durationInFrames: Math.round(0.5 * fps)});
	const slowZoom = interpolate(frame, [0, 2.2 * fps], [1, 1.06], clamp);
	return (
		<Stage>
			<div
				style={{
					opacity: interpolate(p, [0, 0.6], [0, 1], clamp),
					translate: `0 ${interpolate(p, [0, 1], [90, 0])}px`,
				}}
			>
				<div style={{fontSize: 104, fontWeight: 900, letterSpacing: -3}}>{payoff.lead}</div>
				<div
					style={{
						fontSize: 420,
						fontWeight: 900,
						lineHeight: 1.15,
						letterSpacing: -20,
						color: YELLOW,
						scale: String(slowZoom),
					}}
				>
					{payoff.keyword}
				</div>
			</div>
		</Stage>
	);
};

const Cta: React.FC<Pick<ReelsCaptionProps, 'cta'>> = ({cta}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const enter = spring({frame, fps, config: {damping: 13, stiffness: 150}});
	const beat = frame % 30;
	const pulse =
		frame < 30
			? 0
			: interpolate(beat, [0, 7, 22], [0, 1, 0], {...clamp, easing: Easing.inOut(Easing.quad)});
	return (
		<Stage>
			<div
				style={{
					display: 'flex',
					alignItems: 'center',
					gap: 34,
					height: 220,
					padding: '0 76px',
					borderRadius: 110,
					background: YELLOW,
					color: INK,
					fontSize: 104,
					fontWeight: 900,
					letterSpacing: -3,
					scale: String(interpolate(enter, [0, 1], [0.7, 1]) + pulse * 0.06),
				}}
			>
				<svg width={72} height={92} viewBox="0 0 72 92">
					<path d="M6 6H66V86L36 62L6 86Z" fill={INK} stroke={INK} strokeWidth={10} strokeLinejoin="round" />
				</svg>
				{cta}
			</div>
		</Stage>
	);
};

const ProgressBar: React.FC = () => {
	const frame = useCurrentFrame();
	const {durationInFrames} = useVideoConfig();
	return (
		<div
			style={{
				position: 'absolute',
				left: 72,
				right: 72,
				top: SAFE_TOP + 20,
				height: 10,
				borderRadius: 5,
				background: 'rgba(255,255,255,0.18)',
				overflow: 'hidden',
			}}
		>
			<div
				style={{
					height: '100%',
					width: `${((frame + 1) / durationInFrames) * 100}%`,
					borderRadius: 5,
					background: YELLOW,
				}}
			/>
		</div>
	);
};

export const ReelsCaption: React.FC<ReelsCaptionProps> = ({hook, lines, payoff, cta}) => {
	const {fps, durationInFrames} = useVideoConfig();
	const at = (sec: number) => Math.round(sec * fps);
	return (
		<AbsoluteFill style={{backgroundColor: BG, color: '#fff', fontFamily, overflow: 'hidden'}}>
			<Sequence name="후킹" durationInFrames={at(SINGLE_AT)}>
				<Hook hook={hook} />
			</Sequence>
			<Sequence name="단어 하나씩" from={at(SINGLE_AT)} durationInFrames={at(SENTENCE_AT) - at(SINGLE_AT)}>
				<SingleWords lines={lines} />
			</Sequence>
			<Sequence
				name="문장 강조"
				from={at(SENTENCE_AT)}
				durationInFrames={at(PAYOFF_AT) - at(SENTENCE_AT)}
			>
				<Sentence lines={lines} />
			</Sequence>
			<Sequence name="핵심 단어" from={at(PAYOFF_AT)} durationInFrames={at(CTA_AT) - at(PAYOFF_AT)}>
				<Payoff payoff={payoff} />
			</Sequence>
			<Sequence name="저장 · 팔로우" from={at(CTA_AT)} durationInFrames={durationInFrames - at(CTA_AT)}>
				<Cta cta={cta} />
			</Sequence>
			<ProgressBar />
		</AbsoluteFill>
	);
};

export const reelsCaptionDefaults: ReelsCaptionProps = {
	hook: {before: '왜 이 영상,', keyword: '3초', after: '면 끝?'},
	lines: [['오늘의', '핵심은'], ['자막입니다']],
	payoff: {lead: '오늘의 핵심은', keyword: '자막'},
	cta: '저장 · 팔로우',
};
