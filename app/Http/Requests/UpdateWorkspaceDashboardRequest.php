<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateWorkspaceDashboardRequest extends FormRequest
{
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

        return [
            'widgets' => ['present', 'array', 'max:50'],
            'widgets.*' => ['required', 'array:id,type,x,y,w,h,text,article_id,title,collection_id,property_ids,icon,icon_type,color,grid_version,chart'],
            'widgets.*.id' => ['required', 'uuid', 'distinct'],
            'widgets.*.type' => ['required', Rule::in(['text', 'article', 'newest', 'recent', 'collection_table', 'chart', 'divider', 'heading', 'spacer'])],
            'widgets.*.x' => ['required', 'integer', 'min:0', 'max:11'],
            'widgets.*.y' => ['required', 'integer', 'min:0', 'max:5200'],
            'widgets.*.w' => ['required', 'integer', 'min:1', 'max:12'],
            'widgets.*.h' => ['required', 'integer', 'min:1', 'max:104'],
            'widgets.*.grid_version' => ['sometimes', 'integer', Rule::in([2])],
            'widgets.*.text' => ['nullable', 'string', 'max:5000'],
            'widgets.*.title' => ['nullable', 'string', 'max:255'],
            'widgets.*.icon' => ['nullable', 'string', 'max:255'],
            'widgets.*.icon_type' => ['nullable', Rule::in(['emoji', 'lucide'])],
            'widgets.*.color' => ['nullable', Rule::in(['default', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'])],
            'widgets.*.article_id' => ['nullable', 'integer', Rule::exists('articles', 'id')->where('workspace_id', $workspace->id)->whereNull('deleted_at')->where('is_template', false)],
            'widgets.*.collection_id' => ['nullable', 'integer', Rule::exists('collections', 'id')->where('workspace_id', $workspace->id)],
            'widgets.*.property_ids' => ['nullable', 'array', 'max:50'],
            'widgets.*.property_ids.*' => ['integer'],
            'widgets.*.chart' => ['nullable', 'array:chart_type,orientation,category,series,sort,limit,show_legend,show_grid,filters,gauge_max'],
            'widgets.*.chart.chart_type' => ['required_with:widgets.*.chart', Rule::in(['bar', 'line', 'area', 'pie', 'gauge'])],
            'widgets.*.chart.gauge_max' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:1000000000'],
            'widgets.*.chart.orientation' => ['required_with:widgets.*.chart', Rule::in(['horizontal', 'vertical'])],
            'widgets.*.chart.category' => ['required_with:widgets.*.chart', 'array:property_id,date_interval'],
            'widgets.*.chart.category.property_id' => ['nullable', 'integer'],
            'widgets.*.chart.category.date_interval' => ['nullable', Rule::in(['day', 'month', 'year'])],
            'widgets.*.chart.series' => ['required_with:widgets.*.chart', 'array', 'min:1', 'max:5'],
            'widgets.*.chart.series.*' => ['array:property_id,aggregation,label,filters'],
            'widgets.*.chart.series.*.property_id' => ['nullable', 'integer'],
            'widgets.*.chart.series.*.aggregation' => ['required', Rule::in(['count', 'sum', 'avg', 'min', 'max'])],
            'widgets.*.chart.series.*.label' => ['nullable', 'string', 'max:100'],
            'widgets.*.chart.series.*.filters' => ['sometimes', 'array', 'max:20'],
            'widgets.*.chart.series.*.filters.*' => ['required', 'array:id,field,operator,value'],
            'widgets.*.chart.series.*.filters.*.id' => ['sometimes', 'string', 'max:100'],
            'widgets.*.chart.series.*.filters.*.field' => ['required', 'integer'],
            'widgets.*.chart.series.*.filters.*.operator' => ['required', Rule::in(['=', '!=', 'contains', '>', '>=', '<', '<='])],
            'widgets.*.chart.series.*.filters.*.value' => ['required', 'string', 'max:255'],
            'widgets.*.chart.sort' => ['required_with:widgets.*.chart', 'array:by,direction'],
            'widgets.*.chart.sort.by' => ['required_with:widgets.*.chart', Rule::in(['category', 'value'])],
            'widgets.*.chart.sort.direction' => ['required_with:widgets.*.chart', Rule::in(['asc', 'desc'])],
            'widgets.*.chart.limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'widgets.*.chart.show_legend' => ['boolean'],
            'widgets.*.chart.show_grid' => ['boolean'],
            'widgets.*.chart.filters' => ['sometimes', 'array', 'max:20'],
            'widgets.*.chart.filters.*' => ['required', 'array:id,field,operator,value'],
            'widgets.*.chart.filters.*.id' => ['sometimes', 'string', 'max:100'],
            'widgets.*.chart.filters.*.field' => ['required', 'integer'],
            'widgets.*.chart.filters.*.operator' => ['required', Rule::in(['=', '!=', 'contains', '>', '>=', '<', '<='])],
            'widgets.*.chart.filters.*.value' => ['required', 'string', 'max:255'],
        ];
    }
}
