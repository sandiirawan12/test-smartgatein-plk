<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'container_number' => strtoupper(trim((string) $this->input('container_number'))),
            'plate_number' => strtoupper(trim((string) $this->input('plate_number'))),
            'driver_name' => trim((string) $this->input('driver_name')),
            'cargo_type' => $this->filled('cargo_type') ? strtoupper(trim((string) $this->input('cargo_type'))) : null,
            'notes' => $this->filled('notes') ? trim((string) $this->input('notes')) : null,
        ]);
    }

    public function rules(): array
    {
        return [
            'container_number' => ['required', 'string', 'min:4', 'max:32', 'regex:/^[A-Z0-9\-\s]+$/'],
            'plate_number' => ['required', 'string', 'min:3', 'max:32', 'regex:/^[A-Z0-9\-\s]+$/'],
            'driver_name' => ['required', 'string', 'min:2', 'max:120'],
            'cargo_type' => ['nullable', 'string', 'max:64'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'container_number.regex' => 'Nomor kontainer hanya boleh berisi huruf kapital, angka, spasi, atau tanda hubung.',
            'plate_number.regex' => 'Nomor polisi hanya boleh berisi huruf kapital, angka, spasi, atau tanda hubung.',
        ];
    }
}
