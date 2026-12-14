// Two harmless three.js messages come once per canvas and bury the real ones in a render log:
//   - "Clock: This module has been deprecated": @react-three/fiber 9 still creates a THREE.Clock (we never read it);
//   - the Windows shader compiler's X4000 hint ("potentially uninitialized variable") on functions with early returns.
// Everything else three.js has to say still goes to the console.
import {setConsoleFunction} from 'three';

const HARMLESS = /Clock: This module has been deprecated|warning X4000/;

setConsoleFunction((type: 'log' | 'warn' | 'error', message: string, ...params: unknown[]) => {
  const text = [message, ...params].map(String).join(' ');
  if (type !== 'error' && HARMLESS.test(text) && !/error X/i.test(text)) return;
  console[type](message, ...params);
});
