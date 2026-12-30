import type {Caption} from '@remotion/captions';
import {loadFont} from '@remotion/google-fonts/NanumPenScript';
import {Audio} from '@remotion/media';
import React from 'react';
import {AbsoluteFill, Easing, Interactive, interpolate, staticFile, useCurrentFrame, useVideoConfig, type InteractivitySchema} from 'remotion';
import {ProductSketch, type ProductSketchProps} from './ProductSketch';

const {fontFamily} = loadFont('normal', {ignoreTooManyRequestsWarning: true});

type Props = {readonly captions: Caption[]; readonly style?: React.CSSProperties};

const schema = {...Interactive.captionsSchema} as const satisfies InteractivitySchema;

// pageBreakAfter가 있는 단어까지가 자막 한 줄
const toLines = (captions: readonly Caption[]) => {
	const lines: Caption[][] = [[]];
	for (const c of captions) {
		lines[lines.length - 1].push(c);
		if (c.pageBreakAfter) lines.push([]);
	}

	return lines.filter((line) => line.length > 0);
};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// 종이테이프 위에 손글씨로 한 단어씩 적히는 자막
const SketchCaptionsContent: React.FC<Props> = ({captions, style}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const ms = (frame / fps) * 1000;
	const line = toLines(captions).find((l) => ms >= l[0].startMs && ms < l[l.length - 1].endMs);
	if (!line) return null;
	const start = line[0].startMs;
	const end = line[line.length - 1].endMs;
	return (
		<div style={{position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center', ...style}}>
			<div
				style={{
					padding: '6px 46px 10px',
					background: '#FFFDF6',
					boxShadow: '0 5px 14px rgba(67,54,46,0.2)',
					rotate: '-0.5deg',
					color: '#43362E',
					fontFamily,
					fontSize: 88,
					lineHeight: 1.1,
					whiteSpace: 'pre',
					WebkitTextStroke: '1.6px #43362E',
					opacity: interpolate(ms, [start, start + 130, end - 130, end], [0, 1, 1, 0], clamp),
				}}
			>
				{line.map((w) => (
					<span
						key={w.startMs}
						style={{
							display: 'inline-block',
							whiteSpace: 'pre',
							opacity: interpolate(ms, [w.startMs, w.startMs + 160], [0, 1], clamp),
							translate: interpolate(ms, [w.startMs, w.startMs + 260], ['0px 16px', '0px 0px'], {...clamp, easing: Easing.out(Easing.cubic)}),
						}}
					>
						{w.text}
					</span>
				))}
			</div>
		</div>
	);
};

export const SketchCaptions = Interactive.create({
	Component: SketchCaptionsContent,
	componentName: '<SketchCaptions>',
	schema,
});

export const ProductSketchCaption: React.FC<ProductSketchProps> = (props) => {
	return (
		<AbsoluteFill>
			<ProductSketch {...props} captionRoom />
			<SketchCaptions
				name="자막"
				captions={[
					{text: '매일', startMs: 300, endMs: 530, timestampMs: 300, confidence: null},
					{text: ' 바르는', startMs: 530, endMs: 760, timestampMs: 530, confidence: null},
					{text: ' 수분', startMs: 760, endMs: 990, timestampMs: 760, confidence: null},
					{text: ' 크림,', startMs: 990, endMs: 1220, timestampMs: 990, confidence: null},
					{text: ' 수담결', startMs: 1220, endMs: 3250, timestampMs: 1220, confidence: null, pageBreakAfter: true},
					{text: '촉촉함은', startMs: 3550, endMs: 3780, timestampMs: 3550, confidence: null},
					{text: ' 24시간', startMs: 3780, endMs: 4750, timestampMs: 3780, confidence: null, pageBreakAfter: true},
					{text: '민감성', startMs: 4900, endMs: 5080, timestampMs: 4900, confidence: null},
					{text: ' 테스트까지', startMs: 5080, endMs: 5260, timestampMs: 5080, confidence: null},
					{text: ' 마쳤어요', startMs: 5260, endMs: 6100, timestampMs: 5260, confidence: null, pageBreakAfter: true},
					{text: '식물', startMs: 6250, endMs: 6391, timestampMs: 6250, confidence: null},
					{text: ' 유래', startMs: 6391, endMs: 6532, timestampMs: 6391, confidence: null},
					{text: ' 성분을', startMs: 6532, endMs: 6673, timestampMs: 6532, confidence: null},
					{text: ' 담았고요', startMs: 6673, endMs: 7500, timestampMs: 6673, confidence: null, pageBreakAfter: true},
					{text: '정가', startMs: 7750, endMs: 7975, timestampMs: 7750, confidence: null},
					{text: ' 29,000원에서', startMs: 7975, endMs: 8200, timestampMs: 7975, confidence: null},
					{text: ' 30%', startMs: 8200, endMs: 8425, timestampMs: 8200, confidence: null},
					{text: ' 할인', startMs: 8425, endMs: 9750, timestampMs: 8425, confidence: null, pageBreakAfter: true},
					{text: '지금은', startMs: 9850, endMs: 10080, timestampMs: 9850, confidence: null},
					{text: ' 20,300원', startMs: 10080, endMs: 11500, timestampMs: 10080, confidence: null, pageBreakAfter: true},
					{text: '오늘,', startMs: 11750, endMs: 11980, timestampMs: 11750, confidence: null},
					{text: ' 가볍게', startMs: 11980, endMs: 12210, timestampMs: 11980, confidence: null},
					{text: ' 시작해', startMs: 12210, endMs: 12440, timestampMs: 12210, confidence: null},
					{text: ' 보세요', startMs: 12440, endMs: 14700, timestampMs: 12440, confidence: null, pageBreakAfter: true},
				]}
			/>
		</AbsoluteFill>
	);
};

// 세레나 음성(1.12배)의 줄 시작에 맞춘 그림 시간. [영상 초, 원래 그림 초]
const VOICE_TIME: ProductSketchProps['timeMap'] = [[0, 0], [3.03, 3.4], [5.37, 4.78], [7.54, 6.12], [9.98, 7.52], [13.85, 9.85], [15.72, 11.2], [20, 15]];

export const ProductSketchVoice: React.FC<ProductSketchProps> = (props) => {
	const {fps} = useVideoConfig();
	return (
		<AbsoluteFill>
			<ProductSketch {...props} captionRoom timeMap={VOICE_TIME} />
			<SketchCaptions
				name="자막"
				captions={[
					{text: '매일', startMs: 335, endMs: 692, timestampMs: 335, confidence: null},
					{text: ' 바르는', startMs: 692, endMs: 1183, timestampMs: 692, confidence: null},
					{text: ' 수분', startMs: 1183, endMs: 1478, timestampMs: 1183, confidence: null},
					{text: ' 크림,', startMs: 1478, endMs: 2138, timestampMs: 1478, confidence: null},
					{text: ' 수담결', startMs: 2138, endMs: 3067, timestampMs: 2138, confidence: null, pageBreakAfter: true},
					{text: '촉촉함은', startMs: 3120, endMs: 4147, timestampMs: 3120, confidence: null},
					{text: ' 24시간', startMs: 4147, endMs: 5380, timestampMs: 4147, confidence: null, pageBreakAfter: true},
					{text: '민감성', startMs: 5460, endMs: 5942, timestampMs: 5460, confidence: null},
					{text: ' 테스트까지', startMs: 5942, endMs: 6719, timestampMs: 5942, confidence: null},
					{text: ' 마쳤어요', startMs: 6719, endMs: 7576, timestampMs: 6719, confidence: null, pageBreakAfter: true},
					{text: '식물', startMs: 7629, endMs: 8013, timestampMs: 7629, confidence: null},
					{text: ' 유래', startMs: 8013, endMs: 8388, timestampMs: 8013, confidence: null},
					{text: ' 성분을', startMs: 8388, endMs: 8960, timestampMs: 8388, confidence: null},
					{text: ' 담았고요', startMs: 8960, endMs: 10050, timestampMs: 8960, confidence: null, pageBreakAfter: true},
					{text: '정가', startMs: 10067, endMs: 10335, timestampMs: 10067, confidence: null},
					{text: ' 29,000원에서', startMs: 10335, endMs: 12120, timestampMs: 10335, confidence: null},
					{text: ' 30%', startMs: 12120, endMs: 12960, timestampMs: 12120, confidence: null},
					{text: ' 할인', startMs: 12960, endMs: 13844, timestampMs: 12960, confidence: null, pageBreakAfter: true},
					{text: '지금은', startMs: 13942, endMs: 14513, timestampMs: 13942, confidence: null},
					{text: ' 20,300원', startMs: 14513, endMs: 15728, timestampMs: 14513, confidence: null, pageBreakAfter: true},
					{text: '오늘,', startMs: 15808, endMs: 16799, timestampMs: 15808, confidence: null},
					{text: ' 가볍게', startMs: 16799, endMs: 17281, timestampMs: 16799, confidence: null},
					{text: ' 시작해', startMs: 17281, endMs: 17772, timestampMs: 17281, confidence: null},
					{text: ' 보세요', startMs: 17772, endMs: 19268, timestampMs: 17772, confidence: null, pageBreakAfter: true},
				]}
			/>
			<Audio name="세레나 내레이션" src={staticFile('promo-sketch-serena.mp3')} from={0.35 * fps} />
		</AbsoluteFill>
	);
};
