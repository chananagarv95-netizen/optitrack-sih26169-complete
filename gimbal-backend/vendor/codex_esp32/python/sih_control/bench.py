"""Explicit operator bench commands. `status` never enables or starts a session."""
import argparse
import json
import sys
import time
from .client import TrackerLink, centidegrees

def show(response):
    print(json.dumps(response, sort_keys=True), flush=True)

def wait_motion(link, timeout=60):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        time.sleep(.1)
        response = link.ping()
        show(response)
        if response['test_axis'] == -1 and response['commanded_cd'] == response['target_cd']:
            return response
    link.stop()
    raise TimeoutError('Bench motion completion timed out')

def run_action(link, action, degrees=2., rate=2.):
    if action == 'status':
        return show(link.status())
    if action in ('stop', 'disable', 'estop'):
        return show(link.command(action.upper()))
    show(link.hello())
    if action == 'repl':
        print('DISABLED unless already holding from another session. Explicit ENABLE required.\n'
              'Commands: ENABLE, HOME, PAN 200, TILT -200, MOVE 200 -200, TEST PAN 200 200,\n'
              'STOP, DISABLE, HELLO, STATUS, ESTOP, CLEAR, CAL ..., SAVE. Units: centidegrees.\n'
              'No automatic heartbeat: send commands within the lease or expect TIMED_OUT.\n'
              'EOF/quit/Ctrl-C sends STOP (holds PWM); support payload then DISABLE.')
        while True:
            try:
                line = input('esp32> ').strip()
            except EOFError:
                break
            if line.lower() in ('quit', 'exit'):
                break
            fields = line.upper().replace(',', ' ').split()
            if not fields:
                continue
            try:
                show(link.command(fields[0], *fields[1:]))
            except (ValueError, RuntimeError, TimeoutError, OSError) as error:
                print(error, file=sys.stderr)
        show(link.stop())
        return
    if action == 'test-timeout':
        show(link.enable())
        # Command a small slow trajectory, then intentionally send no heartbeat.
        show(link.command('PAN', centidegrees(degrees)))
        configured = link.status()['watchdog_ms']
        time.sleep(configured / 1000 + .2)
        response = link.status(); show(response)
        if response['state'] != 'TIMED_OUT' or response['target_cd'] != response['commanded_cd']:
            raise RuntimeError('FAIL: watchdog did not cancel trajectory')
        print('PASS: watchdog latched; pending trajectory canceled; PWM holds the last commanded setpoint.')
        return
    if action == 'test-stop':
        show(link.enable()); show(link.command('PAN', centidegrees(degrees)))
        time.sleep(.1); response = link.stop(); show(response)
        held = response['commanded_cd']; time.sleep(.2); response = link.status(); show(response)
        if response['state'] != 'STOPPED' or response['commanded_cd'] != held:
            raise RuntimeError('FAIL: STOP did not freeze commanded motion')
        print('PASS: STOP canceled the trajectory and retained the last commanded setpoint.')
        return
    show(link.enable())
    if action in ('test-pan', 'test-tilt'):
        show(link.command('TEST', action[5:].upper(), centidegrees(degrees), centidegrees(rate)))
    elif action in ('pan', 'tilt'):
        show(link.command(action.upper(), centidegrees(degrees)))
    elif action == 'home':
        show(link.home())
    else:
        raise ValueError('Unknown action')
    wait_motion(link)
    show(link.stop())

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', required=True, help='mock, /dev/cu.usbserial-..., COM5, or socket://127.0.0.1:8765')
    parser.add_argument('--degrees', type=float, default=2., help='Small target / sweep amplitude (default 2 degrees)')
    parser.add_argument('--rate', type=float, default=2., help='Sweep rate in degrees/s (default 2, maximum 5)')
    parser.add_argument('action', choices=['status','repl','pan','tilt','home','test-pan','test-tilt','test-stop','test-timeout','stop','disable','estop'])
    args = parser.parse_args()
    try:
        with TrackerLink.open(args.port) as link:
            run_action(link, args.action, args.degrees, args.rate)
    except KeyboardInterrupt:
        print('Interrupted: best-effort STOP sent; support payload before DISABLE.', file=sys.stderr)
        return 130
    except (ValueError, RuntimeError, TimeoutError, OSError) as error:
        print(f'ERROR: {error}. No automatic enable/retry.', file=sys.stderr)
        return 1
    return 0
if __name__ == '__main__':
    raise SystemExit(main())
