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
    private RallyPanel panel;
    private CourtAudio court;
    private GameOptions options;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private ToneGenerator tone;
    private boolean acquired;
    private final Runnable release = this::releaseAudio;

    private static native void back();

    @Override protected void onCreate(Bundle state) {
        options=new GameOptions(getPreferences(MODE_PRIVATE));
        super.onCreate(state);
        if (getPackageName().startsWith("org.cajapersonal.runtimeprobe.court") && mLayout != null) {
            setVolumeControlStream(AudioManager.STREAM_MUSIC);
            court = new CourtAudio(this,options);
            panel = new RallyPanel(this);
            mLayout.addView(panel, new android.widget.RelativeLayout.LayoutParams(-1,-1));
        }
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
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
    }

    void titleCue(boolean start) {
        if (court != null) court.play(1 << (start ? 4 : 3), true);
    }

    private void handleBack() {
        if (panel == null || !panel.titleBack()) back();
    }

    @Override public void onBackPressed() { handleBack(); }

    // The SDL surface consumes physical Back before Activity.onBackPressed.
    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getKeyCode() != KeyEvent.KEYCODE_BACK) {
            if (panel != null && panel.titleKey(event)) return true;
            return super.dispatchKeyEvent(event);
        }
        if (event.getAction() == KeyEvent.ACTION_UP && !event.isCanceled()) handleBack();
        return true;
    }

    // Only the original two-pad probe beeps on raw contact.
    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (getPackageName().equals("org.cajapersonal.runtimeprobe")
                && event.getActionMasked() == MotionEvent.ACTION_DOWN) {
            playCue(0);
        }
        return super.dispatchTouchEvent(event);
    }

    // Called on the SDL thread. Keep preferences local and audio on the UI thread.
    public int rallyBridge(int op, int value) {
        if (op==17) {
            for (int id : android.view.InputDevice.getDeviceIds()) {
                android.view.InputDevice d=android.view.InputDevice.getDevice(id);
                if (d!=null && !d.isVirtual() && d.getKeyboardType()==android.view.InputDevice.KEYBOARD_TYPE_ALPHABETIC)
                    return 1;
            }
            return 0;
        }
        if (op==18) {
            ui.post(() -> { if (panel!=null && !isDestroyed()) panel.needController(); });
            return 0;
        }
        if (op==15) return options.packed();
        if (op==16) {
            options.cycle(value);
            ui.post(() -> { if (panel!=null && !isDestroyed()) panel.refreshOptions(); });
            return 0;
        }
        if (op == 0) {
            try {
                return getPreferences(MODE_PRIVATE).getInt("controls_v1", 0);
            } catch (ClassCastException invalid) {
                return 0;
            }
        }
        if (op==13 || op==14) {
            ui.post(() -> {
                if (court==null || isDestroyed()) return;
                if (op==13) {
                    if (value==0) court.pause();
                    else court.resume();
                } else court.play(value,false);
            });
        } else if (op >= 3 && op <= 12) {
            ui.post(() -> {
                if (panel == null || isDestroyed()) return;
                if (op == 3) panel.update(value);
                else if (op == 4) panel.cycle();
                else if (op <= 7) panel.setPracticeStat(op-5,value);
                else if (op == 8) checkSound(value!=0);
                else panel.setTiming(op-9,value);
            });
        } else if (op == 1) {
            getPreferences(MODE_PRIVATE).edit().putInt("controls_v1", value).apply();
        } else if (op == 2) {
            ui.post(() -> {
                if (court==null) return;
                if (value == 0) court.pause();
                else court.play(1<<3,true);
            });
        }
        return 0;
    }

    private void checkSound(boolean muted) {
        int volume=-1, maximum=-1;
        try {
            if (audio!=null) {
                volume=audio.getStreamVolume(AudioManager.STREAM_MUSIC);
                maximum=audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            }
        } catch (RuntimeException unavailable) {
            volume=-1;
        }
        int status=muted?0:volume==0?1:court.play(1<<5,true)?2:3;
        panel.setSoundResult(status,volume,maximum);
    }

    private boolean playCue(int cue) {
        if (!hasWindowFocus() || isFinishing() || isDestroyed() || audio == null) return false;
        try {
            if (!acquired) {
                acquired = audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            }
            if (!acquired) return false;
            if (tone == null) tone = new ToneGenerator(AudioManager.STREAM_MUSIC, cue == 0 ? 20 : 36);
            int type = cue == 3 ? ToneGenerator.TONE_PROP_ACK :
                cue == 2 ? ToneGenerator.TONE_PROP_BEEP2 : ToneGenerator.TONE_PROP_BEEP;
            int duration = cue == 0 ? 45 : cue == 1 ? 80 : 175;
            if (!tone.startTone(type, duration)) {
                releaseAudio();
                return false;
            }
            ui.removeCallbacks(release);
            ui.postDelayed(release, duration + 105);
            return true;
        } catch (RuntimeException unavailable) {
            releaseAudio();
            return false;
        }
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

    @Override protected void onDestroy() {
        if (court!=null) { court.close(); court=null; }
        super.onDestroy();
    }

    @Override protected void onPause() {
        if (panel!=null) panel.resetLaunch();
        if (court!=null) court.pause();
        releaseAudio();
        super.onPause();
    }
}
