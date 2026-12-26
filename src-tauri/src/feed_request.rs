use std::time::Duration;

#[derive(serde::Serialize)]
pub struct FeedResponse {
    status: u16,
    body: String,
}

/// Keep native requests on the same guarded staging endpoint as the web reader.
#[tauri::command]
pub async fn staging_feed_request(
    app: tauri::AppHandle,
    url: String,
    article: bool,
    etag: Option<String>,
    modified: Option<String>,
) -> Result<FeedResponse, String> {
    let channel = crate::local_sync::channel_for(
        option_env!("REMONOOK_CHANNEL"),
        &app.config().identifier,
    );
    if channel != "com.remonook.desktop.staging" {
        return Err("Feeds is available in RemoNook Staging.".into());
    }
    if url.len() > 8192 {
        return Err("The feed address is too long.".into());
    }

    let mut endpoint = url::Url::parse("https://staging.remonook.com/api/feeds")
        .map_err(|_| "Invalid Feeds endpoint.")?;
    endpoint.query_pairs_mut().append_pair("url", &url);
    if article {
        endpoint.query_pairs_mut().append_pair("article", "1");
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .timeout(Duration::from_secs(18))
        .build()
        .map_err(|_| "Could not start the Feeds request.")?;
    let mut request = client.get(endpoint).header("X-Remo-Feeds", "1");
    if let Some(value) = etag.filter(|v| v.len() <= 1024) {
        request = request.header("X-Remo-ETag", value);
    }
    if let Some(value) = modified.filter(|v| v.len() <= 1024) {
        request = request.header("X-Remo-Modified", value);
    }
    let mut response = request.send().await.map_err(|_| "Could not reach Feeds.")?;
    let status = response.status().as_u16();
    if !response.status().is_success() {
        return Ok(FeedResponse { status, body: "{}".into() });
    }
    let is_json = response.headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|header| header.to_str().ok())
        .is_some_and(|value| value.starts_with("application/json"));
    if !is_json {
        return Err("Feeds returned an invalid response.".into());
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "Feeds read failed.")? {
        if body.len() + chunk.len() > 2 * 1024 * 1024 {
            return Err("The Feeds response is too large.".into());
        }
        body.extend_from_slice(&chunk);
    }
    let body = String::from_utf8(body).map_err(|_| "Feeds returned invalid text.")?;
    Ok(FeedResponse { status, body })
}
