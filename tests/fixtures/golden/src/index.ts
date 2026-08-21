import { usedExport } from './barrel.js';
import lodash from 'lodash';

export function run() {
  console.log(usedExport);
  console.log(lodash.VERSION);
  import('./dynamic.js').then(m => m.doSomething());
}
