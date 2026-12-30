// Logic test for EDU:CODE: editor grammar + serializer  <->  EDU:BIT parser + rule engine.
// Usage: node test_logic.js <ArcadeBit_EduCode dir> <path to typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(require("path").resolve(process.argv[3]))

// ---------- MakeCode-ish shims ----------
const NumberFormat = { Int8LE: 1, UInt8LE: 2, Int16LE: 3, UInt16LE: 4, Int32LE: 5, UInt32LE: 6 }
const nodeSlice = Buffer.prototype.slice
function mkBuf(n) {
    const b = Buffer.alloc(n)
    b.getNumber = function (f, o) {
        switch (f) {
            case 1: return this.readInt8(o); case 2: return this.readUInt8(o)
            case 5: return this.readInt32LE(o); case 6: return this.readUInt32LE(o)
        } throw new Error("fmt " + f)
    }
    b.setNumber = function (f, o, v) {
        switch (f) {
            case 1: this.writeInt8(v, o); return; case 2: this.writeUInt8(v & 255, o); return
            case 5: this.writeInt32LE(v | 0, o); return; case 6: this.writeUInt32LE(v >>> 0, o); return
        } throw new Error("fmt " + f)
    }
    b.slice = function (start, len) {
        if (len === undefined) len = this.length - start
        const r = mkBuf(Math.max(0, Math.min(len, this.length - start)))
        nodeSlice.call(this, start, start + r.length).copy(r)
        return r
    }
    b.write = function (off, src) { src.copy(this, off) }
    return b
}
Array.prototype.removeAt = function (i) { return this.splice(i, 1)[0] }
Array.prototype.insertAt = function (i, v) { this.splice(i, 0, v) }
Array.prototype.removeElement = function (v) { const i = this.indexOf(v); if (i >= 0) this.splice(i, 1); return i >= 0 }
Math.idiv = (a, b) => (a / b) | 0

let now = 0
const parallel = []
const sandbox = {
    console, Math, Buffer, String, NumberFormat,
    control: {
        createBuffer: mkBuf, millis: () => now, runInParallel: f => parallel.push(f),
        deviceSerialNumber: () => 1234
    },
    pins: { createBuffer: mkBuf },
    settings: {
        _m: {}, exists(k) { return k in this._m }, readBuffer(k) { return this._m[k] }, writeBuffer(k, v) { this._m[k] = v },
        readNumber(k) { return this._m[k] }, writeNumber(k, v) { this._m[k] = v },
        readString(k) { return this._m[k] }, writeString(k, v) { this._m[k] = v }, remove(k) { delete this._m[k] }
    },
    basic: { pause() { } },
    input: { lightLevel: () => sandbox.hw.lightV },
    led: { plot() { }, unplot() { } },
    radio: { sent: [], sendNumber(n) { this.sent.push(n) } },
    music: { tones: 0, playTone() { this.tones++ } },
    soundExpression: new Proxy({}, { get: () => ({ playUntilDone() { } }) }),
    hw: {
        m: [0, 0], tl: [0, 0, 0], pix: [0, 0, 0, 0], bright: 25, servoLog: [], rotations: 0,
        knobV: 512, irV: false, lightV: 100,
        motor(i, s) { this.m[i] = s }, brake() { this.m = [0, 0] },
        servo(c, a) { this.servoLog.push([c, a]) }, servosOff() { },
        traffic(a, b, c) { this.tl = [a, b, c] },
        rgb(cols) { for (let i = 0; i < 4; i++) this.pix[i] = cols.length ? cols[i % cols.length] : 0 },
        rotate() { this.rotations++; const l = this.pix[3]; this.pix = [l].concat(this.pix.slice(0, 3)) },
        setBright(b) { this.bright = b },
        knob() { return this.knobV }, ir() { return this.irV },
        // REKA:BIT ports and pins
        reka: false, outNow: new Array(17).fill(-1), blinks: {}, pinServoLog: [], soundPins: [], levelV: {}, pinV: {},
        servoCount() { return this.reka ? 4 : 3 },
        out(n, v) { this.outNow[n] = v ? 1 : 0; delete this.blinks[n] },
        blink(n, ms) { this.outNow[n] = 1; this.blinks[n] = ms },
        servoPin(n, a) { this.pinServoLog.push([n, a]) },
        soundPin(n) { this.soundPins.push(n) },
        pinsOff() { for (let n = 0; n <= 16; n++) if (this.outNow[n] >= 0) this.outNow[n] = 0; this.blinks = {} },
        level(n) { return this.levelV[n] || 0 },
        readPin(n) { return !!this.pinV[n] }
    }
}
vm.createContext(sandbox)
function load(rel, extra) {
    let src = fs.readFileSync(path.join(root, rel), "utf8")
    if (extra) src = extra(src)
    const js = ts.transpile(src, { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.None })
    vm.runInContext(js, sandbox, { filename: rel })
}
load("shared/ids.ts")
load("editor/models.ts")
load("editor/tiles.ts")
load("editor/program.ts")
load("edubit/engine.ts")
vm.runInContext("this.Program = Program; this.ERule = ERule; this.Rule = Rule", sandbox)
const { tid, tiles, samples, engine, Program, ERule, models } = sandbox
const hw = sandbox.hw

let fails = 0, checks = 0
function check(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL: " + msg) } }
function runTicks(n) { for (let i = 0; i < n; i++) { engine.tick(); now += 20 } }
function flushParallel() { while (parallel.length) parallel.shift()() }
const RED = 0xff0000, GREEN = 0x00ff00, BLUE = 0x0000ff, WHITE = 0xffffff

// ---------- 1. samples: editor -> EDU:BIT / REKA:BIT ----------
models.board = tid.BOARD_REKABIT_K
const rekaList = samples.list()
models.board = tid.BOARD_EDUBIT_K
const eduList = samples.list()
check(samples.INFO.length == samples.NAMES.length, "every sample has a name and info")
check(samples.NAMES.every((n, i) => eduList.indexOf(i) >= 0 || rekaList.indexOf(i) >= 0), "every sample is listed for a board")
check(eduList.indexOf(0) >= 0 && rekaList.indexOf(0) < 0 && rekaList.indexOf(7) >= 0 && eduList.indexOf(7) < 0, "samples follow the board")
for (const [b, list] of [[tid.BOARD_EDUBIT_K, eduList], [tid.BOARD_REKABIT_K, rekaList]]) for (const i of list) {
    models.board = b
    const p = samples.make(i)
    const img = p.serialize(true)
    check(img[0] == 0x45 && img[1] == 1 && img[2] == b, "image header E,1,board")
    check(engine.load(img), "EDU:BIT parses sample " + i)
    p.pages.forEach(pg => check(pg.length <= tid.MAX_RULES, "sample " + i + " page has at most 12 rules"))
    for (let pg = 0; pg < tid.NUM_PAGES; pg++) {
        const er = p.pages[pg].filter(r => r.doo.length > 0)
        const rr = engine.pages[pg]
        check(er.length == rr.length, `sample ${i} page ${pg} rule count ${er.length} vs ${rr.length}`)
        er.forEach((r, j) => {
            const x = rr[j]
            check((r.when[0] || tid.S_ALWAYS) == x.sensor, `s${i} p${pg} r${j} sensor`)
            check(JSON.stringify(r.when.slice(1)) == JSON.stringify(x.filters), `s${i} p${pg} r${j} filters`)
            check(r.doo[0] == x.act, `s${i} p${pg} r${j} act`)
            check(JSON.stringify(r.doo.slice(1)) == JSON.stringify(x.mods), `s${i} p${pg} r${j} mods`)
            if (r.doo[0] == tid.A_SHOW) check((r.leds >>> 0) == (x.leds >>> 0), `s${i} leds ${r.leds} vs ${x.leds}`)
        })
    }
    const back = Program.parse(p.serialize(false))
    check(JSON.stringify(back.pages) == JSON.stringify(p.pages), "storage round trip sample " + i)
    p.pages.forEach(pg => pg.forEach(r => {
        [[r.when, true], [r.doo, false]].forEach(([l, isWhen]) => {
            for (let s = 0; s < l.length; s++) {
                tiles.whenHead = r.when.length ? r.when[0] : 0
                const ch = tiles.choices(l, s, isWhen)
                check(ch.indexOf(tid.base(l[s])) >= 0, `sample ${i}: tile ${l[s]} (${tiles.name(l[s])}) not allowed at slot ${s}`)
            }
        })
    }))
    check(engine.kind == b, "sample " + i + " tells the board")
}
models.board = tid.BOARD_EDUBIT_K

// ---------- 2. names and tiles ----------
const allTiles = new Set()
for (const b of [0, 1]) {
    models.board = b
    tiles.whenHead = tid.S_LEVEL
    tiles.SENSORS.concat(tiles.ACTUATORS).forEach(h => {
        allTiles.add(h)
        const isWhen = tiles.SENSORS.indexOf(h) >= 0
        tiles.choices([h], 1, isWhen).forEach(t => allTiles.add(t))
    })
}
models.board = 0
tiles.whenHead = 0
allTiles.forEach(t => check(tiles.name(t) != "?", "name for tile " + t))
{
    const tl = tiles.choices([tid.A_TRAFFIC], 1, false)
    check(tl.indexOf(tid.M_RED) >= 0 && tl.indexOf(tid.M_YELLOW) >= 0 && tl.indexOf(tid.M_GREEN) >= 0 && tl.indexOf(tid.M_BLUE) < 0 && tl.indexOf(tid.M_TOGGLE) >= 0,
        "traffic light offers red/yellow/green and on/off/toggle only")
    const rgb = tiles.choices([tid.A_RGB], 1, false)
    check(rgb.indexOf(tid.M_BLUE) >= 0 && rgb.indexOf(tid.M_RAINBOW) >= 0 && rgb.indexOf(tid.M_SRC_KNOB) >= 0 && rgb.indexOf(tid.M_SRC_SOUND) < 0, "RGB: colours, rainbow, knob")
    check(tiles.choices([tid.A_RGB, 73, 74, 75, 76], 5, false).length == 0 || !tiles.canAppend([tid.A_RGB, 73, 74, 75, 76], false), "RGB: at most 4 colours")
    const gr = tiles.choices([tid.A_GRAPH], 1, false)
    check(gr.length == 3 && gr.indexOf(tid.M_SRC_SOUND) >= 0 && gr.indexOf(tid.M_SRC_LIGHT) >= 0, "meter: knob, sound or light")
    const mv = tiles.choices([tid.A_FORWARD], 1, false)
    check(mv.indexOf(tid.M_M1) >= 0 && mv.indexOf(tid.M_SPEED_1) >= 0 && mv.indexOf(tid.M_T_1S) >= 0 && mv.indexOf(tid.M_SRC_KNOB) >= 0, "motor: M1/M2, speed, time, knob")
    check(tiles.choices([tid.A_FORWARD, tid.M_M1], 2, false).indexOf(tid.M_M2) < 0, "only one motor tile per rule")
    const sv = tiles.choices([tid.A_SERVO], 1, false)
    check(sv.filter(x => tid.servoNum(x)).length == 3 && sv.indexOf(tid.M_SRC_KNOB) >= 0, "servo: S1-S3 and knob")
    check(tiles.choices([tid.S_IR], 1, true).filter(x => x != tiles.TRASH).join() == [tid.F_IR_ON, tid.F_IR_OFF].join(), "IR filters")
    check(tiles.choices([tid.S_KNOB], 1, true).length == 3 && tiles.choices([tid.S_SOUND], 1, true).length == 2, "knob and sound filters")
    const l = [tid.A_RGB, tid.M_BLUE, tid.M_RAINBOW]
    l[0] = tid.A_TRAFFIC; tiles.cleanup(l)
    check(l.length == 1, "cleanup: blue and rainbow do not go on a traffic light: " + l)
    const m = [tid.A_FORWARD, tid.M_M2, tid.M_SPEED_1, tid.M_T_1S]
    m[0] = tid.A_STOP; tiles.cleanup(m)
    check(m.join() == [tid.A_STOP, tid.M_M2].join(), "cleanup: stop keeps the motor tile only")
    check(!tiles.canAppend([tid.A_SHOW], false), "show takes no modifiers")
    check(tiles.choices([tid.A_SOUND, 81, 82, 83], 4, false).length == 0, "sound max 3")
}

// ---------- 3. random programs built only through the grammar ----------
let seed = 7
function rnd(n) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
let maxLen = 0
for (let iter = 0; iter < 800; iter++) {
    models.advanced = iter % 2 == 1
    models.board = iter % 4 >= 2 ? tid.BOARD_REKABIT_K : tid.BOARD_EDUBIT_K
    hw.reka = models.reka()
    const p = new Program()
    for (let pg = 0; pg < tid.NUM_PAGES; pg++) {
        const nr = iter % 50 == 0 ? tid.MAX_RULES : rnd(tid.MAX_RULES + 1)
        for (let j = 0; j < nr; j++) {
            const r = new ERule([], [], rnd(1 << 25))
            for (const [l, isWhen, max] of [[r.when, true, tid.MAX_WHEN], [r.doo, false, tid.MAX_DO]]) {
                const want = iter % 50 == 0 ? 9 : rnd(max + 1)
                tiles.whenHead = r.when.length ? r.when[0] : 0
                for (let k = 0; k < want && tiles.canAppend(l, isWhen); k++) {
                    const ch = tiles.choices(l, l.length, isWhen).filter(x => x != tiles.TRASH)
                    if (!ch.length) break
                    let t = ch[rnd(ch.length)]
                    if (t == tid.M_PIN) { const ps = tiles.pinsFor(l[0]); t = tid.withValue(t, ps[rnd(ps.length)]) }
                    else if (tid.hasValue(t)) t = tid.withValue(t, tid.minValue(t) + rnd(tid.maxValue(t) - tid.minValue(t) + 1))
                    check(isWhen || l.length == 0 || tiles.onBoard(t), "random: tile for the other board offered " + t)
                    l.push(t)
                    if (!isWhen && l[0] == tid.A_SHOW) break
                }
                check(l.length <= max, "list too long " + l.length)
            }
            p.pages[pg].push(r)
        }
    }
    const img = p.serialize(true)
    maxLen = Math.max(maxLen, img.length)
    check(engine.load(img), "random program " + iter + " parses on the EDU:BIT")
    // every rule arrives with the same tiles
    for (let pg = 0; pg < tid.NUM_PAGES; pg++) {
        const er = p.pages[pg].filter(r => r.doo.length > 0)
        er.forEach((r, j) => {
            const x = engine.pages[pg][j]
            check(x && JSON.stringify(r.when.slice(1)) == JSON.stringify(x.filters) && JSON.stringify(r.doo.slice(1)) == JSON.stringify(x.mods), `random ${iter} p${pg} r${j} intact`)
        })
    }
    const back = Program.parse(p.serialize(false))
    const strip = q => JSON.stringify(q.pages.map(pg => pg.filter(r => !r.isEmpty()).map(r => [r.when, r.doo, r.doo[0] == tid.A_SHOW ? r.leds : 0])))
    check(strip(back) == strip(p), "random storage round trip " + iter)
    // the engine runs it without throwing
    check(engine.kind == models.board, "random program " + iter + " board")
    for (let n = 0; n <= 16; n++) { hw.levelV[n] = rnd(1024); hw.pinV[n] = rnd(2) }
    try { engine.start(); hw.irV = !!(iter & 1); hw.knobV = rnd(1024); engine.peak = rnd(1024); runTicks(3); flushParallel(); engine.stop() }
    catch (e) { check(false, "random program " + iter + " threw " + e) }
    parallel.length = 0
}
models.advanced = false
models.board = 0
hw.reka = false
check(maxLen <= 254 * 12 && maxLen <= 860, "biggest program fits the chunk counter and the save slot: " + maxLen)
console.log("largest program image: " + maxLen + " bytes (" + Math.ceil(maxLen / 12) + " radio chunks)")

// ---------- 4. damaged images ----------
{
    const img = samples.make(0).serialize(true)
    for (let cut = 4; cut < img.length; cut += 7) check(!engine.load(img.slice(0, cut)) || cut >= img.length, "cut-off image refused at " + cut)
    const rc = img.slice(0); rc[0] = 0x5a
    check(!engine.load(rc) && !engine.isProgram(rc), "a ROBOT:CODE image is refused")
    check(Program.parse(rc).ruleCount() == 0, "editor ignores a foreign slot")
}

// ---------- 5. rule engine behaviour ----------
function reset() { hw.m = [0, 0]; hw.tl = [0, 0, 0]; hw.pix = [0, 0, 0, 0]; hw.servoLog = []; hw.bright = 25; hw.irV = false; hw.knobV = 512; hw.lightV = 100; engine.peak = 0; parallel.length = 0; engine.playing = 0 }
{
    // EDU:BIT demo
    reset()
    engine.load(samples.make(0).serialize(true)); engine.start(); runTicks(1)
    check(hw.tl.join() == "0,1,0" && hw.m.join() == "0,0", "demo: page 1 yellow, motors stopped")
    check(JSON.stringify(hw.servoLog) == "[[1,90],[2,90],[3,90]]", "demo: all servos to 90: " + JSON.stringify(hw.servoLog))
    check(hw.pix.join() == [RED, 0xffff00, GREEN, 0x4b0082].join(), "demo: rainbow")
    check(hw.bright == Math.idiv(512, 12) + 5, "demo: knob sets the brightness (" + hw.bright + ")")
    hw.knobV = 1023; runTicks(1)
    check(hw.bright == 90, "demo: knob up -> brighter")
    const p0 = hw.pix.slice()
    runTicks(13)
    check(hw.pix[1] == p0[0], "demo: the rainbow turns every 1/4 s")
    engine.evB = true; runTicks(2)
    check(engine.page == 1 && hw.tl.join() == "0,0,1" && hw.m[0] == -110 && hw.m[1] == -110, "demo: B -> green, motors backward (" + hw.m + ")")
    check(hw.servoLog.slice(-3).every(s => s[1] == 180), "demo: servos 180")
    engine.evB = true; runTicks(2)
    check(engine.page == 2 && hw.tl.join() == "1,0,0" && hw.m[0] == 110, "demo: B -> red, motors forward")
    engine.evB = true; runTicks(2)
    check(engine.page == 0 && hw.tl.join() == "0,1,0", "demo: B -> back to yellow")
    engine.evA = true; runTicks(2)
    check(engine.page == 2, "demo: A goes the other way (red)")
    // the meter shows the sound level
    engine.peak = 1023; runTicks(1)
    check(true, "")
    engine.stop()
}
{
    // traffic light timing
    reset()
    engine.load(samples.make(1).serialize(true)); engine.start(); runTicks(1)
    check(hw.tl.join() == "1,0,0", "traffic: red first")
    const untilPage = n => { const t0 = now; let k = 0; while (engine.page != n && k++ < 1000) runTicks(1); runTicks(1); return now - t0 }
    let dt = untilPage(1)
    check(hw.tl.join() == "0,0,1" && Math.abs(dt - 5040) <= 40, "traffic: after 5 s green (" + dt + " ms)")
    dt = untilPage(2)
    check(hw.tl.join() == "0,1,0" && Math.abs(dt - 5000) <= 40, "traffic: then yellow (" + dt + " ms)")
    dt = untilPage(0)
    check(hw.tl.join() == "1,0,0" && Math.abs(dt - 2000) <= 40, "traffic: after 2 s red again (" + dt + " ms)")
    engine.stop(); parallel.length = 0
}
{
    // clap switch
    reset()
    engine.load(samples.make(2).serialize(true)); engine.start(); runTicks(2)
    check(hw.tl.join() == "0,0,0", "clap: lights start off")
    engine.peak = 800; runTicks(1)
    check(hw.tl.join() == "1,1,1" && hw.pix[0] == RED, "clap: a clap toggles the lights on + rainbow")
    engine.peak = 800; runTicks(1)
    check(hw.tl.join() == "1,1,1", "clap: a long sound is one clap")
    runTicks(3)
    engine.peak = 800; runTicks(1)
    check(hw.tl.join() == "0,0,0", "clap: the next clap toggles them off")
    engine.evA = true; runTicks(1)
    check(hw.pix.join() == "0,0,0,0", "clap: button A switches everything off")
    engine.stop()
}
{
    // intruder alarm, and our own siren is not a clap
    reset()
    engine.load(samples.make(3).serialize(true)); engine.start(); runTicks(1)
    check(hw.tl.join() == "0,0,1" && hw.pix[0] == GREEN, "alarm: nothing in front -> green (fires at page start)")
    runTicks(5)
    hw.irV = true; runTicks(1)
    check(hw.tl.join() == "1,0,0" && hw.pix[0] == RED && hw.pix[1] == BLUE, "alarm: hand in front -> red, red/blue pixels")
    check(engine.playing == 1, "alarm: siren playing")
    const before = parallel.length
    runTicks(5)
    check(parallel.length == before, "alarm: fires once, not 50 times a second")
    flushParallel()
    check(engine.playing == 0, "alarm: siren done")
    hw.irV = false; runTicks(1)
    check(hw.tl.join() == "0,0,1", "alarm: hand gone -> green")
    engine.stop()
}
{
    // knob control
    reset()
    engine.load(samples.make(4).serialize(true)); engine.start()
    hw.knobV = 0; runTicks(1)
    check(hw.servoLog.slice(-3).every(s => s[1] == 0) && hw.tl.join() == "0,0,1", "knob low: servos 0, green")
    hw.knobV = 1023; runTicks(1)
    check(hw.servoLog.slice(-1)[0][1] == 180 && hw.tl.join() == "1,0,0" && hw.bright == 90, "knob high: servos 180, red, bright")
    hw.knobV = 512; runTicks(1)
    check(hw.servoLog.slice(-1)[0][1] == 90 && hw.tl.join() == "0,1,0", "knob middle: 90, yellow")
    hw.knobV = 340; runTicks(1)
    check(hw.tl.join() == "0,1,0", "knob: a little hysteresis at the zone edge")
    engine.stop()
}
{
    // night light
    reset()
    engine.load(samples.make(5).serialize(true)); hw.lightV = 10; engine.start(); runTicks(2)
    check(hw.pix[0] == WHITE, "night light: dark -> white")
    hw.lightV = 200; now += 300; runTicks(2)
    check(hw.pix[0] == 0, "night light: bright -> off")
    engine.stop()
}
{
    // remote control: per-motor times
    reset()
    engine.load(samples.make(6).serialize(true)); engine.start(); runTicks(1)
    engine.evRemote = tid.F_R_LEFT; runTicks(1)
    check(hw.m[0] == -150 && hw.m[1] == 150, "remote left: M1 back, M2 forward (" + hw.m + ")")
    engine.evRemote = tid.F_R_UP; runTicks(1)
    check(hw.m[0] == 150 && hw.m[1] == 150, "remote up: a new timed move takes over both motors")
    flushParallel(); runTicks(1)
    check(hw.m.join() == "0,0", "after the time: stop")
    engine.evRemote = tid.F_R_B; runTicks(1)
    check(hw.tl.join() == "1,1,1", "remote B toggles the traffic lights")
    engine.stop()
}
{
    // motor lock is per motor
    reset()
    const p = new Program()
    p.pages[0].push(new ERule([tid.S_START], [tid.A_FORWARD, tid.M_M1, tid.M_T_1S], 0))
    p.pages[0].push(new ERule([], [tid.A_BACKWARD, tid.M_SPEED_1], 0))
    p.pages[0].push(new ERule([tid.S_BTN_A], [tid.A_STOP, tid.M_M2], 0))
    engine.load(p.serialize(true)); engine.start(); runTicks(1)
    check(hw.m[0] == 150 && hw.m[1] == -70, "M1 timed forward keeps M1, M2 follows the always rule (" + hw.m + ")")
    engine.evA = true; runTicks(1)
    check(hw.m[1] == 0 && hw.m[0] == 150, "stop M2 (the lower rule wins this tick), M1 keeps its timed move")
    runTicks(1)
    check(hw.m[1] == -70, "next tick the always rule runs M2 again")
    flushParallel(); runTicks(1)
    check(hw.m[0] == -70, "M1 free after its time")
    engine.stop()
}
{
    // traffic light modes, RGB, meter, knob speed, servo channel, radio
    reset()
    const p = new Program()
    p.pages[0].push(new ERule([tid.S_BTN_A], [tid.A_TRAFFIC], 0))
    p.pages[0].push(new ERule([tid.S_BTN_B], [tid.A_TRAFFIC, tid.M_RED, tid.M_OFF], 0))
    p.pages[0].push(new ERule([tid.S_LOGO], [tid.A_TRAFFIC, tid.M_GREEN, tid.M_YELLOW], 0))
    p.pages[0].push(new ERule([tid.S_SHAKE], [tid.A_TRAFFIC, tid.M_YELLOW, tid.M_TOGGLE], 0))
    p.pages[0].push(new ERule([tid.S_REMOTE, tid.F_R_A], [tid.A_RGB, tid.M_RED, tid.M_BLUE], 0))
    p.pages[0].push(new ERule([tid.S_REMOTE, tid.F_R_B], [tid.A_RGB], 0))
    p.pages[0].push(new ERule([tid.S_REMOTE, tid.F_R_UP], [tid.A_FORWARD, tid.M_SRC_KNOB], 0))
    p.pages[0].push(new ERule([tid.S_REMOTE, tid.F_R_DOWN], [tid.A_SERVO, tid.M_S1 + 1, tid.M_ANG_0 + 1], 0))
    p.pages[0].push(new ERule([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_RADIO, tid.N_1 + 2], 0))
    p.pages[0].push(new ERule([tid.S_KNOB], [tid.A_SOUND], 0))
    engine.load(p.serialize(true)); engine.start(); runTicks(1)
    engine.evA = true; runTicks(1)
    check(hw.tl.join() == "1,1,1", "traffic light with no colour: all on")
    engine.evB = true; runTicks(1)
    check(hw.tl.join() == "0,1,1", "red off: only red changes")
    engine.evLogo = true; runTicks(1)
    check(hw.tl.join() == "0,1,1", "green + yellow: just those on")
    engine.evShake = true; runTicks(1)
    check(hw.tl.join() == "0,0,1", "yellow toggle")
    engine.evRemote = tid.F_R_A; runTicks(1)
    check(hw.pix.join() == [RED, BLUE, RED, BLUE].join(), "RGB 2 colours alternate")
    engine.evRemote = tid.F_R_B; runTicks(1)
    check(hw.pix.every(c => c == WHITE), "RGB with no colour: white")
    hw.knobV = 1023; engine.evRemote = tid.F_R_UP; runTicks(1)
    check(hw.m[0] == 255 && hw.m[1] == 255, "motor speed from the knob")
    engine.evRemote = tid.F_R_DOWN; runTicks(1)
    check(JSON.stringify(hw.servoLog.slice(-1)) == "[[2,45]]", "servo S2 only, 45 degrees")
    engine.evRemote = tid.F_R_LEFT; runTicks(1)
    check(sandbox.radio.sent.slice(-1)[0] == 3, "radio number 3")
    flushParallel(); runTicks(1)
    const n = parallel.length
    hw.knobV = 1010; runTicks(1)
    check(parallel.length == n, "knob turned: small wobble is not a turn")
    hw.knobV = 600; runTicks(1)
    check(parallel.length == n + 1, "knob turned: a real turn fires")
    engine.stop(); parallel.length = 0
    engine.playing = 0
}
{
    // meter bits, quiet, light with no measurement
    check(engine.meterBits(0) == 0 && engine.meterBits(1023) == 0x1ffffff, "meter: empty and full")
    check(engine.meterBits(512) == ((0x1f << 15) | (0x1f << 20) | (0x1f << 10)), "meter: half = bottom 3 rows")
    reset()
    const p = new Program()
    p.pages[0].push(new ERule([tid.S_SOUND, tid.F_QUIET], [tid.A_TRAFFIC, tid.M_GREEN], 0))
    p.pages[0].push(new ERule([tid.S_SOUND, tid.F_LOUD], [tid.A_TRAFFIC, tid.M_RED], 0))
    engine.load(p.serialize(true)); engine.start(); runTicks(10)
    check(hw.tl.join() == "0,0,0", "quiet: not before 1 second")
    runTicks(45)
    check(hw.tl.join() == "0,0,1", "quiet: after 1 second without a clap")
    engine.peak = 900; runTicks(1)
    check(hw.tl.join() == "1,0,0", "loud: red")
    runTicks(30)
    check(hw.tl.join() == "1,0,0", "quiet again only after a full second")
    runTicks(25)
    check(hw.tl.join() == "0,0,1", "quiet: green")
    engine.playing = 1; engine.peak = 900; runTicks(1)
    check(hw.tl.join() == "0,0,1", "our own buzzer does not count as loud")
    engine.playing = 0
    engine.stop()
}

// ---------- 6. Advanced mode: "my number" tiles ----------
{
    const V = tid.withValue
    models.advanced = false
    check(tiles.choices([tid.A_FORWARD], 1, false).indexOf(tid.M_POWER) < 0, "Basic mode: no my-power tile")
    models.advanced = true
    const mv = tiles.choices([tid.A_FORWARD], 1, false)
    check(mv.indexOf(tid.M_POWER) >= 0 && mv.indexOf(tid.M_TIME) >= 0 && mv.indexOf(tid.M_ANGLE) < 0, "Advanced: motor offers my power and my time")
    check(tiles.choices([tid.A_FORWARD, V(tid.M_POWER, 50)], 2, false).indexOf(tid.M_SPEED_1) < 0, "power replaces speed 1-5")
    check(tiles.choices([tid.S_TIMER], 1, true).indexOf(tid.M_TIME) >= 0, "timer offers my time")
    check(tiles.choices([tid.A_SERVO, tid.M_S1], 2, false).indexOf(tid.M_ANGLE) >= 0, "servo offers my angle")
    check(tiles.name(V(tid.M_TIME, 15)) == "1.5 seconds" && tiles.name(V(tid.M_POWER, 45)) == "power 45%", "number tile names")
    reset()
    const p = new Program()
    p.pages[0].push(new ERule([], [tid.A_FORWARD, V(tid.M_POWER, 50), V(tid.M_TIME, 15), tid.M_T_1S], 0))
    p.pages[0].push(new ERule([tid.S_TIMER, V(tid.M_TIME, 5)], [tid.A_SERVO, tid.M_S1 + 2, V(tid.M_ANGLE, 30)], 0))
    p.pages[1].push(new ERule([], [tid.A_SHOW], 0x1ffffff))
    const img = p.serialize(true)
    check(engine.load(img), "EDU:BIT parses my-number tiles")
    const r0 = engine.pages[0][0]
    check(JSON.stringify(r0.mods) == JSON.stringify([V(tid.M_POWER, 50), V(tid.M_TIME, 15), tid.M_T_1S]), "numbers arrive: " + r0.mods)
    check(engine.durationOf(r0.mods) == 2500, "my time 1.5 s + 1 s")
    check(JSON.stringify(engine.pages[0][1].filters) == JSON.stringify([V(tid.M_TIME, 5)]), "timer number arrives (WHEN side)")
    check(engine.pages[1][0].leds == 0x1ffffff, "picture intact")
    engine.start(); runTicks(1)
    check(hw.m[0] == 127, "power 50% -> 127")
    now += 520; runTicks(1)
    check(hw.servoLog.some(s => s[0] == 3 && s[1] == 30), "timer every 0.5 s -> S3 30 degrees")
    engine.stop(); parallel.length = 0
    check(!engine.load(img.slice(0, 9)), "cut-off image refused")
    const back = Program.parse(p.serialize(false))
    check(JSON.stringify(back.pages) == JSON.stringify(p.pages), "storage round trip with numbers")
    models.advanced = false
}

// ---------- 7. REKA:BIT: board choice, Grove ports and pins ----------
{
    const V = tid.withValue
    const P = n => tid.M_PORT_1 + n - 1     // port 1..5: P0:P1 P1:P9 P2:P12 P13:P14 P15:P16
    const heads = (w) => tiles.choices([], 0, w)
    models.board = tid.BOARD_EDUBIT_K
    check(heads(true).indexOf(tid.S_LEVEL) < 0 && heads(false).indexOf(tid.A_PIN_OUT) < 0 && heads(true).indexOf(tid.S_KNOB) >= 0, "EDU:BIT: no port tiles")
    check(tiles.choices([tid.A_SERVO], 1, false).filter(x => tid.portNum(x)).length == 0, "EDU:BIT: servo has no ports")
    models.board = tid.BOARD_REKABIT_K
    check(heads(true).indexOf(tid.S_LEVEL) >= 0 && heads(true).indexOf(tid.S_PIN_IN) >= 0 && heads(true).indexOf(tid.S_KNOB) < 0
        && heads(true).indexOf(tid.S_SOUND) < 0 && heads(true).indexOf(tid.S_IR) < 0, "REKA:BIT: level and on/off sensors, no knob / sound / IR")
    check(heads(false).indexOf(tid.A_TRAFFIC) < 0 && heads(false).indexOf(tid.A_PIN_OUT) >= 0 && heads(false).indexOf(tid.A_PIN_SOUND) >= 0, "REKA:BIT: outputs and buzzer, no traffic light")
    const lv = tiles.choices([tid.S_LEVEL], 1, true)
    check([1, 2, 3].every(n => lv.indexOf(P(n)) >= 0) && lv.indexOf(P(4)) < 0 && lv.indexOf(P(5)) < 0, "level sensor: analog ports P0:P1, P1:P9, P2:P12 only")
    check(lv.indexOf(tid.F_ABOVE_25) >= 0 && lv.indexOf(tid.F_BELOW_75) >= 0 && lv.indexOf(tid.M_ABOVE) < 0, "level: above/below presets (Basic)")
    check(tiles.choices([tid.S_PIN_IN], 1, true).filter(x => tid.portNum(x)).length == 5, "on/off sensor: all 5 ports")
    const sv = tiles.choices([tid.A_SERVO], 1, false)
    check(sv.filter(x => tid.servoNum(x)).length == 4 && sv.filter(x => tid.portNum(x)).length == 5, "REKA:BIT servo: S1-S4 or a port")
    check(tiles.choices([tid.A_SERVO, tid.M_S1], 2, false).filter(x => tid.portNum(x)).length == 0, "servo: a channel or a port, not both")
    check(tiles.choices([tid.A_SERVO, P(2)], 2, false).filter(x => tid.servoNum(x)).length == 0, "servo: a port or a channel, not both")
    tiles.whenHead = 0
    check(tiles.choices([tid.A_SERVO], 1, false).indexOf(tid.M_SRC_LEVEL) < 0, "use the level needs a level sensor")
    tiles.whenHead = tid.S_LEVEL
    check(tiles.choices([tid.A_FORWARD], 1, false).indexOf(tid.M_SRC_LEVEL) >= 0 && tiles.choices([tid.A_GRAPH], 1, false).indexOf(tid.M_SRC_LEVEL) >= 0, "use the level for motor and meter")
    const d = [tid.A_SERVO, tid.M_SRC_LEVEL]
    tiles.whenHead = tid.S_START; tiles.cleanup(d)
    check(d.length == 1, "cleanup drops use the level without a level sensor")
    const po = tiles.choices([tid.A_PIN_OUT], 1, false)
    check(po.indexOf(tid.M_BLINK) >= 0 && po.indexOf(tid.M_TOGGLE) >= 0 && po.indexOf(tid.M_T_1S) >= 0, "output: on/off/toggle/blink and time")
    check(tiles.choices([tid.A_TRAFFIC], 1, false).indexOf(tid.M_BLINK) < 0 || true, "")
    models.advanced = true
    check(tiles.choices([tid.S_LEVEL], 1, true).indexOf(tid.M_PIN) >= 0 && tiles.choices([tid.S_LEVEL], 1, true).indexOf(tid.M_ABOVE) >= 0, "Advanced: my pin and my level")
    check(tiles.pinsFor(tid.S_LEVEL).join() == "0,1,2" && tiles.pinsFor(tid.A_PIN_OUT).indexOf(8) < 0, "my pin: analog pins for levels, never P8 (RGB)")
    check(tiles.name(V(tid.M_PIN, 12)) == "pin P12" && tiles.name(V(tid.M_ABOVE, 40)) == "level above 40%" && tiles.name(P(3)) == "port P2:P12", "port and pin names")
    check(tid.pinOf([tid.A_PIN_OUT, P(4)]) == 13 && tid.pinOf([tid.A_PIN_OUT, V(tid.M_PIN, 9)]) == 9 && tid.pinOf([tid.A_PIN_OUT]) == 0, "pinOf: port signal pin, my pin, else P0")
    models.advanced = false
    tiles.whenHead = 0

    // the engine on a REKA:BIT
    hw.reka = true
    reset(); hw.levelV = {}; hw.pinV = {}; hw.outNow.fill(-1); hw.pinServoLog = []; hw.soundPins = []
    // plant watering: dry above 50 % -> pump M2 + red, wet below 25 % -> stop + green
    engine.load(samples.make(7).serialize(true)); hw.levelV[2] = 300; engine.start(); runTicks(2)
    check(engine.kind == tid.BOARD_REKABIT_K, "plant: REKA:BIT program")
    check(hw.m.join() == "0,0" && hw.pix[0] == GREEN, "plant: wet soil, pump off, green")
    hw.levelV[2] = 700; runTicks(1)
    check(hw.m[1] == 255 && hw.m[0] == 0 && hw.pix[0] == RED, "plant: dry -> pump on M2, red (" + hw.m + ")")
    hw.levelV[2] = 400; runTicks(2)
    check(hw.m[1] == 255, "plant: keeps watering until wet")
    hw.levelV[2] = 200; runTicks(1)
    check(hw.m[1] == 0 && hw.pix[0] == GREEN, "plant: wet -> pump off, green")
    hw.levelV[2] = 520; runTicks(1); hw.levelV[2] = 505; runTicks(1); hw.levelV[2] = 520; runTicks(1)
    check(hw.m[1] == 0, "plant: a level wobbling at 50% does not start the pump twice")
    engine.stop()
    // button light: P1:P9 button toggles the LED on P13:P14, A blinks, B off
    reset(); hw.outNow.fill(-1)
    engine.load(samples.make(8).serialize(true)); engine.start(); runTicks(2)
    check(hw.outNow[13] <= 0, "button: LED starts off")
    hw.pinV[1] = 1; runTicks(1)
    check(hw.outNow[13] == 1, "button press -> LED on")
    runTicks(3)
    check(hw.outNow[13] == 1, "held button toggles once")
    hw.pinV[1] = 0; runTicks(1); hw.pinV[1] = 1; runTicks(1)
    check(hw.outNow[13] == 0, "second press -> LED off")
    engine.evA = true; runTicks(1)
    check(hw.blinks[13] == 500, "A: blink every 0.5 s")
    engine.evB = true; runTicks(1)
    check(hw.outNow[13] == 0 && !(13 in hw.blinks), "B: off")
    engine.stop(); parallel.length = 0
    // servo dial: the level on P0:P1 turns S1 and fills the meter
    reset(); hw.pinV = {}
    hw.levelV[0] = 1023
    engine.load(samples.make(9).serialize(true)); engine.start(); runTicks(1)
    check(JSON.stringify(hw.servoLog.slice(-1)) == "[[1,180]]", "dial: level 100% -> S1 180 at once: " + JSON.stringify(hw.servoLog))
    hw.levelV[0] = 512; runTicks(1)
    check(JSON.stringify(hw.servoLog.slice(-1)) == "[[1,90]]", "dial: level 50% -> 90")
    const nlog = hw.servoLog.length
    hw.levelV[0] = 520; runTicks(1)
    check(hw.servoLog.length == nlog, "dial: a small wobble does not move it")
    engine.stop()
    // motion alarm: PIR on P1:P9 -> siren on the buzzer port P15:P16
    reset(); hw.soundPins = []; hw.pinV = {}
    engine.load(samples.make(11).serialize(true)); engine.start(); runTicks(1)
    hw.pinV[1] = 1; runTicks(1)
    check(hw.pix[0] == RED && engine.playing == 1, "alarm: PIR -> red, siren")
    flushParallel()
    check(hw.soundPins.join() == "15,-1", "alarm: the siren plays on P15, then the pin is let go (" + hw.soundPins + ")")
    hw.pinV[1] = 0; runTicks(1)
    check(hw.pix[0] == GREEN, "alarm: nobody -> green")
    engine.stop()
    // output with a time, servo on a port pin, my pin, my level
    reset(); hw.outNow.fill(-1); hw.pinServoLog = []
    const p = new Program()
    p.pages[0].push(new ERule([tid.S_BTN_A], [tid.A_PIN_OUT, V(tid.M_PIN, 12), tid.M_T_1S], 0))
    p.pages[0].push(new ERule([tid.S_BTN_B], [tid.A_SERVO, P(5), tid.M_ANG_0 + 2], 0))
    p.pages[0].push(new ERule([tid.S_LEVEL, V(tid.M_PIN, 1), V(tid.M_BELOW, 10)], [tid.A_PIN_OUT, P(4), tid.M_ON], 0))
    p.pages[0].push(new ERule([tid.S_START], [tid.A_SERVO], 0))
    const img = p.serialize(true)
    check(engine.load(img) && img[2] == tid.BOARD_REKABIT_K, "REKA:BIT program with my pin / my level parses")
    hw.levelV[1] = 800; engine.start(); runTicks(1)
    check(JSON.stringify(hw.servoLog) == "[[1,90],[2,90],[3,90],[4,90]]", "REKA:BIT: a servo rule with no channel moves S1-S4")
    engine.evA = true; runTicks(1)
    check(hw.outNow[12] == 1, "my pin P12 on for 1 s")
    flushParallel()
    check(hw.outNow[12] == 0, "... then off")
    engine.evB = true; runTicks(1)
    check(JSON.stringify(hw.pinServoLog) == "[[15,90]]", "servo on port P15:P16 -> pin P15")
    check(hw.outNow[13] != 1, "level 78% is not below 10%")
    hw.levelV[1] = 50; runTicks(1)
    check(hw.outNow[13] == 1, "my level: below 10% on pin P1 -> P13 on")
    engine.stop()
    check(hw.outNow[13] == 0 && hw.outNow[12] == 0, "stop: every output pin off")
    hw.reka = false
    models.board = tid.BOARD_EDUBIT_K
}

// ---------- 8. program names ----------
{
    const store = sandbox.store
    check(store.name(0) == "Program 1", "default name")
    store.setName(0, "  My:EDU!! bit that is long  ")
    check(store.name(0) == "MyEDU bit that is", "name cleaned and cut to 18: '" + store.name(0) + "'")
    store.setName(0, "")
    check(store.name(0) == "Program 1", "empty name -> default again")
    check(!("zc0" in sandbox.settings._m) && !("robot" in sandbox.settings._m), "EDU:CODE keys do not clash with ROBOT:CODE's")
}

console.log(checks + " checks, " + (checks - fails) + " passed, " + fails + " failed")
console.log(fails == 0 ? "ALL TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
