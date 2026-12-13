<script lang="ts">
	import { ClipboardPaste, ImagePlus, Upload, X } from '@lucide/svelte';
	import { createClipboardImageFile, isImageFile } from '$lib/core/image-import';
	import { tick } from 'svelte';
	import { _ } from 'svelte-i18n';

	let {
		open,
		onClose,
		onSelectFile
	}: {
		open: boolean;
		onClose: () => void;
		onSelectFile: (file: File) => void;
	} = $props();

	let fileInput = $state<HTMLInputElement>();
	let dropZone = $state<HTMLDivElement>();
	let dialogPanel = $state<HTMLDivElement>();
	let isDragging = $state(false);
	let errorKey = $state('');

	function resetState() {
		isDragging = false;
		errorKey = '';
	}

	function closeDialog() {
		resetState();
		onClose();
	}

	function submitFile(file: File | null | undefined) {
		if (!isImageFile(file)) {
			errorKey = 'imageUpload.invalidFile';
			return;
		}
		errorKey = '';
		onSelectFile(file);
		closeDialog();
	}

	function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		submitFile(input.files?.[0]);
		input.value = '';
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		isDragging = false;
		submitFile(event.dataTransfer?.files[0]);
	}

	function handleDragOver(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		isDragging = true;
	}

	function handleDragLeave(event: DragEvent) {
		const nextTarget = event.relatedTarget;
		if (!(nextTarget instanceof Node) || !dropZone?.contains(nextTarget)) isDragging = false;
	}

	function handlePaste(event: ClipboardEvent) {
		if (!open) return;
		const target = event.target;
		if (
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			(target instanceof HTMLElement && target.isContentEditable)
		) {
			return;
		}

		const imageItem = Array.from(event.clipboardData?.items ?? []).find((item) =>
			item.type.startsWith('image/')
		);
		const blob = imageItem?.getAsFile();
		if (!blob) {
			errorKey = 'imageUpload.clipboardEmpty';
			return;
		}

		event.preventDefault();
		submitFile(createClipboardImageFile(blob));
	}

	function handleKeydown(event: KeyboardEvent) {
		if (!open) return;
		event.stopImmediatePropagation();
		if (event.key === 'Escape') {
			event.preventDefault();
			closeDialog();
			return;
		}
		if (event.key === 'Tab' && dialogPanel) {
			const focusable = Array.from(
				dialogPanel.querySelectorAll<HTMLElement>(
					'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), [tabindex]:not([tabindex="-1"])'
				)
			).filter((element) => !element.hasAttribute('hidden'));
			if (!focusable.length) return;
			const first = focusable[0];
			const last = focusable.at(-1)!;
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		}
	}

	$effect(() => {
		if (!open) return;
		resetState();
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		void tick().then(() => dropZone?.focus());
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	});
</script>

<svelte:window onpaste={handlePaste} onkeydown={handleKeydown} />

{#if open}
	<div
		class="modal-shade fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4 backdrop-blur-sm"
		onclick={(event) => {
			if (event.currentTarget === event.target) closeDialog();
		}}
		role="presentation"
	>
		<div
			bind:this={dialogPanel}
			aria-labelledby="image-upload-title"
			aria-modal="true"
			class="import-dialog max-h-full w-full max-w-[500px] overflow-y-auto rounded-3xl bg-white shadow-2xl shadow-slate-950/20"
			role="dialog"
		>
			<header class="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
				<div>
					<h2 id="image-upload-title" class="text-base font-semibold text-zinc-950">
						{$_('imageUpload.title')}
					</h2>
					<p class="mt-1 text-xs text-zinc-500">{$_('imageUpload.description')}</p>
				</div>
				<button
					aria-label={$_('imageUpload.close')}
					class="action size-8 shrink-0 p-0"
					onclick={closeDialog}
					type="button"
				>
					<X size={17} />
				</button>
			</header>

			<div class="p-5">
				<input
					bind:this={fileInput}
					accept="image/*"
					class="hidden"
					onchange={handleFileChange}
					type="file"
				/>
				<div
					bind:this={dropZone}
					aria-label={$_('imageUpload.dropZoneLabel')}
					class={`drop-zone group flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
						isDragging
							? 'border-blue-500 bg-blue-50'
							: 'border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/60'
					}`}
					onclick={() => fileInput?.click()}
					ondragenter={handleDragOver}
					ondragleave={handleDragLeave}
					ondragover={handleDragOver}
					ondrop={handleDrop}
					onkeydown={(event) => {
						if (event.key === 'Enter' || event.key === ' ') {
							event.preventDefault();
							fileInput?.click();
						}
					}}
					role="button"
					tabindex="0"
				>
					<div
						class={`grid h-14 w-14 place-items-center rounded-2xl border shadow-sm motion-safe:transition-colors ${
							isDragging
								? 'border-blue-200 bg-blue-600 text-white'
								: 'border-zinc-200 bg-white text-zinc-700'
						}`}
					>
						{#if isDragging}<Upload size={25} />{:else}<ImagePlus size={25} />{/if}
					</div>
					<p class="mt-4 text-sm font-medium text-zinc-900">
						{isDragging ? $_('imageUpload.releaseToUpload') : $_('imageUpload.dropHere')}
					</p>
					<p class="mt-1.5 text-xs leading-5 text-zinc-500">{$_('imageUpload.formats')}</p>
					<div
						class="my-4 flex w-full max-w-64 items-center gap-3 text-[11px] tracking-wider text-zinc-400 uppercase"
					>
						<span class="h-px flex-1 bg-zinc-200"></span>
						{$_('imageUpload.or')}
						<span class="h-px flex-1 bg-zinc-200"></span>
					</div>
					<span class="action primary">
						<Upload size={15} />
						{$_('imageUpload.chooseFile')}
					</span>
				</div>

				<div class="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
					<ClipboardPaste size={14} />
					<span>{$_('imageUpload.pasteHint')}</span>
					<kbd
						class="rounded border border-zinc-300 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 shadow-sm"
						>Ctrl+V</kbd
					>
				</div>
				{#if errorKey}
					<p class="mt-3 text-center text-xs font-medium text-red-600" role="alert">
						{$_(errorKey)}
					</p>
				{/if}
			</div>
		</div>
	</div>
{/if}
