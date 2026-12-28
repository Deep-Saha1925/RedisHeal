import { execFile } from 'node:child_process';

import { config } from './config.js';
import { log, logError } from './logger.js';
import { recordRecoveryAttempt, recordDockerRestartResult } from './stats.js';

function runDockerCommand(args) {
    return new Promise((resolve, reject) => {
        execFile('docker', args, { timeout: 15000 }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error(stderr.trim() || error.message));
                return;
            }

            resolve(stdout.trim());
        });
    });
}

export function createRecovery({
    containerName,
    cooldownMs,
    maxAttempts,
    run = runDockerCommand,
    now = Date.now,
    logger = { log, logError },
    onAttempt = recordRecoveryAttempt,
    onResult = recordDockerRestartResult
}) {
    let inProgress = false;
    let lastAttemptAt = -Infinity;
    let attempts = 0;
    let gaveUp = false;

    return {
        async recover() {
            if (inProgress || now() - lastAttemptAt < cooldownMs) return false;

            if (attempts >= maxAttempts) {
                if (!gaveUp) {
                    logger.logError(`Giving up after ${attempts} restart attempts. Manual action needed.`);
                    gaveUp = true;
                }
                return false;
            }

            inProgress = true;
            lastAttemptAt = now();
            attempts++;
            onAttempt();

            try {
                logger.log(`Restarting Docker container: ${containerName} (attempt ${attempts}/${maxAttempts})`, 'RECOVERY');
                const output = await run(['restart', containerName]);
                onResult(true, output);
                logger.log('Restart command completed; waiting for verification.', 'RECOVERY');
                return true;
            } catch (error) {
                onResult(false, error.message);
                logger.logError(`Redis recovery failed: ${error.message}`);
                return false;
            } finally {
                inProgress = false;
            }
        },

        // Call after verified recovery. Returns how many restarts were tried.
        reset() {
            const used = attempts;
            attempts = 0;
            gaveUp = false;
            return used;
        }
    };
}

const recovery = createRecovery({
    containerName: config.containerName,
    cooldownMs: config.cooldownMs,
    maxAttempts: config.maxRecoveryAttempts
});

export const recoverRedis = () => recovery.recover();
export const resetRecovery = () => recovery.reset();
