import { useState } from 'react';
import { ComposedChart, Area, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TrendingUp, Sparkles, AlertCircle, Search, List } from 'lucide-react';
import { clsx } from 'clsx';
import { InitiativeListModal } from './InitiativeListModal';
import { useYear } from '../../context/YearContext';

interface Initiative {
    id: string;
    name: string;
    champion: string;
    progress: number;
    area: string;
    created_at?: string;
    end_date?: string;
    status: string;
}

interface TrendsProps {
    initiatives: Initiative[];
}

export const DashboardTrends = ({ initiatives }: TrendsProps) => {
    const { year: selectedYear } = useYear();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalTitle, setModalTitle] = useState('');
    const [modalInitiatives, setModalInitiatives] = useState<Initiative[]>([]);

    const generateMonthlyData = () => {
        const months = [
            'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
            'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
        ];
        const yearStart = new Date(selectedYear, 0, 1);

        let runningCreated = 0;
        let runningCompleted = 0;
        const accumulatedCreated: Initiative[] = [];
        const accumulatedCompleted: Initiative[] = [];

        return months.map((month, index) => {
            const monthStart = new Date(selectedYear, index, 1);
            const monthEnd = new Date(selectedYear, index + 1, 0, 23, 59, 59, 999);

            const monthCreatedInits = initiatives.filter(i => {
                if (!i.created_at) return index === 0;
                const createdDate = new Date(i.created_at);
                // Initiatives planned in advance (e.g. created in Dec 2026 for the 2027 portfolio) count from Jan of selectedYear
                if (index === 0 && createdDate < yearStart) return true;
                return createdDate >= monthStart && createdDate <= monthEnd;
            });

            const monthCompletedInits = initiatives.filter(i => {
                if (!i.end_date || (i.status !== 'Entregado' && i.status !== 'Entregado con redefinición' && i.status !== 'Entregado con atraso')) return false;
                const endDate = new Date(i.end_date);
                return endDate >= monthStart && endDate <= monthEnd;
            });

            accumulatedCreated.push(...monthCreatedInits);
            accumulatedCompleted.push(...monthCompletedInits);

            runningCreated += monthCreatedInits.length;
            runningCompleted += monthCompletedInits.length;

            return {
                month,
                completadasAcum : runningCompleted,
                volumenTotal: runningCreated,
                // Store snapshots for the modal
                completedList: [...accumulatedCompleted],
                createdList: [...accumulatedCreated]
            };
        });
    };

    const data = generateMonthlyData();

    const handleBarClick = (data: any) => {
        if (data && data.activePayload && data.activePayload.length > 0) {
            const { month, completedList } = data.activePayload[0].payload;
            setModalTitle(`Iniciativas: Completadas hasta ${month}`);
            setModalInitiatives(completedList);
            setIsModalOpen(true);
        }
    };

    const handleAreaClick = (data: any) => {
        if (data && data.activePayload && data.activePayload.length > 0) {
            const { month, createdList } = data.activePayload[0].payload;
            setModalTitle(`Portafolio: Volumen hasta ${month}`);
            setModalInitiatives(createdList);
            setIsModalOpen(true);
        }
    };

    // Summary calculation
    const lastData = data[data.length - 1];
    const totalCreated = lastData?.volumenTotal || 0;
    const totalCompleted = lastData?.completadasAcum || 0;
    const activeCount = initiatives.filter(i => i.status !== 'Cancelado' && i.status !== 'Cancelada' && i.status !== 'On Hold' && i.status !== 'En espera').length;
    const completionRate = activeCount > 0 ? Math.round((totalCompleted / activeCount) * 100) : 0;

    // Advanced Tooltip UI
    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white/90 dark:bg-[#1E2630]/90 backdrop-blur-md border border-gray-200 dark:border-gray-700 p-4 rounded-xl shadow-xl min-w-[200px]">
                    <div className="border-b border-gray-100 dark:border-gray-800 pb-2 mb-3">
                        <p className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-widest text-[10px]">{label}</p>
                    </div>
                    <div className="space-y-2">
                        {payload.map((entry: any, index: number) => {
                            let displayName = entry.name;
                            if (entry.dataKey === 'completadasAcum') displayName = "Acumulado Completado";
                            if (entry.dataKey === 'volumenTotal') displayName = "Volumen Total (Portafolio)";
                            
                            return (
                                <div key={index} className="flex justify-between items-center text-xs">
                                    <span className="flex items-center text-gray-600 dark:text-gray-400 font-medium">
                                        <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: entry.color }} />
                                        {displayName}
                                    </span>
                                    <span className="font-bold text-gray-900 dark:text-white ml-4">{entry.value}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            );
        }
        return null;
    };

    // Custom Legend format
    const renderLegend = (props: any) => {
        const { payload } = props;
        if (!payload) return null;
        return (
            <div className="flex justify-center space-x-6 pt-4 text-xs font-semibold text-gray-500 dark:text-gray-400">
                {payload.map((entry: any, index: number) => {
                    let displayName = entry.value;
                    if (entry.dataKey === 'completadasAcum') displayName = "Completadas Acumuladas";
                    if (entry.dataKey === 'volumenTotal') displayName = "Volumen Total";
                    
                    return (
                        <div key={`item-${index}`} className="flex items-center hover:text-gray-800 dark:hover:text-gray-200 transition-colors cursor-default">
                            {entry.dataKey === 'completadasAcum' ? (
                                <div className="w-3 h-3 mr-2 bg-[#10B981] rounded-sm opacity-80" />
                            ) : (
                                <div className="w-3 h-3 mr-2 bg-gradient-to-t from-[#8B5CF6]/20 to-[#8B5CF6] rounded-full" />
                            )}
                            {displayName}
                        </div>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="card h-full flex flex-col justify-between p-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4 relative">
                <div>
                    <h3 className="text-base font-semibold tracking-tight text-zinc-800 dark:text-zinc-100 flex items-center">
                        <span className="w-[3px] h-5 bg-[#E10600] rounded-full mr-3"></span>
                        Tendencias del Portafolio
                    </h3>
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1 ml-4 block">
                        Crecimiento histórico vs Resoluciones
                    </p>
                </div>

                <div className="flex items-center space-x-3 self-start md:self-auto bg-zinc-50 dark:bg-zinc-800/50 p-2 rounded-lg border border-zinc-200/80 dark:border-white/[0.06]">
                    <button 
                        className="px-3 text-right border-r border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700/30 rounded transition-all group flex items-center gap-3"
                        onClick={() => {
                            setModalTitle(`Portafolio: Volumen Total Actual`);
                            setModalInitiatives(lastData?.createdList || []);
                            setIsModalOpen(true);
                        }}
                    >
                        <div className="text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 p-2 rounded-full group-hover:scale-110 transition-transform">
                            <Search size={16} />
                        </div>
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-500">Volumen Total</div>
                            <div className="text-lg font-black text-zinc-700 dark:text-zinc-200 leading-none mt-1">{totalCreated}</div>
                        </div>
                    </button>
                    <button 
                        className="px-3 text-right border-r border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700/30 rounded transition-all group flex items-center gap-3"
                        onClick={() => {
                            setModalTitle(`Iniciativas: Total Completadas`);
                            setModalInitiatives(lastData?.completedList || []);
                            setIsModalOpen(true);
                        }}
                    >
                        <div className="text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 p-2 rounded-full group-hover:scale-110 transition-transform">
                            <List size={16} />
                        </div>
                        <div>
                            <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-500">Completadas</div>
                            <div className="text-lg font-black text-emerald-500 leading-none mt-1">{totalCompleted}</div>
                        </div>
                    </button>
                    <div className="px-3 pr-4 text-right">
                        <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 dark:text-zinc-500">Tasa (Win)</div>
                        <div className="text-lg font-black text-zinc-800 dark:text-zinc-200 flex items-center leading-none mt-1">
                            {completionRate}%
                            {completionRate > 50 ? <TrendingUp size={14} className="ml-1.5 text-emerald-500" /> : <AlertCircle size={14} className="ml-1.5 text-amber-500" />}
                        </div>
                    </div>
                </div>
            </div>

            {/* Graphic Sector */}
            <div className="h-[300px] w-full mt-2 transition-all duration-500">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart 
                        data={data} 
                        margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        onClick={(data: any) => {
                            if (data && data.activePayload && data.activePayload.length > 0) {
                                handleBarClick(data);
                            }
                        }}
                    >
                        <defs>
                            <linearGradient id="colorVolumen" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.25} />
                                <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                            </linearGradient>
                        </defs>
                        
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" opacity={0.15} />
                        
                        <XAxis 
                            dataKey="month" 
                            tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 600 }} 
                            axisLine={false} 
                            tickLine={false}
                            dy={10}
                        />
                        <YAxis 
                            tick={{ fill: '#9CA3AF', fontSize: 10, fontWeight: 600 }} 
                            axisLine={false} 
                            tickLine={false} 
                            tickCount={5}
                            dx={-10}
                        />
                        
                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
                        <Legend content={renderLegend} />

                        <Area 
                            type="monotone" 
                            dataKey="volumenTotal" 
                            name="volumenTotal" 
                            stroke="#8B5CF6" 
                            strokeWidth={3} 
                            fill="url(#colorVolumen)" 
                            activeDot={{ r: 6, strokeWidth: 0, fill: '#8B5CF6' }}
                            strokeDasharray="5 5"
                            onClick={handleAreaClick}
                        />
                        
                        <Bar 
                            dataKey="completadasAcum" 
                            name="completadasAcum" 
                            fill="#10B981" 
                            barSize={30}
                            radius={[6, 6, 0, 0]} 
                            opacity={0.8}
                            className="cursor-pointer hover:opacity-100 transition-opacity"
                        />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>

            {/* Smart Insights Zone */}
            <div className="mt-8 pt-5 border-t border-zinc-200 dark:border-white/[0.06]">
                <div className="flex items-center mb-3 text-xs font-black uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                    <Sparkles size={14} className="mr-2" />
                    Auditoría de Portafolio
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="bg-zinc-50 dark:bg-zinc-800/30 p-3 rounded-lg border border-zinc-200/80 dark:border-white/[0.05] hover:border-zinc-300 dark:hover:border-white/[0.08] transition-colors">
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed">
                            <strong className="text-zinc-900 dark:text-zinc-200 block mb-1">Análisis de Volumen:</strong>
                            Se han registrado {totalCreated} iniciativas en total. Haz clic en el indicador superior para ver el listado detallado del portafolio.
                        </p>
                    </div>
                    
                    <div className="bg-zinc-50 dark:bg-zinc-800/30 p-3 rounded-lg border border-zinc-200/80 dark:border-white/[0.05] hover:border-zinc-300 dark:hover:border-white/[0.08] transition-colors">
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed">
                            <strong className="text-zinc-900 dark:text-zinc-200 block mb-1">Métrica de Éxito:</strong>
                            {totalCompleted} iniciativas entregadas ({completionRate}%). Usa el botón de lista verde arriba para auditar las entregas.
                        </p>
                    </div>

                    <div className={clsx(
                        "p-3 rounded-lg border transition-colors",
                        "bg-zinc-50 dark:bg-zinc-800/20 border-zinc-200/80 dark:border-white/[0.05] hover:border-zinc-300 dark:hover:border-white/[0.08]"
                    )}>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 font-medium leading-relaxed">
                            <strong className="text-zinc-700 dark:text-zinc-300 block mb-1">Tip de Interacción:</strong>
                            Selecciona cualquier **barra verde** del gráfico para ver el detalle acumulado de ese mes específico.
                        </p>
                    </div>
                </div>
            </div>

            <InitiativeListModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={modalTitle}
                initiatives={modalInitiatives}
            />
        </div>
    );
};
