// ============================================================
//  EDU:CODE - shared definitions (tile ids, radio protocol)
//  This file is copied into both editor/ and edubit/ by their
//  build scripts. Edit it HERE only, then rebuild both hex files.
// ============================================================

namespace tid {
    export const NONE = 0

    // ---------- WHEN: sensors ----------
    export const S_ALWAYS = 1      // used when the WHEN side is empty
    export const S_START = 2       // page starts
    export const S_BTN_A = 3       // EDU:BIT micro:bit button A
    export const S_BTN_B = 4       // EDU:BIT micro:bit button B
    export const S_LOGO = 5        // touch logo
    export const S_SHAKE = 6
    export const S_SOUND = 7       // Sound Bit (P1): loud / quiet
    export const S_IR = 8          // IR Bit (P8): something in front / clear
    export const S_KNOB = 9        // Potentio Bit (P2): low / middle / high, or turned
    export const S_LIGHT = 10      // light level (micro:bit LED matrix)
    export const S_TIMER = 11
    export const S_RADIO = 12      // number received from another micro:bit
    export const S_REMOTE = 13     // button pressed on the ARCADE:BIT

    // ---------- WHEN: filters ----------
    export const F_LOUD = 20       // a loud sound (clap)
    export const F_QUIET = 21      // no loud sound for 1 second
    export const F_IR_ON = 22      // IR sensor triggered (something close)
    export const F_IR_OFF = 23     // IR sensor clear
    export const F_KNOB_LOW = 24   // knob turned to the low third
    export const F_KNOB_MID = 25
    export const F_KNOB_HIGH = 26
    export const F_DARK = 29
    export const F_BRIGHT = 30
    export const F_R_UP = 31       // remote buttons
    export const F_R_DOWN = 32
    export const F_R_LEFT = 33
    export const F_R_RIGHT = 34
    export const F_R_A = 35
    export const F_R_B = 36

    // ---------- DO: actuators ----------
    export const A_FORWARD = 40    // motor(s) forward
    export const A_BACKWARD = 41   // motor(s) backward
    export const A_STOP = 46       // stop motor(s)
    export const A_TRAFFIC = 47    // Traffic Light Bit: red P14, yellow P15, green P16
    export const A_RGB = 48        // RGB Bit: 4 pixels on P13
    export const A_SHOW = 49       // 5x5 LED picture (followed by 4 data bytes)
    export const A_SOUND = 50      // buzzer
    export const A_SERVO = 51      // servo S1..S3
    export const A_RADIO = 52
    export const A_PAGE = 53
    export const A_GRAPH = 54      // LED meter: a sensor level as a bar on the 5x5 LEDs

    // ---------- DO: modifiers ----------
    export const M_SPEED_1 = 60    // .. M_SPEED_5 = 64
    export const M_SPEED_5 = 64
    export const M_T_QUARTER = 65  // 1/4 second (stacks)
    export const M_T_1S = 66       // 1 second (stacks)
    export const M_T_5S = 67       // 5 seconds (stacks)
    export const M_ON = 68
    export const M_OFF = 69
    export const M_TOGGLE = 70
    export const M_M1 = 71         // motor M1
    export const M_M2 = 72         // motor M2
    export const M_RED = 73        // colours 73..80
    export const M_ORANGE = 74
    export const M_YELLOW = 75
    export const M_GREEN = 76
    export const M_BLUE = 77
    export const M_PURPLE = 78
    export const M_WHITE = 79
    export const M_BLACK = 80      // LED off
    export const M_SND_BEEP = 81   // sounds 81..92
    export const M_SND_HORN = 82
    export const M_SND_SIREN = 83
    export const M_SND_HAPPY = 84
    export const M_SND_SAD = 85
    export const M_SND_GIGGLE = 86
    export const M_SND_HELLO = 87
    export const M_SND_TWINKLE = 88
    export const M_SND_YAWN = 89
    export const M_SND_SPRING = 90
    export const M_SND_SOARING = 91
    export const M_SND_MYSTERY = 92
    export const M_S1 = 93         // servo channels 93..95
    export const M_S3 = 95
    export const M_ANG_0 = 97      // angles 0,45,90,135,180 -> 97..101
    export const M_ANG_180 = 101
    export const M_RAINBOW = 102   // RGB: red, yellow, green, indigo
    export const M_ROTATE = 103    // RGB: move every colour one pixel along
    export const M_SRC_KNOB = 104  // "use the knob": speed, angle, brightness or meter
    export const M_SRC_SOUND = 105 // meter: sound level
    export const M_SRC_LIGHT = 106 // meter: light level

    // numbers 1..5 (used by radio WHEN/DO and page switching)
    export const N_1 = 110
    export const N_5 = 114

    // ---------- "my number" tiles (Advanced mode) ----------
    // In a program image each is followed by one value byte. In memory
    // (editor lists, EDU:BIT rules) the value is kept above the id:
    // id | value << 8, so `x & 0xff` is the tile and `x >> 8` its number.
    export const M_POWER = 115     // motor power 0..100 %
    export const M_TIME = 116      // time in tenths of a second, 1..250 (0.1 s .. 25 s)
    export const M_ANGLE = 117     // servo angle 0..180 degrees

    export function hasValue(id: number): boolean {
        id = id & 0xff
        return id >= M_POWER && id <= M_ANGLE
    }
    export function base(x: number): number { return x & 0xff }
    export function valueOf(x: number): number { return x >> 8 }
    export function withValue(id: number, v: number): number { return (id & 0xff) | (v << 8) }
    export function minValue(id: number): number { return (id & 0xff) == M_TIME ? 1 : 0 }
    export function maxValue(id: number): number {
        id = id & 0xff
        return id == M_POWER ? 100 : id == M_TIME ? 250 : 180
    }
    export function defaultValue(id: number): number {
        id = id & 0xff
        return id == M_POWER ? 60 : id == M_TIME ? 15 : 90
    }

    /** servo tile -> channel 1..3, or 0 if it is not a servo channel tile */
    export function servoNum(id: number): number {
        if (id >= M_S1 && id <= M_S3) return id - M_S1 + 1
        return 0
    }

    // ---------- program image ----------
    //   [PROG_MAGIC, PROG_VERSION, 0 (reserved), NUM_PAGES, page...]
    //   page: [rule count, rule...]
    //   rule: [n WHEN bytes, WHEN tiles..., n DO bytes, DO tiles...]
    //   "my number" tiles are followed by their value byte,
    //   a "show picture" tile by the 4 picture bytes (UInt32LE).
    export const PROG_MAGIC = 0x45  // 'E' (ROBOT:CODE programs use 'Z': they are refused)
    export const PROG_VERSION = 1
    export const NUM_PAGES = 5
    export const MAX_RULES = 12     // per page
    export const MAX_WHEN = 3       // sensor + 2 filters
    export const MAX_DO = 5         // actuator + 4 modifiers
}

// ------------------------------------------------------------
//  Radio protocol. Every packet: radio.sendBuffer(payload),
//  serial numbers ON, so each side knows who sent it.
//  payload[0] = message type, payload[1..4] = target serial
//  (Int32LE, 0 = everyone).
//  EDU:CODE uses its own radio group, so it never mixes with
//  ROBOT:CODE robots in the same classroom.
// ------------------------------------------------------------
namespace zproto {
    export const GROUP = 148

    export const DISCOVER = 1   // arcade -> all     [t, 0000]
    export const HELLO = 2      // edubit -> arcade  [t, target, rssi, state, name(5), board]
    export const IDENTIFY = 3   // arcade -> edubit  [t, target]

    // pairing with a passcode: the EDU:BIT shows 4 digits on its LEDs,
    // the student types them on the ARCADE:BIT. An EDU:BIT only obeys
    // ARCADE:BITs that typed its code (it remembers the last 4).
    export const PAIR_REQ = 4    // arcade -> edubit  [t, target]
    export const PAIR_SHOW = 5   // edubit -> arcade  [t, target]            code is on the LEDs
    export const PAIR_CODE = 6   // arcade -> edubit  [t, target, d0, d1, d2, d3]
    export const PAIR_RES = 7    // edubit -> arcade  [t, target, result]    PR_* below
    export const NEED_PAIR = 8   // edubit -> arcade  [t, target]            "type my passcode first"
    export const PR_WRONG = 0
    export const PR_OK = 1
    export const PR_EXPIRED = 2  // no code showing (timed out): ask again
    export const PR_LOCKED = 3   // too many wrong tries: ask again for a new code
    export const PAIR_TRIES = 5
    export const PAIR_MS = 60000 // a code is shown for 1 minute

    export const PROG_BEGIN = 16 // arcade -> edubit [t, target, xfer, lenLo, lenHi, sumLo, sumHi]
    export const PROG_CHUNK = 17 // arcade -> edubit [t, target, xfer, idx, data(<=12)]
    export const PROG_END = 18   // arcade -> edubit [t, target, xfer]
    export const ACK = 19        // edubit -> arcade [t, target, xfer, idx, ok]  ok: 0 bad, 1 ok

    export const RUN = 32        // arcade -> edubit [t, target]
    export const STOP = 33       // arcade -> edubit [t, target]
    export const DRIVE = 34      // arcade -> edubit [t, target, M1(int8), M2(int8), flags]
    export const REMOTE = 35     // arcade -> edubit [t, target, button(F_R_*)]

    // edubit -> arcade [t, target, sound, knob, page, state, light, running, flags]
    // sound and knob: 0..255 (analog reading / 4), flags: SF_* below
    export const STATUS = 48

    export const CHUNK_DATA = 12
    export const ACK_END = 255   // idx used to acknowledge PROG_END

    // EDU:BIT states (HELLO / STATUS)
    export const ST_IDLE = 0     // no program yet
    export const ST_RUNNING = 1
    export const ST_STOPPED = 2
    export const ST_DRIVING = 3

    // HELLO board byte
    export const BOARD_NONE = 0     // no EDU:BIT found on I2C (a bare micro:bit)
    export const BOARD_EDUBIT = 1   // EDU:BIT coprocessor at I2C 0x08 answers

    // STATUS flags
    export const SF_IR = 1          // IR sensor triggered
    export const SF_POWER = 2       // EDU:BIT power switch on
    export const SF_BOARD = 4       // EDU:BIT found

    // DRIVE flags
    export const DF_LIGHTS = 1      // traffic lights on
    export const DF_HORN = 2
}
