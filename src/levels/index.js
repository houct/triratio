import { createLoader } from '../core/moduleLoader.js';

export const seas = {
  1: createLoader(() => import('./sea1/index.js').then(module => module.sea1)),
  2: createLoader(() => import('./sea2/index.js').then(module => module.sea2)),
  3: createLoader(() => import('./sea3/index.js').then(module => module.sea3))
};
