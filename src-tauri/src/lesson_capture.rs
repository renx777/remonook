// Snapshots are limited to the bundled main webview. The lesson crops and encodes
// the result in memory before using the normal attachment save.
#[tauri::command]
pub async fn lesson_capture(window: tauri::WebviewWindow) -> Result<tauri::ipc::Response, String> {
    let url = window.url().map_err(|err| err.to_string())?;
    if window.label() != "main"
        || !matches!(
            (url.scheme(), url.host_str()),
            ("tauri", Some("localhost")) | ("http" | "https", Some("tauri.localhost"))
        )
    {
        return Err("Open the video in the RemoNook window to capture it.".into());
    }
    #[cfg(any(target_os = "windows", target_os = "macos", target_os = "ios"))]
    {
        let (sender, mut result) = tauri::async_runtime::channel(1);
        window
            .with_webview(move |view| platform::capture(view, sender))
            .map_err(|err| err.to_string())?;
        return result
            .recv()
            .await
            .ok_or_else(|| "The app could not capture this frame.".to_string())?
            .map(tauri::ipc::Response::new);
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "ios")))]
    Err("Video capture is unavailable on this device.".into())
}

#[cfg(any(target_os = "windows", target_os = "macos", target_os = "ios"))]
type CaptureResult = tauri::async_runtime::Sender<Result<Vec<u8>, String>>;
#[cfg(any(target_os = "windows", target_os = "macos", target_os = "ios"))]
const MAX_CAPTURE: usize = 16 * 1024 * 1024;

#[cfg(target_os = "windows")]
mod platform {
    use super::{CaptureResult, MAX_CAPTURE};
    use webview2_com::{
        CapturePreviewCompletedHandler,
        Microsoft::Web::WebView2::Win32::COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_JPEG,
    };
    use windows::Win32::{
        Foundation::HGLOBAL,
        System::Com::{
            IStream, STREAM_SEEK_END, STREAM_SEEK_SET, StructuredStorage::CreateStreamOnHGlobal,
        },
    };

    pub fn capture(view: tauri::webview::PlatformWebview, sender: CaptureResult) {
        let completion_sender = sender.clone();
        let started = unsafe {
            (|| -> windows::core::Result<()> {
                let webview = view.controller().CoreWebView2()?;
                let stream = CreateStreamOnHGlobal(HGLOBAL::default(), true)?;
                let completed_stream = stream.clone();
                let handler = CapturePreviewCompletedHandler::create(Box::new(move |status| {
                    let result = status.map_err(|err| err.to_string()).and_then(|()| read(&completed_stream));
                    let _ = completion_sender.try_send(result);
                    Ok(())
                }));
                webview.CapturePreview(COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_JPEG, &stream, &handler)
            })()
        };
        if let Err(err) = started {
            let _ = sender.try_send(Err(err.to_string()));
        }
    }

    fn read(stream: &IStream) -> Result<Vec<u8>, String> {
        let mut size = 0u64;
        unsafe {
            stream.Seek(0, STREAM_SEEK_END, Some(&mut size)).map_err(|err| err.to_string())?;
            if size == 0 || size > MAX_CAPTURE as u64 {
                return Err("The app could not capture an image of this size.".into());
            }
            stream.Seek(0, STREAM_SEEK_SET, None).map_err(|err| err.to_string())?;
            let mut data = vec![0; size as usize];
            let mut read = 0;
            stream.Read(data.as_mut_ptr().cast(), size as u32, Some(&mut read))
                .ok().map_err(|err| err.to_string())?;
            if u64::from(read) != size {
                return Err("The app could not read this screenshot.".into());
            }
            Ok(data)
        }
    }
}

#[cfg(any(target_os = "macos", target_os = "ios"))]
mod platform {
    use super::{CaptureResult, MAX_CAPTURE};
    use std::ffi::c_void;

    extern "C" {
        fn remo_lesson_snapshot(
            view: *mut c_void,
            context: *mut c_void,
            completion: extern "C" fn(*mut c_void, *const u8, usize),
        );
    }

    pub fn capture(view: tauri::webview::PlatformWebview, sender: CaptureResult) {
        let context = Box::into_raw(Box::new(sender)).cast();
        // Tauri hands us the live WKWebView on the UI thread. The completion
        // owns context, and the image data is borrowed for that call only.
        unsafe { remo_lesson_snapshot(view.inner(), context, completed) };
    }

    extern "C" fn completed(context: *mut c_void, bytes: *const u8, size: usize) {
        let sender = unsafe { Box::from_raw(context.cast::<CaptureResult>()) };
        let result = if bytes.is_null() || size == 0 || size > MAX_CAPTURE {
            Err("The app could not capture this frame.".into())
        } else {
            Ok(unsafe { std::slice::from_raw_parts(bytes, size) }.to_vec())
        };
        let _ = sender.try_send(result);
    }
}
