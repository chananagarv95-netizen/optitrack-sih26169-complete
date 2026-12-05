"""No hardware ports are opened unless explicitly supplied by the caller."""
import os
from pathlib import Path
import select
import socket
import subprocess
import sys
import time
from urllib.parse import urlparse
ROOT = Path(__file__).resolve().parents[2]

class StreamTransport:
    def __init__(self):
        self.buffer = bytearray()
    def readline(self, deadline):
        while True:
            at = self.buffer.find(b'\n')
            if at >= 0:
                line = bytes(self.buffer[:at+1]); del self.buffer[:at+1]
                return line
            if len(self.buffer) > 4096:
                self.buffer.clear()
                raise OSError('Receive overflow')
            left = deadline - time.monotonic()
            if left <= 0:
                raise TimeoutError('ESP32 response timed out')
            self.buffer.extend(self.read_chunk(left))

class MockTransport(StreamTransport):
    def __init__(self):
        super().__init__()
        binary = ROOT / '.build' / 'sih_mock'
        sources = [ROOT/'native/main.cpp', *(ROOT/'firmware/OpticalTracker').glob('ControlCore.*')]
        if not binary.exists() or any(p.stat().st_mtime > binary.stat().st_mtime for p in sources):
            subprocess.run([sys.executable, str(ROOT/'tools/build_native.py')], check=True, stdout=sys.stderr)
        self.process = subprocess.Popen([str(binary)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        ready, _, _ = select.select([self.process.stderr], [], [], 5)
        if not ready or self.process.stderr.readline() != b'SIH_MOCK_READY\n':
            self.close()
            raise RuntimeError('Native mock failed startup handshake')
    def write(self, data):
        self.process.stdin.write(data); self.process.stdin.flush()
    def read_chunk(self, left):
        ready, _, _ = select.select([self.process.stdout], [], [], min(left, .05))
        if not ready:
            return b''
        data = os.read(self.process.stdout.fileno(), 2048)
        if not data:
            raise OSError('Mock controller disconnected')
        return data
    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(timeout=1)
        except subprocess.TimeoutExpired:
            self.process.terminate(); self.process.wait(timeout=1)
        self.process.stdout.close(); self.process.stderr.close()

class SocketTransport(StreamTransport):
    def __init__(self, url):
        super().__init__(); parsed = urlparse(url)
        if not parsed.hostname or not parsed.port:
            raise ValueError('Use socket://127.0.0.1:8765')
        self.sock = socket.create_connection((parsed.hostname, parsed.port), timeout=1)
    def write(self, data):
        self.sock.sendall(data)
    def read_chunk(self, left):
        self.sock.settimeout(min(left, .05))
        try:
            data = self.sock.recv(2048)
        except socket.timeout:
            return b''
        if not data:
            raise OSError('Mock socket disconnected')
        return data
    def close(self):
        self.sock.close()

class SerialTransport(StreamTransport):
    def __init__(self, port, baud=115200):
        super().__init__()
        try:
            import serial
        except ImportError as e:
            raise RuntimeError('Install pyserial: python3 -m pip install -r requirements.txt') from e
        self.serial = serial.serial_for_url(port, baudrate=baud, timeout=.05, write_timeout=.25, do_not_open=True)
        self.serial.dtr = False; self.serial.rts = False
        self.serial.open()
        # Some DevKits reset when USB serial opens, despite DTR/RTS settings.
        time.sleep(2)
        self.serial.reset_input_buffer()
    def write(self, data):
        if self.serial.write(data) != len(data):
            raise OSError('Partial serial write')
    def read_chunk(self, left):
        self.serial.timeout = min(left, .05)
        return self.serial.read(max(1, min(2048, self.serial.in_waiting)))
    def close(self):
        self.serial.close()

def open_transport(port):
    if port == 'mock':
        return MockTransport()
    if port.startswith('socket://'):
        return SocketTransport(port)
    return SerialTransport(port)
