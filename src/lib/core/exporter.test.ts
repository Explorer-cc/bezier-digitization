import { describe, expect, it } from 'vitest';
import {
	exportCurves,
	exportCurvesToCetz,
	exportCurvesToLuaDraw,
	exportCurvesToTikz,
	formatNumber
} from './exporter';
import type { CoordinateSystem, CurvePath } from './types';

const system: CoordinateSystem = {
	originCanvas: { x: 0, y: 0 },
	xAxisPoint: { x: 100, y: 0 },
	unitCanvasLength: 100,
	axisUnits: { x: 1, y: 1 }
};

const curve: CurvePath = {
	id: 'curve-1',
	name: 'Curve 1',
	stroke: '#111827',
	strokeWidth: 0.4,
	segments: [
		{
			start: { x: 0, y: 0 },
			control1: { x: 25, y: -50 },
			control2: { x: 75, y: -50 },
			end: { x: 100, y: 0 }
		}
	],
	closed: false
};

const closedCurve: CurvePath = {
	...curve,
	id: 'closed-curve',
	name: 'Closed Curve',
	closed: true,
	segments: [
		...curve.segments,
		{
			start: { x: 100, y: 0 },
			control1: { x: 75, y: 50 },
			control2: { x: 25, y: 50 },
			end: { x: 0, y: 0 }
		}
	]
};

describe('TikZ exporter', () => {
	it('normalizes negative zero after rounding', () => {
		expect(formatNumber(-0.4, 0)).toBe('0');
		expect(formatNumber(-0, 0)).toBe('0');
		expect(formatNumber(-0.004, 2)).toBe('0');
	});

	it('keeps integer trailing zeros when precision is zero', () => {
		expect(formatNumber(100, 0)).toBe('100');
		expect(formatNumber(10, 0)).toBe('10');
		expect(formatNumber(120, 0)).toBe('120');
		expect(formatNumber(100, 2)).toBe('100');
		expect(formatNumber(100.5, 2)).toBe('100.5');
		expect(formatNumber(1.5, 2)).toBe('1.5');
	});

	it('exports cubic Bezier controls', () => {
		expect(
			exportCurvesToTikz([curve], system, {
				precision: 2,
				format: 'tikz'
			})
		).toBe('\\draw[] (0,0)\n.. controls (0.25,0.5) and (0.75,0.5) .. (1,0);');
	});

	it('scales control points and endpoints independently without changing the curve', () => {
		const calibrated = { ...system, axisUnits: { x: 2, y: 5 } };
		const options = { precision: 2, format: 'tikz' } as const;
		expect(exportCurvesToTikz([curve], calibrated, options)).toBe(
			'\\draw[] (0,0)\n.. controls (0.5,2.5) and (1.5,2.5) .. (2,0);'
		);
		expect(exportCurvesToTikz([curve], system, options)).toContain('(0.25,0.5)');
	});

	it('exports closed TikZ paths with cycle', () => {
		expect(
			exportCurvesToTikz([closedCurve], system, {
				precision: 2,
				format: 'tikz'
			})
		).toContain('-- cycle;');
	});

	it('exports LuaDraw Dbezier paths', () => {
		expect(
			exportCurvesToLuaDraw([curve], system, {
				precision: 2,
				format: 'luadraw'
			})
		).toBe('g:Dbezier({Z(0,0), Z(0.25,0.5), Z(0.75,0.5), Z(1,0)}, "line width=0.4pt, draw=black")');
	});

	it('exports closed LuaDraw paths using Dpath closepath', () => {
		expect(
			exportCurvesToLuaDraw([closedCurve], system, {
				precision: 2,
				format: 'luadraw'
			})
		).toContain('"cl"');
	});

	it('exports CeTZ bezier paths', () => {
		expect(
			exportCurvesToCetz([curve], system, {
				precision: 2,
				format: 'cetz'
			})
		).toBe('bezier((0,0), (1,0), (0.25,0.5), (0.75,0.5), stroke: 0.4pt + black)');
	});

	it('exports closed CeTZ paths with a closing line', () => {
		expect(
			exportCurvesToCetz(
				[
					{
						...curve,
						closed: true
					}
				],
				system,
				{
					precision: 2,
					format: 'cetz'
				}
			)
		).toContain('line((1,0), (0,0), stroke: 0.4pt + black)');
	});

	it('omits redundant CeTZ closing lines when the last endpoint already equals the start', () => {
		expect(
			exportCurvesToCetz([closedCurve], system, {
				precision: 2,
				format: 'cetz'
			})
		).not.toContain('line(');
	});

	it('dispatches by export format', () => {
		expect(
			exportCurves([curve], system, {
				precision: 2,
				format: 'luadraw'
			})
		).toContain('g:Dbezier');
	});
});
