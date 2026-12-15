/**
 * TrainHub.jsx — slot-1 hub wrapper (W20).
 *
 * A10/A7b gives Train three distinct jobs:
 * - Today: TodayRouter picks the interactive cartridge Today or an
 *   account-state panel per account (utils/todayRoute.js); the legacy HUD
 *   only resumes a live legacy draft — see TodayRouter.jsx.
 * - Plan: read-only orientation around the confirmed active cartridge.
 * - Library: assigned programs and confirmed activation.
 *
 * Tab selection is owned by AppShell (survives hub switches); this component
 * is a pure passthrough.
 */
import TodayRouter from './TodayRouter.jsx'
import PlanViewer from './PlanViewer.jsx'
import CartridgeViewer from './CartridgeViewer.jsx'
import TopTabs from './TopTabs.jsx'
import { HUB_TOP_TABS } from '../utils/navState.js'

export default function TrainHub({ activeTab, onTabChange, onOpenGuide }) {
    return (
        <>
            {/* hub-tabs-bar--train: additive presentation hook (A11) scoping
                Train-specific top-tab polish away from Checklist's shared bar. */}
            <div className="hub-tabs-bar hub-tabs-bar--train">
                <TopTabs
                    tabs={HUB_TOP_TABS.train}
                    active={activeTab}
                    onChange={onTabChange}
                />
            </div>
            {activeTab === 'today' && <TodayRouter onOpenLibrary={() => onTabChange('library')} onOpenGuide={onOpenGuide} />}
            {activeTab === 'plan' && <PlanViewer onOpenLibrary={() => onTabChange('library')} />}
            {activeTab === 'library' && <CartridgeViewer />}
        </>
    )
}
