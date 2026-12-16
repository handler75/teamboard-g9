<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;

class DocumentPolicy
{
    // Only permitted users (admins, uploader, or all staff when public) may view/download
    public function view(User $user, Document $document): bool
    {
        return $document->isVisibleTo($user);
    }

    public function delete(User $user, Document $document): bool
    {
        return $user->hasAdminAccess() || $document->uploaded_by_id === $user->id;
    }
}