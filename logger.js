import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config } from './config.js';

const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const logDirectory = path.join(projectDirectory, 'logs');
const logFile = path.join(logDirectory, 'redisheal.log');

fs.mkdirSync(logDirectory, { recursive: true });

export function log(message, level = 'INFO', fields = {}) {
    const timestamp = new Date().toISOString();

    const logEntry = config.logFormat === 'json'
        ? JSON.stringify({ timestamp, level, message, ...fields })
        : `[${timestamp}] [${level}] ${message}`;

    console.log(logEntry);

    // A full disk or locked file must not stop monitoring.
    try {
        fs.appendFileSync(logFile, logEntry + '\n', 'utf8');
    } catch (error) {
        console.error(`Could not write log file: ${error.message}`);
    }
}

export function logState(previousState, nextState, reason) {
    log(
        `STATE ${previousState} -> ${nextState} | ${reason}`,
        'STATE',
        { from: previousState, to: nextState, reason }
    );
}

export function logError(message) {
    log(message, 'ERROR');
}
