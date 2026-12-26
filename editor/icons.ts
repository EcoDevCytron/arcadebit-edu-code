// ============================================================
//  EDU:CODE - tile pictures
//  Every tile is a 16x16 picture: a coloured rounded square
//  (colour = kind of tile) with a white glyph on top.
//  Pictures are built once and cached.
// ============================================================

namespace icons {
    // background colour by kind: sensor, filter, actuator, modifier, trash
    export const KIND_BG = [10, 12, 8, 6, 2]

    // ---------- tiny 3x5 font for labels inside tiles ----------
    const MINI_CHARS = "0123456789<>/?SCMOFNLRBEHI%.oZP"
    const MINI = [
        "###" + "#.#" + "#.#" + "#.#" + "###",
        ".#." + "##." + ".#." + ".#." + "###",
        "##." + "..#" + ".#." + "#.." + "###",
        "##." + "..#" + ".#." + "..#" + "##.",
        "#.#" + "#.#" + "###" + "..#" + "..#",
        "###" + "#.." + "##." + "..#" + "##.",
        ".##" + "#.." + "###" + "#.#" + "###",
        "###" + "..#" + ".#." + ".#." + ".#.",
        "###" + "#.#" + "###" + "#.#" + "###",
        "###" + "#.#" + "###" + "..#" + "##.",
        "..#" + ".#." + "#.." + ".#." + "..#",
        "#.." + ".#." + "..#" + ".#." + "#..",
        "..#" + "..#" + ".#." + "#.." + "#..",
        "##." + "..#" + ".#." + "..." + ".#.",
        ".##" + "#.." + ".#." + "..#" + "##.",
        ".##" + "#.." + "#.." + "#.." + ".##",
        "#.#" + "###" + "###" + "#.#" + "#.#",
        "###" + "#.#" + "#.#" + "#.#" + "###",
        "###" + "#.." + "##." + "#.." + "#..",
        "#.#" + "###" + "###" + "###" + "#.#",
        "#.." + "#.." + "#.." + "#.." + "###",
        "##." + "#.#" + "##." + "#.#" + "#.#",
        "##." + "#.#" + "##." + "#.#" + "##.",
        "###" + "#.." + "##." + "#.." + "###",
        "#.#" + "#.#" + "###" + "#.#" + "#.#",
        "###" + ".#." + ".#." + ".#." + "###",
        "#.#" + "..#" + ".#." + "#.." + "#.#",     // %
        "..." + "..." + "..." + "..." + ".#.",     // .
        ".#." + "#.#" + ".#." + "..." + "...",     // o = degree sign
        "###" + "..#" + ".#." + "#.." + "###",     // Z
        "##." + "#.#" + "##." + "#.." + "#.."      // P
    ]

    export function miniWidth(s: string) {
        let w = s.length * 4 - 1
        for (let i = 0; i < s.length; i++) if (s.charAt(i) == ".") w -= 2   // narrow dot
        return w
    }

    export function mini(t: Image, s: string, x: number, y: number, c: number) {
        let cx = x
        for (let i = 0; i < s.length; i++) {
            const ch = s.charAt(i)
            if (ch == ".") {                    // a dot only takes 2 pixels
                t.setPixel(cx, y + 4, c)
                cx += 2
                continue
            }
            const k = MINI_CHARS.indexOf(ch)
            if (k >= 0) {
                const g = MINI[k]
                for (let p = 0; p < 15; p++)
                    if (g.charAt(p) == "#") t.setPixel(cx + (p % 3), y + Math.idiv(p, 3), c)
            }
            cx += 4
        }
    }

    function miniC(t: Image, s: string, y: number, c: number) {
        mini(t, s, 8 - (miniWidth(s) >> 1), y, c)
    }

    function bigC(t: Image, s: string, y: number, c: number) {
        t.print(s, 8 - s.length * 3, y, c, image.font8)
    }

    // ---------- glyph art (12x12 or smaller, centred) ----------
    const ARROW = img`
        . . . . . 1 1 . . . . .
        . . . . 1 1 1 1 . . . .
        . . . 1 1 1 1 1 1 . . .
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 1 1 1 1 1 1 1 1 .
        1 1 1 1 1 1 1 1 1 1 1 1
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 1 1 1 . . . .
    `
    const SPIN = img`
        . . . 1 1 1 1 1 1 . . .
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 1 . . . . 1 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        . 1 1 . . . . . . 1 1 .
        1 1 1 1 1 . . . 1 1 1 .
        . 1 1 1 . . . 1 1 1 . .
        . . 1 . . . . 1 1 . . .
    `
    const STOP = img`
        . . . 2 2 2 2 2 2 . . .
        . . 2 2 2 2 2 2 2 2 . .
        . 2 2 2 2 2 2 2 2 2 2 .
        2 2 2 2 2 2 2 2 2 2 2 2
        2 2 2 2 2 2 2 2 2 2 2 2
        2 1 1 1 1 1 1 1 1 1 1 2
        2 1 1 1 1 1 1 1 1 1 1 2
        2 2 2 2 2 2 2 2 2 2 2 2
        2 2 2 2 2 2 2 2 2 2 2 2
        . 2 2 2 2 2 2 2 2 2 2 .
        . . 2 2 2 2 2 2 2 2 . .
        . . . 2 2 2 2 2 2 . . .
    `
    const FLAG = img`
        1 1 . . . . . . . . . .
        1 1 7 7 7 7 7 7 . . . .
        1 1 7 7 7 7 7 7 7 7 . .
        1 1 7 7 7 7 7 7 7 7 7 .
        1 1 7 7 7 7 7 7 7 7 . .
        1 1 7 7 7 7 7 7 . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
        1 1 . . . . . . . . . .
    `
    const LOGO = img`
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 . . . . . . 1 1 .
        1 1 . . . . . . . . 1 1
        1 . . 1 1 . . 1 1 . . 1
        1 . . 1 1 . . 1 1 . . 1
        1 1 . . . . . . . . 1 1
        . 1 1 . . . . . . 1 1 .
        . . 1 1 1 1 1 1 1 1 . .
    `
    const SHAKE = img`
        1 . . 1 1 1 1 1 1 . . 1
        1 . . 1 . . . . 1 . . 1
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . . . . 1 . 1 .
        1 . . 1 . 1 1 . 1 . . 1
        1 . . 1 . . . . 1 . . 1
        . 1 . 1 1 1 1 1 1 . 1 .
    `
    const LOUD = img`
        . . . . 1 . . . . 1 . .
        . . . 1 1 . . 1 . . 1 .
        1 1 1 1 1 . . . 1 . 1 .
        1 1 1 1 1 . 1 . 1 . . 1
        1 1 1 1 1 . 1 . 1 . . 1
        1 1 1 1 1 . . . 1 . 1 .
        . . . 1 1 . . 1 . . 1 .
        . . . . 1 . . . . 1 . .
    `
    const SUN = img`
        . . . . . 5 5 . . . . .
        . 5 . . . 5 5 . . . 5 .
        . . 5 . . . . . . 5 . .
        . . . . 5 5 5 5 . . . .
        . . . 5 5 5 5 5 5 . . .
        5 5 . 5 5 5 5 5 5 . 5 5
        5 5 . 5 5 5 5 5 5 . 5 5
        . . . 5 5 5 5 5 5 . . .
        . . . . 5 5 5 5 . . . .
        . . 5 . . . . . . 5 . .
        . 5 . . . 5 5 . . . 5 .
        . . . . . 5 5 . . . . .
    `
    const MOON = img`
        . . . . 5 5 5 5 . . . .
        . . . 5 5 5 . . . . . .
        . . 5 5 5 . . . . . . .
        . 5 5 5 . . . . . . . .
        . 5 5 5 . . . . . . . .
        . 5 5 5 . . . . . . . .
        . 5 5 5 5 . . . . . 5 .
        . . 5 5 5 5 . . . 5 5 .
        . . . 5 5 5 5 5 5 5 . .
        . . . . 5 5 5 5 5 . . .
    `
    const ANTENNA = img`
        . 1 . . . . . . . . 1 .
        1 . . 1 . . . . 1 . . 1
        1 . 1 . . 1 1 . . 1 . 1
        1 . 1 . 1 1 1 1 . 1 . 1
        1 . . 1 . 1 1 . 1 . . 1
        . 1 . . . 1 1 . . . 1 .
        . . . . . 1 1 . . . . .
        . . . . . 1 1 . . . . .
        . . . . 1 1 1 1 . . . .
        . . . 1 1 1 1 1 1 . . .
    `
    const PAD = img`
        . 1 1 1 1 1 1 1 1 1 1 .
        1 1 1 1 1 1 1 1 1 1 1 1
        1 1 f 1 1 1 1 1 1 1 2 1
        1 f f f 1 1 1 1 1 2 1 1
        1 1 f 1 1 1 1 1 1 1 1 1
        1 1 1 1 1 1 1 1 1 1 1 1
        . 1 1 1 . . . . 1 1 1 .
    `
    const NOTE = img`
        . . . . 1 1 1 1 1 1 1 .
        . . . . 1 1 1 1 1 1 1 .
        . . . . 1 . . . . . 1 .
        . . . . 1 . . . . . 1 .
        . . . . 1 . . . . . 1 .
        . . . . 1 . . . . . 1 .
        . . 1 1 1 . . . 1 1 1 .
        . 1 1 1 1 . . 1 1 1 1 .
        . 1 1 1 1 . . 1 1 1 1 .
        . . 1 1 . . . . 1 1 . .
    `
    const SERVO = img`
        . . . . . . . . . . 1 .
        . . . . . . . . . 1 1 1
        . . . . . . . . 1 1 1 .
        . . . . . . . 1 1 1 . .
        . . . . . . 1 1 1 . . .
        . . . . 1 1 1 1 . . . .
        . . . . 1 2 2 1 . . . .
        1 1 1 1 1 1 1 1 1 1 1 1
        1 b b b b b b b b b b 1
        1 b b b b b b b b b b 1
        1 b b b b b b b b b b 1
        1 1 1 1 1 1 1 1 1 1 1 1
    `
    const PAGE = img`
        1 1 1 1 1 1 1 . . .
        1 . . . . . 1 1 . .
        1 . . . . . 1 . 1 .
        1 . . . . . 1 1 1 1
        1 . 1 1 1 1 . . . 1
        1 . . . . . . . . 1
        1 . 1 1 1 1 1 1 . 1
        1 . . . . . . . . 1
        1 . 1 1 1 1 1 1 . 1
        1 . . . . . . . . 1
        1 1 1 1 1 1 1 1 1 1
    `
    const TRASH = img`
        . . . . 1 1 1 1 . . . .
        1 1 1 1 1 1 1 1 1 1 1 1
        . 1 1 1 1 1 1 1 1 1 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 . 1 . 1 1 . 1 . 1 .
        . 1 1 1 1 1 1 1 1 1 1 .
    `
    const TOGGLE = img`
        . . . . . . . . 1 . . .
        . . . . . . . . 1 1 . .
        1 1 1 1 1 1 1 1 1 1 1 .
        . . . . . . . . 1 1 . .
        . . . . . . . . 1 . . .
        . . . 1 . . . . . . . .
        . . 1 1 . . . . . . . .
        . 1 1 1 1 1 1 1 1 1 1 1
        . . 1 1 . . . . . . . .
        . . . 1 . . . . . . . .
    `
    const STAR = img`
        . . . . . 5 5 . . . . .
        . . . . . 5 5 . . . . .
        . . . . 5 5 5 5 . . . .
        5 5 5 5 5 5 5 5 5 5 5 5
        . 5 5 5 5 5 5 5 5 5 5 .
        . . 5 5 5 5 5 5 5 5 . .
        . . . 5 5 5 5 5 5 . . .
        . . . 5 5 5 5 5 5 . . .
        . . 5 5 5 . . 5 5 5 . .
        . . 5 5 . . . . 5 5 . .
        . 5 5 . . . . . . 5 5 .
    `
    const COIL = img`
        . 1 1 1 1 1 1 1 1 1 1 .
        . . . . . . . . . 1 . .
        . . 1 1 1 1 1 1 1 . . .
        . 1 . . . . . . . . . .
        . . 1 1 1 1 1 1 1 1 . .
        . . . . . . . . . . 1 .
        . . . 1 1 1 1 1 1 1 . .
        . . 1 . . . . . . . . .
        . . . 1 1 1 1 1 1 1 . .
        . . . . . . . . . 1 . .
        . 1 1 1 1 1 1 1 1 1 1 .
    `
    const BIRD = img`
        1 1 . . . . . . . . 1 1
        . 1 1 . . . . . . 1 1 .
        . . 1 1 . . . . 1 1 . .
        . . . 1 1 . . 1 1 . . .
        . . . . 1 1 1 1 . . . .
        . . . . . 1 1 . . . . .
    `
    const HORN = img`
        . . . . . . . . . . . 1
        . . . . . . . . . . 1 1
        . . . . . . . . . 1 1 1
        1 1 . . . . . . 1 1 1 1
        1 1 1 1 1 1 1 1 1 1 1 1
        1 1 1 1 1 1 1 1 1 1 1 1
        1 1 . . . . . . 1 1 1 1
        . . . . . . . . . 1 1 1
        . . . . . . . . . . 1 1
        . . . . . . . . . . . 1
    `
    const SIREN = img`
        5 . . . . . . . . . . 5
        . 5 . . 2 2 2 2 . . 5 .
        . . . 2 2 1 2 2 2 . . .
        . . 2 2 1 2 2 2 2 2 . .
        5 . 2 2 2 2 2 2 2 2 . 5
        . . 2 2 2 2 2 2 2 2 . .
        . 1 1 1 1 1 1 1 1 1 1 .
        . 1 1 1 1 1 1 1 1 1 1 .
    `
    export const HOME = img`
        . . . . . 1 1 . . . . .
        . . . . 1 1 1 1 . . . .
        . . . 1 1 1 1 1 1 . . .
        . . 1 1 1 1 1 1 1 1 . .
        . 1 1 1 1 1 1 1 1 1 1 .
        1 1 1 1 1 1 1 1 1 1 1 1
        . . 1 1 1 1 1 1 1 1 . .
        . . 1 1 1 . . 1 1 1 . .
        . . 1 1 1 . . 1 1 1 . .
        . . 1 1 1 . . 1 1 1 . .
    `
    // small boards for the send screen (the big ones are ui.edubit / ui.rekabit)
    const EDU_SMALL = img`
        f f f f f f f f f f f f f f f f
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f 2 f 2 2 f f f f f f f 2 f f f
        f 2 2 2 2 f b b b b b f 2 2 2 f
        f 2 2 2 2 2 2 2 2 2 2 2 2 f f f
        f 2 1 2 1 2 1 2 1 2 1 2 1 2 1 f
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f f 2 f 2 1 2 8 2 1 2 f 2 5 2 f
        f f 2 f 2 1 2 8 2 1 2 2 2 5 2 f
        f 2 2 2 2 2 2 2 2 1 2 5 2 2 2 f
        f 2 2 2 2 2 2 f 2 1 2 7 2 8 2 f
        f 2 2 2 2 2 2 2 2 2 2 2 2 8 2 f
        f f f f f f f f f f f f f f f f
        . b b b b b b b b b b b b b b b
    `
    const REKA_SMALL = img`
        . . . . . . f f f f f f f f f .
        . . . . . . f 5 f 7 7 f 7 7 f .
        f f f f f f f 2 f f f f f f f .
        f d d 2 2 2 2 2 2 2 2 2 2 2 f 8
        f f d 2 f f f f f f f f 2 2 f 8
        f d d 2 f b b b b b b f 2 2 f 8
        f d d 2 2 2 2 2 2 2 2 2 2 2 f 8
        f d f 2 1 2 1 2 1 2 1 2 1 2 f 8
        f d d 2 1 2 1 2 1 2 1 2 1 2 f 8
        f f f f f f f f f f f f f f f 8
        . 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8
        . e e e e e e e e e e e e e e e
    `
    /** the board being coded, small */
    export function board(): Image {
        return models.reka() ? REKA_SMALL : EDU_SMALL
    }

    // ---------- procedural glyphs ----------
    function circleLetter(t: Image, s: string, bg: number, fg: number) {
        t.fillCircle(8, 8, 6, bg)
        t.print(s, 6, 4, fg, image.font8)
    }


    function speedBars(t: Image, level: number) {
        for (let i = 0; i < 5; i++) {
            const h = 3 + i * 2
            t.fillRect(2 + i * 3, 13 - h, 2, h, i < level ? 1 : 15)
        }
    }

    function face(t: Image, mouth: number) {
        t.fillCircle(8, 8, 6, 5)
        t.setPixel(6, 6, 15)
        t.setPixel(10, 6, 15)
        if (mouth == 0) {          // smile
            t.drawLine(5, 9, 6, 10, 15); t.drawLine(7, 11, 9, 11, 15); t.drawLine(10, 10, 11, 9, 15)
        } else if (mouth == 1) {   // sad
            t.drawLine(5, 11, 6, 10, 15); t.drawLine(7, 9, 9, 9, 15); t.drawLine(10, 10, 11, 11, 15)
        } else if (mouth == 2) {   // laugh
            t.fillRect(5, 9, 7, 2, 15); t.fillRect(6, 11, 5, 1, 15)
        } else {                   // yawn
            t.fillCircle(8, 10, 2, 15)
        }
    }

    /** "my number" tile in the picker: 123 over its unit, with a white edge */
    function numberGlyph(t: Image, unit: string) {
        t.drawRect(2, 1, 12, 14, 1)
        miniC(t, "123", 3, 1)
        miniC(t, unit, 9, 5)
    }

    function needle(t: Image, deg: number) {
        // servo dial: half circle, needle at deg (0 = right, 180 = left)
        t.drawLine(1, 11, 15, 11, 1)
        const a = deg * Math.PI / 180
        const x = 8 + Math.round(Math.cos(a) * 6)
        const y = 11 - Math.round(Math.sin(a) * 6)
        t.drawLine(8, 11, x, y, 5)
        t.fillRect(7, 10, 3, 2, 1)
        miniC(t, "" + deg, 12, 1)
    }

    /** a knob seen from the front, pointer at deg (0 = right, 180 = left) */
    function dial(t: Image, deg: number, c: number) {
        t.fillCircle(8, 9, 5, c)
        t.drawCircle(8, 9, 5, 15)
        const a = deg * Math.PI / 180
        t.drawLine(8, 9, 8 + Math.round(Math.cos(a) * 4), 9 - Math.round(Math.sin(a) * 4), 15)
    }

    /** a motor with an arrow over it: dir 1 = forward (right), -1 = backward (left) */
    function motor(t: Image, dir: number) {
        t.fillCircle(8, 10, 5, 11)
        t.drawCircle(8, 10, 5, 15)
        t.fillRect(7, 9, 3, 3, 15)
        t.drawLine(3, 2, 13, 2, 1)
        t.drawLine(3, 1, 13, 1, 1)
        const x = dir > 0 ? 13 : 3
        const d = dir > 0 ? -1 : 1
        for (let i = 0; i < 3; i++) t.drawLine(x + d * i, 1 - i, x + d * i, 2 + i, 1)
    }

    /** the 3 lights of a traffic light; which: bit 0 red, 1 yellow, 2 green */
    function trafficGlyph(t: Image, which: number) {
        t.fillRect(5, 1, 6, 14, 15)
        t.fillCircle(8, 4, 2, (which & 1) ? 2 : 11)
        t.fillCircle(8, 8, 2, (which & 2) ? 5 : 11)
        t.fillCircle(8, 12, 2, (which & 4) ? 7 : 11)
    }

    /** bar meter: 4 bars */
    function meter(t: Image) {
        t.fillRect(1, 2, 14, 12, 15)
        const h = [2, 4, 7, 9]
        for (let i = 0; i < 4; i++) t.fillRect(3 + i * 3, 12 - h[i], 2, h[i], i == 3 ? 2 : 7)
    }

    /** the IR Bit: two round eyes; near = a hand in front */
    function irGlyph(t: Image, near: number) {
        for (let i = 0; i < 2; i++) {
            const x = 4 + i * 8
            t.fillCircle(x, 6, 3, 1)
            t.fillCircle(x, 6, 2, 15)
            t.setPixel(x - 1, 5, 1)
        }
        if (near == 1) { t.fillRect(3, 11, 10, 4, 4); t.drawRect(3, 11, 10, 4, 15) }
        else if (near == 0) { for (let i = 0; i < 3; i++) t.setPixel(5 + i * 3, 13, 1) }
    }

    /** a REKA:BIT Grove port: its two pins, the signal (yellow wire) pin on top */
    function portGlyph(t: Image, p: number) {
        const a = "P" + tid.PORT_PINS[p - 1]
        const b = tid.PORT_NAMES[p - 1].split(":")[1]
        miniC(t, a, 2, 5)
        miniC(t, b, 9, 1)
    }

    /** a level gauge, filled to `fill` of 12 rows */
    function gauge(t: Image, fill: number) {
        t.drawRect(4, 1, 8, 14, 1)
        t.fillRect(5, 14 - fill, 6, fill, 5)
        for (let i = 0; i < 3; i++) t.setPixel(12, 4 + i * 4, 1)
    }

    /** a small up (above) or down (below) triangle at the top */
    function updown(t: Image, up: boolean) {
        for (let i = 0; i < 4; i++) {
            const y = up ? 1 + i : 4 - i
            t.drawLine(8 - i, y, 8 + i, y, 1)
        }
    }

    function draw(t: Image, g: Image) {
        t.drawTransparentImage(g, 8 - (g.width >> 1), 8 - (g.height >> 1))
    }

    /** Draw the 5x5 LED picture of a "show" tile */
    export function ledGlyph(t: Image, x: number, y: number, bits: number) {
        for (let r = 0; r < 5; r++)
            for (let c = 0; c < 5; c++)
                t.fillRect(x + 1 + c * 3, y + 1 + r * 3, 2, 2, ((bits >> (r * 5 + c)) & 1) ? 2 : 15)
    }

    const COLOR_IDX = [2, 4, 5, 7, 8, 10, 1, 15]

    function glyph(t: Image, id: number) {
        switch (id) {
            case tiles.TRASH: draw(t, TRASH); return
            case tid.S_START: draw(t, FLAG); return
            case tid.S_BTN_A: circleLetter(t, "A", 1, 15); return
            case tid.S_BTN_B: circleLetter(t, "B", 1, 15); return
            case tid.S_LOGO: draw(t, LOGO); return
            case tid.S_SHAKE: draw(t, SHAKE); return
            case tid.S_SOUND: draw(t, LOUD); return
            case tid.S_IR: irGlyph(t, -1); return
            case tid.S_KNOB: dial(t, 135, 4); return
            case tid.S_LIGHT: draw(t, SUN); return
            case tid.S_TIMER:
                t.drawCircle(8, 8, 6, 1)
                t.drawLine(8, 8, 8, 4, 1)
                t.drawLine(8, 8, 11, 8, 1)
                return
            case tid.S_RADIO: draw(t, ANTENNA); return
            case tid.S_REMOTE: draw(t, PAD); return
            case tid.F_LOUD: draw(t, LOUD); t.fillRect(13, 0, 2, 2, 5); return
            case tid.F_QUIET:
                draw(t, LOUD)
                t.fillRect(7, 2, 6, 12, KIND_BG[tiles.K_FILTER])
                miniC(t, "ZZ", 5, 1)
                return
            case tid.F_IR_ON: irGlyph(t, 1); return
            case tid.F_IR_OFF: irGlyph(t, 0); return
            case tid.F_KNOB_LOW: dial(t, 180, 7); return
            case tid.F_KNOB_MID: dial(t, 90, 5); return
            case tid.F_KNOB_HIGH: dial(t, 0, 2); return
            case tid.F_DARK: draw(t, MOON); return
            case tid.F_BRIGHT: draw(t, SUN); return
            case tid.F_R_UP: draw(t, ARROW); return
            case tid.F_R_DOWN: draw(t, ARROW.rotated(180)); return
            case tid.F_R_LEFT: draw(t, ARROW.rotated(270)); return
            case tid.F_R_RIGHT: draw(t, ARROW.rotated(90)); return
            case tid.F_R_A: circleLetter(t, "A", 2, 1); return
            case tid.F_R_B: circleLetter(t, "B", 7, 15); return
            case tid.A_FORWARD: motor(t, 1); return
            case tid.A_BACKWARD: motor(t, -1); return
            case tid.A_STOP: draw(t, STOP); return
            case tid.A_TRAFFIC: trafficGlyph(t, 7); return
            case tid.A_RGB:
                t.fillCircle(6, 6, 3, 2)
                t.fillCircle(10, 6, 3, 7)
                t.fillCircle(8, 10, 3, 14)
                return
            case tid.A_SHOW:
                // a micro:bit board with its LED grid
                t.fillRect(1, 3, 14, 11, 15)
                t.drawRect(1, 3, 14, 11, 1)
                for (let r = 0; r < 3; r++)
                    for (let c = 0; c < 3; c++) t.fillRect(4 + c * 3, 5 + r * 3, 2, 2, (r + c) % 2 == 0 ? 2 : 12)
                t.fillRect(5, 1, 6, 2, 5)
                return
            case tid.A_GRAPH: meter(t); return
            case tid.A_SOUND: draw(t, NOTE); return
            case tid.A_SERVO: draw(t, SERVO); return
            case tid.A_RADIO: draw(t, ANTENNA); return
            case tid.A_PAGE: draw(t, PAGE); return
            case tid.M_T_QUARTER: miniC(t, "1/4", 3, 1); miniC(t, "S", 9, 1); return
            case tid.M_T_1S: bigC(t, "1", 1, 1); miniC(t, "S", 10, 1); return
            case tid.M_T_5S: bigC(t, "5", 1, 1); miniC(t, "S", 10, 1); return
            case tid.M_ON: miniC(t, "ON", 6, 5); return
            case tid.M_OFF: miniC(t, "OFF", 6, 1); return
            case tid.M_TOGGLE: draw(t, TOGGLE); return
            case tid.M_M1: bigC(t, "M1", 4, 1); return
            case tid.M_M2: bigC(t, "M2", 4, 1); return
            case tid.M_RAINBOW: {
                const c = [2, 4, 5, 7, 8]
                for (let i = 0; i < 5; i++) t.drawCircle(8, 13, 7 - i, c[i])
                t.fillRect(0, 14, 16, 2, KIND_BG[tiles.K_MOD])
                return
            }
            case tid.M_ROTATE: draw(t, SPIN); return
            case tid.M_SRC_KNOB: dial(t, 135, 4); return
            case tid.M_SRC_SOUND: draw(t, LOUD); return
            case tid.M_SRC_LIGHT: draw(t, SUN); return
            case tid.M_SND_BEEP: miniC(t, "BEEP", 6, 1); return
            case tid.M_SND_HORN: draw(t, HORN); return
            case tid.M_SND_SIREN: draw(t, SIREN); return
            case tid.M_SND_HAPPY: face(t, 0); return
            case tid.M_SND_SAD: face(t, 1); return
            case tid.M_SND_GIGGLE: face(t, 2); return
            case tid.M_SND_HELLO: miniC(t, "HI", 6, 1); return
            case tid.M_SND_TWINKLE: draw(t, STAR); return
            case tid.M_SND_YAWN: face(t, 3); return
            case tid.M_SND_SPRING: draw(t, COIL); return
            case tid.M_SND_SOARING: draw(t, BIRD); return
            case tid.M_SND_MYSTERY: bigC(t, "?", 4, 1); return
            case tid.M_POWER: numberGlyph(t, "%"); return
            case tid.M_TIME: numberGlyph(t, "S"); return
            case tid.M_ANGLE: numberGlyph(t, "o"); return
            case tid.S_LEVEL: gauge(t, 7); return
            case tid.M_SRC_LEVEL: gauge(t, 9); return
            case tid.S_PIN_IN:
                // a push button
                t.fillRect(2, 10, 12, 4, 15)
                t.fillRect(5, 6, 6, 4, 2)
                t.fillRect(6, 5, 4, 1, 2)
                return
            case tid.F_ON: miniC(t, "ON", 6, 5); return
            case tid.F_OFF: miniC(t, "OFF", 6, 1); return
            case tid.A_PIN_OUT:
                // an LED
                t.fillCircle(8, 6, 4, 2)
                t.fillRect(4, 6, 9, 4, 2)
                t.fillRect(3, 10, 11, 1, 2)
                t.setPixel(6, 4, 1)
                t.drawLine(6, 11, 6, 15, 1)
                t.drawLine(10, 11, 10, 14, 1)
                return
            case tid.A_PIN_SOUND:
                // a buzzer
                t.fillCircle(7, 8, 5, 15)
                t.fillCircle(7, 8, 1, 1)
                t.drawLine(13, 5, 14, 6, 1); t.drawLine(14, 7, 14, 9, 1); t.drawLine(14, 10, 13, 11, 1)
                return
            case tid.M_BLINK:
                t.fillCircle(8, 8, 3, 5)
                t.setPixel(3, 3, 1); t.setPixel(13, 3, 1); t.setPixel(3, 13, 1); t.setPixel(13, 13, 1)
                t.setPixel(8, 1, 1); t.setPixel(8, 15, 1); t.setPixel(1, 8, 1); t.setPixel(15, 8, 1)
                return
            case tid.M_ABOVE: updown(t, true); miniC(t, "123", 8, 1); return
            case tid.M_BELOW: updown(t, false); miniC(t, "123", 8, 1); return
            case tid.M_PIN:
                t.drawRect(1, 1, 14, 14, 1)
                miniC(t, "PIN", 3, 5)
                miniC(t, "123", 9, 1)
                return
        }
        if (tid.portNum(id)) { portGlyph(t, tid.portNum(id)); return }
        if (id >= tid.F_ABOVE_25 && id <= tid.F_ABOVE_75) { updown(t, true); miniC(t, "" + ((id - tid.F_ABOVE_25 + 1) * 25), 8, 1); return }
        if (id >= tid.F_BELOW_25 && id <= tid.F_BELOW_75) { updown(t, false); miniC(t, "" + ((id - tid.F_BELOW_25 + 1) * 25), 8, 1); return }
        if (id >= tid.M_SPEED_1 && id <= tid.M_SPEED_5) { speedBars(t, id - tid.M_SPEED_1 + 1); return }
        if (id >= tid.M_RED && id <= tid.M_BLACK) {
            t.fillCircle(8, 8, 5, COLOR_IDX[id - tid.M_RED])
            if (id == tid.M_BLACK) t.drawCircle(8, 8, 5, 1)
            return
        }
        if (tid.servoNum(id)) { bigC(t, "S" + tid.servoNum(id), 4, 1); return }
        if (id >= tid.M_ANG_0 && id <= tid.M_ANG_180) { needle(t, (id - tid.M_ANG_0) * 45); return }
        if (id >= tid.N_1 && id <= tid.N_5) { bigC(t, "" + (id - tid.N_1 + 1), 4, 1); return }
        bigC(t, "?", 4, 2)
    }

    // ---------- cache ----------
    const cache: Image[] = []

    export function tile(id: number, kind: number): Image {
        const key = id * 5 + kind
        let im = cache[key]
        if (!im) {
            im = image.create(16, 16)
            const bg = KIND_BG[kind]
            im.fillRect(1, 0, 14, 16, bg)
            im.fillRect(0, 1, 16, 14, bg)
            glyph(im, id)
            cache[key] = im
        }
        return im
    }

    // "my number" tiles with their number: few, so a short list is enough
    let numKeys: number[] = []
    let numImgs: Image[] = []

    function numberTile(x: number, kind: number): Image {
        const key = x * 5 + kind
        const at = numKeys.indexOf(key)
        if (at >= 0) return numImgs[at]
        if (numKeys.length > 40) { numKeys = []; numImgs = [] }
        const im = image.create(16, 16)
        const bg = KIND_BG[kind]
        im.fillRect(1, 0, 14, 16, bg)
        im.fillRect(0, 1, 16, 14, bg)
        const v = tid.valueOf(x)
        switch (tid.base(x)) {
            case tid.M_POWER: {
                miniC(im, "" + v, 2, 1)
                miniC(im, "%", 8, 1)
                // power meter along the bottom
                im.fillRect(2, 13, 12, 2, 15)
                im.fillRect(2, 13, Math.idiv(v * 12 + 50, 100), 2, 5)
                break
            }
            case tid.M_TIME:
                miniC(im, tiles.tenths(v), 3, 1)
                miniC(im, "S", 9, 1)
                break
            case tid.M_ANGLE:
                needle(im, v)
                break
            case tid.M_ABOVE:
            case tid.M_BELOW:
                updown(im, tid.base(x) == tid.M_ABOVE)
                miniC(im, v + "%", 8, 1)
                break
            case tid.M_PIN:
                miniC(im, "PIN", 2, 5)
                miniC(im, "P" + v, 9, 1)
                break
        }
        numKeys.push(key)
        numImgs.push(im)
        return im
    }

    /** any tile in a rule: a "my number" tile shows its number */
    export function any(x: number, kind: number): Image {
        return tid.hasValue(x) ? numberTile(x, kind) : tile(x, kind)
    }

    /** A "show picture" tile with its own LED pattern */
    export function showTile(t: Image, x: number, y: number, bits: number) {
        const bg = KIND_BG[tiles.K_ACT]
        t.fillRect(x + 1, y, 14, 16, bg)
        t.fillRect(x, y + 1, 16, 14, bg)
        ledGlyph(t, x, y, bits)
    }
}
