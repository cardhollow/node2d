# Node2D

Node2D is a browser-based 2D game engine and visual editor by CardHollow (v47.1.0). Build games with Scenes, Nodes, Components, visual ScriptNodes, assets, cameras, audio, MIDI, runtime testing, and web export.

## Version 47.1.0

Sky Box Offset X/Y/Scope (and setSkyBox inputs), working Sky Box copy/paste menu, fix for duplicated sprites being overwritten by their twins, Separate Node Relative Indexing, Sky Box/Node Background-Foreground Layer, Camera Follow Selection Center.

## Version 47.0.0

Sky Box FPS, Rand Position, Directional Rotation, Node Indexed; ScriptNode comments; Shaders group; int inputs; selector Expression and ctx.selector.length; moveAt, moveTo, setSkyBox; Sprite Angle.

## Version 46.1.0

- **New ScriptNode event `onSceneLoad`.** Fires once when the current Scene loads (Play, Rerun, or a Scene change), after every Node's `onLoad`. It never fires for Nodes created later with Create Object.
- **AI chase pathfinding is much cheaper.** Allocation-free polygon distance, bounding-box rejection for obstacle tests, a binary-heap A*, a numeric obstacle signature and a single obstacle-list walk per step. Paths are identical to v46.0.0 (verified against the old code on 1,500 random obstacle layouts). Games with chasing enemies (e.g. Hollow Hall) run far faster on low-end phones.
- **Adaptive resolution actually engages now.** In 46.0.0 it was fed a clamped frame time and ignored slow frames; it now reacts within about a third of a second on a struggling device and stays at full resolution on a fast one.
- **Short-screen layout fixes.** At 760px wide or less the Selection and Components panels were stacked in ~60px slivers (a later `position:relative!important` overrode the mobile overlay layout), which made the Sky Box inspector and every other Component panel unusable. They are full-height overlays again.
- **Import NDC dialog and all `.modal-body` dialogs.** `.modal-body` had no styles: no padding, no scrolling, and text was clipped on short screens. Bodies now pad, wrap long text and scroll; headers and action rows wrap; modals compact themselves on screens under 420px tall.

## Version 46.0.0 — Performance release for low-end phones

Engine-wide rendering and runtime optimizations; no game needs to be edited to benefit.

- **Tiled Sky Box freeze fixed.** World-tiled Sky Boxes cached at most 20 background chunks while a large view needed more, so every chunk was evicted and rebuilt on every frame (thousands of canvas allocations per second, causing multi-second freezes and heavy memory pressure on 4 GB devices). The cache now sizes itself to the visible set within a memory budget, falls back to direct drawing if it would exceed it, and no longer pads the visible area by a whole extra tile on each side.
- **Per-frame bitmap rebuilds removed.** `setText`/`setSprite`-style ScriptNodes that wrote identical values every frame, and `setTransform` (which only moves a Node), discarded the Node's cached bitmap, so every text label and button was re-rendered into a new canvas each frame. Unchanged values now do nothing, and moving a Node no longer invalidates its cache.
- **Cheaper draw path.** Sky Boxes draw straight onto the main canvas (no second full-screen surface cleared and copied each frame); sprite smoothing state, background CSS and screen-size layout reads are only touched when they change; sky tile padding is computed once per draw instead of once per tile.
- **Adaptive resolution.** If the device cannot hold ~45 FPS the game renders fewer pixels (down to 50%, stretched by CSS) and restores resolution when there is headroom.
- **No catch-up spiral.** A slow frame no longer triggers extra simulation steps that make the next frame slower; the simulation stays within a per-frame time budget.

## Version 44.2.0 — Audio Editor and Sprite Editor tools

**Audio Editor** (Assets Manager → Create → Audio Editor, or the pencil on an audio asset)
- Record from the microphone (level meter, pause/resume, optional voice cleanup) or import/drag-drop audio files; each becomes a track.
- Waveform editing with zoom, selection, cut/copy/paste/delete, trim, silence, split, undo/redo.
- Multi-track mixing: per-track volume, pan, mute, solo, and dragging tracks in time with the Move tool.
- Effects: gain, normalize, fade in/out, reverse, invert, speed/pitch, low/high-pass, 3-band EQ, noise gate, compressor, echo, reverb.
- Markers saved with the asset, "Save selection as new asset", and export options (44.1/22.05/11.025 kHz, mono/stereo, 16/8-bit, clipping protection). Saves as WAV.

**Sprite Editor**
- Magic Wand selection tool (tolerance, contiguous, Shift add, Alt subtract).
- Color palette with swatches, From Sprite, Snap to palette, and persistence.
- Onion skin (frames before/after, tinted, adjustable opacity).
- Sprite sheet export (PNG + JSON) and import (grid slicing with preview).

## Version 44.1.2 — Scene menu and Assets Manager UI fixes

- Scene menu no longer opens partly off the left edge of the screen (a leftover centering transform fought the menu positioning).
- Assets Manager toolbar is reorganized: tabs on the first row, Import/Create/Select on the left and Paste/Import-from-local on the right, wrapping cleanly instead of colliding.
- Asset cards: Edit and Remove buttons are uniform squares, and Audio assets now show a waveform icon with their format instead of a camera icon.

## Version 44.1.1 — Top bar layout, panel text fix, physics optimization

- Top bar: **File** stays at the far left; Scene/Assets, Actions/Undo/Redo, the mode buttons and Add Node/Play/Fullscreen are now grouped and spread evenly across the rest of the bar.
- "Drop here to place at scene root" and "Add folder" now truncate with an ellipsis inside a narrowed Selection panel instead of running off-screen.
- Physics step optimized with identical results: collider cache keys are built only for static bodies and compared without string building, mass-property caching no longer builds strings, and static bodies share one constant props object.

## Version 44.1.0 — Collision Filter and UI alignment fixes

- Fixed Collider **Collision Filter** not working while physics runs: the physics engine now skips any pair whose colliders share at least one filter value (no contact, no response, no collision events, no `isCollidedWith`). Colliders with no shared value, or an empty filter, still collide normally.
- Fixed the Addon Management dialog layout (padding, card grid, button alignment, long names/descriptions/UUIDs).
- Editor panels now clip and reflow their content when narrowed or minimized instead of leaking text outside the panel.
- Fixed the top bar's right-hand buttons overlapping the mode buttons.

## Version 44.0.1 — Screen-relative input priority correction

- Corrected pointer hit-testing so **Screen-relative Nodes are checked before World-relative Nodes**. A Screen-relative Node remains clickable even when a World-relative Node visually covers it.
- World-relative hit-testing is used only when no Screen-relative Node is hit. Within each relative mode, the higher Node Index is checked first.
- Rendering and visual layering are unchanged.

## Version 44.0.0 — Input priority, Sprite Transform, Physics override, Collision Filters, and Tags

- World-relative Nodes receive input hit priority over Screen-relative Nodes. Within the same relative mode, the higher Node Index is checked first; the render order and separate World/Screen render passes are unchanged.
- Added Sprite Editor **Transform** controls for X/Y pixel position (bounded by the current frame dimensions), Zoom (-100% to 100%), and Angle (0° to 360°). An active lasso selection is transformed instead of the full active layer.
- Added **Override Physics** to each Joint. At runtime, the target receives copies of the joining Node’s Physics and Collider components, including removal when the joining Node lacks either component. Saved target components are not rewritten.
- Added a comma-separated integer **Collision Filter** to Collider. Two colliders that share any value ignore one another for physical collision, collision events, and `isCollidedWith`. The `setCollider` ScriptNode exposes this field as a List.
- Added the **Tag** component and `addTag` / `removeTag` Actions. `onCollideWith` and `isCollidedWith` now select targets by **Tag** or **Name**.

## Version 43.0.1 — setVariable List Replace At

- Added **Replace At** to the `setVariable` List operations.
- Replace At shows an **Index**, **Value Type**, and **Value** input. The Value Type selector lists the supported variable types: Int, String, Bool, Color, and List; the Value editor follows the selected type.
- Replace At changes one existing list element. Negative indexes count from the end; an index outside the list does not expand the list or add a new item.
- Existing **Set At** behavior is preserved, and older `setVariable` nodes are migrated by input name without changing their saved settings.

## Version 43.0.0 — Addon support

- Added Addon ZIP import and **File → Addon Management** for installing, activating, deactivating, inspecting, and ordering Addons.
- Addon packages use `manifest.json`, an IIFE `main.js` registry, optional `Addon.png` and description, and one or more ScriptNode bundle files. A bundle can return multiple definitions.
- Installed packages are stored globally by UUID and exact version. Multiple versions of one UUID can coexist; a project selects one version per UUID and stores its own activation order.
- Node2D built-in ScriptNodes always win name conflicts. Among active Addons, the first Addon in project order wins; skipped definitions are reported in the package log.
- `.ndc` files embed the exact active Addon ZIP bytes in a separate binary section and restore the saved UUID/version selections when loaded. Older NDC files remain readable.
- Addon Management can download a starter package template. Custom Component registration is reserved for a later API and is not part of v43.0.0.

## Version 42.2.5
- `setSprite` now mirrors the Sprite Component properties: Image/Texture type, Sprite/Animation source, Stretch/Crop scale type, Modulate, Strength, Opacity, Pixelated, Position X/Y, Size X/Y, Texture Size X/Y, Sprite asset, and Animation.
- All `setSprite` inputs are optional; blank inputs leave the existing Sprite property unchanged. Size and Texture Size accept zero to restore automatic sizing or texture tile dimensions.
- Existing `setSprite` ScriptNodes are migrated by input name, preserving values and expressions. Legacy Texture Width/Height inputs migrate to Texture Size X/Y, and legacy Keep selections become unset.

## Version 42.2.4
- Expression Save is no longer blocked by syntax or result-type errors. The expression is stored as entered, validation messages remain visible while editing, and a saved expression with errors produces a notice so it can be corrected before runtime testing.

## Version 42.2.3
- Fixed `pushOutput` so it remains in the ScriptNode registry and appears under Actions. The registry ordering pass now retains newly registered ScriptNodes even when a name has not yet been added to its preferred-order list.
- Added a Filter / Search field and a Sort selector above the Events, Actions, and Controls sections. Search filters each existing section without moving ScriptNodes between groups. Sort supports Name or Group, plus Ascending or Descending.

## Version 42.2.2
- Added the `pushOutput` ScriptNode action. Choose `Log`, `Warn`, `Err`, `Debug`, or `Info`, then enter the output text. It writes to the runtime Output panel using the selected level and provides an `out` execution output.

## Version 42.2.1
- List variable values now require valid JSON array syntax, such as `[0, 0]`. Unbracketed comma-separated values are rejected; strings must use double quotes, and nested arrays and objects are supported. Invalid edits show an error and keep the previous value.

## Version 42.2.0
- Component cards on a Node now have Move Up / Move Down buttons (also in the card's right-click menu). Visual components are drawn in list order, so the lowest card is painted on top: add Text then Sprite and the Sprite covers the Text; move Text below the Sprite to put it on top. Applies to every visual component, including ones added later.
- Node, Script and Transform stay fixed at the top.

## Version 42.1.4
- Every remaining text/emoji icon (close ×, + / − toggles, ‹ › chevrons, checkboxes, tree and component icons, Sprite Editor Preview/Layers, MIDI editor toolbar, Help and Updates pages) is now an SVG from `js/svgIconData.js`.
- `<i class="ui-svg" data-icon="name"></i>` placeholders are filled in automatically, including for UI added later; JS uses `UIXIcons.get(name)` or `UIXIcons.set(element,name)`.

## Version 42.1.3
- `js/svgIconData.js` is now the single source of truth for every icon. `index.html` only holds `<i data-icon="name">` placeholders that are filled in at startup, and menus/editors request icons by name.
- Removed the old text-glyph (⧉ ✂ ▣ …) lookup table; context menu items now use icon names directly.

## Version 42.1.2
- All interface icons (top bar, menus, modes, Sprite Editor tools, layer controls, context menus, ScriptNode actions) now use one original SVG icon set that follows the surrounding text colour.
- Icons live in `js/svgIconData.js` and are inlined, so they work offline and from `file://` previews. The `svgIcons/` folder and every reference to it (including the service worker cache list) were removed.

## Version 42.1.1
- Raw JSON project import and export (uncompressed project data, separate from `.ndc`).
- Read-only, syntax-coloured JSON viewer.
- Visual components render in component order, so the most recently added visual component appears above earlier ones.
- Bundled SVG icons used across the main navigation and project actions.

- Fixed icons not appearing when opening `index.html` directly from local storage on Android or other `file://` previews. Static interface icons are inline SVG; dynamically-created action icons use `js/svgIconData.js`.

## More information
- Help: https://cardhollow.github.io/node2d/help
- Try App: https://cardhollow.github.io/node2d/help
- GitHub / Source: https://github.com/cardhollow/node2d

## Offline Mode
Node2D caches the editor in your browser while you are online. When opened offline, it loads the most recently cached version. When the connection returns, it requests the newest version and refreshes the cache.

## Installation
Node2D is installable on supported browsers and devices. Some mobile browsers can install it to the device home screen/app launcher.

## Samples
Load Local includes a Flappy Bird sample loader. The sample is fetched once, saved in Local NDC storage, and marked with the `flappybirdsample` local-storage flag so it is not offered again on that device.

## Assets
GIF files are imported and converted into individual PNG Sprite assets. For example, Apple.gif becomes Apple1.png, Apple2.png, and so on. Each resulting PNG is static; use them with Animation Sprite for playback.
