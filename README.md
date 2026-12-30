# EDU:CODE: program the Cytron EDU:BIT and REKA:BIT without a laptop

EDU:CODE is a tile-based programming environment that runs on the **Cytron ARCADE:BIT** handheld. It is inspired by
Microsoft MicroCode and built the same way as ROBOT:CODE. Students build **WHEN → DO** rules from picture tiles with
the D-pad and press **GO**. The program then goes to the **EDU:BIT** or **REKA:BIT** over the micro:bit radio, and
the board runs it on its own.

**Home > Board** picks the board. The tile picker then only offers the tiles that board has parts for, the samples
change, and the picture on the home screen shows that board.

The EDU:BIT has all its parts already connected, and EDU:CODE has a tile for each one:

| EDU:BIT part | Connection | Tiles |
|---|---|---|
| Traffic Light Bit | red P14, yellow P15, green P16 | **traffic light**: red / yellow / green, on / off / toggle |
| RGB Bit | 4 pixels on P13 | **RGB pixels**: 1–4 colours, rainbow, rotate, brightness from the knob |
| Sound Bit | P1 (analog) | **sound sensor**: loud (a clap) / quiet for 1 s; **LED meter** of the sound level |
| Potentio Bit (knob) | P2 (analog) | **knob**: low / middle / high / turned; **use the knob** as motor speed, servo angle, RGB brightness or meter |
| IR Bit | P8 (digital) | **IR sensor**: something in front / nothing in front |
| Motors M1, M2 | coprocessor (I2C 0x08) | **motor forward / backward / stop**: M1, M2 or both, speed 1–5, time |
| Servos S1–S3 | coprocessor (I2C 0x08) | **servo**: S1, S2, S3 or all, 0–180° |
| Buzzer | micro:bit sound | **play sound**: 12 sounds |
| micro:bit | | buttons A/B, logo, shake, light level, 5×5 picture, radio number, timer, pages |

### REKA:BIT: Grove ports and pins

The REKA:BIT has motors M1/M2, servos S1–S4, 2 RGB pixels (P8) and five Grove ports for any sensor or output.
In **Basic** mode a tile picks a **port**; it uses the port's signal (yellow wire) pin. In **Advanced** mode a
**my pin** tile can pick any single pin instead (P0, P1, P2, P9, P12–P16; levels on P0–P2 only).
No port tile means port P0:P1.

| Port | Signal pin | Level sensors |
|---|---|---|
| P0:P1 | P0 | yes |
| P1:P9 | P1 | yes |
| P2:P12 | P2 | yes |
| P13:P14 | P13 | no (on/off only) |
| P15:P16 | P15 | no (on/off only) |

| Tile | For | Options |
|---|---|---|
| **level sensor** (WHEN) | soil moisture, light, rotary, sound modules | port; above / below 25, 50 or 75 % (Advanced: any %). With no level tile it fires when the level changes |
| **on/off sensor** (WHEN) | button, PIR, touch, IR obstacle | port; on (pressed) / off (released) |
| **use the level** (DO) | after a level sensor WHEN | motor speed, servo angle, RGB brightness or LED meter follow the level |
| **output on a port** (DO) | LED, relay, fan, water pump module | port; on / off / toggle / blink, and a time (on for 1 s; blink every 1 s) |
| **buzzer on a port** (DO) | Grove buzzer | port; up to 3 sounds |
| **servo** (DO) | servo | S1–S4 **or** a port |

The traffic light, sound sensor, knob and IR tiles are EDU:BIT only.

![REKA:BIT home](docs/screenshots/6_rekabit_home.png) ![plant watering](docs/screenshots/7_rekabit_plant.png) ![ports](docs/screenshots/8_ports.png)

The project has these files:

| File | What it is |
|---|---|
| `EduCode-ARCADEBIT.hex` | the editor: flash it onto the micro:bit **V2** inside the ARCADE:BIT |
| `EduCode-EDUBIT.hex` | the board runtime: flash it once onto the micro:bit **V2** that sits in the EDU:BIT or REKA:BIT (the same file for both) |
| `EduCode-Save.html` | the laptop page for **Save to laptop** (open it in Chrome or Edge) |

Both micro:bits must be **V2** (the sounds and the touch logo need it).

![start](docs/screenshots/1_start.png) ![home](docs/screenshots/2_home.png) ![editor](docs/screenshots/4_editor.png)

## Setting up (teacher, once)

1. Plug each EDU:BIT's micro:bit into a computer and drag **`EduCode-EDUBIT.hex`** onto the `MICROBIT` drive.
2. Plug the ARCADE:BIT's micro:bit in and drag **`EduCode-ARCADEBIT.hex`** onto it.
3. That's it. After this, students only need a computer for *Save to laptop*.

When the EDU:BIT is switched on, its micro:bit scrolls its **name** slowly (5 letters, for example `zuvov`). Then it
shows an **E** (no program yet) or a **▶** (a saved program is ready).

EDU:CODE uses its own radio group (148). It never mixes with ROBOT:CODE robots (group 147) in the same classroom, and
an EDU:BIT refuses a ROBOT:CODE program.

## How students use it

The ARCADE:BIT opens on a start page with the Cytron Education logo. Press **A** to reach the home screen.

**Press B on any screen to go back to this start page.** It then stays there until you press **A**
(at power-on it still moves on to the home screen by itself after 6 seconds). The program being edited is saved
first, and a drawing open in the LED grid is kept. If a tile list, menu or number box is open, B closes it first.
B does nothing while a program or a passcode is going over the radio. On the Run and Remote control screens B is used
for the robot, so there you **hold B for 1 second** to go back to the start page.

1. **Pair: …**: pick your EDU:BIT from the list.
   * The closest one is at the top. The list says **EDU:BIT**, or **no EDU:BIT?** in red if the micro:bit runs
     EDU:CODE but is not plugged into an EDU:BIT.
   * The EDU:BIT beeps and shows a **4-digit passcode** on its LEDs, one digit at a time. Type it on the ARCADE:BIT:
     **up/down** changes a digit, **A** goes to the next digit and pairs after the last one, **B** goes back. When the
     code is right, the EDU:BIT flashes its green light and beeps.
   * An EDU:BIT only obeys ARCADE:BITs that typed its passcode (it remembers the last 4, even when switched off).
     Anyone else gets **Pair again** on the Send, Run and Remote screens.
   * A code lasts 1 minute. After 5 wrong tries the code is cancelled: pick the EDU:BIT again for a new one.
2. **Code my EDU:BIT**: pick one of 3 programs (**RIGHT** renames it). Each row is a rule.
   * D-pad moves. **A** on an empty square adds a tile; **A** on a tile changes or removes it.
   * The rule number at the left opens a menu: insert, delete, move up/down, copy.
   * **B** goes to the top bar, **B** again goes home. Programs save themselves.
3. **GO** (top bar) sends the program and starts it. The **Run** screen shows the sound level, knob, light level and IR
   sensor live, and warns when the EDU:BIT power switch is off. The ARCADE:BIT buttons go to the program's
   *ARCADE:BIT button* rules. **Hold A** stops the program, **hold B** goes back to the start page.
4. **Remote control**: the D-pad runs motors M1 and M2 straight away (up both forward, down both backward, left and
   right turn). **B** switches the traffic lights on and off, **A** beeps, **hold B** goes back to the start page.
5. **Board: EDU:BIT / REKA:BIT**: which board the programs are for (LEFT/RIGHT or A changes it).
6. **Mode: Basic / Advanced**: Advanced adds tiles where students type their own number: motor power 0–100 %, a time
   from 0.1 to 25 s, a servo angle 0–180°, and on the REKA:BIT any pin and any level %.
7. **Save to laptop**: makes an EDU:BIT / REKA:BIT `.hex` file with the program inside (see below).
8. **Help**: 15 short topics, readable on the ARCADE:BIT.

### How rules run

* A program has **5 pages**, up to **12 rules** each. Page 1 runs first; *switch page* jumps to another page.
* The EDU:BIT checks every rule 50 times a second, top to bottom.
* An **empty WHEN** fires all the time. Use it with *use the knob* to make a servo, motor, brightness or meter follow
  the knob.
* **Sound quiet, IR, knob zones and light** fire **once when they change** (and once at page start if they are already
  true), so "WHEN something in front DO play siren" plays the siren once per visitor.
* **Buttons, shake, logo, a clap, knob turned, timers, radio and ARCADE:BIT buttons** fire once per event.
* A motor with a time (for example *forward 1 s*) owns **that motor** until the time is up. The other motor stays free.
* The EDU:BIT does not hear its own buzzer as a clap.

### Traffic light tile

| Tiles | What happens |
|---|---|
| traffic light | all 3 on |
| traffic light, red | only red on (the others off), like a real traffic light |
| traffic light, red, on | red on, the others stay as they are |
| traffic light, off | all off |
| traffic light, yellow, toggle | yellow changes, the others stay |

### Samples

| Sample | What it does |
|---|---|
| **EDU:BIT demo** | the program every EDU:BIT comes with: **A/B** step through yellow (motors stop, servos 90°), green (motors backward, servos 180°) and red (motors forward, servos 0°). The LEDs show the sound level, the rainbow turns, the knob sets its brightness. |
| Traffic light | red 5 s, green 5 s, yellow 2 s, over and over |
| Clap switch | a clap toggles the traffic lights and shows a rainbow; button A switches everything off |
| Intruder alarm | the IR sensor sees a hand: siren, red light, red/blue pixels; hand gone: green |
| Knob control | the servos, RGB brightness and LED meter follow the knob; the traffic light shows the knob zone |
| Night light | RGB pixels white in the dark, off when bright |
| Remote control | from the Run screen, the ARCADE:BIT D-pad runs M1/M2, A honks, B toggles the lights |

REKA:BIT samples (Night light works on both boards):

| Sample | What it does |
|---|---|
| Plant watering | the plant watering kit: soil moisture sensor on P2:P12, pump on M2. Above 50 % (dry) the pump runs and the RGB is red until the soil is below 25 % (wet); A waters for 1 s |
| Button light | a button on P1:P9 toggles an LED on P13:P14; A blinks it, B switches it off |
| Servo dial | a rotary sensor on P0:P1 turns servo S1 and fills the LED meter |
| REKA remote | from the Run screen the D-pad drives M1/M2, A honks, B toggles the LED on P13:P14 |
| Motion alarm | a PIR sensor on P1:P9 sees someone: siren on the buzzer at P15:P16, RGB red |

## Save to laptop

1. On the ARCADE:BIT choose **Save to laptop** and pick a program.
2. Connect the ARCADE:BIT's micro:bit to the laptop with a USB data cable.
3. Open **`EduCode-Save.html`** in Chrome or Edge and click **Connect**.

The page writes the program into a copy of `EduCode-EDUBIT.hex` and saves it to Downloads as
`EduCode-<program name>-<date>.hex`. Dragging that file onto an EDU:BIT's micro:bit gives it EDU:CODE *and* that
program, ready to run with **A**. It can still be changed from the ARCADE:BIT later. The page works offline.

## EDU:BIT buttons

| When | A | B | A+B |
|---|---|---|---|
| no program (E) | show name | show name | |
| program ready (▶) | run | show name | |
| running | *button A* rules | *button B* rules | stop |

The last program is kept in flash and survives power-off.

## Power switch

The motors and servos are driven by the EDU:BIT's coprocessor, which only works while the EDU:BIT power switch is on.
The traffic light, RGB pixels, buzzer and sensors also work on USB power alone. EDU:CODE watches the power switch: the
Run and Remote screens say when it is off, and when it is switched on again the EDU:BIT sends the motor and servo
settings again (the coprocessor forgets them when its power goes).

## Building from source

Folders:

| Folder | What it is |
|---|---|
| `shared/ids.ts` | tile ids, program image format, radio protocol. **Edit it here only**: both builds copy it in |
| `editor/` | the ARCADE:BIT editor (MakeCode Arcade, `hw---arcadebit`) |
| `edubit/` | the EDU:BIT runtime (MakeCode for micro:bit: core, radio, settings) |
| `tools/` | `hexpatch.js` (writes a program into the EDU:BIT hex) and `make-save-page.js` |
| `tests/` | logic, radio, hardware and save tests (Node, no hardware needed) |

`editor/node_modules` and `edubit/node_modules` are links to existing MakeCode toolchains (pxt-arcade 4.2.1,
pxt-microbit 9.1.3). Then:

```sh
cd editor && npm run build     # -> EduCode-ARCADEBIT.hex
cd edubit && npm run build     # -> EduCode-EDUBIT.hex and EduCode-Save.html
```

Tests (`TS` = path to a `typescript.js`):

```sh
node tests/test_logic.js . $TS   # grammar, serializer, every sample on the rule engine, 800 random programs (both boards)
node tests/test_radio.js . $TS   # pairing, transfer over a lossy radio, remote, status, built-in program
node tests/test_hw.js . $TS      # exact I2C bytes and pins for motors, servos, LEDs, ports, power switch (both boards)
node tests/test_save.js .        # Save to laptop patcher on the real EduCode-EDUBIT.hex
node tests/test_keys.js . $TS     # B = back to the start page, work saved, busy screens are not left
```

### Hardware notes

These come from the `pxt-edubit` extension (v1.11.0), which is inside the demo program shipped on every EDU:BIT:

* Coprocessor (PIC16F1937) at I2C **0x08**, writes are `[register, value]`. Register 0 = revision (0 means no
  coprocessor), 1–3 = servos S1–S3 (`angle × 20 / 18 + 50`, 0 = off), 4/5 = M1 A/B, 6/7 = M2 A/B (forward: A = speed,
  B = 0), 12 = power switch state.
* RGB pixels: WS2812 on P13, G-R-B order, brightness 25/255 by default (the knob tile uses the demo's `knob / 12 + 5`).
* **REKA:BIT** (from `pxt-rekabit`): the same coprocessor address, but servos S1–S4 are registers 1–4, M1 A/B = 5/6,
  M2 A/B = 7/8, power switch state = 13. 2 RGB pixels on P8 in R-G-B order. The coprocessor cannot tell the two
  boards apart, so byte 2 of the program image says which board the program is for (0 EDU:BIT, 1 REKA:BIT), and the
  runtime switches its register map when it loads a program. On a REKA:BIT the runtime never reads P1, P2 or P8 for
  the EDU:BIT sensors, and the micro:bit sounds are kept off the Grove pins unless a *buzzer on a port* tile plays.
* The **clap threshold** (Sound Bit reading above 400 of 1023) is `engine.LOUD` in `edubit/engine.ts`. The Sound Bit is
  sampled every 5 ms so short claps are not missed. If a classroom finds it too sensitive, raise it and rebuild.

Copyright © 2026 Cytron Technologies Sdn. Bhd. All rights reserved.
