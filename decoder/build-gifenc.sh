#!/bin/bash
# gifenc.c -> gifenc.wasm (clang + wasm-ld yeterlidir)
cd "$(dirname "$0")" && ${CLANG:-clang} --target=wasm32 -O3 -msimd128 -mbulk-memory -nostdlib -ffreestanding -Wall -Wno-incompatible-library-redeclaration -Wl,--no-entry -Wl,-z,stack-size=65536 -o gifenc.wasm gifenc.c && ls -l gifenc.wasm
