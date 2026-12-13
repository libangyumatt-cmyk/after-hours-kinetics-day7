# After Hours · When Should You Sample?

A standalone edition of Day 7 from Kinetics Blind Lab. The two candidate mechanisms both allow A ⇌ B; one produces C directly from B, the other from A. Choose when to sample so the two mechanisms make meaningfully different predictions.

## Play

Download and open [`index.html`](index.html) in a current browser. The single file includes the 3D room, simulation, and notebook; no server, login, or network connection is required. WebGL 2 enables the rendered room. If it is unavailable, use the bench controls.

1. Open the lab notebook to read the experiment and optionally save a hypothesis.
2. Use the pipette and labeled stocks to make **Control** and **B+** with the same initial A and total volume, but extra B in B+. Mix both and advance the bench timer.
3. Set the pipette to **50 μL**, draw one sample from each tube, and dispense each into its matching vial. Use matched effective reaction ages (quench both together, or read both live).
4. Read the vials with the **C probe**. In the notebook, compare concentrations, calculate the model probabilities, and record your conclusion. Try a second sampling time if the result is inconclusive.

**Guided** shows shortcuts and example recipes. **Lab mode** lets you work through the scene directly. The probe displays simulated readings rather than spectrometer data; room props, virtual quenching and the instrument are teaching models, not instructions for a real laboratory.

## Editable source

Download and extract `after-hours-day7-source.zip` if the repository shows only the flat offline edition. The editable source is under `dist/`, with local Three.js assets in `dist/vendor/`. No package installs are needed.

```sh
python3 -m http.server --directory dist 8000   # open http://localhost:8000
node --test tests/*.test.cjs
python3 scripts/build-offline.py             # regenerate the root index.html
```

Three.js 0.180.0 and its vendored geometry utilities are distributed under their [MIT notice](THIRD_PARTY_LICENSES.txt). That notice does not assign licensing terms to the experiment's original source or content.
