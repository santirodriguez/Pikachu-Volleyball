#include <SDL3/SDL.h>
#include <SDL3/SDL_main.h>
#include <quickjs.h>
#include <jni.h>
#include "ownership.h"
#include "cadence.h"

typedef struct {
    JSContext *ctx;
    JSValue dispatch, view;
    SDL_FRect pad, hit, jump;
    SDL_Gamepad *devices[2];
    SDL_Texture *sky;
    int previousUI, source;
    int selected, mode, axis[2][2];
    Ownership ownership;
    Cadence cadence;
    bool diagnostics;
    unsigned binding;
    bool muted, settings, mirror, large, dim, background;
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

JNIEXPORT void JNICALL Java_org_cajapersonal_runtimeprobe_RallyPanel_choose(
        JNIEnv *env, jclass cls, jint row) {
    (void)env;
    (void)cls;
    SDL_Event event = { .type = SDL_EVENT_USER };
    event.user.code = row + 1;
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

static int bridge(int op, int value);

static bool reset(Lab *l) {
    if (l->paused) bridge(2,0);
    l->selected=0;
    l->cadence.valid=false;
    SDL_zeroa(l->axis);
    SDL_zero(l->ownership);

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

static void button(SDL_Renderer *r, bool dim, SDL_FRect b, Uint32 rgb, float scale, const char *s) {
    SDL_SetRenderDrawColor(r,rgb>>16,rgb>>8,rgb,dim?180:255);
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

// Keep the event queue as the only writer of simulation and menu state.
static int bridge(int op, int value) {
    JNIEnv *env = SDL_GetAndroidJNIEnv();
    if (!env) return 0;
    jobject activity = SDL_GetAndroidActivity();
    if (!activity) return 0;
    jclass cls = (*env)->GetObjectClass(env, activity);
    jmethodID method = (*env)->GetMethodID(env, cls, "rallyBridge", "(II)I");
    int result = method ? (*env)->CallIntMethod(env, activity, method, op, value) : 0;
    if ((*env)->ExceptionCheck(env)) {
        (*env)->ExceptionClear(env);
        SDL_Log("Rally bridge unavailable, op=%d", op);
        result = 0;
    }
    (*env)->DeleteLocalRef(env, cls);
    (*env)->DeleteLocalRef(env, activity);
    return result;
}

static int preferences(Lab *l) {
    return (l->mode<<2) | (l->muted<<1) | l->split |
        (l->mirror<<4) | (l->large<<5) | (l->dim<<6);
}

static bool activate(Lab *l, int item) {
    if (l->background) return true;
    if (l->diagnostics) {
        if (item==2) {
            l->diagnostics=false;
            l->selected=6;
            return true;
        }
        if (item>2) return true;
        l->selected=item;
        if (item==1) {
            l->muted=!l->muted;
            bridge(1,preferences(l));
            if (l->muted) bridge(2,0);
        }
        bridge(8,l->muted);
        return true;
    }
    if (l->settings) {
        l->selected=item;
        switch (item) {
        case 0: l->mirror=!l->mirror; break;
        case 1: l->large=!l->large; break;
        case 2: l->dim=!l->dim; break;
        case 3: l->mirror=l->large=l->dim=false; break;
        default: l->settings=false; l->selected=5; break;
        }
        bridge(1,preferences(l));
        return true;
    }
    if (item==6) {
        l->diagnostics=true;
        l->selected=0;
        for (int i=0;i<2;i++) {
            bridge(9+i*2,l->cadence.late[i]);
            bridge(10+i*2,l->cadence.intervals[i]);
        }
        bridge(8,l->muted);
        return true;
    }
    if (item==7) {
        if (l->mode!=2 || !l->started) return true;
        if (send_input(l,"repeat","",0,0,0)<0 || !read_view(l)) return false;
        l->paused=false;
        return reset(l);
    }
    if (item==5) {
        l->settings=true;
        l->selected=0;
        return true;
    }
    l->selected = item;
    switch (item) {
    case 0:
        if ((!l->started || l->v[WIN]) &&
            send_input(l,"restart","",l->mode,0,0)<0) return false;
        l->started=true;
        l->paused=false;
        l->selected=0;
        return reset(l);
    case 1:
        if (l->started && !l->v[WIN]) {
            l->started=false;
            l->selected=0;
            if (send_input(l,"restart","",l->mode,0,0)<0 || !read_view(l)) return false;
        } else {
            l->mode=(l->mode+1)%4;
            l->started=false;
            if (send_input(l,"restart","",l->mode,0,0)<0 || !read_view(l)) return false;
        }
        break;
    case 2:
        l->split=!l->split;
        if (send_input(l,l->split?"B":"A","",0,0,0)<0) return false;
        break;
    case 4:
        bridge(4,0);
        return true;
    case 3:
        l->muted=!l->muted;
        bridge(2,l->muted?0:1);
        break;
    }
    bridge(1,preferences(l));
    return true;
}

static bool command(Lab *l, char key, bool down) {
    if (!key || l->background) return true;
    if (l->paused) {
        if (!down) return true;
        int count=l->diagnostics?3:l->settings?5:(l->mode==2 && l->started?8:7);
        if (key=='U' || key=='L') l->selected=(l->selected+count-1)%count;
        if (key=='D' || key=='R') l->selected=(l->selected+1)%count;
        if (key=='H' || key=='J') return activate(l,l->selected);
        if (key=='P') return activate(l,l->diagnostics?2:l->settings?4:0);
        return true;
    }
    if (key=='P') {
        if (!down) return true;
        l->paused=true;
        return reset(l);
    }
    const char code[2]={key,0};
    bool right = l->mode==3 && l->source!=1;
    if (!transition(&l->ownership,right,key,l->binding,down)) return true;
    return send_input(l,right?(down?"press2":"release2"):(down?"press":"release"),code,0,0,0)>=0;
}

static char keyboard(SDL_Keycode k) {
    switch (k) {
    case SDLK_LEFT: return 'L';
    case SDLK_RIGHT: return 'R';
    case SDLK_UP: return 'U';
    case SDLK_DOWN: return 'D';
    case SDLK_SPACE: return 'J';
    case SDLK_RETURN: case SDLK_Z: return 'H';
    case SDLK_P: return 'P';
    default: return 0;
    }
}

static char controller(Uint8 button) {
    switch (button) {
    case SDL_GAMEPAD_BUTTON_DPAD_LEFT: return 'L';
    case SDL_GAMEPAD_BUTTON_DPAD_RIGHT: return 'R';
    case SDL_GAMEPAD_BUTTON_DPAD_UP: return 'U';
    case SDL_GAMEPAD_BUTTON_DPAD_DOWN: return 'D';
    case SDL_GAMEPAD_BUTTON_SOUTH: return 'J';
    case SDL_GAMEPAD_BUTTON_WEST: case SDL_GAMEPAD_BUTTON_EAST: return 'H';
    case SDL_GAMEPAD_BUTTON_START: return 'P';
    default: return 0;
    }
}

static bool stick(Lab *l, int axis, Sint16 value) {
    if (axis!=SDL_GAMEPAD_AXIS_LEFTX && axis!=SDL_GAMEPAD_AXIS_LEFTY) return true;
    l->binding=STICK_ONE+l->source;
    int index=axis==SDL_GAMEPAD_AXIS_LEFTY;
    int old=l->axis[l->source][index];
    int next=value>15000 ? 1 : value<-15000 ? -1 : SDL_abs(value)<9000 ? 0 : old;
    if (old==next) return true;
    const char *keys=index?"UD":"LR";
    l->axis[l->source][index]=next;
    if (old && !command(l,keys[old>0],false)) return false;
    return !next || command(l,keys[next>0],true);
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

static void scenery(SDL_Renderer *r) {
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
}

// Build the static skyline once per renderer generation, with a direct fallback.
static void prepare_sky(SDL_Renderer *r, Lab *l) {
    SDL_DestroyTexture(l->sky);
    l->sky=SDL_CreateTexture(r,SDL_PIXELFORMAT_RGBA8888,SDL_TEXTUREACCESS_TARGET,432,304);
    if (!l->sky) return;
    if (!SDL_SetRenderTarget(r,l->sky)) {
        SDL_DestroyTexture(l->sky);
        l->sky=NULL;
        return;
    }
    scenery(r);
    SDL_SetRenderTarget(r,NULL);
    SDL_SetTextureScaleMode(l->sky,SDL_SCALEMODE_NEAREST);
}

static void court(SDL_Renderer *r, Lab *l, SDL_Rect viewport) {
    float scale=viewport.w/432.f;
    SDL_SetRenderScale(r,scale,scale);
    SDL_Rect logical={(int)(viewport.x/scale),(int)(viewport.y/scale),432,304};
    SDL_SetRenderViewport(r,&logical);
    const int32_t *v=l->v;
    if (!l->sky || !SDL_RenderTexture(r,l->sky,NULL,NULL)) scenery(r);
    for(int i=0;l->mode==1 && i<2;i++){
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
    SDL_snprintf(score,sizeof(score),"%d    :    %d",v[LEFT],v[RIGHT]);
    if(l->mode==2) {
        SDL_snprintf(score,sizeof(score),"x %d   /   ^ %d",v[CHAIN],v[POINT]);
        if(v[DELAY] && !l->paused) {
            // Shrinking serve timer and a stationary marker for the opening drop.
            box(r,v[BX]-24,256,48,4,0x183352);
            box(r,v[BX]-v[DELAY],256,2*v[DELAY],4,0x65efd0);
        }
    }
    color(r,0xffffff);
    SDL_RenderDebugText(r,216-4*SDL_strlen(score),12,score);
    color(r,0xffdc93);
    const char *caption=l->mode==2?"~":l->mode==1?"5   /   x2":l->mode==3?"1P   /   2P":"1P   /   CPU";
    SDL_RenderDebugText(r,216-4*SDL_strlen(caption),280,caption);
    if(l->mode!=2 && v[DELAY] && !l->paused && v[POINT]) {
        int x = v[POINT]>0?108:324;
        box(r,x-20,55,40,23,0x151831);
        color(r,0xffffff);
        SDL_RenderDebugText(r,x-8,63,SDL_abs(v[POINT])==2?"+2":"+1");
    }
    SDL_SetRenderViewport(r,NULL);
    SDL_SetRenderScale(r,1,1);
}

static void draw(SDL_Renderer *r, Lab *l) {
    SDL_Rect a=l->safe;
    bool wide=a.w>=a.h*1.5f;
    float u=SDL_min(a.w/20.f,a.h/15.f);
    float size=wide?SDL_min(a.w*.19f,a.h*.45f):u*7.4f;
    if (l->large) size=SDL_min(size*1.18f,wide?a.h*.52f:a.w*.45f);
    float mid=a.x+a.w*.5f;
    float cy=a.y+a.h-(wide?size*.68f:size*.61f);
    float px=a.x+size*.57f, rx=a.x+a.w-size*.57f;
    float shelf=size*(!wide && l->large && l->split?1.58f:1.18f);
    float scale=SDL_min((wide?a.w-size*2.22f:a.w)/432.f,
                        (wide?a.h:a.h-shelf)/304.f);
    SDL_Rect v={mid-216*scale,a.y+((wide?a.h:a.h-shelf)-304*scale)*.5f,
                432*scale,304*scale};
    if (v.w < 1 || v.h < 1) return;
    color(r,0x0c172b);
    SDL_RenderClear(r);
    court(r,l,v);
    float k=size/3;
    l->pad=(SDL_FRect){px-size/2,cy-size/2,size,size};
    l->hit=(SDL_FRect){rx-size*.4f,cy-size*.36f,size*.8f,size*.72f};
    l->jump=(SDL_FRect){rx-size*.48f,cy-size*.94f,size*.76f,size*.51f};
    if(l->split && !wide && !l->large) {
        l->jump=(SDL_FRect){rx-size*.91f,cy-size*.45f,size*.6f,size*.61f};
        l->hit=(SDL_FRect){rx-size*.24f,cy-size*.21f,size*.67f,size*.66f};
    }
    if (l->mirror) {
        SDL_FRect *areas[]={&l->pad,&l->hit,&l->jump};
        for (int i=0;i<3;i++) areas[i]->x=2*mid-areas[i]->x-areas[i]->w;
    }
    int pads=(l->devices[0]!=NULL)+(l->devices[1]!=NULL);
    int ui=(pads<<25) | (l->diagnostics<<24) | (l->settings<<20) | ((preferences(l)>>4)<<21) | l->split | (l->muted<<1) | (l->mode<<2) | (l->paused<<4) |
        (l->started<<5) | (l->v[WIN]<<6) | (l->selected<<8) |
        (l->v[LEFT]<<12) | (l->v[RIGHT]<<16);
    if (ui!=l->previousUI) {
        if (l->mode==2 && l->started && l->paused) {
            bridge(5,l->v[MARK_L]);
            bridge(6,l->v[MARK_R]);
            bridge(7,l->v[POINT]);
        }
        bridge(3,ui);
        l->previousUI=ui;
    }
    if(!l->paused){
        SDL_SetRenderDrawBlendMode(r,SDL_BLENDMODE_BLEND);
        const char *names[]={"\\","^","/","<","+",">","/","v","\\"};
        for(int i=0;i<9;i++){
            SDL_FRect key={l->pad.x+(i%3)*k,l->pad.y+(i/3)*k,k*.95f,k*.95f};
            bool off=l->split && i<3;
            button(r,l->dim,key,off?0x182d48:l->direction==i?0x65efd0:0x76a7bc,
                k*.052f,off?"":names[i]);
        }
        button(r,l->dim,l->hit,l->v[SWING]?0xffeeaf:0xffc85e,k*.12f,"*");
        if(l->split) button(r,l->dim,l->jump,0x65efd0,k*.095f,"^");
        SDL_SetRenderDrawBlendMode(r,SDL_BLENDMODE_NONE);
    }
    SDL_RenderPresent(r);
}

static bool contact(SDL_Renderer *r, Lab *l, SDL_TouchFingerEvent f) {
    int w, h;
    if (!SDL_GetRenderOutputSize(r, &w, &h)) return false;
    SDL_FPoint point = {f.x*w, f.y*h};
    bool down = f.type == SDL_EVENT_FINGER_DOWN;
    if (l->paused) return true;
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
    int pref=bridge(0,0);
    if (pref<0 || pref>127) pref=0;
    l->split=pref&1;
    l->muted=pref&2;
    l->mode=(pref>>2)&3;
    l->mirror=pref&16;
    l->large=pref&32;
    l->dim=pref&64;
    if (send_input(l,l->split?"B":"A","",0,0,0)<0 ||
        send_input(l,"restart","",l->mode,0,0)<0 || !read_view(l)) return false;
    prepare_sky(r,l);
    l->previousUI=-1;
    bool dirty = true;
    Uint64 next = 0;
    while (true) {
        Uint64 now = SDL_GetTicks();
        if (!l->paused && now >= next) {
            record_step(&l->cadence,l->split,now);
            int effect = send_input(l,"step","",0,0,0);
            if (effect < 0 || !read_view(l)) return false;
            l->direction = send_input(l,"direction","",0,0,0);
            if (l->v[WIN]) {
                l->paused=true;
                if (!reset(l)) return false;
            }
            if (effect && !l->muted) bridge(2,effect);
            next = now + 40;
            dirty = true;
        }
        if (dirty && !l->background) {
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
            if (l->background) break;
            if (e.user.code>=1 && e.user.code<=8) {
                if (l->paused && !activate(l,e.user.code-1)) return false;
                dirty=true;
                break;
            }
            if (e.user.code==9 && l->paused) break;
            if (l->settings || l->diagnostics) {
                if (!activate(l,l->diagnostics?2:4)) return false;
                dirty=true;
                break;
            }
            if (l->paused) return true;
            l->paused = true;
            if (!reset(l)) return false;
            dirty = true;
            break;
        case SDL_EVENT_WILL_ENTER_BACKGROUND:
        case SDL_EVENT_DID_ENTER_BACKGROUND:
            l->background=true;
            /* fall through */
        case SDL_EVENT_WINDOW_FOCUS_LOST:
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
        case SDL_EVENT_WINDOW_EXPOSED:
            dirty=true;
            break;
        case SDL_EVENT_DID_ENTER_FOREGROUND:
            l->background=false;
            next=0;
            dirty=true;
            break;
        case SDL_EVENT_RENDER_DEVICE_RESET:
        case SDL_EVENT_RENDER_TARGETS_RESET:
            prepare_sky(r,l);
            dirty = true;
            break;
        case SDL_EVENT_KEY_DOWN:
        case SDL_EVENT_KEY_UP:
            l->source=0;
            l->binding=e.key.key==SDLK_RETURN?KEY_ALT:KEYBOARD;
            if (!e.key.repeat && !command(l,keyboard(e.key.key),e.key.down)) return false;
            dirty=true;
            break;
        case SDL_EVENT_GAMEPAD_ADDED:
            for(int i=0;i<2;i++) {
                if (!l->devices[i]) {
                    l->devices[i]=SDL_OpenGamepad(e.gdevice.which);
                    dirty=true;
                    break;
                }
            }
            break;
        case SDL_EVENT_GAMEPAD_REMOVED:
            for(int i=0;i<2;i++) {
                if (!l->devices[i] || SDL_GetGamepadID(l->devices[i])!=e.gdevice.which) continue;
                SDL_CloseGamepad(l->devices[i]);
                l->devices[i]=NULL;
                l->paused=true;
                if (!reset(l)) return false;
                dirty=true;
            }
            break;
        case SDL_EVENT_GAMEPAD_BUTTON_DOWN:
        case SDL_EVENT_GAMEPAD_BUTTON_UP:
        case SDL_EVENT_GAMEPAD_AXIS_MOTION: {
            bool analog=e.type==SDL_EVENT_GAMEPAD_AXIS_MOTION;
            SDL_JoystickID id=analog?e.gaxis.which:e.gbutton.which;
            for(int i=0;i<2;i++) {
                if (!l->devices[i] || SDL_GetGamepadID(l->devices[i])!=id) continue;
                l->source=i;
                if (analog) {
                    int last=l->selected;
                    if (!stick(l,e.gaxis.axis,e.gaxis.value)) return false;
                    if (last!=l->selected) dirty=true;
                } else {
                    l->binding=(e.gbutton.button==SDL_GAMEPAD_BUTTON_EAST?ALT_ONE:PAD_ONE)+i;
                    if (!command(l,controller(e.gbutton.button),e.gbutton.down)) return false;
                    dirty=true;
                }
            }
            break;
        }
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
    if (!SDL_Init(SDL_INIT_VIDEO | SDL_INIT_GAMEPAD)) return 1;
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
    for (int i=0;i<2;i++) if (lab.devices[i]) SDL_CloseGamepad(lab.devices[i]);
    SDL_DestroyTexture(lab.sky);
    SDL_DestroyRenderer(renderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return ok ? 0 : 1;
}
