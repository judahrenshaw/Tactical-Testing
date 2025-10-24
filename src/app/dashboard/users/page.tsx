'use client';

import { PageHeader } from '@/components/page-header';
import { User, Student, Educator, Admin, UserRole, Invitation } from '@/app/lib/types';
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
import { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
  } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { MultiSelect, OptionType } from '@/components/ui/multi-select';
import { useUsers } from '@/hooks/use-users';
import { Skeleton } from '@/components/ui/skeleton';
import React from 'react';
import { cn } from '@/lib/utils';

const DEFAULT_STUDENT_ACCOMMODATIONS = {
  timeMultiplier: 1,
  optionalScience: false,
  optionalWriting: false,
};


function AddUserDialog({
    open,
    onOpenChange,
    onAddUser,
    userType,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAddUser: (invitation: Invitation) => void;
    userType: UserRole;
  }) {
    const { toast } = useToast();
    const [newInvitation, setNewInvitation] = useState<Invitation>({} as Invitation);
  
    React.useEffect(() => {
        if(open) {
            const initialInvitation: Invitation = {
                name: '',
                email: '', 
                role: userType,
            };
            if (userType === 'Student') {
                initialInvitation.accommodations = { ...DEFAULT_STUDENT_ACCOMMODATIONS };
            }
            if (userType === 'Educator') {
                initialInvitation.assignedStudentIds = [];
            }
            setNewInvitation(initialInvitation);
        }
    }, [open, userType]);


    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      onAddUser(newInvitation);
      onOpenChange(false);
    };
  
    const handleValueChange = (field: keyof Invitation, value: any) => {
      setNewInvitation((prev) => ({ ...prev, [field]: value }));
    };

    const handleAccommodationChange = (field: keyof NonNullable<Invitation['accommodations']>, value: any) => {
        setNewInvitation((prev) => {
            return {
                ...prev,
                accommodations: { ...(prev.accommodations || DEFAULT_STUDENT_ACCOMMODATIONS), [field]: value }
            };
        });
    }
  
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Invite New {userType}</DialogTitle>
            <DialogDescription>
              Enter the details for the new user. They will be sent an invitation to create an account.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="new-name">Name</Label>
                  <Input
                    id="new-name"
                    value={newInvitation.name || ''}
                    onChange={(e) => handleValueChange('name', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-email">Email</Label>
                  <Input
                    id="new-email"
                    type="email"
                    value={newInvitation.email || ''}
                    onChange={(e) => handleValueChange('email', e.target.value)}
                    required
                  />
                </div>
              </div>
              
              {userType === 'Student' && 'accommodations' in newInvitation && newInvitation.accommodations && (
                <div className="space-y-4 rounded-md border p-4">
                    <h3 className="text-sm font-medium">Accommodations</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="new-time-multiplier">Time Multiplier</Label>
                            <Select 
                                value={String(newInvitation.accommodations.timeMultiplier)} 
                                onValueChange={(value) => handleAccommodationChange('timeMultiplier', Number(value))}
                            >
                                <SelectTrigger id="new-time-multiplier">
                                    <SelectValue placeholder="Select multiplier" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">1x</SelectItem>
                                    <SelectItem value="1.5">1.5x</SelectItem>
                                    <SelectItem value="2">2x</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="new-optional-science" className="flex flex-col gap-1">
                            <span>Enable Science Section</span>
                            <span className="text-xs font-normal text-muted-foreground">The science section will be included in tests.</span>
                        </Label>
                        <Switch id="new-optional-science" checked={newInvitation.accommodations.optionalScience} onCheckedChange={(checked) => handleAccommodationChange('optionalScience', checked)} />
                    </div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="new-optional-writing" className="flex flex-col gap-1">
                            <span>Enable Writing Section</span>
                            <span className="text-xs font-normal text-muted-foreground">The writing section will be included in tests.</span>
                        </Label>
                        <Switch id="new-optional-writing" checked={newInvitation.accommodations.optionalWriting} onCheckedChange={(checked) => handleAccommodationChange('optionalWriting', checked)} />
                    </div>
                </div>
              )}
            </div>
            <DialogFooter className="pt-6">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Invitation</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

function UserDetailsDialog({
  user,
  open,
  onOpenChange,
}: {
  user: User | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>User Details</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={user.avatar} alt={user.name} />
              <AvatarFallback>
                {user.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-bold text-lg">{user.name}</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-sm font-medium">Role</p>
              <p>{user.role}</p>
            </div>
             <div>
              <p className="text-sm font-medium">Status</p>
              <p className="capitalize">{user.status}</p>
            </div>
            {'accommodations' in user && user.accommodations && (
              <>
                <div>
                  <p className="text-sm font-medium">Time Multiplier</p>
                  <p>{user.accommodations.timeMultiplier}x</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Science Section Enabled</p>
                  <p>{user.accommodations.optionalScience ? 'Yes' : 'No'}</p>
                </div>
                <div>
                  <p className="text-sm font-medium">Writing Section Enabled</p>
                  <p>{user.accommodations.optionalWriting ? 'Yes' : 'No'}</p>
                </div>
              </>
            )}
            {'assignedStudentIds' in user && (
              <div>
                <p className="text-sm font-medium">Assigned Students</p>
                <p>{(user as Educator).assignedStudentIds.length}</p>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({
    user,
    allUsers,
    authUser,
    open,
    onOpenChange,
    onUpdateUser,
  }: {
    user: User | null;
    allUsers: User[];
    authUser: User | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdateUser: (user: User) => void;
  }) {
    const { toast } = useToast();
    const [editedUser, setEditedUser] = useState<User | null>(null);
  
    React.useEffect(() => {
        if (user) {
          setEditedUser(JSON.parse(JSON.stringify(user)));
        }
      }, [user]);
  
    if (!user || !editedUser) return null;

    const studentOptions: OptionType[] = allUsers
        .filter(u => u.role === 'Student')
        .map(s => ({ value: s.id, label: s.name }));
  
    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!editedUser) return;
      onUpdateUser(editedUser);
      toast({
        title: 'User Updated',
        description: `${editedUser.name}'s information has been updated.`,
      });
      onOpenChange(false);
    };

    const handleValueChange = (field: keyof User, value: any) => {
        if (!editedUser) return;
        setEditedUser({ ...editedUser, [field]: value });
    }

    const handleAccommodationChange = (field: keyof Student['accommodations'], value: any) => {
        if (!editedUser || !('accommodations' in editedUser) || !editedUser.accommodations) return;
        setEditedUser({
            ...editedUser,
            accommodations: { ...editedUser.accommodations, [field]: value }
        });
    }

    const handleAssignedStudentsChange = (studentIds: string[]) => {
        if (!editedUser || editedUser.role !== 'Educator') return;
        handleValueChange('assignedStudentIds', studentIds);
    }
  
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit {user.name}</DialogTitle>
            <DialogDescription>
              Update the user's information below.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input id="name" value={editedUser.name} onChange={(e) => handleValueChange('name', e.target.value)} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" value={editedUser.email} disabled />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select
                  value={editedUser.role}
                  onValueChange={(value: UserRole) => handleValueChange('role', value)}
                  disabled={authUser?.role !== 'Super Admin'}
                >
                  <SelectTrigger id="role">
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Student">Student</SelectItem>
                    <SelectItem value="Educator">Educator</SelectItem>
                    <SelectItem value="Admin">Admin</SelectItem>
                    <SelectItem value="Super Admin">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
                {authUser?.role !== 'Super Admin' && (
                    <p className="text-xs text-muted-foreground">Only Super Admins can change user roles.</p>
                )}
              </div>

              {editedUser.role === 'Educator' && 'assignedStudentIds' in editedUser && (
                <div className="space-y-2">
                    <Label htmlFor="assigned-students">Assigned Students</Label>
                    <MultiSelect 
                        options={studentOptions}
                        selected={(editedUser as Educator).assignedStudentIds}
                        onChange={handleAssignedStudentsChange as any}
                        placeholder="Select students..."
                    />
                </div>
              )}
  
              {editedUser.role === 'Student' && 'accommodations' in editedUser && editedUser.accommodations && (
                <div className="space-y-4 rounded-md border p-4">
                    <h3 className="text-sm font-medium">Accommodations</h3>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="time-multiplier">Time Multiplier</Label>
                            <Select value={String((editedUser as Student).accommodations.timeMultiplier)} onValueChange={(value) => handleAccommodationChange('timeMultiplier', Number(value))}>
                                <SelectTrigger id="time-multiplier">
                                    <SelectValue placeholder="Select multiplier" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">1x</SelectItem>
                                    <SelectItem value="1.5">1.5x</SelectItem>
                                    <SelectItem value="2">2x</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="optional-science" className="flex flex-col gap-1">
                            <span>Enable Science Section</span>
                            <span className="text-xs font-normal text-muted-foreground">The science section will be included in tests.</span>
                        </Label>
                        <Switch id="optional-science" checked={(editedUser as Student).accommodations.optionalScience} onCheckedChange={(checked) => handleAccommodationChange('optionalScience', checked)} />
                    </div>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="optional-writing" className="flex flex-col gap-1">
                            <span>Enable Writing Section</span>
                            <span className="text-xs font-normal text-muted-foreground">The writing section will be included in tests.</span>
                        </Label>
                        <Switch id="optional-writing" checked={(editedUser as Student).accommodations.optionalWriting} onCheckedChange={(checked) => handleAccommodationChange('optionalWriting', checked)} />
                    </div>
                </div>
              )}
            </div>
            <DialogFooter className="pt-6">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    );
  }
function DeleteUserDialog({
  user,
  open,
  onOpenChange,
  onDeleteUser
}: {
  user: User | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleteUser: (userId: string) => void;
}) {
    const { toast } = useToast();

    const handleDelete = () => {
        if (!user) return;
        onDeleteUser(user.id);
        toast({
            variant: "destructive",
            title: 'User Deleted',
            description: `${user.name} has been removed from the system.`,
        });
        onOpenChange(false);
    }

  if (!user) return null;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the user account for <span className="font-semibold">{user.name}</span>.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function UserTable({
  users,
  userType,
  isLoading,
  onViewDetails,
  onEdit,
  onDelete,
  onAdd,
}: {
  users: User[];
  userType: string;
  isLoading: boolean;
  onViewDetails: (user: User) => void;
  onEdit: (user: User) => void;
  onDelete: (user: User) => void;
  onAdd: () => void;
}) {

    if (isLoading) {
        return (
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <Skeleton className="h-10 w-64" />
                    <Skeleton className="h-10 w-32" />
                </div>
                <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                </div>
            </div>
        )
    }


  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder={`Search ${userType}...`} className="pl-9" />
        </div>
        <Button onClick={onAdd}>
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
          {users.map((user) => {
            const isPending = user.status === 'pre-registered';
            return (
                <TableRow 
                    key={user.id} 
                    onClick={() => onViewDetails(user)} 
                    className={cn(
                        "cursor-pointer",
                        isPending && "text-muted-foreground opacity-70"
                    )}
                >
                <TableCell>
                    <div className="flex items-center gap-3">
                    <Avatar>
                        {user.avatar && <AvatarImage src={user.avatar} alt={user.name} />}
                        <AvatarFallback>
                        {user.name ? user.name.charAt(0).toUpperCase() : '?'}
                        </AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{user.name}</span>
                    </div>
                </TableCell>
                <TableCell>
                    {isPending ? (
                        <Badge variant="outline">Pending</Badge>
                    ) : (
                        <Badge variant={user.role === 'Super Admin' ? 'default' : 'secondary'}>
                            {user.role}
                        </Badge>
                    )}
                </TableCell>
                <TableCell>
                    {user.email}
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                        <MoreHorizontal className="h-4 w-4" />
                        <span className="sr-only">Toggle menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onEdit(user)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onViewDetails(user)}>View Details</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onDelete(user)} className="text-destructive focus:text-destructive focus:bg-destructive/10">Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                    </DropdownMenu>
                </TableCell>
                </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function ResendInvitationDialog({ 
    invitation,
    onConfirm,
    onCancel
 }: { 
    invitation: Invitation | null;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    if (!invitation) return null;

    return (
        <AlertDialog open={!!invitation} onOpenChange={(open) => !open && onCancel()}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>User Exists</AlertDialogTitle>
                    <AlertDialogDescription>
                        An account for <span className="font-semibold">{invitation.email}</span> already exists. Would you like to resend the invitation email?
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={onConfirm}>Resend</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}


function UsersPageContent() {
  const { user: authUser } = useAuth();
  const { users, isLoading, addUser, updateUser, deleteUser, invitationToResend, confirmResend, cancelResend } = useUsers();


  const TABS_CONFIG = useMemo(() => [
    { role: ['Super Admin', 'Admin', 'Educator'], value: 'students', title: 'Students', data: users.filter(u => u.role === 'Student') },
    { role: ['Super Admin', 'Admin'], value: 'educators', title: 'Educators', data: users.filter(u => u.role === 'Educator') },
    { role: ['Super Admin'], value: 'admins', title: 'Administrators', data: users.filter(u => u.role === 'Admin' || u.role === 'Super Admin') },
  ], [users]);


  const availableTabs = TABS_CONFIG.filter(tab => authUser && tab.role.includes(authUser.role));
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(availableTabs[0]?.value || 'students');

  const handleViewDetails = (user: User) => {
    setSelectedUser(user);
    setIsViewOpen(true);
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    setIsEditOpen(true);
  };

  const handleDelete = (user: User) => {
    setSelectedUser(user);
    setIsDeleteOpen(true);
  };

  const handleAdd = () => {
    setIsAddOpen(true);
  }

  const handleAddUser = (invitation: Invitation) => {
    if(!authUser) return;
    addUser(invitation);
  }

  const handleUpdateUser = (updatedUser: User) => {
    if(!authUser) return;
    updateUser(updatedUser);
  }

  const handleDeleteUser = (userId: string) => {
    if(!authUser) return;
    deleteUser(userId);
  }

  const userTypeForAddDialog = (): UserRole => {
    switch(activeTab) {
        case 'students': return 'Student';
        case 'educators': return 'Educator';
        case 'admins': return 'Admin';
        default: return 'Student';
    }
  }
  
  return (
    <div className="flex-1 space-y-4">
      <PageHeader
        title="Users"
        description="Manage all user accounts and their roles."
      />
      <div className="p-4 pt-0 sm:p-6 sm:pt-0 lg:p-8 lg:pt-0">
        <Card>
          <CardContent className="p-6">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                {availableTabs.map(tab => (
                    <TabsTrigger key={tab.value} value={tab.value}>{tab.title}</TabsTrigger>
                ))}
              </TabsList>
              {availableTabs.map(tab => (
                 <TabsContent key={tab.value} value={tab.value} className="pt-4">
                    <UserTable
                        users={tab.data}
                        userType={tab.title}
                        isLoading={isLoading}
                        onViewDetails={handleViewDetails}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onAdd={handleAdd}
                    />
                 </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <UserDetailsDialog user={selectedUser} open={isViewOpen} onOpenChange={setIsViewOpen} />
      <EditUserDialog user={selectedUser} allUsers={users} authUser={authUser} open={isEditOpen} onOpenChange={setIsEditOpen} onUpdateUser={handleUpdateUser} />
      <DeleteUserDialog user={selectedUser} open={isDeleteOpen} onOpenChange={setIsDeleteOpen} onDeleteUser={handleDeleteUser} />
      <AddUserDialog open={isAddOpen} onOpenChange={setIsAddOpen} userType={userTypeForAddDialog()} onAddUser={handleAddUser} />
      <ResendInvitationDialog invitation={invitationToResend} onConfirm={confirmResend} onCancel={cancelResend} />
    </div>
  );
}

export default function UsersPage() {
    return (
        <ClientOnly>
            <UsersPageContent/>
        </ClientOnly>
    )
}
