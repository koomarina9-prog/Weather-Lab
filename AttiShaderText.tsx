import React, {useLayoutEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {ThreeCanvas} from '@remotion/three';
import {cancelRender, continueRender, delayRender, interpolate, useCurrentFrame} from 'remotion';

const PAD = 24;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const FRAGMENT = /* glsl */ `
uniform sampler2D map; uniform vec2 size; uniform float f; uniform float reveal; uniform float settle; uniform vec3 a; uniform vec3 b; uniform vec3 hot;
varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
void main(){
	float ink = texture2D(map, vUv).a;
	if(ink < .004) discard;
	vec2 p = vUv*size;
	// 물감 같은 색 흐름. 글자 모양과 위치는 그대로이고 안쪽 색만 움직인다
	vec2 q = p/120.; q += vec2(n(q*1.3+f*.03), n(q*1.3+7.-f*.025))*1.6;
	float flow = n(q + f*.035);
	vec3 paint = mix(a, b, smoothstep(.22,.78,flow));
	paint = mix(paint, hot, pow(n(q*2.1 - f*.05), 3.)*1.6);
	// 망점
	vec2 g = mat2(.8,-.6,.6,.8)*p/9.; float dotv = length(fract(g)-.5);
	paint += (1.-smoothstep(.16+.24*flow,.24+.24*flow,dotv))*.28;
	// 왼쪽부터 노이즈 결을 따라 드러난다
	float edge = vUv.x*.62 + n(p/34.)*.38;
	float r = reveal*1.12; float on = smoothstep(edge, edge+.05, r);
	float rim = on*(1.-smoothstep(edge+.05, edge+.2, r));
	// 색이 노이즈 결을 따라 흰색으로 가라앉는다
	float white = smoothstep(edge*.7, edge*.7+.3, settle);
	vec3 c = mix(paint, vec3(1.), white) + rim*vec3(1.,.92,.75)*.7;
	gl_FragColor = vec4(min(c, vec3(1.)), ink*on);
}`;

// 셰이더 글자: start 프레임부터 색 물결로 드러나 흰 글자로 자리 잡는다. 위치는 움직이지 않는다
export const ShaderText: React.FC<{text: string; fontFamily: string; fontSize: number; start: number; colors: [string, string, string]}> = ({text, fontFamily, fontSize, start, colors}) => {
	const frame = useCurrentFrame();
	const [shape, setShape] = useState<{canvas: HTMLCanvasElement; w: number; h: number} | null>(null);
	const [handle] = useState(() => delayRender('글자 모양 준비'));
	useLayoutEffect(() => {
		const font = `800 ${fontSize}px ${fontFamily}`;
		document.fonts.load(font, text).then(() => {
			const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
			c.font = font;
			const m = c.measureText(text), w = Math.ceil(m.width) + PAD * 2, h = Math.ceil(fontSize * 1.15) + PAD * 2;
			canvas.width = w * 2;
			canvas.height = h * 2;
			c.scale(2, 2);
			c.font = font;
			c.fillStyle = '#fff';
			c.fillText(text, PAD, PAD + (fontSize * 1.15 - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
			setShape({canvas, w, h});
			continueRender(handle);
		}, cancelRender);
	}, [text, fontFamily, fontSize, handle]);
	const [c0, c1, c2] = colors;
	const material = useMemo(() => {
		if (!shape) return null;
		const map = new THREE.CanvasTexture(shape.canvas);
		const rgb = (c: string) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255));
		return new THREE.ShaderMaterial({
			transparent: true,
			uniforms: {map: {value: map}, size: {value: new THREE.Vector2(shape.w, shape.h)}, f: {value: 0}, reveal: {value: 0}, settle: {value: 0}, a: {value: rgb(c0)}, b: {value: rgb(c1)}, hot: {value: rgb(c2)}},
			vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}',
			fragmentShader: FRAGMENT,
		});
	}, [shape, c0, c1, c2]);
	if (!shape || !material) return null;
	material.uniforms.f.value = frame;
	material.uniforms.reveal.value = interpolate(frame, [start, start + 24], [0, 1], clamp);
	material.uniforms.settle.value = interpolate(frame, [start + 24, start + 48], [0, 1], clamp);
	return (
		<div style={{position: 'absolute', left: -PAD, top: -PAD, width: shape.w, height: shape.h}}>
			<ThreeCanvas width={shape.w} height={shape.h} flat gl={{alpha: true, antialias: true}}>
				<mesh frustumCulled={false} material={material}>
					<planeGeometry args={[2, 2]} />
				</mesh>
			</ThreeCanvas>
		</div>
	);
};
