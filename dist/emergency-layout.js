// Shared by the geometry, approach sensor and collision solver.
export const emergencyHall=Object.freeze({
  extra:2.40,doorX:5.00,doorZ:4.30,threshold:5.30,extent:10.51,
  opening:Object.freeze([3.88,4.72]),width:Object.freeze([2.72,5.88]),
  openAngle:1.62,clearAngle:1.13
});

export function emergencyDoorTarget(position,holding=false){
  if(!position)return false;
  const {doorX,doorZ}=emergencyHall;
  const width=holding?1.22:.82;
  // Once inside the sensor's lane, the door cannot start closing on someone
  // standing in the threshold. The wider release zone prevents chatter.
  return Math.abs(position.z-doorZ)<width&&Math.abs(position.x-doorX)<(holding?1.68:1.20);
}

export function stepEmergencyDoor(angle,position,gap,enabled=true,reduced=false){
  const {openAngle}=emergencyHall;
  if(!enabled)return {angle:0,moving:false};
  const target=emergencyDoorTarget(position,angle>.03)?openAngle:0;
  const distance=target-angle;
  const next=reduced||Math.abs(distance)<.012?target:angle+distance*(1-Math.exp(-Math.max(0,Math.min(gap,80))/140));
  return {angle:next,moving:Math.abs(target-next)>.001};
}
