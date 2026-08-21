#!/usr/bin/env node
import { runCLI } from './cli/index.js';

runCLI().catch((error) => {
  console.error('Fatal CLI Error:', error);
  process.exit(1);
});
