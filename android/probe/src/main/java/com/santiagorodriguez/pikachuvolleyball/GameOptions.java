package com.santiagorodriguez.pikachuvolleyball;

import android.content.SharedPreferences;

// Selection zero matches the desktop defaults. Match settings are sampled on restart.
final class GameOptions {
    private static final String[] KEYS={"music","effects","speed","points","filter","demo"};
    private static final int[] COUNTS={2,3,3,3,2,2};
    private static final int[] FPS={25,30,20}, POINTS={15,5,10};
    private static final String[][] TEXT={
        {"Game settings","Music","Effects","Speed","Points","Graphics","Auto demo","On","Off","Stereo","Mono","Normal","Fast","Slow","Sharp","Smooth","Speed, points and graphics apply to new matches.","Demo · Tap to return"},
        {"Ajustes de juego","Música","Efectos","Velocidad","Puntos","Gráficos","Demo automática","Sí","No","Estéreo","Mono","Normal","Rápida","Lenta","Nítidos","Suaves","La velocidad, los puntos y los gráficos se aplican a la próxima partida.","Demo · Tocá para volver"},
        {"Configuració del joc","Música","Efectes","Velocitat","Punts","Gràfics","Demo automàtica","Sí","No","Estèreo","Mono","Normal","Ràpida","Lenta","Nítids","Suaus","Velocitat, punts i gràfics s’apliquen a la partida següent.","Demo · Toca per tornar"},
        {"게임 설정","음악","효과음","속도","목표 점수","그래픽","자동 시범","켜짐","꺼짐","스테레오","모노","보통","빠르게","느리게","선명하게","부드럽게","속도, 점수, 그래픽은 다음 경기부터 적용됩니다.","시범 경기 · 탭하여 돌아가기"},
        {"ゲーム設定","音楽","効果音","速度","勝利点","画質","自動デモ","オン","オフ","ステレオ","モノラル","標準","速い","遅い","くっきり","なめらか","速度、勝利点、画質は次の試合から反映されます。","デモ・タップで戻る"},
        {"游戏设置","音乐","音效","速度","获胜分数","画质","自动演示","开","关","立体声","单声道","正常","快","慢","清晰","平滑","速度、分数和画质将在下一场比赛生效。","演示 · 轻触返回"}
    };

    private final SharedPreferences prefs;
    GameOptions(SharedPreferences prefs) { this.prefs=prefs; }

    int get(int row) {
        try {
            int n=prefs.getInt(KEYS[row],0);
            return n>=0 && n<COUNTS[row]?n:0;
        } catch (ClassCastException invalid) { return 0; }
    }

    void cycle(int row) {
        prefs.edit().putInt(KEYS[row],(get(row)+1)%COUNTS[row]).apply();
    }

    int packed() { return FPS[get(2)] | (points()<<8) | (get(4)<<16); }
    int points() { return POINTS[get(3)]; }
    String heading(int language) { return TEXT[language][0]; }
    String hint(int language) { return TEXT[language][16]; }
    String demo(int language) { return TEXT[language][17]; }

    String[] labels(int language, String diagnostics, String back) {
        String[] t=TEXT[language];
        return new String[]{
            t[1]+" · "+t[7+get(0)], t[2]+" · "+t[get(1)==2?8:9+get(1)],
            t[3]+" · "+t[11+get(2)], t[4]+" · "+points(),
            t[5]+" · "+t[14+get(4)], t[6]+" · "+t[7+get(5)], diagnostics, back
        };
    }
}
