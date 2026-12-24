// Auto-generated. Do not edit.
declare namespace ledmatrix {

    /**
     * Start scanning the LED matrix (safe to call more than once).
     */
    //% shim=ledmatrix::start
    function start(): void;

    /**
     * Set one row of the picture: bit 4 = left column ... bit 0 = right column.
     */
    //% shim=ledmatrix::setRow
    function setRow(row: int32, bits: int32): void;
}

// Auto-generated. Do not edit. Really.
