package app.cineriva.mobile;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@CapacitorPlugin(name = "NativePlayer")
public class NativePlayerPlugin extends Plugin {
    private static JSObject pendingExternal;

    @Override
    public void load() { handleIncoming(getActivity().getIntent()); }

    public void handleIncoming(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction()) || intent.getData() == null) return;
        Uri uri = intent.getData();
        new Thread(() -> {
            try {
                JSObject media = readAndCache(uri);
                if (media != null && hasListeners("externalMedia")) notifyListeners("externalMedia", media);
                else pendingExternal = media;
            } catch (Exception ignored) { }
        }).start();
    }

    @PluginMethod
    public void consumePending(PluginCall call) {
        JSObject response = new JSObject();
        if (pendingExternal != null) response.put("file", pendingExternal);
        pendingExternal = null;
        call.resolve(response);
    }

    @PluginMethod
    public void pickVideos(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"video/*", "image/*"});
        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, call.getBoolean("multiple", true));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, intent, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject cancelled = new JSObject(); cancelled.put("files", new JSArray()); call.resolve(cancelled); return;
        }
        List<Uri> uris = new ArrayList<>();
        ClipData clip = result.getData().getClipData();
        if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
        else if (result.getData().getData() != null) uris.add(result.getData().getData());
        new Thread(() -> {
            JSArray files = new JSArray();
            try {
                for (Uri uri : uris) {
                    getContext().getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    JSObject item = readAndCache(uri);
                    if (item != null) files.put(item);
                }
                JSObject response = new JSObject(); response.put("files", files); call.resolve(response);
            } catch (Exception error) { call.reject("Could not read selected media", error); }
        }).start();
    }

    private JSObject readAndCache(Uri uri) throws Exception {
        String name = "media-" + UUID.randomUUID(); long size = 0; String mime = getContext().getContentResolver().getType(uri);
        try (Cursor cursor = getContext().getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME); int sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (nameIndex >= 0) name = cursor.getString(nameIndex); if (sizeIndex >= 0) size = cursor.getLong(sizeIndex);
            }
        }
        File directory = new File(getContext().getFilesDir(), "cineriva-media"); if (!directory.exists()) directory.mkdirs();
        String cleanName = name.replaceAll("[^a-zA-Z0-9._\\-آ-ی ]", "_");
        File cached = new File(directory, UUID.randomUUID() + "-" + cleanName);
        try (InputStream input = getContext().getContentResolver().openInputStream(uri); FileOutputStream output = new FileOutputStream(cached)) {
            if (input == null) return null; byte[] buffer = new byte[1024 * 128]; int count;
            while ((count = input.read(buffer)) >= 0) output.write(buffer, 0, count);
        }
        if (size == 0) size = cached.length();
        JSObject item = new JSObject(); item.put("name", name); item.put("uri", uri.toString()); item.put("cachePath", cached.getAbsolutePath()); item.put("mimeType", mime == null ? "application/octet-stream" : mime); item.put("size", size);
        if (mime != null && mime.startsWith("video/")) {
            MediaMetadataRetriever retriever = new MediaMetadataRetriever();
            try {
                retriever.setDataSource(cached.getAbsolutePath());
                String duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                if (duration != null) item.put("duration", Long.parseLong(duration) / 1000.0);
                Bitmap frame = retriever.getFrameAtTime(1000000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                if (frame != null) {
                    File thumbnail = new File(directory, UUID.randomUUID() + "-thumb.jpg");
                    try (FileOutputStream output = new FileOutputStream(thumbnail)) { frame.compress(Bitmap.CompressFormat.JPEG, 84, output); }
                    item.put("thumbnailPath", thumbnail.getAbsolutePath()); frame.recycle();
                }
            } catch (Exception ignored) { } finally { try { retriever.release(); } catch (Exception ignored) { } }
        }
        return item;
    }

    @PluginMethod
    public void openExternal(PluginCall call) {
        String uri = call.getString("uri"); if (uri == null) { call.reject("uri is required"); return; }
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(Uri.parse(uri), call.getString("mimeType", "video/*"));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getActivity().startActivity(Intent.createChooser(intent, call.getString("title", "پخش با..."))); call.resolve(); }
        catch (ActivityNotFoundException error) { call.reject("No external player is installed", error); }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
        getActivity().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void revealFile(PluginCall call) {
        String value = call.getString("uri"); if (value == null) { call.reject("uri is required"); return; }
        Uri uri = Uri.parse(value); Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.setType("*/*"); intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI, uri); intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try { getActivity().startActivity(intent); JSObject result = new JSObject(); result.put("opened", true); call.resolve(result); }
        catch (ActivityNotFoundException error) { call.reject("No file manager is available", error); }
    }
}
