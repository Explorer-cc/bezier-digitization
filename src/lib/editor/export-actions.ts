import { browser } from '$app/environment';
import type { EditorState } from './state.svelte';

const formats = {
	tikz: { name: 'TikZ', file: 'curves.tikz' },
	luadraw: { name: 'LuaDraw', file: 'curves.lua' },
	cetz: { name: 'CeTZ', file: 'curves.typ' }
};

export async function copyExport(state: EditorState) {
	if (!browser || !state.exportCode) return;
	await navigator.clipboard.writeText(state.exportCode);
	state.setStatus('status.exportCopied', { format: formats[state.exportFormat].name });
}

export function downloadExport(state: EditorState) {
	if (!browser || !state.exportCode) return;
	const blob = new Blob([state.exportCode], { type: 'text/plain;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	try {
		const anchor = document.createElement('a');
		anchor.href = url;
		anchor.download = formats[state.exportFormat].file;
		anchor.click();
	} finally {
		URL.revokeObjectURL(url);
	}
}
