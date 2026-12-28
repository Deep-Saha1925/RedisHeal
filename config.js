function number(name, fallback) {
    const value = Number(process.env[name] ?? fallback);

    if (!Number.isInteger(value) || value <= 0) {
        throw new Error(`${name} must be a positive integer`);
    }

    return value;
}

export const config = Object.freeze({
    host: process.env.REDIS_HOST ?? '127.0.0.1',
    port: number('REDIS_PORT', 6379),
    containerName: process.env.REDIS_CONTAINER ?? 'redisheal-redis',
    checkIntervalMs: number('CHECK_INTERVAL_MS', 3000),
    checkTimeoutMs: number('CHECK_TIMEOUT_MS', 2000),
    failureThreshold: number('FAILURE_THRESHOLD', 3),
    recoveryThreshold: number('RECOVERY_THRESHOLD', 2),
    cooldownMs: number('COOLDOWN_MS', 30000),
    maxRecoveryAttempts: number('MAX_RECOVERY_ATTEMPTS', 3),
    recoveryEnabled: process.env.RECOVERY_ENABLED !== 'false',
    logFormat: process.env.LOG_FORMAT ?? 'text'
});
