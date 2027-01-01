import {chassis} from './arcade.js?v=64';

// Rear-wheel drive: less rear lateral grip under power, slower sideslip recovery.
export function step(s,i,dt,grip=1){
  chassis(s,i,dt,grip,true);
}

