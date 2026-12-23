import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useArea } from '../../context/AreaContext';
import API_URL from '../../config/api';
import { LifeBuoy } from 'lucide-react';

interface SupportItem {
    id: string;
    name: string;
    area: string;
    status: string;
    responsible?: string;
    technology?: string;
}

import { SupportListModal } from './SupportListModal';

export const DashboardActiveSupport: React.FC = () => {
    const { token } = useAuth();
    const { activeArea } = useArea();
    const [items, setItems] = useState<SupportItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedArea, setSelectedArea] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const fetchItems = async () => {
            setLoading(true);
            try {
                const areaParam = activeArea?.id ? `?business_area_id=${activeArea.id}` : '';
                const res = await fetch(`${API_URL}/api/support${areaParam}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const data = await res.json();
                if (!cancelled && Array.isArray(data)) {
                    setItems(data.filter((i: SupportItem) => i.status === 'Active'));
                }
            } catch (error) {
                console.error('Error fetching support items:', error);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        if (token) fetchItems();
        return () => { cancelled = true; };
    }, [token, activeArea?.id]);

    const stats = useMemo(() => {
        const groups: Record<string, number> = {};
        items.forEach(item => {
            groups[item.area] = (groups[item.area] || 0) + 1;
        });
        return Object.entries(groups)
            .sort(([, a], [, b]) => b - a); // Sort by count desc
    }, [items]);

    const handleAreaClick = (area: string) => {
        setSelectedArea(area);
        setIsModalOpen(true);
    };

    const filteredItems = useMemo(() => {
        if (!selectedArea) return [];
        return items.filter(i => i.area === selectedArea);
    }, [selectedArea, items]);

    return (
        <div className="bg-white dark:bg-[#1E2630] rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 h-full flex flex-col min-h-[300px]">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg">
                    <LifeBuoy size={24} />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 leading-tight">Soporte Activo</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider font-semibold">Por Área</p>
                </div>
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                </div>
            ) : items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500">
                    <p className="text-sm">No hay iniciativas activas</p>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                    {/* Total Active Big Number */}
                    <div className="text-center mb-6 p-4 bg-gray-50 dark:bg-[#111827/50] rounded-xl border border-gray-100 dark:border-gray-800">
                        <span className="text-4xl font-extrabold text-blue-600 dark:text-blue-400">{items.length}</span>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-medium uppercase mt-1">Total Activas</p>
                    </div>

                    {/* Breakdown by Area */}
                    <div className="space-y-3">
                        {stats.map(([area, count]) => (
                            <div
                                key={area}
                                onClick={() => handleAreaClick(area)}
                                className="flex items-center justify-between group cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50 p-2 rounded-lg transition-colors border border-transparent hover:border-gray-200 dark:hover:border-gray-700"
                            >
                                <div className="flex items-center gap-2 overflow-hidden">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></div>
                                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                        {area}
                                    </span>
                                </div>
                                <span className="text-xs font-bold bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                                    {count}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <SupportListModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                title={`Soporte Activo: ${selectedArea}`}
                items={filteredItems}
            />
        </div>
    );
};
