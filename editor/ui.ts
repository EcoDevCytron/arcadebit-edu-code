// ============================================================
//  EDU:CODE - screen manager, input, sounds, drawing helpers
// ============================================================

const K_UP = 0
const K_DOWN = 1
const K_LEFT = 2
const K_RIGHT = 3
const K_A = 4
const K_B = 5

class Screen {
    constructor() { }
    enter() { }
    leave() { }
    update() { }
    key(k: number) { }
    draw(t: Image) { }
}

namespace ui {
    export let current: Screen = null

    export function go(s: Screen) {
        if (current) current.leave()
        current = s
        s.enter()
    }

    // ---------- sounds (short, in the background) ----------
    function fx(f0: number, f1: number, ms: number, vol: number) {
        music.play(music.createSoundEffect(WaveShape.Square, f0, f1, vol, 0, ms,
            SoundExpressionEffect.None, InterpolationCurve.Linear), music.PlaybackMode.InBackground)
    }
    export function click() { fx(1400, 1400, 18, 40) }
    export function select() { fx(700, 1400, 70, 70) }
    export function back() { fx(900, 450, 70, 60) }
    export function error() { fx(220, 160, 160, 90) }
    export function success() {
        control.runInParallel(function () {
            fx(784, 784, 90, 80); pause(100)
            fx(1047, 1047, 90, 80); pause(100)
            fx(1568, 1568, 160, 80)
        })
    }

    // ---------- drawing ----------
    export const BIG = image.scaledFont(image.font8, 2)

    export function center(t: Image, s: string, y: number, c: number) {
        t.print(s, 80 - s.length * 3, y, c, image.font8)
    }

    export function panel(t: Image, x: number, y: number, w: number, h: number, bg: number, border: number) {
        t.fillRect(x + 1, y, w - 2, h, bg)
        t.fillRect(x, y + 1, w, h - 2, bg)
        if (border >= 0) {
            t.drawLine(x + 1, y, x + w - 2, y, border)
            t.drawLine(x + 1, y + h - 1, x + w - 2, y + h - 1, border)
            t.drawLine(x, y + 1, x, y + h - 2, border)
            t.drawLine(x + w - 1, y + 1, x + w - 1, y + h - 2, border)
        }
    }

    // theme colours (see the palette in pxt.json): Cytron Education blue + orange on white
    export const C_BG = 9         // white
    export const C_BLUE = 8       // Cytron blue
    export const C_ORANGE = 4     // Cytron orange
    export const C_DARKBLUE = 14
    export const C_INK = 15
    export const C_SOFT = 13      // soft grey cards
    export const C_LINE = 11      // grey lines

    export function cursor(t: Image, x: number, y: number, w: number, h: number) {
        const c = (control.millis() >> 8) & 1 ? C_ORANGE : C_DARKBLUE
        t.drawRect(x - 2, y - 2, w + 4, h + 4, c)
        t.drawRect(x - 1, y - 1, w + 2, h + 2, c)
    }

    export function footer(t: Image, s: string) {
        const y = screen.height - 10
        t.fillRect(0, y, 160, 10, C_INK)
        t.print(s, 2, y + 1, 1, image.font8)
    }

    /** blue title bar */
    export function header(t: Image, s: string) {
        t.fillRect(0, 0, 160, 16, C_BLUE)
        t.fillRect(0, 16, 160, 1, C_ORANGE)
        t.print(s, 4, 4, 1, image.font8)
    }

    /** one line of a list; the bar is centred on the 8-pixel-high text (a 9-high bar when lines are closer than 10) */
    export function listItem(t: Image, s: string, x: number, y: number, w: number, selected: boolean, compact: boolean = false) {
        if (selected) {
            if (compact) {
                panel(t, x, y - 1, w, 9, C_BLUE, -1)
                t.fillRect(x, y, 2, 7, C_ORANGE)
            } else {
                panel(t, x, y - 2, w, 11, C_BLUE, -1)
                t.fillRect(x, y - 1, 2, 9, C_ORANGE)
            }
            t.print(s, x + 6, y, 1, image.font8)
        } else t.print(s, x + 6, y, C_INK, image.font8)
    }

    /** an EDU:BIT board (34 x 50): the micro:bit on top, then the
     *  traffic light, sound sensor, knob, IR sensor and 4 RGB pixels */
    export function edubit(t: Image, x: number, y: number) {
        // micro:bit standing in its edge connector
        panel(t, x + 5, y, 24, 13, C_INK, -1)
        for (let r = 0; r < 3; r++)
            for (let c = 0; c < 5; c++)
                if ((r + c) % 2 == 0) t.setPixel(x + 11 + c * 3, y + 3 + r * 3, 2)
        t.fillCircle(x + 8, y + 6, 1, C_LINE)          // button A
        t.fillCircle(x + 26, y + 6, 1, C_LINE)         // button B
        t.fillRect(x + 4, y + 12, 26, 3, C_LINE)       // connector
        // the board
        panel(t, x, y + 14, 34, 36, C_BLUE, C_INK)
        t.drawLine(x + 2, y + 16, x + 31, y + 16, C_DARKBLUE)
        // traffic light: red, yellow, green
        panel(t, x + 3, y + 18, 8, 22, C_INK, -1)
        t.fillCircle(x + 7, y + 22, 2, 2)
        t.fillCircle(x + 7, y + 29, 2, 5)
        t.fillCircle(x + 7, y + 36, 2, 7)
        // sound sensor (round microphone)
        t.fillCircle(x + 18, y + 22, 3, C_INK)
        t.fillCircle(x + 18, y + 22, 1, C_LINE)
        // knob
        t.fillCircle(x + 27, y + 22, 4, C_ORANGE)
        t.drawCircle(x + 27, y + 22, 4, C_INK)
        t.drawLine(x + 27, y + 22, x + 29, y + 19, C_INK)
        // IR sensor: two little eyes
        t.fillCircle(x + 17, y + 33, 2, C_INK)
        t.fillCircle(x + 24, y + 33, 2, C_INK)
        t.setPixel(x + 17, y + 33, 10)
        t.setPixel(x + 24, y + 33, 10)
        // 4 RGB pixels
        const cols = [2, 5, 7, 10]
        for (let i = 0; i < 4; i++) {
            t.fillRect(x + 14 + i * 4, y + 41, 3, 3, cols[i])
            t.drawRect(x + 13 + i * 4, y + 40, 5, 5, C_INK)
        }
        // motor ports
        t.fillRect(x + 3, y + 44, 4, 3, C_INK)
        t.fillRect(x + 27, y + 44, 4, 3, C_INK)
    }

    export function wrap(text: string, maxChars: number): string[] {
        const out: string[] = []
        const words = text.split(" ")
        let line = ""
        for (let i = 0; i < words.length; i++) {
            const w = words[i]
            if (line.length == 0) line = w
            else if (line.length + 1 + w.length <= maxChars) line = line + " " + w
            else { out.push(line); line = w }
        }
        if (line.length > 0) out.push(line)
        return out
    }

    /** signal bars from RSSI (smaller = closer) */
    export function bars(t: Image, x: number, y: number, rssi: number) {
        const n = rssi < 50 ? 4 : rssi < 62 ? 3 : rssi < 74 ? 2 : 1
        for (let i = 0; i < 4; i++)
            t.fillRect(x + i * 3, y + 6 - i * 2, 2, 2 + i * 2, i < n ? 7 : C_LINE)
    }

    export function devLabel(): string {
        return link.dev ? link.devName : "none"
    }
}

// ------------------------------------------------------------
//  The ARCADE:BIT's own micro:bit 5x5 LEDs show what is going on
// ------------------------------------------------------------
namespace mleds {
    export const E = "####." + "#...." + "###.." + "#...." + "####."
    export const UP = "..#.." + ".###." + "#.#.#" + "..#.." + "..#.."
    export const CHECK = "....." + "....#" + "...#." + "#.#.." + ".#..."
    export const CROSS = "#...#" + ".#.#." + "..#.." + ".#.#." + "#...#"
    export const PLAY = ".#..." + ".##.." + ".###." + ".##.." + ".#..."
    export const BOARD = "#####" + "#.#.#" + "#####" + "#.#.#" + "#####"
    export const KEY = ".###." + ".#.#." + ".###." + "..#.." + "..##."
    let ok = false

    export function show(p: string) {
        if (!ok) {
            ok = true
            ledmatrix.start()
        }
        for (let r = 0; r < 5; r++) {
            let bits = 0
            for (let c = 0; c < 5; c++) {
                bits = bits << 1
                if (p.charAt(r * 5 + c) == "#") bits |= 1
            }
            ledmatrix.setRow(r, bits)
        }
    }
}

// ------------------------------------------------------------
//  Home screen header and copyright, the same on every Cytron
//  Education ARCADE:BIT program: logo, name, tagline at the top,
//  "(c) 2026 Cytron Technologies Sdn Bhd. / All rights reserved."
//  in the 3x5 font just above the footer.
// ------------------------------------------------------------
namespace ui {
    const TINY_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.:-/+()!?,"
    const TINY = [
        0x2BED, 0x6BAE, 0x3923, 0x6B6E, 0x79A7, 0x79A4, 0x396B, 0x5BED, 0x7497, 0x126A,
        0x5BAD, 0x4927, 0x5FED, 0x6B6D, 0x2B6A, 0x6BA4, 0x2B73, 0x6BAD, 0x388E, 0x7492,
        0x5B6F, 0x5B6A, 0x5BFD, 0x5AAD, 0x5A92, 0x72A7, 0x7B6F, 0x2C97, 0x62A7, 0x628E,
        0x5BC9, 0x798E, 0x39EF, 0x7292, 0x7BEF, 0x7BCE, 0x0002, 0x0410, 0x01C0, 0x12A4,
        0x05D0, 0x2922, 0x224A, 0x2482, 0x6282, 0x0014
    ]

    /** width in pixels of s in the 3x5 font (the copyright sign is 8 wide) */
    export function tinyWidth(s: string): number {
        let w = 0
        for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) == 169 ? 8 : 4
        return w
    }

    /** 3x5 capitals, digits and a little punctuation; lower case is drawn as capitals */
    export function tiny(t: Image, s: string, x: number, y: number, col: number) {
        for (let i = 0; i < s.length; i++) {
            const code = s.charCodeAt(i)
            if (code == 169) {
                // copyright sign: a ring with a small C inside
                t.drawCircle(x + 3, y + 2, 3, col)
                t.setPixel(x + 3, y + 1, col)
                t.setPixel(x + 4, y + 1, col)
                t.setPixel(x + 2, y + 2, col)
                t.setPixel(x + 3, y + 3, col)
                t.setPixel(x + 4, y + 3, col)
                x += 8
                continue
            }
            let ch = s.charAt(i)
            if (code >= 97 && code <= 122) ch = String.fromCharCode(code - 32)
            const g = TINY_CHARS.indexOf(ch)
            if (g >= 0) {
                const bits = TINY[g]
                for (let r = 0; r < 5; r++)
                    for (let k = 0; k < 3; k++)
                        if ((bits >> (14 - r * 3 - k)) & 1) t.setPixel(x + k, y + r, col)
            }
            x += 4
        }
    }
    export function tinyCenterAt(t: Image, s: string, cx: number, y: number, col: number) {
        tiny(t, s, cx - (tinyWidth(s) >> 1), y, col)
    }

    /** where home screen menus start, and the gap between their lines (smaller on the 120-high simulator) */
    export const HOME_TOP = 26
    export function homeStep(normal: number): number { return screen.height >= 128 ? normal : normal - 1 }

    /** home screen top: small logo on the left, name and tagline beside it, orange line */
    export function homeHeader(t: Image, name: string, tagline: string) {
        t.drawTransparentImage(logo.SMALL, 2, 1)
        const cx = 117
        t.print(name, cx - name.length * 3 + 1, 4, C_DARKBLUE, image.font8)
        t.print(name, cx - name.length * 3, 3, C_BLUE, image.font8)
        tinyCenterAt(t, tagline, cx, 15, C_ORANGE)
        t.fillRect(0, 22, 160, 2, C_ORANGE)
    }

    /** the two copyright lines, just above the footer */
    export function copyright(t: Image) {
        const y = screen.height - 22
        tinyCenterAt(t, "\u00A9 2026 Cytron Technologies Sdn Bhd.", 80, y, C_DARKBLUE)
        tinyCenterAt(t, "All rights reserved.", 80, y + 6, C_DARKBLUE)
    }
}
