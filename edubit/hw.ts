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
// ============================================================

namespace hw {
    const ADDR = 0x08
    const REG_REVISION = 0
    const REG_SERVO1 = 1
    const REG_M1A = 4
    const REG_PWR_STATE = 12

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
        power = board && rd(REG_PWR_STATE) != 0
    }

    // ---------------- motors ----------------
    // what we last told each motor and servo (-1000 = unknown), so a
    // rule that runs 50 times a second does not flood the I2C bus,
    // and so everything can be sent again when the power comes back
    const motorNow = [-1000, -1000]
    const servoNow = [-1000, -1000, -1000]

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
    /** channel 1..3, angle 0..180 */
    export function servo(channel: number, angle: number) {
        if (channel < 1 || channel > 3) return
        angle = clamp(Math.round(angle), 0, 180)
        if (servoNow[channel - 1] == angle) return
        servoNow[channel - 1] = angle
        wr(REG_SERVO1 + channel - 1, Math.idiv(angle * 20, 18) + 50)
    }

    export function servosOff() {
        for (let c = 0; c < 3; c++) {
            servoNow[c] = -1
            wr(REG_SERVO1 + c, 0)
        }
    }

    // ---------------- traffic light ----------------
    export const tl = [0, 0, 0]       // red, yellow, green: 0 off, 1 on
    const TL_PINS = [DigitalPin.P14, DigitalPin.P15, DigitalPin.P16]

    export function traffic(red: number, yellow: number, green: number) {
        const v = [red, yellow, green]
        for (let i = 0; i < 3; i++) {
            tl[i] = v[i] ? 1 : 0
            pins.digitalWritePin(TL_PINS[i], tl[i])
        }
    }

    // ---------------- RGB pixels ----------------
    export const RGB_N = 4
    export const pix = [0, 0, 0, 0]   // 0xRRGGBB per pixel
    export let bright = 25            // out of 255, like the extension
    const rgbBuf = pins.createBuffer(RGB_N * 3)

    function showPixels() {
        for (let i = 0; i < RGB_N; i++) {
            const c = pix[i]
            rgbBuf[i * 3] = Math.idiv(((c >> 8) & 0xff) * bright, 255)        // G
            rgbBuf[i * 3 + 1] = Math.idiv(((c >> 16) & 0xff) * bright, 255)  // R
            rgbBuf[i * 3 + 2] = Math.idiv((c & 0xff) * bright, 255)          // B
        }
        light.sendWS2812Buffer(rgbBuf, DigitalPin.P13)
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
    export function sound(): number { return pins.analogReadPin(AnalogPin.P1) }
    export function knob(): number { return pins.analogReadPin(AnalogPin.P2) }
    export function ir(): boolean { return pins.digitalReadPin(DigitalPin.P8) != 0 }

    // ---------------- power switch ----------------
    /** The power switch was turned on again: the coprocessor has
     *  forgotten everything, so send the motors and servos again. */
    function powerBack() {
        for (let m = 0; m < 2; m++) {
            const s = motorNow[m]
            motorNow[m] = -1000
            motor(m, s == -1000 ? 0 : s)
        }
        for (let c = 0; c < 3; c++) {
            const a = servoNow[c]
            servoNow[c] = -1000
            if (a >= 0) servo(c + 1, a)
            else wr(REG_SERVO1 + c, 0)
        }
    }

    export function init() {
        music.setSilenceLevel(0)      // as the EDU:BIT extension does (micro:bit V2)
        motorNow[0] = -1000
        motorNow[1] = -1000
        brake()
        servosOff()
        traffic(0, 0, 0)
        pix[0] = -1
        rgb([0])
        pins.setPull(DigitalPin.P8, PinPullMode.PullNone)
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
