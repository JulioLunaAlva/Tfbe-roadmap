
import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useYear, AVAILABLE_YEARS } from '../context/YearContext';
import { useArea } from '../context/AreaContext';
import { CALENDAR_SCHEMA, getCurrentWeekNumber } from '../utils/calendarConstants';
import API_URL from '../config/api';
import { Save, AlertTriangle, CheckCircle2, ArrowRight, HelpCircle, FileText } from 'lucide-react';
import { RichTextEditor } from '../components/common/RichTextEditor';
import { OnboardingTour } from '../components/onboarding/OnboardingTour';
import { OnePagerSkeleton } from '../components/common/SkeletonScreens';
import type { Step } from 'react-joyride';

interface OnePagerData {
    id?: string;
    main_progress: string;
    next_steps: string;
    stoppers_risks: string;
}

interface Initiative {
    id: string;
    name: string;
    area: string;
    status?: string;
    champion?: string;
    technologies?: string[];
    progress?: number;
}

export const OnePagerPage = () => {
    const { user, token } = useAuth();
    const { year, setYear } = useYear();
    const { areaQueryParam } = useArea();
    const [runTour, setRunTour] = useState<boolean | undefined>(undefined);

    const isAdminOrEditor = user?.role === 'admin' || user?.role === 'editor';

    const onepagerSteps: Step[] = isAdminOrEditor ? [
        {
            target: '.tour-onepager-header',
            content: 'Este es el One Pager, donde puedes reportar el avance semanal de cada iniciativa.',
            disableBeacon: true,
        },
        {
            target: '.tour-onepager-selectors',
            content: 'Selecciona el área, la iniciativa y la semana correspondiente para cargar o editar el reporte.',
        },
        {
            target: '.tour-onepager-content',
            content: '¡Acción requerida! Aquí es donde debes detallar los avances y próximos compromisos de la semana.',
        },
        {
            target: '.tour-onepager-stoppers',
            content: 'Reporta cualquier riesgo o impedimento que esté bloqueando el progreso.',
        },
        {
            target: '.tour-onepager-save',
            content: 'No olvides guardar tus cambios para que el equipo pueda revisar el estatus actualizado.',
        }
    ] : [
        {
            target: '.tour-onepager-header',
            content: 'Bienvenido al visualizador de One Pagers. Aquí podrás consultar el detalle semanal de cada iniciativa.',
            disableBeacon: true,
        },
        {
            target: '.tour-onepager-selectors',
            content: 'Usa estos selectores para navegar entre las distintas áreas e iniciativas del portafolio.',
        },
        {
            target: '.tour-onepager-content',
            content: 'En esta sección puedes leer los avances y compromisos pactados para la semana seleccionada.',
        },
        {
            target: '.tour-onepager-stoppers',
            content: 'Aquí verás si existen riesgos o alertas reportadas por los responsables.',
        }
    ];

    // Selectors
    const [initiatives, setInitiatives] = useState<Initiative[]>([]);
    const [selectedInitiativeId, setSelectedInitiativeId] = useState<string>('');
    const [selectedMonth, setSelectedMonth] = useState<string>('');
    const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(0);
    const [selectedArea, setSelectedArea] = useState<string>('');

    // Derived Data
    const uniqueAreas = useMemo(() => {
        const areas = initiatives.map(i => i.area).filter(Boolean);
        return Array.from(new Set(areas)).sort();
    }, [initiatives]);

    const filteredInitiatives = useMemo(() => {
        if (!selectedArea) return initiatives;
        return initiatives.filter(i => i.area === selectedArea);
    }, [initiatives, selectedArea]);

    // Find selected initiative object
    const selectedInitiative = useMemo(() =>
        initiatives.find(i => i.id === selectedInitiativeId),
        [initiatives, selectedInitiativeId]);

    // Data
    const [report, setReport] = useState<OnePagerData>({
        main_progress: '',
        next_steps: '',
        stoppers_risks: ''
    });
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

    // Initial Load - Initiatives & Current Date
    useEffect(() => {
        const fetchInitiatives = async () => {
            try {
                const res = await fetch(`${API_URL}/api/initiatives?year=${year}${areaQueryParam}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await res.json();
                const sorted = Array.isArray(data) ? data.sort((a: any, b: any) => a.name.localeCompare(b.name)) : [];
                setInitiatives(sorted);
                // Default selection REMOVED as requested
            } catch (e) {
                console.error(e);
            }
        };

        if (token) fetchInitiatives();
    }, [token, year, areaQueryParam]);

    // Set Default Month/Week based on current date
    useEffect(() => {
        const currentIsoWeek = getCurrentWeekNumber();
        // Find which month contains this week
        for (const q of CALENDAR_SCHEMA) {
            for (const m of q.months) {
                const idx = m.weeks.indexOf(currentIsoWeek);
                if (idx !== -1) {
                    setSelectedMonth(m.name);
                    setSelectedWeekIndex(idx);
                    return;
                }
            }
        }
        // Fallback
        setSelectedMonth('Ene');
        setSelectedWeekIndex(0);
    }, []);

    // Calculate ISO Week from selection
    const currentIsoWeek = useMemo(() => {
        if (!selectedMonth) return 1;
        for (const q of CALENDAR_SCHEMA) {
            const m = q.months.find(mon => mon.name === selectedMonth);
            if (m) {
                return m.weeks[selectedWeekIndex] || m.weeks[0];
            }
        }
        return 1;
    }, [selectedMonth, selectedWeekIndex]);

    // Fetch Report content when selection changes
    useEffect(() => {
        const fetchReport = async () => {
            if (!selectedInitiativeId || !currentIsoWeek) {
                // Clear report if no selection
                setReport({ main_progress: '', next_steps: '', stoppers_risks: '' });
                return;
            }

            setLoading(true);
            setReport({ main_progress: '', next_steps: '', stoppers_risks: '' }); // Reset immediately to avoid stale data

            try {
                const res = await fetch(`${API_URL}/api/one-pagers?initiative_id=${selectedInitiativeId}&year=${year}&week_number=${currentIsoWeek}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                if (!res.ok) {
                    throw new Error(`API Error: ${res.status}`);
                }

                const data = await res.json();
                if (data) {
                    setReport({
                        main_progress: data.main_progress || '',
                        next_steps: data.next_steps || '',
                        stoppers_risks: data.stoppers_risks || ''
                    });
                } else {
                    // Already reset, but good to be explicit
                    setReport({ main_progress: '', next_steps: '', stoppers_risks: '' });
                }
            } catch (e) {
                console.error("Error fetching report:", e);
                // Report is already reset, so user sees empty fields instead of old data
            } finally {
                setLoading(false);
            }
        };

        fetchReport();
    }, [selectedInitiativeId, currentIsoWeek, year, token]);

    const handleSave = async () => {
        if (!selectedInitiativeId) return;
        setSaving(true);
        setMessage(null); // Clear previous messages
        try {
            const res = await fetch(`${API_URL}/api/one-pagers`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    initiative_id: selectedInitiativeId,
                    year,
                    week_number: currentIsoWeek,
                    ...report
                })
            });

            if (res.ok) {
                setMessage({ type: 'success', text: 'Reporte guardado exitosamente' });
                setTimeout(() => setMessage(null), 3000);
            } else {
                // Try to get error details
                const errData = await res.json().catch(() => ({}));
                const errMsg = errData.error || errData.details || 'Error desconocido en el servidor';
                throw new Error(errMsg);
            }
        } catch (e: any) {
            console.error("Save error:", e);
            setMessage({ type: 'error', text: `Error al guardar: ${e.message || 'Error de conexión'}` });
        } finally {
            setSaving(false);
        }
    };

    // Helper to get weeks count for selected month
    const weeksInMonth = useMemo(() => {
        for (const q of CALENDAR_SCHEMA) {
            const m = q.months.find(mon => mon.name === selectedMonth);
            if (m) return m.weeks.length;
        }
        return 4;
    }, [selectedMonth]);

    // Helper for Status Color
    const getStatusColor = (status?: string) => {
        if (!status) return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300';
        const s = status.toLowerCase();
        if (s.includes('retrasado') || s.includes('cancelado')) return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
        if (s.includes('en curso') || s.includes('avance')) return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300';
        if (s.includes('entregado')) return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300';
    };

    const canEdit = user?.role === 'admin' || user?.role === 'editor';

    return (
        <div className="flex flex-col min-h-[calc(100vh-112px)] gap-4">
            <OnboardingTour
                steps={onepagerSteps}
                tourKey={`onePagerTourCompleted_${user?.role || 'user'}`}
                runTour={runTour}
            />

            {/* Header / Selectors — 2-Tier Executive Layout */}
            <div className="bg-white dark:bg-[#1E2630] p-4 rounded-xl shadow-sm border border-zinc-200/80 dark:border-white/[0.08] flex flex-col gap-3.5 shrink-0 tour-onepager-header">
                {/* Tier 1: Title + Context + Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-[#E10600] rounded-xl shadow-sm shadow-red-600/20 shrink-0">
                            <FileText size={18} className="text-white" />
                        </div>
                        <div className="leading-tight">
                            <h2 className="text-sm font-extrabold text-gray-800 dark:text-gray-100 uppercase tracking-wide">
                                One Pager <span className="text-[#E10600]">Semanal</span>
                            </h2>
                            <p className="text-[11px] text-gray-400 dark:text-gray-500">
                                {selectedMonth ? `${selectedMonth} ${year} · Semana ${selectedWeekIndex + 1} (ISO ${currentIsoWeek})` : `Reporte ejecutivo · ${year}`}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {canEdit && (
                            <button
                                onClick={handleSave}
                                disabled={saving || !selectedInitiativeId}
                                className="tour-onepager-save flex items-center gap-1.5 px-5 py-2 bg-gradient-to-r from-[#E10600] to-red-800 hover:from-red-600 hover:to-red-900 text-white rounded-lg shadow-sm hover:shadow-md transition-all disabled:opacity-45 font-bold text-xs whitespace-nowrap active:scale-[0.98] cursor-pointer"
                            >
                                <Save size={16} />
                                <span>{saving ? 'Guardando...' : 'Guardar'}</span>
                            </button>
                        )}
                        <button
                            onClick={() => {
                                localStorage.removeItem(`onePagerTourCompleted_${user?.role || 'user'}`);
                                setRunTour(true);
                            }}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                            title="Repetir recorrido"
                        >
                            <HelpCircle size={19} />
                        </button>
                    </div>
                </div>

                {/* Tier 2: Full-Width 12-Column Filters Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end pt-3 border-t border-zinc-100 dark:border-white/[0.06] tour-onepager-selectors">
                    {/* Initiative Selector — Wide Primary (5/12 cols) */}
                    <div className="sm:col-span-2 lg:col-span-5 space-y-1">
                        <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Iniciativa</label>
                        <div className="relative group">
                            <select
                                value={selectedInitiativeId}
                                onChange={(e) => setSelectedInitiativeId(e.target.value)}
                                className="w-full px-3 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] focus:ring-2 focus:ring-indigo-500 text-sm font-medium disabled:opacity-50 outline-none"
                                disabled={loading}
                            >
                                <option value="">Seleccionar Iniciativa...</option>
                                {filteredInitiatives.map(i => (
                                    <option key={i.id} value={i.id}>{i.name}</option>
                                ))}
                            </select>
                            {!selectedInitiativeId && (
                                <div className="absolute top-11 left-0 bg-zinc-900 text-white text-xs rounded-md py-1 px-2.5 opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none whitespace-nowrap shadow-lg">
                                    Selecciona una iniciativa para ver o editar el reporte
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Area Selector (3/12 cols) */}
                    <div className="lg:col-span-3 space-y-1">
                        <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Área</label>
                        <select
                            value={selectedArea}
                            onChange={(e) => {
                                setSelectedArea(e.target.value);
                                setSelectedInitiativeId('');
                            }}
                            className="w-full px-3 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] focus:ring-2 focus:ring-indigo-500 text-sm outline-none"
                        >
                            <option value="">Todas las Áreas</option>
                            {uniqueAreas.map(area => (
                                <option key={area} value={area}>{area}</option>
                            ))}
                        </select>
                    </div>

                    {/* Month Selector (2/12 cols) */}
                    <div className="lg:col-span-2 space-y-1">
                        <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mes</label>
                        <select
                            value={selectedMonth}
                            onChange={(e) => {
                                setSelectedMonth(e.target.value);
                                setSelectedWeekIndex(0);
                            }}
                            className="w-full px-3 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] focus:ring-2 focus:ring-indigo-500 text-sm outline-none"
                        >
                            {CALENDAR_SCHEMA.flatMap(q => q.months).map(m => (
                                <option key={m.name} value={m.name}>{m.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* Week Selector (1/12 col) */}
                    <div className="lg:col-span-1 space-y-1">
                        <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Semana</label>
                        <select
                            value={selectedWeekIndex}
                            onChange={(e) => setSelectedWeekIndex(Number(e.target.value))}
                            className="w-full px-2 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] focus:ring-2 focus:ring-indigo-500 text-sm outline-none"
                        >
                            {Array.from({ length: weeksInMonth }).map((_, i) => (
                                <option key={i} value={i}>Sem {i + 1}</option>
                            ))}
                        </select>
                    </div>

                    {/* Year Selector (1/12 col) */}
                    <div className="lg:col-span-1 space-y-1">
                        <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Año</label>
                        <select
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                            className="w-full px-2 py-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] focus:ring-2 focus:ring-indigo-500 text-sm font-mono tabular-nums outline-none"
                        >
                            {AVAILABLE_YEARS.map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Tier 3: Metadata Badges (Status, Champion, Area, Tech, Progress) */}
                {selectedInitiative && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-zinc-100 dark:border-white/[0.06]">
                        <div className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide ${getStatusColor(selectedInitiative.status)}`}>
                            {selectedInitiative.status || 'Sin Estatus'}
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <span className="font-semibold">Champion:</span>
                            <span className="text-gray-800 dark:text-gray-200 font-medium">{selectedInitiative.champion || 'N/A'}</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <span className="font-semibold">Área:</span>
                            <span className="text-gray-800 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded font-medium">
                                {selectedInitiative.area}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                            <span className="font-semibold">Tecnología:</span>
                            <span className="text-gray-800 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded font-medium">
                                {selectedInitiative.technologies && selectedInitiative.technologies.length > 0
                                    ? selectedInitiative.technologies.join(', ')
                                    : 'N/A'}
                            </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 sm:ml-auto">
                            <span className="font-semibold">Progreso:</span>
                            <div className="flex items-center gap-1.5">
                                <div className="w-20 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-500"
                                        style={{ width: `${selectedInitiative.progress || 0}%` }}
                                    />
                                </div>
                                <span className="text-gray-800 dark:text-gray-200 font-bold font-mono tabular-nums">
                                    {selectedInitiative.progress || 0}%
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Notification */}
            {message && (
                <div className={`p-3 rounded-lg text-sm font-bold text-center shrink-0 ${message.type === 'success' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                    {message.text}
                </div>
            )}

            {loading ? (
                <OnePagerSkeleton />
            ) : (
                <div className="flex-1 flex flex-col gap-4 min-h-0 tour-onepager-content">
                    {/* Top Row: Principales Avances & Siguientes Pasos (60% of remaining viewport height, min 340px) */}
                    <div className="flex-[3] grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[340px]">
                        {/* Progress */}
                        <div className="bg-white dark:bg-[#1E2630] rounded-xl shadow-sm border border-zinc-200/80 dark:border-white/[0.08] flex flex-col overflow-hidden transition-all hover:shadow-md min-h-[340px]">
                            <div className="px-4 py-3 bg-gradient-to-r from-emerald-50 to-white dark:from-[#064E3B]/70 dark:to-[#1E2630] border-b border-emerald-100 dark:border-emerald-900/50 flex items-center gap-2.5 shrink-0">
                                <div className="p-1.5 bg-emerald-100 dark:bg-emerald-900/50 rounded-lg text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 size={18} />
                                </div>
                                <h3 className="font-bold text-gray-800 dark:text-gray-100 text-sm uppercase tracking-wide">
                                    Principales Avances
                                </h3>
                            </div>
                            <div className="flex-1 p-0 flex flex-col min-h-0">
                                <RichTextEditor
                                    value={report.main_progress}
                                    onChange={(val) => setReport({ ...report, main_progress: val })}
                                    readOnly={!canEdit}
                                    placeholder={canEdit ? "• Logro clave alcanzado...\n• Hito completado..." : "Sin información disponible"}
                                />
                            </div>
                        </div>

                        {/* Next Steps */}
                        <div className="bg-white dark:bg-[#1E2630] rounded-xl shadow-sm border border-zinc-200/80 dark:border-white/[0.08] flex flex-col overflow-hidden transition-all hover:shadow-md min-h-[340px]">
                            <div className="px-4 py-3 bg-gradient-to-r from-blue-50 to-white dark:from-[#1E3A8A]/70 dark:to-[#1E2630] border-b border-blue-100 dark:border-blue-900/50 flex items-center gap-2.5 shrink-0">
                                <div className="p-1.5 bg-blue-100 dark:bg-blue-900/50 rounded-lg text-blue-600 dark:text-blue-400">
                                    <ArrowRight size={18} />
                                </div>
                                <h3 className="font-bold text-gray-800 dark:text-gray-100 text-sm uppercase tracking-wide">
                                    Siguientes Pasos / Compromisos
                                </h3>
                            </div>
                            <div className="flex-1 p-0 flex flex-col min-h-0">
                                <RichTextEditor
                                    value={report.next_steps}
                                    onChange={(val) => setReport({ ...report, next_steps: val })}
                                    readOnly={!canEdit}
                                    placeholder={canEdit ? "• Próxima reunión de seguimiento...\n• Entregable pendiente..." : "Sin información disponible"}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Bottom Row: Stoppers / Riesgos (40% of remaining viewport height, min 220px) */}
                    <div className="flex-[2] min-h-[220px] bg-white dark:bg-[#1E2630] rounded-xl shadow-sm border border-zinc-200/80 dark:border-white/[0.08] flex flex-col overflow-hidden transition-all hover:shadow-md ring-1 ring-red-50 dark:ring-red-900/20 tour-onepager-stoppers">
                        <div className="px-4 py-3 bg-gradient-to-r from-red-50 to-white dark:from-[#451a1a]/70 dark:to-[#1E2630] border-b border-red-100 dark:border-red-900/50 flex items-center gap-2.5 shrink-0">
                            <div className="p-1.5 bg-red-100 dark:bg-red-900/50 rounded-lg text-red-600 dark:text-red-400">
                                <AlertTriangle size={18} />
                            </div>
                            <h3 className="font-bold text-gray-800 dark:text-gray-100 text-sm uppercase tracking-wide">
                                Stoppers / Riesgos
                            </h3>
                        </div>
                        <div className="flex-1 p-0 flex flex-col min-h-0">
                            <RichTextEditor
                                value={report.stoppers_risks}
                                onChange={(val) => setReport({ ...report, stoppers_risks: val })}
                                readOnly={!canEdit}
                                placeholder={canEdit ? "• Riesgo de retraso debido a...\n• Bloqueo en..." : "Sin información disponible"}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
