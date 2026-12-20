package org.cajapersonal.runtimeprobe;

import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.MotionEvent;
import org.libsdl.app.SDLActivity;

public final class ProbeActivity extends SDLActivity {
    private final Handler ui = new Handler(Looper.getMainLooper());
    private AudioManager audio;
    private AudioFocusRequest focus;
    private ToneGenerator tone;
    private boolean acquired;
    private final Runnable release = this::releaseAudio;

    private static native void back();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        audio = getSystemService(AudioManager.class);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
            .setOnAudioFocusChangeListener(change -> {
                if (change < 0) releaseAudio();
            }, ui).build();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, ProbeActivity::back);
        }
    }

    @Override public void onBackPressed() { back(); }

    // The SDL surface consumes physical Back before Activity.onBackPressed.
    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event);
        if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) back();
        return true;
    }

    // An independent, short sound on contact tests the platform audio path.
    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN && hasWindowFocus()) {
            if (!acquired && audio != null) {
                acquired = audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
            if (acquired) {
                try {
                    if (tone == null) tone = new ToneGenerator(AudioManager.STREAM_MUSIC, 20);
                    tone.startTone(ToneGenerator.TONE_PROP_BEEP, 45);
                } catch (RuntimeException unavailable) {
                    releaseAudio();
                }
                ui.removeCallbacks(release);
                ui.postDelayed(release, 150);
            }
        }
        return super.dispatchTouchEvent(event);
    }

    private void releaseAudio() {
        ui.removeCallbacks(release);
        if (tone != null) {
            tone.release();
            tone = null;
        }
        if (acquired) {
            acquired = false;
            audio.abandonAudioFocusRequest(focus);
        }
    }

    @Override protected void onPause() {
        releaseAudio();
        super.onPause();
    }
}
