# معمل كيميا بإيدك

صفحة ويب لطلبة إعدادي: افتح الكاميرا، امسك الذرات والأيونات بصباعينك، قرّبها تتركب، وشدّها بإيديك الاتنين تتفك. الاسم والصيغة والتركيب والمعادلة بيظهروا وانت بتركّب. شغالة كمان باللمس أو الماوس من غير كاميرا.

**جرّبها:** https://mohamedjs.github.io/chem-hands/

الفيديو بيتحلل على جهازك ومش بيتبعت لأي حد.

---

An Arabic chemistry lab for middle-school pupils. Pinch atoms and ions over your live camera, bond them, pull them apart, run reactions and balance their equations. Works with touch or mouse too. Hand tracking runs in the browser; no video leaves the device.

- `site/`: the whole page. Static ES modules, no build step.
- `site/js/chem/`: the curated compounds, ions and reactions, and the rules that use them.
- `site/js/lab/`: grabbing, bonding, stretching and reactions, with no DOM or 3D code.
- `npm test`: checks every equation is balanced, every ionic compound is neutral, and every reaction keeps its atoms.
- `tests/e2e.mjs`, `tests/camera.mjs`: browser tests (need Playwright).
- `npm run serve`: open http://localhost:4173

Built with [three.js](https://threejs.org) and [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js). See `site/vendor/LICENSES.md`.
