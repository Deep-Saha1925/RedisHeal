import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';

import { pingRedis } from '../redis-check.js';

async function pingAgainst(onConnection, timeoutMs = 500) {
    const server = net.createServer(onConnection);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    try {
        return await pingRedis({ host: '127.0.0.1', port: server.address().port, timeoutMs });
    } finally {
        server.close();
    }
}

test('accepts a PONG split into two chunks', async () => {
    const result = await pingAgainst((socket) => {
        socket.once('data', () => {
            socket.write('+PO');
            setTimeout(() => socket.end('NG\r\n'), 20);
        });
    });
    assert.equal(result.ok, true);
});

test('fails when the connection closes without a reply', async () => {
    const result = await pingAgainst((socket) => socket.end());
    assert.equal(result.ok, false);
});

test('times out on a silent server', async () => {
    const result = await pingAgainst((socket) => socket.on('error', () => {}), 100);
    assert.match(result.reason, /Timeout/);
});
