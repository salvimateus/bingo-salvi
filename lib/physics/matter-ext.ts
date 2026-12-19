import Matter from 'matter-js';

// @types/matter-js 0.20.2 omits the runtime `updateVelocity` parameter of matter-js 0.20.0.
type SetPosition = (body: Matter.Body, position: Matter.Vector, updateVelocity?: boolean) => void;
type SetAngle = (body: Matter.Body, angle: number, updateVelocity?: boolean) => void;

export const setPositionKinematic = Matter.Body.setPosition as SetPosition;
export const setAngleKinematic = Matter.Body.setAngle as SetAngle;
