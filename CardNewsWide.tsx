import {loadFont as loadDisplay} from '@remotion/google-fonts/BlackHanSans';
import {loadFont as loadEmoji} from '@remotion/google-fonts/NotoColorEmoji';
import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import {TransitionSeries, linearTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import React from 'react';
import {AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {CARD_FRAMES, Dial, FADE_FRAMES, Illustration, Steps, type CardNewsProps} from './CardNews';

const {fontFamily} = loadFont('normal', {weights: ['700', '900'], ignoreTooManyRequestsWarning: true});
const {fontFamily: display} = loadDisplay('normal', {ignoreTooManyRequestsWarning: true});
const {fontFamily: emojiFont} = loadEmoji('normal', {ignoreTooManyRequestsWarning: true});

const GREEN = '#0E5A43';
const DEEP = '#083A2B';
const PAPER = '#F1F5EE';
const INK = '#10261E';
const SUN = '#FFB627';
const SUN_SIDE = '#B87400';
const MARGIN = 110;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// 글자에 두께를 준다
const extrude = (depth: number, color: string) =>
	Array.from({length: Math.max(0, Math.round(depth))}, (_, i) => `${i + 1}px ${i + 1}px 0 ${color}`).join(', ') || 'none';

type Motion = 'drop' | 'pop' | 'slide' | 'type' | 'wave';

// 글자마다 따로 움직이는 제목 낱말
const Word: React.FC<{
	readonly text: string;
	readonly x: number;
	readonly y: number;
	readonly size: number;
	readonly delay: number;
	readonly motion: Motion;
	readonly color: string;
	readonly stagger?: number;
	readonly depth?: number;
	readonly side?: string;
	readonly outline?: string;
	readonly rotate?: number;
}> = ({text, x, y, size, delay, motion, color, stagger = 3, depth = 0, side = DEEP, outline, rotate = 0}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				display: 'flex',
				fontFamily: display,
				fontSize: size,
				lineHeight: 1,
				color,
				rotate: `${rotate}deg`,
				transformOrigin: 'left center',
				textShadow: depth ? extrude(depth, side) : undefined,
				WebkitTextStroke: outline ? `${size * 0.05}px ${outline}` : undefined,
				paintOrder: outline ? 'stroke' : undefined,
			}}
		>
			{[...text].map((char, i) => {
				const local = frame - delay - i * stagger;
				const bouncy = spring({frame: local, fps, config: {damping: 10, stiffness: 160}});
				const land = spring({frame: local, fps, config: {damping: 9, stiffness: 130}});
				const style: React.CSSProperties =
					motion === 'drop'
						? {
								opacity: interpolate(local, [0, 3], [0, 1], clamp),
								translate: `0 ${interpolate(land, [0, 1], [-420, 0])}px`,
								scale: `${1 + 0.18 * Math.max(0, land - 1) * 4} ${1 - 0.22 * Math.max(0, land - 1) * 4}`,
								transformOrigin: 'center bottom',
							}
						: motion === 'pop'
							? {
									opacity: Math.min(1, bouncy * 2),
									scale: String(interpolate(bouncy, [0, 1], [0.2, 1])),
									rotate: `${interpolate(bouncy, [0, 1], [i % 2 ? 30 : -30, 0])}deg`,
								}
							: motion === 'slide'
								? {
										opacity: Math.min(1, bouncy * 2),
										translate: `${interpolate(bouncy, [0, 1], [-160, 0])}px 0`,
									}
								: motion === 'type'
									? {opacity: local >= 0 ? 1 : 0}
									: {
											opacity: Math.min(1, bouncy * 2),
											translate: `0 ${interpolate(bouncy, [0, 1], [120, 0]) - Math.max(0, Math.sin((local - 14) / 5)) * 22 * (local > 14 ? 1 : 0)}px`,
										};
				return (
					<span key={i} style={{display: 'inline-block', whiteSpace: 'pre', ...style}}>
						{char}
					</span>
				);
			})}
		</div>
	);
};

type EmojiMotion = 'bounce' | 'swing' | 'float' | 'shake';

const Emoji: React.FC<{
	readonly char: string;
	readonly x: number;
	readonly y: number;
	readonly size: number;
	readonly delay: number;
	readonly motion: EmojiMotion;
}> = ({char, x, y, size, delay, motion}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: frame - delay, fps, config: {damping: 9, stiffness: 140}});
	const t = Math.max(0, frame - delay);
	const hop = Math.abs(Math.sin(t / 7));
	const move: React.CSSProperties =
		motion === 'bounce'
			? {translate: `0 ${-hop * size * 0.22}px`, rotate: '0deg'}
			: motion === 'swing'
				? {rotate: `${Math.sin(t / 6) * 16}deg`}
				: motion === 'shake'
					? {rotate: `${Math.sin(t * 1.5) * 13 * (t % 30 < 17 ? 1 : 0)}deg`}
					: {translate: `${Math.cos(t / 13) * 10}px ${Math.sin(t / 10) * 18}px`, rotate: `${Math.sin(t / 14) * 8}deg`};
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				fontFamily: `${emojiFont}, "Segoe UI Emoji"`,
				fontSize: size,
				lineHeight: 1.2,
				opacity: Math.min(1, pop * 2),
				scale: String(pop),
				filter: 'drop-shadow(0 10px 10px rgba(8,38,28,0.22))',
			}}
		>
			<div style={{transformOrigin: motion === 'swing' ? 'center top' : 'center', ...move}}>{char}</div>
		</div>
	);
};

const DrawnStroke: React.FC<{
	readonly d: string;
	readonly from: number;
	readonly to: number;
	readonly color: string;
	readonly width: number;
}> = ({d, from, to, color, width}) => {
	const frame = useCurrentFrame();
	const p = interpolate(frame, [from, to], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
	if (p === 0) return null;
	return (
		<svg width={1920} height={1080} style={{position: 'absolute', left: 0, top: 0}}>
			<path d={d} pathLength={1} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${p} 2`} />
		</svg>
	);
};

// 제목은 카드마다 내용에 맞는 타이포그래픽으로 짠다
const CoverTitle: React.FC = () => {
	const frame = useCurrentFrame();
	const fill = interpolate(frame, [6, 54], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
	const beat = 1 + 0.03 * Math.sin(frame / 5);
	return (
		<>
			{/* 첫 화면이 썸네일로 쓰이므로 제목은 처음부터 보인다 */}
			<Word text="하루" x={MARGIN} y={115} size={190} delay={-26} motion="drop" color="#fff" depth={10} />
			<Word text="2" x={MARGIN} y={310} size={400} delay={-22} motion="pop" color={SUN} depth={18} />
			{/* 20의 0은 20분이 채워지는 시계 */}
			<div style={{position: 'absolute', left: 376, top: 326, scale: String(beat), filter: `drop-shadow(14px 14px 0 ${DEEP})`}}>
				<Dial size={300} progress={fill} face="#fff" tick={INK} />
			</div>
			<Word text="분" x={700} y={310} size={400} delay={-20} motion="pop" color={SUN} depth={18} />
			<Word text="공부법" x={MARGIN + 6} y={680} size={220} delay={-24} motion="wave" color={GREEN} outline="#fff" />
		</>
	);
};

const DeskTitle: React.FC = () => (
	<>
		<Word text="공부 자리를" x={MARGIN} y={140} size={150} delay={6} motion="slide" color={INK} stagger={2} />
		<Word text="하나로" x={MARGIN} y={318} size={330} delay={16} motion="drop" color={SUN} depth={14} side={INK} stagger={5} />
		<Word text="정해요" x={690} y={672} size={150} delay={38} motion="pop" color={INK} />
	</>
);

const TimerTitle: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const show = spring({frame: frame - 24, fps, config: {damping: 13, stiffness: 150}});
	const on = interpolate(frame, [42, 50], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
	return (
		<>
			<Word text="20분만" x={MARGIN} y={140} size={330} delay={6} motion="pop" color={SUN} depth={14} side={INK} />
			<Word text="타이머를" x={MARGIN} y={560} size={190} delay={18} motion="slide" color={INK} stagger={2} />
			{/* '켜요'가 스위치처럼 켜진다 */}
			<div
				style={{
					position: 'absolute',
					left: 850,
					top: 545,
					width: 440,
					height: 206,
					borderRadius: 103,
					background: on > 0.5 ? GREEN : '#AEBDB4',
					boxShadow: 'inset 0 10px 18px rgba(0,0,0,0.35), 0 4px 0 #fff',
					scale: String(show),
				}}
			>
				<div
					style={{
						position: 'absolute',
						top: 15,
						left: 15 + on * 234,
						width: 176,
						height: 176,
						borderRadius: '50%',
						background: 'radial-gradient(circle at 35% 28%, #fff, #E3E9E4 70%)',
						boxShadow: '0 8px 14px rgba(0,0,0,0.35)',
					}}
				/>
				<div
					style={{
						position: 'absolute',
						left: interpolate(on, [0, 1], [205, 38]),
						top: 38,
						fontFamily: display,
						fontSize: 126,
						lineHeight: 1,
						color: '#fff',
					}}
				>
					켜요
				</div>
			</div>
		</>
	);
};

const CalendarTitle: React.FC = () => (
	<>
		<Word text="끝나면" x={MARGIN} y={140} size={170} delay={6} motion="slide" color={INK} />
		<Word text="달력에" x={620} y={140} size={170} delay={14} motion="drop" color={GREEN} />
		<Word text="표시해요" x={MARGIN + 40} y={420} size={270} delay={22} motion="pop" color={INK} />
		{/* '표시해요'에 직접 동그라미를 친다 */}
		<DrawnStroke
			d="M1080 395 C860 335 330 330 160 440 C10 560 60 725 330 755 C660 790 1130 770 1195 610 C1245 470 1060 375 800 372"
			from={40}
			to={62}
			color={SUN}
			width={20}
		/>
	</>
);

const NoteTitle: React.FC = () => (
	<>
		<Word text="배운 것을" x={MARGIN} y={140} size={160} delay={6} motion="slide" color={INK} stagger={2} />
		{/* 형광펜 한 줄이 그어지고 글자가 타자 치듯 찍힌다 */}
		<DrawnStroke d="M125 590 L1010 578" from={16} to={36} color={SUN} width={110} />
		<Word text="한 줄로" x={MARGIN + 10} y={350} size={320} delay={18} motion="type" color={GREEN} stagger={5} />
		<Word text="남겨요" x={760} y={676} size={150} delay={40} motion="pop" color={INK} />
	</>
);

const CtaTitle: React.FC = () => (
	<>
		<Word text="오늘" x={MARGIN} y={235} size={180} delay={6} motion="slide" color="#fff" />
		<Word text="20분," x={490} y={135} size={300} delay={12} motion="drop" color={SUN} depth={14} />
		<Word text="시작해 볼까요?" x={MARGIN} y={476} size={205} delay={22} motion="wave" color="#fff" stagger={2} depth={9} />
	</>
);

// 두께가 있는 버튼. 손가락이 누르면 실제로 눌려 들어갔다 올라온다
const Button3D: React.FC<{readonly label: string}> = ({label}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: frame - 26, fps, config: {damping: 11, stiffness: 140}});
	const press = interpolate(frame, [52, 56, 59, 65], [0, 1, 1, 0], {...clamp, easing: Easing.inOut(Easing.quad)});
	const height = 44;
	const down = press * 34;
	const after = frame - 57;
	return (
		<div
			style={{
				position: 'absolute',
				left: MARGIN,
				top: 742,
				width: 760,
				height: 190 + height,
				scale: String(pop),
				opacity: Math.min(1, pop * 2),
				transformOrigin: 'center bottom',
			}}
		>
			{/* 바닥 그림자 */}
			<div
				style={{
					position: 'absolute',
					left: 26,
					right: 6,
					top: height + 24,
					height: 190,
					borderRadius: 95,
					background: 'rgba(0,0,0,0.5)',
					filter: 'blur(20px)',
					translate: `0 ${10 - press * 12}px`,
				}}
			/>
			{/* 옆면 */}
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: down,
					height: 190 + height - down,
					borderRadius: 95,
					background: `linear-gradient(90deg, #8A5600, ${SUN_SIDE} 18%, #D58A08 50%, ${SUN_SIDE} 82%, #8A5600)`,
				}}
			/>
			{/* 윗면 */}
			<div
				style={{
					position: 'absolute',
					left: 0,
					right: 0,
					top: down,
					height: 190,
					borderRadius: 95,
					background: 'linear-gradient(180deg, #FFD978 0%, #FFC141 45%, #FFAE14 100%)',
					boxShadow: 'inset 0 5px 0 rgba(255,255,255,0.75), inset 0 -8px 14px rgba(176,104,0,0.45)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					fontFamily: display,
					fontSize: 112,
					color: INK,
					textShadow: '0 3px 0 rgba(255,255,255,0.5)',
				}}
			>
				<div
					style={{
						position: 'absolute',
						left: 60,
						right: 60,
						top: 14,
						height: 52,
						borderRadius: 26,
						background: 'linear-gradient(180deg, rgba(255,255,255,0.7), rgba(255,255,255,0))',
					}}
				/>
				<span style={{position: 'relative', whiteSpace: 'pre'}}>{label}</span>
			</div>
			{/* 눌린 뒤 튀어나오는 반응 */}
			{after > 0
				? ['❤️', '🔖', '⭐', '❤️', '🔖'].map((char, i) => {
						const p = interpolate(after, [0, 26], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
						return (
							<div
								key={i}
								style={{
									position: 'absolute',
									left: 640 + p * (300 + (i % 2) * 130),
									top: 60 + (i - 2) * 62 * p,
									fontFamily: `${emojiFont}, "Segoe UI Emoji"`,
									fontSize: 74,
									lineHeight: 1.2,
									scale: String(Math.min(1, p * 2)),
									rotate: `${(i - 2) * 14 * p}deg`,
								}}
							>
								{char}
							</div>
						);
					})
				: null}
			<div
				style={{
					position: 'absolute',
					left: 610,
					top: 95 + down,
					fontFamily: `${emojiFont}, "Segoe UI Emoji"`,
					fontSize: 170,
					lineHeight: 1.2,
					opacity: interpolate(frame, [38, 44], [0, 1], clamp),
					translate: `${interpolate(frame, [38, 50], [130, 0], clamp)}px ${interpolate(frame, [38, 50, 54], [130, 34, 0], clamp)}px`,
					rotate: '-14deg',
					filter: 'drop-shadow(0 12px 10px rgba(0,0,0,0.35))',
				}}
			>
				👆
			</div>
		</div>
	);
};

// 도톰한 키처럼 튀어나온 설명 상자
const Bullets: React.FC<{readonly items: readonly string[]}> = ({items}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return (
		<div style={{position: 'absolute', left: MARGIN, top: 862, display: 'flex', gap: 36}}>
			{items.map((text, i) => {
				const p = spring({frame: frame - 30 - i * 8, fps, config: {damping: 13, stiffness: 150}});
				const check = spring({frame: frame - 42 - i * 8, fps, config: {damping: 9, stiffness: 170}});
				return (
					<div
						key={text}
						style={{
							display: 'flex',
							alignItems: 'center',
							gap: 22,
							height: 104,
							padding: '0 42px 0 28px',
							borderRadius: 26,
							background: '#fff',
							boxShadow: '0 12px 0 #C3D2C8, 0 24px 26px rgba(16,38,30,0.18)',
							fontSize: 46,
							fontWeight: 700,
							letterSpacing: -1,
							opacity: Math.min(1, p * 2),
							translate: `0 ${interpolate(p, [0, 1], [90, 0])}px`,
						}}
					>
						<svg width={54} height={54} viewBox="0 0 44 44" style={{scale: String(check)}}>
							<circle cx={22} cy={22} r={22} fill={GREEN} />
							<path d="M12 23L19 30L33 15" fill="none" stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
						</svg>
						{text}
					</div>
				);
			})}
		</div>
	);
};

const Art: React.FC<{readonly art: 'desk' | 'timer' | 'calendar' | 'note'}> = ({art}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - 12, fps, config: {damping: 12, stiffness: 120}});
	return (
		<div
			style={{
				position: 'absolute',
				left: 1320,
				top: 250,
				width: 480,
				display: 'flex',
				justifyContent: 'center',
				opacity: Math.min(1, p * 2),
				scale: String(interpolate(p, [0, 1], [0.6, 1.25])),
				rotate: `${Math.sin(frame / 12) * 2.5}deg`,
				filter: 'drop-shadow(0 16px 14px rgba(16,38,30,0.16))',
			}}
		>
			<Illustration art={art} />
		</div>
	);
};

const SCENES: readonly {readonly title: React.FC; readonly emojis: readonly React.ComponentProps<typeof Emoji>[]}[] = [
	{
		title: CoverTitle,
		emojis: [
			{char: '⏰', x: 1340, y: 330, size: 380, delay: -24, motion: 'shake'},
			{char: '📚', x: 1240, y: 730, size: 190, delay: -20, motion: 'bounce'},
			{char: '✏️', x: 1640, y: 740, size: 170, delay: -18, motion: 'swing'},
			{char: '🔥', x: 1660, y: 160, size: 160, delay: -16, motion: 'float'},
		],
	},
	{
		title: DeskTitle,
		emojis: [
			{char: '☕', x: 1240, y: 200, size: 140, delay: 30, motion: 'float'},
			{char: '📚', x: 1650, y: 180, size: 150, delay: 38, motion: 'bounce'},
		],
	},
	{
		title: TimerTitle,
		emojis: [
			{char: '🔔', x: 1640, y: 130, size: 170, delay: 30, motion: 'swing'},
			{char: '📵', x: 1650, y: 660, size: 150, delay: 38, motion: 'shake'},
		],
	},
	{
		title: CalendarTitle,
		emojis: [
			{char: '🎉', x: 1650, y: 120, size: 160, delay: 34, motion: 'shake'},
			{char: '👍', x: 1660, y: 690, size: 160, delay: 44, motion: 'bounce'},
		],
	},
	{
		title: NoteTitle,
		emojis: [
			{char: '💡', x: 1230, y: 130, size: 170, delay: 30, motion: 'float'},
			{char: '😊', x: 1680, y: 690, size: 160, delay: 40, motion: 'bounce'},
		],
	},
	{
		title: CtaTitle,
		emojis: [
			{char: '💪', x: 1450, y: 170, size: 250, delay: 16, motion: 'bounce'},
			{char: '🚀', x: 1500, y: 640, size: 290, delay: 24, motion: 'float'},
		],
	},
];

const WideCard: React.FC<{
	readonly card: CardNewsProps['cards'][number];
	readonly index: number;
	readonly total: number;
}> = ({card, index, total}) => {
	const dark = card.kind !== 'body';
	const scene = SCENES[index];
	const frame = useCurrentFrame();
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
			<div
				style={{
					position: 'absolute',
					left: 1180,
					top: 130,
					width: 760,
					height: 760,
					borderRadius: '50%',
					background: dark ? '#13694F' : '#DFEAE1',
					scale: String(1 + 0.03 * Math.sin(frame / 14)),
				}}
			/>
			{card.kind === 'body' ? <Art art={card.art} /> : null}
			{scene.emojis.map((e) => (
				<Emoji key={e.char} {...e} />
			))}
			<scene.title />
			{card.kind === 'cover' ? (
				<div style={{position: 'absolute', left: MARGIN + 6, top: 926, fontSize: 56, fontWeight: 700}}>{card.sub}</div>
			) : null}
			{card.kind === 'body' ? <Bullets items={card.bullets} /> : null}
			{card.kind === 'cta' ? <Button3D label={card.button} /> : null}
			<Steps index={index} total={total} dark={dark} />
			<div style={{position: 'absolute', right: 80, bottom: 40, fontSize: 32, fontWeight: 700}}>
				{index + 1} / {total}
			</div>
		</AbsoluteFill>
	);
};

export const CardNewsWide: React.FC<CardNewsProps> = ({cards}) => (
	<AbsoluteFill style={{background: GREEN}}>
		<TransitionSeries>
			{cards.map((card, i) => (
				<React.Fragment key={card.title.join(' ')}>
					{i > 0 ? (
						<TransitionSeries.Transition presentation={fade()} timing={linearTiming({durationInFrames: FADE_FRAMES})} />
					) : null}
					<TransitionSeries.Sequence name={`${i + 1}장`} durationInFrames={CARD_FRAMES}>
						<WideCard card={card} index={i} total={cards.length} />
					</TransitionSeries.Sequence>
				</React.Fragment>
			))}
		</TransitionSeries>
	</AbsoluteFill>
);
