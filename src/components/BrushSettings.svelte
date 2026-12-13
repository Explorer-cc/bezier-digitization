<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Brush, Magnet } from '@lucide/svelte';

	let {
		stroke = $bindable(),
		strokeWidth = $bindable(),
		simplifyTolerance = $bindable(),
		smoothDrawnPath = $bindable(),
		snapToGridPoints = $bindable(),
		snapClosedPaths = $bindable(),
		snapOrthogonalControlPoints = $bindable(),
		snapCollinearControlPoints = $bindable(),
		snapAngleTolerance = $bindable(),
		closedPathSnapDistance = $bindable()
	}: {
		stroke: string;
		strokeWidth: number;
		simplifyTolerance: number;
		smoothDrawnPath: boolean;
		snapToGridPoints: boolean;
		snapClosedPaths: boolean;
		snapOrthogonalControlPoints: boolean;
		snapCollinearControlPoints: boolean;
		snapAngleTolerance: number;
		closedPathSnapDistance: number;
	} = $props();
</script>

<section class="space-y-3">
	<h2 class="section-title"><Brush size={16} />{$_('brush.title')}</h2>
	<label class="field-row">
		{$_('brush.color')}
		<span class="color-field">
			<span aria-hidden="true">{stroke}</span>
			<input bind:value={stroke} type="color" />
		</span>
	</label>
	<label class="slider-row">
		{$_('brush.strokeWidth', { values: { value: strokeWidth } })}
		<input bind:value={strokeWidth} max="3" min="0.1" step="0.1" type="range" />
	</label>
	<label class="slider-row">
		{$_('brush.simplifyTolerance', { values: { value: simplifyTolerance } })}
		<input bind:value={simplifyTolerance} max="5" min="0" step="0.5" type="range" />
	</label>
	<label class="switch-row">
		<input bind:checked={smoothDrawnPath} type="checkbox" />
		{$_('brush.smoothDrawnPath')}
	</label>
</section>

<section class="space-y-3">
	<h2 class="section-title"><Magnet size={16} />{$_('brush.snapping')}</h2>
	<label class="switch-row">
		<input bind:checked={snapToGridPoints} type="checkbox" />
		{$_('brush.snapToGridPoints')}
	</label>
	<label class="switch-row">
		<input bind:checked={snapClosedPaths} type="checkbox" />
		{$_('brush.snapClosedPaths')}
	</label>
	<label class="switch-row">
		<input bind:checked={snapOrthogonalControlPoints} type="checkbox" />
		{$_('brush.snapOrthogonalControlPoints')}
	</label>
	<label class="switch-row">
		<input bind:checked={snapCollinearControlPoints} type="checkbox" />
		{$_('brush.snapCollinearControlPoints')}
	</label>
	<label class="slider-row">
		{$_('brush.closedPathSnapDistance', { values: { value: closedPathSnapDistance } })}
		<input
			bind:value={closedPathSnapDistance}
			disabled={!snapClosedPaths && !snapToGridPoints}
			max="38"
			min="4"
			step="0.5"
			type="range"
		/>
	</label>
	<label class="slider-row">
		{$_('brush.snapAngleTolerance', { values: { value: snapAngleTolerance } })}
		<input
			bind:value={snapAngleTolerance}
			disabled={!snapOrthogonalControlPoints && !snapCollinearControlPoints}
			max="30"
			min="5"
			step="1"
			type="range"
		/>
	</label>
</section>
