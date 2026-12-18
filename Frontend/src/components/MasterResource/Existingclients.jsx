import React, { useState } from 'react';
import ProjectLinks from './Projectlinks ';

const ALL_TABS = [
    { label: 'Project Links', component: 'ProjectLinks' },
];

export default function ExistingClients() {
    const [activeTab, setActiveTab] = useState(0);

    const tabs = ALL_TABS;
    const safeActiveTab = Math.min(activeTab, tabs.length - 1);
    const activeComponent = tabs[safeActiveTab]?.component;

    return (
        <div className="flex flex-col h-full min-h-0 overflow-hidden">
            <div className="flex gap-[1vh] flex-wrap my-[0.4vw] bg-white p-[0.6vh] rounded-[2vh] shrink-0">
                {tabs.map((tab, i) => (
                    <button
                        key={i}
                        onClick={() => setActiveTab(i)}
                        className={`px-[1vh] py-[0.7vh] font-semibold text-[0.8vw] cursor-pointer transition-all bg-transparent outline-none
                            ${safeActiveTab === i
                                ? 'border-b-2 border-slate-700 text-slate-800'
                                : 'border-b-2 border-slate-200 text-slate-500 hover:bg-slate-50 hover:border-slate-300'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
                {activeComponent === 'ProjectLinks' && <ProjectLinks />}
            </div>
        </div>
    );
}