// ============================================================
//  EDU:CODE EDU:BIT - hardware layer
//  (from the pxt-edubit extension v1.11.0)
//
//  PIC16F1937 coprocessor at I2C 0x08, register writes [reg, value]:
//    0 REVISION (read: 0 = no coprocessor)
//    1..3 servo S1..S3: angle * 20 / 18 + 50, 0 = servo off
//    4/5 motor M1 A/B, 6/7 motor M2 A/B: forward A = speed, backward B = speed
//    11 VIN (0.1 V), 12 power switch state (read)
//  The coprocessor only drives motors and servos while the
//  EDU:BIT power switch is on, and forgets them when it is off.
//
//  Traffic Light Bit: red P14, yellow P15, green P16
//  RGB Bit: 4 WS2812 pixels on P13 (G R B order)
//  Sound Bit: P1 analog. Potentio Bit: P2 analog. IR Bit: P8 (1 = triggered)
//  Buzzer: the micro:bit sound output.
//
//  REKA:BIT (pxt-rekabit), same coprocessor address, other registers:
//    1..4 servo S1..S4, 5/6 motor M1 A/B, 7/8 motor M2 A/B, 13 power switch state
//    2 RGB pixels on P8 (R G B order). Grove ports: P0:P1 P1:P9 P2:P12 P13:P14 P15:P16
//  The board is not told apart by the coprocessor: the program says which
//  board it was written for (setKind), EDU:BIT if there is no program.
// ============================================================

namespace hw {
    const ADDR = 0x08
    const REG_REVISION = 0
    const REG_SERVO1 = 1
    let REG_M1A = 4
    let REG_PWR_STATE = 12
    let SERVO_N = 3

    /** the board the program is for: REKA:BIT (true) or EDU:BIT */
    export let reka = false

    /** Use the EDU:BIT or the REKA:BIT map. Returns true if it changed. */
    export function setKind(k: number): boolean {
        const r = k == tid.BOARD_REKABIT_K
        if (r == reka) return false
        reka = r
        REG_M1A = r ? 5 : 4
        REG_PWR_STATE = r ? 13 : 12
        SERVO_N = r ? 4 : 3
        RGB_N = r ? 2 : 4
        rgbPin = r ? DigitalPin.P8 : DigitalPin.P13
        return true
    }

    /** the EDU:BIT coprocessor answered at power-on */
    export let board = false
    /** the EDU:BIT power switch is on (motors and servos work) */
    export let power = false

    function clamp(v: number, lo: number, hi: number) {
        return v < lo ? lo : (v > hi ? hi : v)
    }

    // ---------------- I2C ----------------
    function wr(reg: number, value: number) {
        if (!board) return
        const b = pins.createBuffer(2)
        b[0] = reg
        b[1] = value
        pins.i2cWriteBuffer(ADDR, b)
    }

    function rd(reg: number): number {
        pins.i2cWriteNumber(ADDR, reg, NumberFormat.UInt8LE, true)
        return pins.i2cReadNumber(ADDR, NumberFormat.UInt8LE)
    }

    /** Look for the EDU:BIT. Call once at power-on, before anything else. */
    export function detect() {
        const b = pins.createBuffer(1)
        b[0] = REG_REVISION
        board = pins.i2cWriteBuffer(ADDR, b, true) == 0 && pins.i2cReadNumber(ADDR, NumberFormat.UInt8LE) != 0
    }

    // ---------------- motors ----------------
    // what we last told each motor and servo (-1000 = unknown), so a
    // rule that runs 50 times a second does not flood the I2C bus,
    // and so everything can be sent again when the power comes back
    const motorNow = [-1000, -1000]
    const servoNow = [-1000, -1000, -1000, -1000]

    /** motor 0 = M1, 1 = M2, speed -255..255 */
    export function motor(m: number, speed: number) {
        speed = clamp(Math.round(speed), -255, 255)
        if (m < 0 || m > 1 || speed == motorNow[m]) return
        motorNow[m] = speed
        wr(REG_M1A + m * 2, speed > 0 ? speed : 0)
        wr(REG_M1A + m * 2 + 1, speed < 0 ? -speed : 0)
    }

    export function speedOf(m: number): number {
        return motorNow[m] == -1000 ? 0 : motorNow[m]
    }

    export function brake() {
        motor(0, 0)
        motor(1, 0)
    }

    // ---------------- servos ----------------
    export function servoCount() { return SERVO_N }

    /** channel 1..3 (REKA:BIT 1..4), angle 0..180 */
    export function servo(channel: number, angle: number) {
        if (channel < 1 || channel > SERVO_N) return
        angle = clamp(Math.round(angle), 0, 180)
        if (servoNow[channel - 1] == angle) return
        servoNow[channel - 1] = angle
        wr(REG_SERVO1 + channel - 1, Math.idiv(angle * 20, 18) + 50)
    }

    export function servosOff() {
        for (let c = 0; c < SERVO_N; c++) {
            servoNow[c] = -1
            wr(REG_SERVO1 + c, 0)
        }
    }

    // ---------------- traffic light ----------------
    export const tl = [0, 0, 0]       // red, yellow, green: 0 off, 1 on
    const TL_PINS = [DigitalPin.P14, DigitalPin.P15, DigitalPin.P16]

    /** REKA:BIT has no traffic light: its RGB pixels show the colour instead
     *  (only the "found you" flash and the remote control lights use this) */
    export function traffic(red: number, yellow: number, green: number) {
        const v = [red, yellow, green]
        for (let i = 0; i < 3; i++) {
            tl[i] = v[i] ? 1 : 0
            if (!reka) pins.digitalWritePin(TL_PINS[i], tl[i])
        }
        if (reka) rgb([red ? (yellow && green ? 0xffffff : 0xff0000) : yellow ? 0xffd000 : green ? 0x00ff00 : 0])
    }

    // ---------------- RGB pixels ----------------
    export let RGB_N = 4              // REKA:BIT: 2
    export const pix = [0, 0, 0, 0]   // 0xRRGGBB per pixel
    export let bright = 25            // out of 255, like the extension
    let rgbPin = DigitalPin.P13       // REKA:BIT: P8

    function showPixels() {
        const buf = pins.createBuffer(RGB_N * 3)
        // EDU:BIT pixels take G R B, REKA:BIT pixels R G B
        const gi = reka ? 1 : 0, ri = reka ? 0 : 1
        for (let i = 0; i < RGB_N; i++) {
            const c = pix[i]
            buf[i * 3 + gi] = Math.idiv(((c >> 8) & 0xff) * bright, 255)
            buf[i * 3 + ri] = Math.idiv(((c >> 16) & 0xff) * bright, 255)
            buf[i * 3 + 2] = Math.idiv((c & 0xff) * bright, 255)
        }
        light.sendWS2812Buffer(buf, rgbPin)
    }

    /** colours for the 4 pixels (repeated if fewer are given) */
    export function rgb(cols: number[]) {
        let same = true
        for (let i = 0; i < RGB_N; i++) {
            const c = cols.length == 0 ? 0 : cols[i % cols.length]
            if (pix[i] != c) same = false
            pix[i] = c
        }
        if (!same) showPixels()
    }

    /** move every colour one pixel along */
    export function rotate() {
        const last = pix[RGB_N - 1]
        for (let i = RGB_N - 1; i > 0; i--) pix[i] = pix[i - 1]
        pix[0] = last
        showPixels()
    }

    export function setBright(b: number) {
        b = clamp(Math.round(b), 0, 255)
        if (b == bright) return
        bright = b
        showPixels()
    }

    // ---------------- sensors ----------------
    // (the REKA:BIT has none of these: its P1, P2 and P8 are left alone)
    export function sound(): number { return reka ? 0 : pins.analogReadPin(AnalogPin.P1) }
    export function knob(): number { return reka ? 0 : pins.analogReadPin(AnalogPin.P2) }
    export function ir(): boolean { return reka ? false : pins.digitalReadPin(DigitalPin.P8) != 0 }

    // ---------------- REKA:BIT ports and pins ----------------
    // pins are numbers 0..16 (only those in tid.PINS are used)
    const DPINS = [DigitalPin.P0, DigitalPin.P1, DigitalPin.P2, DigitalPin.P3, DigitalPin.P4, DigitalPin.P5,
        DigitalPin.P6, DigitalPin.P7, DigitalPin.P8, DigitalPin.P9, DigitalPin.P10, DigitalPin.P11,
        DigitalPin.P12, DigitalPin.P13, DigitalPin.P14, DigitalPin.P15, DigitalPin.P16]
    const APINS = [AnalogPin.P0, AnalogPin.P1, AnalogPin.P2, AnalogPin.P3, AnalogPin.P4, AnalogPin.P5,
        AnalogPin.P6, AnalogPin.P7, AnalogPin.P8, AnalogPin.P9, AnalogPin.P10, AnalogPin.P11,
        AnalogPin.P12, AnalogPin.P13, AnalogPin.P14, AnalogPin.P15, AnalogPin.P16]
    function dpin(n: number): DigitalPin { return DPINS[n] }
    function apin(n: number): AnalogPin { return APINS[n] }

    /** a level 0..1023 (only P0, P1, P2) */
    export function level(n: number): number {
        return tid.ANALOG_PINS.indexOf(n) >= 0 ? pins.analogReadPin(apin(n)) : 0
    }

    export function readPin(n: number): boolean {
        return pins.digitalReadPin(dpin(n)) != 0
    }

    // outputs: what each pin was set to (-1 = not an output), blinking pins
    export const outNow: number[] = []
    const blinkMs: number[] = []
    const blinkAt: number[] = []
    const servoPinNow: number[] = []
    for (let i = 0; i <= 16; i++) { outNow.push(-1); blinkMs.push(0); blinkAt.push(0); servoPinNow.push(-1) }

    /** on/off output; stops any blinking or servo on that pin */
    export function out(n: number, v: number) {
        if (n < 0 || n > 16) return
        blinkMs[n] = 0
        servoPinNow[n] = -1
        v = v ? 1 : 0
        if (outNow[n] == v) return
        outNow[n] = v
        pins.digitalWritePin(dpin(n), v)
    }

    /** flash the pin on and off, every `ms` */
    export function blink(n: number, ms: number) {
        if (n < 0 || n > 16) return
        if (blinkMs[n] == ms) return
        out(n, 1)
        blinkMs[n] = ms
        blinkAt[n] = control.millis() + ms
    }

    /** servo on a pin, angle 0..180 */
    export function servoPin(n: number, angle: number) {
        if (n < 0 || n > 16) return
        angle = clamp(Math.round(angle), 0, 180)
        blinkMs[n] = 0
        outNow[n] = -1
        if (servoPinNow[n] == angle) return
        servoPinNow[n] = angle
        pins.servoWritePin(apin(n), angle)
    }

    /** play the micro:bit sounds on this pin too (-1: speaker only) */
    export function soundPin(n: number) {
        if (n < 0) pins.setAudioPinEnabled(false)
        else {
            pins.setAudioPin(dpin(n))
            pins.setAudioPinEnabled(true)
        }
    }

    /** every output pin off, no blinking, no pin servos */
    export function pinsOff() {
        for (let n = 0; n <= 16; n++) {
            blinkMs[n] = 0
            if (outNow[n] > 0 || servoPinNow[n] >= 0) pins.digitalWritePin(dpin(n), 0)
            if (outNow[n] >= 0 || servoPinNow[n] >= 0) outNow[n] = 0
            servoPinNow[n] = -1
        }
    }

    // ---------------- power switch ----------------
    /** The power switch was turned on again: the coprocessor has
     *  forgotten everything, so send the motors and servos again. */
    function powerBack() {
        for (let m = 0; m < 2; m++) {
            const s = motorNow[m]
            motorNow[m] = -1000
            motor(m, s == -1000 ? 0 : s)
        }
        for (let c = 0; c < SERVO_N; c++) {
            const a = servoNow[c]
            servoNow[c] = -1000
            if (a >= 0) servo(c + 1, a)
            else wr(REG_SERVO1 + c, 0)
        }
    }

    /** everything off, in the way the current board needs */
    export function reset() {
        motorNow[0] = -1000
        motorNow[1] = -1000
        brake()
        servosOff()
        for (let i = 0; i < 4; i++) pix[i] = 0
        traffic(0, 0, 0)
        pix[0] = -1
        rgb([0])
        pinsOff()
        if (reka) soundPin(-1)                // Grove pins are not for sound (buzzer tiles turn it on)
        else {
            soundPin(0)                       // the micro:bit default: sound on P0 too
            pins.setPull(DigitalPin.P8, PinPullMode.PullNone)
        }
        power = board && rd(REG_PWR_STATE) != 0
    }

    export function init() {
        music.setSilenceLevel(0)      // as the EDU:BIT extension does (micro:bit V2)
        reset()
        // blinking outputs
        control.inBackground(function () {
            while (true) {
                const now = control.millis()
                for (let n = 0; n <= 16; n++) {
                    if (blinkMs[n] > 0 && now >= blinkAt[n]) {
                        blinkAt[n] = now + blinkMs[n]
                        outNow[n] = 1 - outNow[n]
                        pins.digitalWritePin(dpin(n), outNow[n])
                    }
                }
                basic.pause(20)
            }
        })
        // watch the power switch
        control.inBackground(function () {
            while (true) {
                if (board) {
                    const on = rd(REG_PWR_STATE) != 0
                    if (on && !power) {
                        basic.pause(100)      // let the coprocessor start
                        powerBack()
                    }
                    power = on
                }
                basic.pause(200)
            }
        })
    }
}
