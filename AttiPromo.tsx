import React from 'react';
import {AbsoluteFill, CanvasImage, Easing, Interactive, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {loadFont as loadBodoni} from '@remotion/google-fonts/BodoniModa';
import {loadFont as loadMyeongjo} from '@remotion/google-fonts/NanumMyeongjo';

const {fontFamily: BODONI} = loadBodoni('normal', {weights: ['700'], subsets: ['latin']});
const {fontFamily: MYEONGJO} = loadMyeongjo('normal', {weights: ['700', '800'], ignoreTooManyRequestsWarning: true});

export type AttiPromoProps = {listPrice: number; discount: number; salePrice: number};

const Shadow: React.FC = () => (
	<div style={{position: 'absolute', left: 40, right: 20, bottom: -10, height: 80, background: 'radial-gradient(closest-side, rgba(45,24,8,.5), rgba(45,24,8,0))'}} />
);

// 1. 액자 속 그림에서 향수가 걸어 나온다
const Hook: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Interactive.Div name="액자" style={{position: 'absolute', left: 1010, top: 110, width: 740, height: 780, boxSizing: 'border-box', padding: 26, background: 'linear-gradient(135deg, #E9CB84, #A87528 35%, #F0D898 55%, #96641E)', boxShadow: '0 34px 70px rgba(70,40,10,.35)'}}>
				<div style={{width: '100%', height: '100%', overflow: 'hidden', boxShadow: 'inset 0 0 0 4px #7A4F17'}}>
					<CanvasImage name="액자 속 그림" src={staticFile('atti/paint-sunflower.png')} width={756} height={729} style={{scale: interpolate(frame, [0, 100], [1.25, 1.02], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
				</div>
			</Interactive.Div>
			<Interactive.Div name="제품" style={{position: 'absolute', left: 930, top: 290, width: 860, height: 700, transformOrigin: '50% 60%', scale: interpolate(frame, [0, 34], [0.62, 1], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), opacity: interpolate(frame, [0, 14], [0.35, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/sunflower.png')} width={780} height={670} style={{position: 'absolute', left: 40, top: 0}} />
			</Interactive.Div>
			<CanvasImage name="로고" src={staticFile('atti/logo.png')} width={620} height={271} style={{position: 'absolute', left: 120, top: 150}} />
			<Interactive.Div name="제목" style={{position: 'absolute', left: 120, top: 500, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 116, lineHeight: 1.25, color: '#3A2413', whiteSpace: 'pre', opacity: interpolate(frame, [4, 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [4, 26], ['0px 40px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				{'명화에서\n태어난 향기'}
			</Interactive.Div>
			<Interactive.Div name="브랜드 이름" style={{position: 'absolute', left: 124, top: 840, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 44, color: '#6B4A1E', whiteSpace: 'nowrap', opacity: interpolate(frame, [18, 32], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				아띠 파르퓸 · 프리미엄 니치 향수
			</Interactive.Div>
		</AbsoluteFill>
	);
};

const Point1: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Interactive.Div name="그림 배경" style={{position: 'absolute', left: 800, top: 0, width: 1120, height: 1080, overflow: 'hidden', translate: interpolate(frame, [0, 18], ['1120px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<CanvasImage name="물감 무늬" src={staticFile('atti/paint-sunflower.png')} width={1120} height={1080} style={{scale: interpolate(frame, [0, 66], [1.12, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			</Interactive.Div>
			<Interactive.Div name="큰 글자" style={{position: 'absolute', left: 120, top: 380, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 168, lineHeight: 1.1, color: '#3A2413', whiteSpace: 'nowrap', opacity: interpolate(frame, [6, 16, 44, 50], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [6, 24], ['0px 40px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				색채를
			</Interactive.Div>
			<Interactive.Div name="작은 글자" style={{position: 'absolute', left: 126, top: 600, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 60, color: '#6B4A1E', whiteSpace: 'nowrap', opacity: interpolate(frame, [12, 22, 44, 50], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [12, 30], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				향기로 재해석하다
			</Interactive.Div>
			<Interactive.Div name="제품" style={{position: 'absolute', left: 890, top: 170, width: 940, height: 760, translate: interpolate(frame, [4, 26], ['1060px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/sunflower.png')} width={803} height={690} style={{position: 'absolute', left: 69, top: 40}} />
			</Interactive.Div>
		</AbsoluteFill>
	);
};

const Point2: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Interactive.Div name="그림 배경" style={{position: 'absolute', left: 800, top: 0, width: 1120, height: 1080, overflow: 'hidden', translate: interpolate(frame, [0, 18], ['1120px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<CanvasImage name="물감 무늬" src={staticFile('atti/paint-water-lily.png')} width={1120} height={1080} style={{scale: interpolate(frame, [0, 66], [1.12, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			</Interactive.Div>
			<Interactive.Div name="큰 글자" style={{position: 'absolute', left: 120, top: 380, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 168, lineHeight: 1.1, color: '#3A2413', whiteSpace: 'nowrap', opacity: interpolate(frame, [6, 16, 44, 50], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [6, 24], ['0px 40px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				감정을
			</Interactive.Div>
			<Interactive.Div name="작은 글자" style={{position: 'absolute', left: 126, top: 600, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 60, color: '#6B4A1E', whiteSpace: 'nowrap', opacity: interpolate(frame, [12, 22, 44, 50], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [12, 30], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				향기로 재해석하다
			</Interactive.Div>
			<Interactive.Div name="제품" style={{position: 'absolute', left: 890, top: 170, width: 940, height: 760, translate: interpolate(frame, [4, 26], ['1060px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/water-lily.png')} width={878} height={660} style={{position: 'absolute', left: 31, top: 70}} />
			</Interactive.Div>
		</AbsoluteFill>
	);
};

const Point3: React.FC = () => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Interactive.Div name="그림 배경" style={{position: 'absolute', left: 800, top: 0, width: 1120, height: 1080, overflow: 'hidden', translate: interpolate(frame, [0, 18], ['1120px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<CanvasImage name="물감 무늬" src={staticFile('atti/paint-plum-blossom.png')} width={1120} height={1080} style={{scale: interpolate(frame, [0, 66], [1.12, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			</Interactive.Div>
			<Interactive.Div name="큰 글자" style={{position: 'absolute', left: 120, top: 380, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 168, lineHeight: 1.1, color: '#3A2413', whiteSpace: 'nowrap', opacity: interpolate(frame, [6, 16, 44, 50], [0, 1, 1, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [6, 24], ['0px 40px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				이야기를
			</Interactive.Div>
			<Interactive.Div name="작은 글자" style={{position: 'absolute', left: 126, top: 600, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 60, color: '#6B4A1E', whiteSpace: 'nowrap', opacity: interpolate(frame, [12, 22, 44, 50], [0, 1, 1, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [12, 30], ['0px 30px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				향기로 재해석하다
			</Interactive.Div>
			<Interactive.Div name="제품" style={{position: 'absolute', left: 890, top: 170, width: 940, height: 760, translate: interpolate(frame, [4, 26], ['1060px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/plum-blossom.png')} width={878} height={660} style={{position: 'absolute', left: 31, top: 70}} />
			</Interactive.Div>
		</AbsoluteFill>
	);
};

// 3. 할인: 정가에 줄이 그어지고 판매가가 크게 나온다
const Price: React.FC<AttiPromoProps> = ({listPrice, discount, salePrice}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const count = interpolate(frame, [8, 34], [0, 1], {easing: Easing.out(Easing.cubic), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const pop = spring({frame: frame - 40, fps, config: {damping: 14, stiffness: 130}});
	return (
		<AbsoluteFill>
			<Interactive.Div name="어두운 배경" style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, background: 'radial-gradient(circle at 78% 50%, #6A4420, #2A180C 62%)', translate: interpolate(frame, [0, 16], ['0px 1080px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			<Interactive.Div name="할인율" style={{position: 'absolute', left: 120, top: 150, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 130, lineHeight: 1, color: '#FFF6E2', whiteSpace: 'nowrap', opacity: interpolate(frame, [8, 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<span style={{fontFamily: BODONI, fontWeight: 700, fontSize: 200}}>{Math.round(discount * count)}%</span> 할인
			</Interactive.Div>
			<Interactive.Div name="정가" style={{position: 'absolute', left: 126, top: 420, fontFamily: MYEONGJO, fontWeight: 700, fontSize: 76, color: '#D9C3A0', whiteSpace: 'nowrap', opacity: interpolate(frame, [18, 28], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				정가 <span style={{position: 'relative'}}>
					{listPrice.toLocaleString('ko-KR')}원
					<span style={{position: 'absolute', left: -8, top: '52%', height: 6, background: '#FFB627', width: `${interpolate(frame, [32, 42], [0, 106], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}%`}} />
				</span>
			</Interactive.Div>
			<Interactive.Div name="판매가" style={{position: 'absolute', left: 112, top: 560, color: '#FFC94A', whiteSpace: 'nowrap', opacity: interpolate(frame, [40, 45], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<div style={{scale: String(0.75 + 0.25 * pop), transformOrigin: '0% 60%', lineHeight: 1.1}}>
					<span style={{fontFamily: BODONI, fontWeight: 700, fontSize: 330, letterSpacing: '-0.02em'}}>{salePrice.toLocaleString('ko-KR')}</span>
					<span style={{fontFamily: MYEONGJO, fontWeight: 800, fontSize: 150, marginLeft: 16}}>원</span>
				</div>
			</Interactive.Div>
			<Interactive.Div name="제품" style={{position: 'absolute', left: 1130, top: 90, width: 700, height: 540, translate: interpolate(frame, [10, 34], ['300px 0px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), opacity: interpolate(frame, [10, 20], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/sunflower.png')} width={582} height={500} style={{position: 'absolute', left: 60, top: 20}} />
			</Interactive.Div>
		</AbsoluteFill>
	);
};

// 4. 주문 버튼
const Order: React.FC<AttiPromoProps> = ({salePrice}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill>
			<Interactive.Div name="밝은 배경" style={{position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, background: '#F7F0E4', opacity: interpolate(frame, [0, 10], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			<CanvasImage name="로고" src={staticFile('atti/logo.png')} width={380} height={166} style={{position: 'absolute', left: 770, top: 44, opacity: interpolate(frame, [6, 16], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}} />
			<Interactive.Div name="제품 WATER LILY" style={{position: 'absolute', left: 170, top: 270, width: 500, height: 400, opacity: interpolate(frame, [8, 18], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [8, 28], ['0px 60px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/water-lily.png')} width={500} height={376} style={{position: 'absolute', left: 0, top: 0}} />
			</Interactive.Div>
			<Interactive.Div name="제품 SUNFLOWER" style={{position: 'absolute', left: 710, top: 270, width: 500, height: 400, opacity: interpolate(frame, [4, 14], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [4, 24], ['0px 60px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/sunflower.png')} width={454} height={390} style={{position: 'absolute', left: 23, top: -14}} />
			</Interactive.Div>
			<Interactive.Div name="제품 PLUM BLOSSOM" style={{position: 'absolute', left: 1250, top: 270, width: 500, height: 400, opacity: interpolate(frame, [12, 22], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), translate: interpolate(frame, [12, 32], ['0px 60px', '0px 0px'], {easing: Easing.bezier(0.16, 1, 0.3, 1), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<Shadow />
				<CanvasImage name="제품 사진" src={staticFile('atti/plum-blossom.png')} width={500} height={376} style={{position: 'absolute', left: 0, top: 0}} />
			</Interactive.Div>
			<Interactive.Div name="가격 한 줄" style={{position: 'absolute', left: 0, top: 712, width: 1920, textAlign: 'center', fontFamily: MYEONGJO, fontWeight: 800, fontSize: 62, color: '#3A2413', opacity: interpolate(frame, [16, 26], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				명화에서 태어난 향기, {salePrice.toLocaleString('ko-KR')}원
			</Interactive.Div>
			<Interactive.Div name="버튼" style={{position: 'absolute', left: 640, top: 836, width: 640, height: 140, opacity: interpolate(frame, [18, 26], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}), scale: interpolate(frame, [18, 30, 42, 54, 66, 78, 89], [0.85, 1.04, 1, 1.04, 1, 1.04, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}}>
				<div style={{width: '100%', height: '100%', borderRadius: 70, background: '#3A2413', color: '#FFE3A0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, fontFamily: MYEONGJO, fontWeight: 800, fontSize: 64, boxShadow: '0 18px 40px rgba(58,36,19,.35)'}}>
					지금 주문하기
					<svg width="54" height="36" viewBox="0 0 54 36" fill="none" stroke="#FFE3A0" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" style={{translate: `${4 + 4 * Math.sin((frame / 24) * Math.PI * 2)}px 0px`}}>
						<path d="M3 18H50M36 4L50 18L36 32" />
					</svg>
				</div>
			</Interactive.Div>
		</AbsoluteFill>
	);
};

export const AttiPromo: React.FC<AttiPromoProps> = (props) => {
	const expected = Math.round((props.listPrice * (1 - props.discount / 100)) / 10) * 10;
	if (expected !== props.salePrice) {
		console.warn(`판매가 확인: ${props.discount}% 할인이면 ${expected}원입니다`);
	}
	return (
		<AbsoluteFill style={{backgroundColor: '#F7F0E4'}}>
			<Sequence name="1 후킹" durationInFrames={90}>
				<Hook />
			</Sequence>
			<Sequence name="2 색채" from={90} durationInFrames={66}>
				<Point1 />
			</Sequence>
			<Sequence name="3 감정" from={140} durationInFrames={66}>
				<Point2 />
			</Sequence>
			<Sequence name="4 이야기" from={190} durationInFrames={66}>
				<Point3 />
			</Sequence>
			<Sequence name="5 할인" from={240} durationInFrames={130}>
				<Price {...props} />
			</Sequence>
			<Sequence name="6 주문" from={360} durationInFrames={90}>
				<Order {...props} />
			</Sequence>
		</AbsoluteFill>
	);
};
