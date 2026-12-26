// Hardware-layer test: runs the real edubit/hw.ts against a fake I2C bus and fake pins
// and checks the exact bytes / pin values the EDU:BIT would get (pxt-edubit v1.11.0).
// Usage: node test_hw.js <ArcadeBit_EduCode dir> <path to typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(path.resolve(process.argv[3]))

Math.idiv = (a, b) => (a / b) | 0
let fails = 0
function check(c, m) { if (!c) { fails++; console.log("FAIL: " + m) } else console.log("ok   " + m) }

function mkBuf(n) {
    const b = Buffer.alloc(n)
    b.getNumber = function (f, o) { return this.readUInt8(o) }
    b.setNumber = function (f, o, v) { this.writeUInt8(v & 255, o) }
    return b
}
const P = {}
for (let i = 0; i <= 20; i++) P["P" + i] = "P" + i

/** present: does the coprocessor answer; regs: what it reads back */
function makeEdu(present, regs) {
    const log = { i2c: [], dig: [], ws: [], fibers: [], servo: [], audio: [], analog: [] }
    let lastReg = -1
    const ctx = {
        console, Math, Buffer, String,
        DigitalPin: P, AnalogPin: P, PinPullMode: { PullNone: 0 },
        NumberFormat: { UInt8LE: 2 },
        control: { inBackground(f) { log.fibers.push(f) } },
        basic: { pause() { } },
        music: { silence: -1, setSilenceLevel(v) { this.silence = v } },
        light: { sendWS2812Buffer(buf, pin) { log.ws.push([pin, Array.from(buf)]) } },
        pins: {
            createBuffer: mkBuf,
            i2cWriteBuffer(addr, buf) {
                if (!present || addr != 0x08) return -1010           // NACK
                if (buf.length == 1) lastReg = buf[0]
                else log.i2c.push(Array.from(buf))
                return 0
            },
            i2cWriteNumber(addr, v) { if (present && addr == 0x08) lastReg = v },
            i2cReadNumber(addr) { return present && addr == 0x08 ? (regs[lastReg] || 0) : 0 },
            digitalWritePin(p, v) { log.dig.push([p, v]) },
            digitalReadPin(p) { return p == "P8" ? ctx.__ir : p == "P13" ? 1 : 0 },
            analogReadPin(p) { log.analog.push(p); return p == "P1" ? 300 : p == "P2" ? 900 : -1 },
            setPull() { },
            servoWritePin(p, a) { log.servo.push([p, a]) },
            setAudioPin(p) { log.audio.push(p) },
            setAudioPinEnabled(on) { log.audio.push(on) }
        },
        __ir: 0
    }
    vm.createContext(ctx)
    for (const f of ["shared/ids.ts", "edubit/hw.ts"]) {
        const js = ts.transpile(fs.readFileSync(path.join(root, f), "utf8"), { target: ts.ScriptTarget.ES2017 })
        vm.runInContext(js, ctx, { filename: f })
    }
    return { hw: ctx.hw, log, ctx, regs }
}
const clear = log => { log.i2c.length = 0; log.dig.length = 0; log.ws.length = 0; log.servo.length = 0; log.audio.length = 0; log.analog.length = 0 }
const regMap = log => { const m = {}; log.i2c.forEach(e => m[e[0]] = e[1]); return m }

// ---------- an EDU:BIT with its power on ----------
{
    const { hw, log, ctx, regs } = makeEdu(true, { 0: 3, 12: 1 })
    hw.detect()
    hw.init()
    check(hw.board && hw.power, "EDU:BIT found (REVISION 3) and power on")
    check(ctx.music.silence == 0, "silence level 0, as the extension")
    const r0 = regMap(log)
    check(r0[4] == 0 && r0[5] == 0 && r0[6] == 0 && r0[7] == 0, "init brakes M1 and M2")
    check(r0[1] == 0 && r0[2] == 0 && r0[3] == 0, "init switches servos S1-S3 off")
    check(JSON.stringify(log.dig) == '[["P14",0],["P15",0],["P16",0]]', "init: traffic lights off")
    check(log.ws.length == 1 && log.ws[0][0] == "P13" && log.ws[0][1].every(v => v == 0) && log.ws[0][1].length == 12, "init: 4 RGB pixels off on P13")

    clear(log); hw.motor(0, 200); hw.motor(1, -100)
    let r = regMap(log)
    check(r[4] == 200 && r[5] == 0 && r[6] == 0 && r[7] == 100, "motors: M1A=200 M1B=0, M2A=0 M2B=100 (pxt-edubit)")
    clear(log); hw.motor(0, 200)
    check(log.i2c.length == 0, "same speed again: no I2C traffic")
    clear(log); hw.motor(0, 999); r = regMap(log)
    check(r[4] == 255, "speed is limited to 255")
    clear(log); hw.brake(); r = regMap(log)
    check(r[4] == 0 && r[5] == 0 && r[6] == 0 && r[7] == 0, "brake: all 4 registers 0")

    clear(log); hw.servo(1, 90); hw.servo(3, 0); hw.servo(2, 180)
    check(JSON.stringify(log.i2c) == "[[1,150],[3,50],[2,250]]", "servos: angle*20/18+50 (90->150, 0->50, 180->250)")
    clear(log); hw.servo(4, 90)
    check(log.i2c.length == 0, "there is no servo S4")

    clear(log); hw.traffic(1, 0, 1)
    check(JSON.stringify(log.dig) == '[["P14",1],["P15",0],["P16",1]]' && hw.tl.join() == "1,0,1", "traffic light: red P14, yellow P15, green P16")

    clear(log); hw.rgb([0xff0000, 0x00ff00])
    const ws = log.ws[0][1]
    check(log.ws.length == 1 && ws[0] == 0 && ws[1] == 25 && ws[3] == 25 && ws[4] == 0 && ws[7] == 25, "RGB: G R B order, brightness 25, colours repeat: " + ws)
    clear(log); hw.rgb([0xff0000, 0x00ff00])
    check(log.ws.length == 0, "same colours again: not sent")
    clear(log); hw.rotate()
    check(hw.pix[0] == 0x00ff00 && hw.pix[1] == 0xff0000 && log.ws.length == 1, "rotate moves every colour one pixel along")
    clear(log); hw.setBright(255)
    check(log.ws.length == 1 && Math.max(...log.ws[0][1]) == 255, "brightness 255")

    check(hw.sound() == 300 && hw.knob() == 900, "Sound Bit on P1, Potentio Bit on P2")
    ctx.__ir = 1
    check(hw.ir(), "IR Bit on P8: 1 = something in front")

    // the power switch goes off and on: the coprocessor forgot everything
    hw.motor(0, 120); hw.servo(2, 45)
    const watch = log.fibers[1]
    check(log.fibers.length == 2, "background fibers: blinking outputs and the power switch")
    // run one pass of the watcher loop by making basic.pause throw after it
    const step = () => { ctx.basic.pause = (ms) => { if (ms == 200) throw "next" }; try { watch() } catch (e) { if (e != "next") throw e } }
    regs[12] = 0; step()
    check(!hw.power, "power switch off seen")
    clear(log); regs[12] = 1; step()
    r = regMap(log)
    check(hw.power && r[4] == 120 && r[5] == 0 && r[6] == 0 && r[7] == 0 && r[2] == 100 && r[1] == 150 && r[3] == 50,
        "power back on: motors and servos are sent again " + JSON.stringify(log.i2c))
    clear(log); step()
    check(log.i2c.length == 0, "power stays on: nothing sent")
}

// ---------- a REKA:BIT with its power on (pxt-rekabit) ----------
{
    const { hw, log, ctx, regs } = makeEdu(true, { 0: 2, 13: 1 })
    hw.detect()
    check(hw.setKind(1) && !hw.setKind(1), "switch to the REKA:BIT map (once)")
    hw.init()
    check(hw.board && hw.power, "REKA:BIT found and its power on (register 13)")
    const r0 = regMap(log)
    check(r0[5] == 0 && r0[6] == 0 && r0[7] == 0 && r0[8] == 0, "init brakes M1 (5/6) and M2 (7/8)")
    check(r0[1] == 0 && r0[2] == 0 && r0[3] == 0 && r0[4] == 0, "init switches servos S1-S4 off")
    check(!log.dig.some(d => d[0] == "P14" || d[0] == "P15" || d[0] == "P16"), "no traffic light pins written (they are Grove ports)")
    check(log.ws.length >= 1 && log.ws.every(w => w[0] == "P8" && w[1].length == 6), "RGB: 2 pixels on P8")
    check(log.audio.join() == "false", "micro:bit sounds stay off the Grove pins")
    clear(log); hw.motor(0, 200); hw.motor(1, -100)
    check(JSON.stringify(log.i2c) == "[[5,200],[6,0],[7,0],[8,100]]", "motors: M1A=5 M1B=6, M2A=7 M2B=8: " + JSON.stringify(log.i2c))
    clear(log); hw.servo(4, 90)
    check(JSON.stringify(log.i2c) == "[[4,150]]", "servo S4 on register 4")
    clear(log); hw.rgb([0xff0000, 0x0000ff])
    check(JSON.stringify(log.ws[0][1]) == "[25,0,0,0,0,25]", "RGB: R G B order: " + JSON.stringify(log.ws[0][1]))
    clear(log); hw.traffic(0, 0, 1)
    check(log.dig.length == 0 && hw.pix[0] == 0x00ff00, "traffic(): the RGB pixels show green instead")
    clear(log)
    check(hw.sound() == 0 && hw.knob() == 0 && !hw.ir() && log.analog.length == 0, "no sound / knob / IR reads: P1, P2, P8 are left alone")
    check(hw.level(2) == 900 && log.analog.join() == "P2" && hw.level(13) == 0, "level: analog read on P2, none on P13")
    check(hw.readPin(13) && !hw.readPin(1), "on/off sensor reads a pin")
    clear(log); hw.out(13, 1); hw.out(13, 1)
    check(JSON.stringify(log.dig) == '[["P13",1]]', "output P13 on (once)")
    clear(log); hw.servoPin(15, 90); hw.servoPin(15, 90)
    check(JSON.stringify(log.servo) == '[["P15",90]]', "servo on P15 (once)")
    clear(log); hw.soundPin(15); hw.soundPin(-1)
    check(log.audio.join() == "P15,true,false", "buzzer on P15, then off the pin again")
    // blinking
    let t = 0; ctx.control.millis = () => t
    clear(log); hw.blink(13, 500)
    const blinkFiber = log.fibers[0]
    const stepBlink = () => { ctx.basic.pause = (ms) => { throw "next" }; try { blinkFiber() } catch (e) { if (e != "next") throw e } }
    t = 499; stepBlink()
    t = 500; stepBlink()
    t = 1000; stepBlink()
    check(JSON.stringify(log.dig) == '[["P13",0],["P13",1]]', "blink: P13 off and on every 0.5 s: " + JSON.stringify(log.dig))
    clear(log); hw.pinsOff()
    check(JSON.stringify(log.dig) == '[["P13",0]]' || JSON.stringify(log.dig) == '[["P13",0],["P15",0]]', "all outputs off: " + JSON.stringify(log.dig))
    // power watcher reads register 13
    hw.motor(0, 120)
    const watch = log.fibers[1]
    const step = () => { ctx.basic.pause = (ms) => { if (ms == 200) throw "next" }; try { watch() } catch (e) { if (e != "next") throw e } }
    regs[13] = 0; step()
    check(!hw.power, "REKA:BIT power off seen")
    clear(log); regs[13] = 1; step()
    const r = regMap(log)
    check(hw.power && r[5] == 120 && r[6] == 0, "REKA:BIT power back: motors sent again")
    check(hw.setKind(0) && !hw.reka, "back to the EDU:BIT map")
}

// ---------- a micro:bit with no EDU:BIT ----------
{
    const { hw, log } = makeEdu(false, {})
    hw.detect()
    check(!hw.board && !hw.power, "no coprocessor: board not found")
    hw.init(); clear(log)
    hw.motor(0, 200); hw.servo(1, 90)
    check(log.i2c.length == 0, "no I2C writes without the board")
    hw.traffic(1, 1, 1)
    check(log.dig.length == 3, "pins still work (LEDs plugged straight into the micro:bit)")
}
// ---------- a coprocessor that reads REVISION 0 (as the demo checks) ----------
{
    const { hw } = makeEdu(true, { 0: 0, 12: 1 })
    hw.detect()
    check(!hw.board, "REVISION 0 = no working coprocessor")
}

console.log(fails == 0 ? "ALL HW TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
