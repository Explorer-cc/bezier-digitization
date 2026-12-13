<script lang="ts">
	import { CodeXml, Copy, Download, SlidersHorizontal } from '@lucide/svelte';
	import type { ExportFormat } from '$lib/core/types';
	import { _ } from 'svelte-i18n';

	let {
		exportFormat,
		precision,
		exportCode,
		settingsHeight,
		resizing,
		onResizeStart,
		onUpdateFormat,
		onUpdatePrecision,
		onCopy,
		onDownload
	}: {
		exportFormat: ExportFormat;
		precision: number;
		exportCode: string;
		settingsHeight: number;
		resizing: boolean;
		onResizeStart: (event: PointerEvent) => void;
		onUpdateFormat: (format: ExportFormat) => void;
		onUpdatePrecision: (value: number) => void;
		onCopy: () => void;
		onDownload: () => void;
	} = $props();

	const exportFormats: Array<{ id: ExportFormat; label: string }> = [
		{ id: 'tikz', label: 'TikZ' },
		{ id: 'luadraw', label: 'LuaDraw' },
		{ id: 'cetz', label: 'CeTZ' }
	];

	function handlePrecisionChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const parsed = input.valueAsNumber;
		const next = Number.isFinite(parsed) ? Math.min(6, Math.max(0, Math.round(parsed))) : precision;
		onUpdatePrecision(next);
		input.value = String(next);
	}
</script>

<div
	role="separator"
	aria-orientation="horizontal"
	aria-label={$_('export.resizeCurvesPanel')}
	class="row-grip"
	class:active={resizing}
	onpointerdown={onResizeStart}
></div>

<section class="shrink-0 overflow-hidden" style:height={`${settingsHeight}px`}>
	<div class="h-full overflow-y-auto px-4 py-3">
		<h2 class="section-title"><SlidersHorizontal size={16} />{$_('export.settings')}</h2>
		<div class="mt-2">
			<div class="segmented grid grid-cols-3" role="group" aria-label={$_('export.format')}>
				{#each exportFormats as format (format.id)}
					<button
						class="text-xs font-semibold"
						aria-pressed={exportFormat === format.id}
						onclick={() => onUpdateFormat(format.id)}
						type="button"
					>
						{format.label}
					</button>
				{/each}
			</div>
		</div>
		<label class="field-row mt-3">
			{$_('export.precision')}
			<input
				class="number-field"
				max="6"
				min="0"
				type="number"
				value={precision}
				onchange={handlePrecisionChange}
			/>
		</label>
	</div>
</section>

<div
	role="separator"
	aria-orientation="horizontal"
	aria-label={$_('export.resizeCodePanel')}
	class="row-grip"
	class:active={resizing}
	onpointerdown={onResizeStart}
></div>

<section class="code-panel flex min-h-40 flex-1 flex-col px-4 pt-3 pb-4">
	<div class="flex flex-wrap items-center justify-between gap-1">
		<h2 class="section-title"><CodeXml size={16} />{$_('export.codeOutput')}</h2>
		<div class="flex gap-1.5">
			<button
				class="action small primary"
				disabled={!exportCode}
				onclick={onCopy}
				aria-label={$_('export.copy')}
				title={$_('export.copy')}
				type="button"
			>
				<Copy size={14} />
				<span>{$_('export.copy')}</span>
			</button>
			<button
				class="action small"
				disabled={!exportCode}
				onclick={onDownload}
				aria-label={$_('export.download')}
				title={$_('export.download')}
				type="button"
			>
				<Download size={14} />
				<span>{$_('export.download')}</span>
			</button>
		</div>
	</div>
	<textarea
		class="code-output"
		aria-label={$_('export.codeOutput')}
		placeholder={$_('export.empty')}
		spellcheck={false}
		readonly
		value={exportCode}
	></textarea>
</section>

<style>
	.code-panel {
		container-type: inline-size;
	}

	@container (width < 296px) {
		.action span {
			display: none;
		}

		.action {
			min-width: 36px;
			min-height: 32px;
		}
	}

	.code-output {
		flex: 1;
		min-height: 42px;
		margin-top: 12px;
		resize: none;
		border-radius: 12px;
		background: #17263e;
		color: #d6e9ff;
		padding: 14px;
		font:
			12px/1.7 'Cascadia Code',
			Consolas,
			monospace;
	}

	.code-output:placeholder-shown {
		background: var(--tint);
		border: 1px solid var(--line);
	}

	.code-output::placeholder {
		color: var(--muted);
	}
</style>
