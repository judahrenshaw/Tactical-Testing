'use client';

import { PageHeader } from '@/components/page-header';
import {
  mockStudents,
  mockEducators,
  mockAdmins,
} from '@/app/lib/mock-data';
import { User, Student, Educator, Admin, UserRole } from '@/app/lib/types';
import { Button } from '@/components/ui/button';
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { MoreHorizontal, PlusCircle, Search } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/auth-context';
import ClientOnly from '@/components/client-only';

function UserTable({
  users,
  userType,
}: {
  users: User[];
  userType: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder={`Search ${userType}...`} className="pl-9" />
        </div>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Add {userType.slice(0, -1)}
        </Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback>
                      {user.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{user.name}</span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={user.role === 'Super Admin' ? 'default' : 'secondary'}>
                    {user.role}
                </Badge>
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button aria-haspopup="true" size="icon" variant="ghost">
                      <MoreHorizontal className="h-4 w-4" />
                      <span className="sr-only">Toggle menu</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem>Edit</DropdownMenuItem>
                    <DropdownMenuItem>View Details</DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10">Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const TABS_CONFIG: { role: UserRole[], value: string, title: string, data: User[]}[] = [
    { role: ['Super Admin', 'Admin', 'Educator'], value: 'students', title: 'Students', data: mockStudents },
    { role: ['Super Admin', 'Admin'], value: 'educators', title: 'Educators', data: mockEducators },
    { role: ['Super Admin'], value: 'admins', title: 'Administrators', data: mockAdmins },
];


export default function UsersPage() {
    return (
        <ClientOnly>
            <UsersPageContent/>
        </ClientOnly>
    )
}

function UsersPageContent() {
  const { user } = useAuth();
  const availableTabs = TABS_CONFIG.filter(tab => user && tab.role.includes(user.role));
  
  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Users"
        description="Manage all user accounts and their roles."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
          <CardContent className="p-6">
            <Tabs defaultValue={availableTabs[0]?.value || 'students'}>
              <TabsList>
                {availableTabs.map(tab => (
                    <TabsTrigger key={tab.value} value={tab.value}>{tab.title}</TabsTrigger>
                ))}
              </TabsList>
              {availableTabs.map(tab => (
                 <TabsContent key={tab.value} value={tab.value} className="pt-4">
                    <UserTable users={tab.data} userType={tab.title} />
                 </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
