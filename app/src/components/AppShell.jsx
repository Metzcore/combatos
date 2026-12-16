import { useState } from 'react'
import { useDB, useTimerControls } from '../db/index.jsx'
import TrainHub from './TrainHub.jsx'
import Timer from './Timer.jsx'
import Calendar from './Calendar.jsx'
import ChecklistHub from './ChecklistHub.jsx'
import MoreHub from './MoreHub.jsx'
import BottomNav from './BottomNav.jsx'
import WeightDueRail from './WeightDueRail.jsx'
import InstallGuidance from './InstallGuidance.jsx'
import UpdateBanner from './UpdateBanner.jsx'
import ErrorBoundary, { HubErrorFallback } from './ErrorBoundary.jsx'
import { useWeightDue } from '../hooks/useWeightDue.js'
import { useAppUpdate } from '../hooks/useAppUpdate.js'
import { useInstallState } from '../hooks/useInstallState.js'
import { hasGuidance } from '../utils/installState.js'
import { isWorkoutActive, resolveBanner } from '../utils/updateBanner.js'
import { DEFAULT_HUB, initialTopTabs, setHubTab } from '../utils/navState.js'

export default function AppShell() {
    const [activeHub, setActiveHub] = useState(DEFAULT_HUB)
    // W30: the weight due rail lives HERE, not inside Today. TodayRouter picks
    // between two Today implementations, so placing it there would mean the
    // same signal maintained in two components; and a user who never opens the
    // More hub would otherwise never see it at all.
    const weightDue = useWeightDue()

    // W40: which top banner shows. The update banner is hidden while a workout
    // or timer is active (isWorkoutActive reuses the live-draft predicate that
    // HUD/CartridgeViewer already use) and "Later" lasts this session only.
    // One banner at a time, update first; W38's install banner yields.
    const { status: updateStatus, restart } = useAppUpdate()
    const [updateDismissed, setUpdateDismissed] = useState(false)
    const { getLiveDraftRow, draftPhase } = useDB()
    // W48: one flag from the timer Controls, which changes only on
    // start/stop/reset, so the shell no longer redraws on every timer tick.
    const { timersActive } = useTimerControls()
    const install = useInstallState()
    const banner = resolveBanner({
        status: updateStatus,
        workoutActive: timersActive || isWorkoutActive({
            liveRow: getLiveDraftRow(),
            draftPhase,
        }),
        dismissed: updateDismissed,
        installBannerMayShow: hasGuidance(install.state) && install.bannerMayShow,
    })
    // Seeds MoreHub's initial screen for one mount only, so "Log it" lands on
    // Profile instead of the menu. Cleared as soon as the user leaves More, so
    // a later tap on the More tab opens the menu normally.
    const [moreEntryScreen, setMoreEntryScreen] = useState('menu')

    const openHub = hub => {
        if (hub !== 'more') setMoreEntryScreen('menu')
        setActiveHub(hub)
    }

    const goLogWeight = () => {
        setMoreEntryScreen('profile')
        setActiveHub('more')
    }

    // W39: the first-run "New here?" card opens More on the Guide, the same
    // entry-screen mechanism as goLogWeight.
    const goGuide = () => {
        setMoreEntryScreen('guide')
        setActiveHub('more')
    }

    // Layer-2 selection per hub (W20). Lives here — above the hubs, which
    // fully unmount on hub switch — so e.g. Train→Timer→Train returns to the
    // top tab you were on. Resets on full reload by design, same lifetime as
    // activeHub. Shape + update rule are unit-tested in utils/navState.test.js.
    const [topTabs, setTopTabs] = useState(initialTopTabs)

    const selectHubTab = (hub, tab) => setTopTabs(prev => setHubTab(prev, hub, tab))

    return (
        <div className="app-shell">
            {/* W38/W40 — one banner at a time, in flow at the very top, never
                fixed: it reserves its own space, scrolls away with the page, and
                so cannot cover Today's Finish bar, the weight rail or the bottom
                nav. The update banner (W40) wins and is withheld during a live
                workout or timer (see isWorkoutActive); the install banner (W38)
                renders nothing in the installed app. */}
            {banner === 'update' && (
                <UpdateBanner
                    status={updateStatus}
                    onRestart={restart}
                    onLater={() => setUpdateDismissed(true)}
                />
            )}
            {banner === 'install' && <InstallGuidance variant="banner" />}

            {/* W49: a render error in a hub shows HubErrorFallback instead of
                blanking the app. The rails and bottom nav stay OUTSIDE the
                boundary so the user can always leave; switching hub or top tab resets it. */}
            <ErrorBoundary name="hub" resetKey={`${activeHub}:${topTabs[activeHub] ?? moreEntryScreen}`} fallback={HubErrorFallback}>
                {activeHub === 'train' && (
                    <TrainHub
                        activeTab={topTabs.train}
                        onTabChange={t => selectHubTab('train', t)}
                        onOpenGuide={goGuide}
                    />
                )}
                {activeHub === 'timer' && (
                    <Timer
                        activeMode={topTabs.timer}
                        onModeChange={t => selectHubTab('timer', t)}
                    />
                )}
                {activeHub === 'log' && (
                    <Calendar
                        view={topTabs.log}
                        onViewChange={t => selectHubTab('log', t)}
                    />
                )}
                {activeHub === 'checklist' && (
                    <ChecklistHub
                        activeTab={topTabs.checklist}
                        onTabChange={t => selectHubTab('checklist', t)}
                    />
                )}
                {/* W29: More owns its own screen selection locally, so unlike the
                    tabbed hubs it takes no tab props — see utils/moreNav.js.
                    W30 passes only an ENTRY screen, which seeds that local state
                    without taking ownership of it. */}
                {activeHub === 'more' && (
                    <MoreHub key={moreEntryScreen} initialScreen={moreEntryScreen} />
                )}
            </ErrorBoundary>

            {/* Reserves layout space above the nav rather than overlaying, so
                it can never cover a mid-workout control. */}
            {weightDue.due && (
                <WeightDueRail
                    onLog={goLogWeight}
                    onSnooze={weightDue.snooze}
                />
            )}

            <BottomNav
                activeHub={activeHub}
                onChange={openHub}
            />
        </div>
    )
}
