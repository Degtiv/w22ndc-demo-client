package dev.w22ndc.client;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.UUID;

/** Only the latest copied invitation is available. Never write a room key to disk. */
public final class InvitationImage extends ContentProvider {
    private static final class Image {
        final Uri uri;
        final byte[] bytes;
        Image(Uri uri, byte[] bytes) { this.uri=uri; this.bytes=bytes; }
    }
    private static volatile Image last;

    static boolean copy(Context context, String encoded) {
        if (encoded==null || encoded.length()>65536 || !encoded.startsWith("iVBORw0KGgo")) return false;
        try {
            var uri=Uri.parse("content://dev.w22ndc.client.qr/"+UUID.randomUUID()+".png");
            last=new Image(uri, Base64.decode(encoded,Base64.DEFAULT));
            var clip=ClipData.newUri(context.getContentResolver(),"W22NDC",uri);
            context.getSystemService(ClipboardManager.class).setPrimaryClip(clip);
            return true;
        } catch (RuntimeException error) { return false; }
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri uri) { return "image/png"; }
    @Override public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) {
        var image=last;
        if(image==null || !image.uri.equals(uri)) return null;
        var columns=projection==null ? new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;
        var cursor=new MatrixCursor(columns);
        var row=cursor.newRow();
        for (var column:columns) row.add(switch (column) {
            case OpenableColumns.DISPLAY_NAME -> "W22NDC.png";
            case OpenableColumns.SIZE -> image.bytes.length;
            default -> null;
        });
        return cursor;
    }
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        var image=last;
        if(!"r".equals(mode) || image==null || !image.uri.equals(uri)) throw new FileNotFoundException();
        return openPipeHelper(uri,"image/png",null,image.bytes,(fd,u,m,o,data)->{
            try (var out=new ParcelFileDescriptor.AutoCloseOutputStream(fd)) { out.write(data); }
            catch (IOException ignored) { /* Reader cancelled the paste. */ }
        });
    }
    @Override public Uri insert(Uri uri,ContentValues value) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri,ContentValues value,String where,String[] args) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri,String where,String[] args) { throw new UnsupportedOperationException(); }
}
