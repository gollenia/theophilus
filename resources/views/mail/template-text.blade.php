{!! $title !!}

{!! $content !!}
@if (! empty($actionUrl) && ! empty($actionLabel))

{!! $actionLabel !!}: {!! $actionUrl !!}
@endif

—
{{ __('messages.footer') }}
