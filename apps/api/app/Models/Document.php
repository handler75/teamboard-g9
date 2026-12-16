<?php

namespace App\Models;

use Database\Factories\DocumentFactory;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Document extends Model
{
    /** @use HasFactory<DocumentFactory> */
    use HasFactory, HasUlids;

    public const VISIBILITY_ALL_STAFF = 'all_staff';
    public const VISIBILITY_ADMIN_ONLY = 'admin_only';

    protected $fillable = [
        'title',
        'file_name',
        'file_url',
        'mime_type',
        'file_size',
        'visibility',
        'category_id',
        'uploaded_by_id',
    ];

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
        ];
    }

    // Check whether a given user is permitted to view or download this document
    public function isVisibleTo(User $user): bool
    {
        if ($this->visibility === self::VISIBILITY_ALL_STAFF || $this->visibility === null) {
            return true;
        }

        return $user->hasAdminAccess() || $this->uploaded_by_id === $user->id;
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(DocumentCategory::class, 'category_id');
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_id');
    }
}
