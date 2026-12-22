<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>{{ $title }}</title>
</head>
<body style="margin:0;padding:0;background-color:#fbfaff;color:#292038;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#fbfaff;">
        <tr>
            <td align="center" style="padding:40px 20px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:560px;">
                    <tr>
                        <td style="padding:0 4px 24px;font-size:23px;font-weight:800;letter-spacing:-1px;color:#241c33;">
                            theophilus<span style="color:#7046e8;">.</span>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:36px 32px;background-color:#ffffff;border:1px solid #ebe6f2;border-radius:12px;">
                            <h1 style="margin:0 0 22px;color:#241c33;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;font-weight:600;">{{ $title }}</h1>
                            <div style="font-size:16px;line-height:1.7;color:#50475c;overflow-wrap:anywhere;">{!! nl2br(e($content)) !!}</div>
                            @if (! empty($actionUrl) && ! empty($actionLabel))
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px;">
                                    <tr>
                                        <td style="background-color:#7046e8;border-radius:8px;">
                                            <a href="{{ $actionUrl }}" style="display:inline-block;padding:13px 22px;color:#ffffff;font-size:14px;font-weight:700;line-height:20px;text-decoration:none;">{{ $actionLabel }}</a>
                                        </td>
                                    </tr>
                                </table>
                            @endif
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 4px 0;color:#81758d;font-size:12px;line-height:1.6;">
                            {{ __('messages.footer') }}
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
