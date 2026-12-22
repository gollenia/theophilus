<?php

namespace App\Services;

use App\Models\Article;
use App\Models\User;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\HTMLParserMode;
use Mpdf\Mpdf;
use Mpdf\Output\Destination;

class PdfDocumentRenderer
{
    public function __construct(private PdfBlockRenderer $blocks) {}

    /** @param array<array-key, mixed> $content */
    public function render(Article $article, User $user, array $content, string $fontFamily): string
    {
        $defaults = (new ConfigVariables)->getDefaults();
        $fonts = (new FontVariables)->getDefaults();
        $font = match ($fontFamily) {
            'serif' => 'literata', 'mono' => 'dejavusansmono', default => 'adwaita'
        };
        $pdf = new Mpdf([
            'tempDir' => storage_path('framework/cache'),
            'fontDir' => array_merge($defaults['fontDir'], [resource_path('fonts/adwaita'), resource_path('fonts/literata'), resource_path('fonts/pdf-symbols'), public_path('fonts')]),
            'fontdata' => $fonts['fontdata'] + [
                'adwaita' => ['R' => 'AdwaitaSans-Regular.ttf', 'B' => 'AdwaitaSans-Bold.ttf', 'I' => 'AdwaitaSans-Italic.ttf', 'BI' => 'AdwaitaSans-BoldItalic.ttf'],
                'literata' => ['R' => 'Literata-Regular.ttf', 'B' => 'Literata-Bold.ttf', 'I' => 'Literata-Italic.ttf', 'BI' => 'Literata-BoldItalic.ttf'],
                'pdfsymbols' => ['R' => 'DejaVuSans.ttf'],
                'sblhebrew' => ['R' => 'SBL_Hbrw.ttf', 'useOTL' => 0xFF],
                'sblgreek' => ['R' => 'SBL_grk.ttf', 'useOTL' => 0xFF],
            ],
            'default_font' => $font,
            'whitelistStreamWrappers' => ['file'],
            'margin_left' => 18,
            'margin_right' => 18,
        ]);
        $css = 'body{font-family:'.$font.';font-size:10pt;line-height:1.4;color:#222}h1{font-size:20pt;margin-bottom:5mm}h2{font-size:15pt;margin-top:6mm}h3{font-size:13pt;margin-top:5mm}p{margin:0 0 3mm}.muted{color:#777;font-size:8pt}.bible{margin:2mm 0 4mm}.callout{width:100%;margin:3mm 0;padding:4mm}.callout-icon{width:8mm;vertical-align:top;padding-right:3mm}.marker-wrap{margin-bottom:2mm}.marker-content{margin-right:8%}.marker-icon{float:right;width:7%;text-align:left}.emoji{font-family:pdfsymbols;font-size:15pt}.song{font-family:dejavusansmono;font-size:10pt}.code{font-family:dejavusansmono;font-size:8pt;background:#f4f4f4;padding:3mm}.document-table{border-collapse:collapse;width:100%}.document-table td,.document-table th{border:0.2mm solid #d4d4d4;padding:2mm}';
        $css .= '.callout{border-radius:2mm}.callout-inner{width:100%;border-collapse:collapse}.marker-table{width:100%;border-collapse:separate;table-layout:fixed}.marker-table .marker-content{width:93%;padding-right:4mm}.marker-table .marker-icon{width:7%;text-align:left;vertical-align:top}.marker-table-annotated .marker-content{margin-right:26%}.marker-table-annotated .marker-icon{width:25%}.marker-table.marker-table-annotated .marker-content{width:75%}.annotation{font-size:8pt;color:#666;text-align:left}.reference{padding:3mm;border:0.2mm solid #d4d4d4}';
        $pdf->WriteHTML($css, HTMLParserMode::HEADER_CSS);
        $pdf->WriteHTML('<h1>'.e($article->title ?: __('messages.untitled')).'</h1>'.$this->blocks->document($content, $article, $user), HTMLParserMode::HTML_BODY);

        return $pdf->Output('', Destination::STRING_RETURN);
    }
}
