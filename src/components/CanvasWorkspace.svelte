<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Scan } from '@lucide/svelte';

	let {
		canvasReady,
		overlayStatus,
		canvasCursorClass,
		onResetView,
		onWheel,
		canvas = $bindable<HTMLCanvasElement>(),
		hostElement = $bindable<HTMLElement>()
	}: {
		canvasReady: boolean;
		overlayStatus: string;
		canvasCursorClass: string;
		onResetView: () => void;
		onWheel: (event: WheelEvent) => void;
		canvas?: HTMLCanvasElement;
		hostElement?: HTMLElement;
	} = $props();
</script>

<section
	bind:this={hostElement}
	class="surface workspace-canvas relative min-h-0 min-w-0 overflow-hidden"
>
	<div class="canvas-status" role="status">
		<span class="truncate">{overlayStatus}</span>
	</div>
	<button
		class="action reset-view"
		aria-label={$_('workspace.resetView')}
		title={$_('workspace.resetView')}
		onclick={onResetView}
		type="button"
	>
		<Scan size={15} /><span>{$_('workspace.resetView')}</span>
	</button>
	<canvas
		bind:this={canvas}
		class={`h-full w-full bg-white ${canvasCursorClass}`}
		height="900"
		width="1200"
		onwheel={onWheel}
	></canvas>
	{#if !canvasReady}
		<div class="absolute inset-0 grid place-items-center text-sm text-zinc-500">
			{$_('workspace.initializing')}
		</div>
	{/if}
</section>

<style>
	.workspace-canvas {
		isolation: isolate;
	}

	.workspace-canvas canvas {
		display: block;
		touch-action: none;
	}

	.canvas-status,
	.action.reset-view {
		position: absolute;
		z-index: 1;
		background: #fffffff2;
		border: 1px solid var(--line);
		box-shadow: 0 2px 8px #2034580d;
	}

	.canvas-status {
		pointer-events: none;
		bottom: 14px;
		left: 14px;
		display: flex;
		max-width: calc(100% - 28px);
		align-items: center;
		gap: 8px;
		padding: 6px 12px;
		border-radius: 18px;
		color: var(--muted);
		font-size: 12px;
	}

	.canvas-status::before {
		content: '';
		flex: none;
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #0d9e80;
	}

	.action.reset-view {
		top: 14px;
		right: 14px;
		font-size: 12px;
	}

	@media (width < 640px) {
		.reset-view span {
			display: none;
		}
	}
</style>
