// The desktop presentation module sends ten floats per draw in painter order.
static bool load_atlas(SDL_Renderer *renderer, Lab *lab) {
    SDL_Surface *surface=SDL_LoadPNG("sprite_sheet.png");
    if (!surface) return false;
    SDL_DestroyTexture(lab->court);
    lab->court=NULL;
    SDL_DestroyTexture(lab->atlas);
    lab->atlas=SDL_CreateTextureFromSurface(renderer,surface);
    SDL_DestroySurface(surface);
    return lab->atlas && SDL_SetTextureScaleMode(lab->atlas,SDL_SCALEMODE_NEAREST);
}

static bool draw_sprites(SDL_Renderer *r, Lab *lab, SDL_Rect viewport) {
    JSValue frame=JS_Call(lab->ctx,lab->frame,JS_UNDEFINED,0,NULL);
    if (JS_IsException(frame)) return false;
    size_t bytes=0;
    const float *data=(const float *)JS_GetArrayBuffer(lab->ctx,&bytes,frame);
    bool ok=data && bytes%(10*sizeof(float))==0;
    float scale=viewport.w/432.f;
    SDL_SetRenderViewport(r,&viewport);
    for(size_t i=0;ok && i<bytes/sizeof(float);i+=10) {
        const float *p=data+i;
        if(p[6]<=0 || p[7]<=0 || p[8]<=0) continue;
        SDL_FRect src={p[0],p[1],p[2],p[3]};
        SDL_FRect dst={scale*p[4],scale*p[5],scale*p[6],scale*p[7]};
        ok=SDL_SetTextureAlphaMod(lab->atlas,(Uint8)(255*SDL_min(p[8],1.f)+.5f)) &&
           SDL_RenderTextureRotated(r,lab->atlas,&src,&dst,0,NULL,
               p[9]?SDL_FLIP_HORIZONTAL:SDL_FLIP_NONE);
    }
    JS_FreeValue(lab->ctx,frame);
    if (!lab->demo && lab->mode==2 && lab->v[BY]<105 && !lab->paused) {
        box(r,(lab->v[BX]-15)*scale,265*scale,30*scale,5*scale,0x00e5df);
    }
    if (!lab->demo && lab->mode==1) {
        for(int i=0;i<2;i++) box(r,(lab->v[MARK_L+i]-26)*scale,265*scale,
                                  52*scale,6*scale,0xffc455);
    }
    SDL_SetRenderViewport(r,NULL);
    return ok;
}

// Filter the composed court, never the transparent edges between atlas tiles.
static bool render_atlas(SDL_Renderer *r, Lab *lab, SDL_Rect viewport) {
    if (!lab->smooth) return draw_sprites(r,lab,viewport);
    if (!lab->court) {
        lab->court=SDL_CreateTexture(r,SDL_PIXELFORMAT_RGBA8888,
                                     SDL_TEXTUREACCESS_TARGET,432,304);
        if (lab->court) {
            SDL_SetTextureScaleMode(lab->court,SDL_SCALEMODE_LINEAR);
            SDL_SetTextureBlendMode(lab->court,SDL_BLENDMODE_NONE);
        }
    }
    if (!lab->court || !SDL_SetRenderTarget(r,lab->court)) {
        lab->smooth=false;
        return draw_sprites(r,lab,viewport);
    }
    color(r,0x0c172b);
    SDL_RenderClear(r);
    bool ok=draw_sprites(r,lab,(SDL_Rect){0,0,432,304});
    SDL_FRect dst={viewport.x,viewport.y,viewport.w,viewport.h};
    return SDL_SetRenderTarget(r,NULL) && ok && SDL_RenderTexture(r,lab->court,NULL,&dst);
}
