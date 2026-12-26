// ============================================================
//  EDU:CODE - programs: data model, flash storage, samples
// ============================================================

class ERule {
    when: number[]
    doo: number[]
    leds: number      // picture for "show": bit (row*5+col)
    constructor(when: number[], doo: number[], leds: number) {
        this.when = when
        this.doo = doo
        this.leds = leds
    }
    isEmpty() {
        return this.when.length == 0 && this.doo.length == 0
    }
}

class Program {
    pages: ERule[][]
    constructor() {
        this.pages = []
        for (let i = 0; i < tid.NUM_PAGES; i++) this.pages.push([])
    }

    ruleCount() {
        let n = 0
        for (let i = 0; i < this.pages.length; i++) n += this.pages[i].length
        return n
    }

    /** forDevice: leave out rules that do nothing (no DO tiles) */
    serialize(forDevice: boolean): Buffer {
        // worst case size: header + per rule (1 + 3 + 1 + 5 + 4), "my number" tiles take 2 bytes
        const tmp = control.createBuffer(4 + tid.NUM_PAGES * (1 + tid.MAX_RULES * 16))
        let p = 0
        tmp[p++] = tid.PROG_MAGIC
        tmp[p++] = tid.PROG_VERSION
        tmp[p++] = models.board
        tmp[p++] = tid.NUM_PAGES
        for (let i = 0; i < tid.NUM_PAGES; i++) {
            const rules = this.pages[i]
            const countAt = p++
            let n = 0
            for (let j = 0; j < rules.length; j++) {
                const r = rules[j]
                if (r.isEmpty()) continue
                if (forDevice && r.doo.length == 0) continue
                n++
                let nw = r.when.length
                for (let k = 1; k < r.when.length; k++) if (tid.hasValue(r.when[k])) nw++
                tmp[p++] = nw
                for (let k = 0; k < r.when.length; k++) {
                    tmp[p++] = tid.base(r.when[k])
                    if (k > 0 && tid.hasValue(r.when[k])) tmp[p++] = tid.valueOf(r.when[k])
                }
                const show = r.doo.length > 0 && r.doo[0] == tid.A_SHOW
                let nd = r.doo.length + (show ? 4 : 0)
                for (let k = 1; k < r.doo.length; k++) if (tid.hasValue(r.doo[k])) nd++
                tmp[p++] = nd
                for (let k = 0; k < r.doo.length; k++) {
                    tmp[p++] = tid.base(r.doo[k])
                    if (k > 0 && tid.hasValue(r.doo[k])) tmp[p++] = tid.valueOf(r.doo[k])
                    if (k == 0 && show) {
                        tmp.setNumber(NumberFormat.UInt32LE, p, r.leds)
                        p += 4
                    }
                }
            }
            tmp[countAt] = n
        }
        return tmp.slice(0, p)
    }

    static parse(buf: Buffer): Program {
        const prog = new Program()
        if (!buf || buf.length < 4 || buf[0] != tid.PROG_MAGIC || buf[1] != tid.PROG_VERSION) return prog
        let p = 3
        const np = Math.min(buf[p++], tid.NUM_PAGES)
        for (let i = 0; i < np && p < buf.length; i++) {
            const nr = buf[p++]
            for (let j = 0; j < nr && p < buf.length; j++) {
                const when: number[] = []
                const doo: number[] = []
                let leds = 0
                const nw = buf[p++]
                const wend = Math.min(buf.length, p + nw)
                while (p < wend) {
                    let t = buf[p++]
                    if (when.length > 0 && tid.hasValue(t) && p < wend) t = tid.withValue(t, buf[p++])
                    when.push(t)
                }
                const nd = buf[p++]
                const end = Math.min(buf.length, p + nd)
                while (p < end) {
                    let t = buf[p++]
                    if (doo.length > 0 && tid.hasValue(t) && p < end) t = tid.withValue(t, buf[p++])
                    doo.push(t)
                    if (doo.length == 1 && t == tid.A_SHOW && p + 4 <= end) {
                        leds = buf.getNumber(NumberFormat.UInt32LE, p)
                        p += 4
                    }
                }
                if (prog.pages[i].length < tid.MAX_RULES) prog.pages[i].push(new ERule(when, doo, leds))
            }
        }
        return prog
    }
}

namespace store {
    export const SLOTS = 3

    export function load(slot: number): Program {
        const k = "ec" + slot
        if (!settings.exists(k)) return new Program()
        return Program.parse(settings.readBuffer(k))
    }

    export function save(slot: number, prog: Program) {
        settings.writeBuffer("ec" + slot, prog.serialize(false))
    }

    export const NAME_LEN = 18

    /** the program's own name, or "Program 1".."Program 3" */
    export function name(slot: number): string {
        const k = "en" + slot
        if (settings.exists(k)) {
            const n = settings.readString(k)
            if (n && n.length > 0) return n
        }
        return "Program " + (slot + 1)
    }

    export function setName(slot: number, n: string) {
        n = clean(n)
        if (n.length == 0) settings.remove("en" + slot)
        else settings.writeString("en" + slot, n)
    }

    /** letters, digits, space, - and _ only (the name also goes into a file name) */
    export function clean(n: string): string {
        if (!n) return ""
        let out = ""
        for (let i = 0; i < n.length && out.length < NAME_LEN; i++) {
            const c = n.charAt(i)
            if (c == " " && out.length == 0) continue          // no spaces at the start
            if ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || (c >= "0" && c <= "9") || c == " " || c == "-" || c == "_") out += c
        }
        // no spaces at the end
        while (out.length > 0 && out.charAt(out.length - 1) == " ") out = out.substr(0, out.length - 1)
        return out
    }

    export function lastSlot(): number {
        return settings.exists("eslot") ? settings.readNumber("eslot") : 0
    }

    export function setLastSlot(s: number) {
        settings.writeNumber("eslot", s)
    }
}

namespace samples {
    /** 25-char picture, "#" = LED on */
    export function pic(p: string): number {
        let bits = 0
        for (let i = 0; i < 25; i++) if (p.charAt(i) == "#") bits |= (1 << i)
        return bits
    }

    const HEART = pic(".#.#." + "#####" + "#####" + ".###." + "..#..")
    const SMILE = pic("....." + ".#.#." + "....." + "#...#" + ".###.")
    const SAD = pic("....." + ".#.#." + "....." + ".###." + "#...#")
    const EYE = pic("....." + ".###." + "#.#.#" + ".###." + ".....")
    const MOON = pic("..##." + ".##.." + ".##.." + ".##.." + "..##.")
    const UP = pic("..#.." + ".###." + "#.#.#" + "..#.." + "..#..")

    function r(when: number[], doo: number[]): ERule {
        return new ERule(when, doo, 0)
    }
    function show(when: number[], leds: number): ERule {
        return new ERule(when, [tid.A_SHOW], leds)
    }

    export const NAMES = ["EDU:BIT demo", "Traffic light", "Clap switch", "Intruder alarm",
        "Knob control", "Night light", "Remote control",
        "Plant watering", "Button light", "Servo dial", "REKA remote", "Motion alarm"]
    export const INFO = [
        "The program every EDU:BIT comes with.",
        "Red, green, yellow, like a real traffic light.",
        "Clap: traffic lights on or off.",
        "IR sensor sees a hand: siren, red lights!",
        "The servo, RGB and meter follow the knob.",
        "RGB pixels light up in the dark.",
        "Run screen: D-pad runs motors M1 and M2.",
        "Soil sensor on P2:P12 dry: pump on M2 waters.",
        "Button on P1:P9 turns the LED on P13:P14 on/off.",
        "Rotary sensor on P0:P1 turns servo S1.",
        "Run screen: D-pad drives, B: LED on P13:P14.",
        "PIR on P1:P9 sees you: buzzer P15:P16, red!"
    ]
    /** which board each sample is for: 0 EDU:BIT, 1 REKA:BIT, 2 both */
    const FOR = [0, 0, 0, 0, 0, 2, 0, 1, 1, 1, 1, 1]

    /** sample numbers for the board being coded, in list order */
    export function list(): number[] {
        const out: number[] = []
        const b = models.reka() ? 1 : 0
        for (let i = 0; i < NAMES.length; i++) if (FOR[i] == 2 || FOR[i] == b) out.push(i)
        return out
    }

    export function make(i: number): Program {
        const p = new Program()
        const p1 = p.pages[0]
        const p2 = p.pages[1]
        const p3 = p.pages[2]
        if (i == 0) {
            // the preloaded EDU:BIT demo: page 1 yellow (stop, servos 90),
            // page 2 green (motors backward, servos 180), page 3 red (motors forward, servos 0).
            // B goes to the next light, A to the one before. The sound level is shown
            // on the LEDs, the knob sets the RGB brightness, the rainbow keeps turning.
            const light = [tid.M_YELLOW, tid.M_GREEN, tid.M_RED]
            const angle = [tid.M_ANG_0 + 2, tid.M_ANG_180, tid.M_ANG_0]
            for (let pg = 0; pg < 3; pg++) {
                const q = p.pages[pg]
                q.push(r([tid.S_START], [tid.A_TRAFFIC, light[pg]]))
                if (pg == 0) q.push(r([tid.S_START], [tid.A_STOP]))
                else q.push(r([tid.S_START], [pg == 1 ? tid.A_BACKWARD : tid.A_FORWARD, tid.M_SPEED_1 + 1]))
                q.push(r([tid.S_START], [tid.A_SERVO, angle[pg]]))
                if (pg == 0) q.push(r([tid.S_START], [tid.A_RGB, tid.M_RAINBOW]))
                q.push(r([], [tid.A_GRAPH, tid.M_SRC_SOUND]))
                q.push(r([], [tid.A_RGB, tid.M_SRC_KNOB]))
                q.push(r([tid.S_TIMER, tid.M_T_QUARTER], [tid.A_RGB, tid.M_ROTATE]))
                q.push(r([tid.S_BTN_B], [tid.A_SOUND, tid.M_SND_BEEP]))
                q.push(r([tid.S_BTN_B], [tid.A_PAGE, tid.N_1 + (pg + 1) % 3]))
                q.push(r([tid.S_BTN_A], [tid.A_SOUND, tid.M_SND_BEEP]))
                q.push(r([tid.S_BTN_A], [tid.A_PAGE, tid.N_1 + (pg + 2) % 3]))
            }
        } else if (i == 1) {
            p1.push(r([tid.S_START], [tid.A_TRAFFIC, tid.M_RED]))
            p1.push(show([tid.S_START], SAD))
            p1.push(r([tid.S_TIMER, tid.M_T_5S], [tid.A_PAGE, tid.N_1 + 1]))
            p2.push(r([tid.S_START], [tid.A_TRAFFIC, tid.M_GREEN]))
            p2.push(show([tid.S_START], SMILE))
            p2.push(r([tid.S_TIMER, tid.M_T_5S], [tid.A_PAGE, tid.N_1 + 2]))
            p3.push(r([tid.S_START], [tid.A_TRAFFIC, tid.M_YELLOW]))
            p3.push(r([tid.S_START], [tid.A_SOUND, tid.M_SND_BEEP]))
            p3.push(r([tid.S_TIMER, tid.M_T_1S, tid.M_T_1S], [tid.A_PAGE, tid.N_1]))
        } else if (i == 2) {
            p1.push(show([tid.S_START], HEART))
            p1.push(r([tid.S_SOUND, tid.F_LOUD], [tid.A_TRAFFIC, tid.M_TOGGLE]))
            p1.push(r([tid.S_SOUND, tid.F_LOUD], [tid.A_RGB, tid.M_RAINBOW]))
            p1.push(r([tid.S_BTN_A], [tid.A_TRAFFIC, tid.M_OFF]))
            p1.push(r([tid.S_BTN_A], [tid.A_RGB, tid.M_BLACK]))
        } else if (i == 3) {
            p1.push(show([tid.S_START], EYE))
            p1.push(r([tid.S_IR, tid.F_IR_ON], [tid.A_TRAFFIC, tid.M_RED]))
            p1.push(r([tid.S_IR, tid.F_IR_ON], [tid.A_RGB, tid.M_RED, tid.M_BLUE]))
            p1.push(r([tid.S_IR, tid.F_IR_ON], [tid.A_SOUND, tid.M_SND_SIREN]))
            p1.push(r([tid.S_IR, tid.F_IR_OFF], [tid.A_TRAFFIC, tid.M_GREEN]))
            p1.push(r([tid.S_IR, tid.F_IR_OFF], [tid.A_RGB, tid.M_GREEN]))
            p1.push(r([tid.S_TIMER, tid.M_T_QUARTER], [tid.A_RGB, tid.M_ROTATE]))
        } else if (i == 4) {
            p1.push(r([tid.S_START], [tid.A_RGB, tid.M_RAINBOW]))
            p1.push(r([], [tid.A_SERVO, tid.M_SRC_KNOB]))
            p1.push(r([], [tid.A_RGB, tid.M_SRC_KNOB]))
            p1.push(r([], [tid.A_GRAPH, tid.M_SRC_KNOB]))
            p1.push(r([tid.S_KNOB, tid.F_KNOB_LOW], [tid.A_TRAFFIC, tid.M_GREEN]))
            p1.push(r([tid.S_KNOB, tid.F_KNOB_MID], [tid.A_TRAFFIC, tid.M_YELLOW]))
            p1.push(r([tid.S_KNOB, tid.F_KNOB_HIGH], [tid.A_TRAFFIC, tid.M_RED]))
        } else if (i == 5) {
            // (both boards: RGB pixels, the micro:bit light sensor and LEDs)
            p1.push(r([tid.S_LIGHT, tid.F_DARK], [tid.A_RGB, tid.M_WHITE]))
            p1.push(show([tid.S_LIGHT, tid.F_DARK], MOON))
            p1.push(r([tid.S_LIGHT, tid.F_BRIGHT], [tid.A_RGB, tid.M_BLACK]))
            p1.push(show([tid.S_LIGHT, tid.F_BRIGHT], 0))
            p1.push(r([tid.S_LOGO], [tid.A_RGB, tid.M_BLACK]))
        } else if (i == 7) {
            // REKA:BIT plant watering kit: soil moisture sensor on P2:P12 (a high level = dry),
            // water pump on motor 2. Waters from 50% dry until it is wet again (below 25%).
            const soil = tid.M_PORT_1 + 2
            p1.push(r([tid.S_START], [tid.A_RGB, tid.M_GREEN]))
            p1.push(show([tid.S_LEVEL, soil, tid.F_ABOVE_25 + 1], SAD))
            p1.push(r([tid.S_LEVEL, soil, tid.F_ABOVE_25 + 1], [tid.A_FORWARD, tid.M_M2, tid.M_SPEED_5]))
            p1.push(r([tid.S_LEVEL, soil, tid.F_ABOVE_25 + 1], [tid.A_RGB, tid.M_RED]))
            p1.push(show([tid.S_LEVEL, soil, tid.F_BELOW_25], SMILE))
            p1.push(r([tid.S_LEVEL, soil, tid.F_BELOW_25], [tid.A_STOP, tid.M_M2]))
            p1.push(r([tid.S_LEVEL, soil, tid.F_BELOW_25], [tid.A_RGB, tid.M_GREEN]))
            p1.push(r([tid.S_BTN_A], [tid.A_FORWARD, tid.M_M2, tid.M_SPEED_5, tid.M_T_1S]))
        } else if (i == 8) {
            const btn = tid.M_PORT_1 + 1, ledp = tid.M_PORT_1 + 3
            p1.push(show([tid.S_START], HEART))
            p1.push(r([tid.S_PIN_IN, btn, tid.F_ON], [tid.A_PIN_OUT, ledp, tid.M_TOGGLE]))
            p1.push(r([tid.S_PIN_IN, btn, tid.F_ON], [tid.A_SOUND, tid.M_SND_BEEP]))
            p1.push(r([tid.S_BTN_A], [tid.A_PIN_OUT, ledp, tid.M_BLINK]))
            p1.push(r([tid.S_BTN_B], [tid.A_PIN_OUT, ledp, tid.M_OFF]))
        } else if (i == 9) {
            const dial = tid.M_PORT_1
            p1.push(r([tid.S_START], [tid.A_RGB, tid.M_RAINBOW]))
            p1.push(r([tid.S_LEVEL, dial], [tid.A_SERVO, tid.M_S1, tid.M_SRC_LEVEL]))
            p1.push(r([tid.S_LEVEL, dial], [tid.A_GRAPH, tid.M_SRC_LEVEL]))
            p1.push(r([tid.S_LEVEL, dial], [tid.A_RGB, tid.M_SRC_LEVEL]))
        } else if (i == 10) {
            const ledp = tid.M_PORT_1 + 3
            p1.push(show([tid.S_START], UP))
            p1.push(r([tid.S_REMOTE, tid.F_R_UP], [tid.A_FORWARD, tid.M_T_1S]))
            p1.push(r([tid.S_REMOTE, tid.F_R_DOWN], [tid.A_BACKWARD, tid.M_T_1S]))
            p1.push(r([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_BACKWARD, tid.M_M1, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_FORWARD, tid.M_M2, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_RIGHT], [tid.A_FORWARD, tid.M_M1, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_RIGHT], [tid.A_BACKWARD, tid.M_M2, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_A], [tid.A_SOUND, tid.M_SND_HORN]))
            p1.push(r([tid.S_REMOTE, tid.F_R_B], [tid.A_PIN_OUT, ledp, tid.M_TOGGLE]))
        } else if (i == 11) {
            const pir = tid.M_PORT_1 + 1, buzz = tid.M_PORT_1 + 4
            p1.push(show([tid.S_START], EYE))
            p1.push(r([tid.S_START], [tid.A_RGB, tid.M_GREEN]))
            p1.push(r([tid.S_PIN_IN, pir, tid.F_ON], [tid.A_PIN_SOUND, buzz, tid.M_SND_SIREN]))
            p1.push(r([tid.S_PIN_IN, pir, tid.F_ON], [tid.A_RGB, tid.M_RED]))
            p1.push(r([tid.S_PIN_IN, pir, tid.F_OFF], [tid.A_RGB, tid.M_GREEN]))
        } else {
            p1.push(show([tid.S_START], UP))
            p1.push(r([tid.S_REMOTE, tid.F_R_UP], [tid.A_FORWARD, tid.M_T_1S]))
            p1.push(r([tid.S_REMOTE, tid.F_R_DOWN], [tid.A_BACKWARD, tid.M_T_1S]))
            p1.push(r([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_BACKWARD, tid.M_M1, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_LEFT], [tid.A_FORWARD, tid.M_M2, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_RIGHT], [tid.A_FORWARD, tid.M_M1, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_RIGHT], [tid.A_BACKWARD, tid.M_M2, tid.M_T_QUARTER, tid.M_T_QUARTER]))
            p1.push(r([tid.S_REMOTE, tid.F_R_A], [tid.A_SOUND, tid.M_SND_HORN]))
            p1.push(r([tid.S_REMOTE, tid.F_R_B], [tid.A_TRAFFIC, tid.M_TOGGLE]))
        }
        return p
    }
}
