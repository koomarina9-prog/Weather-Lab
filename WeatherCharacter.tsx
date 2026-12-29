import React from 'react';
import type {Kind} from './weatherData';

const INK = '#2B3150';

const CLOUD = 'M78 250C34 250 14 220 20 188C25 160 48 146 70 146C74 98 110 70 152 74C182 76 204 92 214 116C256 106 292 136 288 178C308 220 278 250 240 250Z';

const Face: React.FC<{readonly frame: number; readonly x: number; readonly y: number; readonly mood?: 'smile' | 'open' | 'sleepy'}> = ({
	frame,
	x,
	y,
	mood = 'smile',
}) => {
	const blink = frame % 75 > 69 ? 0.12 : 1;
	return (
		<g transform={`translate(${x} ${y})`}>
			{[-34, 34].map((ex) =>
				mood === 'sleepy' ? (
					<path key={ex} d={`M${ex - 12} -2Q${ex} 10 ${ex + 12} -2`} fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
				) : (
					<g key={ex} transform={`translate(${ex} 0) scale(1 ${blink})`}>
						<ellipse rx={11} ry={14} fill={INK} />
						<circle cx={4} cy={-5} r={4} fill="#fff" />
					</g>
				),
			)}
			<ellipse cx={-58} cy={20} rx={14} ry={9} fill="#FF8FA3" opacity={0.75} />
			<ellipse cx={58} cy={20} rx={14} ry={9} fill="#FF8FA3" opacity={0.75} />
			{mood === 'open' ? (
				<ellipse cx={0} cy={26} rx={11} ry={13 + 3 * Math.sin(frame / 5)} fill="#B8434F" stroke={INK} strokeWidth={5} />
			) : (
				<path d="M-16 16Q0 36 16 16" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
			)}
		</g>
	);
};

const Feet: React.FC<{readonly frame: number; readonly y: number; readonly color: string}> = ({frame, y, color}) => (
	<>
		{[-1, 1].map((s) => (
			<ellipse key={s} cx={150 + s * 34} cy={y + 5 * Math.sin(frame / 5 + s * 1.5)} rx={21} ry={13} fill={color} />
		))}
	</>
);

export const WeatherCharacter: React.FC<{readonly kind: Kind; readonly night: boolean; readonly frame: number; readonly size: number}> = ({
	kind,
	night,
	frame,
	size,
}) => {
	const wave = Math.sin(frame / 6) * 14;
	let art: React.ReactNode;
	if (kind === 'clear' && night) {
		art = (
			<>
				<Feet frame={frame} y={272} color="#E3B341" />
				<circle cx={150} cy={160} r={108} fill="#FFE08A" />
				<path d="M150 52A108 108 0 0 1 150 268A150 150 0 0 0 150 52Z" fill="#F6C955" />
				<circle cx={95} cy={105} r={13} fill="#F6CF68" />
				<circle cx={190} cy={225} r={10} fill="#ECBB48" />
				<Face frame={frame} x={146} y={160} mood="sleepy" />
				<g transform={`rotate(${wave / 2} 190 70)`}>
					<path d="M78 92Q120 14 232 60Q200 54 196 74Q136 50 78 92Z" fill="#5B6BD6" />
					<path d="M72 96Q136 46 206 78" fill="none" stroke="#fff" strokeWidth={18} strokeLinecap="round" />
					<circle cx={234} cy={62} r={15} fill="#fff" />
				</g>
			</>
		);
	} else if (kind === 'clear') {
		art = (
			<>
				<g transform={`rotate(${frame * 0.8} 150 150)`}>
					{Array.from({length: 12}, (_, i) => (
						<rect key={i} x={139} y={4 + (i % 2) * 8} width={22} height={48} rx={11} fill={i % 2 ? '#FFC93C' : '#FF9F1C'} transform={`rotate(${i * 30} 150 150)`} />
					))}
				</g>
				<circle cx={150} cy={150} r={92} fill="#FFD23F" />
				<path d="M150 58A92 92 0 0 1 150 242A128 128 0 0 0 150 58Z" fill="#FFBE2E" />
				<Face frame={frame} x={148} y={148} mood="open" />
			</>
		);
	} else if (kind === 'snow') {
		art = (
			<>
				<path d="M62 190L14 160M26 168L18 184" stroke="#8A5A3C" strokeWidth={8} strokeLinecap="round" transform={`rotate(${wave} 62 190)`} />
				<path d="M238 190L286 160M274 168L282 184" stroke="#8A5A3C" strokeWidth={8} strokeLinecap="round" transform={`rotate(${-wave} 238 190)`} />
				<circle cx={150} cy={212} r={82} fill="#fff" />
				<path d="M150 130A82 82 0 0 1 150 294A116 116 0 0 0 150 130Z" fill="#DCE9F8" />
				<circle cx={150} cy={106} r={70} fill="#fff" />
				<Face frame={frame} x={150} y={98} />
				<path d="M150 104L184 114L150 118Z" fill="#FF8A3D" />
				<path d="M92 152Q150 186 208 152" fill="none" stroke="#E5484D" strokeWidth={22} strokeLinecap="round" />
				<path d="M186 164L198 214" stroke="#C9363C" strokeWidth={22} strokeLinecap="round" />
				<circle cx={150} cy={212} r={7} fill={INK} />
				<circle cx={150} cy={244} r={7} fill={INK} />
				<path d="M84 74Q92 20 150 20Q208 20 216 74Z" fill="#3D7BE0" />
				<rect x={76} y={62} width={148} height={24} rx={12} fill="#fff" />
				<circle cx={150} cy={16} r={15} fill="#fff" />
			</>
		);
	} else if (kind === 'rain') {
		art = (
			<>
				<g transform={`rotate(${wave / 3} 150 200)`}>
					<path d="M226 74V214" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
					<path d="M18 104Q30 -4 158 -6Q286 -4 296 104Q272 84 250 104Q226 82 204 104Q180 82 158 104Q134 82 112 104Q88 82 64 104Q42 84 18 104Z" fill="#FF6B6B" />
					<path d="M112 104Q116 26 158 -6Q200 26 204 104Q180 82 158 104Q134 82 112 104Z" fill="#FF9B9B" />
				</g>
				<Feet frame={frame} y={286} color="#FFD23F" />
				<path d="M150 92C188 140 226 174 226 214A76 72 0 0 1 74 214C74 174 112 140 150 92Z" fill="#6EC3FF" />
				<path d="M150 92C188 140 226 174 226 214A76 72 0 0 1 150 286Q206 200 150 92Z" fill="#4DA9F2" />
				<Face frame={frame} x={148} y={208} />
			</>
		);
	} else {
		const dark = kind === 'thunder';
		const body = dark ? '#8C94B8' : kind === 'fog' ? '#E3E8EE' : '#fff';
		const shade = dark ? '#727BA3' : kind === 'fog' ? '#CBD3DC' : '#DCE8F5';
		art = (
			<>
				{dark ? (
					<path d="M170 232L122 300H152L136 346L200 278H168L190 232Z" fill="#FFD23F" stroke="#F2A900" strokeWidth={4} strokeLinejoin="round" opacity={frame % 45 < 32 ? 1 : 0.35} />
				) : (
					<Feet frame={frame} y={254} color={shade} />
				)}
				<path d={CLOUD} fill={body} />
				<path d="M20 200Q70 236 150 230Q240 226 290 184Q306 222 276 243Q262 250 240 250H78C34 250 16 222 20 200Z" fill={shade} />
				<Face frame={frame} x={152} y={172} mood={dark ? 'open' : kind === 'fog' ? 'sleepy' : 'smile'} />
				{kind === 'fog'
					? [0, 1].map((i) => (
							<path key={i} d={`M${20 + i * 40} ${280 + i * 26}H${220 + i * 50}`} stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.8} transform={`translate(${Math.sin(frame / 12 + i * 2) * 16} 0)`} />
						))
					: null}
			</>
		);
	}

	return (
		<svg width={size} height={size} viewBox="0 0 300 300" style={{display: 'block', overflow: 'visible'}}>
			{art}
		</svg>
	);
};

export const MiniIcon: React.FC<{readonly kind: Kind; readonly night: boolean}> = ({kind, night}) => {
	const cloud = (fill: string) => <path d={CLOUD} fill={fill} transform="translate(0 -40)" />;
	return (
		<svg width={92} height={92} viewBox="0 0 300 300" style={{overflow: 'visible'}}>
			{kind === 'clear' ? (
				night ? (
					<path d="M190 40A115 115 0 1 0 262 205A95 95 0 0 1 190 40Z" fill="#FFE08A" />
				) : (
					<>
						{Array.from({length: 8}, (_, i) => (
							<rect key={i} x={139} y={10} width={22} height={46} rx={11} fill="#FFD23F" transform={`rotate(${i * 45} 150 150)`} />
						))}
						<circle cx={150} cy={150} r={76} fill="#FFD23F" />
					</>
				)
			) : (
				cloud(kind === 'thunder' || kind === 'rain' ? '#D5DEEE' : '#fff')
			)}
			{kind === 'rain' ? [90, 150, 210].map((x) => <path key={x} d={`M${x} 232L${x - 14} 280`} stroke="#8FD3FF" strokeWidth={18} strokeLinecap="round" />) : null}
			{kind === 'snow' ? [90, 150, 210].map((x, i) => <circle key={x} cx={x} cy={248 + (i % 2) * 26} r={14} fill="#fff" />) : null}
			{kind === 'thunder' ? <path d="M165 200L120 262H150L136 306L198 240H166L186 200Z" fill="#FFD23F" /> : null}
			{kind === 'fog' ? [240, 276].map((y) => <path key={y} d={`M60 ${y}H240`} stroke="#fff" strokeWidth={16} strokeLinecap="round" />) : null}
		</svg>
	);
};
