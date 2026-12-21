<?php

namespace App\Services;

use App\Models\Article;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

class TaskPresentation
{
    /** @param Builder<Article> $articles */
    public function accessibleArticles(Builder $articles, User $user): void
    {
        $articles->where(function (Builder $query) use ($user): void {
            $query->whereIn('workspace_id', $user->workspaces()->select('workspaces.id'))
                ->orWhereHas('shares', fn (Builder $shares) => $shares->where('recipient_user_id', $user->id)->whereNotNull('accepted_at'));
        });
    }

    /** @return array<int|string, string|\Closure> */
    public function relations(User $user, bool $details = true): array
    {
        $articles = function ($relation) use ($user): void {
            $this->accessibleArticles($relation->getQuery(), $user);
            $relation->select(['articles.id', 'title', 'workspace_id', 'collection_id'])->with('workspace:id,name,slug');
        };

        $relations = ['tags', 'attachments', 'articles' => $articles];
        if (! $details) {
            $relations[] = 'subtasks:id,task_id,position,title,color,completed,progress,status,start_date,due_date';
        } else {
            $relations[] = 'subtasks.attachments';
            $relations['subtasks.article'] = $articles;
        }

        $relations[] = 'subtasks.dependencies:id,completed';

        return $relations;
    }

    /** @return array<string, mixed> */
    public function present(User $user, Task $task, bool $details = true): array
    {
        $task->loadMissing($this->relations($user, $details));
        $data = $task->toArray();
        $data['progress'] = $task->subtasks->isEmpty()
            ? ($task->status === 'completed' ? 100 : 0)
            : round((float) $task->subtasks->avg('progress'), 2);
        foreach ($task->subtasks as $index => $item) {
            if ($details) {
                $data['subtasks'][$index]['article_id'] = $item->article?->id;
            }
            unset($data['subtasks'][$index]['dependencies']);
            $data['subtasks'][$index]['dependency_ids'] = $item->dependencies->modelKeys();
            $data['subtasks'][$index]['is_blocked'] = $item->dependencies->contains('completed', false);
        }

        return $data;
    }

    /** @return array<string, mixed> */
    public function result(User $user, Task $task): array
    {
        $next = $task->status === 'completed' && $task->recurrence_interval
            ? Task::query()->where('user_id', $user->id)->where('previous_task_id', $task->id)->first() : null;

        return ['data' => $this->present($user, $task), 'next' => $next ? $this->present($user, $next) : null];
    }
}
