<script lang="ts">
	import type { ToolMode } from '$lib/core/types';
	import { Hand, Pencil, PenTool, Redo2, Undo2, MousePointer2 } from '@lucide/svelte';
	import { _ } from 'svelte-i18n';

	let {
		activeTool,
		canUndo,
		canRedo,
		onSetTool,
		onUndo,
		onRedo
	}: {
		activeTool: ToolMode;
		canUndo: boolean;
		canRedo: boolean;
		onSetTool: (mode: ToolMode) => void;
		onUndo: () => void;
		onRedo: () => void;
	} = $props();

	const tools: Array<{ id: ToolMode; labelKey: string; icon: typeof Pencil }> = [
		{ id: 'pan', labelKey: 'toolbar.pan', icon: Hand },
		{ id: 'brush', labelKey: 'toolbar.brush', icon: Pencil },
		{ id: 'point', labelKey: 'toolbar.point', icon: PenTool }
	];
</script>

<section>
	<h2 class="section-title"><MousePointer2 size={16} />{$_('toolbar.title')}</h2>
	<div class="segmented mt-3 grid grid-cols-3">
		{#each tools as item (item.id)}
			{@const Icon = item.icon}
			<button
				class="tool-button"
				aria-pressed={activeTool === item.id}
				onclick={() => onSetTool(item.id)}
				type="button"
			>
				<Icon size={16} />
				{$_(item.labelKey)}
			</button>
		{/each}
	</div>
	<div class="mt-2 grid grid-cols-2 gap-2">
		<button class="action" disabled={!canUndo} onclick={onUndo} type="button" title="Ctrl+Z">
			<Undo2 size={16} />
			{$_('toolbar.undo')}
		</button>
		<button class="action" disabled={!canRedo} onclick={onRedo} type="button" title="Ctrl+Y">
			<Redo2 size={16} />
			{$_('toolbar.redo')}
		</button>
	</div>
</section>
