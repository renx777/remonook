fn main() {
    let target = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    if target == "macos" || target == "ios" {
        println!("cargo:rerun-if-changed=src/lesson_capture_apple.m");
        cc::Build::new()
            .file("src/lesson_capture_apple.m")
            .flag("-fobjc-arc")
            .flag("-fblocks")
            .compile("remonook_lesson_capture");
        println!("cargo:rustc-link-lib=framework=WebKit");
        let ui = if target == "ios" { "UIKit" } else { "AppKit" };
        println!("cargo:rustc-link-lib=framework={ui}");
    }
    tauri_build::build()
}
