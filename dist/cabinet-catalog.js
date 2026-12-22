'use strict';
const CabinetCatalog=(()=>{
  const card=(id,name,what,use,note)=>({id,name,what,use,note});
  return [
    {name:'Glassware',items:[
      card('beaker','Beaker','Holds, mixes or heats a liquid. The wide mouth also makes it useful for catching a transfer.','Carry it between benches, set it on the worktop or stirrer, or tap another vessel to pour.','The graduations are approximate. Use other glassware for precise volume.'),
      card('cylinder','Graduated cylinder','Measures a range of liquid volumes more accurately than a beaker.','Use Eye level to bring the scale into view. Read the bottom of a concave water meniscus.','Read at eye level to avoid parallax.'),
      card('flask','Volumetric flask','Makes one precise final volume of solution. The narrow neck has a single mark.','Add solvent to the mark, stopper, then invert to mix.','The line is the final solution volume, not the amount of solvent to add.'),
      card('erlen','Erlenmeyer flask','Its narrow neck helps contain splashes while swirling, such as when mixing a titration receiver.','Use it as a receiving flask where the method specifies.','Its side marks do not replace volumetric glassware.'),
      card('cuvette','Cuvette','Holds a small sample in a fixed optical path.','Seat it in the optical holder with the clear faces aligned with the light path.','Avoid fingerprints, droplets and bubbles along that path.'),
      card('vials','Vial rack','Keeps small samples upright and organized for comparison or scanning.','Choose the correct vial before recording a reading; use separate vials for separate samples.','Keep track of sample identity and avoid carrying liquid from one vial to the next.')
    ]},
    {name:'Measure & transfer',items:[
      card('pipette','Micropipette','Moves a set volume in microliters with a disposable tip.','Take P1 or P2. In the simulator, an empty tip draws and a loaded tip dispenses. Return it to the stand when done.','Check the operating range and use a clean tip between different samples.'),
      card('bulb','Transfer pipet','Moves small amounts without measuring an exact volume.','Use it to move clear liquid after a solid settles without tipping the source vessel.','Do not substitute it for a calibrated pipette when the method calls for an exact volume.'),
      card('burette','Burette','Dispenses a measured volume through a stopcock.','Use Eye level for the scale. Subtract the initial reading from the final reading.','Be sure the receiver is under the tip; follow the method for priming and waste.'),
      card('balance','Analytical balance','Measures mass. The display can be zeroed with weighing paper on the pan.','Place the paper, tare, then add the solid with a scoop and read the balance.','Avoid weighing hot samples. Let them cool as specified.'),
      card('probe','Kinetics probe','Measures the simulator’s reaction samples at a selected setting.','Choose the measurement mode, then select the vial and scan. Absorbance uses a suitable blank.','A calibration for one setting does not automatically apply to another.'),
      card('vis','SpectroVis','Measures optical signals, such as absorbance as a function of wavelength.','Use the matching blank for absorbance and seat the cuvette in the keyed holder.','Absorbance and fluorescence are different measurements; follow the procedure for each.')
    ]},
    {name:'Prepare & separate',items:[
      card('stirrer','Magnetic stirrer','Spins a magnetic bar inside a vessel to mix the liquid.','Set a beaker on the plate, add the bar and choose a speed before starting.','Reduce speed if the bar loses its spin or the liquid splashes.'),
      card('rod','Glass stirring rod','Mixes solutions manually. It can also guide a pour where the procedure calls for it.','Take the rod from its holder and use it with a compatible vessel.','Rinse before moving between samples.'),
      card('scoop','Scoopula','Transfers small amounts of solid to weighing paper or a vessel.','Take a small scoop and add incrementally while watching the balance.','Do not return excess material that has contacted another surface to the stock bottle.'),
      card('mortar','Mortar & pestle','Crushes and breaks up solid material, such as leaves, before extraction.','Place the sample in the bowl and use the pestle to grind it.','Clean and dry the bowl between samples as directed.'),
      card('vacuum','Vacuum filtration','Separates solid from liquid using a filter and a vacuum-rated receiver.','In the simulator, connect the flask sidearm to the hood’s vacuum port. The filtrate collects below the filter.','Real vacuum work requires suitable equipment and your lab’s instructions.'),
      card('separator','Separatory funnel','Separates two immiscible liquid layers through a stopcock.','Let layers settle, then collect them in the assigned vessels. Identify the layers before discarding either one.','Follow your course’s procedure for venting; keep the outlet pointed away from people.')
    ]},
    {name:'Timing & safety',items:[
      card('timer','Lab timer','Tracks elapsed time and reminders without measuring the sample itself.','Change the speed or skip ahead in the simulation. Reset clears the display, not an ongoing reaction’s age.','Follow the required reaction or drying time in the real lab.'),
      card('oven','Drying oven','Heats a sample to remove solvent or moisture as the procedure specifies.','Use the correct temperature and time for the experiment.','Only place approved materials inside and use the prescribed handling tools.'),
      card('desiccator','Desiccator','Keeps a sample dry as it cools before weighing.','Use it when a cooled, dry sample is needed for an accurate mass.','It does not replace the drying oven and does not instantly cool a sample.'),
      card('uv','Handheld UV lamp','Illuminates fluorescent samples or TLC plates at a selected wavelength.','Hold the wand and aim it at the sample rather than using the desk lamp.','Use the prescribed shielding and eye protection; avoid direct exposure.'),
      card('goggles','Splash goggles','Protect eyes against a chemical splash. They are not a substitute for the eyewash.','Put on the required protection before handling chemicals. Locate the eyewash and safety shower first.','If a splash reaches an eye, begin using the eyewash immediately and call for help.'),
      card('waste','Waste container','Holds material for the waste stream identified on its label.','Check the actual instructions for which waste belongs in which marked container.','Do not mix unfamiliar wastes or assume a solution can go down the sink.')
    ]}
  ];
})();
if(typeof module!=='undefined')module.exports=CabinetCatalog;
