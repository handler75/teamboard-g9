import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Download,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useDepartmentsQuery } from '@/lib/api/departments.api';
import {
  useCreateEmployeeMutation,
  useInfiniteEmployeesQuery,
  useToggleEmployeeActiveMutation,
  useUpdateEmployeeMutation,
} from '@/lib/api/employees.api';
import { EmployeeWithRelations, Role } from '@/lib/types';
import { exportDirectoryToCsv } from '@/lib/exportDirectoryCsv';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';
import { useDirectoryFilterStore } from '../stores/usePageFiltersStore';
import { usePermissions } from '../stores/useSessionStore';
import { useUiStore } from '../stores/useUiStore';

const ROLE_LABELS: Record<Role, string> = {
  [Role.ADMIN]: 'Admin',
  [Role.EMPLOYEE]: 'Employee',
  [Role.VIEWER]: 'Viewer',
};

function formatDateLabel(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function DirectoryPage() {
  const {
    search,
    departmentId,
    role,
    activeOnly,
    viewMode,
    setSearch,
    setDepartmentId,
    setRole,
    setActiveOnly,
    setViewMode,
    reset,
  } = useDirectoryFilterStore();
  const { canManageEmployees } = usePermissions();
  const showToast = useUiStore((s) => s.showToast);

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(
    null
  );
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] =
    useState<EmployeeWithRelations | null>(null);

  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [formDeptId, setFormDeptId] = useState('dept-ops');
  const [formRole, setFormRole] = useState<Role>(Role.EMPLOYEE);
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { data: departmentsData } = useDepartmentsQuery();
  const departments = departmentsData?.data ?? [];

  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteEmployeesQuery({
    search: search || undefined,
    departmentId: departmentId === 'all' ? undefined : departmentId,
    role: role === 'ALL' ? undefined : role,
    isActive: activeOnly ? true : undefined,
  });

  const createEmployee = useCreateEmployeeMutation();
  const updateEmployee = useUpdateEmployeeMutation();
  const toggleActive = useToggleEmployeeActiveMutation();

  const employees = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data]
  );
  const totalCount = data?.pages[0]?.meta.total ?? employees.length;

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) ?? null,
    [employees, selectedEmployeeId]
  );

  const sentinelRef = useIntersectionObserver({
    enabled: Boolean(hasNextPage && !isFetchingNextPage),
    onIntersect: () => fetchNextPage(),
  });

  const hasActiveFilters =
    search.trim().length > 0 ||
    departmentId !== 'all' ||
    role !== 'ALL' ||
    activeOnly;

  function openCreateDialog() {
    setEditingEmployee(null);
    setFirstName('');
    setLastName('');
    setEmail('');
    setJobTitle('');
    setFormDeptId(departments[0]?.id ?? 'dept-ops');
    setFormRole(Role.EMPLOYEE);
    setPhone('');
    setFormError(null);
    setFormDialogOpen(true);
  }

  function openEditDialog(emp: EmployeeWithRelations) {
    setEditingEmployee(emp);
    setFirstName(emp.firstName);
    setLastName(emp.lastName);
    setEmail(emp.user.email);
    setJobTitle(emp.jobTitle);
    setFormDeptId(emp.departmentId);
    setFormRole(emp.user.role);
    setPhone(emp.phone ?? '');
    setFormError(null);
    setFormDialogOpen(true);
  }

  function handleSaveEmployee(e: React.FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim() || !jobTitle.trim()) {
      setFormError('First name, last name, and job title are required.');
      return;
    }

    if (!editingEmployee) {
      if (!email.trim() || !email.includes('@')) {
        setFormError('Please provide a valid work email address.');
        return;
      }
      createEmployee.mutate(
        {
          firstName,
          lastName,
          email,
          password: 'TempPassword123!',
          jobTitle,
          departmentId: formDeptId,
          role: formRole,
          phone: phone.trim() || null,
        },
        {
          onSuccess: () => {
            setFormDialogOpen(false);
            showToast(`Added ${firstName.trim()} ${lastName.trim()} to directory`);
          },
          onError: (err) => {
            setFormError(
              err instanceof Error ? err.message : 'Unable to add employee.'
            );
          },
        }
      );
    } else {
      updateEmployee.mutate(
        {
          id: editingEmployee.id,
          payload: {
            firstName,
            lastName,
            jobTitle,
            departmentId: formDeptId,
            role: formRole,
            phone: phone.trim() || null,
          },
        },
        {
          onSuccess: () => {
            setFormDialogOpen(false);
            showToast(
              `Updated ${firstName.trim()} ${lastName.trim()}'s profile`
            );
          },
          onError: (err) => {
            setFormError(
              err instanceof Error ? err.message : 'Unable to update employee.'
            );
          },
        }
      );
    }
  }

  function handleToggleActive(emp: EmployeeWithRelations) {
    const nextActive = !emp.user.isActive;
    const nextLabel = nextActive ? 'Reactivated' : 'Deactivated';
    toggleActive.mutate(
      { id: emp.id, isActive: nextActive },
      {
        onSuccess: () => {
          showToast(`${nextLabel} ${emp.firstName} ${emp.lastName}`);
        },
        onError: (err) => {
          showToast(
            err instanceof Error
              ? err.message
              : 'Unable to update employee status.',
            'info'
          );
        },
      }
    );
  }

  const departmentLookup = useMemo(
    () => new Map(departments.map((d) => [d.id, d.name])),
    [departments]
  );

  function handleExportCsv() {
    exportDirectoryToCsv(employees, departmentLookup);
    showToast(`Exported ${employees.length} teammates to CSV`);
  }

  const activeDepartmentName =
    departmentId === 'all'
      ? 'All Departments'
      : departments.find((d) => d.id === departmentId)?.name ??
        'Department';

  return (
    <div
      aria-label="Employee Directory"
      className="flex flex-1 flex-col gap-4 p-4 sm:p-6 lg:p-7"
    >
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-fluid-title font-semibold tracking-tight text-[var(--text-primary)]">
            Employee Directory
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)] tabular-nums">
            {totalCount} {totalCount === 1 ? 'teammate' : 'teammates'} matched ·{' '}
            {employees.length} loaded
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          
          {/* Export Directory CSV */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={employees.length === 0}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>
          
          {/* View Mode Segmented Control */}
          <div className="inline-flex items-center rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              aria-pressed={viewMode === 'table'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#111318] text-white dark:bg-white dark:text-[#111215]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#111318] text-white dark:bg-white dark:text-[#111215]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Grid</span>
            </button>
          </div>

          {canManageEmployees && (
            <Button
              type="button"
              onClick={openCreateDialog}
              className="h-9 rounded-full bg-[var(--accent-blue)] px-4 text-xs font-semibold text-white hover:bg-[var(--accent-blue-strong)]"
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add Employee
            </Button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="Directory Filters"
        className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-card)] bg-[var(--bg-card)] p-4 lg:flex-row lg:items-center"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, role, email, or team..."
            aria-label="Filter employees"
            className="h-9 rounded-full border-[var(--border-card)] bg-[var(--bg-elevated)] pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={departmentId}
            onValueChange={(v) => {
              if (v) setDepartmentId(v);
            }}
          >
            <SelectTrigger className="h-9 min-w-[165px] rounded-full border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 text-xs">
              <SelectValue placeholder="All Departments">
                {activeDepartmentName}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs">
              <SelectItem value="all">All Departments</SelectItem>
              {departments.map((dept) => (
                <SelectItem key={dept.id} value={dept.id}>
                  {dept.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select<'ALL' | Role>
            value={role}
            onValueChange={(v) => {
              if (v) {
                setRole(v);
              }
            }}
          >
            <SelectTrigger className="h-9 min-w-[125px] rounded-full border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 text-xs">
              <SelectValue placeholder="All Roles">
                {role === 'ALL' ? 'All Roles' : ROLE_LABELS[role]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs">
              <SelectItem value="ALL">All Roles</SelectItem>
              <SelectItem value={Role.ADMIN}>Admin</SelectItem>
              <SelectItem value={Role.EMPLOYEE}>Employee</SelectItem>
              <SelectItem value={Role.VIEWER}>Viewer</SelectItem>
            </SelectContent>
          </Select>

          <button
            type="button"
            onClick={() => setActiveOnly(!activeOnly)}
            aria-pressed={activeOnly}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
              activeOnly
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)]/12 text-[var(--accent-blue)]'
                : 'border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Active only
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Directory Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-[20px] border border-[var(--border-card)] bg-[var(--bg-card)] p-5"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
              <Skeleton className="mt-4 h-3 w-full" />
            </div>
          ))}
        </div>
      ) : employees.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[20px] border border-[var(--border-card)] bg-[var(--bg-card)] p-10 text-center">
          <Users className="h-9 w-9 text-[var(--text-muted)]" />
          <h2 className="mt-3 font-display text-sm font-semibold text-[var(--text-primary)]">
            No matching employees found
          </h2>
          <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
            Adjust your search query, department filter, or status toggle to see
            more team members.
          </p>
          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              onClick={reset}
              className="mt-4 rounded-full text-xs"
            >
              Clear all filters
            </Button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-[20px] border border-[var(--border-card)] bg-[var(--bg-card)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                  <th className="px-5 py-3.5 font-medium">Teammate</th>
                  <th className="px-4 py-3.5 font-medium">Role & Team</th>
                  <th className="hidden md:table-cell px-4 py-3.5 font-medium">
                    Access
                  </th>
                  <th className="hidden sm:table-cell px-4 py-3.5 font-medium">
                    Status
                  </th>
                  <th className="hidden lg:table-cell px-4 py-3.5 font-medium">
                    Phone
                  </th>
                  <th className="px-5 py-3.5 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {employees.map((emp) => {
                  const fullName = `${emp.firstName} ${emp.lastName}`;
                  const initials = `${emp.firstName[0] ?? ''}${
                    emp.lastName[0] ?? ''
                  }`.toUpperCase();

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => setSelectedEmployeeId(emp.id)}
                      className="cursor-pointer transition-colors hover:bg-[var(--bg-elevated)]/70"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="h-9 w-9 shrink-0">
                            <AvatarImage
                              src={emp.avatarUrl ?? undefined}
                              alt={fullName}
                            />
                            <AvatarFallback className="bg-[var(--accent-blue)]/15 text-[11px] font-semibold text-[var(--accent-blue)]">
                              {initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text-primary)]">
                              {fullName}
                            </p>
                            <p className="truncate text-[11px] text-[var(--text-muted)]">
                              {emp.user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[var(--text-primary)]">
                          {emp.jobTitle}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {emp.department.name}
                        </p>
                      </td>

                      <td className="hidden md:table-cell px-4 py-3.5 text-[var(--text-secondary)]">
                        {ROLE_LABELS[emp.user.role]}
                      </td>

                      <td className="hidden sm:table-cell px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                              emp.user.isActive
                                ? 'bg-[#22C55E]'
                                : 'bg-[var(--text-muted)]'
                            }`}
                          />
                          <span
                            className={
                              emp.user.isActive
                                ? 'text-[var(--text-primary)]'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {emp.user.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </span>
                      </td>

                      <td className="hidden lg:table-cell px-4 py-3.5 text-[var(--text-secondary)] tabular-nums">
                        {emp.phone ?? '—'}
                      </td>

                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedEmployeeId(emp.id)}
                            className="h-7 rounded-full px-2.5 text-[11px]"
                          >
                            Profile
                          </Button>
                          {canManageEmployees && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${fullName}`}
                              onClick={() => openEditDialog(emp)}
                              className="h-7 w-7 rounded-full"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {employees.map((emp) => {
            const fullName = `${emp.firstName} ${emp.lastName}`;
            const initials = `${emp.firstName[0] ?? ''}${
              emp.lastName[0] ?? ''
            }`.toUpperCase();

            return (
              <article
                key={emp.id}
                onClick={() => setSelectedEmployeeId(emp.id)}
                className="group cursor-pointer rounded-[20px] border border-[var(--border-card)] bg-[var(--bg-card)] p-5 transition-colors hover:border-[var(--accent-blue)]/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-11 w-11 shrink-0">
                      <AvatarImage
                        src={emp.avatarUrl ?? undefined}
                        alt={fullName}
                      />
                      <AvatarFallback className="bg-[var(--accent-blue)]/15 text-xs font-semibold text-[var(--accent-blue)]">
                        {initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <h2 className="truncate font-display text-sm font-semibold text-[var(--text-primary)]">
                        {fullName}
                      </h2>
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {emp.jobTitle}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-medium shrink-0 ${
                      emp.user.isActive
                        ? 'text-[#16A34A] dark:text-[#4ADE80]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        emp.user.isActive
                          ? 'bg-[#22C55E]'
                          : 'bg-[var(--text-muted)]'
                      }`}
                    />
                    {emp.user.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--text-secondary)]">
                  <p className="truncate">
                    {emp.department.name} · {ROLE_LABELS[emp.user.role]}
                  </p>
                  <p className="truncate text-[var(--text-muted)]">
                    {emp.user.email}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Auto-loading Infinite Scroll Sentinel */}
      {employees.length > 0 && (
        <div
          ref={sentinelRef}
          className="flex items-center justify-center py-3 text-xs text-[var(--text-muted)]"
        >
          {isFetchingNextPage ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-blue)]" />
              Loading more teammates...
            </span>
          ) : hasNextPage ? (
            <button
              type="button"
              onClick={() => fetchNextPage()}
              className="rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Load more
            </button>
          ) : (
            <span className="tabular-nums">
              Showing all {employees.length} teammates
            </span>
          )}
        </div>
      )}

      {/* Employee Detail Sheet */}
      <Sheet
        open={Boolean(selectedEmployee)}
        onOpenChange={(open) => {
          if (!open) setSelectedEmployeeId(null);
        }}
      >
        <SheetContent
          side="right"
          className="flex w-full flex-col border-l border-[var(--border-card)] bg-[var(--bg-card)] p-0 text-[var(--text-primary)] sm:max-w-md"
        >
          {selectedEmployee && (
            <>
              <SheetHeader className="border-b border-[var(--border-subtle)] px-6 py-5">
                <div className="flex items-center gap-3.5 pr-6">
                  <Avatar className="h-14 w-14">
                    <AvatarImage
                      src={selectedEmployee.avatarUrl ?? undefined}
                      alt={`${selectedEmployee.firstName} ${selectedEmployee.lastName}`}
                    />
                    <AvatarFallback className="bg-[var(--accent-blue)] text-base font-semibold text-white">
                      {`${selectedEmployee.firstName[0] ?? ''}${
                        selectedEmployee.lastName[0] ?? ''
                      }`.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <SheetTitle className="truncate font-display text-base font-semibold text-[var(--text-primary)]">
                      {selectedEmployee.firstName} {selectedEmployee.lastName}
                    </SheetTitle>
                    <SheetDescription className="truncate text-xs text-[var(--text-secondary)]">
                      {selectedEmployee.jobTitle} ·{' '}
                      {selectedEmployee.department.name}
                    </SheetDescription>
                  </div>
                </div>
              </SheetHeader>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
                <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4">
                  <div className="flex items-center justify-between py-3">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {selectedEmployee.user.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Phone className="h-3.5 w-3.5" />
                      Phone
                    </span>
                    <span className="font-medium text-[var(--text-primary)] tabular-nums">
                      {selectedEmployee.phone ?? 'Not listed'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Building2 className="h-3.5 w-3.5" />
                      Department
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {selectedEmployee.department.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Shield className="h-3.5 w-3.5" />
                      Role
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {ROLE_LABELS[selectedEmployee.user.role]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="inline-flex items-center gap-2 text-[var(--text-secondary)]">
                      <Calendar className="h-3.5 w-3.5" />
                      Joined
                    </span>
                    <span className="font-medium text-[var(--text-primary)] tabular-nums">
                      {formatDateLabel(selectedEmployee.user.createdAt)}
                    </span>
                  </div>
                </div>

                {canManageEmployees && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => openEditDialog(selectedEmployee)}
                      className="flex-1 rounded-full text-xs"
                    >
                      <Pencil className="mr-1.5 h-3.5 w-3.5" />
                      Edit Profile
                    </Button>
                    <Button
                      type="button"
                      variant={
                        selectedEmployee.user.isActive
                          ? 'destructive'
                          : 'default'
                      }
                      disabled={toggleActive.isPending}
                      onClick={() => handleToggleActive(selectedEmployee)}
                      className="flex-1 rounded-full text-xs"
                    >
                      {selectedEmployee.user.isActive ? (
                        <>
                          <UserX className="mr-1.5 h-3.5 w-3.5" />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                          Reactivate
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Add / Edit Employee Dialog (Admin Only) */}
      <Dialog open={formDialogOpen} onOpenChange={setFormDialogOpen}>
        <DialogContent className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-5 text-[var(--text-primary)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-base font-semibold">
              {editingEmployee ? 'Edit Employee Profile' : 'Add New Employee'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--text-secondary)]">
              {editingEmployee
                ? 'Update role, department, or contact details.'
                : 'Provision a new teammate record in the TeamBoard directory.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveEmployee} className="space-y-3.5 pt-1">
            {formError && (
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  First Name
                </label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Alex"
                  className="h-9 rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Last Name
                </label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Rivera"
                  className="h-9 rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs"
                />
              </div>
            </div>

            {!editingEmployee && (
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Work Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex.rivera@teamboard.io"
                  className="h-9 rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                Job Title
              </label>
              <Input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Product Engineer"
                className="h-9 rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Department
                </label>
                <Select
                  value={formDeptId}
                  onValueChange={(v) => {
                    if (v) setFormDeptId(v);
                  }}
                >
                  <SelectTrigger className="h-9 w-full rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 text-xs">
                    <SelectValue>
                      {departments.find((d) => d.id === formDeptId)?.name ??
                        'Select team'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs">
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Access Role
                </label>
                <Select
                  value={formRole}
                  onValueChange={(v) => {
                    if (
                      v === Role.ADMIN ||
                      v === Role.EMPLOYEE ||
                      v === Role.VIEWER
                    ) {
                      setFormRole(v);
                    }
                  }}
                >
                  <SelectTrigger className="h-9 w-full rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 text-xs">
                    <SelectValue>{ROLE_LABELS[formRole]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs">
                    <SelectItem value={Role.ADMIN}>Admin</SelectItem>
                    <SelectItem value={Role.EMPLOYEE}>Employee</SelectItem>
                    <SelectItem value={Role.VIEWER}>Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                Phone (optional)
              </label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (415) 555-0190"
                className="h-9 rounded-xl border-[var(--border-card)] bg-[var(--bg-elevated)] text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormDialogOpen(false)}
                className="rounded-full text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createEmployee.isPending || updateEmployee.isPending}
                className="rounded-full bg-[var(--accent-blue)] text-xs font-semibold text-white hover:bg-[var(--accent-blue-strong)]"
              >
                {createEmployee.isPending || updateEmployee.isPending
                  ? 'Saving...'
                  : editingEmployee
                  ? 'Save Changes'
                  : 'Create Employee'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
