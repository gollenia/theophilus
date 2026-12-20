<?php

use App\Http\Controllers\Calendar\CalendarEntryController;
use App\Http\Controllers\Calendar\CountdownCalendarController;
use App\Http\Controllers\Calendar\GoogleCalendarArticleLinkController;
use App\Http\Controllers\Calendar\GoogleCalendarController;
use Illuminate\Support\Facades\Route;

Route::get('settings/google-calendar', [GoogleCalendarController::class, 'settings'])->name('settings.google-calendar.index');
Route::get('settings/google-calendar/connect', [GoogleCalendarController::class, 'connect'])->name('settings.google-calendar.connect');
Route::get('settings/google-calendar/callback', [GoogleCalendarController::class, 'callback'])->name('settings.google-calendar.callback');
Route::delete('settings/google-calendar', [GoogleCalendarController::class, 'disconnect'])->name('settings.google-calendar.disconnect');
Route::get('calendar', [GoogleCalendarController::class, 'index'])->name('google-calendar.index');
Route::get('calendar/entries', CalendarEntryController::class)->name('calendar.entries');
Route::get('calendar/calendars', [GoogleCalendarController::class, 'calendars'])->name('google-calendar.calendars');
Route::get('calendar/upcoming', [GoogleCalendarController::class, 'upcoming'])->name('google-calendar.upcoming');
Route::get('calendar/article-search', [GoogleCalendarArticleLinkController::class, 'search'])->name('google-calendar.article-search');
Route::get('calendar/article-links', [GoogleCalendarArticleLinkController::class, 'index'])->name('google-calendar.article-links.index');
Route::post('calendar/article-links', [GoogleCalendarArticleLinkController::class, 'store'])->name('google-calendar.article-links.store');
Route::delete('calendar/article-links', [GoogleCalendarArticleLinkController::class, 'destroy'])->name('google-calendar.article-links.destroy');
Route::get('calendar/events', [GoogleCalendarController::class, 'events'])->name('google-calendar.events');
Route::post('calendar/countdown-reference', [CountdownCalendarController::class, 'reference'])->name('google-calendar.countdown.reference');
Route::post('calendar/countdown-event', [CountdownCalendarController::class, 'show'])->name('google-calendar.countdown.show');
Route::post('calendar/events', [GoogleCalendarController::class, 'store'])->name('google-calendar.store');
