# Development Plan

The [editor](https://explorer-cc.github.io/bezier-digitization/) runs entirely in the browser. See the [README](README.md) for usage, tests and deployment, and [architecture notes](logic.md) for state ownership and coordinate conversion.

## Current scope

- Import a reference image, transform it and trace editable cubic Bezier paths with the brush or point tool.
- Edit anchors and handles on the canvas, select multiple curves, and adjust their styles together.
- Calibrate a horizontal reference distance to the right of the origin. Independent positive X and Y unit values default to `1`. Moving the handle never reverses either axis.
- Snap to integer grid intersections, path endpoints and control-point directions. Keep snap previews separate from stored curves.
- Undo and redo curve edits, image edits and calibration changes. Export selected paths to TikZ, LuaDraw or CeTZ.
- Provide Chinese and English controls and a compact layout for narrow screens.
- Check the static GitHub Pages build in Chromium before deployment.

## Open work

- Keep unfinished gestures out of subsequent undo steps and preserve curve stacking order after restoring a deletion.
- Keep the existing image if its replacement cannot be decoded. Make a successful replacement independently undoable.
- Preserve the aspect ratio at the minimum image size during Shift-resize, including rotated images.
- Save and reload the image, transformations, curves and calibration as a project.
- Improve multi-curve editing and add on-canvas lock and opacity controls for the reference image.
- Evaluate an explicit calibration reset, optional axis snapping and configurable major grid intervals.
- Check editing controls on short screens and review feedback when snap targets compete.
- Check exported paths in minimal LaTeX, LuaLaTeX and Typst documents before adding optional style presets.

## Deferred

Keep automatic tracing, axis detection, PDF import, layer management, AI integration and desktop packaging outside the current browser workflow.
