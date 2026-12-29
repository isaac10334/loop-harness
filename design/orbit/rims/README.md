# Orbit panel materials

Open the [console](../console.html#scene), choose **Tide** in Panel material, and move from the top edge down through a clear stretch of the tab bar. A bead follows, pinches off near 25 px and rejoins above 19 px. Both transitions send ripples around the rim. No click is required; the tabs still handle dragging and selection.

[Recipes](index.js) use an original Canvas 2D contour sampled about every 3 CSS pixels. Tide couples neighboring springs; Jello uses stronger local recoil and a longer pull while pressed. Magnet turns short filings toward the pointer, Mica tips overlapping facets, and Reef shifts the light on a molded lip. [Sand](../sand/index.js) owns a separate grain simulation. The dock passes movement in pixels through `kick(dx,dy)` and strength through `set(0…1)`; call `destroy()` before replacing a surface.

These are stylized effects, not fluid, optical or magnetic solvers. Tide models a single bead, not conserved volume. The 10 px border and 40 px header are clipped away from the instrument; opaque tabs can hide part of the effect. The shared renderer caps backing resolution at 2× and 1.5 MP, settles without an idle loop, and stops at zero intensity. Reduced motion keeps the still finish without pointer or movement response.
