// Plain Rust → WASM: no wasm-bindgen, no glue JS. Just C-ABI functions
// exported from a cdylib and loaded in the browser via
// `WebAssembly.instantiateStreaming`.

#[no_mangle]
pub extern "C" fn pipe_collides(
    fish_x: f64,
    fish_y: f64,
    fish_size: f64,
    pipe_x: f64,
    pipe_width: f64,
    gap_y: f64,
    gap_size: f64,
) -> i32 {
    let fish_left = fish_x;
    let fish_right = fish_x + fish_size;
    let fish_top = fish_y;
    let fish_bottom = fish_y + fish_size;

    if pipe_x + pipe_width < fish_left || pipe_x > fish_right {
        return 0;
    }

    let gap_top = gap_y - gap_size / 2.0;
    let gap_bottom = gap_y + gap_size / 2.0;

    if fish_top < gap_top || fish_bottom > gap_bottom {
        1
    } else {
        0
    }
}
