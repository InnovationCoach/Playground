"""Runs firmware/robobuddy.py on a computer with stand-in hardware.

Usage: python3 run_firmware.py <firmware dir> < scenario.json
The scenario gives the config, radio messages by time, button times and a script.
Prints JSON: servo angles over time, releases, radio replies and how it ended.
"""
import json, sys, types

spec = json.load(sys.stdin)
clock = [0.0]
out = {'writes': [], 'releases': [], 'sent': [], 'ended': None}
inbox = sorted(spec.get('radio', []))
END = spec.get('end', 20000)


class Over(BaseException):
    pass


def tick(ms):
    clock[0] += ms
    if clock[0] > END:
        raise Over()


class Pin:
    def __init__(self, n): self.n = n
    def set_analog_period(self, ms): assert ms == 20
    def write_analog(self, v):
        us = v * 20000 / 1023
        out['writes'].append([round(clock[0]), self.n, round((us - 500) * 180 / 2000, 1)])
    def write_digital(self, v): out['releases'].append([round(clock[0]), self.n])
    def read_digital(self): return 0
    def is_touched(self): return any(a <= clock[0] < b for a, b in spec.get('touch', []))


class Button:
    def __init__(self, times): self.times = sorted(times)
    def was_pressed(self):
        hit = [t for t in self.times if t <= clock[0]]
        self.times = [t for t in self.times if t > clock[0]]
        return bool(hit)


class Images:
    def __getattr__(self, name): return name


class Display:
    def show(self, *a, **k): pass
    def clear(self): pass
    def read_light_level(self): return 60


mb = types.ModuleType('microbit')
for n in (0, 1, 2, 8, 12, 13, 14, 15, 16): setattr(mb, 'pin%d' % n, Pin(n))
mb.pin_logo = Pin('logo'); mb.pin_speaker = Pin('speaker')
mb.button_a = Button(spec.get('a', [])); mb.button_b = Button(spec.get('b', []))
mb.display = Display(); mb.Image = Images()
mb.sleep = tick
def running_time():
    tick(0.05)
    return int(clock[0])
mb.running_time = running_time

radio = types.ModuleType('radio')
radio.config = lambda **k: out.__setitem__('config', k)
radio.on = lambda: None
radio.send = lambda m: out['sent'].append([round(clock[0]), m])
radio.receive = lambda: inbox.pop(0)[1] if inbox and inbox[0][0] <= clock[0] else None
music = types.ModuleType('music'); music.pitch = lambda f, ms, pin=None: tick(ms)
machine = types.ModuleType('machine'); machine.time_pulse_us = lambda *a: -1
cfg = types.ModuleType('rb_config'); exec(spec['config'], cfg.__dict__)
sys.print_exception = lambda e: None
sys.modules.update(microbit=mb, radio=radio, music=music, machine=machine, rb_config=cfg)
sys.path.insert(0, sys.argv[1]); sys.dont_write_bytecode = True
import builtins
builtins.print = lambda *a, **k: None
import robobuddy

try:
    if spec.get('live'):
        robobuddy.live()
    else:
        prog = types.ModuleType('program')
        class Finder:
            def find_spec(self, name, path=None, target=None):
                if name != 'program': return None
                import importlib.machinery
                return importlib.machinery.ModuleSpec(name, self)
            def create_module(self, s): return None
            def exec_module(self, m): exec(spec['program'], m.__dict__)
        sys.meta_path.insert(0, Finder())
        robobuddy.run()
except Over:
    pass
sys.stdout.write(json.dumps(out))
