<?php

namespace App\Models;

use Database\Factories\AnnouncementFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Announcement extends Model
{
    /** @use HasFactory<AnnouncementFactory> */
    use HasFactory, HasUlids;

    protected $fillable = [
        'title',
        'content',
        'is_pinned',
        'author_id',
        'department_id',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function acknowledgements(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'announcement_acknowledgements')
            ->withPivot('acknowledged_at');
    }

    public function isAcknowledgedBy(?User $user): bool
    {
        if (! $user) {
            return false;
        }

        return $this->acknowledgements()
            ->where('user_id', $user->id)
            ->exists();
    }
}
