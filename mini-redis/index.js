import { createMiniRedis } from './server.js';

const port = Number(process.env.MINI_REDIS_PORT ?? 6380);
const miniRedis = createMiniRedis();

try {
    await miniRedis.listen(port);
    console.log(`MiniRedis listening on 127.0.0.1:${port}`);
} catch (error) {
    console.error(`MiniRedis could not start: ${error.message}`);
    process.exit(1);
}

async function shutdown() {
    await miniRedis.close();
    console.log('MiniRedis stopped.');
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
