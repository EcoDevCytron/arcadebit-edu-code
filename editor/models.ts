// ============================================================
//  EDU:CODE - editor settings
//  There is one kind of device (the EDU:BIT), so the only
//  setting is Basic / Advanced mode.
// ============================================================

namespace models {
    /** Advanced mode: the tile picker also offers "my number" tiles
     *  (motor power %, any time, any servo angle) */
    export let advanced = false

    export function setAdvanced(on: boolean) {
        advanced = on
        settings.writeNumber("eadv", on ? 1 : 0)
    }

    export function init() {
        advanced = settings.exists("eadv") && settings.readNumber("eadv") == 1
    }

    export function name(): string {
        return "EDU:BIT"
    }

    export function boardName(b: number): string {
        return b == zproto.BOARD_EDUBIT ? "EDU:BIT" : b == zproto.BOARD_NONE ? "no EDU:BIT?" : ""
    }
}
