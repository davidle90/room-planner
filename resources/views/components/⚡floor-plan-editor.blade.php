<?php

use Livewire\Component;

new class extends Component
{
    public $widthCm = 400;
    public $heightCm = 300;
    public $wallThicknessCm = 10;

    protected function rules(): array
    {
        return [
            'widthCm' => ['required', 'integer', 'min:50', 'max:2000'],
            'heightCm' => ['required', 'integer', 'min:50', 'max:2000'],
            'wallThicknessCm' => ['required', 'integer', 'min:5', 'max:50'],
        ];
    }

    public function updated($property): void
    {
        if (! in_array($property, [
            'widthCm',
            'heightCm',
            'wallThicknessCm',
        ], true)) {
            return;
        }

        $validated = $this->validate();

        if ($property === 'wallThicknessCm') {
            $this->dispatch(
                'wall-thickness-updated',
                thicknessCm: (int) $validated['wallThicknessCm']
            );

            return;
        }

        $this->dispatch(
            'room-dimensions-updated',
            widthCm: (int) $validated['widthCm'],
            heightCm: (int) $validated['heightCm']
        );
    }
};
?>

<div
    data-floor-plan-root
    data-width-cm="{{ $widthCm }}"
    data-height-cm="{{ $heightCm }}"
    class="w-full m-2"
>

    {{-- Heading --}}
    <div class="mb-6">

        <h2 class="text-xl font-semibold text-gray-900">
            Planera ditt rum
        </h2>

        <p class="mt-1 text-sm text-gray-500">
            Ange rummets mått för att skapa din planritning.
        </p>

    </div>

    {{-- Room measurements --}}
    <div class="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">

        {{-- Width --}}
        <div>

            <label
                for="room-width"
                class="mb-2 block text-sm font-medium text-gray-700"
            >
                Rummets bredd
            </label>

            <div class="relative">

                <input
                    id="room-width"
                    type="number"
                    min="50"
                    max="2000"
                    step="1"
                    wire:model.live.debounce.500ms="widthCm"
                    aria-invalid="{{ $errors->has('widthCm') ? 'true' : 'false' }}"
                    class="block w-full rounded-lg border
                           border-gray-300 bg-white px-4 py-3
                           pr-14 text-gray-900 shadow-sm
                           focus:border-blue-500 focus:outline-none
                           focus:ring-2 focus:ring-blue-200"
                >

                <span
                    class="absolute right-4 top-1/2
                           -translate-y-1/2 text-sm text-gray-500"
                >
                    cm
                </span>

            </div>

            @error('widthCm')
                <p class="mt-2 text-sm text-red-600">
                    {{ $message }}
                </p>
            @enderror

        </div>

        {{-- Height --}}
        <div>

            <label
                for="room-height"
                class="mb-2 block text-sm font-medium text-gray-700"
            >
                Rummets höjd
            </label>

            <div class="relative">

                <input
                    id="room-height"
                    type="number"
                    min="50"
                    max="2000"
                    step="1"
                    wire:model.live.debounce.500ms="heightCm"
                    aria-invalid="{{ $errors->has('heightCm') ? 'true' : 'false' }}"
                    class="block w-full rounded-lg border
                           border-gray-300 bg-white px-4 py-3
                           pr-14 text-gray-900 shadow-sm
                           focus:border-blue-500 focus:outline-none
                           focus:ring-2 focus:ring-blue-200"
                >

                <span
                    class="absolute right-4 top-1/2
                           -translate-y-1/2 text-sm text-gray-500"
                >
                    cm
                </span>

            </div>

            @error('heightCm')
                <p class="mt-2 text-sm text-red-600">
                    {{ $message }}
                </p>
            @enderror

        </div>

        <div>
            <label for="wallThicknessCm" class="mb-1 block text-sm font-medium text-slate-700">
                Väggtjocklek (cm)
            </label>

            <input
                id="wallThicknessCm"
                type="number"
                min="5"
                max="50"
                step="1"
                wire:model.live.debounce.500ms="wallThicknessCm"
                class="w-full rounded-lg border border-slate-300 px-3 py-2"
            >

            @error('wallThicknessCm')
                <p class="mt-1 text-sm text-red-600">{{ $message }}</p>
            @enderror
        </div>

    </div>

    <section class="mb-5">
        <h2 class="mb-3 text-lg font-semibold text-slate-800">
            Möbler
        </h2>

        <p class="mb-3 text-sm text-slate-600">
            Dra en möbel till rummet eller klicka för att placera den.
        </p>

        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">

            <button
                type="button"
                draggable="true"
                data-furniture-item="sofa"
                class="rounded-lg border border-slate-300 bg-white p-3 text-left hover:bg-slate-50"
            >
                <span class="block font-medium text-slate-800">Soffa</span>
                <span class="text-sm text-slate-500">200 × 90 cm</span>
            </button>

            <button
                type="button"
                draggable="true"
                data-furniture-item="bed"
                class="rounded-lg border border-slate-300 bg-white p-3 text-left hover:bg-slate-50"
            >
                <span class="block font-medium text-slate-800">Säng</span>
                <span class="text-sm text-slate-500">160 × 200 cm</span>
            </button>

            <button
                type="button"
                draggable="true"
                data-furniture-item="table"
                class="rounded-lg border border-slate-300 bg-white p-3 text-left hover:bg-slate-50"
            >
                <span class="block font-medium text-slate-800">Bord</span>
                <span class="text-sm text-slate-500">120 × 80 cm</span>
            </button>

            <button
                type="button"
                draggable="true"
                data-furniture-item="chair"
                class="rounded-lg border border-slate-300 bg-white p-3 text-left hover:bg-slate-50"
            >
                <span class="block font-medium text-slate-800">Stol</span>
                <span class="text-sm text-slate-500">45 × 45 cm</span>
            </button>

            <button
                type="button"
                draggable="true"
                data-furniture-item="wardrobe"
                class="rounded-lg border border-slate-300 bg-white p-3 text-left hover:bg-slate-50"
            >
                <span class="block font-medium text-slate-800">Garderob</span>
                <span class="text-sm text-slate-500">100 × 60 cm</span>
            </button>

        </div>
    </section>

    {{-- Zoom toolbar --}}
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

            <button
                type="button"
                data-editor-delete-furniture
                class="rounded-md border border-red-300 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
            >
                Ta bort vald möbel
            </button>

            <button
                type="button"
                data-editor-undo
                class="rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
                Ångra
            </button>

            <button
                type="button"
                data-editor-redo
                class="rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            >
                Gör om
            </button>

            <button
                type="button"
                data-editor-save-local
                class="rounded-md bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700"
            >
                Spara lokalt
            </button>

            <button
                type="button"
                data-editor-load-local
                class="rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-100"
            >
                Ladda sparad
            </button>

            <span
                data-editor-storage-status
                class="text-sm text-gray-600"
                aria-live="polite"
            >
                Inte sparad
            </span>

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
        class="h-[600px] w-full overflow-hidden
               rounded-xl border border-gray-300
               bg-slate-50 touch-none select-none"
    >
    </div>

    {{-- Instructions --}}
    <div class="mt-3 flex flex-wrap
                items-center justify-between gap-2">

        <p class="text-sm text-gray-500">
            Dra i en tom yta för att panorera.
        </p>

        <p class="text-sm text-gray-500">
            Scrolla för att zooma.
        </p>

    </div>

    {{-- Room measurement information --}}
    <div class="mt-5 rounded-lg bg-slate-50 p-4">

        <h3 class="text-sm font-semibold text-gray-800">
            Rumsinformation
        </h3>

        <div class="mt-2 flex flex-wrap gap-x-6 gap-y-2">

            <p class="text-sm text-gray-600">
                Bredd:
                <strong class="text-gray-900">
                    {{ $widthCm }} cm
                </strong>
            </p>

            <p class="text-sm text-gray-600">
                Höjd:
                <strong class="text-gray-900">
                    {{ $heightCm }} cm
                </strong>
            </p>

        </div>

    </div>

</div>