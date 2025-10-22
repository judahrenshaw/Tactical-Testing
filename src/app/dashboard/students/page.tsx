'use client';
import { PageHeader } from '@/components/page-header';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MoreHorizontal, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/auth-context';
import ClientOnly from '@/components/client-only';
import type { Student, Educator } from '@/app/lib/types';
import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useUsers, UsersProvider } from '@/hooks/use-users';
import { Skeleton } from '@/components/ui/skeleton';

function MyStudentsPageContent() {
  const { user } = useAuth();
  const { users, isLoading } = useUsers();
  const router = useRouter();

  const assignedStudents = useMemo(() => {
    if (!user || user.role !== 'Educator') return [];
    
    const educator = user as Educator;
    if (!educator.assignedStudentIds) return [];

    return users.filter(u => u.role === 'Student' && educator.assignedStudentIds.includes(u.id)) as Student[];
  }, [user, users]);

  if (isLoading) {
    return (
        <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
            <Card>
                <CardHeader><CardTitle>Loading Students...</CardTitle></CardHeader>
                <CardContent>
                    <Skeleton className="h-48 w-full" />
                </CardContent>
            </Card>
        </div>
    );
  }

  if (!user || user.role !== 'Educator') {
    return (
        <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
            <Card>
                <CardHeader><CardTitle>Access Denied</CardTitle></CardHeader>
                <CardContent><p>This page is for educators only.</p></CardContent>
            </Card>
        </div>
    );
  }

  const handleViewStudent = (studentId: string) => {
    router.push(`/dashboard/students/${studentId}`);
  };

  return (
    <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
      <Card>
        <CardHeader>
          <CardTitle className="font-headline">My Students</CardTitle>
          <CardDescription>
            A list of all students assigned to you.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search students..." className="pl-9" />
            </div>
          </div>
          {assignedStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 py-16 text-center">
              <h3 className="font-headline text-lg">No Students Assigned</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Contact an administrator to have students assigned to you.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignedStudents.map((student) => (
                  <TableRow key={student.id} onClick={() => handleViewStudent(student.id)} className="cursor-pointer">
                     <TableCell>
                        <div className="flex items-center gap-3">
                        <Avatar>
                            <AvatarImage src={student.avatar} alt={student.name} />
                            <AvatarFallback>
                            {student.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{student.name}</span>
                        </div>
                    </TableCell>
                    <TableCell>{student.email}</TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            aria-haspopup="true"
                            size="icon"
                            variant="ghost"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Toggle menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleViewStudent(student.id)}>
                            View Dashboard
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function MyStudentsPage() {
  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="My Students"
        description="View your assigned students and their progress."
      />
      <ClientOnly>
        <UsersProvider>
            <MyStudentsPageContent />
        </UsersProvider>
      </ClientOnly>
    </div>
  );
}
