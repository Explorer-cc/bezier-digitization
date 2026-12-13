<script lang="ts">
	import { ImagePlus } from '@lucide/svelte';
	import logo from '$lib/assets/beziericon.svg';
	import { tick } from 'svelte';
	import { _ } from 'svelte-i18n';
	import ImageUploadDialog from './ImageUploadDialog.svelte';
	import LanguageSwitcher from './LanguageSwitcher.svelte';

	let {
		onSelectImageFile
	}: {
		onSelectImageFile: (file: File) => void;
	} = $props();

	let uploadButton: HTMLButtonElement;
	let uploadDialogOpen = $state(false);

	function closeUploadDialog() {
		uploadDialogOpen = false;
		void tick().then(() => uploadButton?.focus());
	}
</script>

<header class="topbar flex h-14 shrink-0 items-center justify-between gap-3 px-3 sm:h-16 sm:px-5">
	<div class="flex min-w-0 items-center gap-2 sm:gap-3">
		<img src={logo} alt="" class="size-9 shrink-0" />
		<div class="min-w-0">
			<h1 class="brand text-balance">{$_('app.title')}</h1>
			<p class="hidden truncate text-xs text-slate-500 sm:block">{$_('app.subtitle')}</p>
		</div>
	</div>
	<div class="flex shrink-0 items-center gap-2 sm:gap-4">
		<LanguageSwitcher />
		<button
			bind:this={uploadButton}
			class="action primary upload-button"
			aria-label={$_('header.uploadImage')}
			aria-haspopup="dialog"
			onclick={() => (uploadDialogOpen = true)}
			type="button"
		>
			<ImagePlus size={17} />
			<span class="hidden sm:inline">{$_('header.uploadImage')}</span>
		</button>
	</div>
</header>

<ImageUploadDialog
	open={uploadDialogOpen}
	onClose={closeUploadDialog}
	onSelectFile={onSelectImageFile}
/>

<style>
	.topbar {
		background: white;
		border-bottom: 1px solid var(--line);
	}

	.brand {
		font:
			700 clamp(15px, 2vw, 20px)/1.25 'Aptos Display',
			'Segoe UI',
			sans-serif;
		letter-spacing: -0.035em;
	}
</style>
