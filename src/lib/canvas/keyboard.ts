import { getImageNudgeDelta } from '../core/image';
import type { CanvasEditor } from '../editor/editor';

export function bindKeyboard(editor: CanvasEditor, view: paper.View, cancelDraft: () => boolean) {
	const { state } = editor;
	const pressed = new Set<string>();

	function finishNudge() {
		if (!pressed.size) return;
		pressed.clear();
		editor.finish('status.imageNudged');
	}

	function keyup(event: KeyboardEvent) {
		const key = event.key.toLowerCase();
		if (!pressed.has(key)) return;
		if (pressed.size === 1) finishNudge();
		else pressed.delete(key);
	}

	function keydown(event: KeyboardEvent) {
		const target = event.target;
		if (
			target instanceof HTMLInputElement ||
			target instanceof HTMLTextAreaElement ||
			target instanceof HTMLSelectElement ||
			(target instanceof HTMLElement && target.isContentEditable)
		)
			return;
		const key = event.key.toLowerCase();
		const command = event.ctrlKey || event.metaKey;
		if (state.selectedImage && !state.selectedImage.locked && !command && !event.altKey) {
			const delta = getImageNudgeDelta(key, view.zoom, event.shiftKey);
			if (delta) {
				event.preventDefault();
				if (!pressed.size) editor.begin();
				pressed.add(key);
				editor.moveImage(delta);
				return;
			}
		}
		if (command || key === 'escape' || key === 'delete' || key === 'backspace') finishNudge();
		if (key === 'escape') {
			if (editor.restore('cancel')) return event.preventDefault();
			if (state.activeTool === 'point' && cancelDraft())
				state.setStatus('status.pointDraftCanceled');
			else if (state.selectedObject) editor.selection.clear();
			else return;
		} else if (key === 'delete' || key === 'backspace') {
			editor.restore('cancel');
			if (state.selectedImage) editor.removeImage();
			else if (state.selectedCurveIds.length) editor.removeSelectedCurves();
			else return;
		} else if (command && !event.altKey && (key === 'z' || key === 'y')) {
			editor.restore(key === 'z' && !event.shiftKey ? 'undo' : 'redo');
		} else return;
		event.preventDefault();
	}

	const listeners = new AbortController();
	const { signal } = listeners;
	window.addEventListener('keydown', keydown, { signal });
	window.addEventListener('keyup', keyup, { signal });
	window.addEventListener('blur', finishNudge, { signal });
	return () => listeners.abort();
}
