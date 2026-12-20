#include <SDL3/SDL.h>
#include <SDL3/SDL_main.h>
#include <quickjs.h>
#include <jni.h>

typedef struct {
    JSContext *ctx;
    JSValue dispatch, view;
    SDL_FRect pad, hit, jump, toggle, play, pause;
    SDL_Rect safe;
    bool split, paused, started;
    int direction;
    int32_t v[16];
} Lab;

JNIEXPORT void JNICALL Java_org_cajapersonal_runtimeprobe_ProbeActivity_back(
        JNIEnv *env, jclass activity) {
    (void)env;
    (void)activity;
    SDL_Event event = { .type = SDL_EVENT_USER };
    SDL_PushEvent(&event);
}

static int send_input(Lab *lab, const char *op, const char *id, int zone, float x, float y) {
    JSContext *ctx = lab->ctx;
    JSValue args[] = { JS_NewString(ctx, op), JS_NewString(ctx, id),
        JS_NewInt32(ctx, zone), JS_NewFloat64(ctx, x), JS_NewFloat64(ctx, y) };
    JSValue value = JS_Call(ctx, lab->dispatch, JS_UNDEFINED, 5, args);
    int32_t result = -1;
    if (JS_IsException(value) || JS_ToInt32(ctx, &result, value) < 0) result = -1;
    JS_FreeValue(ctx, value);
    for (int i = 0; i < 5; ++i) JS_FreeValue(ctx, args[i]);
    return result;
}

static bool reset(Lab *l) {

    l->direction = 4;
    return send_input(l, "reset", "", 0, 0, 0) == 0;
}

static void color(SDL_Renderer *r, Uint32 rgb) {
    SDL_SetRenderDrawColor(r, rgb >> 16, rgb >> 8, rgb, 255);
}

static void text(SDL_Renderer *r, float x, float y, float scale, const char *s) {
    SDL_SetRenderScale(r, scale, scale);
    SDL_RenderDebugText(r, x / scale - SDL_strlen(s) * 4.f, y / scale - 4, s);
    SDL_SetRenderScale(r, 1, 1);
}

static void button(SDL_Renderer *r, SDL_FRect b, Uint32 rgb, float scale, const char *s) {
    color(r, rgb);
    SDL_RenderFillRect(r, &b);
    color(r, 0x102239);
    if (!*s) return;
    scale = SDL_min(scale, b.h * .52f / 8.f);
    scale = SDL_min(scale, b.w * .78f / (8.f * SDL_strlen(s)));
    text(r, b.x + b.w/2, b.y + b.h/2, scale, s);
}

enum { PX, PY, SWING, CX, CY, CPU_SWING, BX, BY, LEFT, RIGHT, MARK_L, MARK_R,
       DELAY, POINT, WIN, CHAIN, FIELDS };

static bool read_view(Lab *l) {
    JSValue a = JS_Call(l->ctx, l->view, JS_UNDEFINED, 0, NULL);
    if (JS_IsException(a)) return false;
    bool ok = true;
    for (int i = 0; i < FIELDS; i++) {
        JSValue v = JS_GetPropertyUint32(l->ctx, a, i);
        if (JS_ToInt32(l->ctx, &l->v[i], v) < 0) ok = false;
        JS_FreeValue(l->ctx, v);
    }
    JS_FreeValue(l->ctx, a);
    return ok;
}

static void box(SDL_Renderer *r, float x, float y, float w, float h, Uint32 rgb) {
    SDL_FRect b = {x,y,w,h};
    color(r,rgb);
    SDL_RenderFillRect(r,&b);
}

static void disc(SDL_Renderer *r, int x, int y, int radius, Uint32 rgb) {
    for (int i=-radius; i<=radius; i++) {
        int half=(int)SDL_sqrtf(radius*radius-i*i);
        box(r,x-half,y+i,2*half+1,1,rgb);
    }
}

static void drone(SDL_Renderer *r, int x, int y, int swing, Uint32 paint, int side) {
    box(r,x-18,254,36,3,0x14203b);
    box(r,x-10,y+11,20,4,0xf67e67);
    box(r,x-6,y+15,12,3,0xffd575);
    if (swing) disc(r,x,y,26+swing,0x534575);
    disc(r,x,y,19,0x111833);
    disc(r,x,y,16,paint);
    box(r,x-18,y-5,36,13,paint);
    box(r,x-12+side*4,y-6,24,12,0x151831);
    for(int i=-1;i<=1;i+=2) box(r,x+side*4+i*6-1,y-3,3,5,0xf7f9ff);
    box(r,x-7,y-13,11,2,0xffffff);
}

static void court(SDL_Renderer *r, Lab *l, SDL_Rect viewport) {
    float scale=viewport.w/432.f;
    SDL_SetRenderScale(r,scale,scale);
    SDL_Rect logical={(int)(viewport.x/scale),(int)(viewport.y/scale),432,304};
    SDL_SetRenderViewport(r,&logical);
    const int32_t *v=l->v;
    box(r,0,0,432,304,0x262354);
    for (int i=0;i<18;i++) box(r,0,31+10*i,432,10,0x382861+i*0x090301);
    for(int i=0;i<24;i++) box(r,(i*191)%430,36+(i*17)%90,2,2,0xffd8ab);
    disc(r,216,157,54,0xffbc72);
    disc(r,216,157,46,0xffe6a3);
    for (int i=0;i<5;i++) box(r,162,161+9*i,109,2+i,0xed8167);
    for(int i=0;i<25;i++){
        int h=(i*31)%51+10;
        box(r,i*18,220-h,18,h,0x593b73);
        box(r,i*18+4,224-h,4,3,0xffb77b);
    }
    box(r,0,208,432,48,0x344474);
    for(int i=0;i<36;i++) box(r,(i*97)%415,209+(i*19)%45,14,2,0x536697);
    box(r,0,256,432,48,0x172641);
    box(r,0,256,432,3,0xede9dc);
    for(int i=0;i<2;i++){
        int x=v[MARK_L+i];
        box(r,x-26,255,52,6,0xffc455);
        box(r,x-20,261,40,2,0xfd785b);
    }
    for(int i=0;i<7;i++) box(r,215,174+i*12,3,7,0xffddb5);
    drone(r,v[PX],v[PY],v[SWING],0x43ebd1,1);
    drone(r,v[CX],v[CY],v[CPU_SWING],0xff886f,-1);
    disc(r,v[BX],v[BY],11,0x432043);
    disc(r,v[BX],v[BY],9,0xffbf39);
    disc(r,v[BX]-3,v[BY]-3,4,0xfff9dd);
    char score[64];
    SDL_snprintf(score,sizeof(score),"YOU  %d       %d  CPU",v[LEFT],v[RIGHT]);
    color(r,0xffffff);
    SDL_RenderDebugText(r,144,12,score);
    color(r,0xffdc93);
    SDL_RenderDebugText(r,116,280,"FIRST TO 5   /   GOLD x2");
    if(v[DELAY] && !l->paused){
        const char *msg=v[POINT]==0?"READY":v[POINT]>0?"YOUR POINT":"CPU POINT";
        box(r,160,55,112,23,0x151831);
        color(r,0xffffff);
        SDL_RenderDebugText(r,216-4*SDL_strlen(msg),63,msg);
    }
    SDL_SetRenderViewport(r,NULL);
    SDL_SetRenderScale(r,1,1);
}

static void draw(SDL_Renderer *r, Lab *l) {
    SDL_Rect a=l->safe;
    bool wide=a.w>=a.h*1.5f;
    float u=SDL_min(a.w/20.f,a.h/15.f);
    float size=wide?SDL_min(a.w*.19f,a.h*.45f):u*7.4f;
    float mid=a.x+a.w*.5f;
    float cy=a.y+a.h-(wide?size*.68f:size*.61f);
    float px=a.x+size*.57f, rx=a.x+a.w-size*.57f;
    float scale=SDL_min((wide?a.w-size*2.22f:a.w)/432.f,
                        (wide?a.h:a.h-size*1.18f)/304.f);
    SDL_Rect v={mid-216*scale,a.y+((wide?a.h:a.h-size*1.18f)-304*scale)*.5f,
                432*scale,304*scale};
    if (v.w < 1 || v.h < 1) return;
    color(r,0x0c172b);
    SDL_RenderClear(r);
    court(r,l,v);
    float k=size/3;
    l->pad=(SDL_FRect){px-size/2,cy-size/2,size,size};
    l->hit=(SDL_FRect){rx-size*.4f,cy-size*.36f,size*.8f,size*.72f};
    l->jump=(SDL_FRect){rx-size*.48f,cy-size*.94f,size*.76f,size*.51f};
    if(l->split && !wide) {
        l->jump=(SDL_FRect){rx-size*.91f,cy-size*.45f,size*.6f,size*.61f};
        l->hit=(SDL_FRect){rx-size*.24f,cy-size*.21f,size*.67f,size*.66f};
    }
    if(l->paused){
        float y=a.y+a.h*.5f;
        float s=SDL_min(a.w/20.f,a.h/14.f);
        box(r,mid-8*s,y-6.6f*s,16*s,13.2f*s,0x111f39);
        color(r,0xffcf79);
        const char *title=l->v[WIN]?(l->v[WIN]==1?"YOU WIN":"CPU WINS"):
            l->started?"PAUSED":"PULSE RALLY";
        text(r,mid,y-4.95f*s,s*.14f,title);
        l->play=(SDL_FRect){mid-6*s,y-3.45f*s,12*s,2.6f*s};
        l->toggle=(SDL_FRect){mid-6*s,y-.32f*s,12*s,2.55f*s};
        button(r,l->play,0x65efd0,s*.13f,l->v[WIN]?"REMATCH":l->started?"RESUME":"PLAY");
        button(r,l->toggle,0x86b6ef,s*.097f,l->split?"B  /  JUMP KEY":"A  /  UP JUMPS");
        color(r,0xf4f6fc);
        text(r,mid,y+3.65f*s,s*.075f,"TAP BLUE TO SWITCH");
        text(r,mid,y+5.05f*s,s*.068f,"GOLD LANDING = 2 PTS");
    } else {
        const char *names[]={"UL","UP","UR","<","+",">","DL","DN","DR"};
        for(int i=0;i<9;i++){
            SDL_FRect key={l->pad.x+(i%3)*k,l->pad.y+(i/3)*k,k*.95f,k*.95f};
            bool off=l->split && i<3;
            button(r,key,off?0x182d48:l->direction==i?0x65efd0:0x76a7bc,
                k*.034f,off?"":names[i]);
        }
        button(r,l->hit,l->v[SWING]?0xffeeaf:0xffc85e,k*.06f,"HIT");
        if(l->split) button(r,l->jump,0x65efd0,k*.041f,"JUMP");
        l->pause=(SDL_FRect){a.x+a.w-2.6f*u,a.y,2.6f*u,2.4f*u};
        button(r,l->pause,0x86b6ef,u*.09f,"II");
    }
    SDL_RenderPresent(r);
}

static bool contact(SDL_Renderer *r, Lab *l, SDL_TouchFingerEvent f) {
    int w, h;
    if (!SDL_GetRenderOutputSize(r, &w, &h)) return false;
    SDL_FPoint point = {f.x*w, f.y*h};
    bool down = f.type == SDL_EVENT_FINGER_DOWN;
    if (l->paused) {
        if (down && SDL_PointInRectFloat(&point,&l->toggle)) {
            l->split = !l->split;
            return send_input(l,l->split?"B":"A","",0,0,0)==0;
        }
        if (down && SDL_PointInRectFloat(&point,&l->play)) {
            if (l->v[WIN] && send_input(l,"restart","",0,0,0)<0) return false;
            l->paused=false;
            l->started=true;
            return reset(l);
        }
        return true;
    }
    if (down && SDL_PointInRectFloat(&point,&l->pause)) {
        l->paused=true;
        return reset(l);
    }
    int zone = SDL_PointInRectFloat(&point, &l->pad) ? 1 :
        SDL_PointInRectFloat(&point, &l->hit) ? 2 :
        (l->split && SDL_PointInRectFloat(&point, &l->jump)) ? 3 : 0;
    char id[48];
    SDL_snprintf(id, sizeof(id), "%" SDL_PRIu64 ":%" SDL_PRIu64, f.touchID, f.fingerID);
    const char *op = down ? "start" : f.type == SDL_EVENT_FINGER_UP ? "end" : "move";
    float x = 2*(point.x - l->pad.x)/l->pad.w - 1;
    float y = 2*(point.y - l->pad.y)/l->pad.h - 1;
    if (send_input(l, op, id, zone, x, y) < 0) return false;

    return true;
}

static bool run(SDL_Renderer *r, Lab *l) {
    if (!SDL_GetRenderSafeArea(r, &l->safe) || !reset(l) || !read_view(l)) return false;
    bool dirty = true;
    Uint64 next = 0;
    while (true) {
        Uint64 now = SDL_GetTicks();
        if (!l->paused && now >= next) {
            int effect = send_input(l,"step","",0,0,0);
            if (effect < 0 || !read_view(l)) return false;
            l->direction = send_input(l,"direction","",0,0,0);
            if (l->v[WIN]) {
                l->paused=true;
                if (!reset(l)) return false;
            }
            next = now + 40;
            dirty = true;
        }
        if (dirty) {
            draw(r, l);
            dirty = false;
        }
        SDL_Event e;
        if (!l->paused) {
            Uint64 after = SDL_GetTicks();
            if (after >= next) {
                if (!SDL_PollEvent(&e)) continue;
            } else if (!SDL_WaitEventTimeout(&e, (Sint32)(next-after))) continue;
        } else if (!SDL_WaitEvent(&e)) return false;
        switch (e.type) {
        case SDL_EVENT_QUIT:
        case SDL_EVENT_TERMINATING:
            return true;
        case SDL_EVENT_USER:
            if (l->paused) return true;
            l->paused = true;
            if (!reset(l)) return false;
            dirty = true;
            break;
        case SDL_EVENT_WINDOW_FOCUS_LOST:
        case SDL_EVENT_WILL_ENTER_BACKGROUND:
        case SDL_EVENT_FINGER_CANCELED:
            l->paused = true;
            if (!reset(l)) return false;
            dirty = true;
            break;
        case SDL_EVENT_WINDOW_PIXEL_SIZE_CHANGED:
        case SDL_EVENT_WINDOW_SAFE_AREA_CHANGED: {
            SDL_Rect bounds;
            if (!SDL_GetRenderSafeArea(r, &bounds)) return false;
            if (!SDL_RectsEqual(&bounds, &l->safe)) {
                l->safe = bounds;
                l->paused = true;
                if (!reset(l)) return false;
            }
            dirty = true;
            break;
        }
        case SDL_EVENT_WINDOW_FOCUS_GAINED:
        case SDL_EVENT_WINDOW_RESTORED:
        case SDL_EVENT_DID_ENTER_FOREGROUND:
        case SDL_EVENT_WINDOW_EXPOSED:
        case SDL_EVENT_RENDER_DEVICE_RESET:
        case SDL_EVENT_RENDER_TARGETS_RESET:
            dirty = true;
            break;
        case SDL_EVENT_FINGER_DOWN:
        case SDL_EVENT_FINGER_MOTION:
        case SDL_EVENT_FINGER_UP:
            if (!contact(r, l, e.tfinger)) return false;
            if (l->paused) dirty = true;
            break;
        }
    }
}

int main(int argc, char **argv) {
    (void)argc;
    (void)argv;
    SDL_SetHint(SDL_HINT_TOUCH_MOUSE_EVENTS, "0");
    if (!SDL_Init(SDL_INIT_VIDEO)) return 1;
    SDL_Window *window = NULL;
    SDL_Renderer *renderer = NULL;
    Lab lab = { .dispatch = JS_UNDEFINED, .view = JS_UNDEFINED, .paused = true };
    JSRuntime *rt = JS_NewRuntime();
    bool ok = false;
    if (!rt) goto done;
    JS_SetMemoryLimit(rt, 8 * 1024 * 1024);
    lab.ctx = JS_NewContext(rt);
    if (!lab.ctx) goto done;
    size_t length;
    char *script = SDL_LoadFile("touch.js", &length);
    if (!script) goto done;
    JSValue result = JS_Eval(lab.ctx, script, length, "touch.js", JS_EVAL_TYPE_GLOBAL);
    SDL_free(script);
    if (JS_IsException(result)) goto done;
    JS_FreeValue(lab.ctx, result);
    JSValue global = JS_GetGlobalObject(lab.ctx);
    lab.dispatch = JS_GetPropertyStr(lab.ctx, global, "dispatch");
    lab.view = JS_GetPropertyStr(lab.ctx, global, "view");
    JS_FreeValue(lab.ctx, global);
    if (!JS_IsFunction(lab.ctx, lab.dispatch)) goto done;
    if (!SDL_CreateWindowAndRenderer("Pulse Rally", 480, 800, SDL_WINDOW_RESIZABLE,
                                     &window, &renderer)) goto done;
    ok = run(renderer, &lab);
done:
    if (!ok) SDL_LogError(SDL_LOG_CATEGORY_APPLICATION, "Touch lab failed: %s", SDL_GetError());
    if (lab.ctx) {
        JS_FreeValue(lab.ctx, lab.view);
        JS_FreeValue(lab.ctx, lab.dispatch);
        JS_FreeContext(lab.ctx);
    }
    if (rt) JS_FreeRuntime(rt);
    SDL_DestroyRenderer(renderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return ok ? 0 : 1;
}
