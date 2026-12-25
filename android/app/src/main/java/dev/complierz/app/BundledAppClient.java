package dev.complierz.app;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;
import java.util.regex.Pattern;

final class BundledAppClient extends WebViewClient {
    private static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/index.html";
    private static final Pattern ASSET_PATH = Pattern.compile("/[A-Za-z0-9_./-]+");
    private final AssetManager assets;

    BundledAppClient(AssetManager assets) {
        this.assets = assets;
    }

    private static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getEncodedAuthority());
    }

    private static boolean isEditor(Uri uri) {
        return isLocal(uri) && "/index.html".equals(uri.getEncodedPath());
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return !isEditor(request.getUrl());
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        // Navigation callbacks can be skipped for POST requests.
        if (request.isForMainFrame() && !isEditor(uri)) {
            return error(403, "Forbidden");
        }
        if (!isLocal(uri)) {
            // The web app's CSP and normal browser CORS rules govern backend requests.
            return "https".equals(uri.getScheme()) ? null : error(403, "Forbidden");
        }
        String path = uri.getEncodedPath();
        if (!"GET".equals(request.getMethod()) || path == null
                || !ASSET_PATH.matcher(path).matches() || path.contains("..")) {
            return error(403, "Forbidden");
        }

        try {
            InputStream data = assets.open(path.substring(1), AssetManager.ACCESS_STREAMING);
            String mime = contentType(path);
            String encoding = mime.startsWith("text/") ? "UTF-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK",
                    Collections.singletonMap("Cache-Control", "no-store"), data);
        } catch (IOException missing) {
            // Never fall through to the network for a missing local asset.
            return error(404, "Not Found");
        }
    }

    private static String contentType(String path) {
        String extension = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        return switch (extension) {
            case "js", "mjs" -> "text/javascript";
            case "wasm" -> "application/wasm";
            case "woff2" -> "font/woff2";
            case "webmanifest" -> "application/manifest+json";
            default -> {
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
                yield mime == null ? "application/octet-stream" : mime;
            }
        };
    }

    private static WebResourceResponse error(int status, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason,
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }
}
