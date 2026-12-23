import React, { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useYear, AVAILABLE_YEARS } from '../../context/YearContext';
import { useArea } from '../../context/AreaContext';
import { LayoutDashboard, ListTodo, LogOut, Upload, ChevronLeft, ChevronRight, Sun, Moon, MonitorPlay, MonitorOff, FileText, LifeBuoy, Key, Award, Calendar, CalendarDays, BarChart3, ShieldAlert, KanbanSquare, CheckSquare, Users, Lock, Brain, Network, Building2, Presentation, UserCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { ActivityFeed } from '../activity/ActivityFeed';
import { ChangePasswordModal } from '../../pages/ChangePasswordPage';
import { AreaSwitcher } from './AreaSwitcher';
import { UserAvatar } from '../common/UserAvatar';
import { ProfileModal } from '../common/ProfileModal';

export const Layout = () => {
    const { user, logout } = useAuth();
    const location = useLocation();
    const { theme, toggleTheme, isSidebarOpen, toggleSidebar, isPresentationMode, togglePresentationMode } = useTheme();
    const { year, setYear } = useYear();
    const { activeArea, isLoadingAreas } = useArea();
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [showProfileModal, setShowProfileModal] = useState(false);

    // Reset scroll on navigation
    React.useEffect(() => {
        const mainContent = document.getElementById('main-content');
        if (mainContent) {
            mainContent.scrollTop = 0;
            // Force a reflow by slightly changing a property if necessary, 
            // but usually resetting scrollTop is enough to trigger a recalculation
        }
    }, [location.pathname]);

    const navItems = [
        { label: 'Roadmap', path: '/', icon: ListTodo },
        { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { label: 'Impacto & Valor', path: '/initiative-value', icon: Award },
        { label: 'One Pager', path: '/one-pager', icon: FileText },
        { label: 'Kanban', path: '/kanban', icon: KanbanSquare },
        { label: 'Mi Planner', path: '/planner', icon: CheckSquare },
        { label: 'Capacity', path: '/capacity', icon: Users },
        { label: 'Timeline', path: '/timeline', icon: Calendar },
        { label: 'Calendario', path: '/calendar', icon: CalendarDays },
        { label: 'Comparativa', path: '/comparative', icon: BarChart3 },
        { label: 'Riesgos', path: '/risks', icon: ShieldAlert },
        { label: 'Presentaciones', path: '/presentations', icon: Presentation },
        { label: 'Soporte', path: '/support', icon: LifeBuoy },
    ].filter(item => {
        // If user has allowed_pages configured, ALWAYS respect it (even for admin)
        if (user?.allowed_pages && Array.isArray(user.allowed_pages)) {
            return user.allowed_pages.includes(item.path);
        }
        // If no allowed_pages are set (e.g., legacy users / null in DB):
        // Admin sees all main nav items by default
        if (user?.role === 'admin') return true;
        // Non-admin default fallback
        return ['/', '/dashboard', '/kanban', '/planner', '/capacity', '/one-pager', '/initiative-value', '/support', '/timeline', '/calendar', '/comparative', '/risks', '/presentations'].includes(item.path);
    });

    // ── AI pages: ONLY shown when explicitly granted in allowed_pages (or admin if no allowed_pages set)
    const AI_PAGES = [
        { label: '✨ Inteligencia IA', path: '/intelligence', icon: Brain },
        { label: '🗺️ Grafo Conocimiento', path: '/knowledge-graph', icon: Network },
    ];
    AI_PAGES.forEach(page => {
        // If user has allowed_pages configured, check it explicitly
        if (user?.allowed_pages && Array.isArray(user.allowed_pages)) {
            if (user.allowed_pages.includes(page.path)) navItems.push(page);
            return;
        }
        // If allowed_pages is not configured, admin sees them by default
        if (user?.role === 'admin') { navItems.push(page); return; }
    });

    if (user?.role === 'admin') {
        // Admin gets import implicitly if they have role admin, 
        // or we can also strictly check allowed_pages:
        navItems.push({ label: 'Import', path: '/import', icon: Upload });
        navItems.push({ label: 'Gestión de Áreas', path: '/areas', icon: Building2 as any });
    }

    // Restriction for Credentials: Only Cesar
    const email = user?.email?.toLowerCase();
    if (email === 'cesar@kof.com' || email === 'cesar') {
        navItems.push({ label: 'Credenciales', path: '/credentials', icon: Key as any });
    }

    return (
        <div className="flex h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans overflow-hidden transition-colors duration-200">
            {/* Sidebar - Hidden in Presentation Mode */}
            {!isPresentationMode && (
                <aside
                    className={clsx(
                        "bg-[var(--bg-sidebar)] border-r border-white/[0.06] shadow-xl flex flex-col transition-all duration-300 relative z-20",
                        isSidebarOpen ? "w-64" : "w-20"
                    )}
                >
                    {/* Toggle Button */}
                    <button
                        onClick={toggleSidebar}
                        className="absolute -right-3 top-10 bg-[#E10600] text-white p-1 rounded-full shadow-lg hover:bg-[#C50005] z-30 transition-transform hover:scale-110"
                    >
                        {isSidebarOpen ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
                    </button>
                    {/* Workspace Header / Area Switcher */}
                    <AreaSwitcher isSidebarOpen={isSidebarOpen} />

                    {/* Navigation - scrollable */}
                    <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto custom-scrollbar min-h-0">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = location.pathname === item.path;
                            return (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    title={!isSidebarOpen ? item.label : ''}
                                    className={clsx(
                                        'flex items-center rounded-lg text-sm font-medium transition-all duration-200',
                                        isSidebarOpen ? "px-4 py-2.5 space-x-3" : "justify-center py-2.5 px-2",
                                        isActive
                                            ? 'bg-gradient-to-r from-[#E10600] to-[#C50005] text-white shadow-md shadow-red-900/20'
                                            : 'text-[var(--text-sidebar-secondary)] hover:bg-white/[0.05] hover:text-[var(--text-sidebar-primary)]'
                                    )}
                                >
                                    <Icon size={20} className="flex-shrink-0" />
                                    {isSidebarOpen && <span>{item.label}</span>}
                                </Link>
                            );
                        })}
                    </nav>

                    {/* User Profile */}
                    <div className="p-4 border-t border-white/[0.06] bg-[var(--bg-sidebar)] flex-shrink-0">
                        <div
                            onClick={() => setShowProfileModal(true)}
                            className={clsx(
                                "flex items-center cursor-pointer p-1.5 -mx-1.5 rounded-xl hover:bg-white/[0.06] transition-colors group",
                                isSidebarOpen ? "pb-3" : "justify-center pb-2"
                            )}
                            title="Ver y editar perfil"
                        >
                            <UserAvatar
                                name={user?.name || user?.email}
                                imageUrl={user?.avatar_url}
                                size="md"
                            />
                            {isSidebarOpen && (
                                <div className="ml-3 overflow-hidden fade-in animate-in flex-1 min-w-0">
                                    <p className="text-sm font-medium text-[var(--text-sidebar-primary)] truncate" title={user?.name || user?.email}>
                                        {user?.name || user?.email}
                                    </p>
                                    <p className="text-xs text-[var(--text-sidebar-secondary)] capitalize flex items-center justify-between">
                                        <span>{user?.role}</span>
                                        <span className="text-[10px] text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity">Editar</span>
                                    </p>
                                </div>
                            )}
                        </div>
                        {/* Edit Profile */}
                        <button
                            onClick={() => setShowProfileModal(true)}
                            className={clsx(
                                "flex items-center text-sm text-[var(--text-sidebar-secondary)] hover:text-[var(--text-sidebar-primary)] rounded transition-colors hover:bg-white/[0.05] mb-1",
                                isSidebarOpen ? "w-full px-2 py-1.5 space-x-2" : "justify-center p-2"
                            )}
                            title="Editar perfil"
                        >
                            <UserCircle size={16} />
                            {isSidebarOpen && <span>Mi Perfil</span>}
                        </button>
                        {/* Change Password */}
                        <button
                            onClick={() => setShowChangePassword(true)}
                            className={clsx(
                                "flex items-center text-sm text-[var(--text-sidebar-secondary)] hover:text-[var(--text-sidebar-primary)] rounded transition-colors hover:bg-white/[0.05] mb-1",
                                isSidebarOpen ? "w-full px-2 py-1.5 space-x-2" : "justify-center p-2"
                            )}
                            title="Cambiar contraseña"
                        >
                            <Lock size={16} />
                            {isSidebarOpen && <span>Cambiar contraseña</span>}
                        </button>
                        {/* Logout */}
                        <button
                            onClick={logout}
                            className={clsx(
                                "flex items-center text-sm text-[var(--text-sidebar-secondary)] hover:text-[var(--text-sidebar-primary)] rounded transition-colors hover:bg-white/[0.05]",
                                isSidebarOpen ? "w-full px-2 py-1.5 space-x-2" : "justify-center p-2"
                            )}
                            title="Cerrar Sesión"
                        >
                            <LogOut size={16} />
                            {isSidebarOpen && <span>Salir</span>}
                        </button>
                    </div>
                </aside>
            )}

            {/* Change Password Modal */}
            {showChangePassword && (
                <ChangePasswordModal onClose={() => setShowChangePassword(false)} />
            )}

            {/* Profile Modal */}
            {showProfileModal && (
                <ProfileModal onClose={() => setShowProfileModal(false)} />
            )}

            {/* Main Content Area */}
            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-h-0 bg-[var(--bg-primary)]">
                {/* Top Controls Bar (Sticky) */}
                <header className="flex justify-between items-center px-4 py-3 border-b border-zinc-200/80 dark:border-white/[0.06] bg-white/80 dark:bg-[#0D1117]/80 backdrop-blur-sm z-10 flex-shrink-0">
                    <div className="flex items-center space-x-3">
                        <h2 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                            {location.pathname === '/' ? 'Roadmap de Iniciativas' :
                                location.pathname === '/dashboard' ? 'Dashboard Transformación' :
                                    location.pathname === '/one-pager' ? 'One Pager' :
                                        location.pathname === '/initiative-value' ? 'Impacto & Valor' :
                                            location.pathname === '/kanban' ? 'Tablero Kanban' :
                                                location.pathname === '/planner' ? 'Mi Planner' :
                                                    location.pathname === '/capacity' ? 'Capacity Planning' :
                                                        location.pathname === '/timeline' ? 'Timeline de Iniciativas' :
                                                            location.pathname === '/calendar' ? 'Calendario de Ejecución' :
                                                                location.pathname === '/comparative' ? 'Vista Comparativa' :
                                                                    location.pathname === '/risks' ? 'Riesgos & Blockers' :
                                                                        location.pathname === '/presentations' ? 'Presentaciones Ejecutivas' :
                                                                            location.pathname === '/support' ? 'Soporte y Mantenimiento' :
                                                                                location.pathname === '/credentials' ? 'Gestión de Credenciales' :
                                                                                    location.pathname === '/areas' ? 'Gestión de Áreas' :
                                                                                        location.pathname === '/intelligence' ? '✨ Inteligencia IA' :
                                                                                            location.pathname === '/knowledge-graph' ? '🗺️ Grafo de Conocimiento' : 'Importación'}
                        </h2>
                    </div>

                    <div className="flex items-center space-x-3">
                        {/* Global Year Selector */}
                        <div className="hidden md:flex items-center bg-[var(--bg-tertiary)] border border-[var(--border-color)] rounded-md px-2 py-1">
                            <span className="text-[10px] uppercase font-bold text-[var(--text-tertiary)] mr-2 tracking-wider">AÑO</span>
                            <select
                                value={year}
                                onChange={(e) => setYear(Number(e.target.value))}
                                className="bg-transparent text-sm font-bold text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                                {AVAILABLE_YEARS.map(y => (
                                    <option key={y} value={y} className="text-gray-900 bg-white dark:bg-zinc-800 dark:text-gray-100">
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="h-6 w-px bg-[var(--border-color)] mx-1"></div>

                        {/* Activity Feed */}
                        <ActivityFeed />

                        <div className="h-6 w-px bg-[var(--border-color)] mx-1"></div>

                        {/* Presentation Toggle */}
                        <button
                            onClick={togglePresentationMode}
                            className={clsx(
                                "flex items-center space-x-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 border",
                                isPresentationMode
                                    ? "bg-red-50 dark:bg-red-900/20 text-[#E10600] border-red-200 dark:border-red-800/40"
                                    : "bg-[var(--bg-tertiary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:bg-[var(--border-color)]"
                            )}
                            title={isPresentationMode ? "Salir Modo Presentación" : "Modo Presentación"}
                        >
                            {isPresentationMode ? <MonitorOff size={14} /> : <MonitorPlay size={14} />}
                            <span>{isPresentationMode ? "Salir" : "Presentar"}</span>
                        </button>

                        {/* Theme Toggle */}
                        <button
                            onClick={toggleTheme}
                            className="p-2 rounded-md bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border-color)] transition-colors border border-[var(--border-color)]"
                            title={theme === 'light' ? "Cambiar a Modo Oscuro" : "Cambiar a Modo Claro"}
                        >
                            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                        </button>

                        <div className="h-6 w-px bg-[var(--border-color)] mx-1"></div>

                        {/* User Profile Avatar in Header */}
                        <button
                            onClick={() => setShowProfileModal(true)}
                            className="flex items-center gap-2 p-0.5 rounded-full hover:ring-2 hover:ring-indigo-500/50 transition-all focus:outline-none"
                            title={`Mi Perfil (${user?.name || user?.email})`}
                        >
                            <UserAvatar
                                name={user?.name || user?.email}
                                imageUrl={user?.avatar_url}
                                size="sm"
                            />
                        </button>
                    </div>
                </header>

                {/* Page Content - Full Scrolling Area */}
                <div className="flex-1 relative overflow-hidden isolate">
                    <main id="main-content" className="absolute inset-0 overflow-y-scroll overflow-x-auto p-4 md:p-6 custom-scrollbar">
                        {isLoadingAreas ? (
                            <div className="flex items-center justify-center h-full">
                                <div className="flex flex-col items-center gap-3">
                                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#E10600]" />
                                    <p className="text-xs text-[var(--text-tertiary)]">Cargando espacio de trabajo...</p>
                                </div>
                            </div>
                        ) : (
                            <div key={`${year}-${activeArea?.id || 'global'}`} className="min-h-full w-full">
                                <Outlet />
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </div>
    );
};
