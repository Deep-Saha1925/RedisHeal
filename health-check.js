import { config } from './config.js';
import { pingRedis } from './redis-check.js';

const { ok, reason, latencyMs } = await pingRedis({
    host: config.host,
    port: config.port,
    timeoutMs: config.checkTimeoutMs
});

if (ok) {
    console.log(`HEALTHY | Response: PONG | Latency: ${latencyMs.toFixed(2)} ms`);
} else {
    console.log(`UNHEALTHY | ${reason}`);
    process.exitCode = 1;
}
