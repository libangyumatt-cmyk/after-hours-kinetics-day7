# After Hours · A 3D Kinetics Lab

[Open After Hours v243](https://libangyumatt-cmyk.github.io/after-hours-kinetics-day7/) · No sign-in or installation required.

Use the lower-left stick or WASD to walk, drag the room to look around, and tap an object to use it. Start with the **Day 00 equipment tour** on the wall calendar if you need help finding the instruments.

- **Lab mode** gives you a free bench. Collect glassware, weigh a sample, use the pipettes and timer, adjust the fume hood sash and light, or take a reading with the probe.
- **Guided** pairs experiments with notebook entries and interactive worksheets. Choose **Calendar** to switch activities. The notebook keeps predictions separate from observations. Progress stays in the current browser.
- **Reagents** opens the cabinet without moving you. Turn back to see the lab or walk through the doorway to browse. Use **Find**, take a bottle, walk back and tap a clear bench surface to put it down. Use **Return** to put it back on its shelf.

## Settings

Open the gear to select **High** for detailed glass, liquids, reagent bottles and instrument housings or **Low** for lighter rendering, simplified shadows and less outdoor detail. The graphics setting is independent of **Original**, **Daylight**, **Dusk** and **Night** lighting. You can also select a two-, four- or eight-row cabinet, adjust sound, or choose an optional piano track. Audio starts after browser permission and interaction.

## Wall calendar

### KIN · Kinetics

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

### M2LA · Four additional experiments

Explore visible spectroscopy, iron salt analysis and Beer’s law, the clock reaction, and chlorophyll spectroscopy. The simulated instruments include a VIS spectrometer, cuvettes, a drying station and a balance.

### SAFE · Lab safety

Explore the teaching building and practice decisions about equipment, handoffs, contamination, emergency fixtures and evacuation. **Beyond the Bench** includes Fire Response and the independent Last Shift scenario. The simulated building and drills do not replace formal training or a real facility’s emergency procedures.

## Run locally

Use a static HTTP server from the repository root. The entry page loads local modules and assets from `./dist/` so the same files work under the GitHub Pages project path. WebGL 2 enables the 3D view. Bench controls remain available if rendering is unavailable.

```sh
python3 -m http.server 8000
```

Visit [localhost:8000](http://localhost:8000/). To run the tests with Node.js 24, use the following command from the repository root.

```sh
node --test tests/*.test.cjs
```

The previous [standalone, offline Day 7 edition](https://github.com/libangyumatt-cmyk/after-hours-kinetics-day7/tree/902e304e6d4ad5b330b5b61b94edd302e596390d) is preserved in the repository history.

## Credits

- The virtual lab uses [Three.js 0.180.0](https://github.com/mrdoob/three.js/tree/r180) under the [MIT license](THIRD_PARTY_LICENSES.txt).
- Day 9 uses a plotted subset of the numerical concentration readings from **Dalland, Atkins, Schrecker and Hii (2026)**, [paper](https://doi.org/10.1039/D6RE00214E) ([CC BY 4.0 article](https://spiral.imperial.ac.uk/entities/publication/b0366e21-707f-4365-9e79-ee382132cf35)) and [C1_E1 workbook](https://github.com/ddalland/SAKE/blob/7d729e4504508b433cd02e6d033e05a6b5a93a5d/SAKE%20datasets/C1_E1.xlsx). The plotted subset, fitted curves and errors were prepared for this teaching project. The original workbook is not bundled.
- Curcumin solubility reference values come from Table 1 of [Food Science and Technology 35 (2015)](https://www.scielo.br/j/cta/a/MngxC7yjbmBGnY4PGwQkKkh/?lang=en). The simulated curves are illustrative.
- **Blue Hour** and **Last Light** use [Salamander Grand Piano V3](https://sfzinstruments.github.io/pianos/salamander/) Yamaha C5 samples by Alexander Holm, licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Samples were repitched, arranged and mixed for the two tracks. See [audio credits](dist/audio/README.txt).
