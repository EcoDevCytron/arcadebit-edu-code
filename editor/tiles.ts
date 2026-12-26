// ============================================================
//  EDU:CODE - tile catalogue and grammar
//  Which tiles exist, what they are called, and which tiles
//  may follow which (the "rules" of the picture language).
// ============================================================

namespace tiles {
    export const K_SENSOR = 0
    export const K_FILTER = 1
    export const K_ACT = 2
    export const K_MOD = 3
    export const K_TRASH = 4

    // modifier / filter groups
    const G_SOUNDF = 1
    const G_IR = 2
    const G_LIGHT = 3
    const G_KNOBF = 4
    const G_NUM = 5
    const G_RBTN = 6
    const G_SPEED = 7
    const G_TIME = 8
    const G_ONOFF = 9
    const G_MOTOR = 10
    const G_COLOR = 11
    const G_SOUND = 12
    const G_SERVO = 13
    const G_ANGLE = 14
    const G_RGBFX = 15
    const G_MYTIME = 16      // "my time": one per rule, adds to the preset times
    const G_SRC = 17         // knob / sound / light / level as the number
    const G_PIN = 18         // REKA:BIT Grove port or "my pin"
    const G_LEVELF = 19      // level above / below
    const G_PINF = 20        // on/off sensor: on / off

    export const TRASH = 127

    export const SENSORS = [tid.S_START, tid.S_BTN_A, tid.S_BTN_B, tid.S_LOGO, tid.S_SHAKE, tid.S_SOUND,
        tid.S_IR, tid.S_KNOB, tid.S_LEVEL, tid.S_PIN_IN, tid.S_LIGHT, tid.S_TIMER, tid.S_REMOTE, tid.S_RADIO]

    export const ACTUATORS = [tid.A_TRAFFIC, tid.A_RGB, tid.A_SHOW, tid.A_GRAPH, tid.A_SOUND,
        tid.A_FORWARD, tid.A_BACKWARD, tid.A_STOP, tid.A_SERVO, tid.A_PIN_OUT, tid.A_PIN_SOUND, tid.A_RADIO, tid.A_PAGE]

    /** tiles only the EDU:BIT has the parts for */
    const EDUBIT_ONLY = [tid.S_SOUND, tid.S_IR, tid.S_KNOB, tid.A_TRAFFIC, tid.M_SRC_KNOB, tid.M_SRC_SOUND]
    /** tiles only the REKA:BIT has the parts for */
    const REKABIT_ONLY = [tid.S_LEVEL, tid.S_PIN_IN, tid.A_PIN_OUT, tid.A_PIN_SOUND, tid.M_S4, tid.M_PIN, tid.M_SRC_LEVEL]

    /** can the board being coded use this tile? */
    export function onBoard(id: number): boolean {
        id = tid.base(id)
        if (models.reka()) return EDUBIT_ONLY.indexOf(id) < 0
        return REKABIT_ONLY.indexOf(id) < 0 && !tid.portNum(id)
    }

    /** the WHEN sensor of the rule being edited (DO tiles may depend on it) */
    export let whenHead = 0

    // every filter/modifier, in picker order
    const OPTIONS = [
        tid.F_LOUD, tid.F_QUIET, tid.F_IR_ON, tid.F_IR_OFF,
        tid.F_KNOB_LOW, tid.F_KNOB_MID, tid.F_KNOB_HIGH,
        tid.F_DARK, tid.F_BRIGHT,
        tid.F_R_UP, tid.F_R_DOWN, tid.F_R_LEFT, tid.F_R_RIGHT, tid.F_R_A, tid.F_R_B,
        tid.M_M1, tid.M_M2,
        60, 61, 62, 63, 64, tid.M_POWER,
        tid.M_T_QUARTER, tid.M_T_1S, tid.M_T_5S, tid.M_TIME,
        tid.M_ON, tid.M_OFF, tid.M_TOGGLE,
        73, 74, 75, 76, 77, 78, 79, 80,
        tid.M_RAINBOW, tid.M_ROTATE,
        81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92,
        93, 94, 95, 96,
        140, 141, 142, 143, 144, tid.M_PIN,
        tid.F_ON, tid.F_OFF,
        130, 131, 132, tid.M_ABOVE, 133, 134, 135, tid.M_BELOW,
        tid.M_BLINK,
        97, 98, 99, 100, 101, tid.M_ANGLE,
        tid.M_SRC_KNOB, tid.M_SRC_LEVEL, tid.M_SRC_SOUND, tid.M_SRC_LIGHT,
        110, 111, 112, 113, 114
    ]

    export function groupOf(id: number): number {
        id = tid.base(id)
        if (id == tid.M_POWER) return G_SPEED
        if (id == tid.M_TIME) return G_MYTIME
        if (id == tid.M_ANGLE) return G_ANGLE
        if (tid.portNum(id) || id == tid.M_PIN) return G_PIN
        if ((id >= tid.F_ABOVE_25 && id <= tid.F_BELOW_75) || id == tid.M_ABOVE || id == tid.M_BELOW) return G_LEVELF
        if (id == tid.F_ON || id == tid.F_OFF) return G_PINF
        if (id == tid.M_BLINK) return G_ONOFF
        if (id == tid.M_SRC_LEVEL) return G_SRC
        if (id == tid.F_LOUD || id == tid.F_QUIET) return G_SOUNDF
        if (id == tid.F_IR_ON || id == tid.F_IR_OFF) return G_IR
        if (id >= tid.F_KNOB_LOW && id <= tid.F_KNOB_HIGH) return G_KNOBF
        if (id == tid.F_DARK || id == tid.F_BRIGHT) return G_LIGHT
        if (id >= tid.F_R_UP && id <= tid.F_R_B) return G_RBTN
        if (id >= tid.M_SPEED_1 && id <= tid.M_SPEED_5) return G_SPEED
        if (id >= tid.M_T_QUARTER && id <= tid.M_T_5S) return G_TIME
        if (id >= tid.M_ON && id <= tid.M_TOGGLE) return G_ONOFF
        if (id == tid.M_M1 || id == tid.M_M2) return G_MOTOR
        if (id >= tid.M_RED && id <= tid.M_BLACK) return G_COLOR
        if (id == tid.M_RAINBOW || id == tid.M_ROTATE) return G_RGBFX
        if (id >= tid.M_SND_BEEP && id <= tid.M_SND_MYSTERY) return G_SOUND
        if (tid.servoNum(id)) return G_SERVO
        if (id >= tid.M_ANG_0 && id <= tid.M_ANG_180) return G_ANGLE
        if (id >= tid.M_SRC_KNOB && id <= tid.M_SRC_LIGHT) return G_SRC
        if (id >= tid.N_1 && id <= tid.N_5) return G_NUM
        return 0
    }

    export function isMotion(id: number) {
        return id == tid.A_FORWARD || id == tid.A_BACKWARD
    }

    // [group, max, group, max, ...] allowed after a sensor or actuator
    function limits(head: number): number[] {
        switch (head) {
            case tid.S_SOUND: return [G_SOUNDF, 1]
            case tid.S_IR: return [G_IR, 1]
            case tid.S_KNOB: return [G_KNOBF, 1]
            case tid.S_LIGHT: return [G_LIGHT, 1]
            case tid.S_TIMER: return [G_TIME, 2, G_MYTIME, 1]
            case tid.S_RADIO: return [G_NUM, 1]
            case tid.S_REMOTE: return [G_RBTN, 1]
            case tid.A_TRAFFIC: return [G_COLOR, 3, G_ONOFF, 1]
            case tid.A_RGB: return [G_COLOR, 4, G_RGBFX, 1, G_SRC, 1]
            case tid.A_GRAPH: return [G_SRC, 1]
            case tid.A_SOUND: return [G_SOUND, 3]
            case tid.A_STOP: return [G_MOTOR, 1]
            case tid.A_SERVO: return [G_SERVO, 1, G_PIN, 1, G_ANGLE, 1, G_SRC, 1]
            case tid.S_LEVEL: return [G_PIN, 1, G_LEVELF, 1]
            case tid.S_PIN_IN: return [G_PIN, 1, G_PINF, 1]
            case tid.A_PIN_OUT: return [G_PIN, 1, G_ONOFF, 1, G_TIME, 2, G_MYTIME, 1]
            case tid.A_PIN_SOUND: return [G_PIN, 1, G_SOUND, 3]
            case tid.A_RADIO: return [G_NUM, 1]
            case tid.A_PAGE: return [G_NUM, 1]
        }
        if (isMotion(head)) return [G_MOTOR, 1, G_SPEED, 1, G_SRC, 1, G_TIME, 3, G_MYTIME, 1]
        return []
    }

    /** some tiles of a group only make sense after some heads */
    function fitsHead(head: number, o: number): boolean {
        if (!onBoard(o)) return false
        // the traffic light has red, yellow and green only, and no blinking
        if (head == tid.A_TRAFFIC && groupOf(o) == G_COLOR) return o == tid.M_RED || o == tid.M_YELLOW || o == tid.M_GREEN
        if (head == tid.A_TRAFFIC && o == tid.M_BLINK) return false
        // only the meter can show sound or light; the others use the knob or level
        if (head != tid.A_GRAPH && (o == tid.M_SRC_SOUND || o == tid.M_SRC_LIGHT)) return false
        // "use the level" needs a level sensor in WHEN
        if (o == tid.M_SRC_LEVEL && whenHead != tid.S_LEVEL) return false
        // a level is read on P0, P1 or P2 only
        if (head == tid.S_LEVEL && tid.portNum(o) > 3) return false
        return true
    }

    /** a servo goes on a servo channel S1..S4 or on a port, not both */
    function clashes(list: number[], slot: number, o: number): boolean {
        const g = groupOf(o)
        if (g != G_SERVO && g != G_PIN) return false
        const other = g == G_SERVO ? G_PIN : G_SERVO
        for (let j = 1; j < list.length; j++) if (j != slot && groupOf(list[j]) == other) return true
        return false
    }

    /** "my pin" tile: the pins it may pick after this head */
    export function pinsFor(head: number): number[] {
        return head == tid.S_LEVEL ? tid.ANALOG_PINS : tid.PINS
    }

    function maxFor(head: number, group: number): number {
        const l = limits(head)
        for (let i = 0; i < l.length; i += 2) if (l[i] == group) return l[i + 1]
        return 0
    }

    /** Options for slot `slot` of a tile list (slot 0 = sensor/actuator). */
    export function choices(list: number[], slot: number, isWhen: boolean): number[] {
        const out: number[] = []
        if (slot == 0) {
            const src = isWhen ? SENSORS : ACTUATORS
            for (let i = 0; i < src.length; i++) if (onBoard(src[i])) out.push(src[i])
        } else {
            const head = list[0]
            for (let i = 0; i < OPTIONS.length; i++) {
                const o = OPTIONS[i]
                const g = groupOf(o)
                const max = maxFor(head, g)
                if (max == 0 || !fitsHead(head, o) || clashes(list, slot, o)) continue
                if (tid.hasValue(o) && !models.advanced) continue      // Basic mode: presets only
                let used = 0
                for (let j = 1; j < list.length; j++)
                    if (j != slot && groupOf(list[j]) == g) used++
                if (used < max) out.push(o)
            }
        }
        if (slot < list.length) out.push(TRASH)
        return out
    }

    /** Can another tile be added at the end of this list? */
    export function canAppend(list: number[], isWhen: boolean): boolean {
        if (list.length == 0) return true
        if (list.length >= (isWhen ? tid.MAX_WHEN : tid.MAX_DO)) return false
        return choices(list, list.length, isWhen).length > 0
    }

    /** After the head tile changed: drop following tiles that no longer fit. */
    export function cleanup(list: number[]) {
        if (list.length == 0) return
        const head = list[0]
        const keep: number[] = [head]
        for (let i = 1; i < list.length; i++) {
            const g = groupOf(list[i])
            const max = maxFor(head, g)
            if (!fitsHead(head, list[i]) || clashes(keep, -1, list[i])) continue
            let used = 0
            for (let j = 1; j < keep.length; j++) if (groupOf(keep[j]) == g) used++
            if (used < max) keep.push(list[i])
        }
        while (list.length > 0) list.pop()
        for (let i = 0; i < keep.length; i++) list.push(keep[i])
    }

    export function kindOf(id: number, slot: number, isWhen: boolean): number {
        if (id == TRASH) return K_TRASH
        if (slot == 0) return isWhen ? K_SENSOR : K_ACT
        return isWhen ? K_FILTER : K_MOD
    }

    /** "2.5" from tenths of a second (no ".0") */
    export function tenths(v: number): string {
        const s = "" + Math.idiv(v, 10)
        return v % 10 == 0 ? s : s + "." + (v % 10)
    }

    /** a placed "my number" tile, with its number */
    export function valueName(x: number): string {
        const v = tid.valueOf(x)
        switch (tid.base(x)) {
            case tid.M_POWER: return "power " + v + "%"
            case tid.M_TIME: return tenths(v) + (v == 10 ? " second" : " seconds")
            case tid.M_ANGLE: return v + " degrees"
            case tid.M_ABOVE: return "level above " + v + "%"
            case tid.M_BELOW: return "level below " + v + "%"
            case tid.M_PIN: return "pin P" + v
        }
        return "?"
    }

    /** name in the tile picker ("my number" tiles have no number yet) */
    export function pickName(id: number): string {
        switch (id) {
            case tid.M_POWER: return "my power: 0-100%"
            case tid.M_TIME: return "my time: 0.1-25 s"
            case tid.M_ANGLE: return "my angle: 0-180 deg"
            case tid.M_ABOVE: return "my level: above 0-100%"
            case tid.M_BELOW: return "my level: below 0-100%"
            case tid.M_PIN: return "my pin: P0 to P16"
        }
        return name(id)
    }

    export function name(id: number): string {
        if (tid.hasValue(id)) return valueName(id)
        switch (id) {
            case TRASH: return "remove"
            case tid.S_ALWAYS: return "always"
            case tid.S_START: return "page starts"
            case tid.S_BTN_A: return models.name() + " button A"
            case tid.S_BTN_B: return models.name() + " button B"
            case tid.S_LOGO: return "logo touched"
            case tid.S_SHAKE: return "shaken"
            case tid.S_SOUND: return "sound sensor"
            case tid.S_IR: return "IR sensor"
            case tid.S_KNOB: return "knob (turned)"
            case tid.S_LIGHT: return "light level"
            case tid.S_TIMER: return "timer"
            case tid.S_RADIO: return "radio number"
            case tid.S_REMOTE: return "ARCADE:BIT button"
            case tid.S_LEVEL: return "level sensor (port)"
            case tid.S_PIN_IN: return "on/off sensor (port)"
            case tid.F_ON: return "on (pressed)"
            case tid.F_OFF: return "off (released)"
            case tid.A_PIN_OUT: return "output on a port"
            case tid.A_PIN_SOUND: return "buzzer on a port"
            case tid.M_BLINK: return "blink"
            case tid.M_SRC_LEVEL: return "use the level"
            case tid.F_LOUD: return "loud (clap)"
            case tid.F_QUIET: return "quiet for 1 second"
            case tid.F_IR_ON: return "something in front"
            case tid.F_IR_OFF: return "nothing in front"
            case tid.F_KNOB_LOW: return "knob low"
            case tid.F_KNOB_MID: return "knob middle"
            case tid.F_KNOB_HIGH: return "knob high"
            case tid.F_DARK: return "dark"
            case tid.F_BRIGHT: return "bright"
            case tid.F_R_UP: return "up"
            case tid.F_R_DOWN: return "down"
            case tid.F_R_LEFT: return "left"
            case tid.F_R_RIGHT: return "right"
            case tid.F_R_A: return "A"
            case tid.F_R_B: return "B"
            case tid.A_FORWARD: return "motor forward"
            case tid.A_BACKWARD: return "motor backward"
            case tid.A_STOP: return "stop motor"
            case tid.A_TRAFFIC: return "traffic light"
            case tid.A_RGB: return "RGB pixels"
            case tid.A_SHOW: return "show picture"
            case tid.A_GRAPH: return "LED meter"
            case tid.A_SOUND: return "play sound"
            case tid.A_SERVO: return "servo"
            case tid.A_RADIO: return "send radio number"
            case tid.A_PAGE: return "switch page"
            case tid.M_T_QUARTER: return "1/4 second"
            case tid.M_T_1S: return "1 second"
            case tid.M_T_5S: return "5 seconds"
            case tid.M_ON: return "on"
            case tid.M_OFF: return "off"
            case tid.M_TOGGLE: return "toggle"
            case tid.M_M1: return "motor M1 only"
            case tid.M_M2: return "motor M2 only"
            case tid.M_RED: return "red"
            case tid.M_ORANGE: return "orange"
            case tid.M_YELLOW: return "yellow"
            case tid.M_GREEN: return "green"
            case tid.M_BLUE: return "blue"
            case tid.M_PURPLE: return "purple"
            case tid.M_WHITE: return "white"
            case tid.M_BLACK: return "off (black)"
            case tid.M_RAINBOW: return "rainbow"
            case tid.M_ROTATE: return "rotate colours"
            case tid.M_SRC_KNOB: return "use the knob"
            case tid.M_SRC_SOUND: return "sound level"
            case tid.M_SRC_LIGHT: return "light level"
            case tid.M_SND_BEEP: return "beep"
            case tid.M_SND_HORN: return "car horn"
            case tid.M_SND_SIREN: return "siren"
            case tid.M_SND_HAPPY: return "happy"
            case tid.M_SND_SAD: return "sad"
            case tid.M_SND_GIGGLE: return "giggle"
            case tid.M_SND_HELLO: return "hello"
            case tid.M_SND_TWINKLE: return "twinkle"
            case tid.M_SND_YAWN: return "yawn"
            case tid.M_SND_SPRING: return "spring"
            case tid.M_SND_SOARING: return "soaring"
            case tid.M_SND_MYSTERY: return "mysterious"
        }
        if (id >= tid.M_SPEED_1 && id <= tid.M_SPEED_5) return "speed " + (id - tid.M_SPEED_1 + 1)
        if (tid.servoNum(id)) return "servo S" + tid.servoNum(id) + " only"
        if (tid.portNum(id)) return "port " + tid.PORT_NAMES[tid.portNum(id) - 1]
        if (id >= tid.F_ABOVE_25 && id <= tid.F_ABOVE_75) return "level above " + ((id - tid.F_ABOVE_25 + 1) * 25) + "%"
        if (id >= tid.F_BELOW_25 && id <= tid.F_BELOW_75) return "level below " + ((id - tid.F_BELOW_25 + 1) * 25) + "%"
        if (id >= tid.M_ANG_0 && id <= tid.M_ANG_180) return ((id - tid.M_ANG_0) * 45) + " degrees"
        if (id >= tid.N_1 && id <= tid.N_5) return "number " + (id - tid.N_1 + 1)
        return "?"
    }
}
