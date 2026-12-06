import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Box,
  Compass,
  Image as ImageIcon,
  LifeBuoy,
  Scale,
  Search,
} from 'lucide-react';
import type { AdCampaign, DiscountCode, Order, Product, WorkspaceConfig } from '../types/saas';
import { CreativeMediaStudio } from '../components/CreativeMediaStudio';
import { DecisionScorerPanel } from '../components/DecisionScorerPanel';
import { DeepResearchPanel } from '../components/DeepResearchPanel';
import { GenieWorldStudio } from '../components/GenieWorldStudio';
import { ProductShowroom3D } from '../components/ProductShowroom3D';
import { SmartSearchPanel } from '../components/SmartSearchPanel';
import { SupervisorChatbot } from '../components/SupervisorChatbot';
import { WebsiteProblemSolverPanel } from '../components/WebsiteProblemSolverPanel';

export type AiLabTabId =
  | 'problem_solver'
  | 'showroom_3d'
  | 'decisions'
  | 'deep_research'
  | 'smart_search'
  | 'playable_worlds'
  | 'image_studio'
  | 'chatbot';

interface AiStudioLabViewProps {
  workspace: WorkspaceConfig;
  products: Product[];
  orders: Order[];
  discounts: DiscountCode[];
  campaigns: AdCampaign[];
  initialTab?: AiLabTabId;
  onAdminAlertChange?: (banner: string | null, count: number) => void;
  onRecordAudit?: (action: string, target: string, details: string) => void;
}

const LAB_TABS: {
  id: AiLabTabId;
  label: string;
  modelTag: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'problem_solver', label: '24/7 Problem Solver', modelTag: 'Rescue + Tickets', icon: LifeBuoy },
  { id: 'showroom_3d', label: '3D Product Showroom', modelTag: 'Three.js PBR', icon: Box },
  { id: 'decisions', label: 'Sort, Score & Decide', modelTag: 'gemini-decision-1', icon: Scale },
  { id: 'deep_research', label: 'Run Deep Research', modelTag: 'deep-research-04-2026', icon: BookOpen },
  { id: 'smart_search', label: 'Smart Search & Match', modelTag: 'gemini-embedding-2', icon: Search },
  { id: 'playable_worlds', label: 'Playable Worlds', modelTag: 'models/genie-4', icon: Compass },
  { id: 'image_studio', label: 'Create & Edit Images', modelTag: 'nano-banana-2.1', icon: ImageIcon },
  { id: 'chatbot', label: 'Gemini Chatbot', modelTag: '4 Gemini Models', icon: Bot },
];

export const AiStudioLabView: React.FC<AiStudioLabViewProps> = ({
  workspace,
  products,
  orders,
  discounts,
  campaigns,
  initialTab = 'showroom_3d',
  onAdminAlertChange,
  onRecordAudit,
}) => {
  const [activeTab, setActiveTab] = useState<AiLabTabId>(initialTab);

  return (
    <div className="space-y-6">
      {/* Variation 19 Architectural Header */}
      <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              AI LAB, 24/7 STORE RESCUE &amp; SPATIAL COMMERCE SUITE
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1a1a1a] dark:text-white">
              Customer Problem Solver, Deep Research, 3D Stage &amp; Playable Worlds.
            </h1>
          </div>
          <span className="font-mono text-xs text-[#2563eb] font-semibold">
            8 LIVE CAPABILITIES
          </span>
        </div>

        {/* Clean Tab Bar */}
        <div
          role="tablist"
          aria-label="AI Lab Capabilities"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#e5e7eb] dark:border-slate-800"
        >
          {LAB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-start gap-1 p-3 rounded-md border text-left transition-colors ${
                  active
                    ? 'bg-[#1a1a1a] dark:bg-[#2563eb] text-white border-[#1a1a1a] dark:border-[#2563eb]'
                    : 'bg-[#f8f9fa] dark:bg-slate-950 text-[#1a1a1a] dark:text-slate-200 border-[#e5e7eb] dark:border-slate-800 hover:border-[#2563eb]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </div>
                <span
                  className={`font-mono text-[10px] truncate max-w-full ${
                    active ? 'text-slate-300 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.modelTag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Capability Panel */}
      {activeTab === 'problem_solver' && (
        <WebsiteProblemSolverPanel
          workspace={workspace}
          products={products}
          orders={orders}
          discounts={discounts}
          onAdminAlertChange={onAdminAlertChange}
          onRecordAudit={onRecordAudit}
        />
      )}
      {activeTab === 'showroom_3d' && <ProductShowroom3D />}
      {activeTab === 'decisions' && <DecisionScorerPanel workspaceId={workspace.id} />}
      {activeTab === 'deep_research' && <DeepResearchPanel workspaceId={workspace.id} />}
      {activeTab === 'smart_search' && (
        <SmartSearchPanel workspace={workspace} products={products} campaigns={campaigns} />
      )}
      {activeTab === 'playable_worlds' && <GenieWorldStudio workspaceId={workspace.id} />}
      {activeTab === 'image_studio' && <CreativeMediaStudio workspaceId={workspace.id} />}
      {activeTab === 'chatbot' && <SupervisorChatbot workspaceId={workspace.id} />}
    </div>
  );
};
