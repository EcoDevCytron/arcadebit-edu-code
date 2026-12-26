// End-to-end radio protocol test: editor link.ts  <->  EDU:BIT main.ts + engine.ts
// over a simulated radio that can drop or corrupt packets.
// Usage: node test_radio.js <ArcadeBit_EduCode dir> <typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(require("path").resolve(process.argv[3]))

const nodeSlice = Buffer.prototype.slice
function mkBuf(n) {
    const b = Buffer.alloc(n)
    b.getNumber = function (f, o) {
        switch (f) { case 1: return this.readInt8(o); case 2: return this.readUInt8(o); case 4: return this.readUInt16LE(o); case 5: return this.readInt32LE(o); case 6: return this.readUInt32LE(o) }
        throw new Error("fmt " + f)
    }
    b.setNumber = function (f, o, v) {
        switch (f) { case 1: this.writeInt8(v, o); return; case 2: this.writeUInt8(v & 255, o); return; case 4: this.writeUInt16LE(v & 0xffff, o); return; case 5: this.writeInt32LE(v | 0, o); return; case 6: this.writeUInt32LE(v >>> 0, o); return }
        throw new Error("fmt " + f)
    }
    b.slice = function (s, len) {
        if (len === undefined) len = this.length - s
        const r = mkBuf(Math.max(0, Math.min(len, this.length - s)))
        nodeSlice.call(this, s, s + r.length).copy(r); return r
    }
    b.write = function (off, src) { src.copy(this, off) }
    return b
}
function cloneBuf(b) { const c = mkBuf(b.length); b.copy(c); return c }
Array.prototype.removeAt = function (i) { return this.splice(i, 1)[0] }
Array.prototype.insertAt = function (i, v) { this.splice(i, 0, v) }
Array.prototype.removeElement = function (v) { const i = this.indexOf(v); if (i >= 0) this.splice(i, 1); return i >= 0 }
Math.idiv = (a, b) => (a / b) | 0
Math.randomRange = (a, b) => a

let clock = 0
// ---------------- simulated radio ----------------
const bus = { nodes: [], loss: 0, corrupt: 0, sent: 0, dropped: 0, seed: 1 }
function rnd() { bus.seed = (bus.seed * 1103515245 + 12345) & 0x7fffffff; return bus.seed / 0x7fffffff }
function makeRadio(serial) {
    const node = { serial, handler: null, numHandler: null, last: null, group: -1 }
    bus.nodes.push(node)
    return {
        node,
        setGroup(g) { node.group = g }, setTransmitPower() { }, setTransmitSerialNumber() { },
        onReceivedBuffer(h) { node.handler = h }, onReceivedNumber(h) { node.numHandler = h },
        receivedPacket(p) { return p == 1 ? node.last.serial : p == 2 ? node.last.rssi : 0 },
        sendNumber(n) { },
        sendBuffer(buf) {
            bus.sent++
            const payload = cloneBuf(buf.slice(0, Math.min(buf.length, 19)))  // 19-byte limit
            for (const other of bus.nodes) {
                if (other === node || other.group != node.group || !other.handler) continue
                if (rnd() < bus.loss) { bus.dropped++; continue }
                const p = cloneBuf(payload)
                if (p[0] == 17 && rnd() < bus.corrupt) p[p.length - 1] ^= 0x5a   // damage a chunk byte
                const prev = other.last
                other.last = { serial, rssi: -48 }
                other.handler(p)
                other.last = prev || other.last
            }
        }
    }
}

function context(extra) {
    const ctx = Object.assign({
        console, Math, Buffer, String, JSON,
        NumberFormat: { Int8LE: 1, UInt8LE: 2, UInt16LE: 4, Int32LE: 5, UInt32LE: 6 },
        RadioPacketProperty: { SignalStrength: 2, Time: 0, SerialNumber: 1 },
        pause(ms) { clock += ms }
    }, extra)
    vm.createContext(ctx)
    return ctx
}
function load(ctx, rel, fixup) {
    let src = fs.readFileSync(path.join(root, rel), "utf8")
    if (fixup) src = fixup(src)
    vm.runInContext(ts.transpile(src, { target: ts.ScriptTarget.ES2017 }), ctx, { filename: rel })
}

// ---------------- the ARCADE:BIT side ----------------
const aRadio = makeRadio(1111)
const arcade = context({
    radio: aRadio,
    settings: { m: {}, exists(k) { return k in this.m }, readNumber(k) { return this.m[k] }, readString(k) { return this.m[k] }, writeNumber(k, v) { this.m[k] = v }, writeString(k, v) { this.m[k] = v } },
    control: { createBuffer: mkBuf, millis: () => clock, deviceSerialNumber: () => 1111 }
})
load(arcade, "shared/ids.ts"); load(arcade, "editor/models.ts"); load(arcade, "editor/tiles.ts"); load(arcade, "editor/program.ts"); load(arcade, "editor/link.ts")
vm.runInContext("this.FoundDevice = FoundDevice; this.Program = Program; this.ERule = ERule", arcade)

// ---------------- EDU:BIT side(s) ----------------
// MakeCode hex`...` buffer literal
function hexTag(strs) { const h = strs.raw.join("").replace(/\s/g, ""); const b = mkBuf(h.length / 2); for (let i = 0; i < b.length; i++) b[i] = parseInt(h.substr(i * 2, 2), 16); return b }
function makeEdu(serial, name, board, fixMain) {
    const r = makeRadio(serial)
    const hw = {
        board: false, power: board, m: [0, 0], tl: [0, 0, 0], pix: [0, 0, 0, 0], bright: 25, servoLog: [], knobV: 512, irV: false, soundV: 0,
        detect() { this.board = board }, init() { },
        motor(i, s) { this.m[i] = s }, brake() { this.m = [0, 0] }, speedOf(i) { return this.m[i] },
        servo(c, a) { this.servoLog.push([c, a]) }, servosOff() { },
        traffic(a, b, c) { this.tl[0] = a; this.tl[1] = b; this.tl[2] = c },
        rgb(cols) { for (let i = 0; i < 4; i++) this.pix[i] = cols.length ? cols[i % cols.length] : 0 }, rotate() { }, setBright(b) { this.bright = b },
        sound() { return this.soundV }, knob() { return this.knobV }, ir() { return this.irV },
        reka: false, resets: 0, outNow: [],
        setKind(k) { const r = k == 1; if (r == this.reka) return false; this.reka = r; return true },
        reset() { this.resets++ }, pinsOff() { }, servoCount() { return this.reka ? 4 : 3 },
        level(n) { return n == 2 ? 700 : 0 }, readPin(n) { return n == 1 }
    }
    const noop = () => { }
    const edu = context({
        radio: r, hw,
        settings: { m: {}, exists(k) { return k in this.m }, readBuffer(k) { return this.m[k] }, writeBuffer(k, v) { this.m[k] = v },
            readNumber(k) { return this.m[k] }, writeNumber(k, v) { this.m[k] = v } },
        hex: hexTag,
        control: { createBuffer: mkBuf, millis: () => clock, deviceSerialNumber: () => serial, deviceName: () => name,
            runInParallel: f => f(), inBackground: noop, waitMicros: noop },
        pins: { createBuffer: mkBuf },
        basic: { pause(ms) { clock += ms }, showString: noop, showNumber: noop, clearScreen: noop },
        led: { plot: noop, unplot: noop },
        input: { onButtonPressed: noop, onLogoEvent: noop, onGesture: noop, lightLevel: () => 100 },
        music: { setVolume: noop, playTone: noop },
        soundExpression: new Proxy({}, { get: () => ({ playUntilDone: noop }) }),
        Button: {}, TouchButtonEvent: {}, Gesture: {}
    })
    load(edu, "shared/ids.ts"); load(edu, "edubit/engine.ts")
    load(edu, "edubit/main.ts", s => (fixMain ? fixMain(s) : s) + "\nthis.__state = () => state; this.__ctl = () => controller; this.__code = () => pairCode; this.__trusted = () => trusted; this.__pairing = () => pairing();")
    return { ctx: edu, hw, radio: r }
}
const E1 = makeEdu(777, "zuvov", true)      // an EDU:BIT
const E2 = makeEdu(888, "gatep", false)     // a micro:bit with no EDU:BIT board

let fails = 0
function check(c, m) { if (!c) { fails++; console.log("FAIL: " + m) } else console.log("ok   " + m) }
const link = arcade.link, zproto = arcade.zproto, tid = arcade.tid

link.init()
check(aRadio.node.group == 148 && E1.radio.node.group == 148, "EDU:CODE has its own radio group (148, not ROBOT:CODE's 147)")
// 1. discovery
link.discover()
check(link.found.length == 2, "discover finds both (" + link.found.map(f => f.name).join(",") + ")")
const z = link.found.find(f => f.name == "zuvov")
check(z && z.serial == 777 && z.rssi == 48 && z.state == zproto.ST_IDLE, "HELLO carries name, serial, rssi, state")
check(z.board == zproto.BOARD_EDUBIT && link.found.find(f => f.name == "gatep").board == zproto.BOARD_NONE, "HELLO says whether the EDU:BIT board is there")
check(arcade.models.boardName(z.board) == "EDU:BIT" && arcade.models.boardName(0) == "no board?", "pair list shows the board")

// 1b. pairing with a passcode
link.pair(z)            // remembered from before, but the EDU:BIT has never seen our passcode
check(!link.sendProgram(arcade.samples.make(0).serialize(true)) && link.lastError == link.PAIR_AGAIN && link.needPair,
    "EDU:BIT refuses an ARCADE:BIT that has not typed its passcode: " + link.lastError)
check(!E1.ctx.engine.hasProgram(), "... and loads nothing")
link.drive(80, 80, 0)
check(E1.hw.m[0] == 0, "... and does not run motors for it")
check(link.sendPasscode(777, [1, 2, 3, 4]) == zproto.PR_EXPIRED, "a code before asking for one: expired")
check(link.askPasscode(777), "EDU:BIT answers: passcode is on its LEDs")
check(E1.ctx.__pairing() && E1.ctx.__code().length == 4, "EDU:BIT shows a 4-digit code (" + E1.ctx.__code().join("") + ")")
check(!E2.ctx.__pairing(), "the other one shows nothing")
const code = E1.ctx.__code().slice()
const wrong = code.map(d => (d + 1) % 10)
check(link.sendPasscode(777, wrong) == zproto.PR_WRONG, "wrong code: try again")
check(link.askPasscode(777) && JSON.stringify(E1.ctx.__code()) == JSON.stringify(code), "asking again keeps the same code")
check(link.sendPasscode(888, code) == zproto.PR_EXPIRED, "the code is only for the one it was shown on")
check(link.sendPasscode(777, code) == zproto.PR_OK, "right code: paired")
check(!E1.ctx.__pairing() && E1.ctx.__trusted().indexOf(1111) >= 0, "EDU:BIT trusts this ARCADE:BIT, stops showing the code")
check(E1.ctx.settings.m.trust && E1.ctx.settings.m.trust.length == 4, "trust list kept in flash")
check(link.sendPasscode(777, code) == zproto.PR_OK, "the same code again (our OK got lost) is still OK")
link.pair(z)
check(!link.needPair, "pair() clears the pair-again warning")
check(arcade.settings.m.edu == 777 && arcade.settings.m.eduName == "zuvov", "ARCADE:BIT remembers the EDU:BIT")
// too many wrong tries
check(link.askPasscode(888), "ask number 2 for a code")
let res = -9
for (let i = 0; i < zproto.PAIR_TRIES; i++) res = link.sendPasscode(888, E2.ctx.__code().map(d => (d + 5) % 10))
check(res == zproto.PR_LOCKED && !E2.ctx.__pairing(), "5 wrong tries: locked, code gone")
check(link.sendPasscode(888, [0, 0, 0, 0]) == zproto.PR_EXPIRED, "after that it wants a new request")
check(link.askPasscode(888), "ask again")
clock += zproto.PAIR_MS + 10
check(!E2.ctx.__pairing() && link.sendPasscode(888, E2.ctx.__code()) == zproto.PR_EXPIRED, "a code is good for 1 minute")
bus.loss = 0.4
check(link.askPasscode(888) && link.sendPasscode(888, E2.ctx.__code()) == zproto.PR_OK, "pairing works with 40% packet loss")
bus.loss = 0

// 2. send the EDU:BIT demo
let img = arcade.samples.make(0).serialize(true)
check(link.sendProgram(img), "send the demo program (" + img.length + " bytes): " + link.lastError)
check(E1.ctx.engine.pages.length == 5 && E1.ctx.engine.pages[0].length == 11, "EDU:BIT loaded 5 pages, page 1 has 11 rules")
check(E1.ctx.__state() == zproto.ST_RUNNING, "it runs the program right away")
check(E1.ctx.settings.m.prog && E1.ctx.settings.m.prog.length == img.length, "it saved the program to flash")
check(!E2.ctx.engine.hasProgram(), "the other one ignored it")
E1.ctx.engine.tick()
check(E1.hw.tl.join() == "0,1,0" && E1.hw.m.join() == "0,0", "demo page 1: yellow light, motors stopped")

// 2b. "my number" tiles over the radio
{
    const V = tid.withValue
    const p = new arcade.Program()
    p.pages[0].push(new arcade.ERule([], [tid.A_FORWARD, V(tid.M_POWER, 40)], 0))
    const im = p.serialize(true)
    check(link.sendProgram(im), "program with my-number tiles arrives: " + link.lastError)
    E1.ctx.engine.tick()
    check(E1.hw.m[0] == 102 && E1.hw.m[1] == 102, "both motors at power 40% (" + E1.hw.m + ")")
    const big = new arcade.Program()
    for (let pg = 0; pg < 5; pg++) for (let j = 0; j < 12; j++)
        big.pages[pg].push(new arcade.ERule([tid.S_TIMER, V(tid.M_TIME, 250), tid.M_T_5S],
            [tid.A_FORWARD, V(tid.M_POWER, 100), V(tid.M_TIME, 250), tid.M_T_1S, tid.M_T_1S], 0))
    const bim = big.serialize(true)
    const H = require(path.resolve(root, "tools/hexpatch.js"))
    check(bim.length <= H.CAPACITY, "biggest number program " + bim.length + " B fits the " + H.CAPACITY + " B slot")
    bus.loss = 0.3
    check(link.sendProgram(bim), "and goes over a lossy radio: " + link.lastError)
    bus.loss = 0
    const last = E1.ctx.engine.pages[4][11]
    check(last.mods.length == 4 && E1.ctx.engine.durationOf(last.mods) == 27000 && E1.ctx.engine.durationOf(last.filters) == 30000, "every number intact")
}

// 3. lossy radio, largest program
bus.loss = 0.3
const big = new arcade.Program()
for (let pg = 0; pg < 5; pg++) for (let j = 0; j < 12; j++)
    big.pages[pg].push(new arcade.ERule([tid.S_TIMER, tid.M_T_5S, tid.M_T_1S], [tid.A_FORWARD, tid.M_SPEED_5, tid.M_T_1S, tid.M_T_1S, tid.M_T_QUARTER], 0))
img = big.serialize(true)
const before = bus.sent
check(link.sendProgram(img), "send biggest program (" + img.length + " B) with 30% packet loss: " + link.lastError)
console.log("     packets sent " + (bus.sent - before) + ", dropped so far " + bus.dropped)
check(E1.ctx.engine.pages[4].length == 12 && E1.ctx.engine.pages[4][11].mods.length == 4, "every rule intact")
bus.loss = 0

// 4. corrupted chunks are caught by the checksum
bus.corrupt = 1
check(!link.sendProgram(arcade.samples.make(1).serialize(true)) && link.lastError == "Program arrived damaged", "damaged transfer is rejected: " + link.lastError)
check(E1.ctx.engine.pages[4].length == 12, "EDU:BIT kept its previous program")
bus.corrupt = 0

// 4b. a ROBOT:CODE program is refused
{
    const rc = arcade.samples.make(1).serialize(true)
    rc[0] = 0x5a
    check(!link.sendProgram(rc) && link.lastError == "Program arrived damaged" && E1.ctx.engine.pages[4].length == 12, "a ROBOT:CODE image is not loaded")
}

// 5. remote control, ARCADE:BIT buttons, stop, run
link.drive(60, -40, zproto.DF_LIGHTS)
check(E1.hw.m[0] == 120 && E1.hw.m[1] == -80 && E1.hw.tl.join() == "1,1,1", "remote: M1/M2 x2 and traffic lights on")
check(E1.ctx.__state() == zproto.ST_DRIVING, "EDU:BIT is in remote mode")
check(E2.hw.m[0] == 0, "the other one did not move")
link.drive(0, 0, 0)
check(E1.hw.tl.join() == "0,0,0", "lights off again")
link.stop()
check(E1.ctx.__state() == zproto.ST_STOPPED, "stop")
link.run()
check(E1.ctx.__state() == zproto.ST_RUNNING, "run")
link.remote(tid.F_R_A)
check(E1.ctx.engine.evRemote == tid.F_R_A, "remote button reaches the program")

// 6. STATUS: sensors to the Run screen
{
    E1.hw.knobV = 1023; E1.hw.irV = true
    const st = arcade.link
    // the status loop is a background fiber: run its body once by hand
    const s = E1.ctx
    // (the body of main.ts's status loop, taken from the source so they cannot drift apart)
    const src = fs.readFileSync(path.join(root, "edubit/main.ts"), "utf8")
    const body = src.match(/(const s = header\(zproto\.STATUS[\s\S]*?send\(s\))/)
    check(!!body, "main.ts has the STATUS block")
    const sendStatus = () => vm.runInContext("{" + body[1] + "}", s)
    sendStatus()
    check(st.connected() && st.stKnob == 255 && (st.stFlags & zproto.SF_IR) && (st.stFlags & zproto.SF_POWER) && (st.stFlags & zproto.SF_BOARD), "STATUS brings knob, IR, power and board: " + st.stKnob + " flags " + st.stFlags)
    check(st.stKind == tid.BOARD_EDUBIT_K && st.stLevelPin == 255, "STATUS: EDU:BIT program, no level sensor")
    E1.hw.knobV = 512; E1.hw.irV = false
    // a REKA:BIT program: the EDU:BIT side switches its board map, STATUS shows the ports
    arcade.models.board = tid.BOARD_REKABIT_K
    const rimg = arcade.samples.make(7).serialize(true)
    const rb = E1.hw.resets
    check(link.sendProgram(rimg), "REKA:BIT program sent")
    check(E1.hw.reka && E1.hw.resets == rb + 1 && s.engine.kind == tid.BOARD_REKABIT_K, "the board switches to the REKA:BIT map")
    s.engine.tick()
    sendStatus()
    check(st.stKind == tid.BOARD_REKABIT_K && st.stLevelPin == 2 && st.stLevel == 700 >> 2, "STATUS: soil level on P2: " + st.stLevelPin + " " + st.stLevel)
    arcade.models.board = tid.BOARD_EDUBIT_K
    check(link.sendProgram(arcade.samples.make(8 - 8).serialize(true)) && !E1.hw.reka, "an EDU:BIT program switches back")
    E1.hw.knobV = 512; E1.hw.irV = false
}

// 7. a hex saved to the laptop carries a program: the EDU:BIT starts with it
{
    const H = require(path.resolve(root, "tools/hexpatch.js"))
    const prog = Array.from(arcade.samples.make(3).serialize(true))
    const fix = src => src.replace(/(const EMBED = hex`45434f4445505247d31a6e902cb741f8)([0-9a-f]+)`/, (all, head, zeros) => {
        const sum = H.checksumOf(prog)
        const bytes = [prog.length & 255, prog.length >> 8, sum & 255, sum >> 8].concat(prog)
        let hx = bytes.map(b => (b < 16 ? "0" : "") + b.toString(16)).join("")
        return head + hx + zeros.slice(hx.length) + "`"
    })
    check(fix(fs.readFileSync(path.join(root, "edubit/main.ts"), "utf8")) != fs.readFileSync(path.join(root, "edubit/main.ts"), "utf8"), "main.ts has the program slot with the save page's marker")
    const E3 = makeEdu(999, "bebop", true, fix)
    check(E3.ctx.engine.hasProgram() && E3.ctx.engine.pages[0].length == 7, "EDU:BIT flashed with a saved hex starts with that program")
    check(E3.ctx.settings.m.prog && E3.ctx.settings.m.prog.length == prog.length, "built-in program copied to flash")
    check(E3.ctx.__state() == zproto.ST_STOPPED, "ready: press A to run")
}

// 8. out of range
bus.loss = 1
const t0 = clock
check(!link.sendProgram(img) && link.lastError == "EDU:BIT is not answering", "nobody there -> clear error after " + (clock - t0) + " ms")
bus.loss = 0

console.log(fails == 0 ? "ALL RADIO TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
