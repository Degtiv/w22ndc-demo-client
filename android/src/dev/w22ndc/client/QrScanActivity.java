package dev.w22ndc.client;

import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.ImageFormat;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.hardware.Camera;
import android.os.Bundle;
import android.view.Gravity;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@SuppressWarnings("deprecation") // Camera preview delivers luminance buffers directly to the QR decoder.
public final class QrScanActivity extends Activity implements SurfaceHolder.Callback {
    static final String RESULT = "room-invitation";

    private final ExecutorService decoder = Executors.newSingleThreadExecutor();
    private SurfaceView preview;
    private TextView hint;
    private Camera camera;
    private boolean resumed;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        var frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                var space = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(space.left, space.top, space.right, space.bottom);
                return insets;
            });
        }
        preview = new SurfaceView(this);
        preview.getHolder().addCallback(this);
        frame.addView(preview, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));

        int guideSize = dp(204);
        var guide = new View(this);
        var guideBounds = surface(Color.TRANSPARENT, 28);
        guideBounds.setStroke(dp(2), 0xffb7c8ff);
        guide.setBackground(guideBounds);
        guide.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        frame.addView(guide, new FrameLayout.LayoutParams(guideSize, guideSize, Gravity.CENTER));

        hint = new TextView(this);
        hint.setText("Наведите камеру на QR-код комнаты W22NDC");
        hint.setTextColor(0xffedf1fa);
        hint.setTextSize(15);
        hint.setGravity(Gravity.CENTER);
        int padding = dp(16);
        hint.setBackground(surface(0xff1b212d, 22));
        hint.setPadding(padding, dp(11), padding, dp(11));
        var banner = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        banner.setMargins(padding, padding, padding, 0);
        frame.addView(hint, banner);

        var cancel = new Button(this);
        cancel.setText("Отмена");
        cancel.setAllCaps(false);
        cancel.setTextColor(0xffe2eaff);
        cancel.setMinHeight(dp(48));
        cancel.setMinWidth(dp(112));
        cancel.setPadding(dp(24), 0, dp(24), 0);
        cancel.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33e2eaff),
            surface(0xff334365, 25), null));
        cancel.setOnClickListener(v -> finish());
        var button = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        button.bottomMargin = padding;
        frame.addView(cancel, button);
        setContentView(frame);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable surface(int fill, int cornerRadius) {
        var shape = new GradientDrawable();
        shape.setColor(fill);
        shape.setCornerRadius(dp(cornerRadius));
        return shape;
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        startPreview();
    }

    @Override
    protected void onPause() {
        resumed = false;
        closePreview();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        decoder.shutdownNow();
        super.onDestroy();
    }

    @Override
    public void surfaceCreated(SurfaceHolder holder) { startPreview(); }

    @Override
    public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) { }

    @Override
    public void surfaceDestroyed(SurfaceHolder holder) { closePreview(); }

    private void startPreview() {
        if (!resumed || camera != null || !preview.getHolder().getSurface().isValid()) return;

        try {
            var info = new Camera.CameraInfo();
            int id = rearCamera(info);
            if (id < 0) {
                hint.setText("Камера недоступна. Закройте сканер и введите ключ комнаты.");
                return;
            }
            camera = Camera.open(id);
            Camera.Parameters settings = camera.getParameters();
            settings.setPreviewFormat(ImageFormat.NV21);
            var focus = settings.getSupportedFocusModes();
            if (focus != null && focus.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE)) {
                settings.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);
            }
            camera.setParameters(settings);
            int displayAngle = switch (getWindowManager().getDefaultDisplay().getRotation()) {
                case Surface.ROTATION_90 -> 90;
                case Surface.ROTATION_180 -> 180;
                case Surface.ROTATION_270 -> 270;
                default -> 0;
            };
            camera.setDisplayOrientation((info.orientation - displayAngle + 360) % 360);
            camera.setPreviewDisplay(preview.getHolder());
            camera.startPreview();
            Camera.Size size = camera.getParameters().getPreviewSize();
            readNextFrame(camera, size.width, size.height);
        } catch (IOException | RuntimeException failed) {
            closePreview();
            hint.setText("Камера недоступна. Закройте сканер и введите ключ комнаты.");
        }
    }

    private static int rearCamera(Camera.CameraInfo info) {
        for (int id = 0; id < Camera.getNumberOfCameras(); id++) {
            Camera.getCameraInfo(id, info);
            if (info.facing == Camera.CameraInfo.CAMERA_FACING_BACK) return id;
        }
        return -1;
    }

    private void readNextFrame(Camera active, int width, int height) {
        active.setOneShotPreviewCallback((bytes, source) -> {
            if (source != camera || bytes == null) return;
            decoder.execute(() -> {
                String text = decode(bytes, width, height);
                runOnUiThread(() -> {
                    if (source != camera || isFinishing()) return;
                    if (RoomInvitation.parse(text, true) != null) {
                        setResult(RESULT_OK, new Intent().putExtra(RESULT, text));
                        finish();
                    } else {
                        if (text != null) hint.setText("Это другой QR-код. Покажите приглашение W22NDC.");
                        preview.postDelayed(() -> {
                            if (source == camera && !isFinishing()) readNextFrame(source, width, height);
                        }, 130);
                    }
                });
            });
        });
    }

    private static String decode(byte[] bytes, int width, int height) {
        var luminance = new PlanarYUVLuminanceSource(bytes, width, height, 0, 0, width, height, false);
        try {
            return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(luminance))).getText();
        } catch (ReaderException missing) {
            return null;
        }
    }

    private void closePreview() {
        Camera active = camera;
        camera = null;
        if (active != null) {
            active.setPreviewCallback(null);
            active.release();
        }
    }
}
