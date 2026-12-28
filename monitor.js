import { config } from './config.js';
import { pingRedis } from './redis-check.js';
import { createStateMachine, STATES } from './state-machine.js';
import { recoverRedis, resetRecovery } from './recovery.js';
import { log, logState } from './logger.js';
import { recordCheck, recordIncident, recordSuccessfulRecovery } from './stats.js';

const machine = createStateMachine(config);

let checkInProgress = false;
let shuttingDown = false;
let inOutage = false;
let intervalId;

function handleTransition({ from, to, reason }) {
    logState(from, to, reason);

    // One outage is one incident, even if verification fails on the way.
    if (to === STATES.UNHEALTHY && !inOutage) {
        inOutage = true;
        recordIncident(reason);
    }

    if (to === STATES.HEALTHY && inOutage) {
        inOutage = false;

        if (resetRecovery() > 0) recordSuccessfulRecovery();

        log('Redis recovery verified.', 'RECOVERY');
    }
}

async function check() {
    if (shuttingDown || checkInProgress) return;

    checkInProgress = true;

    try {
        const { ok, reason, latencyMs } = await pingRedis({
            host: config.host,
            port: config.port,
            timeoutMs: config.checkTimeoutMs
        });

        if (shuttingDown) return;

        recordCheck(ok, latencyMs);

        if (ok) {
            log(`Redis PONG | ${latencyMs.toFixed(2)} ms`, 'INFO', { latencyMs });
        } else {
            log(`Health check failed: ${reason}`, 'WARNING');
        }

        const transition = ok ? machine.success() : machine.failure(reason);

        if (transition) handleTransition(transition);

        // Not awaited: checks continue while Docker restarts.
        if (config.recoveryEnabled && machine.state === STATES.UNHEALTHY) {
            void recoverRedis();
        }
    } finally {
        checkInProgress = false;
    }
}

function shutdown() {
    if (shuttingDown) return;

    shuttingDown = true;
    clearInterval(intervalId);
    log('RedisHeal monitor shutting down.');
}

log(`RedisHeal started | ${config.host}:${config.port} | every ${config.checkIntervalMs} ms`);

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

check();
intervalId = setInterval(check, config.checkIntervalMs);
