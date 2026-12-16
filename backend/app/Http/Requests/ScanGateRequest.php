<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ScanGateRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $rawCode = $this->input('ticket_code', $this->input('qr_code', ''));
        $rawMethod = $this->input('scan_method', 'API');

        $this->merge([
            'ticket_code' => strtoupper(trim((string) $rawCode)),
            'gate_lane' => $this->filled('gate_lane') ? strtoupper(trim((string) $this->input('gate_lane'))) : 'GATE-IN-01',
            'scan_method' => strtoupper(trim((string) $rawMethod)),
        ]);
    }

    public function rules(): array
    {
        return [
            'ticket_code' => ['required', 'string', 'min:4', 'max:64'],
            'gate_lane' => ['nullable', 'string', 'max:32'],
            'scan_method' => ['nullable', 'string', Rule::in(['CAMERA', 'KEYBOARD', 'IMAGE_FILE', 'API'])],
        ];
    }
}
