cmake_minimum_required(VERSION 3.22)
project(RuntimeProbe LANGUAGES C CXX)
set(SDL_SHARED ON)
set(SDL_STATIC OFF)
set(SDL_TEST_LIBRARY OFF)
set(SDL_TESTS OFF)
set(SDL_EXAMPLES OFF)
set(SDL_INSTALL OFF)
add_subdirectory(.deps/sdl sdl EXCLUDE_FROM_ALL)

set(QJS "${CMAKE_CURRENT_SOURCE_DIR}/.deps/quickjs")
file(STRINGS "${QJS}/VERSION" QJS_VERSION LIMIT_COUNT 1)
add_library(engine STATIC
    ${QJS}/quickjs.c ${QJS}/dtoa.c ${QJS}/libregexp.c
    ${QJS}/libunicode.c ${QJS}/cutils.c)
target_include_directories(engine SYSTEM PUBLIC "${QJS}")
target_compile_definitions(engine PRIVATE _GNU_SOURCE CONFIG_VERSION="${QJS_VERSION}")
target_compile_options(engine PRIVATE -fwrapv -fvisibility=hidden)

add_library(main SHARED src/main/cpp/probe.c)
target_link_libraries(main PRIVATE SDL3::SDL3 engine m)
target_compile_options(main PRIVATE -Wall -Wextra)
