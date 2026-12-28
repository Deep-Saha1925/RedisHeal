export const STATES = Object.freeze({
    HEALTHY: 'HEALTHY',
    SUSPECT: 'SUSPECT',
    UNHEALTHY: 'UNHEALTHY',
    RECOVERING: 'RECOVERING'
});

export function createStateMachine({ failureThreshold, recoveryThreshold }) {
    let state = STATES.HEALTHY;
    let failures = 0;
    let successes = 0;

    function moveTo(next, reason) {
        if (state === next) return null;

        const from = state;
        state = next;

        return { from, to: next, reason };
    }

    return {
        get state() {
            return state;
        },

        success() {
            failures = 0;
            successes++;

            if (state === STATES.UNHEALTHY) {
                successes = 1;
                if (recoveryThreshold > 1) {
                    return moveTo(STATES.RECOVERING, 'Redis responded; verifying recovery');
                }
            }

            if (state === STATES.SUSPECT) {
                return moveTo(STATES.HEALTHY, 'Redis responded successfully again');
            }

            if (state !== STATES.HEALTHY && successes >= recoveryThreshold) {
                return moveTo(STATES.HEALTHY, `${successes} consecutive successful checks`);
            }

            return null;
        },

        failure(reason) {
            successes = 0;
            failures++;

            if (state === STATES.UNHEALTHY) return null;

            if (state === STATES.RECOVERING) {
                return moveTo(STATES.UNHEALTHY, `Recovery verification failed: ${reason}`);
            }

            if (failures >= failureThreshold) {
                return moveTo(STATES.UNHEALTHY, `${failures} consecutive failures: ${reason}`);
            }

            return moveTo(STATES.SUSPECT, `Failure ${failures}/${failureThreshold}: ${reason}`);
        }
    };
}
