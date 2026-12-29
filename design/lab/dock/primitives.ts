import '@ui-sdk/core/layer.css';
import '@ui-sdk/web/scroll-area';
import '@ui-sdk/web/button';
import '@ui-sdk/web/command';
import '@ui-sdk/web/toolbar';
import {createAgent} from '@ui-sdk/web/agent';

// Use a bounded rubber band in CSS pixels; zero travel means a rigid stop.
const travel: Record<string, number> = {liquid:36, pool:42, jello:56, wax:14};
function elasticity(material: string, delta: number) {
  const distance = travel[material] ?? 0;
  return distance && Math.sign(delta) * distance * (1 - Math.exp(-Math.abs(delta) / (distance * 1.6)));
}

Object.assign(window, {dockAgent:createAgent(), elasticity});
