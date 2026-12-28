# Verified terminal preview lighting

Source `three-preview.mjs` and `index.html` are the actual local run that captured `terminal-three.png`. To reproduce, serve this directory as its own Vite root with the project's pinned Three version; the app imports `three` and its official GLTFLoader, reads local terminal.glb. No online resources.

- Renderer: antialias true, pixel ratio 1, ACESFilmic tone mapping, default exposure 1, sRGB output; PCFSoftShadowMap.
- Perspective 31° FOV, position (0.56,0.48,0.8), target (0,0.14,0); preview 1024×768.
- Scene background #e4e7ec. Floor Standard material #c9d2de, roughness .8, horizontal at Y=-0.002.
- Hemisphere #fff0d9 sky / #35455d ground, intensity 2.4.
- Warm directional key #ffe6c8, intensity 3.8, (-0.5,0.9,0.8); 1024 shadow map, orthographic shadow coverage ±0.65, normalBias .001.
- Cool directional fill #d0e8ff, intensity 1.3, (0.9,0.5,-0.4). No additional rim light.
- All meshes cast/receive shadows in this isolated prop preview; in a game scene selectively mark casters/receivers and use one shadowed key.

Monitor geometry in metres: X±.168, floor Y0 to top .295, Z −.09 to +.098; forward +Z. Glass center (-.012,.186,+.0665), front surface width approximately .243, height .143. Text/graphics for the screen must be placed just forward of the glass, preserving recess and readability. Separate stand base top .018. No keyboard: retain game desk/keyboard as separate functional prop, calibrating actual hand-contact heights. Scale by ~3–3.5 for a .9–1m monitor on visible workshop counter; fit to shot, not arbitrary absolute dimensions.

Full-scene adaptation: translate light positions and shadow coverage proportionally to full scene, camera remains shot-specific, one warm shadowed key + cool non-shadow fill and soft neutral environment, avoid shadowed text plaques. This reference is a proof of lighting and physical model, not an instruction to replace existing world hierarchy or game state.
