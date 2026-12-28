import net from 'node:net';
import { performance } from 'node:perf_hooks';

// Sends one PING and always resolves exactly once.
export function pingRedis({ host, port, timeoutMs }) {
    return new Promise((resolve) => {
        const startedAt = performance.now();
        const socket = net.createConnection({ host, port });
        let buffer = '';
        let done = false;

        function finish(ok, reason = '') {
            if (done) return;

            done = true;
            clearTimeout(timer);
            socket.destroy();
            resolve({ ok, reason, latencyMs: performance.now() - startedAt });
        }

        const timer = setTimeout(
            () => finish(false, `Timeout after ${timeoutMs} ms`),
            timeoutMs
        );

        socket.once('connect', () => socket.write('PING\r\n'));

        socket.on('data', (data) => {
            buffer += data.toString();

            // A reply may arrive in more than one chunk.
            if (!buffer.includes('\r\n')) return;

            const response = buffer.slice(0, buffer.indexOf('\r\n'));

            finish(
                response === '+PONG',
                response === '+PONG'
                    ? ''
                    : `Unexpected Redis response: ${JSON.stringify(response)}`
            );
        });

        socket.on('error', (error) => {
            finish(false, `${error.code ?? 'SOCKET_ERROR'}: ${error.message}`);
        });

        socket.once('close', () => finish(false, 'Connection closed without a reply'));
    });
}
