// ============================================================
//  EDU:CODE - editor settings
//  Which board you code (EDU:BIT or REKA:BIT), and Basic /
//  Advanced mode.
// ============================================================

namespace models {
    /** Advanced mode: the tile picker also offers "my number" tiles
     *  (motor power %, any time, any servo angle, any pin, any level) */
    export let advanced = false
    /** tid.BOARD_EDUBIT_K or tid.BOARD_REKABIT_K */
    export let board = tid.BOARD_EDUBIT_K

    export function setAdvanced(on: boolean) {
        advanced = on
        settings.writeNumber("eadv", on ? 1 : 0)
    }

    export function setBoard(b: number) {
        board = b == tid.BOARD_REKABIT_K ? b : tid.BOARD_EDUBIT_K
        settings.writeNumber("ebrd", board)
    }

    export function reka(): boolean {
        return board == tid.BOARD_REKABIT_K
    }

    export function init() {
        advanced = settings.exists("eadv") && settings.readNumber("eadv") == 1
        board = settings.exists("ebrd") && settings.readNumber("ebrd") == tid.BOARD_REKABIT_K ? tid.BOARD_REKABIT_K : tid.BOARD_EDUBIT_K
    }

    /** the board being coded */
    export function name(): string {
        return reka() ? "REKA:BIT" : "EDU:BIT"
    }

    export function boardName(b: number): string {
        return b == zproto.BOARD_EDUBIT ? name() : b == zproto.BOARD_NONE ? "no board?" : ""
    }
}
