<?php

use App\Http\Controllers\Api\V1\AnnouncementController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DepartmentController;
use App\Http\Controllers\Api\V1\DocumentCategoryController;
use App\Http\Controllers\Api\V1\DocumentController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\FeedbackController;
use Illuminate\Support\Facades\Route;

// Public auth routes
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/admin/register', [AuthController::class, 'adminRegister']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/admin/login', [AuthController::class, 'adminLogin']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::patch('/me', [AuthController::class, 'updateProfile'])->middleware('writable');
        Route::post('/logout', [AuthController::class, 'logout']);
    });
});

// Protected routes (require authentication)
Route::middleware('auth:sanctum')->group(function () {
    // Feedback (Viewers are allowed to view and submit feedback)
    Route::get('feedback', [FeedbackController::class, 'index']);
    Route::post('feedback', [FeedbackController::class, 'store']);

    // Workspace resources (Viewers are read-only; all mutations blocked by `writable`)
    Route::middleware('writable')->group(function () {
        Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

        // Employee Directory
        Route::apiResource('employees', EmployeeController::class)
            ->only(['index', 'show'])
            ->middleware('can:employee:view');
        Route::apiResource('employees', EmployeeController::class)
            ->only(['store', 'update', 'destroy'])
            ->middleware('can:employee:manage');

        // Departments
        Route::apiResource('departments', DepartmentController::class)
            ->only(['index']);
        Route::post('departments', [DepartmentController::class, 'store'])
            ->middleware('can:employee:manage');

        // Announcements
        Route::apiResource('announcements', AnnouncementController::class)
            ->only(['index', 'show']);
        Route::apiResource('announcements', AnnouncementController::class)
            ->only(['store'])
            ->middleware('can:announcement:create');
        Route::match(['put', 'patch'], 'announcements/{announcement}', [AnnouncementController::class, 'update'])
            ->name('announcements.update')
            ->middleware('can:update,announcement');
        Route::delete('announcements/{announcement}', [AnnouncementController::class, 'destroy'])
            ->name('announcements.destroy')
            ->middleware('can:delete,announcement');
        Route::patch('announcements/{announcement}/pin', [AnnouncementController::class, 'pin'])
            ->name('announcements.pin')
            ->middleware('can:announcement:pin');

    // Record employee read receipt / acknowledgement for an announcement
        Route::post('announcements/{announcement}/acknowledge', [AnnouncementController::class, 'acknowledge'])
            ->name('announcements.acknowledge');

        // Documents
        Route::apiResource('documents', DocumentController::class)
            ->only(['index', 'show']);
        Route::apiResource('documents', DocumentController::class)
            ->only(['store'])
            ->middleware('can:document:upload');
        Route::delete('documents/{document}', [DocumentController::class, 'destroy'])
            ->name('documents.destroy')
            ->middleware('can:delete,document');

        // Document Categories
        Route::apiResource('document-categories', DocumentCategoryController::class)
            ->only(['index']);
        Route::post('document-categories', [DocumentCategoryController::class, 'store'])
            ->middleware('can:employee:manage');
    });
});
