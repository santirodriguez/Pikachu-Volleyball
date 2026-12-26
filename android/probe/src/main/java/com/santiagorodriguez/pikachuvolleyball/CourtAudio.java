package com.santiagorodriguez.pikachuvolleyball;

import android.app.Activity;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.SoundPool;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.io.IOException;
import java.util.HashSet;

// All player operations, focus callbacks and completion callbacks run on the UI thread.
final class CourtAudio {
    private final Activity activity;
    private final AudioManager manager;
    private final AudioFocusRequest request;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final SoundPool pool;
    private final int[] ids=new int[7];
    private final HashSet<Integer> ready=new HashSet<>();
    private MediaPlayer music;
    private boolean prepared, focused, active, closed, interrupted;
    private final Runnable releasePreview=() -> { if (!active) pause(); };

    private final GameOptions options;
    CourtAudio(Activity owner, GameOptions options) {
        this.options=options;
        activity=owner;
        manager=owner.getSystemService(AudioManager.class);
        AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
        request=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(attrs).setOnAudioFocusChangeListener(this::focusChanged,ui).build();
        pool=new SoundPool.Builder().setAudioAttributes(attrs).setMaxStreams(10).build();
        pool.setOnLoadCompleteListener((p,id,status) -> {
            if (status==0) ready.add(id);
            else Log.w("CourtAudio","Effect load failed: "+status);
        });
        for (int i=0;i<ids.length;i++) {
            try (AssetFileDescriptor fd=owner.getAssets().openFd("WAVE"+(140+i)+"_1.wav")) {
                ids[i]=pool.load(fd,1);
            } catch (IOException e) { Log.w("CourtAudio","Missing effect",e); }
        }
        try (AssetFileDescriptor fd=owner.getAssets().openFd("bgm.mp3")) {
            music=new MediaPlayer();
            music.setAudioAttributes(attrs);
            music.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
            music.setLooping(true);
            music.setVolume(.2f,.2f);
            music.setOnPreparedListener(player -> { prepared=true; startIfReady(); });
            music.setOnErrorListener((player,what,extra) -> {
                prepared=false;
                Log.w("CourtAudio","Music error "+what+"/"+extra);
                return true;
            });
            music.prepareAsync();
        } catch (IOException | RuntimeException e) { Log.w("CourtAudio","Cannot prepare music",e); }
    }

    private void focusChanged(int change) {
        if (closed) return;
        if (change==AudioManager.AUDIOFOCUS_GAIN) {
            interrupted=false;
            startIfReady();
        } else if (change==AudioManager.AUDIOFOCUS_LOSS) {
            pause();
        } else {
            interrupted=true;
            silence();
        }
    }

    private boolean acquire() {
        if (closed || !activity.hasWindowFocus() || activity.isFinishing() || manager==null) return false;
        if (!focused) {
            focused=manager.requestAudioFocus(request)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            interrupted=false;
        }
        return focused && !interrupted;
    }

    private void startIfReady() {
        if (options.get(0)==0 && !closed && active && focused && !interrupted && prepared && !music.isPlaying()) music.start();
    }

    void resume() {
        ui.removeCallbacks(releasePreview);
        active=true;
        if (acquire()) startIfReady();
    }

    // Three 7-bit banks encode center, left and right in desktop asset order.
    boolean play(int mask,boolean preview) {
        int effects=options.get(1);
        if (effects==2 || (!preview && !active) || !acquire()) return false;
        if (effects==1) mask=(mask | (mask>>7) | (mask>>14)) & 127;
        if (preview) {
            ui.removeCallbacks(releasePreview);
            ui.postDelayed(releasePreview,1200);
        }
        boolean played=false;
        for (int bank=0;bank<3;bank++) for (int i=0;i<ids.length;i++) {
            if ((mask & (1<<(7*bank+i)))==0 || !ready.contains(ids[i])) continue;
            played |= pool.play(ids[i],bank==2?.0875f:.35f,bank==1?.0875f:.35f,1,0,1f)!=0;
        }
        return played;
    }

    private void silence() {
        if (prepared && music.isPlaying()) music.pause();
        pool.autoPause();
    }

    void pause() {
        if (closed) return;
        active=false;
        ui.removeCallbacks(releasePreview);
        silence();
        if (focused) manager.abandonAudioFocusRequest(request);
        focused=false;
    }

    void close() {
        pause();
        closed=true;
        pool.release();
        if (music!=null) music.release();
    }
}
