import net from 'node:net';

const MAX_LINE_BYTES = 1024;

function reply(line) {
    const [command, ...args] = line.trim().split(/\s+/);

    if (command.toUpperCase() !== 'PING') return '-ERR unknown command\r\n';
    if (args.length > 0) return '-ERR wrong number of arguments\r\n';

    return '+PONG\r\n';
}

// Speaks only inline commands for now; full RESP arrives in Phase 3.
export function createMiniRedis() {
    const clients = new Set();

    const server = net.createServer((socket) => {
        let buffer = '';
        clients.add(socket);
        socket.setEncoding('utf8');

        socket.on('data', (chunk) => {
            buffer += chunk;

            // One chunk may hold part of a line or several lines.
            const lines = buffer.split('\n');
            buffer = lines.pop();

            for (const line of lines) {
                if (line.trim()) socket.write(reply(line));
            }

            if (Buffer.byteLength(buffer) > MAX_LINE_BYTES) {
                buffer = '';
                socket.end('-ERR line too long\r\n');
            }
        });

        // A client resetting the connection must not crash the server.
        socket.on('error', () => socket.destroy());
        socket.on('close', () => clients.delete(socket));
    });

    return {
        listen(port, host = '127.0.0.1') {
            return new Promise((resolve, reject) => {
                server.once('error', reject);
                server.listen(port, host, () => {
                    server.off('error', reject);
                    resolve(server.address());
                });
            });
        },

        close() {
            return new Promise((resolve) => {
                server.close(() => resolve());
                for (const socket of clients) socket.destroy();
            });
        }
    };
}
