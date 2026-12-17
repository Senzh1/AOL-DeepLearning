import { Outlet } from 'react-router'
import { usePendingCount } from '../hooks/usePendingCount'
import { ConnectionNotice } from './ConnectionNotice'
import { MobileTabBar } from './MobileTabBar'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function Layout() {
  const pending = usePendingCount()
  return (
    <div className="flex min-h-dvh">
      <Sidebar pending={pending} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="mx-auto w-full max-w-[104rem] flex-1 px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <ConnectionNotice />
          <Outlet />
        </main>
      </div>
      <MobileTabBar pending={pending} />
    </div>
  )
}
