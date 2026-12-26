#include <SDL3/SDL.h>
#include <SDL3/SDL_main.h>
#include <jni.h>
#include <quickjs.h>

typedef struct {
    SDL_FingerID fingers[2];
    bool keys[2];
    bool paused;
    bool quit;
    int count;
    JSContext *ctx;
    JSValue sample;
} Probe;

JNIEXPORT void JNICALL Java_com_santiagorodriguez_pikachuvolleyball_ProbeActivity_back(
        JNIEnv *env, jclass activity) {
    (void)env;
    (void)activity;
    SDL_Event event = { .type = SDL_EVENT_USER };
    SDL_PushEvent(&event);
}

static unsigned mask(const Probe *p) {
    return (p->fingers[0] || p->keys[0] ? 1u : 0u) |
           (p->fingers[1] || p->keys[1] ? 2u : 0u);
}

static bool read_sample(Probe *p) {
    JSValue input = JS_NewInt32(p->ctx, (int)mask(p));
    JSValue output = JS_Call(p->ctx, p->sample, JS_UNDEFINED, 1, &input);
    int32_t result = 0;
    bool ok = !JS_IsException(output) && JS_ToInt32(p->ctx, &result, output) == 0;
    JS_FreeValue(p->ctx, output);
    JS_FreeValue(p->ctx, input);
    if (ok) p->count = result;
    return ok;
}

static void reset(Probe *p) {
    SDL_zeroa(p->fingers);
    SDL_zeroa(p->keys);
    p->paused = true;
}

static void label(SDL_Renderer *r, float x, float y, const char *s, float size) {
    SDL_SetRenderScale(r, size, size);
    SDL_RenderDebugText(r, x / size - 4 * SDL_strlen(s), y / size - 4, s);
    SDL_SetRenderScale(r, 1, 1);
}

static void draw(SDL_Renderer *r, const Probe *p, SDL_Rect area, SDL_FRect pads[2]) {
    SDL_SetRenderDrawColor(r, 12, 23, 43, 255);
    SDL_RenderClear(r);
    float unit = SDL_min(area.w / 32.f, area.h / 20.f);
    float cx = area.x + area.w * .5f;
    char text[48];
    SDL_SetRenderDrawColor(r, 97, 228, 204, 255);
    label(r, cx, area.y + area.h * .12f, "PULSE LAB", unit * .21f);
    SDL_SetRenderDrawColor(r, 242, 246, 255, 255);
    SDL_snprintf(text, sizeof(text), "%04d", p->count);
    label(r, cx, area.y + area.h * .32f, p->paused ? "PAUSED" : text, unit * .42f);
    label(r, cx, area.y + area.h * .47f, p->paused ? "TAP TO RESUME" : "CONTACTS", unit * .13f);
    for (int i = 0; i < 2; ++i) {
        SDL_Color c = i ? (SDL_Color){255, 199, 92, 255} : (SDL_Color){97, 228, 204, 255};
        bool held = mask(p) & (1u << i);
        SDL_SetRenderDrawColor(r, c.r, c.g, c.b, 255);
        if (held) {
            SDL_RenderFillRect(r, &pads[i]);
            SDL_SetRenderDrawColor(r, 12, 23, 43, 255);
        } else {
            SDL_RenderRect(r, &pads[i]);
        }
        label(r, pads[i].x + pads[i].w / 2, pads[i].y + pads[i].h / 2,
              i ? "B" : "A", unit * .38f);
    }
    SDL_SetRenderDrawColor(r, 177, 197, 225, 255);
    label(r, cx, area.y + area.h * .94f,
          p->paused ? "BACK TO EXIT" : "SDL3  /  QUICKJS  /  OFFLINE", unit * .1f);
    SDL_RenderPresent(r);
}

static bool run(SDL_Renderer *r, Probe *p) {
    SDL_Rect area = {0};
    SDL_FRect pads[2];
    bool dirty = true;
    while (!p->quit) {
        if (dirty) {
            if (!SDL_GetRenderSafeArea(r, &area)) return false;
            for (int i = 0; i < 2; ++i) {
                pads[i] = (SDL_FRect){area.x + area.w * (.05f + .47f * i),
                    area.y + area.h * .57f, area.w * .43f, area.h * .29f};
            }
            draw(r, p, area, pads);
            dirty = false;
        }
        SDL_Event e;
        if (!SDL_WaitEvent(&e)) return false;
        unsigned before = mask(p);
        bool paused = p->paused;
        switch (e.type) {
        case SDL_EVENT_QUIT:
        case SDL_EVENT_TERMINATING:
            p->quit = true;
            break;
        case SDL_EVENT_USER:
            if (p->paused) p->quit = true;
            else reset(p);
            break;
        case SDL_EVENT_WILL_ENTER_BACKGROUND:
        case SDL_EVENT_WINDOW_FOCUS_LOST:
            reset(p);
            break;
        case SDL_EVENT_WINDOW_PIXEL_SIZE_CHANGED:
        case SDL_EVENT_WINDOW_SAFE_AREA_CHANGED:
            if (mask(p)) reset(p);
            dirty = true;
            break;
        case SDL_EVENT_DID_ENTER_FOREGROUND:
        case SDL_EVENT_WINDOW_EXPOSED:
        case SDL_EVENT_RENDER_DEVICE_RESET:
        case SDL_EVENT_RENDER_TARGETS_RESET:
            dirty = true;
            break;
        case SDL_EVENT_FINGER_DOWN: {
            if (p->paused) { p->paused = false; break; }
            int w, h;
            if (!SDL_GetRenderOutputSize(r, &w, &h)) return false;
            SDL_FPoint point = {e.tfinger.x * w, e.tfinger.y * h};
            for (int i = 0; i < 2; i++) {
                if (!p->fingers[i] && SDL_PointInRectFloat(&point, &pads[i]))
                    p->fingers[i] = e.tfinger.fingerID;
            }
            break;
        }
        case SDL_EVENT_FINGER_UP:
        case SDL_EVENT_FINGER_CANCELED:
            for (int i = 0; i < 2; i++)
                if (p->fingers[i] == e.tfinger.fingerID) p->fingers[i] = 0;
            break;
        case SDL_EVENT_KEY_DOWN:
        case SDL_EVENT_KEY_UP:
            if (e.key.repeat) break;
            if (e.key.key == SDLK_SPACE && e.key.down) {
                if (p->paused) p->paused = false;
                else reset(p);
            } else if (!p->paused && (e.key.key == SDLK_A || e.key.key == SDLK_B)) {
                p->keys[e.key.key == SDLK_B] = e.key.down;
            }
            break;
        }
        if (before != mask(p) || paused != p->paused) {
            if (!read_sample(p)) return false;
            SDL_Log("pulse count=%d mask=%u paused=%d", p->count, mask(p), p->paused);
            dirty = true;
        }
    }
    return true;
}

int main(int argc, char **argv) {
    (void)argc;
    (void)argv;
    SDL_SetHint(SDL_HINT_TOUCH_MOUSE_EVENTS, "0");
    if (!SDL_Init(SDL_INIT_VIDEO)) return 1;
    SDL_Window *window = NULL;
    SDL_Renderer *renderer = NULL;
    Probe p = { .sample = JS_UNDEFINED };
    JSRuntime *rt = JS_NewRuntime();
    bool ok = false;
    if (!rt) goto done;
    JS_SetMemoryLimit(rt, 8 * 1024 * 1024);
    p.ctx = JS_NewContext(rt);
    if (!p.ctx) goto done;
    size_t length;
    char *script = SDL_LoadFile("pulse.js", &length);
    if (!script) goto done;
    p.sample = JS_Eval(p.ctx, script, length, "pulse.js", JS_EVAL_TYPE_GLOBAL);
    SDL_free(script);
    if (!JS_IsFunction(p.ctx, p.sample) || !read_sample(&p)) goto done;
    if (!SDL_CreateWindowAndRenderer("Pulse Lab", 480, 800, SDL_WINDOW_RESIZABLE,
                                     &window, &renderer)) goto done;
    SDL_Log("pulse ready renderer=%s", SDL_GetRendererName(renderer));
    ok = run(renderer, &p);
done:
    if (!ok) SDL_LogError(SDL_LOG_CATEGORY_APPLICATION, "Pulse failed: %s", SDL_GetError());
    if (p.ctx) {
        JS_FreeValue(p.ctx, p.sample);
        JS_FreeContext(p.ctx);
    }
    if (rt) JS_FreeRuntime(rt);
    SDL_DestroyRenderer(renderer);
    SDL_DestroyWindow(window);
    SDL_Quit();
    return ok ? 0 : 1;
}
