package org.cajapersonal.runtimeprobe;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.Locale;

// System typefaces provide glyph fallback. Only changed state crosses JNI.
final class RallyPanel extends FrameLayout {
    private static final String[] TAGS = {"en", "es-AR", "ca", "ko", "ja", "zh"};
    private static final String[] NAMES = {"English", "Español", "Català", "한국어", "日本語", "中文"};
    private enum Key {
        PLAY, RESUME, AGAIN, END, MATCH, GOLD, PRACTICE, LOCAL, PAD, JUMP, ON, OFF,
        PAUSED, WIN, LOSS, LEFT, RIGHT, PAUSE, LANGUAGE, GUIDE, LOCAL_HELP, SCORE
    }
    private static final String[][] COPY = {
        {"Play", "Resume", "Rematch", "End match", "Match · First to 15", "Gold · Double points", "Free practice", "Two players",
         "A · Jump with ↑", "B · Jump button", "Sound on", "Sound off", "Paused", "You win", "CPU wins", "Player 1 wins", "Player 2 wins",
         "Pause", "Language", "You play on the right. Use ⚡ for a power hit.", "Left: touch or second gamepad. Right: first gamepad or keyboard.", "Score"},
        {"Jugar", "Continuar", "Revancha", "Terminar partida", "Partido · A 15 puntos", "Oro · Puntos dobles", "Práctica libre", "Dos jugadores",
         "A · Saltá con ↑", "B · Botón de salto", "Sonido activado", "Sonido desactivado", "En pausa", "Ganaste", "Ganó la máquina", "Ganó el jugador 1", "Ganó el jugador 2",
         "Pausar", "Idioma", "Jugás a la derecha. Usá ⚡ para rematar.", "En el mismo teléfono, uno juega a la izquierda con la pantalla y el otro a la derecha con un mando o teclado físico.", "Marcador"},
        {"Juga", "Continua", "Revenja", "Acaba la partida", "Partit · A 15 punts", "Or · Punts dobles", "Pràctica lliure", "Dos jugadors",
         "A · Salta amb ↑", "B · Botó de salt", "So activat", "So desactivat", "En pausa", "Has guanyat", "Ha guanyat la màquina", "Ha guanyat el jugador 1", "Ha guanyat el jugador 2",
         "Pausa", "Idioma", "Jugues a la dreta. Fes servir ⚡ per rematar.", "Esquerra: pantalla o segon comandament. Dreta: primer comandament o teclat.", "Marcador"},
        {"시작", "계속하기", "다시 하기", "경기 종료", "경기 · 15점 선취", "골드 · 점수 2배", "자유 연습", "2인 대전",
         "A · ↑로 점프", "B · 점프 버튼", "소리 켜짐", "소리 꺼짐", "일시 정지", "승리!", "컴퓨터 승리", "플레이어 1 승리", "플레이어 2 승리",
         "일시 정지", "언어", "오른쪽이 내 캐릭터입니다. ⚡로 강타하세요.", "왼쪽: 터치 또는 두 번째 패드. 오른쪽: 첫 번째 패드 또는 키보드.", "점수"},
        {"プレイ", "再開", "再戦", "試合終了", "試合・15点先取", "ゴールド・得点2倍", "自由練習", "2人対戦",
         "A・↑でジャンプ", "B・ジャンプボタン", "サウンドオン", "サウンドオフ", "一時停止", "あなたの勝ち", "CPUの勝ち", "プレイヤー1の勝ち", "プレイヤー2の勝ち",
         "一時停止", "言語", "右側があなたです。⚡で強打します。", "左はタッチか2台目のパッド、右は1台目のパッドかキーボードを使います。", "スコア"},
        {"开始", "继续", "再来一局", "结束比赛", "比赛 · 先得15分", "黄金模式 · 双倍得分", "自由练习", "双人对战",
         "A · 按↑跳跃", "B · 跳跃按钮", "声音已开启", "声音已关闭", "已暂停", "你赢了", "电脑获胜", "玩家1获胜", "玩家2获胜",
         "暂停", "语言", "你在右侧。按⚡扣球。", "左侧使用触屏或第二个手柄，右侧使用第一个手柄或键盘。", "比分"}
    };

    private static final String[][] PAD_OPTIONS = {
        {"Sensitivity","Balanced","High","Low","Connect a gamepad or physical keyboard for the right player."},
        {"Sensibilidad","Media","Alta","Baja","Conectá un mando o teclado físico para el jugador de la derecha."},
        {"Sensibilitat","Mitjana","Alta","Baixa","Connecta un comandament o teclat físic per al jugador de la dreta."},
        {"감도","보통","높음","낮음","오른쪽 플레이어용 게임패드나 물리 키보드를 연결하세요."},
        {"感度","標準","高い","低い","右側のプレイヤー用にゲームパッドか外付けキーボードを接続してください。"},
        {"灵敏度","中","高","低","请为右侧玩家连接手柄或实体键盘。"}
    };

    void needController() {
        launching=false;
        android.widget.Toast.makeText(getContext(),PAD_OPTIONS[language][4],
                android.widget.Toast.LENGTH_LONG).show();
    }

    // Heading, pad side, scale, opacity, reset and return.
    private static final String[][] CONTROLS = {
        {"Touch controls","Pad on left","Pad on right","Standard size","Large size","Opacity","Reset controls","Back"},
        {"Controles táctiles","Pad a la izquierda","Pad a la derecha","Tamaño normal","Tamaño grande","Opacidad","Restablecer controles","Volver"},
        {"Controls tàctils","Pad a l’esquerra","Pad a la dreta","Mida normal","Mida gran","Opacitat","Restableix els controls","Torna"},
        {"터치 조작","패드 왼쪽","패드 오른쪽","기본 크기","큰 크기","불투명도","조작 초기화","뒤로"},
        {"タッチ操作","パッドは左","パッドは右","標準サイズ","大きいサイズ","不透明度","操作設定をリセット","戻る"},
        {"触控设置","方向键在左","方向键在右","标准尺寸","大尺寸","不透明度","重置触控设置","返回"}
    };

    private static final String[][] PRACTICE = {
        {"Repeat serve","Returns","Power hits","Best streak","Follow the turquoise marker before the drop."},
        {"Repetir saque","Devoluciones","Remates","Mejor racha","Seguí la marca turquesa antes de que caiga la pelota."},
        {"Repeteix el servei","Devolucions","Rematades","Millor ratxa","Segueix la marca turquesa abans que caigui la pilota."},
        {"서브 다시 하기","받아치기","강타","최고 연속 기록","공이 떨어지기 전에 청록색 표시를 따라가세요."},
        {"サーブをやり直す","返球","強打","最高連続返球","ボールが落ちる前に水色の目印を追いましょう。"},
        {"重复发球","回球","扣球","最佳连击","球落下前，请跟随青绿色标记。"}
    };
    private final int[] stats = new int[3];
    void setPracticeStat(int index, int value) { stats[index]=value; }

    private static final String[][] CHECK = {
        {"Test sound & performance","Play power hit","Media volume","Gamepads","Steps over 60 ms","Media muted","Playback requested","Audio unavailable"},
        {"Probar sonido y rendimiento","Probar remate","Volumen multimedia","Mandos","Intervalos de más de 60 ms","Multimedia en silencio","Reproducción solicitada","Audio no disponible"},
        {"Prova de so i rendiment","Reprodueix el to","Volum multimèdia","Comandaments","Intervals de més de 60 ms","Multimèdia en silenci","To sol·licitat","Àudio no disponible"},
        {"소리 및 성능 확인","테스트음 재생","미디어 음량","게임패드","60ms 초과 간격","미디어 음소거","재생 요청됨","오디오 사용 불가"},
        {"音と動作の確認","テスト音を鳴らす","メディア音量","ゲームパッド","60msを超えた間隔","メディア消音中","再生をリクエストしました","音声を利用できません"},
        {"声音与性能测试","播放测试音","媒体音量","手柄","超过60毫秒的间隔","媒体已静音","已请求播放","音频不可用"}
    };
    private final int[] timing=new int[4];
    private String volume="—";
    private int soundResult;
    void setTiming(int i,int count) { timing[i]=count; }
    void setSoundResult(int status,int level,int maximum) {
        soundResult=status;
        volume=level<0?"—":level+" / "+maximum;
        if ((state&(1<<24))!=0 && state>=0) update(state);
    }
    private String ratio(int i) {
        return timing[i+1]==0?"—":timing[i]+" / "+timing[i+1];
    }

    private static final String[][] HOME = {
        {"1 Player","2 Players","Options","Tap to skip"},
        {"1 jugador","2 jugadores","Opciones","Tocá para saltar"},
        {"1 jugador","2 jugadors","Opcions","Toca per saltar"},
        {"1인 대전","2인 대전","설정","탭하여 건너뛰기"},
        {"1人プレイ","2人プレイ","設定","タップでスキップ"},
        {"单人","双人","设置","轻触跳过"}
    };
    private static final int GAME_SETTINGS=1<<27, DEMO=1<<28;
    private final GameOptions gameOptions;
    private final TextView demoLabel;
    private final Runnable autoplay=this::startDemo;
    private boolean demoShown;
    private void startDemo() {
        if (home.isShown() && choices.isShown() && hasWindowFocus() && !launching
                && gameOptions.get(5)==0 && android.animation.ValueAnimator.areAnimatorsEnabled()
                && !getContext().getSystemService(android.view.accessibility.AccessibilityManager.class)
                        .isTouchExplorationEnabled()) choose(9);
    }

    private void resetDemoTimer() {
        removeCallbacks(autoplay);
        if (!demoShown && choices.isShown() && hasWindowFocus() && gameOptions.get(5)==0)
            postDelayed(autoplay,9000);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        resetDemoTimer();
    }

    @Override public boolean dispatchTouchEvent(android.view.MotionEvent e) {
        if (home.isShown()) {
            if (e.getActionMasked()==android.view.MotionEvent.ACTION_DOWN) removeCallbacks(autoplay);
            else if (e.getActionMasked()==android.view.MotionEvent.ACTION_UP) resetDemoTimer();
        }
        return super.dispatchTouchEvent(e);
    }

    void refreshOptions() {
        if (state>=0) update(state);
    }

    private final LinearLayout home, choices;
    private final TextView skip;
    private ClassicTitle classic;
    private boolean options, launching;
    private int cursor;
    private final Button[] shortcuts = new Button[3];

    private void highlight(int index) {
        cursor=index;
        resetDemoTimer();
        for (int i=0;i<3;i++) {
            shortcuts[i].setSelected(i==index);
            paint(shortcuts[i],i==index?0xfff7dc52:0xff143b57,i==index);
        }
    }

    private void cue(boolean start) {
        if ((state&2)==0) ((ProbeActivity)getContext()).titleCue(start);
    }

    private void openChoice(int mode) {
        if (state<0 || launching || home.getVisibility()!=VISIBLE) return;
        if (mode<0 || mode==3) {
            cue(false);
            options=true;
            if (mode==3) choose(10);
            update(state);
            sheet.scrollTo(0,0);
            return;
        }
        launching=true;
        cue(true);
        // The solo shortcut always launches classic mode.
        int changes=(mode-((state>>2)&3)+4)%4;
        for (int i=0;i<changes;i++) choose(1);
        choose(0);
    }

    void resetLaunch() {
        // SDL drops queued menu events when the activity goes into the background.
        launching=false;
    }

    boolean titleBack() {
        if (classic==null || state<0 || (state&32)!=0 || (state&((1<<20)|(1<<24)|GAME_SETTINGS))!=0) return false;
        if (options) {
            options=false;
            update(state);
            return true;
        }
        return classic.skip();
    }

    boolean titleKey(KeyEvent e) {
        if (classic==null || home.getVisibility()!=VISIBLE) return false;
        int delta=0;
        switch(e.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_DPAD_LEFT: delta=-1; break;
            case KeyEvent.KEYCODE_DPAD_DOWN: case KeyEvent.KEYCODE_DPAD_RIGHT: delta=1; break;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_SPACE:
            case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_Z: case KeyEvent.KEYCODE_P:
            case KeyEvent.KEYCODE_BUTTON_A: case KeyEvent.KEYCODE_BUTTON_B:
            case KeyEvent.KEYCODE_BUTTON_X: case KeyEvent.KEYCODE_BUTTON_START: break;
            default: return false;
        }
        if (e.getAction()==KeyEvent.ACTION_DOWN && e.getRepeatCount()==0 && !classic.skip()) {
            if (delta!=0) {
                highlight((cursor+delta+3)%3);
                cue(false);
            } else shortcuts[cursor].performClick();
        }
        return true;
    }

    private final SharedPreferences prefs;
    private final ScrollView sheet;
    private final LinearLayout shell, navigation, detail;
    private final Button[] rows = new Button[8];
    private final TextView title, hint;
    private final Button pause;
    private int language, state = -1;
    private static native void choose(int row);

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private String word(Key key) { return COPY[language][key.ordinal()]; }

    private void paint(Button b, int fill, boolean selected) {
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(fill);
        bg.setCornerRadius(0);
        bg.setStroke(dp(2),selected?0xffbd4338:0xff73cceb);
        b.setBackground(bg);
        b.setTextColor(fill==0xff143b57?0xfffff8d7:0xff102331);
    }

    private TextView label(Context c, int size) {
        TextView t = new TextView(c);
        t.setTextSize(size);
        t.setGravity(Gravity.CENTER);
        t.setTextColor(0xfff1f7fc);
        t.setPadding(dp(6),dp(6),dp(6),dp(6));
        return t;
    }

    RallyPanel(ProbeActivity c) {
        super(c);
        prefs = c.getPreferences(Context.MODE_PRIVATE);
        gameOptions=new GameOptions(prefs);
        String tag = prefs.getString("language", Locale.getDefault().getLanguage());
        for (int i = 0; i < TAGS.length; i++) {
            if (TAGS[i].equals(tag) || TAGS[i].startsWith(tag + "-")) language = i;
        }
        setFitsSystemWindows(true);
        sheet = new ScrollView(c);
        sheet.setBackgroundColor(0xff051723);
        shell=new LinearLayout(c);
        navigation=new LinearLayout(c);
        detail=new LinearLayout(c);
        detail.setOrientation(LinearLayout.VERTICAL);
        detail.setBackgroundColor(0xff75c9ee);
        detail.setGravity(Gravity.BOTTOM);
        LinearLayout content=navigation;
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(16),dp(6),dp(16),dp(6));
        title = label(c,20);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(0xfff4d44d);
        title.setAccessibilityLiveRegion(ACCESSIBILITY_LIVE_REGION_POLITE);
        content.addView(title);
        for(int i=0;i<rows.length;i++) {
            final int item=i;
            Button b=rows[i]=new Button(c);
            b.setAllCaps(false);
            b.setSoundEffectsEnabled(false);
            b.setTextSize(16);
            b.setMinHeight(dp(48));
            b.setPadding(dp(6),dp(3),dp(6),dp(3));
            b.setOnClickListener(v -> choose(item));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1,-2);
            lp.bottomMargin=dp(5);
            content.addView(b,lp);
        }
        hint=label(c,14);
        hint.setTextColor(0xff102331);
        hint.setGravity(Gravity.CENTER);
        detail.addView(hint,new LinearLayout.LayoutParams(-1,-2,1));
        int art=getResources().getIdentifier("court_sunset","drawable",c.getPackageName());
        if (art!=0) {
            android.widget.ImageView beach=new android.widget.ImageView(c);
            beach.setImageResource(art);
            beach.setAdjustViewBounds(true);
            beach.setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
            beach.setScaleType(android.widget.ImageView.ScaleType.FIT_END);
            detail.addView(beach,new LinearLayout.LayoutParams(-1,-2));
        }
        shell.addView(navigation);
        shell.addView(detail);
        sheet.addView(shell);
        addView(sheet,new LayoutParams(-1,-2,Gravity.CENTER));
        pause=new Button(c);
        pause.setText("Ⅱ");
        pause.setTextSize(18);
        pause.setPadding(0,0,0,0);
        pause.setSoundEffectsEnabled(false);
        paint(pause,0xff94c0ec,false);
        pause.setOnClickListener(v -> choose(8));
        addView(pause,new LayoutParams(dp(48),dp(48),Gravity.TOP|Gravity.END));
        home=new LinearLayout(c);
        home.setOrientation(LinearLayout.VERTICAL);
        home.setBackgroundColor(0xff000000);
        home.setGravity(Gravity.CENTER_HORIZONTAL);
        home.setClickable(true);
        home.setVisibility(GONE);
        addView(home,new LayoutParams(-1,-1));
        choices=new LinearLayout(c);
        choices.setVisibility(GONE);
        skip=label(c,15);
        skip.setMinHeight(dp(56));
        skip.setTextColor(0xffffdc4b);
        try {
            classic=new ClassicTitle(c, () -> {
                skip.setVisibility(GONE);
                choices.setVisibility(VISIBLE);
                resetDemoTimer();
            },this::openChoice);
            home.addView(classic,new LinearLayout.LayoutParams(-1,0,1));
            skip.setOnClickListener(v -> classic.skip());
            home.addView(skip);
            home.addView(choices,new LinearLayout.LayoutParams(-1,-2));
            for (int i=0;i<3;i++) {
                int mode=i==0?0:i==1?3:-1;
                Button b=shortcuts[i]=new Button(c);
                b.setAllCaps(false);
                b.setTextSize(15);
                b.setTypeface(Typeface.DEFAULT_BOLD);
                b.setSoundEffectsEnabled(false);
                b.setMinHeight(dp(50));
                b.setPadding(dp(3),dp(4),dp(3),dp(4));
                b.setOnClickListener(v -> openChoice(mode));
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);
                lp.setMargins(dp(3),dp(3),dp(3),dp(3));
                choices.addView(b,lp);
            }
            highlight(0);
        } catch (java.io.IOException failure) {
            android.util.Log.w("RallyPanel","Using text menu",failure);
        }
        demoLabel=label(c,14);
        demoLabel.setBackgroundColor(0xca051723);
        demoLabel.setTextColor(0xffffdc4b);
        demoLabel.setVisibility(GONE);
        addView(demoLabel,new LayoutParams(-2,-2,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL));
        sheet.setVisibility(GONE);
        pause.setVisibility(GONE);
    }

    @Override protected void onConfigurationChanged(android.content.res.Configuration config) {
        super.onConfigurationChanged(config);
        // Reapply sp sizes without destroying the SDL surface and the live match.
        title.setTextSize(20);
        hint.setTextSize(14);
        pause.setTextSize(18);
        for (Button row : rows) row.setTextSize(16);
        if (state>=0) update(state);
    }

    @Override protected void onLayout(boolean changed,int l,int t,int r,int b) {
        super.onLayout(changed,l,t,r,b);
        if (changed) updateGestureEdges();
    }

    private void updateGestureEdges() {
        if (android.os.Build.VERSION.SDK_INT<29) return;
        if ((state&16)!=0 || getWidth()==0) {
            setSystemGestureExclusionRects(java.util.Collections.emptyList());
            return;
        }
        int bottom=getHeight()-getPaddingBottom();
        int top=Math.max(0,bottom-dp(200));
        int edge=dp(36);
        setSystemGestureExclusionRects(java.util.Arrays.asList(
            new android.graphics.Rect(0,top,edge,bottom),
            new android.graphics.Rect(getWidth()-edge,top,getWidth(),bottom)));
    }

    @Override protected void onMeasure(int width,int height) {
        int available=MeasureSpec.getSize(width)-getPaddingLeft()-getPaddingRight();
        boolean wide=available>=dp(600) && available>MeasureSpec.getSize(height);
        int span=Math.min(dp(wide?820:370),available);
        if (classic!=null) choices.getLayoutParams().width=Math.min(dp(580),available);
        sheet.getLayoutParams().width=span;
        shell.setOrientation(wide?LinearLayout.HORIZONTAL:LinearLayout.VERTICAL);
        navigation.getLayoutParams().width=wide?Math.max(dp(246),span*2/5):-1;
        navigation.getLayoutParams().height=-2;
        detail.getLayoutParams().width=wide?span-navigation.getLayoutParams().width:-1;
        detail.getLayoutParams().height=wide?-1:-2;
        super.onMeasure(width,height);
    }

    void cycle() {
        language=(language+1)%TAGS.length;
        prefs.edit().putString("language",TAGS[language]).apply();
        if (state>=0) update(state);
    }

    void update(int flags) {
        boolean custom=(flags&GAME_SETTINGS)!=0;
        boolean demo=(flags&DEMO)!=0;
        boolean settings=(flags&(1<<20))!=0;
        boolean checking=(flags&(1<<24))!=0;
        boolean entering = (state & 16)==0 || state<0 || ((flags^state)&((1<<20)|(1<<24)|GAME_SETTINGS))!=0;
        boolean visibilityChanged=((state^flags)&16)!=0;
        state=flags;
        if (visibilityChanged) updateGestureEdges();
        boolean paused=(flags&16)!=0, started=(flags&32)!=0;
        int mode=(flags>>2)&3, winner=(flags>>6)&3, selected=(flags>>8)&7;
        int left=(flags>>12)&15, right=(flags>>16)&15;
        String score=left+" – "+right;
        Locale locale=Locale.forLanguageTag(TAGS[language]);
        if (started) {
            launching=false;
            options=false;
            if (classic!=null) classic.skip();
        }
        if (demo) demoShown=true;
        if (started) demoShown=false;
        demoLabel.setVisibility(demo?VISIBLE:GONE);
        if (demo) demoLabel.setText(gameOptions.demo(language));
        boolean showHome=classic!=null && paused && !started && !checking && !settings && !custom && !options;
        home.setVisibility(showHome?VISIBLE:GONE);
        resetDemoTimer();
        if (showHome) {
            skip.setText(HOME[language][3]);
            for (int i=0;i<3;i++) shortcuts[i].setText(HOME[language][i]);
        }
        sheet.setVisibility(paused && !showHome?VISIBLE:GONE);
        pause.setVisibility(paused || demo?GONE:VISIBLE);
        pause.setTextLocale(locale);
        pause.setContentDescription(word(Key.PAUSE)+(mode==2?"":". "+word(Key.SCORE)+" "+score));
        if (!paused || showHome) return;
        title.setTextLocale(locale);
        hint.setTextLocale(locale);
        String header="Pikachu Volleyball";
        if(winner!=0) header=word(mode==3?(winner==1?Key.LEFT:Key.RIGHT):(winner==2?Key.WIN:Key.LOSS));
        else if(started) header=word(Key.PAUSED);
        title.setText(header+(started && mode!=2?"   "+score:""));
        boolean active=started && winner==0;
        Key[] modes={Key.MATCH,Key.GOLD,Key.PRACTICE,Key.LOCAL};
        String[] controls=CONTROLS[language];
        String[] check=CHECK[language];
        String[] labels= new String[]{word(winner!=0?Key.AGAIN:started?Key.RESUME:Key.PLAY),
                word(active?Key.END:modes[mode]),word((flags&1)!=0?Key.JUMP:Key.PAD),
                word((flags&2)!=0?Key.OFF:Key.ON),word(Key.LANGUAGE)+"  ·  "+NAMES[language],controls[0],gameOptions.heading(language)};
        if (!active && mode==0) labels[1]=labels[1].replace("15",String.valueOf(gameOptions.points()));
        String[] drill=PRACTICE[language];
        boolean practicing=mode==2 && started;
        if (practicing) {
            labels=java.util.Arrays.copyOf(labels,8);
            labels[7]=drill[0];
        }
        if (custom) {
            title.setText(gameOptions.heading(language));
            labels=gameOptions.labels(language,check[0],controls[7]);
        }
        if (checking) {
            title.setText(check[0]);
            labels=new String[]{check[1],word((flags&2)!=0?Key.OFF:Key.ON),controls[7]};
        }
        if (settings) {
            title.setText(controls[0]);
            String[] pad=PAD_OPTIONS[language];
            labels=new String[]{controls[(flags&(1<<21))!=0?2:1],
                controls[(flags&(1<<22))!=0?4:3],
                controls[5]+" · "+((flags&(1<<23))!=0?"70%":"100%"),
                pad[0]+" · "+pad[1+((flags>>29)&3)],controls[6],controls[7]};
        }
        for(int i=0;i<rows.length;i++){
            Button b=rows[i];
            b.setVisibility(i<labels.length?VISIBLE:GONE);
            if (i>=labels.length) continue;
            b.setTextLocale(locale);
            b.setText(labels[i]);
            b.setSelected(i==selected);
            paint(b,i==selected?0xfff7dc52:0xff143b57,i==selected);
        }
        hint.setVisibility(settings?GONE:VISIBLE);
        String help=mode==2?drill[4]:word(mode==3?Key.LOCAL_HELP:Key.GUIDE);
        if (practicing) {
            help=drill[1]+" "+stats[0]+"  ·  "+drill[2]+" "+stats[1]+"  ·  "+drill[3]+" "+stats[2];
        }
        hint.setAccessibilityLiveRegion(checking?ACCESSIBILITY_LIVE_REGION_POLITE:ACCESSIBILITY_LIVE_REGION_NONE);
        if (checking) {
            String status=soundResult==0?word(Key.OFF):check[4+soundResult];
            help=status+"\n"+check[2]+"  "+volume+"\n"+check[3]+"  "+((flags>>25)&3)
                +"\n\n"+check[4]+"\nA   "+ratio(0)+"     B   "+ratio(2);
        }
        hint.setText(custom?gameOptions.hint(language):help);
        if(entering) sheet.scrollTo(0,0);
        sheet.post(() -> {
            if (state!=flags || !paused) return;
            if (entering && selected==0) {
                sheet.scrollTo(0,0);
                return;
            }
            Button b=rows[selected];
            b.requestRectangleOnScreen(new android.graphics.Rect(0,0,b.getWidth(),b.getHeight()),true);
        });
    }
}
