# Liquid layout · Lakeshore cues

Open [index.html](index.html) directly in desktop Edge. The six local Web Audio cues are an offline sequencing fixture, not project audio or a service connection. Reload to reset. To enable the WebGPU glass, use Node 24 and npm from the repository root:

```sh
npm --prefix design/lab/liquid ci --ignore-scripts
npm --prefix design/lab/liquid run build
```

Reload the page. **vgpu / WebGPU** means the renderer initialized. No server or runtime network requests. The build prepares WGSL and writes one ignored classic script, `dist/glass.js`; rebuild after changes to [glass.js](glass.js) or [vgpu/](vgpu/). Without the bundle, an available adapter, or after device loss, **CSS fallback** keeps ordering, spacing and audio usable and disables shader controls. A fresh checkout without the bundle may log a missing local script in DevTools.

- Drag a cue (use the dotted grip on a phone), or focus a card and use the arrows. Escape cancels a drag or stops audio. Click a cue or press Space to preview; **Play all** uses the current order. Moving a cue stops playback.
- Try **Wild**, then drag one cue across another. Intensity sets four optical controls together and adjusts the lens and rim. The individual sliders fine-tune that result. Restore order and reset controls are separate actions.
- Reduced motion follows the OS until changed here. It removes reorder transitions, drag wobble and pointer lighting, not direct manipulation. The timing readout averages **browser animation-frame intervals** over roughly 750 ms, not GPU execution time or a sustained throughput benchmark. The idle scene does not continuously submit GPU work. Output resolution is capped at 1.5× CSS size.

## Source and checks

[VGPU Liquid Layout](https://vgpu.sh/examples/liquid-layout) by Vercel, Inc. ([MIT notice](vgpu/LICENSE)), [upstream source at eb45598](https://github.com/vercel-labs/vgpu/tree/eb45598905fbdcd1a1ff61d73303456132b88cad/apps/docs/registry/examples/liquid-layout). The local pipeline and six WGSL sources retain the example’s seven passes. Changes: direct DOM geometry packing instead of React/Motion dynamics, darker floor, cue-specific iridescence and a lower bloom threshold. The [cue drawings and tones](cues.js) are original procedural artwork. The [Loop mark](../../assets/loop.svg) is shared with the desk.

After the build and the existing UI dependency install, run `npm --prefix design/lab/liquid test`. [check.mjs](check.mjs) uses the repository’s Playwright Core and installed Edge offline. It requires a working WebGPU adapter for the positive case; it also exercises missing GPU and bundle paths. Set `HEADED=1` for a visible browser and `CAPTURE=1` for `design/exports/liquid-*.png`. Audio is muted in automation: playback state and ordering are checked, not speaker output.
