import { cycleB } from './cycle-b';

export function runCycle() {
    console.log('Running cycle A');
}

export function cycleA() {
    cycleB();
}
