import express from 'express';
import { usedFunction } from './used';
import { usedExport } from './utils';
import { runCycle } from './cycle-a';

const app = express();
app.get('/', (req, res) => {
    res.send('Hello World');
});

usedFunction();
usedExport();
runCycle();
