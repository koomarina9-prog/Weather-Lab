import {loadFont} from '@remotion/google-fonts/NotoSansKR';
import React from 'react';
import {
	AbsoluteFill,
	Easing,
	Img,
	Sequence,
	interpolate,
	spring,
	staticFile,
	useCurrentFrame,
	useVideoConfig,
} from 'remotion';

const {fontFamily} = loadFont('normal', {
	weights: ['700', '900'],
	ignoreTooManyRequestsWarning: true,
});

const INK = '#0C2E3E';
const CORAL = '#C7361B';
const LEFT = 120;
const FADE = 12;

// 화면마다 주인공 숫자 하나만 크게, 설명은 1/4 이하로, 단위는 더 작게
const HERO_NUMBER = 256;
const LABEL = 60;
const LOGO = 76;

const POINTS_AT = 90;
const PRICE_AT = 240;
const CTA_AT = 360;
export const PROMO_FRAMES = 450;

export type ProductPromoProps = {
	readonly name: readonly [string, string];
	readonly points: readonly [string, string, string];
	readonly listPrice: number;
	readonly discount: number;
	readonly salePrice: number;
	readonly cta: string;
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

const Photo: React.FC<{
	readonly src: string;
	readonly frames: number;
	readonly origin: string;
	readonly from?: number;
	readonly to?: number;
	readonly slideFrom?: number;
}> = ({src, frames, origin, from = 1, to = 1.06, slideFrom = 0}) => {
	const frame = useCurrentFrame();
	// 천천히 출발하고 천천히 멈춘다
	const move = interpolate(frame, [0, frames], [0, 1], {
		...clamp,
		easing: Easing.inOut(Easing.cubic),
	});
	return (
		<Img
			src={staticFile(src)}
			style={{
				position: 'absolute',
				width: '100%',
				height: '100%',
				objectFit: 'cover',
				transformOrigin: origin,
				scale: String(from + (to - from) * move),
				translate: `${slideFrom * (1 - move)}px 0`,
			}}
		/>
	);
};

const Shot: React.FC<{readonly fadeIn: boolean; readonly children: React.ReactNode}> = ({
	fadeIn,
	children,
}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{opacity: fadeIn ? interpolate(frame, [0, FADE], [0, 1], clamp) : 1}}>
			{children}
		</AbsoluteFill>
	);
};

// 다음 장면이 겹치기 전에 글자만 먼저 사라진다
const Copy: React.FC<{readonly until: number; readonly children: React.ReactNode}> = ({
	until,
	children,
}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill style={{opacity: interpolate(frame, [until - 6, until + 2], [1, 0], clamp)}}>
			{children}
		</AbsoluteFill>
	);
};

const Rise: React.FC<{
	readonly delay: number;
	readonly style?: React.CSSProperties;
	readonly children: React.ReactNode;
}> = ({delay, style, children}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = spring({frame: frame - delay, fps, config: {damping: 200}, durationInFrames: 20});
	return <div style={{...style, opacity: p, translate: `0 ${(1 - p) * 36}px`}}>{children}</div>;
};

const Logo: React.FC<{readonly height: number}> = ({height}) => (
	<Img src={staticFile('promo/logo.svg')} style={{height, display: 'block'}} />
);

const Hero: React.FC<{readonly name: ProductPromoProps['name']}> = ({name}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	return (
		<>
			<Photo src="promo/hero.png" frames={78} origin="72% 58%" from={1.14} to={1} slideFrom={170} />
			<Copy until={POINTS_AT}>
				<div style={{position: 'absolute', left: LEFT, top: 110}}>
					<Logo height={LOGO} />
				</div>
				<div
					style={{
						position: 'absolute',
						left: LEFT - 6,
						top: 400,
						fontSize: 186,
						fontWeight: 900,
						lineHeight: 1.16,
						letterSpacing: -8,
					}}
				>
					{name.map((line, i) => {
						const p = spring({frame: frame - i * 5, fps, config: {damping: 11, stiffness: 130}});
						return (
							<div
								key={line}
								style={{
									opacity: interpolate(p, [0, 0.4], [0, 1], clamp),
									translate: `0 ${(1 - p) * 90}px`,
									scale: String(0.85 + 0.15 * p),
									transformOrigin: 'left center',
								}}
							>
								{line}
							</div>
						);
					})}
				</div>
			</Copy>
		</>
	);
};

const ICONS = [
	// 시계 · 체크 방패 · 잎
	<>
		<circle cx={32} cy={32} r={22} />
		<path d="M32 18V32L41 38" />
	</>,
	<>
		<path d="M32 9L52 16V31C52 43 44 51 32 56C20 51 12 43 12 31V16Z" />
		<path d="M23 32L30 39L42 25" />
	</>,
	<>
		<path d="M14 50C10 24 26 12 53 12C54 40 40 54 18 48" />
		<path d="M10 56C18 42 28 32 40 25" />
	</>,
];

// 문구 맨 앞의 숫자만 크게 보여 준다 (예: 24시간 보습)
const ReadingText: React.FC<{readonly text: string}> = ({text}) => {
	const [, number, rest] = text.match(/^(\d*)(.*)$/) ?? ['', '', text];
	return (
		<div style={{display: 'flex', alignItems: 'baseline', lineHeight: 1}}>
			{number ? <span style={{fontSize: 176, letterSpacing: -9, marginRight: 14}}>{number}</span> : null}
			<span>{rest}</span>
		</div>
	);
};

const Points: React.FC<{readonly points: ProductPromoProps['points']}> = ({points}) => (
	<>
		<Photo src="promo/open.png" frames={130} origin="26% 44%" to={1.07} />
		<Copy until={PRICE_AT - POINTS_AT}>
			<div
				style={{
					position: 'absolute',
					left: 1240,
					top: 0,
					bottom: 0,
					display: 'flex',
					flexDirection: 'column',
					justifyContent: 'center',
					gap: 76,
				}}
			>
				{points.map((text, i) => (
					<Rise
						key={text}
						delay={10 + i * 26}
						style={{display: 'flex', alignItems: 'center', gap: 32, fontSize: LABEL, fontWeight: 900, letterSpacing: -2}}
					>
						<svg
							width={64}
							height={64}
							viewBox="0 0 64 64"
							fill="none"
							stroke={INK}
							strokeWidth={5}
							strokeLinecap="round"
							strokeLinejoin="round"
							style={{flexShrink: 0}}
						>
							{ICONS[i]}
						</svg>
						<ReadingText text={text} />
					</Rise>
				))}
			</div>
		</Copy>
	</>
);

const Price: React.FC<Pick<ProductPromoProps, 'listPrice' | 'discount' | 'salePrice'>> = ({
	listPrice,
	discount,
	salePrice,
}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const count = Math.round(
		interpolate(frame, [12, 36], [0, discount], {...clamp, easing: Easing.out(Easing.cubic)}),
	);
	const strike = interpolate(frame, [18, 32], [0, 1], {...clamp, easing: Easing.inOut(Easing.cubic)});
	const pop = spring({frame: frame - 34, fps, config: {damping: 14, stiffness: 140}});
	return (
		<>
			<Photo src="promo/price.png" frames={100} origin="74% 58%" to={1.08} />
			<Copy until={CTA_AT - PRICE_AT}>
				<div style={{position: 'absolute', left: LEFT, top: 110}}>
					<Logo height={LOGO} />
				</div>
				<Rise
					delay={6}
					style={{position: 'absolute', left: LEFT, top: 416, display: 'flex', alignItems: 'center', gap: 36}}
				>
					<div
						style={{
							background: CORAL,
							color: '#fff',
							fontSize: LABEL,
							fontWeight: 900,
							lineHeight: 1,
							letterSpacing: -2,
							padding: '16px 28px 20px',
							borderRadius: 14,
							fontVariantNumeric: 'tabular-nums',
						}}
					>
						{String(count).padStart(2, '\u2007')}% 할인
					</div>
					<div style={{position: 'relative', fontSize: LABEL, fontWeight: 700, letterSpacing: -2}}>
						{won(listPrice)}
						<div
							style={{
								position: 'absolute',
								left: -6,
								right: -6,
								top: '54%',
								height: 6,
								borderRadius: 3,
								background: CORAL,
								transformOrigin: 'left',
								scale: `${strike} 1`,
							}}
						/>
					</div>
				</Rise>
				<div
					style={{
						position: 'absolute',
						left: LEFT - 8,
						top: 560,
						fontSize: HERO_NUMBER,
						fontWeight: 900,
						lineHeight: 1.1,
						letterSpacing: -13,
						transformOrigin: 'left center',
						opacity: interpolate(pop, [0, 0.35], [0, 1], clamp),
						scale: String(interpolate(pop, [0, 1], [0.82, 1])),
					}}
				>
					{salePrice.toLocaleString('ko-KR')}
					<span style={{fontSize: 72, letterSpacing: 0, marginLeft: 26}}>원</span>
				</div>
			</Copy>
		</>
	);
};

const Cta: React.FC<ProductPromoProps> = ({name, discount, salePrice, cta}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const pop = spring({frame: frame - 16, fps, config: {damping: 13, stiffness: 140}});
	const wave = frame < 40 ? 0 : (1 - Math.cos(((frame - 40) / 24) * Math.PI * 2)) / 2;
	return (
		<>
			<Photo src="promo/hero.png" frames={78} origin="72% 58%" to={1.06} />
			<Rise delay={6} style={{position: 'absolute', left: LEFT, top: 176}}>
				<Logo height={116} />
			</Rise>
			<Rise delay={11} style={{position: 'absolute', left: LEFT, top: 384}}>
				<div style={{fontSize: 52, fontWeight: 700, letterSpacing: -2}}>{name.join(' ')}</div>
				<div style={{display: 'flex', alignItems: 'baseline', fontSize: 52, fontWeight: 900, letterSpacing: -2, lineHeight: 1.1, marginTop: 16}}>
					{discount}% 할인
					<span style={{fontSize: 136, letterSpacing: -7, marginLeft: 26}}>{salePrice.toLocaleString('ko-KR')}</span>
					<span style={{marginLeft: 18}}>원</span>
				</div>
			</Rise>
			<div
				style={{
					position: 'absolute',
					left: LEFT,
					top: 748,
					height: 124,
					padding: '0 56px',
					borderRadius: 62,
					display: 'flex',
					alignItems: 'center',
					gap: 24,
					background: CORAL,
					color: '#fff',
					fontSize: 56,
					fontWeight: 900,
					letterSpacing: -2,
					opacity: interpolate(pop, [0, 0.4], [0, 1], clamp),
					scale: String(interpolate(pop, [0, 1], [0.8, 1]) + wave * 0.04),
				}}
			>
				{cta}
				<svg width={46} height={46} viewBox="0 0 60 60" style={{translate: `${wave * 10}px 4px`}}>
					<path d="M8 30H50M33 12L51 30L33 48" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
				</svg>
			</div>
		</>
	);
};

export const ProductPromo: React.FC<ProductPromoProps> = (props) => {
	const {listPrice, discount, salePrice} = props;
	const expected = Math.round((listPrice * (1 - discount / 100)) / 10) * 10;
	if (expected !== salePrice) {
		console.warn(`판매가 확인 필요: 계산값 ${expected}원, 입력값 ${salePrice}원`);
	}

	return (
		<AbsoluteFill style={{background: '#9CC6D6', color: INK, fontFamily, whiteSpace: 'nowrap', overflow: 'hidden'}}>
			<Sequence name="제품 소개" durationInFrames={POINTS_AT + FADE}>
				<Shot fadeIn={false}>
					<Hero name={props.name} />
				</Shot>
			</Sequence>
			<Sequence name="핵심 포인트" from={POINTS_AT} durationInFrames={PRICE_AT - POINTS_AT + FADE}>
				<Shot fadeIn>
					<Points points={props.points} />
				</Shot>
			</Sequence>
			<Sequence name="할인 가격" from={PRICE_AT} durationInFrames={CTA_AT - PRICE_AT + FADE}>
				<Shot fadeIn>
					<Price listPrice={listPrice} discount={discount} salePrice={salePrice} />
				</Shot>
			</Sequence>
			<Sequence name="주문 버튼" from={CTA_AT} durationInFrames={PROMO_FRAMES - CTA_AT}>
				<Shot fadeIn>
					<Cta {...props} />
				</Shot>
			</Sequence>
		</AbsoluteFill>
	);
};

export const productPromoDefaults: ProductPromoProps = {
	name: ['데일리', '수분 크림'],
	points: ['24시간 보습', '민감성 테스트 완료', '식물 유래 성분'],
	listPrice: 29000,
	discount: 30,
	salePrice: 20300,
	cta: '지금 주문하기',
};
