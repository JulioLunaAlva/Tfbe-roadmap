import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ChevronDown, ChevronRight, Star, Trash2, Pencil, Flag, CheckCircle, Lightbulb, GripVertical, MessageCircle, FileDown, FileSpreadsheet, Zap, PauseCircle } from 'lucide-react';
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    verticalListSortingStrategy,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { clsx } from 'clsx';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useYear } from '../../context/YearContext';
import { useArea } from '../../context/AreaContext';
import { ProgressEditPopover } from './ProgressEditPopover';
import { BulkProgressEditPopover } from './BulkProgressEditPopover';
import { CreateInitiativeModal } from '../initiatives/CreateInitiativeModal';
import { EditInitiativeModal } from '../initiatives/EditInitiativeModal';
import { MilestoneContextMenu } from './MilestoneContextMenu';
import API_URL from '../../config/api';
import { RoadmapFilters } from './RoadmapFilters';
import { RoadmapLegend } from './RoadmapLegend';
import { TagsEditor } from './TagsEditor';
import { CommentsDrawer } from '../comments/CommentsDrawer';
import { RoadmapTableSkeleton } from '../common/SkeletonScreens';
import { CALENDAR_SCHEMA, flatWeeks, getCurrentWeekNumber } from '../../utils/calendarConstants';
import { exportRoadmapToExcel } from '../../utils/exportRoadmap';
import { useNavigate } from 'react-router-dom';

interface Initiative {
    id: string;
    name: string;
    area: string;
    phases: InitiativePhase[];
    is_top_priority: boolean;
    is_key_initiative?: boolean;
    champion: string;
    complexity: string;
    year: number;
    notes: string;
    transformation_lead?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    progress?: number;
    technologies?: string[];
    value?: string;
    developer_owner?: string[];
    tags?: string[];
}
interface InitiativePhase {
    id: string;
    phase_id: number;
    name: string;
    custom_order: number;
    is_active: boolean;
    progress?: number;
    notes?: string;
    technologies?: string[];
}
interface Progress {
    initiative_id: string;
    phase_id: number;
    week_number: number;
    progress_value: number;
    comment: string;
    year: number;
}

interface Milestone {
    id: string;
    initiative_id: string;
    type: 'flag' | 'star' | 'check' | 'hold';
    week_number: number;
}

const getProgressColor = (val: number) => {
    switch (val) {
        case 1: return 'bg-gray-300'; // En plan
        case 2: return 'bg-purple-500'; // Atraso / Redefinición Funcional
        case 3: return 'bg-green-500'; // Avance conforme plan
        case 4: return 'bg-red-600'; // Atraso
        default: return '';
    }
};

const getStatusName = (val: number) => {
    switch (val) {
        case 1: return 'En plan';
        case 2: return 'Atraso / Redefinición Funcional';
        case 3: return 'Avance conforme plan';
        case 4: return 'Atraso';
        default: return 'Sin estado';
    }
};

const getComplexityColor = (complexity?: string) => {
    const c = (complexity || '').toUpperCase();
    if (c === 'ALTA') return 'bg-[#FDECEC] text-[#991B1B] dark:bg-[#451e1e] dark:text-[#FCA5A5]';
    if (c === 'MEDIA') return 'bg-[#FFF4CC] text-[#854D0E] dark:bg-[#423618] dark:text-[#FCD34D]';
    return 'bg-[#E8F5E9] text-[#166534] dark:bg-[#163C28] dark:text-[#86EFAC]';
};

const PhaseProgressInput = ({
    value,
    disabled,
    onChangeValue,
    onFlush,
}: {
    value: number;
    disabled: boolean;
    onChangeValue: (val: number) => void;
    onFlush: (val: number) => void;
}) => {
    const [draft, setDraft] = useState<string>(String(value ?? 0));
    const isFocusedRef = useRef(false);

    useEffect(() => {
        if (!isFocusedRef.current) {
            setDraft(String(value ?? 0));
        }
    }, [value]);

    const parseAndClamp = (raw: string): number | null => {
        if (raw.trim() === '') return null;
        const n = Number(raw);
        if (Number.isNaN(n)) return null;
        return Math.max(0, Math.min(100, Math.round(n)));
    };

    return (
        <input
            type="number"
            min="0"
            max="100"
            className="w-12 text-center border border-[var(--border-color)] rounded text-[10px] p-0.5 focus:ring-1 focus:ring-indigo-500 bg-transparent text-[var(--text-primary)] font-mono tabular-nums"
            value={draft}
            onFocus={(e) => {
                isFocusedRef.current = true;
                e.currentTarget.select();
            }}
            onChange={(e) => {
                const raw = e.target.value;
                setDraft(raw);
                const parsed = parseAndClamp(raw);
                if (parsed !== null) {
                    onChangeValue(parsed);
                }
            }}
            onBlur={() => {
                isFocusedRef.current = false;
                const parsed = parseAndClamp(draft);
                const finalVal = parsed !== null ? parsed : (value ?? 0);
                setDraft(String(finalVal));
                onFlush(finalVal);
            }}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    e.currentTarget.blur();
                }
            }}
            disabled={disabled}
            readOnly={disabled}
        />
    );
};

const SortableInitiativeRow = ({
    initiative,
    idx,
    expanded,
    toggleExpand,
    user,
    isPresentationMode,
    setEditingInitiative,
    handleDeleteInitiative,
    handleOpenComments,
    flatWeeks,
    progressMap,
    selectedCells,
    highlightedStatus,
    handleContextMenu,
    handleCellMouseDown,
    handleCellMouseEnter,
    handleCellClick,
    handleDragOver,
    handleDrop,
    renderMilestone,
    currentWeekNumber,
    getStatusName,
    getProgressColor,
    handlePhaseProgressUpdate,
    flushPhaseProgressUpdate,
    CALENDAR_SCHEMA
}: any) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: initiative.id });
    
    const navigate = useNavigate();

    const style = {
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 50 : undefined,
        position: 'relative' as any,
    };

    return (
        <React.Fragment>
            <tr 
                ref={setNodeRef} 
                style={style} 
                {...attributes}
                className={clsx(
                "group border-b text-[var(--text-primary)] transition-colors",
                isDragging ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-[var(--bg-tertiary)] dark:hover:bg-[#2A3441]",
                idx % 2 === 0 ? "dark:bg-[#1E2630]" : "dark:bg-[#202A35]"
            )}>
                <td className={clsx(
                    "px-4 py-3 sticky left-0 z-30 border-r border-[var(--border-color)] shadow-sm transition-colors",
                    "bg-[var(--bg-secondary)] group-hover:bg-[var(--bg-tertiary)]",
                    idx % 2 === 0 ? "dark:bg-[#1E2630]" : "dark:bg-[#202A35]",
                    "dark:group-hover:bg-[#2A3441]",
                    isDragging && "bg-blue-50 dark:bg-blue-900/40"
                )}>
                    <div className="flex items-center justify-between group-hover:pr-2 transition-all">
                        <div className="flex items-center flex-1 min-w-0">
                            {(user?.role === 'admin' || user?.role === 'editor') && !isPresentationMode && (
                                <div {...listeners} className="mr-2 cursor-grab active:cursor-grabbing text-[var(--text-tertiary)] hover:text-[var(--text-primary)] p-1 rounded transition-colors hover:bg-white/10">
                                    <GripVertical size={16} />
                                </div>
                            )}
                            <button onClick={() => toggleExpand(initiative.id)} className="mr-2 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] flex-shrink-0">
                                {expanded[initiative.id] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </button>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center">
                                    <span className="text-sm font-extrabold text-[var(--text-primary)] line-clamp-2 text-wrap tracking-tight" title={initiative.name}>
                                        {initiative.name}
                                    </span>
                                    <div className="flex items-center ml-1 space-x-1 flex-shrink-0">
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); navigate(`/initiative-value?initiative_id=${initiative.id}`); }}
                                            className="text-indigo-500 hover:text-indigo-400 p-0.5 rounded-sm hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                                            title="Ver Pilares de Impacto y Valor"
                                        >
                                            <Zap size={14} className="fill-current" />
                                        </button>
                                        {initiative.is_top_priority && <span title="Top Priority"><Star className="text-yellow-400 fill-current" size={14} /></span>}
                                        {initiative.is_key_initiative && <span title="Iniciativa Clave"><Lightbulb className="text-amber-500 fill-current" size={14} /></span>}
                                    </div>
                                </div>
                                <div className="text-[10px] text-[var(--text-tertiary)] uppercase tracking-wider font-medium opacity-80">{initiative.area}</div>
                                {/* Tags */}
                                {(initiative.tags && initiative.tags.length > 0 || (user?.role === 'admin' || user?.role === 'editor') && !isPresentationMode) && (
                                    <div className="mt-0.5">
                                        <TagsEditor
                                            initiativeId={initiative.id}
                                            tags={initiative.tags || []}
                                            onTagsChanged={(_newTags) => {
                                                // Tags are persisted inline by TagsEditor via PATCH
                                            }}
                                            readOnly={!(user?.role === 'admin' || user?.role === 'editor') || isPresentationMode}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                        {(user?.role === 'admin' || user?.role === 'editor') && !isPresentationMode && (
                            <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2 bg-[var(--bg-secondary)]/80 backdrop-blur-sm rounded p-1 shadow-sm font-normal">
                                <button onClick={() => setEditingInitiative(initiative)} className="p-1 text-[var(--text-tertiary)] hover:text-blue-400 rounded" title="Editar Iniciativa"><Pencil size={12} /></button>
                                <button onClick={(e) => { e.stopPropagation(); if (typeof handleOpenComments === 'function') handleOpenComments(initiative.id, initiative.name); }} className="p-1 text-[var(--text-tertiary)] hover:text-indigo-400 rounded" title="Comentarios"><MessageCircle size={12} /></button>
                                <button onClick={() => handleDeleteInitiative(initiative.id, initiative.name)} className="p-1 text-[var(--text-tertiary)] hover:text-red-400 rounded" title="Eliminar Iniciativa"><Trash2 size={12} /></button>
                            </div>
                        )}
                    </div>
                </td>
                <td className="px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center truncate text-[var(--text-secondary)] dark:text-gray-200 font-medium" title={Array.isArray(initiative.developer_owner) ? initiative.developer_owner.join(', ') : initiative.developer_owner}>
                    {Array.isArray(initiative.developer_owner) ? (initiative.developer_owner.length > 0 ? initiative.developer_owner.join(', ') : '-') : (initiative.developer_owner || '-')}
                </td>
                <td className="px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center">
                    <span className={clsx(
                        "inline-block px-2 py-1 rounded-md text-[9px] font-semibold whitespace-nowrap",
                        (() => {
                            const v = initiative.value;
                            if (v === 'Estrategico Alto Valor') return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
                            if (v === 'Operational Value') return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
                            if (v === 'Mandatorio/Compliance') return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
                            if (v === 'Deferred/Not prioritized') return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
                            return 'bg-gray-50 text-gray-500 dark:bg-gray-800 dark:text-gray-400';
                        })()
                    )}>
                        {initiative.value || 'N/A'}
                    </span>
                </td>
                <td className="px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center truncate text-[var(--text-secondary)] dark:text-gray-200 font-medium" title={initiative.champion}>{initiative.champion}</td>
                <td className="px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center text-[var(--text-secondary)] dark:text-gray-200">
                    <div className="flex flex-col space-y-1">
                        {initiative.technologies?.map((t: string) => (
                            <span key={t} className="inline-block px-1.5 py-0.5 bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300 rounded text-[9px] truncate max-w-full">
                                {t}
                            </span>
                        ))}
                    </div>
                </td>
                <td className={clsx(
                    "px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center font-bold",
                    getComplexityColor(initiative.complexity)
                )}>
                    {initiative.complexity}
                </td>
                <td className={clsx(
                    "px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center font-semibold",
                    (() => {
                        const s = initiative.status;
                        if (s === 'Retrasado' || s === 'Cancelado') return 'bg-[#FCE8E6] text-[#9F1239] dark:bg-[#3F1515] dark:text-[#FDA4AF]';
                        if (s === 'En curso' || s === 'Avance conforme plan') return 'bg-[#DFF3EA] text-[#115E59] dark:bg-[#134E4A] dark:text-[#5EEAD4]';
                        if (s === 'En redefinición') return 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300';
                        if (s === 'Entregado') return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100';
                        if (s === 'Entregado con redefinición') return 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300';
                        if (s === 'Entregado con atraso') return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
                        if (s === 'On Hold' || s === 'En espera') return 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400';
                        if (s === 'Por Iniciar') return 'bg-slate-100 text-slate-600 dark:bg-slate-700/30 dark:text-slate-300';
                        return 'bg-[#F1F3F5] text-[#4B5563] dark:bg-[#27272A] dark:text-[#E5E7EB]';
                    })()
                )}>
                    {initiative.status === 'En espera' ? 'On Hold' : initiative.status || 'Sin Estatus'}
                </td>
                <td className="px-2 py-2 text-[9px] border-r border-[var(--border-color)] whitespace-normal break-words text-[var(--text-secondary)] dark:text-gray-300" title={initiative.notes}>{initiative.notes}</td>
                <td className="px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center truncate text-[var(--text-secondary)] dark:text-gray-200 font-medium" title={initiative.transformation_lead}>
                    {initiative.transformation_lead}
                </td>
                <td className="px-2 py-2 text-[10px] border-r border-[var(--border-color)] text-center font-bold bg-[var(--bg-tertiary)] dark:bg-transparent">
                    <div className="flex items-center space-x-1 justify-center">
                        <div className="w-12 h-2 bg-[var(--border-color)] rounded-full overflow-hidden">
                            <div className={`h-full ${(initiative.progress || 0) >= 100 ? 'bg-[#2ECC71]' : 'bg-[#FACC15]'}`} style={{ width: `${initiative.progress || 0}%` }} />
                        </div>
                        <span className="text-[9px] text-[var(--text-tertiary)] dark:text-white font-bold">{initiative.progress || 0}%</span>
                    </div>
                </td>
                <td className="px-2 py-2 text-[9px] border-r border-[var(--border-color)] text-center bg-[var(--bg-tertiary)] text-[var(--text-tertiary)] dark:bg-transparent dark:text-gray-300 font-medium">{initiative.start_date ? new Date(initiative.start_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}</td>
                <td className="px-2 py-2 text-[9px] border-r border-[var(--border-color)] text-center bg-[var(--bg-tertiary)] text-[var(--text-tertiary)] dark:bg-transparent dark:text-gray-300 font-medium">{initiative.end_date ? new Date(initiative.end_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}</td>
                {flatWeeks.map((w: number) => {
                    let isMonthEnd = false;
                    let accumulateWeeks = 0;
                    for (const q of CALENDAR_SCHEMA) {
                        for (const m of q.months) {
                            if (w === accumulateWeeks + m.weeks.length) isMonthEnd = true;
                            accumulateWeeks += m.weeks.length;
                        }
                    }
                    const key = `${initiative.id}-0-${w}`;
                    const prog = progressMap[key];
                    const progressColor = prog ? getProgressColor(prog.progress_value) : '';
                    const isSelected = selectedCells.some((c: any) => c.initiativeId === initiative.id && c.phaseId === 0 && c.week === w);
                    const isDimmed = highlightedStatus !== null && prog?.progress_value !== highlightedStatus;

                    return (
                        <td
                            key={w}
                            className={clsx(
                                "px-0 py-0 relative h-auto min-h-[3.5rem] transition-all duration-300 cursor-pointer",
                                isDimmed ? "opacity-20 hover:opacity-100" : "hover:bg-[var(--item-hover)] dark:hover:bg-[#374151]",
                                "border-b border-[var(--border-color)]",
                                progressColor,
                                isSelected ? "after:absolute after:inset-0 after:bg-blue-500/20 after:border-2 after:border-blue-500 after:z-20" : "",
                                [13, 26, 39, 52].includes(w)
                                    ? "border-r-[2px] border-r-[rgba(220,38,38,0.85)] shadow-[1px_0_4px_-1px_rgba(220,38,38,0.3)]"
                                    : isMonthEnd
                                        ? "border-r border-r-[var(--border-color)] dark:border-r-gray-700" 
                                        : "border-r border-[var(--border-color)]",
                                w === currentWeekNumber ? "!border-l-[2px] !border-l-[#4ADE80] bg-gradient-to-r from-[rgba(34,197,94,0.15)] to-transparent dark:from-[rgba(74,222,128,0.1)] dark:to-transparent shadow-[inset_1px_0_0_0_rgba(74,222,128,0.2)]" : ""
                            )}
                            onContextMenu={(e) => handleContextMenu(e, initiative.id, w)}
                            onMouseDown={(e) => handleCellMouseDown(e, initiative.id, 0, w)}
                            onMouseEnter={() => handleCellMouseEnter(initiative.id, 0, w)}
                            onClick={(e) => { if (user?.role === 'viewer') return; handleCellClick(e, initiative.id, 0, w); }}
                            onDragOver={(e) => handleDragOver(e, initiative.id)}
                            onDrop={(e) => handleDrop(e, initiative.id, w)}
                            title={`Semana ${w} - ${getStatusName(prog?.progress_value || 0)}${prog?.comment ? `\n\nComentario:\n${prog.comment}` : ''}`}
                        >
                            {!expanded[initiative.id] && <div className="absolute inset-x-0 bottom-0 h-1 bg-[var(--bg-secondary)] opacity-50"></div>}
                            {renderMilestone(initiative.id, w)}
                        </td>
                    )
                })}
            </tr>
            {expanded[initiative.id] && initiative.phases?.map((phase: any) => (
                phase.is_active && (
                    <tr key={phase.id} className="bg-[var(--bg-tertiary)] dark:bg-[#111827]">
                        <td className={clsx(
                            "px-4 py-1.5 sticky left-0 z-10 pl-10 text-[11px] font-medium text-[var(--text-secondary)] border-r border-[var(--border-color)] shadow-sm",
                            "bg-[var(--bg-tertiary)] dark:bg-[#111827]"
                        )}>{phase.name}</td>
                        <td colSpan={3} className="bg-[var(--bg-tertiary)] dark:bg-[#111827] border-r border-[var(--border-color)]"></td>
                        <td className="px-2 py-1 border-r border-[var(--border-color)] bg-[var(--bg-tertiary)] dark:bg-[#111827] relative group/note">
                            <div className="flex items-start">
                                <textarea
                                    className="w-full text-[10px] border-[var(--border-color)] rounded p-0.5 focus:ring-1 focus:ring-indigo-500 bg-transparent text-[var(--text-primary)] min-h-[32px] resize-y scrollbar-hide"
                                    placeholder="..."
                                    defaultValue={phase.notes || ''}
                                    id={`note-${phase.id}`}
                                    rows={1}
                                    onInput={(e) => { e.currentTarget.style.height = 'auto'; e.currentTarget.style.height = e.currentTarget.scrollHeight + 'px'; }}
                                    disabled={user?.role === 'viewer'}
                                    readOnly={user?.role === 'viewer'}
                                />
                                {user?.role !== 'viewer' && (
                                    <button onClick={() => { const input = document.getElementById(`note-${phase.id}`) as HTMLTextAreaElement; if (input) handlePhaseProgressUpdate(initiative.id, phase.id, phase.phase_id, undefined, input.value); }} className="ml-1 text-indigo-600 hover:text-indigo-800 p-1 rounded hover:bg-indigo-50 mt-0.5" title="Guardar Nota"><Pencil size={10} /></button>
                                )}
                            </div>
                        </td>
                        <td className="bg-[var(--bg-tertiary)] dark:bg-[#111827] border-r border-[var(--border-color)]"></td>
                        <td className="px-2 py-1 text-[10px] border-r border-[var(--border-color)] text-center font-bold bg-[var(--bg-tertiary)] dark:bg-[#111827]">
                            <PhaseProgressInput
                                value={phase.progress || 0}
                                disabled={user?.role === 'viewer'}
                                onChangeValue={(clamped) => handlePhaseProgressUpdate(initiative.id, phase.id, phase.phase_id, clamped)}
                                onFlush={(clamped) => flushPhaseProgressUpdate(initiative.id, phase.id, phase.phase_id, clamped)}
                            />
                            <span className="ml-0.5">%</span>
                        </td>
                        <td colSpan={5} className="bg-[var(--bg-tertiary)] dark:bg-[#111827] border-r border-[var(--border-color)]"></td>
                        {flatWeeks.map((w: number) => {
                            const key = `${initiative.id}-${phase.phase_id}-${w}`;
                            const prog = progressMap[key];
                            const val = prog?.progress_value || 0;
                            let isMonthEnd = false;
                            let accumulateWeeks = 0;
                            for (const q of CALENDAR_SCHEMA) {
                                for (const m of q.months) {
                                    if (w === accumulateWeeks + m.weeks.length) isMonthEnd = true;
                                    accumulateWeeks += m.weeks.length;
                                }
                            }
                            const isSelected = selectedCells.some((c: any) => c.initiativeId === initiative.id && c.phaseId === phase.phase_id && c.week === w);
                            const isDimmed = highlightedStatus !== null && val !== highlightedStatus;

                            return (
                                <td
                                    key={w}
                                    onMouseDown={(e) => handleCellMouseDown(e, initiative.id, phase.phase_id, w)}
                                    onMouseEnter={() => handleCellMouseEnter(initiative.id, phase.phase_id, w)}
                                    onClick={(e) => handleCellClick(e, initiative.id, phase.phase_id, w)}
                                    className={clsx(
                                        "border-b border-[var(--border-color)] h-auto min-h-[3rem] cursor-pointer transition-all duration-300 relative",
                                        isDimmed ? "opacity-20 hover:opacity-100" : "hover:opacity-80",
                                        getProgressColor(val),
                                        isSelected ? "after:absolute after:inset-0 after:bg-blue-500/20 after:border-2 after:border-blue-500 after:z-20" : "",
                                        [13, 26, 39, 52].includes(w)
                                            ? "border-r-[2px] border-r-[rgba(220,38,38,0.85)] shadow-[1px_0_4px_-1px_rgba(220,38,38,0.3)]"
                                            : isMonthEnd
                                                ? "border-r border-r-[var(--border-color)] dark:border-r-gray-700"
                                                : "border-r border-[var(--border-color)]",
                                        w === currentWeekNumber ? "!border-l-[2px] !border-l-[#4ADE80] bg-gradient-to-r from-[rgba(34,197,94,0.15)] to-transparent dark:from-[rgba(74,222,128,0.1)] dark:to-transparent shadow-[inset_1px_0_0_0_rgba(74,222,128,0.2)]" : ""
                                    )}
                                    title={`Semana ${w} - ${getStatusName(prog?.progress_value || 0)}${prog?.comment ? `\n\nComentario:\n${prog.comment}` : ''}`}
                                ></td>
                            );
                        })}
                    </tr>
                )
            ))}
        </React.Fragment>
    );
};

export const RoadmapTable = ({ onDataChange }: { onDataChange?: () => void }) => {
    const { user, token } = useAuth();
    const { isPresentationMode } = useTheme();
    const [initiatives, setInitiatives] = useState<Initiative[]>([]);
    const [progressMap, setProgressMap] = useState<Record<string, Progress>>({});
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const { year } = useYear();
    const { areaQueryParam, activeArea } = useArea();
    const [loading, setLoading] = useState(true);

    // Milestones State
    const [milestones, setMilestones] = useState<Record<string, Milestone[]>>({});

    // Context Menu State
    const [contextMenu, setContextMenu] = useState<{
        x: number;
        y: number;
        initiativeId: string;
        week: number;
        existingId?: string;
    } | null>(null);

    // Create Modal state
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

    // Edit Modal State
    const [editingInitiative, setEditingInitiative] = useState<Initiative | null>(null);

    // Editing State (Cells)
    const [editingCell, setEditingCell] = useState<{
        initiativeId: string;
        phaseId: number;
        week: number;
        target: EventTarget & HTMLElement;
    } | null>(null);

    // Multi-select State
    const [isSelecting, setIsSelecting] = useState(false);
    const [selectionStart, setSelectionStart] = useState<{ initiativeId: string, phaseId: number, week: number } | null>(null);
    const [selectedCells, setSelectedCells] = useState<{ initiativeId: string, phaseId: number, week: number }[]>([]);
    const [multiEditPopover, setMultiEditPopover] = useState<{ x: number, y: number, initiativeId: string, phaseId: number, weeks: number[] } | null>(null);

    // Drag and Drop Milestones State
    const [draggedMilestone, setDraggedMilestone] = useState<Milestone | null>(null);

    // Legend Highlighting
    const [highlightedStatus, setHighlightedStatus] = useState<number | null>(null);

    // Comments Drawer State
    const [commentsDrawer, setCommentsDrawer] = useState<{ isOpen: boolean; initiativeId: string; initiativeName: string }>({ isOpen: false, initiativeId: '', initiativeName: '' });

    const handleOpenComments = (initId: string, initName: string) => {
        setCommentsDrawer({ isOpen: true, initiativeId: initId, initiativeName: initName });
    };

    const fetchInitiatives = async () => {
        try {
            const res = await fetch(`${API_URL}/api/initiatives?year=${year}${areaQueryParam}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json();
            setInitiatives(Array.isArray(data) ? data : []);
        } catch (e) {
            console.error(e);
            setInitiatives([]);
        }
    };

    // Single parallel batch load: Initiatives + Milestones + Weekly Progress (3 requests total instead of 115+)
    useEffect(() => {
        let cancelled = false;
        const load = async () => {
            setLoading(true);
            setInitiatives([]);
            setMilestones({});
            setProgressMap({});
            try {
                const headers = { Authorization: `Bearer ${token}` };
                const [initsRes, msRes, progRes] = await Promise.all([
                    fetch(`${API_URL}/api/initiatives?year=${year}${areaQueryParam}`, { headers }),
                    fetch(`${API_URL}/api/milestones?year=${year}${areaQueryParam}`, { headers }),
                    fetch(`${API_URL}/api/progress?year=${year}${areaQueryParam}`, { headers }),
                ]);

                const [initsData, msData, progData] = await Promise.all([
                    initsRes.ok ? initsRes.json() : [],
                    msRes.ok ? msRes.json() : [],
                    progRes.ok ? progRes.json() : [],
                ]);

                if (cancelled) return;

                setInitiatives(Array.isArray(initsData) ? initsData : []);

                const msMap: Record<string, Milestone[]> = {};
                if (Array.isArray(msData)) {
                    for (const m of msData) {
                        if (!msMap[m.initiative_id]) msMap[m.initiative_id] = [];
                        msMap[m.initiative_id].push(m);
                    }
                }
                setMilestones(msMap);

                const allP: Record<string, Progress> = {};
                if (Array.isArray(progData)) {
                    for (const p of progData) {
                        const key = `${p.initiative_id}-${p.phase_id === null ? 0 : p.phase_id}-${p.week_number}`;
                        allP[key] = p;
                    }
                }
                setProgressMap(allP);
            } catch (e) {
                console.error(e);
                if (!cancelled) {
                    setInitiatives([]);
                    setMilestones({});
                    setProgressMap({});
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        if (token) load();
        return () => { cancelled = true; };
    }, [token, year, areaQueryParam, activeArea?.id]);


    const handleContextMenu = (e: React.MouseEvent, initId: string, week: number) => {
        e.preventDefault();
        const existingList = milestones[initId]?.filter(m => m.week_number === week) || [];
        setContextMenu({
            x: e.clientX,
            y: e.clientY,
            initiativeId: initId,
            week,
            existingId: existingList.length > 0 ? existingList[existingList.length - 1].id : undefined
        });
    };

    const handleAddMilestone = async (type: string) => {
        if (!contextMenu) return;
        const { initiativeId, week } = contextMenu;
        try {
            const res = await fetch(`${API_URL}/api/milestones`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({
                    initiative_id: initiativeId,
                    type,
                    year,
                    week_number: week,
                    description: 'Hito manual'
                })
            });
            if (res.ok) {
                const newM = await res.json();
                setMilestones(prev => ({
                    ...prev,
                    [initiativeId]: [...(prev[initiativeId] || []), newM]
                }));
            }
        } catch (e) { console.error(e); }
        setContextMenu(null);
    };

    const handleDeleteInitiative = async (id: string, name?: string) => {
        if (!confirm(`¿Estás seguro de eliminar la iniciativa "${name || 'seleccionada'}"?`)) return;
        try {
            await fetch(`${API_URL}/api/initiatives/${id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });
            setInitiatives(prev => prev.filter(i => i.id !== id));
            await fetchInitiatives();
            onDataChange?.();
        } catch (e) { console.error(e); }
    };

    const handleDeleteMilestone = async () => {
        if (!contextMenu?.existingId) return;
        try {
            await fetch(`${API_URL}/api/milestones/${contextMenu.existingId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
            });
            setMilestones(prev => ({
                ...prev,
                [contextMenu.initiativeId]: prev[contextMenu.initiativeId].filter(m => m.id !== contextMenu.existingId)
            }));
        } catch (e) { console.error(e); }
        setContextMenu(null);
    }

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, ms: Milestone) => {
        if (user?.role === 'viewer') return;
        setDraggedMilestone(ms);

        // Required for Firefox to start dragging a non-text element natively
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', ms.id);
        }

        // Optional: Make it look transparent while dragging
        requestAnimationFrame(() => {
            if (e.target instanceof HTMLElement) {
                e.target.style.opacity = '0.5';
            }
        });
    };

    const handleDragOver = (e: React.DragEvent<HTMLTableCellElement>, initId: string) => {
        e.preventDefault(); // Necessary to allow dropping
        // Optionally detect if we are over a valid cell (same initiative)
        if (draggedMilestone && draggedMilestone.initiative_id === initId) {
            e.dataTransfer.dropEffect = 'move';
        } else {
            e.dataTransfer.dropEffect = 'none';
        }
    };

    const handleDrop = async (e: React.DragEvent<HTMLTableCellElement>, initId: string, newWeek: number) => {
        e.preventDefault();
        if (!draggedMilestone || draggedMilestone.initiative_id !== initId || draggedMilestone.week_number === newWeek) {
            setDraggedMilestone(null);
            return;
        }

        const msToMove = draggedMilestone;
        setDraggedMilestone(null);

        // Optimistic update
        setMilestones(prev => {
            const initMilestones = prev[initId] || [];
            return {
                ...prev,
                [initId]: initMilestones.map(m => m.id === msToMove.id ? { ...m, week_number: newWeek } : m)
            };
        });

        // API Call
        try {
            const res = await fetch(`${API_URL}/api/milestones/${msToMove.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ week_number: newWeek })
            });

            if (!res.ok) {
                throw new Error('Failed to move milestone');
            }
        } catch (e) {
            console.error(e);
            // Revert optimistic update
            setMilestones(prev => {
                const initMilestones = prev[initId] || [];
                return {
                    ...prev,
                    [initId]: initMilestones.map(m => m.id === msToMove.id ? { ...m, week_number: msToMove.week_number } : m)
                };
            });
        }
    };

    const renderMilestone = (initId: string, week: number) => {
        const msList = milestones[initId]?.filter(m => m.week_number === week) || [];
        if (msList.length === 0) return null;

        const getIcon = (ms: Milestone) => {
            if (ms.type === 'flag') return <Flag size={12} className="text-gray-600 fill-current pointer-events-none" />;
            if (ms.type === 'star') return <Star size={12} className="text-yellow-500 fill-current pointer-events-none" />;
            if (ms.type === 'check') return <CheckCircle size={12} className="text-green-600 pointer-events-none" />;
            if (ms.type === 'hold') return <PauseCircle size={12} className="text-yellow-500 pointer-events-none" />;
            return null;
        };

        const renderSingleMs = (ms: Milestone, position: 'top' | 'bottom' | 'center') => {
            const posClass = position === 'top'
                ? 'top-1'
                : position === 'bottom'
                    ? 'bottom-1'
                    : 'inset-0 flex items-center justify-center';

            return (
                <div
                    key={ms.id}
                    className={clsx(
                        "absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none",
                        position !== 'center' ? posClass : posClass
                    )}
                    style={position === 'center' ? {} : { position: 'absolute', left: '50%', transform: 'translateX(-50%)' }}
                >
                    <div
                        className={clsx(
                            "bg-white/90 rounded-full p-0.5 shadow-sm transition-transform cursor-grab active:cursor-grabbing hover:scale-110 pointer-events-auto",
                            draggedMilestone?.id === ms.id ? "opacity-50" : "opacity-100"
                        )}
                        draggable={user?.role !== 'viewer'}
                        onMouseDown={(e) => { e.stopPropagation(); }}
                        onDragStart={(e) => { e.stopPropagation(); handleDragStart(e, ms); }}
                    >
                        {getIcon(ms)}
                    </div>
                </div>
            );
        };

        if (msList.length === 1) {
            return (
                <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                    <div
                        className={clsx(
                            "bg-white/90 rounded-full p-0.5 shadow-sm transition-transform cursor-grab active:cursor-grabbing hover:scale-110 pointer-events-auto",
                            draggedMilestone?.id === msList[0].id ? "opacity-50" : "opacity-100"
                        )}
                        draggable={user?.role !== 'viewer'}
                        onMouseDown={(e) => { e.stopPropagation(); }}
                        onDragStart={(e) => { e.stopPropagation(); handleDragStart(e, msList[0]); }}
                    >
                        {getIcon(msList[0])}
                    </div>
                </div>
            );
        }

        // 2 milestones: one on top, one on bottom
        return (
            <>
                {renderSingleMs(msList[0], 'top')}
                {renderSingleMs(msList[1], 'bottom')}
            </>
        );
    };

    const toggleExpand = (id: string) => {
        setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
    };

    // --- Multi-Select Handlers --- //
    const handleCellMouseDown = (e: React.MouseEvent<HTMLTableCellElement>, initId: string, phaseId: number, week: number) => {
        // Only trigger on left click (button 0)
        if (user?.role === 'viewer' || e.button !== 0) return;
        setIsSelecting(true);
        setSelectionStart({ initiativeId: initId, phaseId, week });
        setSelectedCells([{ initiativeId: initId, phaseId, week }]);
        setMultiEditPopover(null);
    };

    const handleCellMouseEnter = (initId: string, phaseId: number, week: number) => {
        if (!isSelecting || !selectionStart) return;
        // Only allow selection within the same row (initiative and phase)
        if (selectionStart.initiativeId !== initId || selectionStart.phaseId !== phaseId) return;

        const startWeek = Math.min(selectionStart.week, week);
        const endWeek = Math.max(selectionStart.week, week);

        const newSelection = [];
        for (let w = startWeek; w <= endWeek; w++) {
            newSelection.push({ initiativeId: initId, phaseId, week: w });
        }
        setSelectedCells(newSelection);
    };

    // Define mouseup globally so dragging outside the table stops selection
    useEffect(() => {
        if (!isSelecting) return;
        const handleGlobalMouseUp = (e: MouseEvent) => {
            setIsSelecting(false);
            if (selectedCells.length > 1) {
                // Determine popover position based on the last selected cell
                setMultiEditPopover({
                    x: e.clientX,
                    y: e.clientY,
                    initiativeId: selectedCells[0].initiativeId,
                    phaseId: selectedCells[0].phaseId,
                    weeks: selectedCells.map(c => c.week).sort((a, b) => a - b)
                });
            } else if (selectedCells.length === 1 && selectionStart) {
                // If only 1 cell selected and it's a simple click, open regular edit popover
                // Assuming target needs to be mocked or retrieved. This happens inline for regular cell clicks anyway.
            }
            // Cannot clear selectedCells yet if we want to show them as highlighted when popover is open
        };
        document.addEventListener('mouseup', handleGlobalMouseUp);
        return () => document.removeEventListener('mouseup', handleGlobalMouseUp);
    }, [isSelecting, selectedCells, selectionStart]);

    const handleCellClick = (e: React.MouseEvent<HTMLTableCellElement>, initId: string, phaseId: number, week: number) => {
        if (user?.role === 'viewer') return;
        // If we are showing multi-select popover, do nothing on click
        if (selectedCells.length > 1) return;

        setEditingCell({
            initiativeId: initId,
            phaseId,
            week,
            target: e.currentTarget
        });
        setSelectedCells([]);
    };

    const currentWeekNumber = useMemo(
        () => (year === new Date().getFullYear() ? getCurrentWeekNumber() : -1),
        [year]
    );
    const todayFormatted = useMemo(() => new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }), []);

    // Subtle inline toast for save feedback/errors (replaces jarring alert popups)
    const [saveToast, setSaveToast] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
    const toastTimerRef = useRef<number | null>(null);
    const showToast = useCallback((type: 'error' | 'success', text: string) => {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        setSaveToast({ type, text });
        toastTimerRef.current = window.setTimeout(() => setSaveToast(null), 3500);
    }, []);

    // Debounced, version-safe phase progress persistence (prevents race conditions & request storms)
    const phaseTimersRef = useRef<Record<string, number>>({});
    const phaseVersionsRef = useRef<Record<string, number>>({});
    const kpiRefreshTimerRef = useRef<number | null>(null);

    const scheduleKpiRefresh = useCallback(() => {
        if (!onDataChange) return;
        if (kpiRefreshTimerRef.current) window.clearTimeout(kpiRefreshTimerRef.current);
        kpiRefreshTimerRef.current = window.setTimeout(() => {
            onDataChange();
        }, 500);
    }, [onDataChange]);

    useEffect(() => {
        return () => {
            Object.values(phaseTimersRef.current).forEach(t => window.clearTimeout(t));
            if (kpiRefreshTimerRef.current) window.clearTimeout(kpiRefreshTimerRef.current);
            if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        };
    }, []);

    const persistPhasePatch = useCallback(async (initId: string, phaseId: number, val?: number, note?: string) => {
        const key = `${initId}-${phaseId}`;
        const version = (phaseVersionsRef.current[key] || 0) + 1;
        phaseVersionsRef.current[key] = version;

        const payload: any = {};
        if (val !== undefined) payload.progress = Math.max(0, Math.min(100, Math.round(val)));
        if (note !== undefined) payload.notes = note;

        try {
            const r = await fetch(`${API_URL}/api/initiatives/${initId}/phases/${phaseId}/progress`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            // Ignore stale response if user already made a newer edit on this phase
            if (phaseVersionsRef.current[key] !== version) return;

            if (!r.ok) {
                const errData = await r.json().catch(() => ({}));
                console.error('Error updating phase progress:', errData);
                showToast('error', errData.error || 'No se pudo guardar el avance de la fase. Reintentando sincronización...');
                fetchInitiatives();
                return;
            }

            const result = await r.json().catch(() => null);
            if (result && typeof result.progress === 'number') {
                setInitiatives(prev => prev.map(i => (i.id === initId ? { ...i, progress: result.progress } : i)));
            }
            scheduleKpiRefresh();
        } catch (error) {
            if (phaseVersionsRef.current[key] !== version) return;
            console.error(error);
            showToast('error', 'Error de conexión al guardar la fase.');
            fetchInitiatives();
        }
    }, [token, scheduleKpiRefresh, showToast]);

    const applyOptimisticPhaseUpdate = useCallback((initId: string, phaseRowId: string, val?: number, note?: string) => {
        setInitiatives(prev => prev.map(i => {
            if (i.id === initId) {
                const newPhases = i.phases.map(p => {
                    if (p.id === phaseRowId) {
                        return {
                            ...p,
                            progress: val !== undefined ? val : p.progress,
                            notes: note !== undefined ? note : p.notes
                        };
                    }
                    return p;
                });

                let total = i.progress;
                if (val !== undefined) {
                    const activePhases = newPhases.filter(p => p.is_active);
                    total = activePhases.length > 0
                        ? Math.round(activePhases.reduce((acc, p) => acc + (p.progress || 0), 0) / activePhases.length)
                        : 0;
                }
                return { ...i, phases: newPhases, progress: total };
            }
            return i;
        }));
    }, []);

    const handlePhaseProgressUpdate = useCallback((initId: string, phaseRowId: string, phaseId: number, val?: number, note?: string) => {
        const clampedVal = val !== undefined && !Number.isNaN(val) ? Math.max(0, Math.min(100, Math.round(val))) : undefined;
        applyOptimisticPhaseUpdate(initId, phaseRowId, clampedVal, note);

        const key = `${initId}-${phaseId}`;
        if (phaseTimersRef.current[key]) {
            window.clearTimeout(phaseTimersRef.current[key]);
        }

        // Notes are saved via explicit button click -> save immediately; numeric progress -> debounce 450ms
        if (note !== undefined && clampedVal === undefined) {
            persistPhasePatch(initId, phaseId, undefined, note);
        } else if (clampedVal !== undefined) {
            phaseTimersRef.current[key] = window.setTimeout(() => {
                delete phaseTimersRef.current[key];
                persistPhasePatch(initId, phaseId, clampedVal, note);
            }, 450);
        }
    }, [applyOptimisticPhaseUpdate, persistPhasePatch]);

    const flushPhaseProgressUpdate = useCallback((initId: string, phaseRowId: string, phaseId: number, val: number) => {
        const key = `${initId}-${phaseId}`;
        if (phaseTimersRef.current[key]) {
            window.clearTimeout(phaseTimersRef.current[key]);
            delete phaseTimersRef.current[key];
            const clampedVal = Math.max(0, Math.min(100, Math.round(val)));
            applyOptimisticPhaseUpdate(initId, phaseRowId, clampedVal, undefined);
            persistPhasePatch(initId, phaseId, clampedVal, undefined);
        }
    }, [applyOptimisticPhaseUpdate, persistPhasePatch]);

    const handleSaveBulkProgress = async (val: number, comment: string) => {
        if (!multiEditPopover) return;
        const { initiativeId, phaseId, weeks } = multiEditPopover;

        // Snapshot previous values for rollback on error
        const previousSnapshot: Record<string, Progress | undefined> = {};
        weeks.forEach(w => {
            const key = `${initiativeId}-${phaseId}-${w}`;
            previousSnapshot[key] = progressMap[key];
        });

        // Optimistic UI update
        setProgressMap(prev => {
            const newMap = { ...prev };
            weeks.forEach(w => {
                const key = `${initiativeId}-${phaseId}-${w}`;
                newMap[key] = {
                    initiative_id: initiativeId,
                    phase_id: phaseId,
                    week_number: w,
                    progress_value: val,
                    comment,
                    year
                };
            });
            checkStatusThreshold(initiativeId, val, newMap);
            return newMap;
        });

        // Single atomic bulk API call (1 transaction instead of N parallel requests)
        try {
            const res = await fetch(`${API_URL}/api/progress/bulk`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    initiative_id: initiativeId,
                    phase_id: phaseId === 0 ? null : phaseId,
                    year,
                    weeks,
                    progress_value: val,
                    comment
                })
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || 'Error al guardar el progreso múltiple');
            }

            const savedRows: Progress[] = await res.json();
            if (Array.isArray(savedRows)) {
                setProgressMap(prev => {
                    const next = { ...prev };
                    savedRows.forEach(saved => {
                        const key = `${saved.initiative_id}-${saved.phase_id === null ? 0 : saved.phase_id}-${saved.week_number}`;
                        next[key] = saved;
                    });
                    return next;
                });
            }

            setMultiEditPopover(null);
            setSelectedCells([]);
        } catch (error: any) {
            console.error('Error in bulk saving progress:', error);
            // Rollback optimistic update on failure
            setProgressMap(prev => {
                const rolledBack = { ...prev };
                weeks.forEach(w => {
                    const key = `${initiativeId}-${phaseId}-${w}`;
                    if (previousSnapshot[key]) rolledBack[key] = previousSnapshot[key]!;
                    else delete rolledBack[key];
                });
                return rolledBack;
            });
            showToast('error', `No se pudo guardar el rango de semanas: ${error.message || 'Error de conexión'}`);
        }
    };

    const handleDragEndAction = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;

        setInitiatives((items) => {
            const oldIndex = items.findIndex((i) => i.id === active.id);
            const newIndex = items.findIndex((i) => i.id === over.id);
            const newList = arrayMove(items, oldIndex, newIndex);

            // Sync with backend
            syncReorder(newList.map(i => i.id));

            return newList;
        });
    };

    const syncReorder = async (ids: string[]) => {
        try {
            await fetch(`${API_URL}/api/initiatives/reorder-all`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ initiativeIds: ids })
            });
        } catch (e) {
            console.error('Failed to sync reorder:', e);
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleSaveProgress = async (val: number, comment: string) => {
        if (!editingCell) return;
        const { initiativeId, phaseId, week } = editingCell;
        const cellKey = `${initiativeId}-${phaseId}-${week}`;
        const previousVal = progressMap[cellKey];

        // Optimistic update so coloring feels instant
        setProgressMap(prev => {
            const next = {
                ...prev,
                [cellKey]: {
                    initiative_id: initiativeId,
                    phase_id: phaseId,
                    week_number: week,
                    progress_value: val,
                    comment,
                    year,
                },
            };
            checkStatusThreshold(initiativeId, val, next);
            return next;
        });

        try {
            const res = await fetch(`${API_URL}/api/progress`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    initiative_id: initiativeId,
                    phase_id: phaseId === 0 ? null : phaseId,
                    year,
                    week_number: week,
                    progress_value: val,
                    comment
                })
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || 'Error al guardar el progreso');
            }
            const saved: Progress = await res.json();
            const key = `${saved.initiative_id}-${saved.phase_id === null ? 0 : saved.phase_id}-${saved.week_number}`;

            setProgressMap(prev => ({ ...prev, [key]: saved }));
        } catch (e: any) {
            console.error('Error saving progress:', e);
            // Rollback on failure
            setProgressMap(prev => {
                const next = { ...prev };
                if (previousVal) next[cellKey] = previousVal;
                else delete next[cellKey];
                return next;
            });
            showToast('error', `Error al guardar la semana ${week}: ${e.message || 'Error de conexión'}`);
        }
    };

    const [statusPrompt, setStatusPrompt] = useState<{
        isOpen: boolean;
        initiativeId: string;
        newStatus: string;
        count: number;
    } | null>(null);

    const checkStatusThreshold = (initId: string, newVal: number, currentMap: Record<string, Progress>) => {
        if (newVal === 4 || newVal === 2) {
            const count = Object.values(currentMap).filter(p => p.initiative_id === initId && p.progress_value === newVal).length;
            if (count > 3) {
                const newStatus = newVal === 4 ? 'Retrasado' : 'En redefinición';
                const currentInit = initiatives.find(i => i.id === initId);
                if (currentInit && currentInit.status !== newStatus) {
                    setStatusPrompt({
                        isOpen: true,
                        initiativeId: initId,
                        newStatus,
                        count
                    });
                }
            }
        }
    };

    const handleConfirmStatusChange = async (confirm: boolean) => {
        if (!statusPrompt) return;
        if (!confirm) {
            setStatusPrompt(null);
            return;
        }

        const { initiativeId, newStatus } = statusPrompt;
        const initToUpdate = initiatives.find(i => i.id === initiativeId);
        if (!initToUpdate) {
            setStatusPrompt(null);
            return;
        }

        try {
            const payload = { ...initToUpdate, status: newStatus };
            const res = await fetch(`${API_URL}/api/initiatives/${initiativeId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                setInitiatives(prev => prev.map(i => i.id === initiativeId ? { ...i, status: newStatus } : i));
                onDataChange?.();
            } else {
                console.error("Failed to update status");
            }
        } catch (e) {
            console.error(e);
        }
        
        setStatusPrompt(null);
    };

    const [searchTerm, setSearchTerm] = useState('');
    const [selectedArea, setSelectedArea] = useState<string[]>([]);
    const [selectedStatus, setSelectedStatus] = useState<string[]>([]);
    const [selectedTransfLead, setSelectedTransfLead] = useState<string[]>([]);
    const [selectedTechnology, setSelectedTechnology] = useState<string[]>([]);
    const [selectedDevOwner, setSelectedDevOwner] = useState<string[]>([]);
    const [selectedComplexity, setSelectedComplexity] = useState<string[]>([]);
    const [selectedQuarters, setSelectedQuarters] = useState<string[]>([]);
    const [selectedClassification, setSelectedClassification] = useState<string[]>([]);
    const [selectedValue, setSelectedValue] = useState<string[]>([]);
    const [selectedTag, setSelectedTag] = useState<string[]>([]);

    const filterMatches = useMemo(() => {
        return initiatives.map(i => {
            const search = i.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                i.champion.toLowerCase().includes(searchTerm.toLowerCase());

            const area = selectedArea.length === 0 || (i.area && selectedArea.includes(i.area));
            const status = selectedStatus.length === 0 || (i.status && selectedStatus.includes(i.status));
            const transf = selectedTransfLead.length === 0 || (i.transformation_lead && selectedTransfLead.includes(i.transformation_lead));

            const tech = selectedTechnology.length === 0 ||
                (i.technologies && i.technologies.some(t => selectedTechnology.includes(t)));

            const dev = selectedDevOwner.length === 0 ||
                (Array.isArray(i.developer_owner)
                    ? i.developer_owner.some(d => selectedDevOwner.includes(d))
                    : (i.developer_owner && selectedDevOwner.includes(i.developer_owner)));

            const comp = selectedComplexity.length === 0 || (i.complexity && selectedComplexity.includes(i.complexity));

            // Q Logic based on end_date
            let qMatch = true;
            if (selectedQuarters.length > 0) {
                if (!i.end_date) {
                    qMatch = false;
                } else {
                    const endMonth = new Date(i.end_date).getMonth() + 1; // 1-12
                    let q = '';
                    if (endMonth >= 1 && endMonth <= 3) q = 'Q1';
                    else if (endMonth >= 4 && endMonth <= 6) q = 'Q2';
                    else if (endMonth >= 7 && endMonth <= 9) q = 'Q3';
                    else q = 'Q4';

                    qMatch = selectedQuarters.includes(q);
                }
            }

            const val = selectedValue.length === 0 || (i.value && selectedValue.includes(i.value));

            // Tags filter
            const tagMatch = selectedTag.length === 0 ||
                (i.tags && i.tags.some(t => selectedTag.includes(t)));

            // Classification logic (Top Priority, Iniciativa Clave)
            let clsMatch = true;
            if (selectedClassification.length > 0) {
                const isTop = i.is_top_priority;
                const isKey = !!i.is_key_initiative;
                // Si la iniciativa tiene al menos UNA de las clasificaciones seleccionadas
                clsMatch = selectedClassification.some(c => {
                    if (c === 'Top Priority') return isTop;
                    if (c === 'Iniciativa Clave') return isKey;
                    return false;
                });
            }

            return { i, search, area, status, transf, tech, dev, comp, qMatch, val, clsMatch, tagMatch };
        });
    }, [initiatives, searchTerm, selectedArea, selectedStatus, selectedTransfLead, selectedTechnology, selectedDevOwner, selectedComplexity, selectedQuarters, selectedValue, selectedClassification, selectedTag]);

    const filteredInitiatives = useMemo(() => {
        return filterMatches.filter(m => m.search && m.area && m.status && m.transf && m.tech && m.dev && m.comp && m.qMatch && m.val && m.clsMatch && m.tagMatch).map(m => m.i);
    }, [filterMatches]);

    const hasActiveFilters = useMemo(() =>
        searchTerm !== '' ||
        selectedArea.length > 0 ||
        selectedStatus.length > 0 ||
        selectedTransfLead.length > 0 ||
        selectedTechnology.length > 0 ||
        selectedDevOwner.length > 0 ||
        selectedComplexity.length > 0 ||
        selectedQuarters.length > 0 ||
        selectedClassification.length > 0 ||
        selectedValue.length > 0 ||
        selectedTag.length > 0
    , [searchTerm, selectedArea, selectedStatus, selectedTransfLead, selectedTechnology, selectedDevOwner, selectedComplexity, selectedQuarters, selectedClassification, selectedValue, selectedTag]);

    const uniqueAreas = useMemo(() => Array.from(new Set(filterMatches.filter(m => m.search && m.status && m.transf && m.tech && m.dev && m.comp && m.qMatch && m.val && m.clsMatch).map(m => m.i.area).filter((x): x is string => !!x))).sort(), [filterMatches]);
    const uniqueStatuses = useMemo(() => Array.from(new Set(filterMatches.filter(m => m.search && m.area && m.transf && m.tech && m.dev && m.comp && m.qMatch && m.val && m.clsMatch).map(m => m.i.status).filter((x): x is string => !!x))).sort(), [filterMatches]);
    const uniqueTransfLeads = useMemo(() => Array.from(new Set(filterMatches.filter(m => m.search && m.area && m.status && m.tech && m.dev && m.comp && m.qMatch && m.val && m.clsMatch).map(m => m.i.transformation_lead).filter((x): x is string => !!x))).sort(), [filterMatches]);

    const uniqueTechnologies = useMemo(() => {
        const techs = new Set<string>();
        filterMatches.filter(m => m.search && m.area && m.status && m.transf && m.dev && m.comp && m.qMatch && m.val && m.clsMatch).forEach(m => {
            if (m.i.technologies) {
                m.i.technologies.forEach(t => techs.add(t));
            }
        });
        return Array.from(techs).sort();
    }, [filterMatches]);

    const uniqueDevOwners = useMemo(() => {
        const devs = new Set<string>();
        filterMatches.filter(m => m.search && m.area && m.status && m.transf && m.tech && m.comp && m.qMatch && m.val && m.clsMatch).forEach(m => {
            if (Array.isArray(m.i.developer_owner)) {
                m.i.developer_owner.forEach(d => devs.add(d));
            } else if (m.i.developer_owner) {
                devs.add(m.i.developer_owner);
            }
        });
        return Array.from(devs).sort();
    }, [filterMatches]);

    const uniqueComplexities = useMemo(() => Array.from(new Set(filterMatches.filter(m => m.search && m.area && m.status && m.transf && m.tech && m.dev && m.qMatch && m.val && m.clsMatch).map(m => m.i.complexity).filter((x): x is string => !!x))).sort(), [filterMatches]);
    const uniqueValues = useMemo(() => Array.from(new Set(filterMatches.filter(m => m.search && m.area && m.status && m.transf && m.tech && m.dev && m.comp && m.qMatch && m.clsMatch && m.tagMatch).map(m => m.i.value).filter((x): x is string => !!x))).sort(), [filterMatches]);

    const uniqueTags = useMemo(() => {
        const allTags = new Set<string>();
        filterMatches.filter(m => m.search && m.area && m.status && m.transf && m.tech && m.dev && m.comp && m.qMatch && m.val && m.clsMatch).forEach(m => {
            if (m.i.tags) {
                m.i.tags.forEach(t => allTags.add(t));
            }
        });
        return Array.from(allTags).sort();
    }, [filterMatches]);



    // Column Resizing State with database persistence
    const getInitialColWidths = () => {
        const saved = localStorage.getItem('roadmap-column-widths');
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('Failed to parse saved column widths:', e);
            }
        }
        // Default widths
        return {
            initiative: 400,
            developer_owner: 140,
            value: 140,
            champion: 128,
            tech: 128,
            complexity: 80,
            status: 96,
            comment: 192,
            transformation_lead: 128,
            progress: 64,
            start: 80,
            end: 80
        };
    };

    const [colWidths, setColWidths] = useState(getInitialColWidths());
    const saveTimeoutRef = React.useRef<number | null>(null);

    // Fetch column widths from database on mount
    useEffect(() => {
        const fetchPreferences = async () => {
            try {
                const res = await fetch(`${API_URL}/api/preferences/roadmap_column_widths`, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                if (res.ok) {
                    const dbWidths = await res.json();
                    setColWidths(dbWidths);
                    // Also update localStorage as cache
                    localStorage.setItem('roadmap-column-widths', JSON.stringify(dbWidths));
                }
            } catch (error) {
                console.log('Using localStorage/default widths (DB fetch failed)');
            }
        };

        if (token) {
            fetchPreferences();
        }
    }, [token]);

    // Debounced save to database
    const saveColumnWidthsToDb = React.useCallback((widths: any) => {
        // Clear existing timeout
        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        // Set new timeout to save after 500ms of no changes
        saveTimeoutRef.current = setTimeout(async () => {
            try {
                await fetch(`${API_URL}/api/preferences/roadmap_column_widths`, {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(widths)
                });
            } catch (error) {
                console.error('Failed to save column widths to database:', error);
            }
        }, 500);
    }, [token]);

    // Save column widths to localStorage and database whenever they change
    useEffect(() => {
        localStorage.setItem('roadmap-column-widths', JSON.stringify(colWidths));
        saveColumnWidthsToDb(colWidths);
    }, [colWidths, saveColumnWidthsToDb]);

    const resizingRef = React.useRef<{ col: string; startX: number; startWidth: number } | null>(null);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!resizingRef.current) return;
            const { col, startX, startWidth } = resizingRef.current;
            const diff = e.clientX - startX;
            setColWidths((prev: typeof colWidths) => ({ ...prev, [col]: Math.max(50, startWidth + diff) }));
        };

        const handleMouseUp = () => {
            if (resizingRef.current) {
                resizingRef.current = null;
                document.body.style.cursor = 'default';
            }
        };

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, []);

    const startResize = (e: React.MouseEvent, col: string) => {
        e.preventDefault();
        e.stopPropagation();
        resizingRef.current = { col, startX: e.clientX, startWidth: (colWidths as any)[col] };
        document.body.style.cursor = 'col-resize';
    };

    const ResizeHandle = ({ col }: { col: string }) => (
        <div
            onMouseDown={(e) => startResize(e, col)}
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-blue-400 z-50 group-hover:bg-white/20 transition-colors"
        />
    );


    if (loading && initiatives.length === 0) return <RoadmapTableSkeleton />;

    return (
        <div className="flex flex-col space-y-2">
            {!isPresentationMode && (
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center px-1 mb-2 gap-4">
                    <div className="flex-1 w-full">
                        <RoadmapFilters
                            areas={uniqueAreas}
                            statuses={uniqueStatuses}
                            transformationLeads={uniqueTransfLeads}
                            technologies={uniqueTechnologies}
                            developerOwners={uniqueDevOwners}
                            complexities={uniqueComplexities}
                            searchTerm={searchTerm}
                            setSearchTerm={setSearchTerm}
                            selectedArea={selectedArea}
                            setSelectedArea={setSelectedArea}
                            selectedStatus={selectedStatus}
                            setSelectedStatus={setSelectedStatus}
                            selectedTransfLead={selectedTransfLead}
                            setSelectedTransfLead={setSelectedTransfLead}
                            selectedTechnology={selectedTechnology}
                            setSelectedTechnology={setSelectedTechnology}
                            selectedDevOwner={selectedDevOwner}
                            setSelectedDevOwner={setSelectedDevOwner}
                            selectedComplexity={selectedComplexity}
                            setSelectedComplexity={setSelectedComplexity}
                            selectedQuarters={selectedQuarters}
                            setSelectedQuarters={setSelectedQuarters}
                            selectedClassification={selectedClassification}
                            setSelectedClassification={setSelectedClassification}
                            uniqueValues={uniqueValues}
                            selectedValue={selectedValue}
                            setSelectedValue={setSelectedValue}
                            uniqueTags={uniqueTags}
                            selectedTag={selectedTag}
                            setSelectedTag={setSelectedTag}
                            hasActiveFilters={
                                searchTerm !== '' ||
                                selectedArea.length > 0 ||
                                selectedStatus.length > 0 ||
                                selectedTransfLead.length > 0 ||
                                selectedTechnology.length > 0 ||
                                selectedDevOwner.length > 0 ||
                                selectedComplexity.length > 0 ||
                                selectedQuarters.length > 0 ||
                                selectedClassification.length > 0 ||
                                selectedValue.length > 0 ||
                                selectedTag.length > 0
                            }
                            onClearFilters={() => {
                                setSearchTerm('');
                                setSelectedArea([]);
                                setSelectedStatus([]);
                                setSelectedTransfLead([]);
                                setSelectedTechnology([]);
                                setSelectedDevOwner([]);
                                setSelectedComplexity([]);
                                setSelectedQuarters([]);
                                setSelectedClassification([]);
                                setSelectedValue([]);
                                setSelectedTag([]);
                            }}
                            canCreate={user?.role === 'admin' || user?.role === 'editor'}
                            onCreateInitiative={() => setIsCreateModalOpen(true)}
                        />
                    </div>
                </div>
            )}

            {/* Legend standalone below filters */}
            <div className="flex justify-center w-full my-4">
                <RoadmapLegend
                    highlightedStatus={highlightedStatus}
                    onHighlight={setHighlightedStatus}
                />
            </div>

            {/* Date and Count Info Row */}
            <div className="grid grid-cols-3 items-center px-2 pb-4">
                <div className="flex justify-start">
                    <span className="text-xs text-[var(--text-tertiary)] font-medium bg-[var(--bg-secondary)] px-3 py-1.5 rounded-md border border-[var(--border-color)] shadow-sm">
                        Total iniciativas: <strong className="text-[var(--text-primary)]">{filteredInitiatives.length}</strong>
                    </span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-secondary)] capitalize text-center place-self-center">
                    {todayFormatted}
                </div>
                <div className="flex justify-end">
                    <button
                        onClick={() => exportRoadmapToExcel(filteredInitiatives, year, hasActiveFilters)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#1E2630] text-emerald-600 dark:text-emerald-400 rounded-lg border border-emerald-200 dark:border-emerald-800 shadow-sm hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all text-xs font-bold whitespace-nowrap group"
                        title={hasActiveFilters ? `Exportar ${filteredInitiatives.length} iniciativas (con filtros)` : `Exportar todas las iniciativas`}
                    >
                        <FileSpreadsheet size={15} className="text-emerald-500" />
                        <span>Exportar Excel</span>
                        {hasActiveFilters && (
                            <span className="ml-1 px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded text-[10px] font-semibold">
                                {filteredInitiatives.length} filtradas
                            </span>
                        )}
                        <FileDown size={13} className="opacity-60 group-hover:opacity-100 transition-opacity" />
                    </button>
                </div>
            </div>

            {/* Container with max-height to ensure horizontal scrollbar is visible and header sticks */}
            <div id="roadmap-table-container" className="overflow-x-auto overflow-y-auto max-h-[calc(100vh-140px)] border border-[var(--border-color)] rounded-lg shadow sm:rounded-lg bg-[var(--bg-secondary)] relative scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-transparent">
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEndAction}
                >
                    <table className="min-w-full divide-y divide-[var(--border-color)] table-fixed border-separate border-spacing-0">
                        <thead className="bg-gradient-to-b from-[#E10600] to-[#C40500] text-white shadow-md z-40 sticky top-0">
                            <tr>
                                {/* Sticky Top-Left Corner - Highest Z-Index */}
                                <th rowSpan={3} style={{ width: colWidths.initiative, minWidth: colWidths.initiative }} className="group px-6 py-3 text-left text-xs font-bold uppercase tracking-wider sticky left-0 top-0 z-50 bg-[#E10600] border-r border-[#B90500] border-b border-[#B90500] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.2)]">
                                    Iniciativa <ResizeHandle col="initiative" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.developer_owner, minWidth: colWidths.developer_owner }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Dev/Owner <ResizeHandle col="developer_owner" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.value, minWidth: colWidths.value }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Valor <ResizeHandle col="value" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.champion, minWidth: colWidths.champion }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Champion <ResizeHandle col="champion" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.tech, minWidth: colWidths.tech }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Tecnología <ResizeHandle col="tech" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.complexity, minWidth: colWidths.complexity }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Comp. <ResizeHandle col="complexity" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.status, minWidth: colWidths.status }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Estatus <ResizeHandle col="status" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.comment, minWidth: colWidths.comment }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Comentario <ResizeHandle col="comment" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.transformation_lead, minWidth: colWidths.transformation_lead }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Transf. <ResizeHandle col="transformation_lead" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.progress, minWidth: colWidths.progress }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Prog. <ResizeHandle col="progress" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.start, minWidth: colWidths.start }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Inicio <ResizeHandle col="start" />
                                </th>
                                <th rowSpan={3} style={{ width: colWidths.end, minWidth: colWidths.end }} className="group px-2 py-3 text-center text-[10px] font-bold uppercase tracking-wider bg-[#E10600] text-white border-r border-b border-[#B90500] relative">
                                    Fin <ResizeHandle col="end" />
                                </th>
                                {CALENDAR_SCHEMA.map(q => (
                                    <th
                                        key={q.name}
                                        colSpan={q.months.reduce((acc, m) => acc + m.weeks.length, 0)}
                                        className="px-2 py-1 text-center text-xs font-bold text-white border-r-2 border-b border-[#B90500] bg-[#CC0500] box-border tracking-widest sticky top-0 z-40"
                                    >
                                        <span className="inline-block bg-black/25 rounded px-2 py-0.5 shadow-sm">{q.name}</span>
                                    </th>
                                ))}
                            </tr>
                            <tr>
                                {CALENDAR_SCHEMA.flatMap(q => q.months).map((m, i) => (
                                    <th
                                        key={`${m.name}-${i}`}
                                        colSpan={m.weeks.length}
                                        className="px-2 py-0.5 text-center text-[10px] font-medium text-white border-b border-[#B90500] bg-[#E10600] border-r border-[#B90500]"
                                    >
                                        <span className="inline-block bg-black/10 rounded px-1.5">{m.name}</span>
                                    </th>
                                ))}
                            </tr>
                            <tr>
                                {flatWeeks.map(w => {
                                    let relativeWeek = 1;
                                    let isMonthEnd = false;
                                    let accumulatedWeeks = 0;
                                    let found = false;

                                    for (const q of CALENDAR_SCHEMA) {
                                        for (const m of q.months) {
                                            const monthWeekCount = m.weeks.length;
                                            if (w > accumulatedWeeks && w <= accumulatedWeeks + monthWeekCount) {
                                                relativeWeek = w - accumulatedWeeks;
                                                if (w === accumulatedWeeks + monthWeekCount) {
                                                    isMonthEnd = true;
                                                }
                                                found = true;
                                                break;
                                            }
                                            accumulatedWeeks += monthWeekCount;
                                        }
                                        if (found) break;
                                    }

                                    const isQuarterEnd = [13, 26, 39, 52].includes(w);
                                    const isCurrentWeek = w === currentWeekNumber;

                                    return (
                                        <th
                                            key={w}
                                            className={clsx(
                                                "px-0 py-0.5 text-center text-[9px] w-8 min-w-[20px] bg-[var(--bg-secondary)]",
                                                "border-b border-[var(--border-color)]",
                                                isQuarterEnd
                                                    ? "border-r-[2px] border-r-[rgba(220,38,38,0.85)] shadow-[1px_0_4px_-1px_rgba(220,38,38,0.3)]"
                                                    : isMonthEnd
                                                        ? "border-r border-r-white/20"
                                                        : "",
                                                "text-[var(--text-tertiary)] opacity-80 font-normal",
                                                isCurrentWeek ? "!border-l-[2px] !border-l-[#4ADE80] bg-gradient-to-r from-[rgba(34,197,94,0.15)] to-transparent dark:from-[rgba(74,222,128,0.1)] dark:to-transparent text-[#166534] dark:text-[#4ADE80] !font-extrabold shadow-[inset_1px_0_0_0_rgba(74,222,128,0.2)]" : ""
                                            )}
                                        >
                                            {relativeWeek}
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody className="bg-[var(--bg-secondary)] divide-y divide-[var(--border-color)]">
                            <SortableContext
                                items={filteredInitiatives.map(i => i.id)}
                                strategy={verticalListSortingStrategy}
                            >
                                {filteredInitiatives.map((initiative, idx) => (
                                    <SortableInitiativeRow
                                        key={initiative.id}
                                        initiative={initiative}
                                        idx={idx}
                                        expanded={expanded}
                                        toggleExpand={toggleExpand}
                                        user={user}
                                        isPresentationMode={isPresentationMode}
                                        setEditingInitiative={setEditingInitiative}
                                        handleDeleteInitiative={handleDeleteInitiative}
                                        handleOpenComments={handleOpenComments}
                                        colWidths={colWidths}
                                        flatWeeks={flatWeeks}
                                        progressMap={progressMap}
                                        selectedCells={selectedCells}
                                        highlightedStatus={highlightedStatus}
                                        handleContextMenu={handleContextMenu}
                                        handleCellMouseDown={handleCellMouseDown}
                                        handleCellMouseEnter={handleCellMouseEnter}
                                        handleCellClick={handleCellClick}
                                        handleDragOver={handleDragOver}
                                        handleDrop={handleDrop}
                                        renderMilestone={renderMilestone}
                                        currentWeekNumber={currentWeekNumber}
                                        getStatusName={getStatusName}
                                        getProgressColor={getProgressColor}
                                        handlePhaseProgressUpdate={handlePhaseProgressUpdate}
                                        flushPhaseProgressUpdate={flushPhaseProgressUpdate}
                                        CALENDAR_SCHEMA={CALENDAR_SCHEMA}
                                    />
                                ))}
                            </SortableContext>
                        </tbody>
                    </table>
                </DndContext>
                {editingCell && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setEditingCell(null)}>
                        <div onClick={e => e.stopPropagation()}>
                            <ProgressEditPopover initiativeId={editingCell.initiativeId} phaseId={editingCell.phaseId} year={year} week={editingCell.week} currentValue={progressMap[`${editingCell.initiativeId}-${editingCell.phaseId}-${editingCell.week}`]?.progress_value || 0} currentComment={progressMap[`${editingCell.initiativeId}-${editingCell.phaseId}-${editingCell.week}`]?.comment || ''} onSave={handleSaveProgress} onClose={() => setEditingCell(null)} />
                        </div>
                    </div>
                )}

                {multiEditPopover && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => { setMultiEditPopover(null); setSelectedCells([]); }}>
                        <div onClick={e => e.stopPropagation()}>
                            <BulkProgressEditPopover
                                initiativeId={multiEditPopover.initiativeId}
                                phaseId={multiEditPopover.phaseId}
                                year={year}
                                weeks={multiEditPopover.weeks}
                                onSave={handleSaveBulkProgress}
                                onClose={() => { setMultiEditPopover(null); setSelectedCells([]); }}
                            />
                        </div>
                    </div>
                )}

                {contextMenu && <MilestoneContextMenu x={contextMenu.x} y={contextMenu.y} onClose={() => setContextMenu(null)} onSelect={handleAddMilestone} onDelete={handleDeleteMilestone} hasExisting={!!contextMenu.existingId} />}
                {editingInitiative && <EditInitiativeModal initiative={editingInitiative} onClose={() => setEditingInitiative(null)} onSave={() => { fetchInitiatives(); onDataChange?.(); setEditingInitiative(null); }} />}
                
                {statusPrompt && (
                    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setStatusPrompt(null)}>
                        <div className="bg-white dark:bg-[#1E2630] p-6 rounded-lg shadow-2xl max-w-sm w-full border border-gray-100 dark:border-gray-800" onClick={e => e.stopPropagation()}>
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Cambio de estatus sugerido</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
                                Esta iniciativa tiene {statusPrompt.count} semanas marcadas con atraso. ¿Deseas cambiar el estado de la iniciativa a <strong>{statusPrompt.newStatus}</strong>?
                            </p>
                            <div className="flex justify-end gap-3">
                                <button
                                    onClick={() => handleConfirmStatusChange(false)}
                                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 rounded-md transition-colors"
                                >
                                    No
                                </button>
                                <button
                                    onClick={() => handleConfirmStatusChange(true)}
                                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                                >
                                    Sí, cambiar estatus
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
            {isCreateModalOpen && <CreateInitiativeModal onClose={() => setIsCreateModalOpen(false)} onSave={() => { alert('¡Iniciativa creada exitosamente!'); fetchInitiatives(); onDataChange?.(); }} />}

            {/* Subtle non-blocking save toast */}
            {saveToast && (
                <div
                    className={clsx(
                        'fixed bottom-5 right-5 z-[100] px-4 py-2.5 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2',
                        saveToast.type === 'error'
                            ? 'bg-red-50 dark:bg-red-950/90 text-red-700 dark:text-red-200 border-red-200 dark:border-red-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                    )}
                >
                    <span>{saveToast.text}</span>
                </div>
            )}

            {/* Comments Drawer */}
            <CommentsDrawer
                isOpen={commentsDrawer.isOpen}
                onClose={() => setCommentsDrawer({ isOpen: false, initiativeId: '', initiativeName: '' })}
                initiativeId={commentsDrawer.initiativeId}
                initiativeName={commentsDrawer.initiativeName}
            />
        </div>
    );
};
