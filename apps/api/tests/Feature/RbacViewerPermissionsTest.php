<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\Department;
use App\Models\Document;
use App\Models\DocumentCategory;
use App\Models\EmployeeProfile;
use App\Models\User;
use Tests\TestCase;

class RbacViewerPermissionsTest extends TestCase
{
    public function test_viewer_can_read_workspace_resources_and_submit_feedback(): void
    {
        $viewer = User::factory()->viewer()->create();
        $department = Department::factory()->create();
        $employee = EmployeeProfile::factory()->create(['department_id' => $department->id]);
        $announcement = Announcement::factory()->create(['department_id' => $department->id]);
        $category = DocumentCategory::factory()->create();
        $document = Document::factory()->create(['category_id' => $category->id]);

        // Read endpoints succeed for viewers
        $this->getJson('/api/v1/dashboard/stats', $this->authHeaders($viewer))->assertOk();
        $this->getJson('/api/v1/employees', $this->authHeaders($viewer))->assertOk();
        $this->getJson("/api/v1/employees/{$employee->id}", $this->authHeaders($viewer))->assertOk();
        $this->getJson('/api/v1/departments', $this->authHeaders($viewer))->assertOk();
        $this->getJson('/api/v1/announcements', $this->authHeaders($viewer))->assertOk();
        $this->getJson("/api/v1/announcements/{$announcement->id}", $this->authHeaders($viewer))->assertOk();
        $this->getJson('/api/v1/documents', $this->authHeaders($viewer))->assertOk();
        $this->getJson("/api/v1/documents/{$document->id}", $this->authHeaders($viewer))->assertOk();
        $this->getJson('/api/v1/document-categories', $this->authHeaders($viewer))->assertOk();

        // Feedback submission is explicitly allowed for viewers
        $this->getJson('/api/v1/feedback', $this->authHeaders($viewer))->assertOk();
        $this->postJson('/api/v1/feedback', [
            'message' => 'Great internal board!',
            'category' => 'general',
        ], $this->authHeaders($viewer))->assertCreated();
    }

    public function test_viewer_is_blocked_from_all_workspace_mutations(): void
    {
        $viewer = User::factory()->viewer()->create();
        $department = Department::factory()->create();
        $employee = EmployeeProfile::factory()->create(['department_id' => $department->id]);
        $announcement = Announcement::factory()->create(['author_id' => $viewer->id]);
        $category = DocumentCategory::factory()->create();
        $document = Document::factory()->create(['category_id' => $category->id]);

        // Profile update blocked
        $this->patchJson('/api/v1/auth/me', [
            'name' => 'Modified Viewer',
        ], $this->authHeaders($viewer))->assertForbidden();

        // Employee mutations blocked
        $this->postJson('/api/v1/employees', [
            'first_name' => 'Jane',
            'last_name' => 'Doe',
            'email' => 'jane.doe@example.com',
            'department_id' => $department->id,
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->putJson("/api/v1/employees/{$employee->id}", [
            'first_name' => 'Updated',
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->deleteJson("/api/v1/employees/{$employee->id}", [], $this->authHeaders($viewer))
            ->assertForbidden();

        // Department & Document Category creation blocked
        $this->postJson('/api/v1/departments', [
            'name' => 'Rogue Dept',
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->postJson('/api/v1/document-categories', [
            'name' => 'Rogue Category',
        ], $this->authHeaders($viewer))->assertForbidden();

        // Announcement mutations blocked (even on own record)
        $this->postJson('/api/v1/announcements', [
            'title' => 'Viewer Post',
            'content' => 'Should fail',
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->putJson("/api/v1/announcements/{$announcement->id}", [
            'title' => 'Viewer Edit',
            'content' => 'Should fail',
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->patchJson("/api/v1/announcements/{$announcement->id}/pin", [
            'is_pinned' => true,
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->deleteJson("/api/v1/announcements/{$announcement->id}", [], $this->authHeaders($viewer))
            ->assertForbidden();

        // Document mutations blocked
        $this->postJson('/api/v1/documents', [
            'title' => 'Unauthorized Doc',
            'category_id' => $category->id,
        ], $this->authHeaders($viewer))->assertForbidden();

        $this->deleteJson("/api/v1/documents/{$document->id}", [], $this->authHeaders($viewer))
            ->assertForbidden();
    }
}
