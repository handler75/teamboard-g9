import { EmployeeWithRelations, Role } from './types';

const ROLE_LABELS: Record<Role, string> = {
  [Role.ADMIN]: 'Admin',
  [Role.EMPLOYEE]: 'Employee',
  [Role.VIEWER]: 'Viewer',
};

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportDirectoryToCsv(
  employees: EmployeeWithRelations[],
  departmentLookup: Map<string, string>
): void {
  const headers = [
    'First Name',
    'Last Name',
    'Email',
    'Job Title',
    'Department',
    'Role',
    'Phone',
    'Status',
    'Joined Date',
  ];

  const rows = employees.map((emp) => [
    emp.firstName,
    emp.lastName,
    emp.user.email,
    emp.jobTitle,
    departmentLookup.get(emp.departmentId) ?? emp.department?.name ?? emp.departmentId,
    ROLE_LABELS[emp.user.role] ?? emp.user.role,
    emp.phone ?? '',
    emp.isActive ? 'Active' : 'Inactive',
    emp.createdAt ? new Date(emp.createdAt).toISOString().split('T')[0] : '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().split('T')[0];

  link.href = url;
  link.setAttribute('download', `teamboard-directory-${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
