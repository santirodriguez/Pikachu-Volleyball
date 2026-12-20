#include "native_menu_renderer.h"

#include <SDL3_ttf/SDL_ttf.h>

#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MENU_LOGICAL_WIDTH 432.0f
#define MENU_LOGICAL_HEIGHT 304.0f

typedef struct NativeMenuCanvas {
  SDL_FRect presentation;
  float scale_x;
  float scale_y;
  float scale;
  int logical_width;
  int logical_height;
  SDL_RendererLogicalPresentation logical_mode;
} NativeMenuCanvas;

typedef struct NativeMenuPalette {
  SDL_Color dim;
  SDL_Color shell;
  SDL_Color shell_shadow;
  SDL_Color shell_border;
  SDL_Color shell_inner;
  SDL_Color nav_panel;
  SDL_Color nav_text;
  SDL_Color detail_panel;
  SDL_Color detail_text;
  SDL_Color detail_muted;
  SDL_Color item_fill;
  SDL_Color item_border;
  SDL_Color item_text;
  SDL_Color focus_fill;
  SDL_Color focus_text;
  SDL_Color focus_shadow;
  SDL_Color accent_cyan;
  SDL_Color accent_yellow;
  SDL_Color accent_red;
  SDL_Color cream;
  SDL_Color footer;
  SDL_Color modal_dim;
  SDL_Color modal_panel;
  SDL_Color modal_text;
} NativeMenuPalette;

static bool get_bool(JSContext *context, JSValueConst object, const char *name,
                     bool *value_out) {
  JSValue value = JS_GetPropertyStr(context, object, name);
  if (JS_IsException(value)) {
    JS_FreeValue(context, value);
    return false;
  }
  int converted = JS_ToBool(context, value);
  JS_FreeValue(context, value);
  if (converted < 0) return false;
  *value_out = converted != 0;
  return true;
}

static bool get_double(JSContext *context, JSValueConst object,
                       const char *name, double *value_out) {
  JSValue value = JS_GetPropertyStr(context, object, name);
  if (JS_IsException(value)) {
    JS_FreeValue(context, value);
    return false;
  }
  int converted = JS_ToFloat64(context, value_out, value);
  JS_FreeValue(context, value);
  return converted == 0;
}

static char *get_string(JSContext *context, JSValueConst object,
                        const char *name) {
  JSValue value = JS_GetPropertyStr(context, object, name);
  if (JS_IsException(value)) {
    JS_FreeValue(context, value);
    return NULL;
  }
  const char *text = JS_ToCString(context, value);
  JS_FreeValue(context, value);
  if (!text) return NULL;
  char *copy = strdup(text);
  JS_FreeCString(context, text);
  return copy;
}

static char *get_optional_string(JSContext *context,
                                 JSValueConst object,
                                 const char *name) {
  JSValue value = JS_GetPropertyStr(context, object, name);
  if (JS_IsException(value)) {
    JS_FreeValue(context, value);
    return NULL;
  }
  if (JS_IsNull(value) || JS_IsUndefined(value)) {
    JS_FreeValue(context, value);
    return strdup("");
  }
  const char *text = JS_ToCString(context, value);
  JS_FreeValue(context, value);
  if (!text) return NULL;
  char *copy = strdup(text);
  JS_FreeCString(context, text);
  return copy;
}

static bool get_array_length(JSContext *context, JSValueConst array,
                             uint32_t *length_out) {
  JSValue length = JS_GetPropertyStr(context, array, "length");
  if (JS_IsException(length)) {
    JS_FreeValue(context, length);
    return false;
  }
  int converted = JS_ToUint32(context, length_out, length);
  JS_FreeValue(context, length);
  return converted == 0;
}

static const char *locale_language_tag(const char *locale) {
  if (strcmp(locale, "es-ar") == 0) return "es-AR";
  if (strcmp(locale, "ca") == 0) return "ca";
  if (strcmp(locale, "ko") == 0) return "ko";
  if (strcmp(locale, "ja") == 0) return "ja";
  if (strcmp(locale, "zh") == 0) return "zh";
  return "en";
}

static NativeMenuPalette menu_palette(bool dark) {
  if (dark) {
    return (NativeMenuPalette){
        .dim = {3, 13, 20, 166},
        .shell = {13, 41, 63, 255},
        .shell_shadow = {2, 11, 17, 205},
        .shell_border = {9, 24, 36, 255},
        .shell_inner = {115, 204, 235, 255},
        .nav_panel = {5, 23, 35, 255},
        .nav_text = {234, 248, 255, 255},
        .detail_panel = {117, 201, 238, 255},
        .detail_text = {16, 35, 49, 255},
        .detail_muted = {31, 72, 94, 255},
        .item_fill = {20, 59, 87, 255},
        .item_border = {23, 56, 75, 255},
        .item_text = {255, 248, 215, 255},
        .focus_fill = {247, 220, 82, 255},
        .focus_text = {22, 35, 49, 255},
        .focus_shadow = {189, 67, 56, 255},
        .accent_cyan = {139, 220, 255, 255},
        .accent_yellow = {244, 212, 77, 255},
        .accent_red = {189, 67, 56, 255},
        .cream = {255, 248, 215, 255},
        .footer = {5, 20, 31, 255},
        .modal_dim = {3, 13, 20, 190},
        .modal_panel = {117, 201, 238, 255},
        .modal_text = {16, 35, 49, 255},
    };
  }

  return (NativeMenuPalette){
      .dim = {22, 44, 57, 118},
      .shell = {221, 246, 255, 255},
      .shell_shadow = {86, 55, 45, 150},
      .shell_border = {9, 24, 36, 255},
      .shell_inner = {117, 201, 238, 255},
      .nav_panel = {255, 248, 215, 255},
      .nav_text = {20, 59, 87, 255},
      .detail_panel = {202, 239, 250, 255},
      .detail_text = {16, 35, 49, 255},
      .detail_muted = {50, 84, 99, 255},
      .item_fill = {20, 59, 87, 255},
      .item_border = {9, 24, 36, 255},
      .item_text = {255, 248, 215, 255},
      .focus_fill = {247, 220, 82, 255},
      .focus_text = {22, 35, 49, 255},
      .focus_shadow = {189, 67, 56, 255},
      .accent_cyan = {52, 151, 194, 255},
      .accent_yellow = {244, 212, 77, 255},
      .accent_red = {189, 67, 56, 255},
      .cream = {255, 248, 215, 255},
      .footer = {20, 59, 87, 255},
      .modal_dim = {3, 13, 20, 150},
      .modal_panel = {202, 239, 250, 255},
      .modal_text = {16, 35, 49, 255},
  };
}

static bool begin_menu_canvas(SDL_Renderer *renderer,
                              NativeMenuCanvas *canvas) {
  if (!SDL_GetRenderLogicalPresentation(
          renderer, &canvas->logical_width, &canvas->logical_height,
          &canvas->logical_mode) ||
      canvas->logical_width <= 0 || canvas->logical_height <= 0 ||
      !SDL_GetRenderLogicalPresentationRect(renderer, &canvas->presentation)) {
    fprintf(stderr, "Unable to inspect logical menu presentation: %s\n",
            SDL_GetError());
    return false;
  }

  canvas->scale_x = canvas->presentation.w / MENU_LOGICAL_WIDTH;
  canvas->scale_y = canvas->presentation.h / MENU_LOGICAL_HEIGHT;
  canvas->scale =
      canvas->scale_x < canvas->scale_y ? canvas->scale_x : canvas->scale_y;
  if (canvas->scale <= 0.0f) return false;

  if (!SDL_SetRenderLogicalPresentation(
          renderer, 0, 0, SDL_LOGICAL_PRESENTATION_DISABLED)) {
    fprintf(stderr, "Unable to disable logical presentation for menu UI: %s\n",
            SDL_GetError());
    return false;
  }
  return true;
}

static bool end_menu_canvas(SDL_Renderer *renderer,
                            const NativeMenuCanvas *canvas) {
  if (!SDL_SetRenderLogicalPresentation(
          renderer, canvas->logical_width, canvas->logical_height,
          canvas->logical_mode)) {
    fprintf(stderr, "Unable to restore logical presentation after menu UI: %s\n",
            SDL_GetError());
    return false;
  }
  return true;
}

static SDL_FRect menu_rect(const NativeMenuCanvas *canvas, float x, float y,
                           float width, float height) {
  return (SDL_FRect){
      canvas->presentation.x + x * canvas->scale_x,
      canvas->presentation.y + y * canvas->scale_y,
      width * canvas->scale_x,
      height * canvas->scale_y,
  };
}

static bool set_draw_color(SDL_Renderer *renderer, SDL_Color color) {
  return SDL_SetRenderDrawColor(renderer, color.r, color.g, color.b, color.a);
}

static bool fill_menu_rect(SDL_Renderer *renderer,
                           const NativeMenuCanvas *canvas, float x, float y,
                           float width, float height, SDL_Color color) {
  SDL_FRect rect = menu_rect(canvas, x, y, width, height);
  return set_draw_color(renderer, color) &&
         SDL_RenderFillRect(renderer, &rect);
}

static bool outline_menu_rect(SDL_Renderer *renderer,
                              const NativeMenuCanvas *canvas, float x, float y,
                              float width, float height, float thickness,
                              SDL_Color color) {
  if (thickness <= 0.0f) return true;
  return fill_menu_rect(renderer, canvas, x, y, width, thickness, color) &&
         fill_menu_rect(renderer, canvas, x, y + height - thickness, width,
                        thickness, color) &&
         fill_menu_rect(renderer, canvas, x, y, thickness, height, color) &&
         fill_menu_rect(renderer, canvas, x + width - thickness, y, thickness,
                        height, color);
}

static bool render_menu_text_box(NativeMenuRenderer *menu, SDL_Renderer *renderer,
                             const NativeMenuCanvas *canvas, const char *text,
                             float x, float y, int wrap_width,
                             float logical_size, SDL_Color color, float box_height, bool center) {
  if (!text || text[0] == '\0') return true;
  TTF_Font *font = (TTF_Font *)menu->font;
  TTF_Font *fallback = (TTF_Font *)menu->fallback_font;
  float point_size = logical_size * canvas->scale;
  if (point_size < 8.0f) point_size = 8.0f;
  if (!TTF_SetFontSize(font, point_size) ||
      (fallback && !TTF_SetFontSize(fallback, point_size))) {
    fprintf(stderr, "TTF_SetFontSize failed: %s\n", SDL_GetError());
    return false;
  }

  int physical_wrap =
      wrap_width > 0 ? (int)(wrap_width * canvas->scale_x) : 0;
  SDL_Surface *surface =
      physical_wrap > 0
          ? TTF_RenderText_Blended_Wrapped(font, text, 0, color, physical_wrap)
          : TTF_RenderText_Blended(font, text, 0, color);
  if (!surface) {
    fprintf(stderr, "TTF menu text render failed: %s\n", SDL_GetError());
    return false;
  }

  SDL_Texture *texture = SDL_CreateTextureFromSurface(renderer, surface);
  if (!texture) {
    fprintf(stderr, "SDL_CreateTextureFromSurface failed: %s\n",
            SDL_GetError());
    SDL_DestroySurface(surface);
    return false;
  }

  SDL_FRect destination = {
      canvas->presentation.x + x * canvas->scale_x,
      canvas->presentation.y + y * canvas->scale_y,
      (float)surface->w,
      (float)surface->h,
  };
  // Center the actual wrapped lines. A long binding must stay inside its key.
  if (box_height > 0) {
    float available = box_height * canvas->scale_y;
    if (destination.h > available) {
      destination.w *= available / destination.h;
      destination.h = available;
    }
    destination.y += (available - destination.h) * 0.5f;
  }
  if (center) {
    destination.x += (physical_wrap - destination.w) * 0.5f;
  }
  destination.x = SDL_roundf(destination.x);
  destination.y = SDL_roundf(destination.y);
  bool ok = SDL_RenderTexture(renderer, texture, NULL, &destination);
  SDL_DestroyTexture(texture);
  SDL_DestroySurface(surface);
  return ok;
}

static bool render_menu_text(NativeMenuRenderer *menu, SDL_Renderer *renderer,
                             const NativeMenuCanvas *canvas, const char *text,
                             float x, float y, int wrap_width,
                             float logical_size, SDL_Color color) {
  return render_menu_text_box(menu, renderer, canvas, text, x, y, wrap_width,
                              logical_size, color, 0, false);
}

static bool render_logical_centered_text(NativeMenuRenderer *menu,
                                         SDL_Renderer *renderer,
                                         const char *text, float center_x,
                                         float y, int wrap_width,
                                         SDL_Color color) {
  if (!text || text[0] == '\0') return true;
  TTF_Font *font = (TTF_Font *)menu->font;
  TTF_Font *fallback = (TTF_Font *)menu->fallback_font;
  if (!TTF_SetFontSize(font, 10.0f) ||
      (fallback && !TTF_SetFontSize(fallback, 10.0f))) {
    return false;
  }
  SDL_Surface *surface =
      TTF_RenderText_Blended_Wrapped(font, text, 0, color, wrap_width);
  if (!surface) {
    fprintf(stderr, "TTF centered text render failed: %s\n", SDL_GetError());
    return false;
  }
  SDL_Texture *texture = SDL_CreateTextureFromSurface(renderer, surface);
  if (!texture) {
    SDL_DestroySurface(surface);
    return false;
  }
  SDL_FRect destination = {
      center_x - (float)surface->w / 2.0f,
      y,
      (float)surface->w,
      (float)surface->h,
  };
  destination.x = SDL_roundf(destination.x);
  destination.y = SDL_roundf(destination.y);
  bool ok = SDL_RenderTexture(renderer, texture, NULL, &destination);
  SDL_DestroyTexture(texture);
  SDL_DestroySurface(surface);
  return ok;
}

static bool render_item(NativeMenuRenderer *menu, SDL_Renderer *renderer,
                        const NativeMenuCanvas *canvas, JSContext *context,
                        JSValueConst item,
                        const NativeMenuPalette *palette) {
  double x = 0;
  double y = 0;
  double width = 0;
  double height = 0;
  bool focused = false;
  bool disabled = false;
  bool selected = false;
  bool hovered = false;
  if (!get_double(context, item, "x", &x) ||
      !get_double(context, item, "y", &y) ||
      !get_double(context, item, "width", &width) ||
      !get_double(context, item, "height", &height) ||
      !get_bool(context, item, "focused", &focused) ||
      !get_bool(context, item, "disabled", &disabled)) {
    return false;
  }
  JSValue selected_value = JS_GetPropertyStr(context, item, "selected");
  if (!JS_IsException(selected_value) && !JS_IsUndefined(selected_value)) {
    int converted = JS_ToBool(context, selected_value);
    if (converted >= 0) selected = converted != 0;
  }
  JS_FreeValue(context, selected_value);
  JSValue hovered_value = JS_GetPropertyStr(context, item, "hovered");
  if (!JS_IsException(hovered_value) && !JS_IsUndefined(hovered_value)) {
    int converted = JS_ToBool(context, hovered_value);
    if (converted >= 0) hovered = converted != 0;
  }
  JS_FreeValue(context, hovered_value);

  char *label = get_string(context, item, "label");
  char *kind = get_string(context, item, "kind");
  char *id = get_string(context, item, "id");
  char *display_label = get_optional_string(context, item, "displayLabel");
  char *secondary_label = get_optional_string(context, item, "secondaryLabel");
  char *group_label = get_optional_string(context, item, "groupLabel");
  if (!label || !kind || !id || !display_label || !secondary_label ||
      !group_label) {
    free(label);
    free(kind);
    free(id);
    free(display_label);
    free(secondary_label);
    free(group_label);
    return false;
  }

  const char *primary_label = display_label[0] != '\0' ? display_label : label;
  bool is_locale = strcmp(kind, "locale") == 0;
  bool is_nav = strcmp(kind, "nav") == 0;
  bool is_modal = strcmp(kind, "modal") == 0;
  bool is_control = strcmp(kind, "control") == 0;
  bool is_trigger = strcmp(kind, "trigger") == 0;
  SDL_Color fill =
      is_trigger ? palette->footer
                 : (is_nav ? palette->nav_panel : palette->item_fill);
  SDL_Color border =
      is_trigger ? palette->accent_yellow
                 : (is_nav ? palette->shell_inner : palette->item_border);
  SDL_Color text_color =
      is_trigger ? palette->cream
                 : (is_nav ? palette->nav_text : palette->item_text);
  if (is_trigger) fill.a = 160;
  float font_size =
      is_trigger ? 5.8f
                 : (is_nav ? 8.1f
                           : (is_modal ? 6.7f
                                       : (is_control ? 6.0f : 6.3f)));


  if (hovered && !focused) {
    border = palette->accent_cyan;
    if (is_trigger) fill = palette->shell;
    if (is_nav) {
      fill = palette->item_fill;
      text_color = palette->item_text;
    }
  }
  if (is_modal && !focused) {
    if (strcmp(id, "modal:accept") == 0) {
      fill = (SDL_Color){153, 59, 50, 255};
      text_color = palette->cream;
    } else {
      fill = palette->cream;
      text_color = palette->detail_text;
    }
  }

  if (group_label[0] != '\0' &&
      !render_menu_text(menu, renderer, canvas, group_label, (float)x + 2.0f,
                        (float)y - 10.0f, (int)width - 4, 5.2f,
                        palette->detail_text)) {
    free(label); free(kind); free(id); free(display_label);
    free(secondary_label); free(group_label);
    return false;
  }

  bool highlight = focused || (is_nav && selected);
  bool ok = true;
  if (highlight) {
    ok = fill_menu_rect(renderer, canvas, x + 2, y + 2, width, height,
                        palette->focus_shadow);
    fill = palette->focus_fill;
    border = palette->focus_text;
    text_color = palette->focus_text;
  }
  if (ok && (!is_nav || highlight || hovered)) {
    ok = fill_menu_rect(renderer, canvas, x, y, width, height, fill);
    if (ok && (!is_nav || focused))
      ok = outline_menu_rect(renderer, canvas, x, y, width, height, 1, border);
  }
  if (ok && is_nav && selected) {
    float mid = y + height / 2.0f;
    for (int step = 0; ok && step < 4; ++step) {
      ok = fill_menu_rect(renderer, canvas, x + 6 + step, mid - 4 + step,
                          1, 8 - 2 * step, text_color);
    }
  }

  if (ok && is_locale && menu->flags) {
    double tile;
    if (get_double(context, item, "flagIndex", &tile) && tile >= 0 && tile < 6) {
      SDL_FRect src = {108.0f * (float)tile, 0, 108, 72};
      SDL_FRect dest = menu_rect(canvas, x + 7, y + (height - 14) / 2, 21, 14);
      ok = SDL_RenderTexture(renderer, menu->flags, &src, &dest);
    }
  }
  if (ok) {
    SDL_Color final_text = disabled ? palette->detail_muted : text_color;
    float key_width = secondary_label[0] != '\0' ? (is_locale ? 22.0f : is_control ? 48.0f : 72.0f) : 0.0f;
    bool link = strcmp(kind, "link") == 0;
    bool copy_link = strcmp(kind, "copy-link") == 0;
    if (link) {
      float right = x + width - 9, top = y + (height - 7) / 2;
      ok = fill_menu_rect(renderer, canvas, right - 6, top, 7, 1, final_text) &&
           fill_menu_rect(renderer, canvas, right, top, 1, 7, final_text);
      for (int i = 1; ok && i < 8; ++i)
        ok = fill_menu_rect(renderer, canvas, right - i, top + i, 1, 1, final_text);
    }
    float label_width = (float)width - (link ? 16 : 0) - key_width - (is_modal ? 12.0f : 14.0f);
    if (label_width < 28.0f) label_width = (float)width - 12.0f;
    ok = ok && render_menu_text_box(menu, renderer, canvas, primary_label,
                              x + (is_locale ? 35 : is_nav ? 15 : 6), y + 1,
                              (int)label_width - (is_locale ? 29 : is_nav ? 7 : 0),
                              link ? 7.0f : font_size, final_text, height - 2, is_modal || copy_link);
    if (ok && secondary_label[0] != '\0') {
      float key_x = (float)x + (float)width - key_width - 4.0f;
      float key_y = (float)y + 2.0f;
      float key_height = (float)height - 4.0f;
      SDL_Color key_fill = palette->cream;
      ok = fill_menu_rect(renderer, canvas, key_x, key_y, key_width,
                          key_height, key_fill) &&
           outline_menu_rect(renderer, canvas, key_x, key_y, key_width,
                             key_height, 1.0f, palette->shell_border) &&
           render_menu_text_box(menu, renderer, canvas, secondary_label,
                                key_x + 3, key_y + 1, (int)key_width - 6,
                                font_size - 0.4f, palette->detail_text,
                                key_height - 2, true);
    }
  }

  free(label); free(kind); free(id); free(display_label);
  free(secondary_label); free(group_label);
  return ok;
}

static bool render_item_array(NativeMenuRenderer *menu, SDL_Renderer *renderer,
                              const NativeMenuCanvas *canvas,
                              JSContext *context, JSValueConst array,
                              const NativeMenuPalette *palette) {
  uint32_t length = 0;
  if (!get_array_length(context, array, &length)) return false;
  for (uint32_t index = 0; index < length; index += 1) {
    JSValue item = JS_GetPropertyUint32(context, array, index);
    bool ok =
        !JS_IsException(item) &&
        render_item(menu, renderer, canvas, context, item, palette);
    JS_FreeValue(context, item);
    if (!ok) return false;
  }
  return true;
}

static bool render_menu_chrome(NativeMenuRenderer *menu,
                               SDL_Renderer *renderer,
                               const NativeMenuCanvas *canvas,
                               const NativeMenuPalette *palette,
                               const char *product_name,
                               const char *title,
                               const char *panel_kicker,
                               const char *panel_title,
                               const char *panel_body,
                               bool resume,
                               const char *panel_help,
                               const char *status,
                               const char *navigation_hint) {
  SDL_FRect full = canvas->presentation;
  if (!set_draw_color(renderer, palette->dim) || !SDL_RenderFillRect(renderer, &full)) return false;
  if (!fill_menu_rect(renderer, canvas, 13, 15, 412, 282, palette->shell_shadow) ||
      !fill_menu_rect(renderer, canvas, 10, 12, 140, 266, palette->nav_panel) ||
      !fill_menu_rect(renderer, canvas, 150, 12, 272, 266, palette->detail_panel) ||
      !fill_menu_rect(renderer, canvas, 10, 278, 412, 16, palette->footer) ||
      !outline_menu_rect(renderer, canvas, 8, 10, 416, 286, 2, palette->shell_border) ||
      !fill_menu_rect(renderer, canvas, 20, 58, 20, 2, palette->accent_red)) return false;

  if (!render_menu_text(menu, renderer, canvas, product_name, 20, 20, 124, 6, palette->nav_text) ||
      !render_menu_text(menu, renderer, canvas, title, 18, 32, 124, 15, palette->nav_text) ||
      !render_menu_text(menu, renderer, canvas, panel_kicker, 164, resume ? 32 : 18, 242, 6, palette->detail_text) ||
      !render_menu_text(menu, renderer, canvas, panel_title, 164, resume ? 46 : 29, 242, resume ? 17 : 9, palette->detail_text) ||
      !render_menu_text(menu, renderer, canvas, panel_body, 164, resume ? 78 : 48, 242, resume ? 8 : 6.0f, palette->detail_text) ||
      !render_menu_text(menu, renderer, canvas, panel_help, 164, 108, 242, 7, palette->detail_text) ||
      !render_menu_text(menu, renderer, canvas, status, 18, 282, 232, 5.5f, palette->accent_yellow) ||
      !render_menu_text(menu, renderer, canvas, navigation_hint, 256, 282, 160, 5.5f, palette->cream)) return false;

  if (resume && menu->sunset) {
    SDL_FRect beach = menu_rect(canvas, 150, 166, 272, 112);
    return SDL_RenderTexture(renderer, menu->sunset, NULL, &beach);
  }
  return true;
}

static bool render_modal(NativeMenuRenderer *menu, SDL_Renderer *renderer,
                         const NativeMenuCanvas *canvas, JSContext *context,
                         JSValueConst modal,
                         const NativeMenuPalette *palette) {
  char *modal_title = get_string(context, modal, "title");
  char *modal_message = get_string(context, modal, "message");
  double x = 0;
  double y = 0;
  double width = 0;
  double height = 0;
  JSValue items = JS_GetPropertyStr(context, modal, "items");
  if (!modal_title || !modal_message || JS_IsException(items) ||
      !get_double(context, modal, "x", &x) ||
      !get_double(context, modal, "y", &y) ||
      !get_double(context, modal, "width", &width) ||
      !get_double(context, modal, "height", &height)) {
    free(modal_title);
    free(modal_message);
    JS_FreeValue(context, items);
    return false;
  }

  SDL_FRect full = canvas->presentation;
  bool ok =
      set_draw_color(renderer, palette->modal_dim) &&
      SDL_RenderFillRect(renderer, &full) &&
      fill_menu_rect(renderer, canvas, x + 3, y + 3, width, height,
                     palette->shell_shadow) &&
      fill_menu_rect(renderer, canvas, x, y, width, height, palette->modal_panel) &&
      outline_menu_rect(renderer, canvas, x, y, width, height, 2, palette->shell_border) &&
      render_menu_text_box(menu, renderer, canvas, modal_title,
                           x + 14, y + 10, (int)width - 28, 10,
                           palette->modal_text, 15, true) &&
      render_menu_text_box(menu, renderer, canvas, modal_message,
                           x + 14, y + 26, (int)width - 28, 6.7f,
                           palette->modal_text, 24, true) &&
      render_item_array(menu, renderer, canvas, context, items, palette);

  free(modal_title);
  free(modal_message);
  JS_FreeValue(context, items);
  return ok;
}

bool native_menu_renderer_init(NativeMenuRenderer *menu,
                               const char *base_path) {
  memset(menu, 0, sizeof(*menu));
  if (!TTF_Init()) {
    fprintf(stderr, "TTF_Init failed: %s\n", SDL_GetError());
    return false;
  }

  char font_path[PATH_MAX];
  char fallback_path[PATH_MAX];
  int written = snprintf(font_path, sizeof(font_path),
                         "%sfonts/InterVariable.ttf", base_path);
  int fallback_written =
      snprintf(fallback_path, sizeof(fallback_path),
               "%sfonts/unifont-17.0.04.otf", base_path);
  if (written <= 0 || (size_t)written >= sizeof(font_path) ||
      fallback_written <= 0 ||
      (size_t)fallback_written >= sizeof(fallback_path)) {
    TTF_Quit();
    return false;
  }

  TTF_Font *font = TTF_OpenFont(font_path, 10.0f);
  TTF_Font *fallback = TTF_OpenFont(fallback_path, 10.0f);
  if (!font || !fallback || !TTF_AddFallbackFont(font, fallback)) {
    fprintf(stderr,
            "Unable to load native menu primary/fallback fonts: %s\n",
            SDL_GetError());
    if (font) TTF_CloseFont(font);
    if (fallback) TTF_CloseFont(fallback);
    TTF_Quit();
    return false;
  }

  TTF_SetFontHinting(font, TTF_HINTING_LIGHT);
  TTF_SetFontHinting(fallback, TTF_HINTING_LIGHT);
  TTF_SetFontKerning(font, true);
  TTF_SetFontKerning(fallback, true);

  menu->font = font;
  menu->fallback_font = fallback;
  menu->initialized = true;
  return true;
}

void native_menu_renderer_destroy(NativeMenuRenderer *menu) {
  if (!menu || !menu->initialized) return;
  TTF_Font *font = (TTF_Font *)menu->font;
  TTF_Font *fallback = (TTF_Font *)menu->fallback_font;
  if (menu->sunset) SDL_DestroyTexture(menu->sunset);
  menu->sunset = NULL;
  if (menu->flags) SDL_DestroyTexture(menu->flags);
  menu->flags = NULL;
  if (font) TTF_ClearFallbackFonts(font);
  if (fallback) TTF_CloseFont(fallback);
  if (font) TTF_CloseFont(font);
  menu->font = NULL;
  menu->fallback_font = NULL;
  menu->initialized = false;
  TTF_Quit();
}

bool native_menu_renderer_render_quick_rematch(NativeMenuRenderer *menu,
                                               SDL_Renderer *renderer,
                                               JSContext *context,
                                               JSValueConst frame) {
  if (!menu || !menu->initialized) return false;

  bool visible = false;
  if (!get_bool(context, frame, "quickRematchVisible", &visible)) return false;
  if (!visible) return true;

  char *locale = get_string(context, frame, "locale");
  char *text = get_string(context, frame, "quickRematchText");
  if (!locale || !text) {
    free(locale);
    free(text);
    return false;
  }

  TTF_Font *font = (TTF_Font *)menu->font;
  TTF_Font *fallback = (TTF_Font *)menu->fallback_font;
  const char *language = locale_language_tag(locale);
  bool ok = TTF_SetFontLanguage(font, language) &&
            (!fallback || TTF_SetFontLanguage(fallback, language)) &&
            TTF_SetFontSize(font, 10.0f) &&
            (!fallback || TTF_SetFontSize(fallback, 10.0f));
  if (ok) {
    SDL_SetRenderDrawBlendMode(renderer, SDL_BLENDMODE_BLEND);
    SDL_SetRenderDrawColor(renderer, 0, 0, 0, 150);
    SDL_FRect background = {24, 267, 384, 23};
    ok = SDL_RenderFillRect(renderer, &background) &&
         render_logical_centered_text(menu, renderer, text, 216.0f, 273.0f,
                                      372, (SDL_Color){255, 255, 255, 255});
    SDL_SetRenderDrawBlendMode(renderer, SDL_BLENDMODE_NONE);
  }

  free(locale);
  free(text);
  return ok;
}

bool native_menu_renderer_render(NativeMenuRenderer *menu,
                                 SDL_Renderer *renderer,
                                 JSContext *context,
                                 JSValueConst frame) {
  if (!menu || !menu->initialized) return false;

  bool visible = false;
  if (!get_bool(context, frame, "visible", &visible)) return false;

  char *locale = get_string(context, frame, "locale");
  char *color_scheme = get_string(context, frame, "colorScheme");
  if (!locale || !color_scheme) {
    free(locale);
    free(color_scheme);
    return false;
  }

  NativeMenuPalette palette = menu_palette(strcmp(color_scheme, "dark") == 0);
  TTF_Font *font = (TTF_Font *)menu->font;
  TTF_Font *fallback = (TTF_Font *)menu->fallback_font;
  const char *language = locale_language_tag(locale);
  if (!TTF_SetFontLanguage(font, language) ||
      (fallback && !TTF_SetFontLanguage(fallback, language))) {
    fprintf(stderr, "TTF_SetFontLanguage failed for %s: %s\n", locale,
            SDL_GetError());
    free(locale);
    free(color_scheme);
    return false;
  }

  NativeMenuCanvas canvas;
  if (!begin_menu_canvas(renderer, &canvas)) {
    free(locale);
    free(color_scheme);
    return false;
  }

  SDL_SetRenderDrawBlendMode(renderer, SDL_BLENDMODE_BLEND);
  bool ok = true;

  if (!visible) {
    JSValue trigger = JS_GetPropertyStr(context, frame, "trigger");
    ok = !JS_IsException(trigger) && !JS_IsNull(trigger) &&
         !JS_IsUndefined(trigger) &&
         render_item(menu, renderer, &canvas, context, trigger, &palette);
    JS_FreeValue(context, trigger);
  } else {
    char *product_name = get_string(context, frame, "productName");
    char *title = get_string(context, frame, "title");
    char *panel_kicker = get_string(context, frame, "panelKicker");
    char *panel_title = get_string(context, frame, "panelTitle");
    char *panel_body = get_string(context, frame, "panelBody");
    bool resume = false;
    char *panel_help = get_string(context, frame, "panelHelp");
    char *status = get_string(context, frame, "visibleStatus");
    char *navigation_hint = get_string(context, frame, "navigationHint");

    if (!product_name || !title || !panel_kicker || !panel_title ||
        !panel_body || !get_bool(context, frame, "showSunset", &resume) || !panel_help || !status ||
        !navigation_hint) {
      ok = false;
    } else {
      ok = render_menu_chrome(
          menu, renderer, &canvas, &palette, product_name, title, panel_kicker,
          panel_title, panel_body, resume, panel_help, status,
          navigation_hint);
    }

    JSValue nav_items = JS_GetPropertyStr(context, frame, "navItems");
    JSValue panel_items = JS_GetPropertyStr(context, frame, "panelItems");
    if (ok) {
      ok = !JS_IsException(nav_items) && !JS_IsException(panel_items) &&
           render_item_array(menu, renderer, &canvas, context, nav_items,
                             &palette) &&
           render_item_array(menu, renderer, &canvas, context, panel_items,
                             &palette);
    }

    JSValue modal = JS_GetPropertyStr(context, frame, "modal");
    if (ok && !JS_IsNull(modal) && !JS_IsUndefined(modal)) {
      ok = render_modal(menu, renderer, &canvas, context, modal, &palette);
    }

    JS_FreeValue(context, modal);
    JS_FreeValue(context, nav_items);
    JS_FreeValue(context, panel_items);
    free(product_name);
    free(title);
    free(panel_kicker);
    free(panel_title);
    free(panel_body);
    free(panel_help);
    free(status);
    free(navigation_hint);
  }

  SDL_SetRenderDrawBlendMode(renderer, SDL_BLENDMODE_NONE);
  bool restored = end_menu_canvas(renderer, &canvas);
  free(locale);
  free(color_scheme);
  return ok && restored;
}
