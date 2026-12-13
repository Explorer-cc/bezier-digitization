import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const code = (page: Page) => page.locator('textarea');
type Point = [number, number];

async function center(locator: Locator): Promise<Point> {
	await locator.scrollIntoViewIfNeeded();
	const box = (await locator.boundingBox())!;
	return [box.x + box.width / 2, box.y + box.height / 2];
}

async function drag(page: Page, from: Point, to: Point) {
	await page.mouse.move(...from);
	await page.mouse.down();
	await page.mouse.move(...to, { steps: 5 });
	await page.mouse.up();
}

async function setUnits(page: Page, axis: 'X' | 'Y', value: string) {
	const input = page.getByLabel(`${axis} 轴单位`);
	await input.fill(value);
	await input.blur();
}

// Use the real canvas and the visible calibration, not the editor's state.
async function trace(page: Page, points: Point[], closed = false) {
	const [x, y] = await center(page.locator('canvas'));
	await button(page, '描点').click();
	for (const [i, [dx, dy]] of points.entries()) {
		await page.clock.setFixedTime(new Date(1700000000000 + i * 300));
		await page.mouse.click(x + dx, y + dy);
	}
	if (closed) {
		await page.mouse.click(x + points[0][0] + 3, y + points[0][1] + 2);
	} else {
		const [dx, dy] = points.at(-1)!;
		await page.mouse.click(x + dx + 30, y + dy + 30);
	}
}

const line: Point[] = [
	[-200, -100],
	[100, -100]
];
const tikz = '\\draw[] (-2,1)\n.. controls (-1,1) and (0,1) .. (1,1);';

test.beforeEach(async ({ page }) => {
	await page.goto('./');
	await expect(page.locator('canvas')).toBeVisible();
	await expect(page.getByText('初始化画布...')).toBeHidden({ timeout: 45_000 });
});

test('point completion, calibration, precision, format, copy and download', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await trace(page, line);
	await expect(code(page)).toHaveValue(tikz);
	const [x, y] = await center(page.locator('canvas'));
	await drag(page, [x + 100, y], [x + 200, y + 50]);
	await expect(code(page)).toHaveValue(/\(-1,0\.5\)/);
	await drag(page, [x, y], [x, y + 100]);
	await expect(code(page)).toHaveValue(/\(-1,1\)/);
	await setUnits(page, 'X', '10');
	await expect(code(page)).toHaveValue(/\(-10,1\)/);
	await setUnits(page, 'Y', '4');
	await expect(code(page)).toHaveValue(/\(-10,4\)/);
	await button(page, '撤销').click();
	await expect(page.getByLabel('Y 轴单位')).toHaveValue('1');
	await expect(code(page)).toHaveValue(/\(-10,1\)/);
	await button(page, '恢复').click();
	await expect(page.getByLabel('Y 轴单位')).toHaveValue('4');
	const precision = page.getByLabel('小数位数');
	await precision.fill('12');
	await precision.blur();
	await expect(precision).toHaveValue('6');
	await precision.fill('-1');
	await precision.blur();
	await expect(precision).toHaveValue('0');
	await expect(code(page)).toHaveValue(/\(-10,4\)/);
	await button(page, 'LuaDraw').click();
	await expect(code(page)).toHaveValue(/^g:Dbezier\(\{Z\(-10,4\)/);
	await button(page, 'CeTZ').click();
	await expect(code(page)).toHaveValue(/^bezier\(\(-10,4\), \(5,4\)/);
	const text = await code(page).inputValue();
	await button(page, '复制').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(text);
	const pending = page.waitForEvent('download');
	await button(page, '下载').click();
	const download = await pending;
	expect(download.suggestedFilename()).toBe('curves.typ');
	expect(await readFile(await download.path(), 'utf8')).toBe(text);
});

test('the unit handle stops right of the origin and can be dragged back out', async ({ page }) => {
	await trace(page, line);
	const [x, y] = await center(page.locator('canvas'));
	await drag(page, [x + 100, y], [x - 100, y + 40]);
	await expect(code(page)).toHaveValue(/\(-25,12\.5\)/);
	await drag(page, [x + 8, y], [x + 100, y]);
	await expect(code(page)).toHaveValue(tikz);
});

test('independent axis units snap to a rectangular grid and reject invalid edits', async ({
	page
}) => {
	await expect(page.getByLabel('X 轴单位')).toHaveValue('1');
	await expect(page.getByLabel('Y 轴单位')).toHaveValue('1');
	await setUnits(page, 'X', '2');
	await setUnits(page, 'Y', '0.5');
	for (const value of ['0', '-1', '']) {
		await setUnits(page, 'Y', value);
		await expect(page.getByLabel('Y 轴单位')).toHaveValue('0.5');
	}
	await page.getByLabel('格点吸附').check();
	await trace(page, [
		[-144, -196],
		[153, -205]
	]);
	await expect(code(page)).toHaveValue('\\draw[] (-3,1)\n.. controls (-1,1) and (1,1) .. (3,1);');
});

test('grid, control angle and endpoint snapping; undo one drag and redo closure', async ({
	page
}) => {
	const grid = page.getByLabel('格点吸附');
	await grid.check();
	await trace(page, [
		[-194, -105],
		[96, -93]
	]);
	await expect(code(page)).toHaveValue(tikz);
	await grid.uncheck();
	await page.getByLabel('垂直/水平控制点吸附').check();
	await page.getByLabel('垂直/水平控制点吸附').blur();
	const [x, y] = await center(page.locator('canvas'));
	await page.mouse.move(x - 100, y - 100);
	await page.mouse.down();
	await page.mouse.move(x - 80, y - 95, { steps: 3 });
	await expect(page.getByText(/控制点水平吸附/)).toBeVisible();
	await page.mouse.up();
	await expect(code(page)).toHaveValue(/controls \(-0\.799,1\)/);
	await page.keyboard.press('Control+z');
	await expect(code(page)).toHaveValue(tikz);
	await drag(page, [x + 100, y - 100], [x - 196, y - 105]);
	await expect(code(page)).toHaveValue(/\(-2,1\)\n-- cycle;/);
	await button(page, '撤销').click();
	await expect(code(page)).toHaveValue(tikz);
	await button(page, '恢复').click();
	await button(page, 'LuaDraw').click();
	await expect(code(page)).toHaveValue(/^g:Dpath.*"cl"/);
});

test('undo during a drag cancels only that drag and leaves the next edit independent', async ({
	page
}) => {
	const [x, y] = await center(page.locator('canvas'));
	await page.mouse.move(x + 100, y);
	await page.mouse.down();
	await page.mouse.move(x + 200, y);
	await expect(page.getByText('每 200 px 对应的单位数')).toBeVisible();
	await page.keyboard.press('Control+z');
	await expect(page.getByText('已取消本次编辑')).toBeVisible();
	await page.mouse.up();
	await expect(page.getByText('每 100 px 对应的单位数')).toBeVisible();
	await expect(button(page, '撤销')).toBeDisabled();

	await trace(page, line);
	await page.mouse.move(x + 100, y - 100);
	await page.mouse.down();
	await page.mouse.move(x + 180, y - 150);
	await expect(code(page)).toHaveValue(/\(1\.8,1\.5\);$/);
	await page.keyboard.press('Control+z');
	await page.mouse.move(x + 120, y - 50);
	await page.mouse.up();
	await expect(code(page)).toHaveValue(tikz);
	await expect(button(page, '恢复')).toBeDisabled();

	await trace(page, [
		[-200, 100],
		[100, 100]
	]);
	await page.keyboard.press('Control+z');
	await expect(code(page)).toHaveValue(tikz);
	await page.keyboard.press('Control+z');
	await expect(page.getByText('暂无曲线')).toBeVisible();
	await page.keyboard.press('Control+y');
	await expect(code(page)).toHaveValue(tikz);
});

test('undoing deletion keeps the top curve selectable at an intersection', async ({ page }) => {
	await trace(page, line);
	await trace(page, [
		[50, -200],
		[50, 100]
	]);
	const [x, y] = await center(page.locator('canvas'));
	await page.mouse.click(x - 150, y - 100);
	await expect(code(page)).toHaveValue(tikz);
	await page.keyboard.press('Delete');
	await page.keyboard.press('Control+z');
	await expect(code(page)).toHaveValue(tikz);
	await page.mouse.click(x + 50, y - 100);
	await expect(code(page)).toHaveValue(/^\\draw\[\] \(0\.5,2\)/);
});

test('brush, draft cancellation, closed point path, batch width and deletion', async ({ page }) => {
	const [x, y] = await center(page.locator('canvas'));
	await button(page, '描点').click();
	await page.mouse.click(x - 90, y + 50);
	await page.keyboard.press('Escape');
	await expect(page.getByText('已取消描点')).toBeVisible();
	await button(page, '画笔').click();
	await drag(page, [x - 200, y + 100], [x + 100, y + 100]);
	await expect(code(page)).toHaveValue(/\(-2,-1\).*controls .*\(1,-1\);/s);
	await trace(page, [...line, [100, -200]], true);
	await expect(code(page)).toHaveValue(/-- cycle;/);
	await button(page, '全选').click();
	await button(page, 'LuaDraw').click();
	const width = page.getByRole('slider', { name: /线宽.*批量/ });
	const [sx, sy] = await center(width);
	await page.mouse.move(sx, sy);
	await page.mouse.down();
	await page.mouse.move(sx + 45, sy, { steps: 4 });
	const value = await width.inputValue();
	expect(Number(value)).toBeGreaterThan(1);
	expect((await code(page).inputValue()).split(`line width=${value}pt`)).toHaveLength(3);
	await page.mouse.up();
	await button(page, 'TikZ').click();
	expect((await code(page).inputValue()).match(/^\\draw\[\] /gm)).toHaveLength(2);
	await button(page, '撤销').click();
	await expect(width).toHaveValue('0.4');
	await page.keyboard.press('Delete');
	await expect(page.getByText('暂无曲线')).toBeVisible();
	await page.keyboard.press('Control+z');
	await expect(page.getByText('已选择 2 条曲线')).toBeVisible();
});

async function importImage(page: Page, name = 'red.svg') {
	await button(page, '上传图片').click();
	await page.locator('input[type=file]').setInputFiles({
		name,
		mimeType: 'image/svg+xml',
		buffer: Buffer.from(
			'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="120"><rect width="240" height="120" fill="red"/></svg>'
		)
	});
	await expect(page.getByText(`已载入参考图：${name}`)).toBeVisible();
}

// Sample the rendered reference, away from the green selection border.
function redAt(page: Page, dx: number, dy: number) {
	return page.locator('canvas').evaluate(
		(canvas: HTMLCanvasElement, [dx, dy]) => {
			const { width, height } = canvas;
			const [r, g] = canvas
				.getContext('2d')!
				.getImageData(width / 2 + dx, height / 2 + dy, 1, 1).data;
			return r - g > 90;
		},
		[dx, dy]
	);
}

test('rotated image, proportional resize, lock, pan, reset and deletion', async ({ page }) => {
	await importImage(page);
	const [x, y] = await center(page.locator('canvas'));
	await expect.poll(() => redAt(page, 85, 30)).toBe(true);
	await drag(page, [x, y - 88], [x + 88, y]);
	await expect.poll(() => redAt(page, 85, 30)).toBe(false);
	await expect.poll(() => redAt(page, 30, 90)).toBe(true);
	await page.keyboard.down('Shift');
	await drag(page, [x, y + 120], [x, y + 240]);
	await page.keyboard.up('Shift');
	await expect.poll(() => redAt(page, 80, 170)).toBe(true);
	await importBrokenImage(page);
	await expect.poll(() => redAt(page, 80, 170)).toBe(true);
	await button(page, '重置变换').click();
	await button(page, '未锁定').click();
	await drag(page, [x - 40, y + 20], [x + 30, y + 20]);
	await expect.poll(() => redAt(page, 150, 20)).toBe(true);
	await button(page, '重置视图').click();
	await expect.poll(() => redAt(page, 150, 20)).toBe(false);
	await page.keyboard.press('Delete');
	await expect.poll(() => redAt(page, 60, 20)).toBe(false);
	await page.keyboard.press('Control+z');
	await expect.poll(() => redAt(page, 60, 20)).toBe(true);
});

test('Shift-resize keeps a rotated image proportional at minimum size and after zoomed redo', async ({
	page
}) => {
	await importImage(page);
	const [x, y] = await center(page.locator('canvas'));
	await drag(page, [x, y - 88], [x + 88, y]);
	await page.keyboard.down('Shift');
	await drag(page, [x, y + 120], [x, y - 150]);
	await page.keyboard.up('Shift');
	await page.keyboard.press('Escape');

	// The top stays at -120. A 2:1 image rotated 90° covers 24 × 48 screen pixels.
	await expect.poll(() => redAt(page, 9, -117)).toBe(true);
	await expect.poll(() => redAt(page, 9, -75)).toBe(true);
	await expect.poll(() => redAt(page, 9, -68)).toBe(false);
	await expect.poll(() => redAt(page, 16, -92)).toBe(false);

	// Restoring a transform at a different zoom must not reapply the drag minimum.
	await page.mouse.move(x, y - 96);
	for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100);
	await expect.poll(() => redAt(page, 9, -92)).toBe(false);
	await page.keyboard.press('Control+z');
	await expect.poll(() => redAt(page, 9, -92)).toBe(true);
	await page.keyboard.press('Control+y');
	await expect.poll(() => redAt(page, 3, -92)).toBe(true);
	await expect.poll(() => redAt(page, 9, -92)).toBe(false);
});

async function importBrokenImage(page: Page) {
	await button(page, '上传图片').click();
	await page.locator('input[type=file]').setInputFiles({
		name: 'broken.png',
		mimeType: 'image/png',
		buffer: Buffer.from('not a PNG')
	});
	await expect(page.getByText(/无法载入参考图：broken\.png/)).toBeVisible();
}

test('a failed import leaves the old image, its edits and both history stacks intact', async ({
	page
}) => {
	await importBrokenImage(page);
	await expect(button(page, '撤销')).toBeDisabled();
	await expect(page.getByText('参考图对象')).toBeHidden();
	await importImage(page);
	const [x, y] = await center(page.locator('canvas'));
	await drag(page, [x - 40, y + 20], [x + 20, y + 20]);
	const opacity = page.getByRole('slider', { name: /透明度/ });
	await opacity.press('ArrowRight');
	await expect(opacity).toHaveValue('0.7');
	await button(page, '未锁定').click();
	await importBrokenImage(page);
	await expect(button(page, '已锁定')).toBeVisible();
	await button(page, '撤销').click();
	await importBrokenImage(page);
	await expect(page.getByText('red.svg', { exact: true })).toBeVisible();
	await expect(opacity).toHaveValue('0.7');
	await expect.poll(() => redAt(page, 160, 20)).toBe(true);
	await button(page, '恢复').click();
	await expect(button(page, '已锁定')).toBeVisible();
	await button(page, '撤销').click();
	await button(page, '撤销').click();
	await expect(opacity).toHaveValue('0.65');
	await expect.poll(() => redAt(page, 160, 20)).toBe(true);
});

test('touching an unchanged opacity slider does not carry its selection into another edit', async ({
	page
}) => {
	await trace(page, line);
	await importImage(page);
	const opacity = page.getByRole('slider', { name: /透明度/ });
	await opacity.press('Home');
	const box = (await opacity.boundingBox())!;
	await page.mouse.click(box.x + 6, box.y + box.height / 2);
	await expect(opacity).toHaveValue('0.1');
	const [x, y] = await center(page.locator('canvas'));
	await page.mouse.click(x - 150, y - 100);
	await expect(code(page)).toHaveValue(tikz);
	await page.keyboard.press('Delete');
	await page.keyboard.press('Control+z');
	await expect(page.getByText('开放路径', { exact: true })).toBeVisible();
	await expect(code(page)).toHaveValue(tikz);
});

test('image replacement, grouped nudges and initial import undo separately; clipboard paste', async ({
	page,
	context
}) => {
	await importImage(page);
	await page.keyboard.down('Shift');
	await page.keyboard.down('ArrowRight');
	await page.keyboard.down('ArrowRight');
	await page.keyboard.up('ArrowRight');
	await page.keyboard.up('Shift');
	await expect.poll(() => redAt(page, 135, 20)).toBe(true);
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await button(page, '上传图片').click();
	const transfer = await page.evaluateHandle(async () => {
		const canvas = new OffscreenCanvas(80, 80);
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = 'blue';
		ctx.fillRect(0, 0, 80, 80);
		const png = await canvas.convertToBlob();
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
		const files = new DataTransfer();
		files.items.add(new File([png], 'blue.png', { type: png.type }));
		return files;
	});
	await button(page, '拖放、粘贴或选择图片文件').dispatchEvent('drop', { dataTransfer: transfer });
	await expect(page.getByText('已载入参考图：blue.png')).toBeVisible();
	await page.keyboard.press('Control+z');
	await expect(page.getByText('red.svg', { exact: true })).toBeVisible();
	await expect.poll(() => redAt(page, 135, 20)).toBe(true);
	await expect.poll(() => redAt(page, -114, 30)).toBe(false);
	await page.keyboard.press('Control+z');
	await expect.poll(() => redAt(page, -114, 30)).toBe(true);
	await page.keyboard.press('Control+z');
	await expect(page.getByText('参考图对象')).toBeHidden();
	await expect.poll(() => redAt(page, 25, 25)).toBe(false);
	await page.keyboard.press('Control+y');
	await expect.poll(() => redAt(page, -114, 30)).toBe(true);
	await page.keyboard.press('Control+y');
	await expect.poll(() => redAt(page, 135, 20)).toBe(true);
	await page.keyboard.press('Control+y');
	await expect(page.getByText('blue.png', { exact: true })).toBeVisible();
	await expect.poll(() => redAt(page, 25, 25)).toBe(false);
	await button(page, '上传图片').click();
	await page.keyboard.press('Control+v');
	await expect(page.getByText(/已载入参考图：.*\.png/)).toBeVisible();
	await expect.poll(() => redAt(page, 25, 25)).toBe(false);
});

test('brush preferences survive a reload', async ({ page }) => {
	const grid = page.getByLabel('格点吸附');
	await grid.check();
	await expect(grid).toBeChecked();
	await page.reload();
	await expect(page.getByText('初始化画布...')).toBeHidden();
	await expect(grid).toBeChecked();
});

test('layout resets on reload while language persists', async ({ page }) => {
	const canvas = page.locator('canvas');
	const original = (await canvas.boundingBox())!.width;
	const [x, y] = await center(page.getByRole('separator', { name: '调整左侧面板宽度' }));
	await drag(page, [x, y], [x + 55, y]);
	await expect(canvas).toHaveAttribute('width', String(original - 55));
	await button(page, '隐藏右侧面板').click();
	await expect.poll(async () => (await canvas.boundingBox())!.width).toBeGreaterThan(original);
	await button(page, 'EN').click();
	await page.reload();
	await expect(button(page, 'EN')).toHaveAttribute('aria-pressed', 'true');
	await button(page, '中').click();
	await expect(button(page, '上传图片')).toBeVisible();
	await expect(canvas).toHaveAttribute('width', String(original));
});

test('narrow screens switch between tools and export without resizing the drawing', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const tools = button(page, '显示左侧面板');
	await expect(tools).toBeVisible();
	const canvas = page.locator('canvas');
	const bounds = await canvas.boundingBox();
	await tools.click();
	await button(page, '画笔').click();
	await button(page, '隐藏左侧面板').click();
	const [x, y] = await center(canvas);
	await drag(page, [x - 100, y - 80], [x + 100, y - 80]);
	await button(page, '显示右侧面板').click();
	await expect(code(page)).toHaveValue(/\\draw.*controls/s);
	await expect(button(page, '下载')).toBeInViewport();
	await tools.click();
	await expect(code(page)).toBeHidden();
	await expect(button(page, '描点')).toBeInViewport();
	await expect(page.getByLabel('名称')).toBeInViewport();
	expect(await canvas.boundingBox()).toEqual(bounds);
	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(button(page, '描点')).toBeInViewport();
	await expect(code(page)).toBeInViewport();
});

test('small English screens keep export actions and multiple lines of code visible', async ({
	page
}) => {
	await trace(page, line);
	await button(page, 'EN').click();
	await page.setViewportSize({ width: 320, height: 568 });
	await button(page, 'Show right panel').click();
	await expect(page.getByText('1 curve selected')).toBeVisible();
	await expect(button(page, 'Copy')).toBeInViewport({ ratio: 1 });
	await expect(button(page, 'Download')).toBeInViewport({ ratio: 1 });
	await expect(code(page)).toBeInViewport({ ratio: 1 });
	const visibleLines = await code(page).evaluate((element) => {
		const style = getComputedStyle(element);
		return (
			(element.clientHeight -
				parseFloat(style.paddingBlockStart) -
				parseFloat(style.paddingBlockEnd)) /
			parseFloat(style.lineHeight)
		);
	});
	expect(visibleLines).toBeGreaterThanOrEqual(2);
});

test('reduced motion keeps the upload dialog and switches still and restores focus', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const grid = page.getByLabel('格点吸附');
	await grid.check();
	await expect(grid).toBeChecked();
	expect(
		await grid.evaluate((element) => getComputedStyle(element, '::before').transitionDuration)
	).toBe('0s');
	const upload = button(page, '上传图片');
	await upload.click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toHaveCSS('animation-name', 'none');
	await page.locator('input[type=file]').setInputFiles({
		name: 'invalid.txt',
		mimeType: 'text/plain',
		buffer: Buffer.from('not an image')
	});
	await expect(dialog.getByRole('alert')).toHaveText('请选择或拖入有效的图片文件');
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(upload).toBeFocused();
});
