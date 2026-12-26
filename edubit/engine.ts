// ============================================================
//  EDU:CODE EDU:BIT - rule engine
//
//  A program has up to 5 pages. Each page is a list of rules:
//      WHEN <sensor> [filters]   DO <actuator> [modifiers]
//  Every 20 ms the engine looks at every rule on the current
//  page, in order:
//   * an empty WHEN ("always") fires every time,
//   * sensors that have a state (sound quiet, IR, knob zone,
//     light) fire once when the state becomes true, and once at
//     page start if it is already true,
//   * events (buttons, shake, logo, clap, knob turned, radio,
//     remote, timer, page start) fire once per event.
//  A motor with a time ("forward 1 s") owns that motor until its
//  time is up, so other rules cannot interrupt it.
// ============================================================

class Rule {
    sensor: number
    filters: number[]
    act: number
    mods: number[]
    leds: number      // 25 bits, bit (row*5+col)
    busy: boolean
    last: number      // timer: when it last fired
    prev: number      // state sensors: last state (-1 = not looked yet); knob turned: last value
    constructor() {
        this.sensor = tid.S_ALWAYS
        this.filters = []
        this.act = tid.NONE
        this.mods = []
        this.leds = 0
        this.busy = false
        this.last = 0
        this.prev = -1
    }
}

namespace engine {
    export let pages: Rule[][] = []
    export let page = 0
    export let running = false
    export let lightLvl = 255         // 255 = not measured
    export let soundLvl = 0           // loudest Sound Bit reading in the last tick, 0..1023
    export let peak = 0               // filled by the fast sampler in main.ts
    /** the board the program was written for (tid.BOARD_*_K) */
    export let kind = tid.BOARD_EDUBIT_K

    // REKA:BIT ports: pins read by level / on-off sensors, and their last readings
    let levelPins: number[] = []
    let inPins: number[] = []
    export const levels: number[] = []    // pin -> 0..1023
    export let inMask = 0                 // bit n: on/off sensor pin n reads 1
    export let inUsed = 0                 // bit n: pin n is an on/off sensor
    export let levelPin = 255             // first level sensor pin (for the Run screen)
    for (let i = 0; i <= 16; i++) levels.push(0)
    export const LEVEL_STEP = 24          // "level changed" needs this much (like the knob)

    // events, latched by the handlers in main.ts and consumed by tick()
    export let evA = false
    export let evB = false
    export let evLogo = false
    export let evShake = false
    export let evRadio = 0
    export let evRemote = 0

    // thresholds (Sound Bit / Potentio Bit readings are 0..1023)
    export const LOUD = 400           // a clap
    export const QUIET_MS = 1000      // no loud sound for this long = quiet
    export const KNOB_STEP = 24       // "knob turned" needs at least this much change
    export const DARK = 40            // micro:bit light level 0..255
    export const BRIGHT = 160

    let gen = 0               // changes on every page switch / stop
    const locked = [false, false]   // a timed motor owns M1 / M2
    const lockId = [0, 0]
    let startPending = false
    let usesLight = false
    let lastLightRead = -10000
    let ledShown = -1
    let wasLoud = false
    let lastLoud = 0
    let knobZone = 1              // 0 low, 1 middle, 2 high (with a little hysteresis)
    export let playing = 0        // sounds playing now: our own buzzer is not a clap
    let quietFrom = 0             // ... nor its echo just after

    const SPEEDS = [0, 70, 110, 150, 200, 255]
    const COLORS = [0xff0000, 0xff6000, 0xffd000, 0x00ff00, 0x0000ff, 0xa000ff, 0xffffff, 0x000000]
    const RAINBOW = [0xff0000, 0xffff00, 0x00ff00, 0x4b0082]   // as the EDU:BIT extension

    // ---------------- loading ----------------
    /** Is this a program image for EDU:CODE? */
    export function isProgram(buf: Buffer): boolean {
        return !!buf && buf.length >= 4 && buf[0] == tid.PROG_MAGIC && buf[1] == tid.PROG_VERSION
    }

    /** Parse a program image; returns false if it is damaged. */
    export function load(buf: Buffer): boolean {
        if (!isProgram(buf)) return false
        let p = 2
        const k = buf[p++] == tid.BOARD_REKABIT_K ? tid.BOARD_REKABIT_K : tid.BOARD_EDUBIT_K
        const np = buf[p++]
        if (np < 1 || np > tid.NUM_PAGES) return false
        const out: Rule[][] = []
        let light = false
        const lp: number[] = []
        const ip: number[] = []
        for (let i = 0; i < np; i++) {
            if (p >= buf.length) return false
            const nr = buf[p++]
            if (nr > tid.MAX_RULES) return false
            const rules: Rule[] = []
            for (let j = 0; j < nr; j++) {
                const r = new Rule()
                if (p >= buf.length) return false
                const nw = buf[p++]
                if (nw > tid.MAX_WHEN * 2 || p + nw > buf.length) return false
                const wend = p + nw
                let k = 0
                while (p < wend) {
                    let t = buf[p++]
                    if (k > 0 && tid.hasValue(t)) {          // "my number" tile: value byte follows
                        if (p >= wend) return false
                        t = tid.withValue(t, buf[p++])
                    }
                    if (k == 0) r.sensor = t
                    else r.filters.push(t)
                    k++
                }
                if (p >= buf.length) return false
                const nd = buf[p++]
                if (p + nd > buf.length) return false
                const end = p + nd
                k = 0
                while (p < end) {
                    let t = buf[p++]
                    if (k > 0 && tid.hasValue(t)) {
                        if (p >= end) return false
                        t = tid.withValue(t, buf[p++])
                    }
                    if (k == 0) {
                        r.act = t
                        if (t == tid.A_SHOW) {
                            if (p + 4 > end) return false
                            r.leds = buf.getNumber(NumberFormat.UInt32LE, p)
                            p += 4
                        }
                    } else r.mods.push(t)
                    k++
                }
                if (r.sensor == tid.S_LIGHT || (r.act == tid.A_GRAPH && r.mods.indexOf(tid.M_SRC_LIGHT) >= 0)) light = true
                if (r.sensor == tid.S_LEVEL || r.sensor == tid.S_PIN_IN) {
                    const pin = tid.pinOf(r.filters)
                    const l = r.sensor == tid.S_LEVEL ? lp : ip
                    if (l.indexOf(pin) < 0) l.push(pin)
                }
                rules.push(r)
            }
            out.push(rules)
        }
        pages = out
        usesLight = light
        kind = k
        levelPins = lp
        inPins = ip
        levelPin = lp.length > 0 ? lp[0] : 255
        inUsed = 0
        for (let i = 0; i < ip.length; i++) inUsed |= 1 << ip[i]
        return true
    }

    export function hasProgram() {
        return pages.length > 0
    }

    // ---------------- 5x5 LEDs ----------------
    /** true while the EDU:BIT shows its pairing passcode: programs may not draw */
    export let ledsHeld = false

    export function showLeds(bits: number) {
        if (ledsHeld) { ledShown = -1; return }
        if (bits == ledShown) return
        ledShown = bits
        for (let r = 0; r < 5; r++)
            for (let c = 0; c < 5; c++) {
                if ((bits >> (r * 5 + c)) & 1) led.plot(c, r)
                else led.unplot(c, r)
            }
    }

    /** the display was changed behind our back: draw the next picture again */
    export function forgetLeds() {
        ledShown = -1
    }

    /** 25-char pattern, "#" = on */
    export function showPattern(p: string) {
        let bits = 0
        for (let i = 0; i < 25; i++) if (p.charAt(i) == "#") bits |= (1 << i)
        showLeds(bits)
    }

    /** a level 0..1023 as 0..5 lit rows, from the bottom up */
    export function meterBits(v: number): number {
        const rows = Math.min(5, Math.idiv(Math.max(0, v) * 6, 1024))
        let bits = 0
        for (let r = 5 - rows; r < 5; r++) bits |= 0x1f << (r * 5)
        return bits
    }

    function resetOutputs() {
        hw.brake()
        hw.pinsOff()
        hw.traffic(0, 0, 0)
        hw.bright = 25
        hw.rgb([0])
        ledShown = -1
        showLeds(0)
    }

    // ---------------- running ----------------
    export function start() {
        if (!hasProgram()) return
        resetOutputs()
        running = true
        switchPage(0)
    }

    export function stop() {
        running = false
        gen++
        unlock()
        resetOutputs()
        hw.servosOff()
    }

    function unlock() {
        for (let m = 0; m < 2; m++) {
            locked[m] = false
            lockId[m]++
        }
    }

    export function switchPage(n: number) {
        if (n < 0 || n >= pages.length) return
        gen++
        page = n
        unlock()
        const now = control.millis()
        const rules = pages[page]
        for (let i = 0; i < rules.length; i++) {
            rules[i].busy = false
            rules[i].last = now
            rules[i].prev = -1
        }
        lastLoud = now
        startPending = true
    }

    function countOf(list: number[], id: number) {
        let n = 0
        for (let i = 0; i < list.length; i++) if (list[i] == id) n++
        return n
    }

    function firstInRange(list: number[], lo: number, hi: number): number {
        for (let i = 0; i < list.length; i++) if (list[i] >= lo && list[i] <= hi) return list[i]
        return 0
    }

    /** value of the first "my number" tile `id` in the list, or -1 */
    function numberOf(list: number[], id: number): number {
        for (let i = 0; i < list.length; i++) if (tid.base(list[i]) == id) return tid.valueOf(list[i])
        return -1
    }

    /** total time in ms: preset times add up, plus "my time" */
    export function durationOf(list: number[]): number {
        let ms = countOf(list, tid.M_T_QUARTER) * 250 + countOf(list, tid.M_T_1S) * 1000 + countOf(list, tid.M_T_5S) * 5000
        for (let i = 0; i < list.length; i++) if (tid.base(list[i]) == tid.M_TIME) ms += tid.valueOf(list[i]) * 100
        return ms
    }

    /** "above" / "below" level tile -> [above?, percent], or null */
    function levelTest(f: number): number[] {
        const b = tid.base(f)
        if (b >= tid.F_ABOVE_25 && b <= tid.F_ABOVE_75) return [1, (b - tid.F_ABOVE_25 + 1) * 25]
        if (b >= tid.F_BELOW_25 && b <= tid.F_BELOW_75) return [0, (b - tid.F_BELOW_25 + 1) * 25]
        if (b == tid.M_ABOVE) return [1, tid.valueOf(f)]
        if (b == tid.M_BELOW) return [0, tid.valueOf(f)]
        return null
    }

    /** state sensors: fire once when cond becomes true (and at page start if it already is) */
    function edge(r: Rule, cond: boolean): boolean {
        const was = r.prev
        r.prev = cond ? 1 : 0
        return cond && was != 1
    }

    export function tick() {
        // take a snapshot of the events
        const a = evA, b = evB, logo = evLogo, shake = evShake
        const rad = evRadio, rem = evRemote
        evA = false
        evB = false
        evLogo = false
        evShake = false
        evRadio = 0
        evRemote = 0
        const now = control.millis()
        soundLvl = peak
        peak = 0
        // the buzzer is right next to the Sound Bit: do not hear ourselves
        const loudNow = soundLvl > LOUD && playing == 0 && now > quietFrom
        const clap = loudNow && !wasLoud
        wasLoud = loudNow
        if (loudNow) lastLoud = now
        if (!running) return

        if (usesLight && now - lastLightRead > 250) {
            lastLightRead = now
            lightLvl = input.lightLevel()
        }
        const knob = hw.knob()
        if (knob < 321) knobZone = 0
        else if (knob > 702) knobZone = 2
        else if (knob > 361 && knob < 662) knobZone = 1
        const ir = hw.ir()
        for (let i = 0; i < levelPins.length; i++) levels[levelPins[i]] = hw.level(levelPins[i])
        let im = 0
        for (let i = 0; i < inPins.length; i++) if (hw.readPin(inPins[i])) im |= 1 << inPins[i]
        inMask = im
        const quiet = now - lastLoud >= QUIET_MS
        const started = startPending
        startPending = false
        const g = gen
        const rules = pages[page]

        for (let i = 0; i < rules.length; i++) {
            if (gen != g || !running) break      // a rule switched page or stopped
            const r = rules[i]
            if (r.busy) continue
            const f = r.filters.length > 0 ? r.filters[0] : 0
            let fire = false
            let lvl = 0
            if (r.sensor == tid.S_LEVEL) lvl = levels[tid.pinOf(r.filters)]
            switch (r.sensor) {
                case tid.S_ALWAYS: fire = true; break
                case tid.S_START: fire = started; break
                case tid.S_BTN_A: fire = a; break
                case tid.S_BTN_B: fire = b; break
                case tid.S_LOGO: fire = logo; break
                case tid.S_SHAKE: fire = shake; break
                case tid.S_SOUND:
                    fire = f == tid.F_QUIET ? edge(r, quiet) : clap
                    break
                case tid.S_IR:
                    fire = edge(r, f == tid.F_IR_OFF ? !ir : ir)
                    break
                case tid.S_KNOB:
                    if (f == tid.F_KNOB_LOW) fire = edge(r, knobZone == 0)
                    else if (f == tid.F_KNOB_MID) fire = edge(r, knobZone == 1)
                    else if (f == tid.F_KNOB_HIGH) fire = edge(r, knobZone == 2)
                    else {
                        // knob turned
                        if (r.prev < 0) r.prev = knob
                        else if (Math.abs(knob - r.prev) >= KNOB_STEP) {
                            r.prev = knob
                            fire = true
                        }
                    }
                    break
                case tid.S_LIGHT:
                    fire = edge(r, f == tid.F_BRIGHT ? lightLvl != 255 && lightLvl > BRIGHT : lightLvl < DARK)
                    break
                case tid.S_TIMER: {
                    let period = durationOf(r.filters)
                    if (period == 0) period = 1000
                    if (now - r.last >= period) {
                        r.last = now
                        fire = true
                    }
                    break
                }
                case tid.S_RADIO:
                    fire = rad != 0 && (f == 0 || rad == f - tid.N_1 + 1)
                    break
                case tid.S_REMOTE:
                    fire = rem != 0 && (f == 0 || rem == f)
                    break
                case tid.S_LEVEL: {
                    let test: number[] = null
                    for (let j = 0; j < r.filters.length && !test; j++) test = levelTest(r.filters[j])
                    if (test) {
                        // percent, with a little hysteresis so a level near the line does not flicker
                        const pct = Math.idiv(lvl * 100, 1023)
                        const was = r.prev == 1
                        const cond = test[0] ? (was ? pct >= test[1] - 2 : pct > test[1])
                            : (was ? pct <= test[1] + 2 : pct < test[1])
                        fire = edge(r, cond)
                    } else if (r.prev < 0 || Math.abs(lvl - r.prev) >= LEVEL_STEP) {
                        // level changed (and once at the start, so outputs follow it straight away)
                        r.prev = lvl
                        fire = true
                    }
                    break
                }
                case tid.S_PIN_IN: {
                    const on = (inMask >> tid.pinOf(r.filters)) & 1
                    let off = false
                    for (let j = 0; j < r.filters.length; j++) if (r.filters[j] == tid.F_OFF) off = true
                    fire = edge(r, off ? on == 0 : on == 1)
                    break
                }
            }
            if (fire) execute(r, knob, lvl)
        }
    }

    function hasPort(m: number[]): boolean {
        for (let i = 0; i < m.length; i++) if (tid.portNum(m[i]) || tid.base(m[i]) == tid.M_PIN) return true
        return false
    }

    function motorsOf(m: number[]): number[] {
        if (m.indexOf(tid.M_M1) >= 0) return [0]
        if (m.indexOf(tid.M_M2) >= 0) return [1]
        return [0, 1]
    }

    function execute(r: Rule, knobNow: number, lvl: number) {
        const act = r.act
        const m = r.mods
        // "use the level" works like "use the knob", with the WHEN level sensor
        const useLevel = m.indexOf(tid.M_SRC_LEVEL) >= 0
        const useKnob = m.indexOf(tid.M_SRC_KNOB) >= 0 || useLevel
        const knob = useLevel ? lvl : knobNow
        switch (act) {
            case tid.A_FORWARD:
            case tid.A_BACKWARD: {
                const sp = firstInRange(m, tid.M_SPEED_1, tid.M_SPEED_5)
                const pct = numberOf(m, tid.M_POWER)
                let p = SPEEDS[sp ? sp - tid.M_SPEED_1 + 1 : 3]
                if (useKnob) p = Math.idiv(knob * 255, 1023)
                else if (pct >= 0) p = Math.idiv(Math.min(100, pct) * 255, 100)
                if (act == tid.A_BACKWARD) p = -p
                const ms = motorsOf(m)
                const dur = durationOf(m)
                if (dur > 0) {
                    const ids: number[] = []
                    for (let i = 0; i < ms.length; i++) {
                        lockId[ms[i]]++
                        ids.push(lockId[ms[i]])
                        locked[ms[i]] = true
                        hw.motor(ms[i], p)
                    }
                    r.busy = true
                    control.runInParallel(function () {
                        basic.pause(dur)
                        for (let i = 0; i < ms.length; i++) {
                            if (locked[ms[i]] && lockId[ms[i]] == ids[i]) {
                                locked[ms[i]] = false
                                hw.motor(ms[i], 0)
                            }
                        }
                        r.busy = false
                    })
                } else {
                    for (let i = 0; i < ms.length; i++) if (!locked[ms[i]]) hw.motor(ms[i], p)
                }
                break
            }
            case tid.A_STOP: {
                const ms = motorsOf(m)
                for (let i = 0; i < ms.length; i++) if (!locked[ms[i]]) hw.motor(ms[i], 0)
                break
            }
            case tid.A_TRAFFIC: {
                const want = [m.indexOf(tid.M_RED) >= 0, m.indexOf(tid.M_YELLOW) >= 0, m.indexOf(tid.M_GREEN) >= 0]
                const any = want[0] || want[1] || want[2]
                const mode = firstInRange(m, tid.M_ON, tid.M_TOGGLE)
                const v = [hw.tl[0], hw.tl[1], hw.tl[2]]
                for (let i = 0; i < 3; i++) {
                    const mine = !any || want[i]
                    if (mode == 0) v[i] = any ? (want[i] ? 1 : 0) : 1   // colours only: just those
                    else if (mine) v[i] = mode == tid.M_ON ? 1 : mode == tid.M_OFF ? 0 : 1 - v[i]
                }
                hw.traffic(v[0], v[1], v[2])
                break
            }
            case tid.A_RGB: {
                const cols: number[] = []
                for (let i = 0; i < m.length; i++)
                    if (m[i] >= tid.M_RED && m[i] <= tid.M_BLACK) cols.push(COLORS[m[i] - tid.M_RED])
                const rainbow = m.indexOf(tid.M_RAINBOW) >= 0
                const rot = m.indexOf(tid.M_ROTATE) >= 0
                if (useKnob) hw.setBright(Math.idiv(knob, 12) + 5)      // as the EDU:BIT demo
                if (rainbow) hw.rgb(RAINBOW)
                else if (cols.length > 0) hw.rgb(cols)
                else if (!rot && !useKnob) hw.rgb([0xffffff])
                if (rot) hw.rotate()
                break
            }
            case tid.A_SHOW:
                showLeds(r.leds)
                break
            case tid.A_GRAPH: {
                let v = hw.reka ? (lightLvl == 255 ? 0 : lightLvl * 4) : soundLvl
                if (useKnob) v = knob
                else if (m.indexOf(tid.M_SRC_LIGHT) >= 0) v = lightLvl == 255 ? 0 : lightLvl * 4
                showLeds(meterBits(v))
                break
            }
            case tid.A_SOUND: {
                const snds: number[] = []
                for (let i = 0; i < m.length; i++)
                    if (m[i] >= tid.M_SND_BEEP && m[i] <= tid.M_SND_MYSTERY) snds.push(m[i])
                if (snds.length == 0) snds.push(tid.M_SND_BEEP)
                r.busy = true
                const g = gen
                playing++
                control.runInParallel(function () {
                    for (let i = 0; i < snds.length && gen == g; i++) playSound(snds[i])
                    playing--
                    quietFrom = control.millis() + 250
                    r.busy = false
                })
                break
            }
            case tid.A_SERVO: {
                let ch = 0
                for (let i = 0; i < m.length; i++) if (tid.servoNum(m[i])) { ch = tid.servoNum(m[i]); break }
                const an = firstInRange(m, tid.M_ANG_0, tid.M_ANG_180)
                const my = numberOf(m, tid.M_ANGLE)
                let angle = 90
                if (useKnob) angle = Math.idiv(knob * 180, 1023)
                else if (my >= 0) angle = Math.min(180, my)
                else if (an) angle = (an - tid.M_ANG_0) * 45
                if (ch) hw.servo(ch, angle)
                else if (hasPort(m)) hw.servoPin(tid.pinOf(m), angle)
                else for (let c = 1; c <= hw.servoCount(); c++) hw.servo(c, angle)
                break
            }
            case tid.A_PIN_OUT: {
                const pin = tid.pinOf(m)
                const mode = m.indexOf(tid.M_BLINK) >= 0 ? tid.M_BLINK : firstInRange(m, tid.M_ON, tid.M_TOGGLE)
                const dur = durationOf(m)
                if (mode == tid.M_BLINK) hw.blink(pin, dur > 0 ? dur : 500)
                else if (mode == tid.M_OFF) hw.out(pin, 0)
                else if (mode == tid.M_TOGGLE) hw.out(pin, hw.outNow[pin] == 1 ? 0 : 1)
                else {
                    hw.out(pin, 1)
                    if (dur > 0) {
                        // on for a time, then off (unless something else changed it)
                        r.busy = true
                        const g = gen
                        control.runInParallel(function () {
                            basic.pause(dur)
                            if (gen == g && hw.outNow[pin] == 1) hw.out(pin, 0)
                            r.busy = false
                        })
                    }
                }
                break
            }
            case tid.A_PIN_SOUND: {
                const pin = tid.pinOf(m)
                const snds: number[] = []
                for (let i = 0; i < m.length; i++)
                    if (m[i] >= tid.M_SND_BEEP && m[i] <= tid.M_SND_MYSTERY) snds.push(m[i])
                if (snds.length == 0) snds.push(tid.M_SND_BEEP)
                r.busy = true
                const g = gen
                playing++
                control.runInParallel(function () {
                    hw.soundPin(pin)
                    for (let i = 0; i < snds.length && gen == g; i++) playSound(snds[i])
                    hw.soundPin(-1)
                    playing--
                    r.busy = false
                })
                break
            }
            case tid.A_RADIO: {
                const n = firstInRange(m, tid.N_1, tid.N_5)
                radio.sendNumber(n ? n - tid.N_1 + 1 : 1)
                break
            }
            case tid.A_PAGE: {
                const n = firstInRange(m, tid.N_1, tid.N_5)
                switchPage(n ? n - tid.N_1 : 0)
                break
            }
        }
    }

    export function playSound(s: number) {
        switch (s) {
            case tid.M_SND_BEEP: music.playTone(988, 150); break
            case tid.M_SND_HORN:
                music.playTone(415, 140)
                basic.pause(60)
                music.playTone(415, 300)
                break
            case tid.M_SND_SIREN:
                for (let i = 0; i < 3; i++) {
                    music.playTone(660, 250)
                    music.playTone(880, 250)
                }
                break
            case tid.M_SND_HAPPY: soundExpression.happy.playUntilDone(); break
            case tid.M_SND_SAD: soundExpression.sad.playUntilDone(); break
            case tid.M_SND_GIGGLE: soundExpression.giggle.playUntilDone(); break
            case tid.M_SND_HELLO: soundExpression.hello.playUntilDone(); break
            case tid.M_SND_TWINKLE: soundExpression.twinkle.playUntilDone(); break
            case tid.M_SND_YAWN: soundExpression.yawn.playUntilDone(); break
            case tid.M_SND_SPRING: soundExpression.spring.playUntilDone(); break
            case tid.M_SND_SOARING: soundExpression.soaring.playUntilDone(); break
            case tid.M_SND_MYSTERY: soundExpression.mysterious.playUntilDone(); break
        }
    }
}
