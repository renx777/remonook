package com.remonook.app

import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.PixelCopy
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayOutputStream
import org.json.JSONObject
import kotlin.math.roundToInt

internal object LessonCapture {
  fun install(activity: Activity, webView: WebView) {
    if (Build.VERSION.SDK_INT < 26 ||
        !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return

    var pending = false
    // Only bundled top-level UI can ask to snapshot the app WebView. Embedded
    // documents and remote navigations cannot access this bridge.
    WebViewCompat.addWebMessageListener(
      webView, "remoLessonCapture", setOf("http://tauri.localhost", "https://tauri.localhost")
    ) { view, message, _, isMainFrame, reply ->
      if (!isMainFrame) return@addWebMessageListener
      val id = message.data ?: return@addWebMessageListener
      if (!id.matches(Regex("[0-9a-f-]{36}"))) return@addWebMessageListener
      fun finish(image: String? = null) {
        pending = false
        val payload = JSONObject().put("id", id)
        if (image != null) payload.put("jpeg", image)
        reply.postMessage(payload.toString())
      }
      val window = activity.window
      if (pending || !view.isShown || !view.hasWindowFocus() || view.width <= 0 || view.height <= 0) {
        reply.postMessage(JSONObject().put("id", id).toString())
        return@addWebMessageListener
      }
      val location = IntArray(2)
      view.getLocationInWindow(location)
      val rect = Rect(location[0], location[1], location[0] + view.width, location[1] + view.height)
      if (!Rect(0, 0, window.decorView.width, window.decorView.height).contains(rect)) {
        finish()
        return@addWebMessageListener
      }
      val scale = minOf(1.0, 1600.0 / maxOf(view.width, view.height))
      val bitmap = Bitmap.createBitmap(
        (view.width * scale).roundToInt().coerceAtLeast(1),
        (view.height * scale).roundToInt().coerceAtLeast(1),
        Bitmap.Config.ARGB_8888
      )
      pending = true
      try {
        PixelCopy.request(window, rect, bitmap, { result ->
          try {
            if (result != PixelCopy.SUCCESS) {
              finish()
            } else {
              val jpeg = ByteArrayOutputStream()
              val image = if (bitmap.compress(Bitmap.CompressFormat.JPEG, 88, jpeg))
                Base64.encodeToString(jpeg.toByteArray(), Base64.NO_WRAP) else null
              finish(image)
            }
          } finally {
            bitmap.recycle()
          }
        }, Handler(Looper.getMainLooper()))
      } catch (_: IllegalArgumentException) {
        bitmap.recycle()
        finish()
      }
    }
  }
}
