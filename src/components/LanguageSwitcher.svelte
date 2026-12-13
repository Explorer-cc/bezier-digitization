<script lang="ts">
	import { appLocale, setAppLocale, supportedLocales, type SupportedLocale } from '$lib/i18n';
	import { Languages } from '@lucide/svelte';
	import { _ } from 'svelte-i18n';
</script>

<div class="segmented locale-switch" role="group" aria-label={$_('language.label')}>
	<Languages size={15} class="mx-1 hidden text-slate-500 sm:block" />
	{#each supportedLocales as item (item)}
		<button
			class="px-2 text-xs font-semibold"
			type="button"
			aria-pressed={$appLocale === item}
			onclick={() => setAppLocale(item as SupportedLocale)}
		>
			{$_(`language.${item}`)}
		</button>
	{/each}
</div>
