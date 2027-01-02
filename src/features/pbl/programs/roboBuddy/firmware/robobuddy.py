# Robo-Buddy helper. SPARK sends this file to the robot's micro:bit V2 with your program.
# Board: INEX PROJECT:BIT. Servo ports 8, 12, 13, 14. Servo power: the 4xAA pack only.
#
# Safety rules kept here, on the robot:
# - no servo moves until button A is pressed or SPARK sends ARM
# - every angle is held inside the limits measured on this robot
# - button B, or Stop in SPARK, ends the program and lets the servos go
# - in live control, the robot stops if SPARK goes quiet for a second
from microbit import *
import machine
import music
import radio
import sys
from rb_config import NUMBER, TRIM, REVERSED, LOW, HIGH, TOUCH_FITTED, DISTANCE_FITTED

NAMES = ('lh', 'rh', 'lf', 'rf')
_PINS = (pin8, pin12, pin13, pin14)
_TRIM_MAX = 15
_QUIET_MS = 1000

_trim = list(TRIM)
_low = list(LOW)
_high = list(HIGH)
_flip = list(REVERSED)
_now = [90, 90, 90, 90]
_s = {'armed': False, 'live': False, 'heard': 0, 'pong': -5000, 'touch': False, 'signal': False}
_todo = []
_print = print


class Stopped(Exception):
    pass


radio.config(length=100, queue=8, group=NUMBER, channel=(NUMBER * 7) % 80, power=6)
radio.on()


def _tell(kind, text=''):
    radio.send('RB2,' + kind + ',' + str(text)[:80])


def print(*items):
    text = ' '.join([str(i) for i in items])
    _print(text)
    _tell('SAY', text)


def release():
    for p in _PINS:
        p.write_digital(0)
    _s['signal'] = False


def _stop(why):
    release()
    _s['armed'] = False
    _tell('STOPPED', why)
    raise Stopped(why)


def check():
    for _ in range(8):
        try:
            msg = radio.receive()
        except ValueError:
            msg = None
        if not msg:
            break
        parts = msg.split(',')
        if parts[0] != 'RB1' or len(parts) < 2:
            continue
        if parts[1] == 'STOP':
            _stop('app')
        _s['heard'] = running_time()
        if parts[1] == 'ARM':
            _s['armed'] = True
            _tell('ARMED')
        elif parts[1] == 'H':
            if running_time() - _s['pong'] > 900:
                _s['pong'] = running_time()
                _tell('PONG', ('live' if _s['live'] else 'code') + ',' + ('1' if _s['armed'] else '0'))
        elif _s['live'] and len(_todo) < 16:
            _todo.append(parts[1:])
    if button_b.was_pressed():
        _stop('button B')
    if _s['live'] and _s['armed'] and running_time() - _s['heard'] > _QUIET_MS:
        _stop('link lost')


def pause(ms):
    end = running_time() + ms
    while True:
        check()
        left = end - running_time()
        if left <= 0:
            return
        sleep(min(20, left))


def _ready():
    if _s['armed']:
        return
    if _s['live']:
        _stop('not armed')
    display.show(Image.ARROW_W)
    print('Press button A on the robot to start')
    button_a.was_pressed()
    while not _s['armed']:
        check()
        if button_a.was_pressed():
            _s['armed'] = True
        sleep(20)
    display.clear()


def _pulse(i, angle):
    # 90 degrees is a 1.5 ms pulse. 45 to 135 degrees stays between 1.0 and 2.0 ms.
    angle = min(135, max(45, angle))
    if not _s['signal']:
        for p in _PINS:
            p.set_analog_period(20)
        _s['signal'] = True
    us = 500 + angle * 2000 / 180
    _PINS[i].write_analog(int(us * 1023 / 20000 + 0.5))


def _write(i, angle):
    _now[i] = angle
    real = min(_high[i], max(_low[i], angle + _trim[i]))
    _pulse(i, 180 - real if _flip[i] else real)


def center():
    # Exactly 90 degrees with no trim: use this before the horns go on.
    _ready()
    for i in range(4):
        _now[i] = 90
        _pulse(i, 90)
    pause(600)


centre = center


def trim(lh, rh, lf, rf):
    for i, v in enumerate((lh, rh, lf, rf)):
        _trim[i] = min(_TRIM_MAX, max(-_TRIM_MAX, v))


def servo(name, angle):
    _ready()
    _write(NAMES.index(name), angle)
    pause(20)


def move(lh, rh, lf, rf, ms=400):
    _ready()
    start = list(_now)
    goal = (lh, rh, lf, rf)
    t0 = running_time()
    while True:
        k = min(1, (running_time() - t0) / max(ms, 1))
        for i in range(4):
            _write(i, start[i] + (goal[i] - start[i]) * k)
        if k >= 1:
            return
        pause(20)


def stand(ms=400):
    move(90, 90, 90, 90, ms)


def _room(a, b, want):
    return max(0, min(want, _high[a] - 90, 90 - _low[a], _high[b] - 90, 90 - _low[b]))


def _gait(kind, steps, ms, hip=20, foot=18):
    h = _room(0, 1, hip)
    f = _room(2, 3, foot)
    if kind == 'wave':
        move(90, 90, 90 + f, 90 + f, ms)
        for _ in range(steps):
            move(90 + h, 90, 90 + f, 90 + f, ms // 2)
            move(90 - h, 90, 90 + f, 90 + f, ms // 2)
        move(90, 90, 90 + f, 90 + f, ms // 2)
        stand(ms)
        return
    left = h
    right = h
    if kind == 'left':
        right = 0
    if kind == 'right':
        left = 0
    way = -1 if kind == 'back' else 1
    at = -way
    for n in range(steps):
        # Lean onto one foot, then swing the hips while the other foot is up.
        lean = f if n % 2 == 0 else -f
        if n == 0:
            move(90, 90, 90 + lean, 90 + lean, ms)
        else:
            move(90 + at * left, 90 + at * right, 90 + lean, 90 + lean, ms)
        at = way if n % 2 == 0 else -way
        move(90 + at * left, 90 + at * right, 90 + lean, 90 + lean, ms)
    # Finish on the other foot, so the hips straighten without scuffing.
    lean = f if steps % 2 == 0 else -f
    move(90 + at * left, 90 + at * right, 90 + lean, 90 + lean, ms)
    move(90, 90, 90 + lean, 90 + lean, ms)
    stand(ms)


def walk(steps=4, ms=400):
    _gait('forward', steps, ms)


def back(steps=4, ms=400):
    _gait('back', steps, ms)


def turn_left(steps=4, ms=400):
    _gait('left', steps, ms)


def turn_right(steps=4, ms=400):
    _gait('right', steps, ms)


def wave(times=3, ms=400):
    _gait('wave', times, ms)


def petted():
    # True once for each new touch on the gold logo, or on the head sensor if fitted.
    on = pin_logo.is_touched() or (TOUCH_FITTED and pin0.read_digital() == 1)
    new = on and not _s['touch']
    _s['touch'] = on
    return new


def light():
    return display.read_light_level()


def distance():
    # Centimetres, or 999 when nothing is seen or no sensor is fitted.
    if not DISTANCE_FITTED:
        return 999
    pin2.write_digital(1)
    pin2.write_digital(0)
    us = machine.time_pulse_us(pin16, 1, 12000)
    return 999 if us < 0 else us // 58


def beep(pitch=880, ms=120):
    music.pitch(pitch, ms, pin=pin_speaker)


def run():
    # Starts program.py and always lets the servos go at the end.
    try:
        import program
        print('Program finished')
    except Stopped as why:
        display.show(Image.NO)
        print('Stopped:', why)
    except Exception as err:
        sys.print_exception(err)
        display.show(Image.CONFUSED)
        print(type(err).__name__ + ':', err)
    release()
    _s['armed'] = False
    while True:
        try:
            check()
        except Stopped:
            pass
        sleep(20)


def _ring():
    touches = 0
    t0 = running_time()
    while running_time() - t0 < 30000:
        display.show(Image.SURPRISED)
        beep()
        for _ in range(8):
            pause(20)
            if petted():
                touches += 1
        if touches >= 3:
            return 'touch'
        if distance() <= 15:
            return 'wave'
        display.clear()
    return 'none'


def _care():
    dark = light()
    t0 = running_time()
    while running_time() - t0 < 15000:
        pause(40)
        if petted():
            display.show(Image.HEART)
            beep(1200)
            return 'touch'
        if light() > dark + 60:
            display.show(Image.HAPPY)
            beep(600)
            return 'light'
    return 'none'


def _do(c):
    kind = c[0]
    n = [int(x) for x in c[1:] if x.lstrip('-').isdigit()]
    if kind == 'T':
        trim(*n[:4])
        if _s['armed']:
            move(*_now, ms=200)
    elif kind == 'L':
        _low[n[0]] = min(90, max(45, n[1]))
        _high[n[0]] = max(90, min(135, n[2]))
    elif kind == 'F':
        _flip[n[0]] = n[1]
    elif kind == 'S':
        _ready()
        goal = list(_now)
        goal[n[0]] = n[1]
        move(*goal, ms=120)
    elif kind == 'C':
        center()
    elif kind == 'P':
        stand()
    elif kind == 'G':
        _gait(c[1], min(20, n[0]), min(1500, max(200, n[1])), min(30, n[2]), min(25, n[3]))
        _tell('DONE', c[1])
    elif kind == 'A':
        _tell('ALARM', _ring())
        display.show(Image.HAPPY)
    elif kind == 'K':
        _tell('CARE', _care())


def live():
    _s['live'] = True
    display.show(Image.HAPPY)
    _print('RB2,ROBOT,' + str(NUMBER))
    while True:
        try:
            check()
            if _todo:
                _do(_todo.pop(0))
        except Stopped:
            _todo.clear()
            display.show(Image.NO)
        except Exception as err:
            _tell('SAY', 'Robot could not do that: ' + str(err))
        sleep(10)
