import React from 'react';
import { clsx } from 'clsx';

// ─── Base Shimmer Block ──────────────────────────────────────────────────────────

export const Skeleton: React.FC<{ className?: string; style?: React.CSSProperties }> = ({
    className = '',
    style,
}) => (
    <div
        aria-hidden="true"
        style={style}
        className={clsx('skeleton-shimmer rounded-md', className)}
    />
);

// ─── 1. Full App Shell Skeleton (Auth bootstrap) ─────────────────────────────────

export const AppShellSkeleton: React.FC = () => (
    <div className="flex h-screen bg-[var(--bg-primary)] overflow-hidden" aria-busy="true" aria-label="Cargando aplicación">
        {/* Sidebar placeholder */}
        <aside className="hidden md:flex w-64 bg-[var(--bg-sidebar)] border-r border-white/[0.06] flex-col p-4 shrink-0">
            <div className="h-20 flex items-center gap-3 pb-4 border-b border-white/[0.06]">
                <Skeleton className="w-10 h-10 rounded-xl opacity-30" />
                <div className="flex-1 space-y-2">
                    <Skeleton className="h-2.5 w-20 opacity-25" />
                    <Skeleton className="h-3.5 w-32 opacity-35" />
                </div>
            </div>
            <div className="flex-1 py-6 space-y-2">
                {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                        <Skeleton className="w-5 h-5 rounded opacity-25" />
                        <Skeleton className={clsx('h-3.5 opacity-25', i % 3 === 0 ? 'w-28' : i % 3 === 1 ? 'w-36' : 'w-24')} />
                    </div>
                ))}
            </div>
            <div className="pt-4 border-t border-white/[0.06] flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-full opacity-30" />
                <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-28 opacity-30" />
                    <Skeleton className="h-2.5 w-16 opacity-20" />
                </div>
            </div>
        </aside>

        {/* Main Shell */}
        <div className="flex-1 flex flex-col min-h-0">
            <header className="h-14 px-5 border-b border-zinc-200/80 dark:border-white/[0.06] bg-white/80 dark:bg-[#0D1117]/80 flex items-center justify-between shrink-0">
                <Skeleton className="h-4 w-44" />
                <div className="flex items-center gap-3">
                    <Skeleton className="h-8 w-24 rounded-md" />
                    <Skeleton className="h-8 w-8 rounded-md" />
                    <Skeleton className="h-8 w-24 rounded-md" />
                    <Skeleton className="h-8 w-8 rounded-full" />
                </div>
            </header>
            <div className="flex-1 p-4 md:p-6 overflow-hidden">
                <WorkspaceContentSkeleton />
            </div>
        </div>
    </div>
);

// ─── 2. Workspace Content Skeleton (Area switching / loading) ────────────────────

export const WorkspaceContentSkeleton: React.FC = () => (
    <div className="w-full px-2 space-y-5" aria-busy="true">
        <div className="flex items-center justify-between">
            <div className="space-y-2">
                <Skeleton className="h-6 w-56" />
                <Skeleton className="h-3.5 w-80" />
            </div>
            <Skeleton className="h-9 w-9 rounded-lg" />
        </div>
        <RoadmapKPIsSkeleton />
        <RoadmapSummarySkeleton />
        <RoadmapTableSkeleton />
    </div>
);

// ─── 3. Roadmap KPIs (7-card strip — exact h-[76px] match) ───────────────────────

export const RoadmapKPIsSkeleton: React.FC = () => (
    <div className="w-full overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide" aria-busy="true">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2 min-w-[760px] lg:min-w-0">
            {Array.from({ length: 7 }).map((_, i) => (
                <div
                    key={i}
                    className="relative overflow-hidden h-[76px] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] bg-white dark:bg-[#161B22] p-3 flex flex-col justify-between"
                >
                    <div className="absolute top-0 left-0 right-0 h-[2px] skeleton-shimmer rounded-none" />
                    <Skeleton className="h-2.5 w-20" />
                    <div className="flex items-end justify-between">
                        <Skeleton className="h-6 w-12 rounded" />
                        <Skeleton className="h-7 w-7 rounded-lg" />
                    </div>
                </div>
            ))}
        </div>
    </div>
);

// ─── 4. Roadmap Summary ("Iniciativas por Área" bar) ─────────────────────────────

export const RoadmapSummarySkeleton: React.FC = () => (
    <div className="bg-white dark:bg-[#1E2630] rounded-xl shadow-sm border border-zinc-200/80 dark:border-white/[0.07] mb-4 overflow-hidden" aria-busy="true">
        <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-2">
                <Skeleton className="w-6 h-6 rounded-md" />
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-4 w-14 rounded-full" />
            </div>
            <Skeleton className="h-4 w-16" />
        </div>
        <div className="px-4 pb-3 pt-2 border-t border-zinc-100 dark:border-white/[0.05] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#252E3B] border border-zinc-100 dark:border-white/[0.05]">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-4 w-6 rounded" />
                </div>
            ))}
        </div>
    </div>
);

// ─── 5. Roadmap Table Skeleton (Filters + Legend + Grid w/ Q1-Q4 weeks) ─────────

export const RoadmapTableSkeleton: React.FC = () => (
    <div className="flex flex-col space-y-3" aria-busy="true">
        {/* Filter bar */}
        <div className="bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-3 flex flex-wrap items-center gap-2.5">
            <Skeleton className="h-9 flex-1 min-w-[200px] rounded-lg" />
            {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-28 rounded-lg" />
            ))}
            <Skeleton className="h-9 w-36 rounded-lg ml-auto" />
        </div>

        {/* Legend bar */}
        <div className="flex justify-center gap-3 py-2 flex-wrap">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200/70 dark:border-white/[0.06] bg-white dark:bg-[#161B22]">
                    <Skeleton className="w-3 h-3 rounded-sm" />
                    <Skeleton className="h-3 w-20" />
                </div>
            ))}
        </div>

        {/* Info & Export row */}
        <div className="grid grid-cols-3 items-center px-2 pb-1">
            <Skeleton className="h-7 w-36 rounded-md" />
            <Skeleton className="h-4 w-48 place-self-center" />
            <Skeleton className="h-8 w-32 rounded-lg justify-self-end" />
        </div>

        {/* Table Skeleton */}
        <div className="border border-zinc-200/80 dark:border-white/[0.07] rounded-lg bg-white dark:bg-[#1E2630] overflow-hidden shadow-sm">
            {/* Header Strip */}
            <div className="h-[68px] bg-zinc-100 dark:bg-[#161B22] border-b border-zinc-200 dark:border-white/[0.07] flex items-center px-4 gap-4">
                <Skeleton className="h-4 w-56 shrink-0" />
                <Skeleton className="h-4 w-20 shrink-0" />
                <Skeleton className="h-4 w-24 shrink-0" />
                <Skeleton className="h-4 w-20 shrink-0" />
                <Skeleton className="h-4 w-16 shrink-0" />
                <div className="flex-1 grid grid-cols-4 gap-2 pl-2">
                    {['Q1', 'Q2', 'Q3', 'Q4'].map(q => (
                        <div key={q} className="space-y-1.5">
                            <Skeleton className="h-3.5 w-full" />
                            <div className="grid grid-cols-3 gap-1">
                                <Skeleton className="h-2.5 w-full" />
                                <Skeleton className="h-2.5 w-full" />
                                <Skeleton className="h-2.5 w-full" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Body Rows */}
            <div className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                {Array.from({ length: 8 }).map((_, rowIdx) => (
                    <div key={rowIdx} className="flex items-center px-4 py-3.5 gap-4">
                        <div className="w-56 shrink-0 space-y-1.5">
                            <Skeleton className={clsx('h-3.5', rowIdx % 2 === 0 ? 'w-48' : 'w-40')} />
                            <Skeleton className="h-2.5 w-24" />
                        </div>
                        <Skeleton className="h-3 w-20 shrink-0" />
                        <Skeleton className="h-5 w-24 rounded-md shrink-0" />
                        <Skeleton className="h-3 w-20 shrink-0" />
                        <Skeleton className="h-5 w-16 rounded-md shrink-0" />
                        {/* Weekly Timeline Bar Placeholders */}
                        <div className="flex-1 grid grid-cols-12 gap-1.5 items-center pl-2">
                            {Array.from({ length: 12 }).map((_, cIdx) => {
                                const isFilled = cIdx >= (rowIdx % 4) && cIdx <= (rowIdx % 4) + 4;
                                return (
                                    <Skeleton
                                        key={cIdx}
                                        className={clsx('h-6 rounded-sm', isFilled ? 'opacity-100' : 'opacity-25')}
                                    />
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

// ─── 6. Dashboard Bento Grid Skeleton ────────────────────────────────────────────

export const DashboardSkeleton: React.FC = () => (
    <div className="p-2 md:p-6 max-w-[1800px] mx-auto space-y-6" aria-busy="true">
        {/* Header */}
        <div className="flex justify-between items-center">
            <div className="space-y-2">
                <Skeleton className="h-7 w-64" />
                <Skeleton className="h-4 w-52" />
            </div>
            <Skeleton className="h-9 w-9 rounded-full" />
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-[#161B22] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-3.5 flex flex-wrap gap-3">
            <Skeleton className="h-9 w-52 rounded-lg" />
            <Skeleton className="h-9 w-44 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg ml-auto" />
        </div>

        {/* 12-Col Bento Grid */}
        <div className="grid grid-cols-12 gap-6">
            {/* Top KPIs row (col-span-12) */}
            <div className="col-span-12 grid grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-white dark:bg-[#161B22] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-5 space-y-3">
                        <div className="flex justify-between items-center">
                            <Skeleton className="h-3.5 w-28" />
                            <Skeleton className="h-9 w-9 rounded-lg" />
                        </div>
                        <Skeleton className="h-8 w-20" />
                        <Skeleton className="h-2.5 w-36" />
                    </div>
                ))}
            </div>

            {/* Value Chart (8 cols) + Complexity Donut (4 cols) */}
            <div className="col-span-12 lg:col-span-8 bg-white dark:bg-[#161B22] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-6 h-[320px] flex flex-col justify-between">
                <div className="flex justify-between items-center">
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                    </div>
                    <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="flex items-end gap-5 h-48 pt-4">
                    {[72, 92, 54, 38].map((h, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                            <Skeleton className="w-full rounded-t-lg" style={{ height: `${h}%` }} />
                            <Skeleton className="h-3 w-20" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="col-span-12 lg:col-span-4 bg-white dark:bg-[#161B22] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-6 h-[320px] flex flex-col justify-between items-center">
                <div className="w-full space-y-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="w-40 h-40 rounded-full" />
                <div className="flex gap-4">
                    <Skeleton className="h-3 w-14" />
                    <Skeleton className="h-3 w-14" />
                    <Skeleton className="h-3 w-14" />
                </div>
            </div>

            {/* Trends (8 cols) + Active Support (4 cols) */}
            <div className="col-span-12 lg:col-span-8 bg-white dark:bg-[#161B22] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-6 h-[340px] flex flex-col justify-between">
                <div className="flex justify-between items-center">
                    <Skeleton className="h-5 w-48" />
                    <div className="flex gap-3">
                        <Skeleton className="h-10 w-24 rounded-lg" />
                        <Skeleton className="h-10 w-24 rounded-lg" />
                    </div>
                </div>
                <div className="flex items-end gap-2.5 h-52">
                    {[20, 28, 34, 42, 55, 60, 68, 72, 80, 84, 90, 95].map((h, i) => (
                        <Skeleton key={i} className="flex-1 rounded-t-md" style={{ height: `${h}%` }} />
                    ))}
                </div>
            </div>

            <div className="col-span-12 lg:col-span-4 bg-white dark:bg-[#161B22] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-6 h-[340px]">
                <DashboardActiveSupportSkeleton />
            </div>
        </div>
    </div>
);

// ─── 7. Dashboard Active Support Widget Skeleton ─────────────────────────────────

export const DashboardActiveSupportSkeleton: React.FC = () => (
    <div className="flex flex-col h-full space-y-4" aria-busy="true">
        <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#111827]/50 border border-zinc-100 dark:border-white/[0.05] flex flex-col items-center gap-2">
            <Skeleton className="h-9 w-16" />
            <Skeleton className="h-3 w-24" />
        </div>
        <div className="space-y-2.5 flex-1">
            {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                        <Skeleton className="w-2 h-2 rounded-full" />
                        <Skeleton className={clsx('h-3.5', i % 2 === 0 ? 'w-32' : 'w-24')} />
                    </div>
                    <Skeleton className="h-5 w-8 rounded-full" />
                </div>
            ))}
        </div>
    </div>
);

// ─── 8. Impacto & Valor (5-Pillar 3+2 Bento Grid) Skeleton ───────────────────────

export const InitiativeValueSkeleton: React.FC = () => (
    <div className="flex-1 flex flex-col space-y-4" aria-busy="true">
        {/* Consolidated status bar */}
        <div className="bg-white dark:bg-[#1E2630] rounded-xl p-4 border border-zinc-200/80 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
                <Skeleton className="h-5 w-64" />
                <Skeleton className="h-3 w-96 max-w-full" />
            </div>
            <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-28 rounded-lg" />
                <Skeleton className="h-8 w-28 rounded-lg" />
                <Skeleton className="h-8 w-28 rounded-lg" />
                <Skeleton className="h-8 w-28 rounded-lg" />
            </div>
        </div>

        {/* 5-Pillar Bento Grid (3 top + 2 bottom) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-4">
            {[0, 1, 2, 3, 4].map(idx => (
                <div
                    key={idx}
                    className={clsx(
                        idx < 3 ? 'xl:col-span-2' : idx === 4 ? 'md:col-span-2 xl:col-span-3' : 'xl:col-span-3',
                        'bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-5 space-y-4 min-h-[300px]'
                    )}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <Skeleton className="w-9 h-9 rounded-lg" />
                            <Skeleton className="h-4 w-36" />
                        </div>
                        <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/40">
                        <div className="space-y-1.5">
                            <Skeleton className="h-2.5 w-20" />
                            <Skeleton className="h-6 w-16" />
                        </div>
                        <div className="space-y-1.5">
                            <Skeleton className="h-2.5 w-24" />
                            <Skeleton className="h-6 w-12" />
                        </div>
                    </div>
                    <div className="space-y-2.5">
                        {Array.from({ length: 3 }).map((_, b) => (
                            <div key={b} className="p-2.5 rounded-lg border border-zinc-100 dark:border-white/[0.05] space-y-1.5">
                                <Skeleton className="h-3 w-40" />
                                <Skeleton className="h-2.5 w-full" />
                                <Skeleton className="h-2.5 w-4/5" />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

// ─── 9. One Pager Editor Skeleton ────────────────────────────────────────────────

export const OnePagerSkeleton: React.FC = () => (
    <div className="flex-1 flex flex-col gap-4 min-h-0" aria-busy="true">
        <div className="flex-[3] grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[340px]">
            {[0, 1].map(i => (
                <div key={i} className="bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] flex flex-col overflow-hidden min-h-[340px]">
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-white/[0.06] flex items-center gap-2.5">
                        <Skeleton className="w-8 h-8 rounded-lg" />
                        <Skeleton className="h-4 w-44" />
                    </div>
                    <div className="p-4 space-y-3 flex-1">
                        <Skeleton className="h-8 w-full rounded-md opacity-60" />
                        <Skeleton className="h-3.5 w-11/12" />
                        <Skeleton className="h-3.5 w-4/5" />
                        <Skeleton className="h-3.5 w-5/6" />
                        <Skeleton className="h-3.5 w-2/3" />
                    </div>
                </div>
            ))}
        </div>
        <div className="flex-[2] min-h-[220px] bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-white/[0.06] flex items-center gap-2.5">
                <Skeleton className="w-7 h-7 rounded-lg" />
                <Skeleton className="h-4 w-36" />
            </div>
            <div className="p-4 space-y-2.5">
                <Skeleton className="h-8 w-full rounded-md opacity-60" />
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3.5 w-1/2" />
            </div>
        </div>
    </div>
);

// ─── 10. Kanban Board Skeleton ───────────────────────────────────────────────────

export const KanbanSkeleton: React.FC = () => (
    <div className="h-full flex flex-col bg-[var(--bg-primary)] p-4 overflow-hidden" aria-busy="true">
        <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-lg" />
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-3 w-52" />
                </div>
            </div>
            <Skeleton className="h-9 w-56 rounded-lg" />
        </div>
        <div className="flex-1 flex gap-4 overflow-x-auto pb-2">
            {[0, 1, 2, 3].map(col => (
                <div key={col} className="min-w-[280px] w-[280px] flex flex-col shrink-0">
                    <div className="p-3 rounded-t-lg border border-zinc-200/80 dark:border-white/[0.07] bg-zinc-100/80 dark:bg-[#161B22] flex justify-between items-center">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-5 w-7 rounded-full" />
                    </div>
                    <div className="flex-1 p-2.5 rounded-b-lg border-x border-b border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50/50 dark:bg-[#0D1520]/50 space-y-2.5">
                        {Array.from({ length: col === 1 ? 4 : 3 }).map((_, idx) => (
                            <div key={idx} className="p-3 rounded-lg bg-white dark:bg-[#161B22] border border-zinc-200/70 dark:border-white/[0.06] space-y-2.5">
                                <Skeleton className="h-4 w-11/12" />
                                <Skeleton className="h-3 w-3/5" />
                                <div className="flex justify-between items-center pt-1">
                                    <Skeleton className="h-3 w-20" />
                                    <Skeleton className="h-3 w-10" />
                                </div>
                                <Skeleton className="h-4 w-24 rounded" />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

// ─── 11. Capacity Planning Skeleton ──────────────────────────────────────────────

export const CapacitySkeleton: React.FC = () => (
    <div className="flex-1 flex flex-col overflow-hidden" aria-busy="true">
        {/* 3 Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {[0, 1, 2].map(i => (
                <div key={i} className="bg-white dark:bg-[#1A2332] p-4 rounded-xl border border-zinc-200/80 dark:border-white/[0.07] flex items-center gap-4">
                    <Skeleton className="w-12 h-12 rounded-lg" />
                    <div className="space-y-2">
                        <Skeleton className="h-3.5 w-36" />
                        <Skeleton className="h-7 w-12" />
                    </div>
                </div>
            ))}
        </div>
        {/* Developer Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-white dark:bg-[#1A2332] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] overflow-hidden">
                    <div className="p-5 border-b border-zinc-100 dark:border-white/[0.05] flex justify-between items-center">
                        <div className="flex items-center gap-3">
                            <Skeleton className="w-10 h-10 rounded-full" />
                            <div className="space-y-1.5">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="h-3 w-20" />
                            </div>
                        </div>
                        <Skeleton className="h-6 w-20 rounded-full" />
                    </div>
                    <div className="p-4 space-y-3">
                        {[0, 1].map(j => (
                            <div key={j} className="p-3 rounded-lg bg-zinc-50 dark:bg-[#0D1520] border border-zinc-100 dark:border-white/[0.05] space-y-2">
                                <div className="flex justify-between gap-2">
                                    <Skeleton className="h-3.5 w-44" />
                                    <Skeleton className="h-4 w-16 rounded" />
                                </div>
                                <div className="flex justify-between">
                                    <Skeleton className="h-3 w-24" />
                                    <Skeleton className="h-3 w-8" />
                                </div>
                                <Skeleton className="h-1.5 w-full rounded-full" />
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    </div>
);

// ─── 12. Timeline Gantt Skeleton ─────────────────────────────────────────────────

export const TimelineSkeleton: React.FC = () => (
    <div className="w-full px-4 space-y-4" aria-busy="true">
        <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-xl" />
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-3 w-36" />
                </div>
            </div>
            <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-36 rounded-md" />
                <Skeleton className="h-8 w-24 rounded-md" />
                <Skeleton className="h-8 w-16 rounded-md" />
            </div>
        </div>
        <div className="bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] overflow-hidden">
            {/* Months Header */}
            <div className="h-12 border-b border-zinc-200 dark:border-white/[0.07] flex items-center">
                <div className="w-64 shrink-0 px-4 border-r border-zinc-200 dark:border-white/[0.07]">
                    <Skeleton className="h-3 w-24" />
                </div>
                <div className="flex-1 grid grid-cols-12 gap-2 px-3">
                    {Array.from({ length: 12 }).map((_, i) => (
                        <Skeleton key={i} className="h-3.5 w-full" />
                    ))}
                </div>
            </div>
            {/* Gantt Rows */}
            <div className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="h-10 flex items-center">
                        <div className="w-64 shrink-0 px-4 border-r border-zinc-200 dark:border-white/[0.07]">
                            <Skeleton className={clsx('h-3.5', i % 2 === 0 ? 'w-44' : 'w-36')} />
                        </div>
                        <div className="flex-1 px-4 relative h-full flex items-center">
                            <Skeleton
                                className="h-5 rounded-md absolute"
                                style={{ left: `${(i * 7) % 45 + 4}%`, width: `${22 + (i % 4) * 10}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

// ─── 13. Comparative Page Skeleton ───────────────────────────────────────────────

export const ComparativeSkeleton: React.FC = () => (
    <div className="w-full px-4 space-y-6" aria-busy="true">
        <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
                <Skeleton className="w-12 h-12 rounded-2xl" />
                <div className="space-y-2">
                    <Skeleton className="h-6 w-44" />
                    <Skeleton className="h-3 w-36" />
                </div>
            </div>
            <Skeleton className="h-10 w-64 rounded-xl" />
        </div>
        <Skeleton className="h-20 w-full rounded-2xl" />
        {/* Area cards horizontal strip */}
        <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="w-48 shrink-0 p-4 rounded-2xl bg-white dark:bg-[#1E2630] border border-zinc-200/80 dark:border-white/[0.07] space-y-3">
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-7 w-16" />
                    <Skeleton className="h-1.5 w-full rounded-full" />
                    <Skeleton className="h-3 w-24" />
                </div>
            ))}
        </div>
        {/* Comparison table */}
        <div className="bg-white dark:bg-[#1E2630] rounded-2xl border border-zinc-200/80 dark:border-white/[0.07] overflow-hidden">
            <div className="h-12 bg-zinc-50 dark:bg-[#1A2332]/60 border-b border-zinc-200 dark:border-white/[0.07] px-4 flex items-center gap-6">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-20" />
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-white/[0.05]">
                {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="px-4 py-4 flex items-center gap-6">
                        <Skeleton className="h-4 w-4 rounded" />
                        <div className="w-52 space-y-1.5">
                            <Skeleton className="h-3.5 w-44" />
                            <Skeleton className="h-2.5 w-24" />
                        </div>
                        <Skeleton className="h-5 w-24 rounded-md" />
                        <Skeleton className="h-2.5 w-36 rounded-full" />
                        <Skeleton className="h-5 w-20 rounded-full" />
                        <Skeleton className="h-5 w-14 rounded" />
                        <Skeleton className="h-7 w-7 rounded-lg ml-auto" />
                    </div>
                ))}
            </div>
        </div>
    </div>
);

// ─── 14. Risks & Blockers Skeleton ───────────────────────────────────────────────

export const RisksSkeleton: React.FC = () => (
    <div className="w-full px-4 space-y-6" aria-busy="true">
        <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-xl" />
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-3 w-40" />
                </div>
            </div>
            <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map(i => (
                <div key={i} className="bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-3.5 space-y-2">
                    <Skeleton className="h-2.5 w-24" />
                    <Skeleton className="h-7 w-12" />
                </div>
            ))}
        </div>
        <div className="flex gap-3">
            <Skeleton className="h-8 w-40 rounded-md" />
            <Skeleton className="h-8 w-36 rounded-md" />
        </div>
        <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                        <Skeleton className="w-4 h-4 rounded-full" />
                        <Skeleton className="h-4 w-56" />
                        <Skeleton className="h-4 w-14 rounded" />
                        <Skeleton className="h-4 w-16 rounded" />
                    </div>
                    <Skeleton className="h-3 w-48" />
                    <Skeleton className="h-3 w-11/12" />
                    <Skeleton className="h-12 w-full rounded-md" />
                </div>
            ))}
        </div>
    </div>
);

// ─── 15. Dependency Map Skeleton ─────────────────────────────────────────────────

export const DependencyMapSkeleton: React.FC = () => (
    <div className="w-full px-4 space-y-4" aria-busy="true">
        <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-xl" />
                <div className="space-y-1.5">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-3 w-52" />
                </div>
            </div>
            <Skeleton className="h-9 w-40 rounded-lg" />
        </div>
        <div className="bg-white dark:bg-[#1E2630] rounded-xl border border-zinc-200/80 dark:border-white/[0.07] h-[500px] p-8 flex items-center justify-center relative overflow-hidden">
            <div className="grid grid-cols-3 gap-16 items-center">
                {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center gap-2">
                        <Skeleton className="w-12 h-12 rounded-full" />
                        <Skeleton className="h-2.5 w-24" />
                    </div>
                ))}
            </div>
        </div>
    </div>
);

// ─── 16. Support Column Cards Skeleton ───────────────────────────────────────────

export const SupportColumnSkeleton: React.FC = () => (
    <div className="space-y-3" aria-busy="true">
        {[0, 1, 2].map(i => (
            <div key={i} className="bg-white dark:bg-[#1E2630] p-4 rounded-lg border border-zinc-200/70 dark:border-white/[0.06] space-y-2.5">
                <Skeleton className="h-4 w-16 rounded" />
                <Skeleton className="h-4 w-4/5" />
                <div className="space-y-1.5 pt-1">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-28" />
                </div>
            </div>
        ))}
    </div>
);

// ─── 17. Intelligence Page Skeletons ─────────────────────────────────────────────

export const IntelligenceSummarySkeleton: React.FC = () => (
    <div className="space-y-4 py-2" aria-busy="true">
        <div className="p-3 rounded-lg border border-zinc-200/70 dark:border-white/[0.06] flex items-center gap-3">
            <Skeleton className="w-8 h-8 rounded-full" />
            <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-64" />
                <Skeleton className="h-3 w-24" />
            </div>
        </div>
        <div className="space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3.5 w-4/5" />
        </div>
        <Skeleton className="h-14 w-full rounded-lg" />
        <div className="space-y-2">
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
        </div>
    </div>
);

export const IntelligenceListSkeleton: React.FC = () => (
    <div className="space-y-2 p-2" aria-busy="true">
        {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="w-2.5 h-2.5 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                    <Skeleton className={clsx('h-3.5', i % 2 === 0 ? 'w-44' : 'w-36')} />
                    <Skeleton className="h-2.5 w-28" />
                </div>
            </div>
        ))}
    </div>
);

// ─── 18. Knowledge Graph Canvas Skeleton ─────────────────────────────────────────

export const KnowledgeGraphSkeleton: React.FC = () => (
    <div className="relative w-full" style={{ height: 'calc(100vh - 100px)' }} aria-busy="true">
        {/* Top floating controls */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl px-4 py-2.5 shadow-xl">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-6 w-32 rounded-lg" />
            <Skeleton className="h-6 w-20 rounded-lg" />
            <Skeleton className="h-6 w-20 rounded-lg" />
            <Skeleton className="h-6 w-20 rounded-lg" />
        </div>

        {/* Canvas */}
        <div className="w-full h-full bg-[#080B0F] rounded-xl border border-[var(--border-color)] flex items-center justify-center">
            <div className="grid grid-cols-4 gap-14 opacity-60">
                {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="flex flex-col items-center gap-2">
                        <Skeleton className={clsx('rounded-full', i % 3 === 0 ? 'w-12 h-12' : 'w-8 h-8')} />
                        <Skeleton className="h-2.5 w-20" />
                    </div>
                ))}
            </div>
        </div>

        {/* Bottom zoom dock */}
        <div className="absolute bottom-4 left-4 z-20 flex items-center gap-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl px-3 py-2 shadow-xl">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-5 w-32" />
        </div>
    </div>
);

// ─── 19. Presentations Skeletons ─────────────────────────────────────────────────

export const PresentationsFoldersSkeleton: React.FC = () => (
    <div className="flex flex-col gap-2 p-3" aria-busy="true">
        {[0, 1, 2, 3].map(i => (
            <div key={i} className="h-14 rounded-xl border border-zinc-100 dark:border-white/[0.05] px-3 flex items-center gap-3">
                <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
                <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-2.5 w-20" />
                </div>
            </div>
        ))}
    </div>
);

export const PresentationsFilesSkeleton: React.FC = () => (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4" aria-busy="true">
        {[0, 1, 2, 3].map(i => (
            <div key={i} className="rounded-2xl bg-white dark:bg-[#1a2332] border border-zinc-200/70 dark:border-white/[0.06] p-5 space-y-4">
                <div className="flex justify-between items-start">
                    <Skeleton className="w-12 h-12 rounded-xl" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="space-y-1.5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                </div>
                <div className="space-y-1.5">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-8 w-full rounded-xl" />
            </div>
        ))}
    </div>
);

// ─── 20. Admin Pages & Drawers Skeletons ─────────────────────────────────────────

export const AreasGridSkeleton: React.FC = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
        {[0, 1, 2].map(i => (
            <div key={i} className="bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                        <Skeleton className="w-10 h-10 rounded-lg" />
                        <div className="space-y-1.5">
                            <Skeleton className="h-4 w-36" />
                            <Skeleton className="h-3 w-16" />
                        </div>
                    </div>
                    <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="h-3 w-full" />
                <div className="flex justify-between pt-2 border-t border-[var(--border-color)]">
                    <Skeleton className="h-7 w-24 rounded-lg" />
                    <Skeleton className="h-7 w-20 rounded-lg" />
                </div>
            </div>
        ))}
    </div>
);

export const AdminTableRowsSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
    <>
        {Array.from({ length: rows }).map((_, i) => (
            <tr key={i}>
                <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                        <Skeleton className={clsx('h-4', i % 2 === 0 ? 'w-44' : 'w-36')} />
                    </div>
                </td>
                <td className="px-6 py-4">
                    <Skeleton className="h-6 w-20 rounded-full" />
                </td>
                <td className="px-6 py-4">
                    <div className="flex justify-end gap-2">
                        <Skeleton className="h-8 w-8 rounded-lg" />
                        <Skeleton className="h-8 w-8 rounded-lg" />
                    </div>
                </td>
            </tr>
        ))}
    </>
);

export const DrawerListSkeleton: React.FC<{ items?: number }> = ({ items = 4 }) => (
    <div className="space-y-3 p-3" aria-busy="true">
        {Array.from({ length: items }).map((_, i) => (
            <div key={i} className="flex items-start gap-3 p-2">
                <Skeleton className="w-7 h-7 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-2.5 w-16" />
                </div>
            </div>
        ))}
    </div>
);

export const AiInsightDrawerSkeleton: React.FC = () => (
    <div className="p-5 space-y-4" aria-busy="true">
        <div className="p-4 rounded-xl border border-zinc-200/20 dark:border-white/[0.06] flex items-center gap-4">
            <Skeleton className="w-11 h-11 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-28" />
            </div>
        </div>
        <div className="space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-11/12" />
            <Skeleton className="h-3.5 w-4/5" />
        </div>
        <div className="space-y-2.5 pt-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
        </div>
        <div className="space-y-2.5 pt-2">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
        </div>
    </div>
);
