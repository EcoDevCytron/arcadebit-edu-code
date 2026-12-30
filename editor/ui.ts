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
    /** false: B must not leave now (radio work in progress) */
    homeOk(): boolean { return true }
    /** just before B goes back to the title screen: keep the student's work */
    beforeHome() { }
}

namespace ui {
    export let current: Screen = null

    // ---------- B = back to the first screen ----------
    // B on any screen goes back to the title screen shown at power-on, which then
    // stays there until A is pressed. Run and Drive use B for the robot, so there
    // it is a hold of HOLD_MS instead. A pop-up inside a screen (tile list, menu,
    // number box, LED grid) is closed by B first.
    export const HOLD_MS = 1000
    export function toStart() {
        if (!current || !current.homeOk()) return
        back()
        current.beforeHome()
        go(new StartScreen(true))
    }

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
    export const C_BG = 1         // white
    export const C_DOODLE = 9     // pale blue, only for the home-screen doodles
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

    /** one line of a list; the bar is centred on the 8-pixel-high text */
    export function listItem(t: Image, s: string, x: number, y: number, w: number, selected: boolean) {
        if (selected) {
            panel(t, x, y - 2, w, 11, C_BLUE, -1)
            t.fillRect(x, y - 1, 2, 9, C_ORANGE)
            t.print(s, x + 6, y, 1, image.font8)
        } else t.print(s, x + 6, y, C_INK, image.font8)
    }

    /** a home-menu line: the blue highlight fits the text, so it never runs into the picture card */
    export function menuItem(t: Image, s: string, x: number, y: number, selected: boolean) {
        if (selected) {
            panel(t, x, y - 2, s.length * 6 + 10, 11, C_BLUE, -1)
            t.fillRect(x, y - 1, 2, 9, C_ORANGE)
            t.print(s, x + 6, y, 1, image.font8)
        } else t.print(s, x + 6, y, C_INK, image.font8)
    }

    /** pale blue doodles of chips, sensors and robots behind the home screen (drawn once, then reused) */
    const DOODLES = [
        img`
            . . . . 9 . 9 . 9 . . . .
            . . . . 9 . 9 . 9 . . . .
            . . 9 9 9 9 9 9 9 9 9 . .
            . . 9 . . . . . . . 9 . .
            9 9 9 . 9 9 9 9 9 . 9 9 9
            . . 9 . 9 . . . 9 . 9 . .
            9 9 9 . 9 . . . 9 . 9 9 9
            . . 9 . 9 . . . 9 . 9 . .
            9 9 9 . 9 9 9 9 9 . 9 9 9
            . . 9 . . . . . . . 9 . .
            . . 9 9 9 9 9 9 9 9 9 . .
            . . . . 9 . 9 . 9 . . . .
            . . . . 9 . 9 . 9 . . . .
        `,
        img`
            . 9 9 9 9 9 9 9 9 9 9 9 9 9 9 .
            9 . . . . . . . . . . . . . . 9
            9 . . 9 . 9 9 9 9 9 9 . 9 . . 9
            9 . 9 . 9 9 9 9 9 9 9 9 . 9 . 9
            9 . . 9 . . . . . . . . 9 . . 9
            9 . . . . . . . . . . . . . . 9
            . 9 9 9 9 9 9 9 9 9 9 9 9 9 9 .
            . 9 . . . 9 9 9 9 9 9 . . . 9 .
            . 9 . . 9 . . . . . . 9 . 9 9 .
            . . 9 9 . . . . . . . . 9 . . .
        `,
        img`
            9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
            9 . . . 9 9 . . . . 9 9 . . . 9
            9 . . 9 . . 9 . . 9 . . 9 . . 9
            9 . 9 . . . . 9 9 . . . . 9 . 9
            9 . 9 . . . . 9 9 . . . . 9 . 9
            9 . . 9 . . 9 . . 9 . . 9 . . 9
            9 . . . 9 9 . . . . 9 9 . . . 9
            9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
            . . . . . . 9 . 9 . 9 . . . . .
            . . . . . . 9 . 9 . 9 . . . . .
            . . . . . . 9 . 9 . 9 . . . . .
        `,
        img`
            . . . 9 9 . . . 9 9 . . .
            . . . 9 9 . . . 9 9 . . .
            . . . 9 . 9 . . 9 9 . . .
            . . . 9 . 9 . 9 . 9 . . .
            . . 9 9 9 9 9 9 9 9 9 . .
            . . 9 . . . . . . . 9 . .
            . . 9 9 9 . . . 9 9 . 9 .
            . 9 9 . . 9 . 9 . . 9 9 .
            . 9 9 . . 9 . 9 . . 9 9 .
            . 9 . 9 9 . . . 9 9 . 9 .
            . 9 . . . . . . . . . . 9
            9 . . . . . 9 . . . . . 9
            9 9 9 9 9 9 9 9 9 9 9 9 9
        `,
        img`
            . 9 9 9 9 9 9 9 9 9 9 9 9 9 .
            9 . . . . . . . . . . . . . 9
            9 . . . . . . . . . . . . . 9
            9 . . . . 9 . 9 . 9 . . . . 9
            9 . 9 9 . . . . . . . 9 9 . 9
            9 . 9 9 . 9 . 9 . 9 . 9 9 . 9
            9 . . . . . . . . . . . . . 9
            9 . . . . . . . . . . . . . 9
            9 . . . . . . . . . . . . . 9
            . 9 9 9 9 9 9 9 9 9 9 9 9 9 .
            . 9 . 9 . 9 . 9 . 9 . 9 . 9 .
        `,
        img`
            9 9 9 . . . . . .
            . . . 9 9 . . . .
            . . . . . 9 . . .
            . . . . . . 9 . .
            9 9 . . . . . 9 .
            . . 9 9 . . . 9 .
            . . . 9 . . . . 9
            . . . . 9 . . . 9
            9 9 . . 9 . . . 9
        `,
        img`
            9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
            9 . 9 9 9 9 9 . . 9 9 9 9 9 . 9
            9 . 9 . . . 9 . . 9 . . . 9 . 9
            9 . 9 9 9 9 9 . . 9 9 9 9 9 . 9
            9 . . . . . . . . . . . . . . 9
            9 9 9 9 9 9 9 9 9 9 9 9 9 9 9 9
        `,
        img`
            . . 9 9 9 . .
            . 9 . . . 9 .
            9 9 9 9 9 9 9
            9 9 9 9 9 9 9
            9 . . . . . 9
            9 . . . . . 9
            9 . . . . . 9
            9 9 9 9 9 9 9
            . . 9 . 9 . .
            . . 9 . 9 . .
            . . 9 . 9 . .
            . . 9 . . . .
        `,
        img`
            . 9 9 9 . . . 9 9 9 .
            9 . . . . . . . . . 9
            9 . . . . . . . . . 9
            9 . . . . . . . . . 9
            9 . 9 9 . . . 9 9 . 9
            9 . 9 9 . . . 9 9 . 9
            9 . . . . . . . . . 9
            9 . . . . . . . . . 9
            9 . . . . . . . . . 9
            9 . . . . . . . . . 9
            . 9 9 9 9 9 9 9 9 9 .
        `
    ]
    let homeBg: Image = null
    /** at: [doodle, x, y, ...], placed in the gaps beside the menu text and around the picture */
    export function homeBackground(t: Image, at: number[]) {
        if (!homeBg || homeBg.height != screen.height) {
            homeBg = image.create(160, screen.height)
            homeBg.fill(C_BG)
            for (let i = 0; i < at.length; i += 3)
                homeBg.drawTransparentImage(DOODLES[at[i]], at[i + 1], at[i + 2])
        }
        t.drawImage(homeBg, 0, 0)
    }

    /** a REKA:BIT board seen from above (50 x 38): red board on its blue base, white power
     *  corner, micro:bit slot, motor terminals at the back, 6 Grove ports along the front */
    export const REKABIT = img`
        . . . . . . . . . . . . . . . . . . . . f f f f f f f f f f f f f f f f f f f f f f f f f f f f . .
        . . . . . . . . . . . . . . . . . . . . f 2 f f f f f f 2 2 f f f f f f f 2 2 f f f f f f f 2 f . .
        . . . . . . . . . . . . . . . . . . . . f 2 f 5 f 5 5 f 2 2 f 7 7 f 7 7 f 2 2 f 7 7 f 7 7 f 2 f 8 .
        . . . . . . . . . . . . . . . . . . . . f 2 f 5 f 5 5 f 2 2 f 7 7 f 7 7 f 2 2 f 7 7 f 7 7 f 2 f 8 .
        . . . . . . . . . . . . . . . . . . . . f 2 f f f f f f 2 2 f f f f f f f 2 2 f f f f f f f 2 f 8 .
        . . . . . . . . . . . . . . . . . . . . f 2 2 2 2 2 2 2 2 2 f b b b b b f 2 2 f b b b b b f 2 f 8 b
        f f f f f f f f f f f f f f f f f f f f f 2 2 2 2 2 2 2 2 2 f f f f f f f 2 2 f f f f f f f 2 f 8 b
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 f f f 8 b
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1 1 1 1 1 1 1 2 2 2 2 2 2 2 2 1 2 1 2 f f f 8 b
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1 2 1 2 1 2 f 8 b
        f d d d d d d d d d 2 2 2 2 f f f f f f f f f f f f f f f f f f f f f f f f f f 2 2 2 2 2 2 2 f 8 b
        f f f f f f d d d d 2 2 2 2 f f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f f f 2 1 2 1 2 1 2 f 8 b
        f f f f f f d d d d 2 2 2 2 f b b b b b b b b b b b b b b b b b b b b b b b b f 2 2 2 2 2 2 2 f 8 b
        f f f f b f d d d d 2 2 2 2 f b b b b b b b b b b b b b b b b b b b b b b b b f 2 2 2 2 2 2 2 f 8 b
        f f f f b f d d d d 2 2 2 2 f f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f f f 2 2 2 2 2 2 2 f 8 b
        f f f f f f d d d d 2 2 2 2 f f f f f f f f f f f f f f f f f f f f f f f f f f 2 2 2 2 2 2 2 f 8 b
        f f f f f f d d d d 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d d d d d d d 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d d d d d d d 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d d d d d b d 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d d d d d d d 2 2 f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d f f f d b d 2 f b f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d f 1 f d d d 2 f f f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 8 b
        f d d d f f f d b d 2 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b f 8 b
        f d d d f f f d d d 2 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b f 8 b
        f d d d d d d d d d 2 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b f 8 b
        f d d d d d d d d d 2 f b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b f 8 b
        f d d d d d d d d d 2 f b b b b b 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b f 8 b
        f d d d d d d d d d 2 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b 2 b 1 1 1 b f 8 b
        f d d d d d d d d d 1 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b 2 b b b b b f 8 b
        f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f 8 b
        . 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 b
        . 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 8 b
        . e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e b
        . e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e e b
        . . b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b
    `
    export function rekabit(t: Image, x: number, y: number) {
        t.drawTransparentImage(REKABIT, x, y)
    }

    /** an EDU:BIT board seen from above (50 x 43): power area, chip, micro:bit slot, motor
     *  terminals, then the 7 Bit modules: music, sound, knob, IR, RGB, traffic light, buttons */
    export const EDUBIT = img`
        f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f . . . f f f f f f f f f f f f
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f f f f f 2 2 2 2 2 2 2 2 2 f . . . f 2 2 2 2 2 2 2 2 2 2 f
        f 2 2 f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f f f f f 2 2 2 2 2 2 2 2 2 f f f f f 2 2 f 2 f 2 f 2 1 2 f
        f 2 f b f f 2 2 2 1 1 2 1 1 1 1 1 2 2 2 f f b f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f 2 f f f f 2 2 2 f 1 2 2 2 2 2 2 2 2 2 f f f f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f 2 f 2 f 2 1 2 f
        f 2 2 f f 2 2 2 2 1 1 2 1 1 1 1 1 2 2 2 f f f f f 2 2 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f 2 2 f f 2 2 2 2 1 1 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 1 2 1 2 1 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f 2 f b f f 2 2 2 2 2 2 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 1 1 2 1 1 2 2 2 2 2 2 2 2 2 2 2 2 f f f f f f
        f 2 f f f f 2 2 2 2 2 2 2 2 b 2 b 2 2 2 2 2 2 2 2 2 2 1 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 f b f b f f
        f 2 2 f f 2 2 2 2 2 2 2 2 f f f f f f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f f f f f f
        f 2 2 2 2 2 2 2 2 2 2 2 b f f f f f f b 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f f f f f f
        f 2 b b b b 2 f f 2 2 2 2 f f f f f f 2 2 2 2 f f f f f f f f f f f f f f f f f f f 2 2 2 2 2 2 2 f
        f 2 b d d b 2 2 2 2 2 2 b f f f f f f b 2 2 2 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 6 f 2 2 f f f f f f
        f 2 b d d b 2 f f 2 2 2 2 f f f f f f 2 2 2 2 f b b b b b b b b b b b b b b b b b f 2 2 f b f b f f
        f 2 b d d b 2 2 2 2 2 2 2 f f f f f f 2 2 2 2 f f f f f f f f f f f f f f f f f f f 2 2 f f f f f f
        f 2 b b b b 2 f f 2 2 2 2 2 b 2 b 2 2 2 2 2 2 f f f f f f f f f f f f f f f f f f f 2 2 f f f f f f
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 f
        f 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 f
        f 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 2 2 b 1 1 b 2 f
        f 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 2 2 b b b b 2 f
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f f
        f f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f f
        f f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f 2 f 1 1 1 1 f f
        f f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 f f 2 f 2 f 2 2 2 2 f f
        f f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 1 1 2 f 2 f f 2 2 f f 2 f 2 5 5 2 f f
        f f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 1 1 1 1 f 2 f 8 8 8 8 f 2 f 2 1 1 2 f 2 f f 2 2 f f 2 f 5 5 5 5 f f
        f f 2 f f 2 f 2 f 2 2 2 2 f 2 f 1 f f 1 f 2 f 8 1 8 8 f 2 f 2 2 2 2 f 2 f f f f f f 2 f 5 5 5 5 f f
        f f f b f f f 2 f 2 f f 2 f 2 f 1 f f 1 f 2 f 8 8 8 8 f 2 f 2 1 1 2 f 2 f f f f f f 2 f 2 5 5 2 f f
        f f f f f f f 2 f f b f f f 2 f 1 1 1 1 f 2 f 8 8 8 8 f 2 f 2 1 1 2 f 2 f f 5 5 f f 2 f 2 2 2 2 f f
        f f 2 f f 2 f 2 f f f f f f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f f 5 5 f f 2 f 2 2 2 2 f f
        f f 2 2 2 2 f 2 f 2 f f 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 1 1 2 f 2 f f f f f f 2 f 2 8 8 2 f f
        f f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 1 1 1 1 f 2 f f b f f f 2 f 2 1 1 2 f 2 f f f f f f 2 f 8 8 8 8 f f
        f f f f 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f f f f f f 2 f 2 2 2 2 f 2 f f 7 7 f f 2 f 8 8 8 8 f f
        f f f f 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 1 1 2 f 2 f f 7 7 f f 2 f 2 8 8 2 f f
        f f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 2 2 2 f 2 f 2 1 1 2 f 2 f 2 f f 2 f 2 f 2 2 2 2 f f
        f f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f 2 f f f f f f f
        f 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 f
        f f f f f f f f f f f f f f 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 f f f f f f f f f f f f f f
        f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f f
        . . b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b
        . . b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b b
    `
    export function edubit(t: Image, x: number, y: number) {
        t.drawTransparentImage(EDUBIT, x, y)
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
