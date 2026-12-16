<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\DocumentStoreRequest;
use App\Http\Resources\Api\V1\DocumentResource;
use App\Models\Document;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DocumentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $perPage = min(max($request->integer('per_page', 20), 1), 100);
        $search = trim((string) $request->query('search', ''));
        $categoryId = trim((string) $request->query('category_id', ''));
        $mimeType = strtolower(trim((string) $request->query('mime_type', '')));

        $query = Document::query()->with(['category', 'uploadedBy.profile']);

        // Hide admin-only documents from standard employees and viewers
        if (! $user->hasAdminAccess()) {
            $query->where(function ($q) use ($user) {
                $q->where('visibility', Document::VISIBILITY_ALL_STAFF)
                    ->orWhereNull('visibility')
                    ->orWhere('uploaded_by_id', $user->id);
            });
        }

        if ($categoryId !== '' && $categoryId !== 'all') {
            $query->where('category_id', $categoryId);
        }

        if ($mimeType !== '' && $mimeType !== 'all') {
            if ($mimeType === 'pdf') {
                $query->whereRaw('LOWER(mime_type) LIKE ?', ['%pdf%']);
            } elseif ($mimeType === 'sheet') {
                $query->where(fn ($q) => $q->whereRaw('LOWER(mime_type) LIKE ?', ['%spreadsheet%'])
                    ->orWhereRaw('LOWER(mime_type) LIKE ?', ['%csv%'])
                    ->orWhereRaw('LOWER(mime_type) LIKE ?', ['%excel%']));
            } elseif ($mimeType === 'doc') {
                $query->where(fn ($q) => $q->whereRaw('LOWER(mime_type) LIKE ?', ['%wordprocessing%'])
                    ->orWhereRaw('LOWER(mime_type) LIKE ?', ['%msword%'])
                    ->orWhereRaw('LOWER(mime_type) LIKE ?', ['%text/plain%']));
            } elseif ($mimeType === 'image') {
                $query->whereRaw('LOWER(mime_type) LIKE ?', ['image/%']);
            }
        }

        if ($search !== '') {
            $needle = '%'.mb_strtolower($search).'%';
            $query->where(function ($q) use ($needle) {
                $q->whereRaw('LOWER(title) LIKE ?', [$needle])
                    ->orWhereRaw('LOWER(file_name) LIKE ?', [$needle])
                    ->orWhereHas('category', fn ($c) => $c->whereRaw('LOWER(name) LIKE ?', [$needle]));
            });
        }

        $documents = $query
            ->orderByDesc('created_at')
            ->paginate($perPage);

        return DocumentResource::collection($documents)
            ->response()
            ->setStatusCode(200);
    }

    public function store(DocumentStoreRequest $request): JsonResponse
    {
        $this->authorize('document:upload');

        // Default to 'all_staff' unless uploader explicitly sets a valid visibility level
        $visibility = in_array($request->input('visibility'), [
            Document::VISIBILITY_ALL_STAFF,
            Document::VISIBILITY_ADMIN_ONLY,
        ], true) ? $request->input('visibility') : Document::VISIBILITY_ALL_STAFF;

        $document = Document::create(array_merge(
            $request->validated(),
            [
                'visibility' => $visibility,
                'uploaded_by_id' => $request->user()->id,
            ]
        ));

        $document->load(['category', 'uploadedBy.profile']);

        return (new DocumentResource($document))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Document $document): JsonResponse
    {
        // Block unauthorized users from viewing restricted document metadata/URLs
        $this->authorize('view', $document);

        $document->load(['category', 'uploadedBy.profile']);

        return (new DocumentResource($document))
            ->response()
            ->setStatusCode(200);
    }

    public function destroy(Document $document): JsonResponse
    {
        $this->authorize('delete', $document);

        $document->delete();

        return response()->json(null, 204);
    }
}
