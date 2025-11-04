'use client';

import {
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { useAuth, type UserRole } from '@/contexts/auth-context';
import {
  BookOpenCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Users,
  Briefcase,
  NotebookPen,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Separator } from './ui/separator';
import { Logo } from './logo';

const navItems = {
  'Super Admin': [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/dashboard/tests', icon: BookOpenCheck, label: 'Tests' },
    { href: '/dashboard/users', icon: Users, label: 'Users' },
    { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ],
  Admin: [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/dashboard/tests', icon: BookOpenCheck, label: 'Tests' },
    { href: '/dashboard/users', icon: Users, label: 'Users' },
    { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ],
  Educator: [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/dashboard/students', icon: GraduationCap, label: 'My Students' },
    { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ],
  Student: [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/dashboard/practice', icon: BookOpenCheck, label: 'Practice' },
    { href: '/dashboard/mock-exam', icon: NotebookPen, label: 'Mock Exam' },
    { href: '/dashboard/results', icon: LayoutDashboard, label: 'Results' },
    { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ],
};

const roleIcons: Record<UserRole, React.ReactNode> = {
    'Super Admin': <Shield className="size-3.5" />,
    'Admin': <Shield className="size-3.5" />,
    'Educator': <Briefcase className="size-3.5" />,
    'Student': <GraduationCap className="size-3.5" />,
}

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const router = useRouter();

  if (!user) return null;

  const handleLogout = () => {
    signOut();
    router.push('/');
  };

  const userNavItems = navItems[user.role] || [];

  return (
    <>
      <SidebarHeader>
        <Logo />
      </SidebarHeader>

      <SidebarContent className="p-2">
        <SidebarMenu>
          {userNavItems.map((item) => (
            <SidebarMenuItem key={item.href}>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith(item.href) && (item.href !== '/dashboard' || pathname === '/dashboard')}
                tooltip={item.label}
              >
                <Link href={item.href}>
                  <item.icon />
                  <span>{item.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter>
        <Separator className="my-2" />
        <div className="flex items-center gap-3 p-2">
          <Avatar className="h-9 w-9">
            <AvatarImage src={user.avatarUrl} alt={user.name} />
            <AvatarFallback>
              {user.name ? user.name.charAt(0).toUpperCase() : ''}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col overflow-hidden">
            <span className="truncate text-sm font-medium">{user.name}</span>
            <div className="flex items-center gap-1.5">
                {roleIcons[user.role]}
                <span className="truncate text-xs text-muted-foreground">{user.role}</span>
            </div>
          </div>
          <LogOut
            className="ml-auto h-5 w-5 shrink-0 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
            onClick={handleLogout}
            aria-label="Log out"
          />
        </div>
      </SidebarFooter>
    </>
  );
}
