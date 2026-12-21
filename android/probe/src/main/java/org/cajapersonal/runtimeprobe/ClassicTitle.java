package org.cajapersonal.runtimeprobe;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityManager;
import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;

// The desktop renderer supplies the exact atlas rectangles and timing at build time.
final class ClassicTitle extends View {
    private final Bitmap atlas;
    private final short[][] frames;
    private final Paint paint = new Paint();
    private final Rect source = new Rect();
    private final RectF target = new RectF();
    private final int fps;
    private final Runnable ready;
    private final java.util.function.IntConsumer start;
    private long origin = -1;
    private boolean finished;
    private float tapX, tapY;

    ClassicTitle(Context context, Runnable ready, java.util.function.IntConsumer start) throws IOException {
        super(context);
        this.ready = ready;
        this.start = start;
        try (InputStream stream = context.getAssets().open("sprite_sheet.png");
             DataInputStream in = new DataInputStream(new BufferedInputStream(
                     context.getAssets().open("opening.bin")))) {
            atlas = BitmapFactory.decodeStream(stream);
            fps = in.readUnsignedShort();
            frames = new short[in.readUnsignedShort()][];
            if (atlas == null || fps == 0 || frames.length == 0) throw new IOException("Empty title");
            for (int i = 0; i < frames.length; i++) {
                short[] row = frames[i] = new short[in.readUnsignedShort() * 10];
                for (int j = 0; j < row.length; j++) row[j] = in.readShort();
            }
        }
        paint.setFilterBitmap(false);
        setClickable(true);
        setSoundEffectsEnabled(false);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    boolean skip() {
        if (finished) return false;
        finished = true;
        invalidate();
        ready.run();
        return true;
    }

    @Override public boolean onTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_UP) {
            tapX = event.getX();
            tapY = event.getY();
        }
        return super.onTouchEvent(event);
    }

    @Override public boolean performClick() {
        super.performClick();
        if (skip()) return true;
        float scale = Math.min(getWidth()/432f, getHeight()/304f);
        if (scale <= 0) return true;
        float x = (tapX-getWidth()/2f)/scale+216;
        float y = (tapY-getHeight()/2f)/scale+152;
        if (x >= 130 && x <= 302 && y >= 168 && y < 249)
            start.accept(y < 210 ? 0 : 3);
        return true;
    }

    @Override protected void onDraw(Canvas canvas) {
        long now = SystemClock.uptimeMillis();
        if (origin < 0) origin = now;
        long frame = (now-origin)*fps/1000;
        if (!finished && (frame >= frames.length-1 || !ValueAnimator.areAnimatorsEnabled()
                || getContext().getSystemService(AccessibilityManager.class).isTouchExplorationEnabled())) {
            finished = true;
            post(ready);
        }
        int index = finished ? frames.length-1 : (int)frame;
        float scale = Math.min(getWidth()/432f, getHeight()/304f);
        canvas.save();
        canvas.translate((getWidth()-432*scale)/2, (getHeight()-304*scale)/2);
        canvas.scale(scale,scale);
        canvas.clipRect(0,0,432,304);
        canvas.drawColor(0xff000000);
        short[] row = frames[index];
        for (int i=0; i<row.length; i+=10) {
            int w=row[i+6], h=row[i+7];
            if (w<=0 || h<=0 || row[i+8]==0) continue;
            source.set(row[i],row[i+1],row[i]+row[i+2],row[i+1]+row[i+3]);
            paint.setAlpha(row[i+8]);
            boolean tile = row[i+9]!=0;
            for (int y=row[i+5]; y<304; y+=h) {
                for (int x=row[i+4]; x<432; x+=w) {
                    target.set(x,y,x+w,y+h);
                    canvas.drawBitmap(atlas,source,target,paint);
                    if (!tile) break;
                }
                if (!tile) break;
            }
        }
        canvas.restore();
        if (!finished) postInvalidateDelayed(1000/fps);
    }
}
