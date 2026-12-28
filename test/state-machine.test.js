import test from 'node:test';
import assert from 'node:assert/strict';

import { createStateMachine, STATES } from '../state-machine.js';

const create = () => createStateMachine({ failureThreshold: 3, recoveryThreshold: 2 });

test('one failure is only suspect', () => {
    const machine = create();
    machine.failure('x');
    assert.equal(machine.state, STATES.SUSPECT);
    machine.success();
    assert.equal(machine.state, STATES.HEALTHY);
});

test('outage and verified recovery', () => {
    const machine = create();
    for (let i = 0; i < 3; i++) machine.failure('x');
    assert.equal(machine.state, STATES.UNHEALTHY);
    machine.success();
    assert.equal(machine.state, STATES.RECOVERING);
    machine.success();
    assert.equal(machine.state, STATES.HEALTHY);
});

test('failure during verification returns to unhealthy', () => {
    const machine = create();
    for (let i = 0; i < 3; i++) machine.failure('x');
    machine.success();
    machine.failure('x');
    assert.equal(machine.state, STATES.UNHEALTHY);
});
