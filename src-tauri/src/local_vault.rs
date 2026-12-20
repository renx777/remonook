// Only the device private key goes through the vault. The app's channel and
// device ID bind the reference to this installation. Never fall back to plain
// text if a supported platform is locked or its key cannot be retrieved.
#[cfg(any(target_os = "macos", target_os = "ios"))]
pub fn transform(label: &str, data: &[u8], protect: bool) -> Result<Vec<u8>, String> {
    use security_framework::passwords::{get_generic_password, set_generic_password};
    let service = "RemoNook Local Sync";
    if protect {
        match get_generic_password(service, label) {
            Ok(saved) if saved == data => {}
            Ok(_) => return Err("A different local sync key already exists in Keychain.".into()),
            Err(e) if e.code() == -25300 => {
                set_generic_password(service, label, data).map_err(|e| e.to_string())?;
            }
            Err(e) => return Err(e.to_string()),
        }
        Ok(b"keychain".to_vec())
    } else {
        if data != b"keychain" { return Err("Invalid local sync key reference.".into()); }
        get_generic_password(service, label).map_err(|e| e.to_string())
    }
}

#[cfg(windows)]
pub fn transform(label: &str, data: &[u8], protect: bool) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::{Foundation::LocalFree, Security::Cryptography::*};
    use std::ptr::{null, null_mut};
    fn blob(bytes: &[u8]) -> CRYPT_INTEGER_BLOB {
        CRYPT_INTEGER_BLOB { cbData: bytes.len() as u32, pbData: bytes.as_ptr() as *mut u8 }
    }
    let input = blob(data);
    let entropy = blob(label.as_bytes());
    let mut out = CRYPT_INTEGER_BLOB { cbData: 0, pbData: null_mut() };
    // DPAPI borrows both inputs, allocates output with LocalAlloc, and by
    // default binds decryption to the current Windows user.
    unsafe {
        let ok = if protect {
            CryptProtectData(&input, null(), &entropy, null(), null(), CRYPTPROTECT_UI_FORBIDDEN, &mut out)
        } else {
            CryptUnprotectData(&input, null_mut(), &entropy, null(), null(), CRYPTPROTECT_UI_FORBIDDEN, &mut out)
        };
        if ok == 0 { return Err(std::io::Error::last_os_error().to_string()); }
        let bytes = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
        LocalFree(out.pbData.cast());
        Ok(bytes)
    }
}

#[cfg(target_os = "android")]
pub fn transform(label: &str, data: &[u8], protect: bool) -> Result<Vec<u8>, String> {
    use jni::{JavaVM, objects::{JObject, JByteArray, JClass, JValue}};
    // Tao initializes ndk-context with the VM and a global Application reference.
    let ctx = ndk_context::android_context();
    let vm = unsafe { JavaVM::from_raw(ctx.vm().cast()) }.map_err(|e| e.to_string())?;
    let mut env = vm.attach_current_thread().map_err(|e| e.to_string())?;
    let app = unsafe { JObject::from_raw(ctx.context().cast()) };
    let result: jni::errors::Result<Vec<u8>> = env.with_local_frame(12, |env| {
        let loader = env.call_method(&app, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])?.l()?;
        let name = env.new_string("com.remonook.app.LocalSyncVault")?;
        let class = env.call_method(loader, "loadClass", "(Ljava/lang/String;)Ljava/lang/Class;",
            &[JValue::Object(&name)])?.l()?;
        let alias = env.new_string(label)?;
        let input = env.byte_array_from_slice(data)?;
        let output = env.call_static_method(JClass::from(class), "transform", "(Ljava/lang/String;[BZ)[B",
            &[JValue::Object(&alias), JValue::Object(&input), JValue::Bool(protect.into())])?.l()?;
        env.convert_byte_array(JByteArray::from(output))
    });
    result.map_err(|_| {
        let _ = env.exception_clear();
        "Android Keystore could not access the local sync key.".to_string()
    })
}
