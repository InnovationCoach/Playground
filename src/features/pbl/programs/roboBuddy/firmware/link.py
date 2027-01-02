# Robo-Buddy link. SPARK sends this to the SECOND micro:bit, which stays on USB.
# It passes commands from SPARK to the robot by radio, and the robot's replies back.
# It sends nothing of its own, so if SPARK goes quiet the robot stops.
from microbit import *
import radio
from rb_config import NUMBER

radio.config(length=100, queue=10, group=NUMBER, channel=(NUMBER * 7) % 80, power=6)
radio.on()
uart.init(baudrate=115200)
display.show(Image.DIAMOND_SMALL)
print('RB2,LINK,' + str(NUMBER))
held = b''

while True:
    if uart.any():
        held += uart.read() or b''
        while b'\n' in held:
            line, held = held.split(b'\n', 1)
            try:
                line = str(line, 'utf8').strip()
            except Exception:
                continue
            if line == 'RB1,WHO':
                print('RB2,LINK,' + str(NUMBER))
            elif line == 'RB1,STOP':
                for _ in range(6):
                    radio.send(line)
                    sleep(8)
            elif line.startswith('RB1,'):
                radio.send(line)
        if len(held) > 200:
            held = b''
    try:
        msg = radio.receive()
    except ValueError:
        msg = None
    if msg and msg.startswith('RB2,'):
        print(msg)
    sleep(2)
