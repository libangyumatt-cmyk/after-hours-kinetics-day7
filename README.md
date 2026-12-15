# After Hours · A 3D Kinetics Lab

[Open the lab](https://libangyumatt-cmyk.github.io/after-hours-kinetics-day7/). No account or installation required.

Choose an experiment on the lab’s wall calendar. Use the pipette, timer and probe at the bench, or work through equations at the side desk. The notebook records operations and observations separately so you can compare the evidence with your hypothesis. **Guided** has daily experiments and prompts. **Lab mode** opens a separate free bench with no required sequence or scoring. Finished experiments are crossed off on the calendar, and Guided progress is stored in the current browser.

Use the **?** by the title for a quick orientation. Lab mode opens by default. Use the joystick or WASD to walk around, including while holding glassware or using a workbench instrument. Switch to Guided for the wall-calendar experiments. Sound is on by default after the first interaction. Use the gear in the upper-right to adjust audio, choose Original, Dusk, or Daylight, or look up lab controls.

| Day | Experiment |
| --- | --- |
| 1 | One Curve, Two Mechanisms |
| 2 | From Arrows to Readouts |
| 3 | A Six-Point Budget |
| 4 | Measure, Then Decide |
| 5 | Where Do the Probabilities Come From? |
| 6 | Where Does C Come From? |
| 7 | When Should You Sample? |
| 8 | The Better Model Can Still Be Wrong |
| 9 | Is the Amine Just a Reactant? |

## Run locally

Serve the repository over HTTP for the browser’s JavaScript modules. All scene assets and simulation code are included; no package installation is required. WebGL 2 enables the rendered lab. The bench controls remain available if WebGL is unavailable.

```sh
python3 -m http.server 8000  # then open http://localhost:8000/
node --test tests/*.test.cjs
```

The previous [standalone, offline Day 7 edition](https://github.com/libangyumatt-cmyk/after-hours-kinetics-day7/tree/902e304e6d4ad5b330b5b61b94edd302e596390d) is preserved in the repository history.

## Credits

- The virtual lab uses [Three.js 0.180.0](https://github.com/mrdoob/three.js/tree/r180) under the [MIT license](THIRD_PARTY_LICENSES.txt).
- Day 9 uses a plotted subset of the numerical concentration readings from **Dalland, Atkins, Schrecker and Hii (2026)**, [paper](https://doi.org/10.1039/D6RE00214E) ([CC BY 4.0 article](https://spiral.imperial.ac.uk/entities/publication/b0366e21-707f-4365-9e79-ee382132cf35)) and [C1_E1 workbook](https://github.com/ddalland/SAKE/blob/7d729e4504508b433cd02e6d033e05a6b5a93a5d/SAKE%20datasets/C1_E1.xlsx). The plotted subset, fitted curves and errors were prepared for this teaching project. The original workbook is not bundled.
- The workbench and instruments are simulations, not instructions for a real laboratory.
