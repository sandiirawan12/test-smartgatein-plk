<?php

namespace App\Services;

use App\Models\Ticket;
use Barryvdh\DomPDF\Facade\Pdf;
use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Common\Version;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Illuminate\Http\Response;

class GatePassPdfService
{
    public function generateQrDataUri(string $ticketCode): string
    {
        $options = new QROptions([
            'version' => Version::AUTO,
            'outputInterface' => QRGdImagePNG::class,
            'eccLevel' => EccLevel::M,
            'scale' => 10,
            'outputBase64' => true,
        ]);

        return (new QRCode($options))->render($ticketCode);
    }

    public function download(Ticket $ticket): Response
    {
        $qrDataUri = $this->generateQrDataUri($ticket->ticket_code);

        $pdf = Pdf::loadView('pdf.gate-pass', [
            'ticket' => $ticket,
            'qrDataUri' => $qrDataUri,
            'generatedAt' => now(),
        ])->setPaper('a4', 'portrait');

        return $pdf->download("gate-pass-{$ticket->ticket_code}.pdf");
    }
}
