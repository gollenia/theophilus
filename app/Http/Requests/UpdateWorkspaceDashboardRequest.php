<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use App\Services\EditVersion;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateWorkspaceDashboardRequest extends FormRequest
{
    /** @param array<int, array<string, mixed>> $current */
    public function checkDashboardVersion(array $current): void
    {
        abort_unless(($this->validated('version') ?? EditVersion::of([])) === EditVersion::of($current)
            || $current === $this->validated('widgets'), 409, __('dashboard.conflict'));
    }

    public function authorize(): bool
    {
        $workspace = $this->route('workspace');

        return $workspace instanceof Workspace
            && $this->user()?->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists();
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $workspace = $this->route('workspace');
        abort_unless($workspace instanceof Workspace, 404);

        return $this->dashboardRules($workspace);
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    protected function dashboardRules(?Workspace $workspace): array
    {
        $translations = ['sch_esword', 'bsb_esword', 'fra_esword', 'sbl_esword', 'wlc_esword'];

        return [
            'version' => ['sometimes', 'string', 'size:64'],
            'widgets' => ['present', 'array', 'max:50'],
            'widgets.*' => ['required', 'array:id,type,x,y,w,h,text,article_id,title,collection_id,property_ids,icon,icon_type,color,grid_version,chart,map,metric,show_border,show_title,countdown,bookmarks,bible,weather,greeting'],
            'widgets.*.id' => ['required', 'uuid', 'distinct'],
            'widgets.*.type' => ['required', Rule::in(array_merge(['text', 'article', 'newest', 'recent', 'collection_table', 'map', 'metric', 'chart', 'divider', 'heading', 'greeting_heading', 'spacer', 'hex_converter', 'countdown', 'bookmarks', 'bible', 'weather', 'mini_calendar', 'clock', 'tasks'], $workspace ? ['task_kanban'] : ['workspaces']))],
            'widgets.*.x' => ['required', 'integer', 'min:0', 'max:511'],
            'widgets.*.y' => ['required', 'integer', 'min:0', 'max:5200'],
            'widgets.*.w' => ['required', 'integer', 'min:1', 'max:512'],
            'widgets.*.h' => ['required', 'integer', 'min:1', 'max:104'],
            'widgets.*.grid_version' => ['sometimes', 'integer', Rule::in([2, 3])],
            'widgets.*.show_border' => ['sometimes', 'boolean'],
            'widgets.*.show_title' => ['sometimes', 'boolean'],
            'widgets.*.text' => ['nullable', 'string', 'max:5000'],
            'widgets.*.title' => ['nullable', 'string', 'max:255'],
            'widgets.*.icon' => ['nullable', 'string', 'max:255'],
            'widgets.*.icon_type' => ['nullable', Rule::in(['emoji', 'lucide'])],
            'widgets.*.color' => ['nullable', Rule::in(['default', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'])],
            'widgets.*.article_id' => ['nullable', 'integer'],
            'widgets.*.collection_id' => ['nullable', 'integer'],
            'widgets.*.property_ids' => ['nullable', 'array', 'max:50'],
            'widgets.*.property_ids.*' => ['integer'],
            'widgets.*.countdown' => ['nullable', 'array:source,property_id,entry_id,reference,target_at'],
            'widgets.*.countdown.source' => ['required_with:widgets.*.countdown', Rule::in(['collection', 'google', 'manual'])],
            'widgets.*.countdown.property_id' => ['nullable', 'integer'],
            'widgets.*.countdown.entry_id' => ['nullable', 'integer'],
            'widgets.*.countdown.reference' => ['nullable', 'string', 'max:8192'],
            'widgets.*.countdown.target_at' => ['nullable', 'date'],
            'widgets.*.bible' => ['required_if:widgets.*.type,bible', 'array:mode,translation,reference,show_original'],
            'widgets.*.bible.mode' => ['required_with:widgets.*.bible', Rule::in(['fixed', 'daily'])],
            'widgets.*.bible.translation' => ['required_if:widgets.*.bible.mode,daily', Rule::in($translations)],
            'widgets.*.bible.show_original' => ['sometimes', 'boolean'],
            'widgets.*.bible.reference' => ['required_if:widgets.*.bible.mode,fixed', 'array:translation,book,chapter,start,end,label'],
            'widgets.*.bible.reference.translation' => ['required_with:widgets.*.bible.reference', Rule::in($translations)],
            'widgets.*.bible.reference.book' => ['required_with:widgets.*.bible.reference', 'string', 'regex:/^[a-z0-9_-]+$/i', 'max:40'],
            'widgets.*.bible.reference.chapter' => ['required_with:widgets.*.bible.reference', 'integer', 'between:1,200'],
            'widgets.*.bible.reference.start' => ['required_with:widgets.*.bible.reference', 'integer', 'between:1,200'],
            'widgets.*.bible.reference.end' => ['required_with:widgets.*.bible.reference', 'integer', 'between:1,200', 'gte:widgets.*.bible.reference.start'],
            'widgets.*.bible.reference.label' => ['required_with:widgets.*.bible.reference', 'string', 'max:255'],
            'widgets.*.weather' => ['required_if:widgets.*.type,weather', 'array:mode,location'],
            'widgets.*.weather.mode' => ['required_with:widgets.*.weather', Rule::in(['today', 'forecast'])],
            'widgets.*.weather.location' => ['nullable', 'array:name,latitude,longitude,region,country', 'required_array_keys:name,latitude,longitude'],
            'widgets.*.weather.location.name' => ['required_with:widgets.*.weather.location', 'string', 'max:150'],
            'widgets.*.weather.location.latitude' => ['required_with:widgets.*.weather.location', 'numeric', 'between:-90,90'],
            'widgets.*.weather.location.longitude' => ['required_with:widgets.*.weather.location', 'numeric', 'between:-180,180'],
            'widgets.*.weather.location.region' => ['nullable', 'string', 'max:150'],
            'widgets.*.weather.location.country' => ['nullable', 'string', 'max:150'],
            'widgets.*.greeting' => ['required_if:widgets.*.type,greeting_heading', 'array:show_name'],
            'widgets.*.greeting.show_name' => ['required_with:widgets.*.greeting', 'boolean'],
            'widgets.*.bookmarks' => ['sometimes', 'array', 'max:50'],
            'widgets.*.bookmarks.*' => ['required', 'array:id,url,title,icon_type,icon'],
            'widgets.*.bookmarks.*.id' => ['required', 'uuid', 'distinct'],
            'widgets.*.bookmarks.*.url' => ['required', 'string', 'max:2048', 'url:http,https'],
            'widgets.*.bookmarks.*.title' => ['nullable', 'string', 'max:255'],
            'widgets.*.bookmarks.*.icon_type' => ['required', Rule::in(['favicon', 'emoji', 'lucide'])],
            'widgets.*.bookmarks.*.icon' => ['nullable', 'required_if:widgets.*.bookmarks.*.icon_type,emoji,lucide', 'string', 'max:255'],
            'widgets.*.map' => ['required_if:widgets.*.type,map', 'array:property_id,style,filters'],
            'widgets.*.map.property_id' => ['required_with:widgets.*.map', 'integer'],
            'widgets.*.map.style' => ['sometimes', Rule::in(['street', 'hiking', 'winter', 'summer', 'cycling'])],
            ...$this->filterRules('widgets.*.map.filters'),
            'widgets.*.metric' => ['required_if:widgets.*.type,metric', 'array:aggregation,property_id,filters,unit'],
            'widgets.*.metric.aggregation' => ['required_with:widgets.*.metric', Rule::in(['count', 'sum', 'avg', 'min', 'max'])],
            'widgets.*.metric.property_id' => ['nullable', 'integer'],
            'widgets.*.metric.unit' => ['nullable', 'string', 'max:24'],
            ...$this->filterRules('widgets.*.metric.filters'),
            'widgets.*.chart' => ['nullable', 'array:chart_type,orientation,category,series,sort,limit,show_legend,show_grid,filters,gauge_max,pie'],
            'widgets.*.chart.pie' => ['sometimes', 'array:mode,range_property_id,ranges,slices', 'required_array_keys:mode,range_property_id,ranges,slices'],
            'widgets.*.chart.pie.mode' => ['required_with:widgets.*.chart.pie', Rule::in(['property', 'ranges', 'custom'])],
            'widgets.*.chart.pie.range_property_id' => ['nullable', 'integer'],
            'widgets.*.chart.pie.ranges' => ['sometimes', 'array', 'max:20'],
            'widgets.*.chart.pie.ranges.*' => ['required', 'array:id,label,min,max'],
            'widgets.*.chart.pie.ranges.*.id' => ['required', 'uuid', 'distinct'],
            'widgets.*.chart.pie.ranges.*.label' => ['required', 'string', 'max:100'],
            'widgets.*.chart.pie.ranges.*.min' => ['present', 'nullable', 'numeric'],
            'widgets.*.chart.pie.ranges.*.max' => ['present', 'nullable', 'numeric'],
            'widgets.*.chart.pie.slices' => ['sometimes', 'array', 'max:20'],
            'widgets.*.chart.pie.slices.*' => ['required', 'array:id,label,filters'],
            'widgets.*.chart.pie.slices.*.id' => ['required', 'uuid', 'distinct'],
            'widgets.*.chart.pie.slices.*.label' => ['required', 'string', 'max:100'],
            'widgets.*.chart.pie.slices.*.filters' => ['present', 'array', 'max:20'],
            'widgets.*.chart.pie.slices.*.filters.*' => ['required', 'array:id,field,operator,value'],
            'widgets.*.chart.pie.slices.*.filters.*.id' => ['sometimes', 'string', 'max:100'],
            'widgets.*.chart.pie.slices.*.filters.*.field' => ['required', 'integer'],
            'widgets.*.chart.pie.slices.*.filters.*.operator' => ['required', Rule::in(['=', '!=', 'contains', 'not_contains', '>', '>=', '<', '<='])],
            'widgets.*.chart.pie.slices.*.filters.*.value' => ['required', 'string', 'max:255'],
            'widgets.*.chart.chart_type' => ['required_with:widgets.*.chart', Rule::in(['bar', 'line', 'area', 'pie', 'gauge'])],
            'widgets.*.chart.gauge_max' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:1000000000'],
            'widgets.*.chart.orientation' => ['required_with:widgets.*.chart', Rule::in(['horizontal', 'vertical'])],
            'widgets.*.chart.category' => ['required_with:widgets.*.chart', 'array:property_id,date_interval,entry_id,repeater_field'],
            'widgets.*.chart.category.entry_id' => ['sometimes', 'required', 'integer', 'min:1'],
            'widgets.*.chart.category.repeater_field' => ['nullable', 'string', 'regex:/^[a-z][a-z0-9_]{0,47}$/D'],
            'widgets.*.chart.category.property_id' => ['nullable', 'integer'],
            'widgets.*.chart.category.date_interval' => ['nullable', Rule::in(['day', 'month', 'year'])],
            'widgets.*.chart.series' => ['required_with:widgets.*.chart', 'array', 'min:1', 'max:5'],
            'widgets.*.chart.series.*' => ['array:property_id,repeater_field,aggregation,label,filters'],
            'widgets.*.chart.series.*.repeater_field' => ['nullable', 'string', 'regex:/^[a-z][a-z0-9_]{0,47}$/D'],
            'widgets.*.chart.series.*.property_id' => ['nullable', 'integer'],
            'widgets.*.chart.series.*.aggregation' => ['required', Rule::in(['count', 'sum', 'avg', 'min', 'max'])],
            'widgets.*.chart.series.*.label' => ['nullable', 'string', 'max:100'],
            ...$this->filterRules('widgets.*.chart.series.*.filters'),
            'widgets.*.chart.sort' => ['required_with:widgets.*.chart', 'array:by,direction'],
            'widgets.*.chart.sort.by' => ['required_with:widgets.*.chart', Rule::in(['category', 'value'])],
            'widgets.*.chart.sort.direction' => ['required_with:widgets.*.chart', Rule::in(['asc', 'desc'])],
            'widgets.*.chart.limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'widgets.*.chart.show_legend' => ['boolean'],
            'widgets.*.chart.show_grid' => ['boolean'],
            ...$this->filterRules('widgets.*.chart.filters'),
        ];
    }

    /** @return array<string, array<mixed>> */
    private function filterRules(string $path): array
    {
        return [
            $path => ['sometimes', 'array', 'max:20'],
            $path.'.*' => ['required', 'array:id,field,operator,value'],
            $path.'.*.id' => ['sometimes', 'string', 'max:100'],
            $path.'.*.field' => ['required', 'integer'],
            $path.'.*.operator' => ['required', Rule::in(['=', '!=', 'contains', 'not_contains', '>', '>=', '<', '<='])],
            $path.'.*.value' => ['required', 'string', 'max:255'],
        ];
    }
}
