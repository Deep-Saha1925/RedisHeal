import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';

import { createMiniRedis } from '../mini-redis/server.js';
import { pingRedis } from '../redis-check.js';

test('answers the RedisHeal health check', async () => {
    const miniRedis = createMiniRedis();
    const { port } = await miniRedis.listen(0);

    try {
        const result = await pingRedis({ host: '127.0.0.1', port, timeoutMs: 500 });
        assert.equal(result.ok, true);
    } finally {
        await miniRedis.close();
    }
});

test('handles split, combined and unknown commands', async () => {
    const miniRedis = createMiniRedis();
    const { port } = await miniRedis.listen(0);
    const socket = net.createConnection({ host: '127.0.0.1', port });

    try {
        const received = await new Promise((resolve, reject) => {
            let text = '';
            socket.on('error', reject);
            socket.on('data', (data) => {
                text += data;
                if (text.split('\r\n').length > 3) resolve(text);
            });
            socket.write('PI');
            setTimeout(() => socket.write('NG\r\nping\r\nHELLO\r\n'), 20);
        });

        assert.equal(received, '+PONG\r\n+PONG\r\n-ERR unknown command\r\n');
    } finally {
        socket.destroy();
        await miniRedis.close();
    }
});
