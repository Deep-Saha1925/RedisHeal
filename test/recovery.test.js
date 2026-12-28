import test from 'node:test';
import assert from 'node:assert/strict';

import { createRecovery } from '../recovery.js';

test('respects cooldown, attempt limit and reset', async () => {
    let time = 0;
    let restarts = 0;

    const recovery = createRecovery({
        containerName: 'test',
        cooldownMs: 100,
        maxAttempts: 2,
        now: () => time,
        run: async () => { restarts++; return 'test'; },
        logger: { log() {}, logError() {} },
        onAttempt() {},
        onResult() {}
    });

    assert.equal(await recovery.recover(), true);
    assert.equal(await recovery.recover(), false); // cooling down
    time = 100;
    assert.equal(await recovery.recover(), true);
    time = 200;
    assert.equal(await recovery.recover(), false); // limit reached
    assert.equal(restarts, 2);

    assert.equal(recovery.reset(), 2);
    assert.equal(await recovery.recover(), true);
});
