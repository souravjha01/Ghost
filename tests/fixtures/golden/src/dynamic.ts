import { aliasFn } from '#utils/alias-target.js';

export function doSomething() {
  console.log("I am dynamically imported!");
  aliasFn();
}
