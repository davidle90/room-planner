<?php

use Livewire\Component;

new class extends Component
{
    //
};
?>

<div
    data-floor-plan-root
    class="w-full m-2"
>

    {{-- Editor heading --}}
    <div class="mb-5">

        <h2 class="text-xl font-semibold text-gray-900">
            Planera ditt rum
        </h2>

        <p class="mt-1 text-sm text-gray-500">
            Skapa en planritning och se om dina möbler får plats.
        </p>

    </div>

    {{-- Toolbar --}}
    <div class="mb-3 flex flex-wrap items-center
                justify-between gap-3">

        <div class="flex items-center gap-2">

            <button
                type="button"
                data-editor-zoom-out
                aria-label="Zooma ut"
                title="Zooma ut"
                class="flex h-10 w-10 items-center
                       justify-center rounded-lg border
                       border-gray-300 bg-white text-xl
                       text-gray-700 hover:bg-gray-100"
            >
                −
            </button>

            <span
                data-editor-zoom-level
                class="min-w-[65px] text-center
                       text-sm font-medium text-gray-700"
            >
                100%
            </span>

            <button
                type="button"
                data-editor-zoom-in
                aria-label="Zooma in"
                title="Zooma in"
                class="flex h-10 w-10 items-center
                       justify-center rounded-lg border
                       border-gray-300 bg-white text-xl
                       text-gray-700 hover:bg-gray-100"
            >
                +
            </button>

            <button
                type="button"
                data-editor-reset
                class="ml-2 rounded-lg border
                       border-gray-300 bg-white
                       px-3 py-2 text-sm text-gray-700
                       hover:bg-gray-100"
            >
                Återställ vy
            </button>

        </div>

        <span class="text-xs text-gray-500">
            Rutnät · Panorera · Zooma
        </span>

    </div>

    {{-- Konva canvas --}}
    <div
        wire:ignore
        data-floor-plan-editor
        id="floor-plan-canvas"
        class="h-[500px] w-full overflow-hidden
               rounded-xl border border-gray-300
               bg-slate-50 touch-none select-none"
    >
    </div>

    {{-- Editor information --}}
    <div class="mt-3 flex flex-wrap
                items-center justify-between gap-2">

        <p class="text-sm text-gray-500">
            Dra i en tom yta för att panorera.
        </p>

        <p class="text-sm text-gray-500">
            Scrolla för att zooma.
        </p>

    </div>

</div>