// Dimensions below are in each model's original local coordinates. Scale the
// complete assembly, leaving touch targets in the parent rack's coordinates.
export const tubeSize={radial:.33,vertical:.355,rim:.865,fill:.65};
export const tubeX={control:-.20,spike:.20};

// The generous touch boxes can overlap at an angle. Pick the closer glass
// axis, not whichever front face the ray happened to enter first.
export function nearestTube(ray,rack,point){
  const distance=x=>ray.distanceSqToSegment(
    rack.localToWorld(point.clone().set(x,.139,0)),
    rack.localToWorld(point.clone().set(x,.139+tubeSize.rim*tubeSize.vertical,0)));
  return distance(tubeX.control)<=distance(tubeX.spike)?'control':'spike';
}
export const vialSize={radial:.40,vertical:.56,rim:.329,fill:.25};

export function mouth({body,size},point){
  return body.localToWorld(point.set(0,size.rim,0));
}
export function fillHeight(volume,capacity,height){
  return height*Math.max(0,Math.min(1,volume/capacity));
}
