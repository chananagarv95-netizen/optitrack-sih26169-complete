"""Loopback TCP bridge to the production C++ control core. PWM is simulated."""
import argparse
import os
import select
import socket
import sys
from .transport import MockTransport

def serve(port=8765):
    backend = MockTransport()
    listener = socket.socket()
    listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    listener.bind(('127.0.0.1', port)); listener.listen(2)
    connection = None; pending = bytearray()
    print(f'MOCK PWM ONLY: socket://127.0.0.1:{listener.getsockname()[1]}', flush=True)
    try:
        while True:
            reads = [listener, backend.process.stdout]
            if connection is not None:
                reads.append(connection)
            ready, writable, _ = select.select(reads, [connection] if connection is not None and pending else [], [], .05)
            if listener in ready:
                candidate, _ = listener.accept()
                if connection is not None:
                    candidate.close()
                else:
                    connection = candidate; connection.setblocking(False); pending.clear()
            if backend.process.stdout in ready:
                data = os.read(backend.process.stdout.fileno(), 2048)
                if not data:
                    raise OSError('Native controller exited')
                if connection is not None:
                    pending.extend(data)
            if connection is not None and connection in ready:
                try:
                    data = connection.recv(1024)
                except (ConnectionError, OSError):
                    data = b''
                if not data:
                    connection.close(); connection = None; pending.clear()
                    # Keep controller alive: it independently reaches TIMED_OUT without heartbeats.
                else:
                    backend.write(data)
            if connection is not None and connection in writable:
                try:
                    sent = connection.send(pending); del pending[:sent]
                except BlockingIOError:
                    pass
                except (ConnectionError, OSError):
                    connection.close(); connection = None; pending.clear()
            if len(pending) > 16384:
                if connection is not None:
                    connection.close(); connection = None
                pending.clear()  # No heartbeat; watchdog will hold automatically.
    finally:
        if connection is not None:
            connection.close()
        listener.close(); backend.close()

def main():
    p = argparse.ArgumentParser(description=__doc__); p.add_argument('--port', type=int, default=8765)
    try: serve(p.parse_args().port)
    except KeyboardInterrupt: return 0
    except OSError as e: print(e, file=sys.stderr); return 1
if __name__ == '__main__':
    raise SystemExit(main())
